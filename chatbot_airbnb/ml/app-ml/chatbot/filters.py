"""Query understanding for accommodation search.

The bakery bot only had a hand-written category keyword map. For rental rooms and
homestays the important constraints are structured (type, price, guests, location),
so we extract them with deterministic rules and apply them as metadata filters
*before* ranking. Rules are cheap, testable and need no LLM call.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field, asdict
from typing import Optional

from .listing_utils import HOMESTAY, HOTEL, RENTAL, TRAVEL_TYPES, location_alias  # noqa: F401
from .text_utils import norm

_UNIT = {"trieu": 1_000_000, "tr": 1_000_000, "m": 1_000_000,
         "k": 1_000, "nghin": 1_000, "ngan": 1_000,
         "d": 1, "vnd": 1, "dong": 1}
_NUM = r"(\d+(?:[.,]\d+)?)"
_UNITS = r"(trieu|tr|m|nghin|ngan|k|vnd|dong|d)"

_RENTAL_KW = [r"\btro\b", r"phong tro", r"nha tro", r"thue thang", r"theo thang",
              r"dai han", r"phong cho thue", r"sinh vien", r"ky tuc"]
_HOTEL_KW = [r"khach san", r"\bhotel\b"]
_HOMESTAY_KW = [r"homestay"]
_TRAVEL_KW = [r"resort", r"villa", r"biet thu", r"nghi duong", r"theo dem", r"qua dem",
              r"du lich", r"cuoi tuan", r"\d+ dem\b"]
_PLACE_ALIASES = {r"sai gon": "ho chi minh", r"tp ?hcm": "ho chi minh", r"\bhcm\b": "ho chi minh"}

AMENITY_KW = {
    "wifi": ["wifi", "wi-fi", "internet"],
    "may lanh": ["may lanh", "dieu hoa"],
    "bep": ["bep", "nau an"],
    "ban cong": ["ban cong"],
    "may giat": ["may giat"],
    "thu cung": ["thu cung", "cho meo"],
    "gui xe": ["gui xe", "do xe", "bai xe", "cho de xe", "parking"],
    "ho boi": ["ho boi", "be boi"],
    "gac lung": ["gac lung", "gac"],
    "noi that": ["noi that"],
}


@dataclass
class Filters:
    listing_types: list = field(default_factory=list)   # subset of rental_room|homestay|hotel
    min_price: Optional[int] = None
    max_price: Optional[int] = None
    guests: Optional[int] = None
    location: Optional[str] = None
    amenities: list = field(default_factory=list)

    def is_empty(self) -> bool:
        return not any([self.listing_types, self.min_price, self.max_price,
                        self.guests, self.location, self.amenities])

    def to_dict(self) -> dict:
        return {k: v for k, v in asdict(self).items() if v}


def _to_number(s: str) -> float:
    if re.fullmatch(r"\d{1,3}(\.\d{3})+", s):      # 1.500.000
        return float(s.replace(".", ""))
    return float(s.replace(",", "."))


def _amount(num: str, unit: Optional[str]) -> Optional[int]:
    v = _to_number(num)
    if unit:
        return int(v * _UNIT[unit])
    return int(v) if v >= 10_000 else None          # bare small numbers are not prices


def parse_price(t: str) -> tuple[Optional[int], Optional[int]]:
    """Return (min_price, max_price) in VND from a normalized query."""
    t = re.sub(r"(\d+)\s*(?:trieu|tr)\s*(\d)\b", r"\1.\2tr", t)   # 1tr5 -> 1.5tr

    m = re.search(rf"(?:tu\s*)?{_NUM}\s*{_UNITS}?\s*(?:den|toi|-)\s*{_NUM}\s*{_UNITS}\b", t)
    if m:
        unit2 = m.group(4)
        lo, hi = _amount(m.group(1), m.group(2) or unit2), _amount(m.group(3), unit2)
        if lo and hi:
            return min(lo, hi), max(lo, hi)

    m = re.search(rf"(?:duoi|toi da|khong qua|re hon|nho hon|<=|<|max)\s*{_NUM}\s*{_UNITS}?\b", t)
    if m:
        v = _amount(m.group(1), m.group(2))
        if v:
            return None, v

    m = re.search(rf"(?:tren|it nhat|toi thieu|lon hon|>=|>|tu)\s*{_NUM}\s*{_UNITS}\b", t)
    if m:
        v = _amount(m.group(1), m.group(2))
        if v:
            return v, None

    m = re.search(rf"(?:khoang|tam|quanh|gan|gia|ngan sach)\s*{_NUM}\s*{_UNITS}\b", t)
    if m:
        v = _amount(m.group(1), m.group(2))
        if v:
            return int(v * 0.75), int(v * 1.25)
    return None, None


def parse_filters(query: str, known_locations: list[str] | None = None) -> Filters:
    t = norm(query)
    f = Filters()

    is_rental = any(re.search(p, t) for p in _RENTAL_KW)
    travel: set[str] = set()
    if any(re.search(p, t) for p in _HOTEL_KW):
        travel.add(HOTEL)
    if any(re.search(p, t) for p in _HOMESTAY_KW):
        travel.add(HOMESTAY)
    if any(re.search(p, t) for p in _TRAVEL_KW):
        travel.update(TRAVEL_TYPES)
    if is_rental and not travel:
        f.listing_types = [RENTAL]
    elif travel and not is_rental:
        f.listing_types = [x for x in TRAVEL_TYPES if x in travel]

    f.min_price, f.max_price = parse_price(t)

    g = re.search(r"(\d+)\s*(?:nguoi|khach)\b", t)
    if g and 0 < int(g.group(1)) <= 50:
        f.guests = int(g.group(1))

    for pattern, repl in _PLACE_ALIASES.items():
        t = re.sub(pattern, repl, t)
    for loc in sorted(known_locations or [], key=len, reverse=True):
        n = norm(loc)
        if n and re.search(rf"(?<![a-z0-9]){re.escape(n)}(?![a-z0-9])", t):
            f.location = loc
            break

    f.amenities = [k for k, variants in AMENITY_KW.items() if any(v in t for v in variants)]
    return f


def matches(meta: dict, f: Filters) -> bool:
    """Python-side check, used for BM25 candidates and location post-filtering."""
    if f.listing_types and meta.get("listingType") not in f.listing_types:
        return False
    price = meta.get("price")
    if price is not None:
        if f.max_price is not None and price > f.max_price:
            return False
        if f.min_price is not None and price < f.min_price:
            return False
    if f.guests and meta.get("guestCount", 0) < f.guests:
        return False
    if f.location:
        haystack = norm(" ".join(str(meta.get(k, "")) for k in
                                 ("province", "district", "ward", "addressDetail")))
        if norm(f.location) not in haystack:
            return False
    return True


def chroma_where(f: Filters) -> Optional[dict]:
    """Metadata filter pushed down to ChromaDB (location is handled in Python)."""
    conds = []
    if f.listing_types:
        conds.append({"listingType": {"$in": f.listing_types}})
    if f.max_price is not None:
        conds.append({"price": {"$lte": f.max_price}})
    if f.min_price is not None:
        conds.append({"price": {"$gte": f.min_price}})
    if f.guests:
        conds.append({"guestCount": {"$gte": f.guests}})
    if not conds:
        return None
    return conds[0] if len(conds) == 1 else {"$and": conds}
