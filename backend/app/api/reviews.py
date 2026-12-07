from datetime import date
from typing import Literal

from fastapi import APIRouter, HTTPException, Query

from app.services.reviews import Filters, listing

router = APIRouter(prefix="/reviews", tags=["google-reviews"])


@router.get("")
def reviews(
    q: str = Query("", max_length=200), rating: int | None = Query(None, ge=1, le=5), photos_only: bool = False,
    date_from: date | None = None, date_to: date | None = None,
    sort: Literal["newest", "oldest", "highest", "lowest", "longest"] = "newest",
    offset: int = Query(0, ge=0), limit: int = Query(12, ge=1, le=50),
):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(422, "Start date must be before end date")
    return listing(Filters(q=q, rating=rating, photos_only=photos_only, date_from=date_from, date_to=date_to), sort, offset, limit)
