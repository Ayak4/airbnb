from chatbot.filters import Filters, matches, parse_filters, parse_price
from chatbot.listing_utils import HOMESTAY, HOTEL, RENTAL, location_alias, unit_vi
from chatbot.memory import SemanticCache, SessionStore
from chatbot.retriever import rrf_fuse
from chatbot.router import Route, SemanticRouter
from chatbot.samples import (CHITCHAT_ROUTE, FAQ_ROUTE, LISTING_ROUTE,
                             chitchatSample, faqSample, listingSample)
from chatbot.text_utils import norm
from tests.conftest import FakeLLM


# ───────────── filters ─────────────
def test_price_max_with_unit():
    f = parse_filters("tìm phòng trọ dưới 2 triệu")
    assert f.listing_types == [RENTAL] and f.max_price == 2_000_000 and f.min_price is None


def test_price_variants():
    assert parse_price(norm("dưới 500k")) == (None, 500_000)
    assert parse_price(norm("tối đa 1tr5")) == (None, 1_500_000)
    assert parse_price(norm("từ 1 triệu đến 2 triệu")) == (1_000_000, 2_000_000)
    assert parse_price(norm("trên 3 triệu")) == (3_000_000, None)
    lo, hi = parse_price(norm("khoảng 3 triệu"))
    assert lo < 3_000_000 < hi


def test_guests_are_not_prices():
    f = parse_filters("homestay cho 4 người")
    assert f.guests == 4 and f.max_price is None and f.min_price is None
    assert f.listing_types == [HOMESTAY]
    assert parse_filters("từ 2 người").min_price is None


def test_location_and_amenities():
    f = parse_filters("phòng trọ có wifi và máy lạnh ở Cần Thơ", ["Cần Thơ", "Đà Lạt"])
    assert f.location == "Cần Thơ" and {"wifi", "may lanh"} <= set(f.amenities)


def test_mixed_type_keywords_give_no_type():
    assert parse_filters("phòng trọ hoặc homestay").listing_types == []


def test_hotel_vs_homestay_keywords():
    assert parse_filters("khách sạn gần biển").listing_types == [HOTEL]
    assert parse_filters("homestay đẹp").listing_types == [HOMESTAY]
    assert parse_filters("villa cho nhóm bạn").listing_types == [HOMESTAY, HOTEL]


def test_location_alias_strips_admin_prefix_but_not_numbers():
    assert location_alias("Thành phố Hà Nội") == "Hà Nội"
    assert location_alias("Quận Hoàn Kiếm") == "Hoàn Kiếm"
    assert location_alias("Phường 3") == "Phường 3"
    assert location_alias("Quận 1") == "Quận 1"


def test_unit_labels():
    assert unit_vi("month", HOMESTAY) == "tháng" and unit_vi("night", RENTAL) == "đêm"
    assert unit_vi(None, RENTAL) == "tháng" and unit_vi(None, HOTEL) == "đêm"


def test_saigon_alias_matches_ho_chi_minh():
    assert parse_filters("khách sạn ở Sài Gòn", ["Hồ Chí Minh"]).location == "Hồ Chí Minh"


def test_matches():
    meta = {"listingType": RENTAL, "price": 1_800_000, "guestCount": 2,
            "province": "Thành phố Cần Thơ", "district": "Quận Ninh Kiều", "ward": "Phường Xuân Khánh"}
    assert matches(meta, Filters(listing_types=[RENTAL], max_price=2_000_000, location="Cần Thơ"))
    assert matches(meta, Filters(location="Ninh Kiều"))
    assert not matches(meta, Filters(max_price=1_000_000))
    assert not matches(meta, Filters(guests=4))
    assert not matches(meta, Filters(location="Đà Lạt"))
    assert not matches(meta, Filters(listing_types=[HOTEL]))


# ───────────── fusion / retrieval ─────────────
def test_rrf_keeps_items_with_same_description():
    # the bakery bot keyed RRF by description and merged these two
    scores = rrf_fuse([["a", "b"], ["b", "c"]])
    assert set(scores) == {"a", "b", "c"} and scores["b"] > scores["a"] > scores["c"]


def test_search_applies_type_price_filters(service):
    f = parse_filters("phòng trọ dưới 2 triệu", service.retriever.known_locations())
    ids = {r["id"] for r in service.retriever.search("phòng trọ giá rẻ", f, k=5)}
    assert ids == {"l01", "l02"}


def test_search_location_filter(service):
    f = Filters(listing_types=[HOMESTAY, HOTEL], location="Đà Lạt")
    res = service.retriever.search("homestay", f, k=5)
    assert [r["id"] for r in res] == ["l04"]


def test_bm25_finds_exact_term(service):
    res = service.retriever.search("hồ bơi", Filters(), k=3)
    assert {"l05", "l06"} & {r["id"] for r in res}


# ───────────── router ─────────────
def test_router_plumbing(embedder):
    router = SemanticRouter([Route(LISTING_ROUTE, listingSample), Route(FAQ_ROUTE, faqSample),
                             Route(CHITCHAT_ROUTE, chitchatSample)], embedder)
    assert router.guide("chính sách hủy phòng của homestay thế nào")[1] == FAQ_ROUTE
    assert router.guide("tìm phòng trọ giá rẻ gần trường đại học")[1] == LISTING_ROUTE
    assert router.guide("xin chào bạn khỏe không")[1] == CHITCHAT_ROUTE


# ───────────── memory ─────────────
def test_history_is_bounded_and_starts_with_user():
    s = SessionStore()
    for i in range(20):
        s.add_turn("x", f"q{i}", f"a{i}")
    h = s.history("x", last_n=5)
    assert len(s.get("x").messages) == 12 and h[0]["role"] == "user"


def test_semantic_cache(embedder):
    c = SemanticCache(threshold=0.9)
    v = embedder.encode(["chính sách hủy phòng"])[0]
    assert c.get(v) is None
    c.put(v, "ans")
    assert c.get(v) == "ans"
    assert c.get(embedder.encode(["tìm phòng trọ giá rẻ"])[0]) is None


# ───────────── service ─────────────
def test_listing_search_end_to_end(service):
    out = service.handle("s1", "phòng trọ dưới 2 triệu ở Cần Thơ")
    assert out["route"] == LISTING_ROUTE
    assert set(out["listingIds"]) == {"l01", "l02"} and not out["relaxed"]
    assert "đồng/tháng" in out["answer"]


def test_relaxes_location_when_nothing_matches(service):
    out = service.handle("s2", "phòng trọ ở Đà Lạt")
    assert out["relaxed"] == ["khu vực"] and out["listingIds"]
    assert all(c["listingType"] == RENTAL for c in out["cards"])


def test_faq_without_llm_returns_policy_text(service):
    out = service.handle("s3", "chính sách hủy phòng homestay như thế nào")
    assert out["route"] == FAQ_ROUTE and "chính sách hủy" in out["answer"].lower()


def test_greeting_does_not_call_llm(service):
    llm = FakeLLM()
    service.llm = llm
    out = service.handle("s4", "Xin chào")
    assert out["route"] == CHITCHAT_ROUTE and llm.calls == []


def test_greeting_after_chat_does_not_repeat_search_intake(service):
    service.handle("returning-greeting", "tìm phòng trọ ở Cần Thơ")
    second = service.handle("returning-greeting", "Chào bạn")

    assert "tiếp tục hỗ trợ" in second["answer"]
    assert "khu vực nào" not in second["answer"]


def test_thanks_fallback_does_not_repeat_greeting_question(service):
    out = service.handle("thanks", "Cảm ơn bạn nhé")

    assert "Không có gì" in out["answer"]
    assert "khu vực nào" not in out["answer"]


def test_no_results_only_suggests_relaxing_applied_filters(service):
    service.retriever.search = lambda query, filters, k: []
    out = service.handle("no-results-budget", "phòng trọ dưới 500 nghìn")

    assert out["listingIds"] == []
    assert "ngân sách" in out["answer"]
    assert "khu vực" not in out["answer"]


def test_faq_cache_hit_on_second_identical_question(service):
    service.llm = FakeLLM("trả lời từ LLM")
    first = service.handle("s5", "làm sao để đặt phòng trên website")
    second = service.handle("s6", "làm sao để đặt phòng trên website")
    assert not first["cached"] and second["cached"] and second["answer"] == "trả lời từ LLM"
    assert len(service.llm.calls) == 1


def test_llm_prompt_contains_data_and_previous_listings(service):
    service.llm = FakeLLM("ok")
    service.handle("s7", "phòng trọ dưới 2 triệu")
    service.handle("s7", "phòng nào có máy giặt")
    system, messages = service.llm.calls[-1]
    last = messages[-1]["content"]
    assert "DỮ LIỆU" in system and "Phòng đã giới thiệu ở lượt trước" in last and "đồng/tháng" in last


def test_llm_failure_falls_back(service):
    class Boom:
        def complete(self, *a, **k):
            raise RuntimeError("quota")
    service.llm = Boom()
    out = service.handle("s8", "tìm phòng trọ dưới 2 triệu")
    assert out["listingIds"] and out["answer"].startswith("Mình tìm được")


def test_empty_and_long_input(service):
    assert service.handle("s9", "   ")["route"] == "chitchat"
    assert service.handle("s9", "phòng " * 1000)["route"]


# ───────────── real-schema behaviour ─────────────
def test_pending_listings_are_not_indexed(service):
    assert service.retriever.listings.count() == 8          # l09 is pending
    ids = {r["id"] for r in service.retriever.search("phòng trọ", Filters(), k=20)}
    assert "l09" not in ids


def test_upsert_removes_listing_that_is_no_longer_approved(service, listings):
    l01 = dict(next(l for l in listings if l["id"] == "l01"), status="pending")
    assert service.retriever.upsert_listings([l01]) == {"indexed": 0, "removed": 1}
    assert "l01" not in {r["id"] for r in service.retriever.search("phòng trọ", Filters(), k=20)}


def test_known_locations_use_unprefixed_names(service):
    locs = set(service.retriever.known_locations())
    assert {"Cần Thơ", "Ninh Kiều", "Hà Nội", "Đà Lạt", "Phường 3"} <= locs
    assert "Thành phố Cần Thơ" not in locs


def test_hotel_search_by_district_returns_room_types(service):
    out = service.handle("h1", "khách sạn ở Hoàn Kiếm")
    assert out["listingIds"] == ["l08"]
    assert out["cards"][0]["unit"] == "đêm" and out["cards"][0]["location"].endswith("Hà Nội")


def test_room_types_and_units_reach_the_llm_prompt(service):
    service.llm = FakeLLM("ok")
    service.handle("h2", "khách sạn ở Nha Trang")
    prompt = service.llm.calls[-1][1][-1]["content"]
    assert "Deluxe Double" in prompt and "đồng/đêm" in prompt and "Khách sạn" in prompt


def test_listing_without_type_is_treated_as_travel_stay(service):
    legacy = {"id": "old1", "title": "Nhà cũ", "description": "x", "price": 700000, "status": "approved",
              "province": "Thành phố Cần Thơ", "district": "Quận Ninh Kiều"}
    service.retriever.upsert_listings([legacy])
    f = Filters(listing_types=[HOMESTAY, HOTEL])
    assert "old1" in {r["id"] for r in service.retriever.search("nhà cũ", f, k=20)}
    assert "old1" not in {r["id"] for r in service.retriever.search("nhà cũ", Filters(listing_types=[RENTAL]), k=20)}
