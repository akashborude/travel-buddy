"""Single source of truth for order pricing and group-coupon discounts.

Used by POST /api/coupons/quote and by services/orders.create_order (PATCHES.md §B3).
Prices and discounts are always computed here on the server.
"""

import logging
from dataclasses import dataclass, field

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.timeutil import today_ist
from app.models import Batch, Order, OrderItem
from app.models.growth import Coupon

log = logging.getLogger("travelbuddy.pricing")
USE_HOLDING_STATUSES = ("PENDING_PAYMENT", "PAYMENT_SUBMITTED", "CONFIRMED")


@dataclass
class PricedItem:
    batch_id: int
    trek_id: int
    trek_title: str
    pax: int
    unit_price: int
    subtotal: int
    discount: int = 0
    coupon_id: int | None = None
    applied_code: str | None = None


@dataclass
class Priced:
    code: str | None
    items: list[PricedItem]
    valid: bool = True
    message: str = ""
    reasons: list[str] = field(default_factory=list)

    @property
    def subtotal(self) -> int:
        return sum(i.subtotal for i in self.items)

    @property
    def discount_amount(self) -> int:
        return sum(i.discount for i in self.items)

    @property
    def total(self) -> int:
        return self.subtotal - self.discount_amount


def pax_rule(c: Coupon) -> str:
    if c.max_pax is None:
        return f"{c.min_pax} or more people"
    if c.min_pax == c.max_pax:
        return f"exactly {c.min_pax} {'person' if c.min_pax == 1 else 'people'}"
    return f"{c.min_pax}-{c.max_pax} people"


def compute_discount(unit_price: int, pax: int, coupon: Coupon) -> int:
    """Whole rupees, rounded down, capped by max_discount_amount."""
    if coupon.discount_type != "percent":
        return 0
    amount = (unit_price * pax * coupon.discount_value) // 100
    if coupon.max_discount_amount is not None:
        amount = min(amount, coupon.max_discount_amount)
    return max(amount, 0)


async def coupon_uses(db: AsyncSession, coupon_ids: list[int]) -> dict[int, int]:
    if not coupon_ids:
        return {}
    rows = (await db.execute(
        select(OrderItem.coupon_id, func.count(func.distinct(OrderItem.order_id)))
        .join(Order, Order.id == OrderItem.order_id)
        .where(OrderItem.coupon_id.in_(coupon_ids), Order.status.in_(USE_HOLDING_STATUSES))
        .group_by(OrderItem.coupon_id)
    )).all()
    out = {i: 0 for i in coupon_ids}
    for cid, n in rows:
        out[cid] = int(n)
    return out


async def _candidates(db: AsyncSession, code: str, trek_ids: set[int], lock: bool) -> list[Coupon]:
    stmt = select(Coupon).where(Coupon.code == code, or_(Coupon.trek_id.is_(None), Coupon.trek_id.in_(trek_ids)))
    if lock:
        stmt = stmt.order_by(Coupon.id).with_for_update()
    return list((await db.execute(stmt)).scalars().all())


def _pick(cands: list[Coupon], trek_id: int) -> Coupon | None:
    specific = [c for c in cands if c.trek_id == trek_id]
    if specific:
        return specific[0]
    glob = [c for c in cands if c.trek_id is None]
    return glob[0] if glob else None


async def price_items(
    db: AsyncSession, lines: list[tuple[Batch, int]], code: str | None, *, lock_coupons: bool = False,
) -> Priced:
    """lines = [(batch_with_trek_loaded, pax)]. Never trusts client amounts."""
    items = [
        PricedItem(batch_id=b.id, trek_id=b.trek_id, trek_title=b.trek.title, pax=pax, unit_price=b.price, subtotal=b.price * pax)
        for b, pax in lines
    ]
    code = (code or "").strip().upper() or None
    priced = Priced(code=code, items=items)
    if not code:
        return priced

    cands = await _candidates(db, code, {i.trek_id for i in items}, lock_coupons)
    if not cands:
        priced.valid = False
        priced.message = "This coupon code isn't valid."  # generic: don't reveal which codes exist
        return priced

    uses = await coupon_uses(db, [c.id for c in cands])
    today = today_ist()
    for item in items:
        c = _pick(cands, item.trek_id)
        if c is None:
            priced.reasons.append(f"{code} doesn't apply to {item.trek_title}.")
            continue
        if not c.is_active:
            priced.reasons.append(f"{code} is no longer active.")
            continue
        if c.valid_from and today < c.valid_from:
            priced.reasons.append(f"{code} starts on {c.valid_from:%d %b %Y}.")
            continue
        if c.valid_until and today > c.valid_until:
            priced.reasons.append(f"{code} expired on {c.valid_until:%d %b %Y}.")
            continue
        if c.max_uses is not None and uses.get(c.id, 0) >= c.max_uses:
            priced.reasons.append(f"{code} has reached its usage limit.")
            continue
        if item.pax < c.min_pax or (c.max_pax is not None and item.pax > c.max_pax):
            priced.reasons.append(f"{code} is for {pax_rule(c)} on {item.trek_title} (you have {item.pax}).")
            continue
        item.discount = compute_discount(item.unit_price, item.pax, c)
        item.coupon_id = c.id
        item.applied_code = c.code

    if priced.discount_amount > 0:
        priced.valid = True
        saved = priced.discount_amount
        priced.message = f"{code} applied — you save ₹{saved:,}."
        if priced.reasons:
            priced.message += " " + " ".join(dict.fromkeys(priced.reasons))
    else:
        priced.valid = False
        priced.message = " ".join(dict.fromkeys(priced.reasons)) or "This coupon code isn't valid."
    log.info("coupon %s valid=%s discount=%s", code, priced.valid, priced.discount_amount)
    return priced
