"""Semantic router (intent classification by similarity to example sentences).

Two bugs of the original SemanticRouter are fixed:
  * it normalised the whole matrix by one global norm instead of normalising each
    sample vector, which distorts the similarities;
  * it averaged the similarity to *all* samples, so a route with diverse examples
    was always diluted. We average only the top-n most similar samples.
"""
from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np

from .embeddings import Embedder


@dataclass
class Route:
    name: str
    samples: list[str] = field(default_factory=list)


class SemanticRouter:
    def __init__(self, routes: list[Route], embedder: Embedder, top_n: int = 3):
        self.routes = routes
        self.embedder = embedder
        self.top_n = top_n
        # embedder returns L2-normalised rows, so dot product == cosine similarity
        self.route_vectors = {r.name: embedder.encode(r.samples) for r in routes}

    def scores(self, query: str) -> list[tuple[float, str]]:
        q = self.embedder.encode([query])[0]
        out = []
        for name, matrix in self.route_vectors.items():
            sims = np.sort(matrix @ q)[::-1]
            out.append((float(np.mean(sims[: self.top_n])), name))
        return sorted(out, reverse=True)

    def guide(self, query: str) -> tuple[float, str]:
        return self.scores(query)[0]
