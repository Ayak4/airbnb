"""Index listings into the chatbot's vector store.

Replaces extract_urls.py + data_store.ipynb of the bakery bot (which scraped a
website). Listings already live in MongoDB, so we read them directly.

  python -m chatbot.ingest --from-mongo          # needs MONGODB_URI (your DATABASE_URL)
  python -m chatbot.ingest --from-json chatbot/sample_listings.json   # dev data
Run it again (or call POST /chat/index) whenever listings change: upserts are idempotent.
"""
from __future__ import annotations

import argparse
import json
import os
from collections import defaultdict

from dotenv import load_dotenv

from .embeddings import SBertEmbedder
from .retriever import ListingRetriever

load_dotenv()

LISTING_FIELDS = ("title", "description", "price", "priceUnit", "listingType", "locationValue",
                  "address", "addressDetail", "province", "district", "ward", "category", "roomCount",
                  "bathroomCount", "guestCount",
                  "electricityPrice", "waterPrice", "deposit", "cancellationPolicy", "imageSrc")


def _location_part(value: str | None) -> str:
    if not value:
        return ""
    prefixes = ("thành phố", "tỉnh", "quận", "huyện", "thị xã", "thị trấn", "phường", "xã")
    stripped = value.strip()
    lowered = stripped.casefold()
    for prefix in prefixes:
        if lowered.startswith(prefix + " "):
            return stripped[len(prefix):].strip()
    return stripped


def listing_from_document(
    doc: dict,
    reputation: float = 0.5,
    room_types: list[dict] | None = None,
) -> dict:
    item = {k: doc[k] for k in LISTING_FIELDS if doc.get(k) is not None}
    item["id"] = str(doc["_id"])
    item["reputation"] = reputation
    item["locationValue"] = doc.get("locationValue") or ", ".join(
        part for part in (
            _location_part(doc.get("district")),
            _location_part(doc.get("province")),
            _location_part(doc.get("ward")),
        ) if part
    )
    item["address"] = doc.get("address") or doc.get("addressDetail") or ""
    item["roomTypes"] = room_types or []
    return item


def load_from_mongo(uri: str | None = None) -> list[dict]:
    from pymongo import MongoClient
    client = MongoClient(uri or os.environ.get("MONGODB_URI") or os.environ["DATABASE_URL"])
    db = client.get_default_database()
    rep = {str(r["listingId"]): float(r.get("overallScore", 0.5))
           for r in db["ReputationScore"].find({}, {"listingId": 1, "overallScore": 1})}
    room_types_by_listing = defaultdict(list)
    for room in db["RoomType"].find({}, {"listingId": 1, "name": 1, "price": 1}):
        if room.get("listingId") is not None:
            room_types_by_listing[str(room["listingId"])].append({
                "name": room.get("name", ""),
                "price": room.get("price"),
            })
    try:
        return [
            listing_from_document(
                doc,
                rep.get(str(doc["_id"]), 0.5),
                room_types_by_listing.get(str(doc["_id"]), []),
            )
            for doc in db["Listing"].find({"status": "approved"})
        ]
    finally:
        client.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--from-mongo", action="store_true")
    ap.add_argument("--from-json")
    ap.add_argument("--db-path", default=os.getenv("CHROMA_PATH", "./data/chroma"))
    args = ap.parse_args()

    if args.from_json:
        with open(args.from_json, encoding="utf8") as fh:
            listings = json.load(fh)
    elif args.from_mongo:
        listings = load_from_mongo()
    else:
        ap.error("choose --from-mongo or --from-json")

    retriever = ListingRetriever(SBertEmbedder(), args.db_path)
    n = retriever.upsert_listings(listings)
    print(f"Indexed {n} listings into {args.db_path}")


if __name__ == "__main__":
    main()
