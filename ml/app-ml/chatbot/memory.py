"""Conversation memory and semantic cache.

The bakery bot loaded the *entire* history of a session from ChromaDB with
`where_document={"$contains": session_id}` and wrote answers to a semantic cache that
was never read. Here:
  * history is bounded (last N messages per session, with an idle TTL),
  * the semantic cache is really consulted, and only used for FAQ answers, which do
    not depend on availability or on the user's filters.
"""
from __future__ import annotations

import threading
import time
from collections import OrderedDict, deque
from dataclasses import dataclass, field

import numpy as np


@dataclass
class Session:
    messages: deque = field(default_factory=lambda: deque(maxlen=12))
    last_listings: list = field(default_factory=list)   # cards shown in the last answer
    last_filters: dict = field(default_factory=dict)
    touched: float = field(default_factory=time.time)


class SessionStore:
    def __init__(self, ttl_seconds: int = 3600, max_sessions: int = 2000):
        self.ttl = ttl_seconds
        self.max_sessions = max_sessions
        self._sessions: "OrderedDict[str, Session]" = OrderedDict()
        self._lock = threading.Lock()

    def _evict(self):
        now = time.time()
        for sid in [s for s, v in self._sessions.items() if now - v.touched > self.ttl]:
            del self._sessions[sid]
        while len(self._sessions) > self.max_sessions:
            self._sessions.popitem(last=False)

    def get(self, session_id: str) -> Session:
        with self._lock:
            self._evict()
            s = self._sessions.setdefault(session_id, Session())
            s.touched = time.time()
            self._sessions.move_to_end(session_id)
            return s

    def add_turn(self, session_id: str, user: str, assistant: str, cards: list | None = None):
        s = self.get(session_id)
        with self._lock:
            s.messages.append({"role": "user", "content": user})
            s.messages.append({"role": "assistant", "content": assistant})
            if cards is not None:
                s.last_listings = cards

    def update_filters(self, session_id: str, filters: dict):
        s = self.get(session_id)
        with self._lock:
            s.last_filters = filters.copy()

    def history(self, session_id: str, last_n: int = 6) -> list[dict]:
        msgs = list(self.get(session_id).messages)[-last_n:]
        while msgs and msgs[0]["role"] != "user":      # providers require a user turn first
            msgs.pop(0)
        return msgs


class SemanticCache:
    """In-memory cache of (query embedding -> answer). Embeddings are normalised."""

    def __init__(self, threshold: float = 0.92, max_items: int = 500):
        self.threshold = threshold
        self.max_items = max_items
        self._vecs: list[np.ndarray] = []
        self._answers: list[str] = []

    def get(self, query_vec: np.ndarray) -> str | None:
        if not self._vecs:
            return None
        sims = np.stack(self._vecs) @ query_vec
        best = int(np.argmax(sims))
        return self._answers[best] if sims[best] >= self.threshold else None

    def put(self, query_vec: np.ndarray, answer: str):
        self._vecs.append(query_vec)
        self._answers.append(answer)
        if len(self._vecs) > self.max_items:
            self._vecs.pop(0)
            self._answers.pop(0)

    def clear(self):
        self._vecs.clear()
        self._answers.clear()
