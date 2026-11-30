"""Hybrid retrieval over listings (and FAQ) with metadata filtering.

Fixes compared with the bakery bot's `hybrid_search`:
  1. The "keyword" branch was another embedding query, so both lists were nearly
     identical. Here the second branch is real BM25 over normalised text.
  2. RRF deduplicated by `description`; products sharing a description were merged
     into one. Here fusion is keyed by listing id.
  3. Structured constraints (type, price, guests, location) are applied as filters
     instead of hoping the embedding captures "dưới 2 triệu".
"""
from __future__ import annotations

import json
import os
from typing import Optional

import chromadb
from rank_bm25 import BM25Okapi

from .embeddings import Embedder
from .filters import AMENITY_KW, Filters, chroma_where, matches
from .listing_utils import (HOTEL, RENTAL, TYPE_LABEL, location_alias, location_text,
                            normalize_type, room_types_summary, unit_vi)
from .text_utils import format_vnd, norm, tokenize

RRF_C = 60


def rrf_fuse(rank_lists: list[list[str]], c: int = RRF_C) -> dict[str, float]:
    """Reciprocal Rank Fusion over lists of ids (best first)."""
    scores: dict[str, float] = {}
    for ranked in rank_lists:
        for rank, _id in enumerate(ranked, start=1):
            scores[_id] = scores.get(_id, 0.0) + 1.0 / (rank + c)
    return scores


def listing_text(l: dict) -> str:
    """Natural-language description of a listing (what gets embedded)."""
    ltype = normalize_type(l.get("listingType"))
    unit = unit_vi(l.get("priceUnit"), ltype)
    parts = [
        f"{l.get('title', '')}.",
        f"{l.get('description', '')}.",
        f"Loại hình: {TYPE_LABEL[ltype]}.",
        f"Khu vực: {location_text(l)}. {l.get('addressDetail') or ''}",
    ]
    cats = l.get("category") or []
    if cats:
        parts.append("Đặc điểm: " + ", ".join(cats) + ".")
    parts.append(f"{l.get('roomCount', 1)} phòng ngủ, {l.get('bathroomCount', 1)} phòng tắm, "
                 f"tối đa {l.get('guestCount', 1)} khách.")
    parts.append(f"Giá {format_vnd(l.get('price', 0))} đồng mỗi {unit}.")
    if ltype == RENTAL:
        if l.get("electricityPrice") is not None:
            parts.append(f"Tiền điện {format_vnd(l['electricityPrice'])} đồng mỗi số.")
        if l.get("waterPrice") is not None:
            parts.append(f"Tiền nước {format_vnd(l['waterPrice'])} đồng.")
        if l.get("deposit") is not None:
            parts.append(f"Tiền cọc {format_vnd(l['deposit'])} đồng.")
    else:
        rooms = room_types_summary(l.get("roomTypes"))
        if rooms:
            parts.append(f"Các loại phòng: {rooms}.")
        if l.get("cancellationPolicy"):
            parts.append(f"Chính sách hủy: {l['cancellationPolicy']}.")
    return " ".join(p for p in parts if p.strip())


def listing_metadata(l: dict) -> dict:
    """Chroma metadata must be scalar and non-null."""
    ltype = normalize_type(l.get("listingType"))
    meta = {
        "title": l.get("title", ""),
        "description": (l.get("description") or "")[:600],
        "price": int(l.get("price", 0)),
        "unit": unit_vi(l.get("priceUnit"), ltype),
        "listingType": ltype,
        "province": l.get("province") or "",
        "district": l.get("district") or "",
        "ward": l.get("ward") or "",
        "addressDetail": l.get("addressDetail") or "",
        "locationText": location_text(l),
        "category": ", ".join(l.get("category") or []),
        "roomCount": int(l.get("roomCount", 1)),
        "bathroomCount": int(l.get("bathroomCount", 1)),
        "guestCount": int(l.get("guestCount", 1)),
        "imageSrc": l.get("imageSrc", ""),
        "reputation": float(l.get("reputation", 0.5)),
    }
    rooms = room_types_summary(l.get("roomTypes"))
    if rooms:
        meta["roomTypes"] = rooms
    for k in ("electricityPrice", "waterPrice", "deposit"):
        if l.get(k) is not None:
            meta[k] = int(l[k])
    if l.get("cancellationPolicy"):
        meta["cancellationPolicy"] = str(l["cancellationPolicy"])
    for k in ("latitude", "longitude"):
        if l.get(k) is not None:
            meta[k] = float(l[k])
    return meta


class ListingRetriever:
    def __init__(self, embedder: Embedder, db_path: str | None = None,
                 listing_collection: str = "listings", faq_collection: str = "faq"):
        db_path = db_path or os.getenv("CHROMA_PATH", "./data/chroma")
        self.embedder = embedder
        self.client = chromadb.PersistentClient(path=db_path)
        space = {"hnsw:space": "cosine"}
        self.listings = self.client.get_or_create_collection(
            listing_collection, embedding_function=None, metadata=space)
        self.faq = self.client.get_or_create_collection(
            faq_collection, embedding_function=None, metadata=space)
        self._bm25: Optional[BM25Okapi] = None
        self._bm25_ids: list[str] = []
        self._bm25_metas: list[dict] = []
        self._bm25_docs: list[str] = []

    # ───────────── indexing ─────────────
    def upsert_listings(self, listings: list[dict]) -> dict:
        """Index approved listings; drop the others (pending/rejected) from the index.

        Mirrors getListings.ts, which only shows `status == "approved"` to visitors.
        """
        approved = [l for l in listings if l.get("status") == "approved"]
        not_approved = [str(l["id"]) for l in listings if l.get("status") != "approved"]
        if not_approved:
            self.listings.delete(ids=not_approved)
        if approved:
            texts = [listing_text(l) for l in approved]
            self.listings.upsert(
                ids=[str(l["id"]) for l in approved],
                embeddings=self.embedder.encode(texts).tolist(),
                documents=[norm(t) for t in texts],     # normalised text = BM25 corpus
                metadatas=[listing_metadata(l) for l in approved],
            )
        self._bm25 = None
        return {"indexed": len(approved), "removed": len(not_approved)}

    def delete_listing(self, listing_id: str) -> None:
        self.listings.delete(ids=[str(listing_id)])
        self._bm25 = None

    def index_faq(self, items: list[dict]) -> int:
        if not items:
            return 0
        texts = [f"{i['question']} {i['answer']}" for i in items]
        self.faq.upsert(
            ids=[str(i["id"]) for i in items],
            embeddings=self.embedder.encode(texts).tolist(),
            documents=[i["answer"] for i in items],
            metadatas=[{"question": i["question"]} for i in items],
        )
        return len(items)

    def known_locations(self) -> list[str]:
        """Province / district / ward names without 'Thành phố', 'Quận', 'Phường'... prefixes."""
        if self.listings.count() == 0:
            return []
        names: set[str] = set()
        for m in self.listings.get(include=["metadatas"])["metadatas"]:
            for key in ("province", "district", "ward"):
                if m.get(key):
                    names.add(location_alias(m[key]))
        return sorted(names)

    # ───────────── search ─────────────
    def _ensure_bm25(self):
        if self._bm25 is not None:
            return
        data = self.listings.get(include=["documents", "metadatas"])
        self._bm25_ids = data["ids"]
        self._bm25_docs = data["documents"]
        self._bm25_metas = data["metadatas"]
        corpus = [tokenize(d) for d in self._bm25_docs] or [[""]]
        self._bm25 = BM25Okapi(corpus)

    def _vector_ids(self, query: str, f: Filters, n: int) -> tuple[list[str], dict]:
        total = self.listings.count()
        if total == 0:
            return [], {}
        res = self.listings.query(
            query_embeddings=self.embedder.encode([query]).tolist(),
            n_results=min(n, total),
            where=chroma_where(f),
            include=["metadatas", "documents", "distances"],
        )
        ids, info = [], {}
        for i, _id in enumerate(res["ids"][0]):
            meta = res["metadatas"][0][i]
            if not matches(meta, f):                # location post-filter
                continue
            ids.append(_id)
            info[_id] = {"meta": meta, "doc": res["documents"][0][i], "distance": res["distances"][0][i]}
        return ids, info

    def _bm25_ids_ranked(self, query: str, f: Filters, n: int) -> list[str]:
        self._ensure_bm25()
        if not self._bm25_ids:
            return []
        scores = self._bm25.get_scores(tokenize(query))
        order = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)
        ranked = []
        for i in order:
            if scores[i] <= 0:
                break
            if matches(self._bm25_metas[i], f):
                ranked.append(self._bm25_ids[i])
            if len(ranked) >= n:
                break
        return ranked

    def search(self, query: str, f: Filters | None = None, k: int = 5) -> list[dict]:
        f = f or Filters()
        n = max(k * 4, 20)
        vec_ids, info = self._vector_ids(query, f, n)
        bm_ids = self._bm25_ids_ranked(query, f, n)
        fused = rrf_fuse([vec_ids, bm_ids])

        # metadata for ids that only BM25 found
        self._ensure_bm25()
        pos = {i: p for p, i in enumerate(self._bm25_ids)}
        for _id in fused:
            if _id not in info and _id in pos:
                p = pos[_id]
                info[_id] = {"meta": self._bm25_metas[p], "doc": self._bm25_docs[p], "distance": None}

        results = []
        for _id, rrf in fused.items():
            meta, doc = info[_id]["meta"], info[_id]["doc"]
            boost = sum(any(v in doc for v in AMENITY_KW[a]) for a in f.amenities) * 0.003
            rep = float(meta.get("reputation", 0.5))
            score = (rrf + boost) * (1 + 0.1 * (rep - 0.5))   # small reputation tie-break
            results.append({"id": _id, "score": round(score, 6), **meta})
        results.sort(key=lambda r: r["score"], reverse=True)
        return results[:k]

    def search_faq(self, query: str, k: int = 3, max_distance: float = 0.6) -> list[dict]:
        total = self.faq.count()
        if total == 0:
            return []
        res = self.faq.query(query_embeddings=self.embedder.encode([query]).tolist(),
                             n_results=min(k, total), include=["metadatas", "documents", "distances"])
        out = []
        for i, _id in enumerate(res["ids"][0]):
            if res["distances"][0][i] <= max_distance:
                out.append({"id": _id, "question": res["metadatas"][0][i]["question"],
                            "answer": res["documents"][0][i], "distance": res["distances"][0][i]})
        return out

    def load_faq_file(self, path: str) -> int:
        with open(path, encoding="utf8") as fh:
            return self.index_faq(json.load(fh))
