"""Helpers tied to the real Listing schema (province/district/ward, night|month, 3 types)."""
from __future__ import annotations

import re

RENTAL = "rental_room"
HOMESTAY = "homestay"
HOTEL = "hotel"
RENTAL_TYPES = [RENTAL]
TRAVEL_TYPES = [HOMESTAY, HOTEL]

TYPE_LABEL = {
    RENTAL: "Phòng trọ (thuê dài hạn)",
    HOMESTAY: "Homestay",
    HOTEL: "Khách sạn",
}
_UNIT_VI = {"night": "đêm", "month": "tháng"}
_ADMIN_PREFIX = re.compile(r"^(?:Thành phố|Tỉnh|Quận|Huyện|Thị xã|Thị trấn|Phường|Xã|TP\.?)\s+", re.I)


def normalize_type(raw) -> str:
    """Listings without listingType are treated as travel stays, like getListings.ts does."""
    return raw if raw in (RENTAL, HOMESTAY, HOTEL) else HOMESTAY


def unit_vi(price_unit, listing_type) -> str:
    if price_unit in _UNIT_VI:
        return _UNIT_VI[price_unit]
    return "tháng" if listing_type == RENTAL else "đêm"


def location_text(l: dict) -> str:
    return ", ".join(x for x in (l.get("ward"), l.get("district"), l.get("province")) if x)


def location_alias(name: str) -> str:
    """'Thành phố Hà Nội' -> 'Hà Nội'. Numeric names ('Phường 3', 'Quận 1') keep their prefix."""
    name = (name or "").strip()
    stripped = _ADMIN_PREFIX.sub("", name)
    return name if (not stripped or stripped.isdigit()) else stripped


def room_types_summary(room_types: list[dict] | None, limit: int = 400) -> str:
    items = [f"{r.get('name', '')}: {int(r['price']):,}".replace(",", ".") + " đồng"
             for r in (room_types or []) if r.get("price") is not None]
    return "; ".join(items)[:limit]
