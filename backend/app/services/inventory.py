"""Seat availability. Seats are counted from orders, never stored, so they can't drift."""

from collections.abc import Iterable

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.timeutil import utcnow
from app.models import Order, OrderItem

# Orders that occupy seats. PENDING_PAYMENT only counts until its hold expires (handled by expiry).
SEAT_HOLDING_STATUSES = ("PENDING_PAYMENT", "PAYMENT_SUBMITTED", "CONFIRMED")


async def expire_stale_orders(db: AsyncSession) -> int:
    """Mark unpaid orders past their hold time as EXPIRED. Called lazily (no paid cron needed)."""
    result = await db.execute(
        update(Order)
        .where(Order.status == "PENDING_PAYMENT", Order.hold_expires_at < utcnow())
        .values(status="EXPIRED")
        .execution_options(synchronize_session=False)
    )
    return result.rowcount or 0


async def seats_taken(db: AsyncSession, batch_ids: Iterable[int], exclude_order_id: int | None = None) -> dict[int, int]:
    ids = list(set(batch_ids))
    if not ids:
        return {}
    stmt = (
        select(OrderItem.batch_id, func.coalesce(func.sum(OrderItem.pax), 0))
        .join(Order, Order.id == OrderItem.order_id)
        .where(OrderItem.batch_id.in_(ids), Order.status.in_(SEAT_HOLDING_STATUSES))
        .group_by(OrderItem.batch_id)
    )
    if exclude_order_id is not None:
        stmt = stmt.where(Order.id != exclude_order_id)
    rows = (await db.execute(stmt)).all()
    taken = {bid: 0 for bid in ids}
    for bid, total in rows:
        taken[bid] = int(total)
    return taken


async def pax_by_status(db: AsyncSession, batch_ids: Iterable[int]) -> dict[int, dict[str, int]]:
    ids = list(set(batch_ids))
    out: dict[int, dict[str, int]] = {bid: {} for bid in ids}
    if not ids:
        return out
    stmt = (
        select(OrderItem.batch_id, Order.status, func.sum(OrderItem.pax))
        .join(Order, Order.id == OrderItem.order_id)
        .where(OrderItem.batch_id.in_(ids))
        .group_by(OrderItem.batch_id, Order.status)
    )
    for bid, status, total in (await db.execute(stmt)).all():
        out[bid][status] = int(total or 0)
    return out
