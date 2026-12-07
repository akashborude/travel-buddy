"""Public, no-login endpoints: config, stats, treks, batches, photo wall, experiences."""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import false, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.db import get_db
from app.core.ratelimit import limiter
from app.core.timeutil import today_ist
from app.models import Batch, Experience, Media, Order, OrderItem, Trek
from app.schemas import (
    BatchDetail,
    BatchWithTrek,
    ExperienceCreate,
    ExperienceOut,
    MediaOut,
    PublicConfig,
    PublicStats,
    TrekDetail,
    TrekSummary,
)
from app.services.inventory import expire_stale_orders, seats_taken
from app.services.serializers import batch_public, media_out, media_stats, trek_mini, trek_summaries

router = APIRouter(tags=["public"])


@router.get("/config", response_model=PublicConfig)
async def public_config() -> PublicConfig:
    return PublicConfig(
        business_name=settings.BUSINESS_NAME, business_phone=settings.BUSINESS_PHONE,
        business_email=settings.BUSINESS_EMAIL, upi_id=settings.UPI_ID, upi_payee_name=settings.UPI_PAYEE_NAME,
        seat_hold_minutes=settings.SEAT_HOLD_MINUTES, max_pax_per_booking=settings.MAX_PAX_PER_BOOKING,
        google_rating=settings.GOOGLE_RATING, google_reviews=settings.GOOGLE_REVIEWS,
    )


@router.get("/stats", response_model=PublicStats)
async def public_stats(db: AsyncSession = Depends(get_db)) -> PublicStats:
    travellers = await db.scalar(
        select(func.coalesce(func.sum(OrderItem.pax), 0)).join(Order).where(Order.status == "CONFIRMED")
    )
    treks = await db.scalar(select(func.count(Trek.id)).where(Trek.is_archived.is_(False)))
    done = await db.scalar(select(func.count(Batch.id)).where(Batch.end_date < today_ist(), Batch.status != "cancelled"))
    photos = await db.scalar(select(func.count(Media.id)))
    return PublicStats(happy_travellers=max(3000, int(travellers or 0)), treks=max(20, int(treks or 0)),
                       batches_completed=max(200, int(done or 0)),
                       google_rating=settings.GOOGLE_RATING, google_reviews=settings.GOOGLE_REVIEWS,
                       photos=int(photos or 0))


@router.get("/gallery", response_model=list[MediaOut])
async def photo_wall(
    db: AsyncSession = Depends(get_db),
    trek_slug: str | None = None,
    limit: int = Query(default=60, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> list[MediaOut]:
    """Every photo on the site, newest first - powers the public Photo Wall page."""
    stmt = (
        select(Media)
        .options(selectinload(Media.batch).selectinload(Batch.trek), selectinload(Media.trek))
        .where(Media.kind == "image")
    )
    if trek_slug:
        trek = await db.scalar(select(Trek).where(Trek.slug == trek_slug))
        if trek is None:
            raise HTTPException(404, "Trek not found")
        batch_ids = list((await db.execute(select(Batch.id).where(Batch.trek_id == trek.id))).scalars().all())
        stmt = stmt.where(or_(Media.trek_id == trek.id, Media.batch_id.in_(batch_ids) if batch_ids else false()))
    rows = (await db.execute(stmt.order_by(Media.id.desc()).offset(offset).limit(limit))).scalars().all()
    return [media_out(m) for m in rows]


@router.get("/treks", response_model=list[TrekSummary])
async def list_treks(
    db: AsyncSession = Depends(get_db),
    category: str | None = None,
    difficulty: str | None = None,
    q: str | None = Query(default=None, max_length=80),
    featured: bool | None = None,
) -> list[TrekSummary]:
    await expire_stale_orders(db)
    await db.commit()
    stmt = select(Trek).where(Trek.is_archived.is_(False))
    if category:
        stmt = stmt.where(Trek.category == category)
    if difficulty:
        stmt = stmt.where(Trek.difficulty == difficulty)
    if featured is not None:
        stmt = stmt.where(Trek.is_featured.is_(featured))
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(Trek.title.ilike(like), Trek.region.ilike(like), Trek.tagline.ilike(like)))
    treks = list((await db.execute(stmt.order_by(Trek.is_featured.desc(), Trek.title))).scalars().all())
    return await trek_summaries(db, treks)


@router.get("/treks/{slug}", response_model=TrekDetail)
async def get_trek(slug: str, db: AsyncSession = Depends(get_db)) -> TrekDetail:
    await expire_stale_orders(db)
    await db.commit()
    trek = await db.scalar(select(Trek).where(Trek.slug == slug, Trek.is_archived.is_(False)))
    if trek is None:
        raise HTTPException(404, "Trek not found")
    batches = list((await db.execute(
        select(Batch).where(Batch.trek_id == trek.id, Batch.status != "cancelled").order_by(Batch.start_date)
    )).scalars().all())
    taken = await seats_taken(db, [b.id for b in batches])
    stats = await media_stats(db, [b.id for b in batches])
    today = today_ist()
    upcoming = [batch_public(b, taken.get(b.id, 0), stats.get(b.id)) for b in batches
                if b.start_date >= today and b.status == "open"]
    past = [batch_public(b, taken.get(b.id, 0), stats.get(b.id)) for b in reversed(batches) if b.end_date < today]
    experiences = list((await db.execute(
        select(Experience).where(Experience.trek_id == trek.id, Experience.approved.is_(True))
        .order_by(Experience.created_at.desc()).limit(30)
    )).scalars().all())
    batch_ids = [b.id for b in batches]
    gallery_stmt = (
        select(Media)
        .options(selectinload(Media.batch).selectinload(Batch.trek), selectinload(Media.trek))
        .where(or_(Media.trek_id == trek.id, Media.batch_id.in_(batch_ids) if batch_ids else false()))
    )
    gallery = list((await db.execute(gallery_stmt.order_by(Media.id.desc()).limit(24))).scalars().all())

    summary = (await trek_summaries(db, [trek]))[0]
    ratings = [e.rating for e in experiences]
    return TrekDetail(
        **summary.model_dump(),
        start_point=trek.start_point, description=trek.description, highlights=trek.highlights or [],
        inclusions=trek.inclusions or [], exclusions=trek.exclusions or [], things_to_carry=trek.things_to_carry or [],
        itinerary=trek.itinerary or [], upcoming=upcoming, past=past,
        experiences=[ExperienceOut.model_validate(e) for e in experiences],
        gallery=[media_out(m) for m in gallery],
        rating_avg=round(sum(ratings) / len(ratings), 1) if ratings else None, rating_count=len(ratings),
    )


@router.get("/batches", response_model=list[BatchWithTrek])
async def list_batches(
    db: AsyncSession = Depends(get_db),
    when: Literal["upcoming", "past"] = "upcoming",
    limit: int = Query(default=50, ge=1, le=200),
) -> list[BatchWithTrek]:
    await expire_stale_orders(db)
    await db.commit()
    today = today_ist()
    stmt = select(Batch).options(selectinload(Batch.trek)).join(Trek).where(Trek.is_archived.is_(False))
    if when == "upcoming":
        stmt = stmt.where(Batch.start_date >= today, Batch.status == "open").order_by(Batch.start_date)
    else:
        stmt = stmt.where(Batch.end_date < today, Batch.status != "cancelled").order_by(Batch.start_date.desc())
    batches = list((await db.execute(stmt.limit(limit))).scalars().all())
    taken = await seats_taken(db, [b.id for b in batches])
    stats = await media_stats(db, [b.id for b in batches])
    return [
        BatchWithTrek(**batch_public(b, taken.get(b.id, 0), stats.get(b.id)).model_dump(), trek=trek_mini(b.trek))
        for b in batches
    ]


@router.get("/batches/{batch_id}", response_model=BatchDetail)
async def get_batch(batch_id: int, db: AsyncSession = Depends(get_db)) -> BatchDetail:
    b = await db.scalar(select(Batch).options(selectinload(Batch.trek)).where(Batch.id == batch_id))
    if b is None or b.trek.is_archived:
        raise HTTPException(404, "Batch not found")
    taken = await seats_taken(db, [b.id])
    stats = await media_stats(db, [b.id])
    media = list((await db.execute(select(Media).where(Media.batch_id == b.id).order_by(Media.id))).scalars().all())
    exps = list((await db.execute(
        select(Experience).where(Experience.batch_id == b.id, Experience.approved.is_(True))
        .order_by(Experience.created_at.desc())
    )).scalars().all())
    return BatchDetail(
        **batch_public(b, taken.get(b.id, 0), stats.get(b.id)).model_dump(), trek=trek_mini(b.trek),
        media=[media_out(m, trek=b.trek, batch=b) for m in media],
        experiences=[ExperienceOut.model_validate(e) for e in exps],
    )


@router.get("/experiences", response_model=list[ExperienceOut])
async def list_experiences(
    db: AsyncSession = Depends(get_db), trek_id: int | None = None, limit: int = Query(default=12, ge=1, le=50)
) -> list[ExperienceOut]:
    stmt = select(Experience).where(Experience.approved.is_(True))
    if trek_id:
        stmt = stmt.where(Experience.trek_id == trek_id)
    rows = (await db.execute(stmt.order_by(Experience.created_at.desc()).limit(limit))).scalars().all()
    return [ExperienceOut.model_validate(e) for e in rows]


@router.post("/experiences", response_model=ExperienceOut, status_code=201)
@limiter.limit("5/hour")
async def create_experience(request: Request, data: ExperienceCreate, db: AsyncSession = Depends(get_db)) -> ExperienceOut:
    trek = await db.get(Trek, data.trek_id)
    if trek is None or trek.is_archived:
        raise HTTPException(404, "Trek not found")
    if data.batch_id:
        b = await db.get(Batch, data.batch_id)
        if b is None or b.trek_id != trek.id:
            raise HTTPException(422, "Batch does not belong to this trek")
    exp = Experience(**data.model_dump(), approved=False)
    db.add(exp)
    await db.commit()
    await db.refresh(exp)
    return ExperienceOut.model_validate(exp)
