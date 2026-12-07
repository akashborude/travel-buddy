"""Imported Google review filtering and statistics."""

import json
from collections import Counter
from datetime import date
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field, model_validator


class Filters(BaseModel):
    q: str = Field(default="", max_length=200)
    rating: int | None = Field(default=None, ge=1, le=5)
    photos_only: bool = False
    date_from: date | None = None
    date_to: date | None = None

    @model_validator(mode="after")
    def dates(self):
        if self.date_from and self.date_to and self.date_from > self.date_to:
            raise ValueError("Start date must be before end date")
        return self
@lru_cache
def dataset():
    return json.loads((Path(__file__).resolve().parents[1] / "data/google_reviews.json").read_text(encoding="utf-8"))


def selected(filters: Filters):
    query = filters.q.strip().casefold()
    return [r for r in dataset()["reviews"] if (
        (not query or query in (r["body"] + " " + (r["author"] or "")).casefold())
        and (filters.rating is None or r["rating"] == filters.rating)
        and (not filters.photos_only or r["photos"])
        and (not filters.date_from or r["date"] >= filters.date_from.isoformat())
        and (not filters.date_to or r["date"] <= filters.date_to.isoformat())
    )]


def statistics(rows):
    counts = Counter(r["rating"] for r in rows)
    return {
        "count": len(rows), "average": round(sum(r["rating"] for r in rows) / len(rows), 2) if rows else None,
        "ratings": {str(n): counts[n] for n in range(1, 6)}, "with_photos": sum(bool(r["photos"]) for r in rows),
    }


def listing(filters: Filters, sort: Literal["newest", "oldest", "highest", "lowest", "longest"], offset: int, limit: int):
    rows = selected(filters)
    key = {"newest": lambda r: (r["date"], int(r["id"])), "oldest": lambda r: (r["date"], int(r["id"])),
           "highest": lambda r: (r["rating"], r["date"]), "lowest": lambda r: (r["rating"], r["date"]),
           "longest": lambda r: len(r["body"])}[sort]
    rows = sorted(rows, key=key, reverse=sort in ("newest", "highest", "longest"))
    return {
        "reviews": rows[offset:offset + limit], "total": len(rows), "stats": statistics(rows),
        "collection_stats": statistics(dataset()["reviews"]), "source_total": dataset()["source_total"],
        "excluded_empty": dataset()["excluded_empty"], "has_more": offset + limit < len(rows),
    }
