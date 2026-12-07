"""Turn ORM objects into API schemas (keeps routers small)."""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.timeutil import today_ist
from app.core.weekend import is_this_weekend
from app.models import Batch, Media, Trek
from app.schemas import BatchPublic, MediaOut, NextBatch, TrekMini, TrekSummary
from app.services.inventory import seats_taken


def trek_mini(t: Trek) -> TrekMini:
    return TrekMini(id=t.id, slug=t.slug, title=t.title, category=t.category, difficulty=t.difficulty,
                    duration_label=t.duration_label, cover_url=t.cover_url)


def media_out(m: Media, trek: Trek | None = None, batch: Batch | None = None) -> MediaOut:
    """MediaOut enriched with human labels so the admin Photo Library can show context."""
    out = MediaOut.model_validate(m)
    batch = batch if batch is not None else m.batch
    trek = trek if trek is not None else (batch.trek if batch is not None else m.trek)
    if batch is not None:
        out.batch_label = f"{batch.start_date:%d %b %Y}" if batch.start_date == batch.end_date \
            else f"{batch.start_date:%d %b} - {batch.end_date:%d %b %Y}"
    if trek is not None:
        out.trek_title = trek.title
        out.trek_slug = trek.slug
        out.is_cover = bool(trek.cover_url) and trek.cover_url == m.url
    return out


async def media_stats(db: AsyncSession, batch_ids: list[int]) -> dict[int, tuple[int, str]]:
    """batch_id -> (photo_count, first_photo_url)."""
    if not batch_ids:
        return {}
    counts = dict((await db.execute(
        select(Media.batch_id, func.count(Media.id)).where(Media.batch_id.in_(batch_ids)).group_by(Media.batch_id)
    )).all())
    first_ids = select(func.min(Media.id)).where(Media.batch_id.in_(batch_ids), Media.kind == "image").group_by(Media.batch_id)
    covers = {bid: url for bid, url in (await db.execute(select(Media.batch_id, Media.url).where(Media.id.in_(first_ids)))).all()}
    return {bid: (int(counts.get(bid, 0)), covers.get(bid, "")) for bid in batch_ids}


def batch_public(b: Batch, taken: int, stats: tuple[int, str] | None = None) -> BatchPublic:
    count, cover = stats or (0, "")
    return BatchPublic(
        id=b.id, trek_id=b.trek_id, start_date=b.start_date, end_date=b.end_date, price=b.price,
        total_seats=b.total_seats, seats_left=max(b.total_seats - taken, 0), pickup_points=list(b.pickup_points or []),
        is_this_weekend=is_this_weekend(b.start_date, status=b.status, seats_left=max(b.total_seats - taken, 0)),
        notes=b.notes, status=b.status, is_past=b.end_date < today_ist(), photo_count=count, cover_url=cover,
    )


async def trek_summaries(db: AsyncSession, treks: list[Trek]) -> list[TrekSummary]:
    """Attach next open batch + seat counts to each trek with only 2 extra queries."""
    ids = [t.id for t in treks]
    upcoming: dict[int, list[Batch]] = {i: [] for i in ids}
    if ids:
        rows = (await db.execute(
            select(Batch).where(Batch.trek_id.in_(ids), Batch.start_date >= today_ist(), Batch.status == "open")
            .order_by(Batch.start_date)
        )).scalars().all()
        for b in rows:
            upcoming[b.trek_id].append(b)
    taken = await seats_taken(db, [b.id for bs in upcoming.values() for b in bs])
    out: list[TrekSummary] = []
    for t in treks:
        nb = None
        for b in upcoming[t.id]:
            left = max(b.total_seats - taken.get(b.id, 0), 0)
            if left > 0:
                nb = NextBatch(id=b.id, start_date=b.start_date, end_date=b.end_date, price=b.price, seats_left=left,
                               is_this_weekend=is_this_weekend(b.start_date, status=b.status, seats_left=left))
                break
        s = TrekSummary.model_validate(t)
        s.next_batch = nb
        s.upcoming_batches = len(upcoming[t.id])
        out.append(s)
    return out
