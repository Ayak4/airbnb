"""Index listings into the chatbot's vector store.

Replaces extract_urls.py + data_store.ipynb of the bakery bot (which scraped a
website). Listings already live in MongoDB, so we read them directly.

  python -m chatbot.ingest --from-mongo          # needs MONGODB_URI (or DATABASE_URL)
  python -m chatbot.ingest --from-json chatbot/sample_listings.json   # dev data

Only `status == "approved"` listings are indexed, like getListings.ts. Re-run it (or
call POST /chat/index) whenever listings change: upserts are idempotent.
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

LISTING_FIELDS = ("title", "description", "price", "priceUnit", "listingType", "province", "district",
                  "ward", "addressDetail", "latitude", "longitude", "category", "roomCount",
                  "bathroomCount", "guestCount", "electricityPrice", "waterPrice", "deposit",
                  "cancellationPolicy", "imageSrc", "status")


def load_from_mongo(uri: str | None = None) -> list[dict]:
    from pymongo import MongoClient
    client = MongoClient(uri or os.environ.get("MONGODB_URI") or os.environ["DATABASE_URL"])
    db = client.get_default_database()

    reputation = {str(r["listingId"]): float(r.get("overallScore", 0.5))
                  for r in db["ReputationScore"].find({}, {"listingId": 1, "overallScore": 1})}
    room_types = defaultdict(list)
    for r in db[os.getenv("MONGO_ROOMTYPE_COLLECTION", "RoomType")].find({}, {"listingId": 1, "name": 1, "price": 1}):
        room_types[str(r["listingId"])].append({"name": r.get("name", ""), "price": r.get("price")})

    out = []
    for doc in db[os.getenv("MONGO_LISTING_COLLECTION", "Listing")].find({}):
        item = {k: doc.get(k) for k in LISTING_FIELDS if doc.get(k) is not None}
        item["id"] = str(doc["_id"])
        item["reputation"] = reputation.get(item["id"], 0.5)
        item["roomTypes"] = room_types.get(item["id"], [])
        out.append(item)
    return out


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
    res = retriever.upsert_listings(listings)
    print(f"Indexed {res['indexed']} approved listings, removed {res['removed']} others ({args.db_path})")


if __name__ == "__main__":
    main()
