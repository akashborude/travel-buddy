"""Coupon admin helpers: default group codes, per-trek offers."""

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.growth import Coupon
from app.schemas.growth import GroupOffer

# Default group codes. 4 people falls under TRIOTRIO so there is no gap (editable in admin).
DEFAULT_GROUP_COUPONS: list[dict] = [
    {"code": "DUODUO", "min_pax": 2, "max_pax": 2, "discount_value": 5, "description": "2 people - 5% off"},
    {"code": "TRIOTRIO", "min_pax": 3, "max_pax": 4, "discount_value": 7, "description": "3-4 people - 7% off"},
    {"code": "BULKBULK", "min_pax": 5, "max_pax": None, "discount_value": 10, "description": "5+ people - 10% off"},
]


async def ensure_default_coupons(db: AsyncSession, trek_id: int | None = None) -> int:
    """Idempotent. trek_id=None creates the global codes; a trek id creates trek-specific copies."""
    created = 0
    for spec in DEFAULT_GROUP_COUPONS:
        stmt = select(Coupon.id).where(Coupon.code == spec["code"])
        stmt = stmt.where(Coupon.trek_id.is_(None)) if trek_id is None else stmt.where(Coupon.trek_id == trek_id)
        if await db.scalar(stmt) is None:
            db.add(Coupon(trek_id=trek_id, discount_type="percent", is_active=True, **spec))
            created += 1
    await db.commit()
    return created


async def group_offers_for_trek(db: AsyncSession, trek_id: int) -> list[GroupOffer]:
    rows = list((await db.execute(
        select(Coupon).where(or_(Coupon.trek_id.is_(None), Coupon.trek_id == trek_id))
    )).scalars().all())
    from app.core.timeutil import today_ist

    today = today_ist()
    by_code: dict[str, Coupon] = {}
    for c in rows:
        if c.code not in by_code or c.trek_id is not None:  # trek-specific overrides global
            by_code[c.code] = c
    offers = [GroupOffer(code=c.code, min_pax=c.min_pax, max_pax=c.max_pax, percent=c.discount_value, description=c.description)
              for c in by_code.values() if c.discount_type == "percent" and c.is_active
              and not (c.valid_from and today < c.valid_from) and not (c.valid_until and today > c.valid_until)]
    return sorted(offers, key=lambda o: (o.min_pax, o.code))
