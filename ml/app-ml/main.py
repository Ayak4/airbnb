import os
from contextlib import asynccontextmanager
from typing import AsyncIterator, Dict, List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from services.recommender import get_hybrid_recommendations

load_dotenv()


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    from chatbot.service import get_chat_service

    get_chat_service()
    yield


app = FastAPI(title="Airbnb ML Service", lifespan=lifespan)


# ── Request models khớp với payload từ getRecommendations.ts ──────────────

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
    type: str          # "view" | "favorite" | "booking"

class RecommendRequest(BaseModel):
    userId: str
    listings: List[ListingData]
    interactions: List[InteractionData]
    reputationScores: Dict[str, float]
    topK: int = 10


# ── Endpoints ──────────────────────────────────────────────────────────────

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


class ChatRequest(BaseModel):
    sessionId: str = Field(min_length=1, max_length=100)
    message: str = Field(max_length=500)


class IndexRequest(BaseModel):
    listings: List[dict]


def _check_internal_key(x_internal_key: Optional[str]) -> None:
    expected = os.getenv("INTERNAL_API_KEY")
    if expected and x_internal_key != expected:
        raise HTTPException(status_code=401, detail="invalid internal key")


@app.post("/chat")
def chat(req: ChatRequest):
    from chatbot.service import get_chat_service

    return get_chat_service().handle(req.sessionId, req.message)


@app.post("/chat/index")
def chat_index(req: IndexRequest, x_internal_key: Optional[str] = Header(default=None)):
    _check_internal_key(x_internal_key)
    from chatbot.service import get_chat_service

    indexed = get_chat_service().retriever.upsert_listings(req.listings)
    return {"indexed": indexed}


@app.delete("/chat/index/{listing_id}")
def chat_index_delete(listing_id: str, x_internal_key: Optional[str] = Header(default=None)):
    _check_internal_key(x_internal_key)
    from chatbot.service import get_chat_service

    get_chat_service().retriever.delete_listing(listing_id)
    return {"deleted": listing_id}


@app.get("/")
def read_root():
    return {"message": "Welcome to my API!"}


@app.get("/health")
def health():
    return {"status": "ok"}