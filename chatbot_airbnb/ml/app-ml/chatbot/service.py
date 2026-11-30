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
from dataclasses import replace
from typing import Optional

from .embeddings import Embedder, SBertEmbedder
from .filters import Filters, parse_filters
from .listing_utils import RENTAL, TYPE_LABEL
from .llm import SYSTEM_PROMPT, LLMClient, build_llm
from .memory import SemanticCache, SessionStore
from .retriever import ListingRetriever
from .router import Route, SemanticRouter
from .samples import (CHITCHAT_ROUTE, FAQ_ROUTE, LISTING_ROUTE,
                      chitchatSample, faqSample, listingSample)
from .text_utils import format_vnd, norm

GREETINGS = {"xin chao", "chao", "hi", "hello", "helo", "hey", "chao ban", "hello ban", "alo"}
GREETING_REPLY = ("Chào bạn! Mình là trợ lý tìm chỗ ở. Bạn đang cần tìm phòng trọ thuê dài hạn "
                  "hay homestay/khách sạn, ở khu vực nào và ngân sách khoảng bao nhiêu ạ?")
RETURNING_GREETING_REPLY = (
    "Chào bạn! Mình có thể tiếp tục hỗ trợ tìm chỗ ở hoặc điều chỉnh các tiêu chí vừa tìm."
)
NO_FAQ_REPLY = ("Mình chưa có thông tin chính xác về điều này. Bạn có thể nhắn trực tiếp cho chủ nhà "
                "trong mục chat của phòng, hoặc liên hệ bộ phận hỗ trợ của website nhé.")
MAX_QUERY_CHARS = 500


def to_card(r: dict) -> dict:
    """What the web widget needs to draw a listing card."""
    return {"id": r.get("id"), "title": r.get("title"), "price": r.get("price"),
            "unit": r.get("unit"), "listingType": r.get("listingType"),
            "location": r.get("locationText"), "imageSrc": r.get("imageSrc"),
            "reputation": r.get("reputation")}


def format_listing(i: int, r: dict) -> str:
    where = r.get("locationText", "")
    if r.get("addressDetail"):
        where = f"{r['addressDetail']}, {where}"
    parts = [f"[{i}] {r['title']}", f"Loại: {TYPE_LABEL.get(r.get('listingType'), 'Chỗ ở')}",
             f"Khu vực: {where}",
             f"Giá: {format_vnd(r['price'])} đồng/{r.get('unit', 'đêm')}",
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
        if r.get("cancellationPolicy"):
            parts.append(f"Chính sách hủy: {r['cancellationPolicy']}")
    parts.append(f"Điểm uy tín: {float(r.get('reputation', 0.5)):.2f}/1")
    if r.get("description"):
        parts.append(f"Mô tả: {r['description']}")
    return "; ".join(parts)


class ChatService:
    def __init__(self, retriever: ListingRetriever, router: SemanticRouter, embedder: Embedder,
                 llm: Optional[LLMClient] = None, sessions: SessionStore | None = None,
                 cache: SemanticCache | None = None, top_k: int = 5):
        self.retriever, self.router, self.embedder, self.llm = retriever, router, embedder, llm
        self.sessions = sessions or SessionStore()
        self.cache = cache or SemanticCache()
        self.top_k = top_k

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
        _, route = self.router.guide(query)
        # Constraints (price, guests, location, type) rescue messages the router took for
        # small talk, but never override a policy question: "chính sách hủy homestay"
        # mentions a listing type without being a search.
        if route == CHITCHAT_ROUTE and not filters.is_empty():
            route = LISTING_ROUTE

        if route == LISTING_ROUTE:
            out = self._listing_search(session_id, query, filters)
        elif route == FAQ_ROUTE:
            out = self._faq(session_id, query)
        else:
            out = self._chitchat(session_id, query)
        self.sessions.add_turn(session_id, query, out["answer"], out.get("cards") if route == LISTING_ROUTE and out.get("cards") else None)
        return out

    # ───────────── routes ─────────────
    def _listing_search(self, session_id: str, query: str, f: Filters) -> dict:
        results, relaxed, used = self._search_with_relaxation(query, f)
        cards = [to_card(r) for r in results]
        sess = self.sessions.get(session_id)

        context = "\n".join(format_listing(i, r) for i, r in enumerate(results, 1)) or "(Không có phòng khớp)"
        notes = []
        if relaxed:
            notes.append("Không có phòng khớp hoàn toàn; đã nới lỏng: " + ", ".join(relaxed) + ".")
        if sess.last_listings:
            prev = "; ".join(f"{c['title']} ({format_vnd(c['price'])} đồng/{c.get('unit', 'đêm')})" for c in sess.last_listings)
            notes.append("Phòng đã giới thiệu ở lượt trước: " + prev + ".")
        user_msg = (f"Câu hỏi của khách: {query}\n"
                    f"Điều kiện đã hiểu: {f.to_dict() or 'không có'}\n"
                    + ("\n".join(notes) + "\n" if notes else "")
                    + f"### DỮ LIỆU: phòng phù hợp ###\n{context}")
        if results:
            answer = self._ask_llm(session_id, user_msg) or self._fallback_listings(results, relaxed)
        else:
            answer = self._no_results_reply(f)
        return self._reply(answer, LISTING_ROUTE, cards=cards, filters=f.to_dict(), relaxed=relaxed)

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
        if any(phrase in text for phrase in ("cam on", "thanks", "thank you")):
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
        results = self.retriever.search(query, f, self.top_k)
        relaxed: list[str] = []
        used = f
        steps = [("khu vực", lambda x: replace(x, location=None), lambda x: bool(x.location)),
                 ("khoảng giá", lambda x: replace(x, min_price=None, max_price=None),
                  lambda x: x.min_price is not None or x.max_price is not None),
                 ("số khách", lambda x: replace(x, guests=None), lambda x: bool(x.guests))]
        for label, relax, applicable in steps:
            if results:
                break
            if applicable(used):
                used = relax(used)
                results = self.retriever.search(query, used, self.top_k)
                if results:
                    relaxed.append(label)
        return results, relaxed, used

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
        lines = [f"{i}. {r['title']} – {r.get('locationText', '')} – "
                 f"{format_vnd(r['price'])} đồng/{r.get('unit', 'đêm')}" for i, r in enumerate(results, 1)]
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
