"""Vietnamese text helpers: accent stripping, normalization, tokenization."""
from __future__ import annotations

import re
import unicodedata


def strip_accents(text: str) -> str:
    text = text.replace("đ", "d").replace("Đ", "D")
    decomposed = unicodedata.normalize("NFD", text)
    return "".join(c for c in decomposed if unicodedata.category(c) != "Mn")


def norm(text: str) -> str:
    """Lowercase, no accents, single spaces. Used for matching and BM25."""
    return re.sub(r"\s+", " ", strip_accents(text or "").lower()).strip()


def tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", norm(text))


def format_vnd(value) -> str:
    try:
        return f"{int(value):,}".replace(",", ".")
    except (TypeError, ValueError):
        return str(value)
