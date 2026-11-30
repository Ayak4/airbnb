"""
Hybrid Recommender — dùng dữ liệu thật từ MongoDB (qua Next.js)
----------------------------------------------------------------
Không còn ROOM_CATALOG / USER_BOOKING_HISTORY hardcode.
Nhận listings + interactions trực tiếp từ Next.js API.
"""

from __future__ import annotations
import numpy as np
from sklearn.preprocessing import MinMaxScaler
from sklearn.metrics.pairwise import cosine_similarity

# Weight cho từng loại tương tác
INTERACTION_WEIGHTS = {"view": 1.0, "favorite": 2.5, "booking": 4.0}

# Các amenity phổ biến dùng để one-hot encode
COMMON_AMENITIES = [
    "wifi", "pool", "kitchen", "parking",
    "air_conditioning", "washer", "gym", "balcony",
    # category của Airbnb clone (Beach, Windmills, Modern…) cũng được tính
    "beach", "windmills", "modern", "countryside", "amazing_pools",
    "arctic", "camping", "desert", "barns", "lux",
    "studio", "có gác", "nguyên căn", "ở ghép", "gần trường", "nội thất",
]

LISTING_TYPES = ["rental_room", "homestay", "hotel", "other"]


# ── Feature engineering ────────────────────────────────────────────────────

def _build_feature_vector(listing: dict, rep_score: float) -> np.ndarray:
    """Tạo vector đặc trưng cho 1 listing."""

    # Listing type one-hot
    listing_type = listing.get("listingType", "other").lower()
    type_vec = [1.0 if listing_type == t else 0.0 for t in LISTING_TYPES]

    # Amenity one-hot (bao gồm cả category của Airbnb clone)
    amenities = {a.lower() for a in listing.get("amenities", [])}
    amenity_vec = [1.0 if a in amenities else 0.0 for a in COMMON_AMENITIES]

    return np.array([
        float(listing.get("price", 0)),
        float(listing.get("capacity", 1)),
        float(listing.get("bedrooms", 1)),
        float(listing.get("bathrooms", 1)),
        float(rep_score),        # reputation score từ sentiment analysis
        *type_vec,
        *amenity_vec,
    ], dtype=np.float64)


# ── User profile ───────────────────────────────────────────────────────────

def _build_user_profile(
    user_id: str,
    interactions: list[dict],
    listings_map: dict[str, dict],
    rep_scores: dict[str, float],
) -> np.ndarray | None:
    """
    Profile người dùng = weighted average của feature vectors
    các listing đã tương tác.
    """
    user_ints = [i for i in interactions if i["userId"] == user_id]
    if not user_ints:
        return None

    weighted_vecs, total_weight = [], 0.0
    for inter in user_ints:
        lid = inter["listingId"]
        if lid not in listings_map:
            continue
        w = INTERACTION_WEIGHTS.get(inter["type"], 1.0)
        vec = _build_feature_vector(listings_map[lid], rep_scores.get(lid, 0.5))
        weighted_vecs.append(vec * w)
        total_weight += w

    if not weighted_vecs or total_weight == 0:
        return None

    return np.sum(weighted_vecs, axis=0) / total_weight


# ── Content-Based Filtering ────────────────────────────────────────────────

def _get_cbf_scores(
    user_profile: np.ndarray | None,
    all_listings: list[dict],
    rep_scores: dict[str, float],
    exclude_ids: set[str],
) -> dict[str, float]:
    """Cosine similarity giữa user profile và các listing chưa xem."""
    if user_profile is None:
        return {}

    candidate_ids, candidate_vecs = [], []
    for listing in all_listings:
        if listing["id"] not in exclude_ids:
            candidate_ids.append(listing["id"])
            candidate_vecs.append(
                _build_feature_vector(listing, rep_scores.get(listing["id"], 0.5))
            )

    if not candidate_vecs:
        return {}

    # Normalize numerical features (price, capacity, bedrooms, bathrooms) về [0,1]
    all_vecs = np.vstack([user_profile.reshape(1, -1), np.array(candidate_vecs)])
    all_vecs[:, :4] = MinMaxScaler().fit_transform(all_vecs[:, :4])

    sims = cosine_similarity(all_vecs[0:1], all_vecs[1:])[0]
    return dict(zip(candidate_ids, sims.tolist()))


def _get_embedding_scores(
    user_id: str,
    interactions: list[dict],
    listings_map: dict[str, dict],
    exclude_ids: set[str],
) -> dict[str, float]:
    """Similarity against the user's weighted Atlas Vector Search embedding profile."""
    profile_vectors = []
    profile_weights = []
    for interaction in interactions:
        if interaction["userId"] != user_id:
            continue
        embedding = listings_map.get(interaction["listingId"], {}).get("embedding", [])
        if not embedding:
            continue
        profile_vectors.append(np.asarray(embedding, dtype=np.float64))
        profile_weights.append(INTERACTION_WEIGHTS.get(interaction["type"], 1.0))

    if not profile_vectors:
        return {}

    user_profile = np.average(profile_vectors, axis=0, weights=profile_weights)
    profile_norm = np.linalg.norm(user_profile)
    if profile_norm == 0:
        return {}

    scores = {}
    for listing_id, listing in listings_map.items():
        if listing_id in exclude_ids:
            continue
        embedding = listing.get("embedding", [])
        if not embedding or len(embedding) != len(user_profile):
            continue
        vector = np.asarray(embedding, dtype=np.float64)
        vector_norm = np.linalg.norm(vector)
        if vector_norm:
            scores[listing_id] = float(np.dot(user_profile, vector) / (profile_norm * vector_norm))
    return scores


# ── Normalize & Combine ────────────────────────────────────────────────────

def _normalize(scores: dict[str, float]) -> dict[str, float]:
    if not scores:
        return {}
    vals = list(scores.values())
    mn, mx = min(vals), max(vals)
    if mx == mn:
        return {k: 1.0 for k in scores}
    return {k: (v - mn) / (mx - mn) for k, v in scores.items()}


# ── Entry point ────────────────────────────────────────────────────────────

def get_hybrid_recommendations(
    user_id: str,
    listings: list[dict],
    interactions: list[dict],
    reputation_scores: dict[str, float],
    top_k: int = 10,
) -> list[dict]:
    """
    Hybrid Recommendation = α×CBF + β×Embedding + γ×Reputation

    Adaptive weights:
    - Cold start (0–1 interaction): CBF=0.65, Embedding=0.00, Rep=0.35
    - Warm        (2–4):            CBF=0.50, Embedding=0.35, Rep=0.15
    - Active      (5+):             CBF=0.30, Embedding=0.55, Rep=0.15
    """
    listings_map = {l["id"]: l for l in listings}

    # Listings user đã tương tác → không gợi ý lại
    user_interacted = {
        i["listingId"] for i in interactions if i["userId"] == user_id
    }
    n_interacted = len(user_interacted)

    # Adaptive weights
    if n_interacted >= 5:
        w_cbf, w_embedding, w_rep = 0.30, 0.55, 0.15
    elif n_interacted >= 2:
        w_cbf, w_embedding, w_rep = 0.50, 0.35, 0.15
    else:
        w_cbf, w_embedding, w_rep = 0.65, 0.00, 0.35

    # Tính scores
    user_profile = _build_user_profile(user_id, interactions, listings_map, reputation_scores)
    cbf_norm = _normalize(_get_cbf_scores(user_profile, listings, reputation_scores, user_interacted))
    embedding_norm = _normalize(
        _get_embedding_scores(user_id, interactions, listings_map, user_interacted)
    )

    # Gom tất cả listing chưa tương tác
    candidate_ids = set(listings_map) - user_interacted

    results = []
    for lid in candidate_ids:
        rep  = reputation_scores.get(lid, 0.5)
        cbf  = cbf_norm.get(lid, 0.0)
        embedding = embedding_norm.get(lid, 0.0)
        score = w_cbf * cbf + w_embedding * embedding + w_rep * rep

        results.append({
            "listingId": lid,
            "score":     round(score, 6),
            "breakdown": {
                "cbf":        round(cbf, 4),
                "embedding":  round(embedding, 4),
                "reputation": round(rep, 4),
            },
        })

    results.sort(key=lambda x: x["score"], reverse=True)
    return results[:top_k]