"""Embedding model wrapper.

Same model as the original bot ("keepitreal/vietnamese-sbert"), but:
  * loaded lazily (importing the module does not download anything),
  * one shared instance for router, retriever and cache (the original loaded the
    model four times),
  * outputs L2-normalised vectors, so a dot product is cosine similarity.
Tests inject a fake embedder with the same `encode` signature.
"""
from __future__ import annotations

import os
from typing import Protocol

import numpy as np


class Embedder(Protocol):
    def encode(self, texts: list[str]) -> np.ndarray: ...


class SBertEmbedder:
    def __init__(self, model_name: str | None = None):
        self.model_name = model_name or os.getenv("EMBEDDING_MODEL", "keepitreal/vietnamese-sbert")
        self._model = None

    def _load(self):
        if self._model is None:
            from sentence_transformers import SentenceTransformer
            self._model = SentenceTransformer(self.model_name)
        return self._model

    def encode(self, texts: list[str]) -> np.ndarray:
        if not texts:
            return np.zeros((0, 1), dtype=np.float32)
        vecs = np.asarray(self._load().encode(texts), dtype=np.float32)
        norms = np.linalg.norm(vecs, axis=1, keepdims=True)
        return vecs / np.clip(norms, 1e-12, None)
