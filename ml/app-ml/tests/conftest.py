"""Test helpers: a deterministic fake embedder so tests never download a model."""
import hashlib
import json
import os
import sys

import numpy as np
import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from chatbot.text_utils import tokenize  # noqa: E402


class FakeEmbedder:
    """Hashed bag of unigrams+bigrams -> normalised vector (lexical, not semantic)."""
    dim = 512

    def encode(self, texts):
        out = np.zeros((len(texts), self.dim), dtype=np.float32)
        for i, t in enumerate(texts):
            toks = tokenize(t)
            grams = toks + [f"{a}_{b}" for a, b in zip(toks, toks[1:])]
            for g in grams:
                h = int(hashlib.md5(g.encode()).hexdigest(), 16)
                out[i, h % self.dim] += 1.0
        norms = np.linalg.norm(out, axis=1, keepdims=True)
        return out / np.clip(norms, 1e-12, None)


class FakeLLM:
    def __init__(self, reply="Câu trả lời thử nghiệm"):
        self.reply, self.calls = reply, []

    def complete(self, system, messages):
        self.calls.append((system, messages))
        return self.reply


@pytest.fixture
def embedder():
    return FakeEmbedder()


@pytest.fixture
def listings():
    path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "chatbot", "sample_listings.json")
    with open(path, encoding="utf8") as fh:
        return json.load(fh)


@pytest.fixture
def service(tmp_path, embedder, listings):
    from chatbot.service import build_service
    svc = build_service(embedder=embedder, db_path=str(tmp_path / "chroma"), llm=None)
    svc.retriever.upsert_listings(listings)
    return svc
