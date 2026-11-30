"""Chat orchestration (replaces flask_serve.py + reflection/core.py).

Flow for one message:
  1. greeting shortcut (no model call)
  2. semantic router -> listing_search | policy_faq | chitchat
     (extracted filters turn a chit-chat guess into listing_search)
  3. listing_search: parse filters -> hybrid retrieval -> LLM answer + listing cards
     policy_faq    : FAQ retrieval (+ semantic cache) -> LLM answer
     chitchat      : LLM answer without retrieval
  4. every LLM call has a deterministic fallback, so the chat never hard-fails.
"""
from __future__ import annotations

import os
import threading
from typing import Optional

from .availability import (
    AvailabilityChecker,
    MongoAvailabilityChecker,
    StayDateParse,
    StayDates,
    parse_stay_dates,
)
from .embeddings import Embedder, SBertEmbedder
from .filters import HOTEL, HOMESTAY, Filters, RENTAL, inherit_filters, parse_filters
from .llm import SYSTEM_PROMPT, LLMClient, build_llm
from .memory import SemanticCache, SessionStore
from .retriever import ListingRetriever
from .router import Route, SemanticRouter
from .samples import (CHITCHAT_ROUTE, FAQ_ROUTE, LISTING_ROUTE,
                      chitchatSample, faqSample, listingSample)
from .text_utils import display_price_unit, format_vnd, norm

GREETINGS = {"xin chao", "chao", "hi", "hello", "helo", "hey", "chao ban", "hello ban", "alo"}
GREETING_REPLY = ("Chào bạn! Mình là trợ lý tìm chỗ ở. Bạn đang cần tìm phòng trọ thuê dài hạn "
                  "hay homestay/khách sạn, ở khu vực nào và ngân sách khoảng bao nhiêu ạ?")
RETURNING_GREETING_REPLY = (
    "Chào bạn! Mình có thể tiếp tục hỗ trợ tìm chỗ ở hoặc điều chỉnh các tiêu chí vừa tìm."
)
NO_FAQ_REPLY = ("Mình chưa có thông tin chính xác về điều này. Bạn có thể nhắn trực tiếp cho chủ nhà "
                "trong mục chat của phòng, hoặc liên hệ bộ phận hỗ trợ của website nhé.")
MAX_QUERY_CHARS = 500


def _unit(card: dict) -> str:
    return display_price_unit(card.get("priceUnit"), card.get("listingType"))


def to_card(r: dict) -> dict:
    return {k: r.get(k) for k in ("id", "title", "price", "priceUnit", "listingType",
                                  "locationValue", "imageSrc", "reputation", "roomTypes",
                                  "availability", "availableRoomTypes", "availabilityNote")}


def format_listing(i: int, r: dict) -> str:
    kind = {
        RENTAL: "Phòng trọ (thuê dài hạn)",
        HOMESTAY: "Homestay",
        HOTEL: "Khách sạn",
        "homestay_hotel": "Homestay/Khách sạn",
    }.get(r.get("listingType"), "Chỗ ở")
    parts = [f"[{i}] {r['title']}", f"Loại: {kind}", f"Khu vực: {r.get('locationValue', '')}",
             f"Giá: {format_vnd(r['price'])} đồng/{_unit(r)}",
             f"Sức chứa: {r.get('guestCount', '?')} khách, {r.get('roomCount', '?')} phòng ngủ"]
    if r.get("category"):
        parts.append(f"Đặc điểm: {r['category']}")
    if r.get("listingType") == RENTAL:
        for key, label in (("deposit", "Tiền cọc"), ("electricityPrice", "Tiền điện"), ("waterPrice", "Tiền nước")):
            if r.get(key) is not None:
                parts.append(f"{label}: {format_vnd(r[key])} đồng")
    else:
        if r.get("roomTypes"):
            parts.append(f"Các loại phòng: {r['roomTypes']}")
        if r.get("availability") == "available" and r.get("availableRoomTypes"):
            available_types = "; ".join(
                f"{room['name']}: {format_vnd(room['price'])} đồng/đêm"
                if room.get("price") is not None else room["name"]
                for room in r["availableRoomTypes"]
            )
            parts.append(f"Các loại phòng còn trống trong ngày đã chọn: {available_types}")
        elif r.get("availability") == "unknown":
            parts.append("Chưa xác minh được lịch trống cho ngày đã chọn.")
        if r.get("cancellationPolicy"):
            parts.append(f"Chính sách hủy: {r['cancellationPolicy']}")
    parts.append(f"Điểm uy tín: {float(r.get('reputation', 0.5)):.2f}/1")
    if r.get("description"):
        parts.append(f"Mô tả: {r['description']}")
    return "; ".join(parts)


class ChatService:
    def __init__(self, retriever: ListingRetriever, router: SemanticRouter, embedder: Embedder,
                 llm: Optional[LLMClient] = None, sessions: SessionStore | None = None,
                 cache: SemanticCache | None = None, top_k: int = 5,
                 availability_checker: AvailabilityChecker | None = None):
        self.retriever, self.router, self.embedder, self.llm = retriever, router, embedder, llm
        self.sessions = sessions or SessionStore()
        self.cache = cache or SemanticCache()
        self.top_k = top_k
        self.availability_checker = availability_checker or MongoAvailabilityChecker()

    # ───────────── public ─────────────
    def handle(self, session_id: str, query: str) -> dict:
        query = (query or "").strip()[:MAX_QUERY_CHARS]
        if not query:
            return self._reply("Bạn muốn tìm chỗ ở như thế nào ạ?", "chitchat")
        if norm(query) in GREETINGS:
            session = self.sessions.get(session_id)
            answer = RETURNING_GREETING_REPLY if session.messages else GREETING_REPLY
            self.sessions.add_turn(session_id, query, answer)
            return self._reply(answer, CHITCHAT_ROUTE)

        known = self.retriever.known_locations()
        filters = parse_filters(query, known)
        stay_dates = parse_stay_dates(query)
        _, route = self.router.guide(query)
        session = self.sessions.get(session_id)
        policy_terms = ("chinh sach", "hoan tien", "thanh toan", "tien coc", "dien nuoc")
        is_policy_question = any(term in norm(query) for term in policy_terms)
        has_search_constraints = bool(
            filters.listing_types
            or filters.min_price is not None
            or filters.max_price is not None
            or filters.guests is not None
            or filters.location
        )
        if route == FAQ_ROUTE and has_search_constraints and not is_policy_question:
            route = LISTING_ROUTE
        if (
            stay_dates.requested
            and session.last_filters
            and not is_policy_question
        ):
            route = LISTING_ROUTE
        # Constraints (price, guests, location, type) rescue messages the router took for
        # small talk, but never override a policy question: "chính sách hủy homestay"
        # mentions a listing type without being a search.
        if route == CHITCHAT_ROUTE and (not filters.is_empty() or stay_dates.requested):
            route = LISTING_ROUTE
        if route != FAQ_ROUTE and (route == LISTING_ROUTE or not filters.is_empty()):
            filters = inherit_filters(filters, session.last_filters)

        if route == LISTING_ROUTE:
            out = self._listing_search(session_id, query, filters, stay_dates)
        elif route == FAQ_ROUTE:
            out = self._faq(session_id, query)
        else:
            out = self._chitchat(session_id, query)
        if route == LISTING_ROUTE:
            self.sessions.update_filters(session_id, filters.to_dict())
        self.sessions.add_turn(session_id, query, out["answer"], out.get("cards") if route == LISTING_ROUTE and out.get("cards") else None)
        return out

    # ───────────── routes ─────────────
    def _listing_search(self, session_id: str, query: str, f: Filters,
                        stay_dates: StayDateParse | None = None) -> dict:
        results, relaxed, used = self._search_with_relaxation(query, f)
        availability_note = ""
        if stay_dates and stay_dates.error:
            availability_note = stay_dates.error
        elif stay_dates and stay_dates.dates:
            results, availability_note = self._filter_by_availability(results, stay_dates.dates)
        elif stay_dates and stay_dates.requested:
            availability_note = (
                "Mình chưa kiểm tra được tình trạng phòng vì chưa có đủ ngày nhận và trả phòng. "
                "Bạn gửi cả hai ngày theo dạng DD/MM/YYYY nhé."
            )
        cards = [to_card(r) for r in results]
        sess = self.sessions.get(session_id)

        if not results:
            if stay_dates and stay_dates.dates:
                return self._reply(
                    "Mình chưa tìm thấy chỗ còn phòng đã xác nhận trong khoảng ngày bạn chọn. "
                    "Bạn muốn thử ngày khác không?",
                    LISTING_ROUTE,
                    filters=f.to_dict(),
                )
            return self._reply(
                self._no_results_reply(f),
                LISTING_ROUTE,
                filters=f.to_dict(),
            )

        if availability_note:
            for card in cards:
                card["availabilityNote"] = availability_note

        context = "\n".join(format_listing(i, r) for i, r in enumerate(results, 1)) or "(Không có phòng khớp)"
        notes = []
        if stay_dates and stay_dates.dates:
            notes.append(
                f"Ngày lưu trú: {stay_dates.dates.check_in.isoformat()} đến "
                f"{stay_dates.dates.check_out.isoformat()}."
            )
        if availability_note:
            notes.append(availability_note)
        if relaxed:
            notes.append("Không có phòng khớp hoàn toàn; đã nới lỏng: " + ", ".join(relaxed) + ".")
        if sess.last_listings:
            prev = "; ".join(f"{c['title']} ({format_vnd(c['price'])} đồng/{_unit(c)})" for c in sess.last_listings)
            notes.append("Phòng đã giới thiệu ở lượt trước: " + prev + ".")
        user_msg = (f"Câu hỏi của khách: {query}\n"
                    f"Điều kiện đã hiểu: {f.to_dict() or 'không có'}\n"
                    + ("\n".join(notes) + "\n" if notes else "")
                    + f"### DỮ LIỆU: phòng phù hợp ###\n{context}")
        answer = self._ask_llm(session_id, user_msg) or self._fallback_listings(results, relaxed)
        if availability_note:
            answer = f"{answer}\n\n{availability_note}"
        return self._reply(answer, LISTING_ROUTE, cards=cards, filters=f.to_dict(), relaxed=relaxed)

    def _filter_by_availability(self, results: list[dict], dates: StayDates) -> tuple[list[dict], str]:
        if not results:
            return results, ""
        try:
            statuses = self.availability_checker.check([str(item["id"]) for item in results], dates)
        except Exception as exc:
            print(f"[chatbot] Availability check failed; results marked unverified: {exc}")
            statuses = {}

        filtered = []
        has_unknown = False
        for item in results:
            availability = statuses.get(str(item["id"]), {"status": "unknown"})
            status = availability.get("status", "unknown")
            if status == "full":
                continue
            item["availability"] = status if status in ("available", "unknown") else "unknown"
            if status == "available":
                item["availableRoomTypes"] = availability.get("roomTypes", [])
            else:
                has_unknown = True
            filtered.append(item)
        if has_unknown:
            return filtered, (
                "Một số chỗ chưa có đủ dữ liệu lịch phòng để xác nhận còn trống; "
                "vui lòng kiểm tra với chủ nhà trước khi đặt."
            )
        return filtered, ""

    def _faq(self, session_id: str, query: str) -> dict:
        vec = self.embedder.encode([query])[0]
        cached = self.cache.get(vec)
        if cached:
            return self._reply(cached, FAQ_ROUTE, cached=True)
        hits = self.retriever.search_faq(query)
        if not hits:
            return self._reply(NO_FAQ_REPLY, FAQ_ROUTE)
        context = "\n".join(f"- Hỏi: {h['question']}\n  Đáp: {h['answer']}" for h in hits)
        user_msg = f"Câu hỏi của khách: {query}\n### DỮ LIỆU: chính sách của nền tảng ###\n{context}"
        answer = self._ask_llm(session_id, user_msg)
        if answer:
            self.cache.put(vec, answer)
        else:
            answer = hits[0]["answer"]
        return self._reply(answer, FAQ_ROUTE)

    def _chitchat(self, session_id: str, query: str) -> dict:
        answer = self._ask_llm(session_id, query) or self._fallback_chitchat(query)
        return self._reply(answer, CHITCHAT_ROUTE)

    # ───────────── helpers ─────────────
    @staticmethod
    def _no_results_reply(filters: Filters) -> str:
        relaxable = []
        if filters.location:
            relaxable.append("khu vực")
        if filters.min_price is not None or filters.max_price is not None:
            relaxable.append("ngân sách")
        if filters.guests is not None:
            relaxable.append("số khách")
        if filters.amenities:
            relaxable.append("tiện nghi")
        if filters.listing_types:
            relaxable.append("loại chỗ ở")

        if not relaxable:
            return (
                "Mình chưa tìm thấy chỗ ở phù hợp. Bạn cho mình biết loại chỗ ở, "
                "khu vực hoặc ngân sách để mình tìm sát hơn nhé?"
            )
        return (
            "Mình chưa tìm thấy chỗ ở phù hợp với các điều kiện bạn đã nêu. "
            f"Bạn có muốn nới {', '.join(relaxable)} để mình tìm rộng hơn không?"
        )

    @staticmethod
    def _fallback_chitchat(query: str) -> str:
        text = norm(query)
        if any(phrase in text for phrase in ("cam on", "cam on ban", "thanks", "thank you")):
            return "Không có gì ạ! Khi cần, mình có thể giúp bạn tìm hoặc lọc thêm chỗ ở."
        if any(phrase in text for phrase in ("tam biet", "hen gap lai", "bye")):
            return "Tạm biệt bạn! Khi cần tìm chỗ ở, cứ nhắn mình nhé."
        if text in GREETINGS:
            return GREETING_REPLY
        if "ban la ai" in text or "lam duoc gi" in text:
            return (
                "Mình là trợ lý tìm phòng trọ, homestay và khách sạn. "
                "Mình có thể lọc chỗ ở theo khu vực, giá và một số tiện nghi."
            )
        return (
            "Mình chuyên hỗ trợ tìm phòng trọ, homestay và khách sạn. "
            "Nếu bạn cần tìm chỗ ở, cứ cho mình biết khu vực hoặc tiêu chí mong muốn nhé."
        )

    def _search_with_relaxation(self, query: str, f: Filters):
        return self.retriever.search(query, f, self.top_k), [], f

    def _ask_llm(self, session_id: str, user_message: str) -> Optional[str]:
        if self.llm is None:
            return None
        messages = self.sessions.history(session_id) + [{"role": "user", "content": user_message}]
        try:
            text = self.llm.complete(SYSTEM_PROMPT, messages).strip()
            return text or None
        except Exception as exc:          # network / quota / provider errors
            print(f"[chatbot] LLM call failed, using fallback: {exc}")
            return None

    @staticmethod
    def _fallback_listings(results: list[dict], relaxed: list[str]) -> str:
        if not results:
            return ("Mình chưa tìm thấy phòng khớp với yêu cầu. Bạn thử nới khu vực hoặc ngân sách "
                    "giúp mình nhé?")
        head = "Mình tìm được các chỗ ở sau"
        if relaxed:
            head += f" (đã nới lỏng {', '.join(relaxed)})"
        lines = []
        for i, r in enumerate(results, 1):
            kind = {
                RENTAL: "Phòng trọ",
                HOMESTAY: "Homestay",
                HOTEL: "Khách sạn",
                "homestay_hotel": "Homestay/Khách sạn",
            }.get(r.get("listingType"), "Chỗ ở")
            line = (f"{i}. {kind}: {r['title']} – {r.get('locationValue', '')} – "
                    f"{format_vnd(r['price'])} đồng/{_unit(r)}")
            if r.get("roomTypes"):
                line += f"\n   Loại phòng: {r['roomTypes']}"
            if r.get("availability") == "available" and r.get("availableRoomTypes"):
                rooms = "; ".join(
                    f"{room['name']} ({format_vnd(room['price'])} đồng/đêm, còn {room['remainingRooms']} phòng)"
                    if room.get("price") is not None
                    else f"{room['name']} (còn {room['remainingRooms']} phòng)"
                    for room in r["availableRoomTypes"]
                )
                line += f"\n   Loại phòng còn trống: {rooms}"
            lines.append(line)
        return head + ":\n" + "\n".join(lines)

    @staticmethod
    def _reply(answer: str, route: str, cards: list | None = None, filters: dict | None = None,
               relaxed: list | None = None, cached: bool = False) -> dict:
        cards = cards or []
        return {"answer": answer, "route": route, "cards": cards,
                "listingIds": [c["id"] for c in cards], "filters": filters or {},
                "relaxed": relaxed or [], "cached": cached}


# ───────────── factory ─────────────
_service: Optional[ChatService] = None
_lock = threading.Lock()


def build_service(embedder: Embedder | None = None, db_path: str | None = None,
                  llm: Optional[LLMClient] = None, faq_path: str | None = None) -> ChatService:
    embedder = embedder or SBertEmbedder()
    retriever = ListingRetriever(embedder, db_path)
    if retriever.faq.count() == 0:
        retriever.load_faq_file(faq_path or os.path.join(os.path.dirname(__file__), "faq.json"))
    router = SemanticRouter([Route(LISTING_ROUTE, listingSample), Route(FAQ_ROUTE, faqSample),
                             Route(CHITCHAT_ROUTE, chitchatSample)], embedder)
    return ChatService(retriever, router, embedder, llm if llm is not None else build_llm())


def get_chat_service() -> ChatService:
    global _service
    with _lock:
        if _service is None:
            _service = build_service()
        return _service
