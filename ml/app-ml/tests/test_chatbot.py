from chatbot.filters import Filters, HOTEL, HOMESTAY, RENTAL, matches, parse_filters, parse_price
from chatbot.availability import StayDates, evaluate_listing_availability, parse_stay_dates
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
    assert f.listing_types == [RENTAL] and f.max_price == 1_999_999 and f.min_price is None
    assert parse_filters("phòng trọ tối đa 2 triệu").max_price == 2_000_000
    boundary = {"listingType": RENTAL, "price": 2_000_000}
    assert not matches(boundary, f)
    assert matches(boundary, parse_filters("phòng trọ tối đa 2 triệu"))


def test_price_variants():
    assert parse_price(norm("dưới 500k")) == (None, 500_000)
    assert parse_filters("phòng trọ dưới 1 triệu rưỡi").max_price == 1_499_999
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
    assert parse_filters("phòng trọ dưới 1 triệu rưỡi", ["1", "Cần Thơ"]).location is None


def test_mixed_type_keywords_give_no_type():
    assert parse_filters("phòng trọ hoặc homestay").listing_types == [RENTAL, HOMESTAY]


def test_hotel_and_homestay_queries_select_distinct_types():
    assert parse_filters("tìm khách sạn gần biển").listing_types == [HOTEL]
    assert parse_filters("tìm homestay gần biển").listing_types == [HOMESTAY]


def test_mongo_listing_conversion_includes_hotel_room_types():
    from chatbot.ingest import listing_from_document

    listing = listing_from_document(
        {
            "_id": "hotel-ingest",
            "listingType": HOTEL,
            "province": "Thành phố Cần Thơ",
            "district": "Quận Ninh Kiều",
            "ward": "Phường Xuân Khánh",
        },
        room_types=[{"name": "Deluxe", "price": 1_200_000}],
    )

    assert listing["listingType"] == HOTEL
    assert listing["roomTypes"] == [{"name": "Deluxe", "price": 1_200_000}]


def test_matches():
    meta = {"listingType": RENTAL, "price": 1_800_000, "guestCount": 2, "locationValue": "Ninh Kiều, Cần Thơ"}
    assert matches(meta, Filters(listing_types=[RENTAL], max_price=2_000_000, location="Cần Thơ"))
    assert matches({"listingType": HOTEL}, Filters(listing_types=[HOTEL]))
    assert not matches({"listingType": HOTEL}, Filters(listing_types=[HOMESTAY]))
    assert not matches(meta, Filters(max_price=1_000_000))
    assert not matches(meta, Filters(guests=4))
    assert not matches(meta, Filters(location="Đà Lạt"))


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
    f = Filters(listing_types=[HOMESTAY], location="Đà Lạt")
    res = service.retriever.search("homestay", f, k=5)
    assert [r["id"] for r in res] == ["l04"]


def test_search_supports_airbnb_hotel_type_and_price_unit(service):
    service.retriever.upsert_listings([{
        "id": "hotel-test", "title": "Khách sạn thử nghiệm", "description": "Lưu trú tại Đà Lạt",
        "price": 900_000, "priceUnit": "night", "listingType": "hotel",
        "locationValue": "Đà Lạt",
    }])
    results = service.retriever.search("khách sạn", Filters(listing_types=[HOTEL]), k=10)
    hotel = next(result for result in results if result["id"] == "hotel-test")
    assert hotel["priceUnit"] == "đêm"


def test_hotel_chat_returns_hotel_room_types_without_homestays(service):
    service.retriever.upsert_listings([
        {
            "id": "hotel-chat", "title": "Khách sạn thử nghiệm", "description": "Gần trung tâm Đà Lạt",
            "price": 900_000, "priceUnit": "night", "listingType": HOTEL,
            "locationValue": "Đà Lạt", "roomTypes": [
                {"name": "Deluxe Double", "price": 1_200_000},
                {"name": "Family Suite", "price": 2_100_000},
            ],
        },
        {
            "id": "homestay-chat", "title": "Homestay thử nghiệm", "description": "Gần trung tâm Đà Lạt",
            "price": 800_000, "priceUnit": "night", "listingType": HOMESTAY,
            "locationValue": "Đà Lạt",
        },
    ])

    out = service.handle("hotel-search", "Tìm khách sạn ở Đà Lạt")

    assert out["listingIds"] == ["hotel-chat"]
    assert out["cards"][0]["listingType"] == HOTEL
    assert "Deluxe Double" in out["cards"][0]["roomTypes"]
    assert "Family Suite" in out["answer"]


def test_stay_date_parser_supports_vietnamese_dates_and_rejects_invalid_ranges():
    from datetime import date

    parsed = parse_stay_dates(
        "khách sạn từ 20/11/2026 đến 23/11/2026",
        today=date(2026, 11, 1),
    )
    assert parsed.dates == StayDates(date(2026, 11, 20), date(2026, 11, 23))

    incomplete = parse_stay_dates("khách sạn nhận phòng ngày 20/11/2026")
    assert incomplete.requested and incomplete.dates is None and not incomplete.error
    relative = parse_stay_dates("khách sạn cuối tuần này")
    assert relative.requested and relative.dates is None

    invalid = parse_stay_dates(
        "khách sạn từ 23/11/2026 đến 20/11/2026",
        today=date(2026, 11, 1),
    )
    assert invalid.error


def test_hotel_inventory_counts_room_type_and_listing_wide_reservations():
    listing = {"listingType": HOTEL, "isAvailable": True, "roomCount": 8}
    rooms = [
        {"_id": "standard", "name": "Standard", "price": 900_000, "totalRooms": 3},
        {"_id": "suite", "name": "Suite", "price": 1_500_000, "totalRooms": 2},
    ]

    status = evaluate_listing_availability(
        listing,
        rooms,
        [
            {"roomTypeId": "standard"},
            {"roomTypeId": None},
        ],
    )

    assert status == {
        "status": "available",
        "roomTypes": [
            {"name": "Standard", "price": 900_000, "remainingRooms": 1},
            {"name": "Suite", "price": 1_500_000, "remainingRooms": 1},
        ],
    }
    assert evaluate_listing_availability(
        listing,
        [dict(rooms[0], totalRooms=2), dict(rooms[1], totalRooms=1)],
        [{"roomTypeId": "standard"}, {"roomTypeId": None}],
    ) == {"status": "full", "roomTypes": []}
    assert evaluate_listing_availability(
        {"listingType": HOTEL, "isAvailable": False},
        rooms,
        [],
    )["status"] == "full"
    assert evaluate_listing_availability(listing, [], [])["status"] == "unknown"


def test_date_search_excludes_full_hotels_and_labels_unknown_inventory(service):
    from datetime import date, timedelta

    check_in = date.today() + timedelta(days=10)
    check_out = check_in + timedelta(days=2)
    query = (
        f"khách sạn ở Cần Thơ từ {check_in:%d/%m/%Y} "
        f"đến {check_out:%d/%m/%Y}"
    )
    service.retriever.upsert_listings([{
        "id": "hotel-available-test", "title": "Khách sạn còn phòng",
        "description": "Khách sạn tại Cần Thơ", "price": 1_000_000,
        "priceUnit": "night", "listingType": HOTEL, "locationValue": "Cần Thơ",
        "roomTypes": [{"name": "Deluxe", "price": 1_200_000}],
    }, {
        "id": "hotel-full-test", "title": "Khách sạn hết phòng",
        "description": "Khách sạn tại Cần Thơ", "price": 1_000_000,
        "priceUnit": "night", "listingType": HOTEL, "locationValue": "Cần Thơ",
    }])

    class FakeAvailabilityChecker:
        def check(self, listing_ids, dates):
            assert dates == StayDates(check_in, check_out)
            return {
                "hotel-available-test": {
                    "status": "available",
                    "roomTypes": [{"name": "Deluxe", "price": 1_200_000, "remainingRooms": 2}],
                },
                "hotel-full-test": {"status": "full", "roomTypes": []},
            }

    service.availability_checker = FakeAvailabilityChecker()
    out = service.handle("date-search", query)

    assert out["listingIds"] == ["hotel-available-test"]
    assert out["cards"][0]["availability"] == "available"
    assert out["cards"][0]["availableRoomTypes"][0]["remainingRooms"] == 2
    assert "còn trống" in out["answer"].lower()


def test_date_search_keeps_unverified_inventory_with_clear_warning(service):
    from datetime import date, timedelta

    check_in = date.today() + timedelta(days=12)
    check_out = check_in + timedelta(days=1)
    query = f"khách sạn ở Cần Thơ từ {check_in:%d/%m/%Y} đến {check_out:%d/%m/%Y}"
    service.retriever.upsert_listings([{
        "id": "hotel-unknown-test", "title": "Khách sạn chưa đồng bộ lịch",
        "description": "Khách sạn tại Cần Thơ", "price": 1_000_000,
        "priceUnit": "night", "listingType": HOTEL, "locationValue": "Cần Thơ",
    }])

    class UnknownAvailabilityChecker:
        def check(self, listing_ids, dates):
            return {}

    service.availability_checker = UnknownAvailabilityChecker()
    out = service.handle("date-search-unknown", query)

    assert "hotel-unknown-test" in out["listingIds"]
    assert out["cards"][0]["availability"] == "unknown"
    assert "chưa có đủ dữ liệu lịch phòng" in out["answer"].lower()


def test_date_only_followup_keeps_previous_hotel_search_filters(service):
    from datetime import date, timedelta

    check_in = date.today() + timedelta(days=14)
    check_out = check_in + timedelta(days=2)
    service.retriever.upsert_listings([{
        "id": "hotel-followup-test", "title": "Khách sạn Cần Thơ",
        "description": "Lưu trú tại Cần Thơ", "price": 1_000_000,
        "priceUnit": "night", "listingType": HOTEL, "locationValue": "Cần Thơ",
    }])

    class UnknownAvailabilityChecker:
        def check(self, listing_ids, dates):
            return {listing_id: {"status": "unknown"} for listing_id in listing_ids}

    service.availability_checker = UnknownAvailabilityChecker()
    service.handle("date-followup", "tìm khách sạn ở Cần Thơ")
    out = service.handle(
        "date-followup",
        f"từ {check_in:%d/%m/%Y} đến {check_out:%d/%m/%Y}",
    )

    assert out["filters"]["listing_types"] == [HOTEL]
    assert out["filters"]["location"] == "Cần Thơ"
    assert out["listingIds"] == ["hotel-followup-test"]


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


def test_does_not_recommend_outside_requested_location(service):
    out = service.handle("s2", "phòng trọ ở Đà Lạt")
    assert out["relaxed"] == []
    assert out["listingIds"] == []
    assert "chưa tìm thấy" in out["answer"].lower()


def test_followup_search_inherits_previous_location(service):
    service.handle("context", "tìm phòng trọ ở Cần Thơ")
    service.retriever.known_locations = lambda: ["1", "Cần Thơ"]
    out = service.handle("context", "phòng trọ dưới 1 triệu rưỡi")
    assert out["filters"]["location"] == "Cần Thơ"
    assert out["filters"]["max_price"] == 1_499_999
    assert out["listingIds"] == ["l02"]


def test_no_results_does_not_relax_explicit_budget(service):
    out = service.handle("budget", "phòng trọ dưới 500 nghìn ở Cần Thơ")
    assert out["relaxed"] == []
    assert out["listingIds"] == []
    assert "chưa tìm thấy" in out["answer"].lower()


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
