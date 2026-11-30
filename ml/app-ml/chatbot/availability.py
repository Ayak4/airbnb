"""Parse requested stay dates and check hotel inventory against MongoDB bookings."""
from __future__ import annotations

import os
import re
from dataclasses import dataclass
from datetime import date, datetime
from typing import Protocol

from .text_utils import norm


_DATE_PATTERN = re.compile(
    r"(?<!\d)(?P<iso>\d{4}-\d{1,2}-\d{1,2})(?!\d)"
    r"|(?<!\d)(?P<dmy>\d{1,2}[./-]\d{1,2}(?:[./-]\d{4})?)(?!\d)"
)
_DATE_INTENT = re.compile(
    r"\b(?:ngay|tu ngay|den ngay|nhan phong|tra phong|check[\s-]?in|"
    r"check[\s-]?out|cuoi tuan|tuan nay|thang nay|dem nay)\b"
)


@dataclass(frozen=True)
class StayDates:
    check_in: date
    check_out: date


@dataclass(frozen=True)
class StayDateParse:
    dates: StayDates | None = None
    requested: bool = False
    error: str | None = None


class AvailabilityChecker(Protocol):
    def check(self, listing_ids: list[str], dates: StayDates) -> dict[str, dict]: ...


def evaluate_listing_availability(
    listing: dict | None,
    room_types: list[dict],
    reservations: list[dict],
) -> dict:
    if not listing:
        return {"status": "unknown"}
    if listing.get("isAvailable") is False:
        return {"status": "full", "roomTypes": []}
    if listing.get("listingType") not in ("hotel", "homestay") or not room_types:
        return {"status": "unknown"}

    available_rooms = []
    for room in room_types:
        room_id = room["_id"]
        reserved = sum(
            reservation.get("roomTypeId") in (None, room_id)
            for reservation in reservations
        )
        inventory = room.get("totalRooms")
        if inventory is None:
            inventory = listing.get("roomCount")
        if inventory is None:
            inventory = 1
        inventory = int(inventory)
        if reserved < inventory:
            available_rooms.append({
                "name": room.get("name", "Loại phòng"),
                "price": room.get("price"),
                "remainingRooms": inventory - reserved,
            })
    return {
        "status": "available" if available_rooms else "full",
        "roomTypes": available_rooms,
    }


def _parse_date(value: str, today: date) -> date:
    if "-" in value and len(value.split("-", 1)[0]) == 4:
        return date.fromisoformat(value)

    parts = re.split(r"[./-]", value)
    day, month = int(parts[0]), int(parts[1])
    year = int(parts[2]) if len(parts) == 3 else today.year
    return date(year, month, day)


def parse_stay_dates(query: str, today: date | None = None) -> StayDateParse:
    """Parse two explicit dates (DD/MM[/YYYY] or YYYY-MM-DD) from a query."""
    today = today or date.today()
    date_matches = list(_DATE_PATTERN.finditer(query or ""))
    requested = bool(date_matches) or bool(_DATE_INTENT.search(norm(query or "")))
    if not date_matches:
        return StayDateParse(requested=requested)
    if len(date_matches) != 2:
        return StayDateParse(requested=True)

    try:
        raw_dates = [match.group("iso") or match.group("dmy") for match in date_matches]
        check_in = _parse_date(raw_dates[0], today)
        check_out = _parse_date(raw_dates[1], today)
        if len(raw_dates[1].split("-")) == 2 or len(re.split(r"[./-]", raw_dates[1])) == 2:
            if check_out < check_in:
                check_out = date(check_in.year + 1, check_out.month, check_out.day)
    except ValueError:
        return StayDateParse(
            requested=True,
            error="Ngày bạn nhập không hợp lệ. Vui lòng nhập ngày theo dạng DD/MM/YYYY.",
        )

    if check_in < today or check_out <= check_in:
        return StayDateParse(
            requested=True,
            error="Ngày trả phòng phải sau ngày nhận phòng và ngày nhận phòng không được ở quá khứ.",
        )
    return StayDateParse(dates=StayDates(check_in, check_out), requested=True)


class MongoAvailabilityChecker:
    """Check current hotel room inventory; no availability history is cached."""

    def check(self, listing_ids: list[str], dates: StayDates) -> dict[str, dict]:
        from bson import ObjectId
        from bson.errors import InvalidId
        from pymongo import MongoClient

        uri = os.getenv("MONGODB_URI") or os.getenv("DATABASE_URL")
        if not uri:
            raise RuntimeError("MONGODB_URI or DATABASE_URL is required for date availability checks")

        valid_ids = {}
        for listing_id in listing_ids:
            try:
                valid_ids[listing_id] = ObjectId(listing_id)
            except InvalidId:
                continue
        if not valid_ids:
            return {listing_id: {"status": "unknown"} for listing_id in listing_ids}

        client = MongoClient(uri, serverSelectionTimeoutMS=3000)
        try:
            db = client.get_default_database()
            listing_docs = {
                str(doc["_id"]): doc
                for doc in db["Listing"].find(
                    {"_id": {"$in": list(valid_ids.values())}},
                    {"isAvailable": 1, "listingType": 1, "roomCount": 1},
                )
            }
            room_types_by_listing: dict[str, list[dict]] = {}
            for room in db["RoomType"].find(
                {"listingId": {"$in": list(valid_ids.values())}},
                {"listingId": 1, "name": 1, "price": 1, "totalRooms": 1},
            ):
                room_types_by_listing.setdefault(str(room["listingId"]), []).append(room)

            reservations_by_listing: dict[str, list[dict]] = {}
            if listing_docs:
                overlapping = db["Reservation"].find(
                    {
                        "listingId": {"$in": [doc["_id"] for doc in listing_docs.values()]},
                        "startDate": {"$lt": datetime.combine(dates.check_out, datetime.min.time()).replace(tzinfo=None)},
                        "endDate": {"$gt": datetime.combine(dates.check_in, datetime.min.time()).replace(tzinfo=None)},
                    },
                    {"listingId": 1, "roomTypeId": 1},
                )
                for reservation in overlapping:
                    reservations_by_listing.setdefault(str(reservation["listingId"]), []).append(reservation)

            result = {}
            for listing_id in listing_ids:
                listing = listing_docs.get(listing_id)
                result[listing_id] = evaluate_listing_availability(
                    listing,
                    room_types_by_listing.get(listing_id, []),
                    reservations_by_listing.get(listing_id, []),
                )
            return result
        finally:
            client.close()
