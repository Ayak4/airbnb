"""ML service: hybrid recommender + accommodation chatbot (FastAPI)."""
import os
from typing import Dict, List, Optional

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from services.recommender import get_hybrid_recommendations

app = FastAPI(title="Airbnb ML Service")


# ───────────────────────── recommendation (unchanged) ─────────────────────────
class ListingData(BaseModel):
    id: str
    price: int
    capacity: int
    bedrooms: int
    bathrooms: int
    listingType: str
    amenities: List[str]


class InteractionData(BaseModel):
    userId: str
    listingId: str
    type: str  # "view" | "favorite" | "booking"


class RecommendRequest(BaseModel):
    userId: str
    listings: List[ListingData]
    interactions: List[InteractionData]
    reputationScores: Dict[str, float]
    topK: int = 10


@app.post("/recommend/hybrid")
def recommend_hybrid(data: RecommendRequest):
    recommendations = get_hybrid_recommendations(
        user_id=data.userId,
        listings=[l.model_dump() for l in data.listings],
        interactions=[i.model_dump() for i in data.interactions],
        reputation_scores=data.reputationScores,
        top_k=data.topK,
    )
    return {"userId": data.userId, "recommendations": recommendations}


# ───────────────────────── chatbot ─────────────────────────
# chatbot imports are lazy so the recommender still starts without the chatbot dependencies
class ChatRequest(BaseModel):
    sessionId: str = Field(min_length=1, max_length=100)
    message: str = Field(max_length=2000)


class IndexRequest(BaseModel):
    listings: List[dict]


def _check_internal_key(x_internal_key: Optional[str]):
    expected = os.getenv("INTERNAL_API_KEY")
    if expected and x_internal_key != expected:
        raise HTTPException(status_code=401, detail="invalid internal key")


@app.post("/chat")
def chat(req: ChatRequest):
    from chatbot.service import get_chat_service
    return get_chat_service().handle(req.sessionId, req.message)


@app.post("/chat/index")
def chat_index(req: IndexRequest, x_internal_key: Optional[str] = Header(default=None)):
    """Upsert listings into the chatbot index (call after create / update)."""
    _check_internal_key(x_internal_key)
    from chatbot.service import get_chat_service
    svc = get_chat_service()
    return svc.retriever.upsert_listings(req.listings)


@app.delete("/chat/index/{listing_id}")
def chat_index_delete(listing_id: str, x_internal_key: Optional[str] = Header(default=None)):
    _check_internal_key(x_internal_key)
    from chatbot.service import get_chat_service
    get_chat_service().retriever.delete_listing(listing_id)
    return {"deleted": listing_id}


@app.get("/health")
def health():
    return {"status": "ok"}
