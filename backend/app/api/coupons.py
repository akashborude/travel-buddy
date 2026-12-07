"""Public coupon quote + group offers. MERGE NOTE: include in app/main.py with prefix "/api"."""

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.db import get_db
from app.core.ratelimit import limiter
from app.models import Batch, Trek
from app.schemas.growth import GroupOffer, QuoteIn, QuoteItemOut, QuoteOut
from app.services.coupons import group_offers_for_trek
from app.services.pricing import price_items

router = APIRouter(tags=["coupons"])


@router.post("/coupons/quote", response_model=QuoteOut)
@limiter.limit("20/minute")
async def quote(request: Request, data: QuoteIn, db: AsyncSession = Depends(get_db)) -> QuoteOut:
    ids = [i.batch_id for i in data.items]
    if len(ids) != len(set(ids)):
        raise HTTPException(422, "Each batch can appear only once")
    batches = {b.id: b for b in (await db.execute(
        select(Batch).options(selectinload(Batch.trek)).where(Batch.id.in_(ids)))).scalars().all()}
    missing = [i for i in ids if i not in batches]
    if missing:
        raise HTTPException(404, "Batch not found")
    priced = await price_items(db, [(batches[i.batch_id], i.pax) for i in data.items], data.code)
    return QuoteOut(
        code=priced.code or "", valid=priced.valid, message=priced.message,
        items=[QuoteItemOut(batch_id=i.batch_id, trek_title=i.trek_title, pax=i.pax, unit_price=i.unit_price,
                            subtotal=i.subtotal, discount=i.discount, applied_code=i.applied_code) for i in priced.items],
        subtotal=priced.subtotal, discount_amount=priced.discount_amount, total=priced.total,
    )


@router.get("/treks/{slug}/group-offers", response_model=list[GroupOffer])
async def trek_group_offers(slug: str, db: AsyncSession = Depends(get_db)) -> list[GroupOffer]:
    trek = await db.scalar(select(Trek).where(Trek.slug == slug, Trek.is_archived.is_(False)))
    if trek is None:
        raise HTTPException(404, "Trek not found")
    return await group_offers_for_trek(db, trek.id)
