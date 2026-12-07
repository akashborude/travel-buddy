"""Admin: leads, coupons, payment gateway status. MERGE NOTE: include with prefix "/api" (router already requires admin)."""

import csv
import io
from urllib.parse import quote as urlquote

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_admin
from app.core.db import get_db
from app.models import Trek
from app.models.growth import Coupon, Lead
from app.schemas.growth import CouponAdmin, CouponCreate, CouponUpdate, LeadAdmin, LeadPage, LeadUpdate
from app.services.coupons import ensure_default_coupons
from app.services.pricing import coupon_uses

router = APIRouter(prefix="/admin", tags=["admin-growth"], dependencies=[Depends(require_admin)])

YOUPI_WARNING = ("YouPI-PG is described by its authors as an experimental research project (not bank/NPCI approved). "
                 "Cross-check payments against your bank statement.")


def _lead_out(lead: Lead) -> LeadAdmin:
    out = LeadAdmin.model_validate(lead)
    msg = f"Hi {lead.name.split()[0]}! This is TravelBuddy - thanks for checking out our treks. Can we help you plan one?"
    out.whatsapp_url = f"https://wa.me/91{lead.phone}?text={urlquote(msg)}"
    return out


# ------------------------------------------------------------------ leads
@router.get("/leads", response_model=LeadPage)
async def list_leads(
    db: AsyncSession = Depends(get_db),
    status: str | None = Query(default=None, pattern="^(new|contacted|converted|not_interested)$"),
    q: str | None = Query(default=None, max_length=80),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
) -> LeadPage:
    stmt = select(Lead)
    count = select(func.count(Lead.id))
    conds = []
    if status:
        conds.append(Lead.status == status)
    if q:
        like = f"%{q.strip()}%"
        conds.append(or_(Lead.name.ilike(like), Lead.phone.ilike(like)))
    for c in conds:
        stmt, count = stmt.where(c), count.where(c)
    total = int(await db.scalar(count) or 0)
    rows = (await db.execute(stmt.order_by(Lead.created_at.desc(), Lead.id.desc()).offset((page - 1) * page_size).limit(page_size))).scalars().all()
    return LeadPage(items=[_lead_out(r) for r in rows], total=total, page=page, page_size=page_size)


@router.patch("/leads/{lead_id}", response_model=LeadAdmin)
async def update_lead(lead_id: int, data: LeadUpdate, db: AsyncSession = Depends(get_db)) -> LeadAdmin:
    lead = await db.get(Lead, lead_id)
    if lead is None:
        raise HTTPException(404, "Lead not found")
    for k, v in data.model_dump(exclude_unset=True).items():
        if v is None:
            raise HTTPException(422, f"{k} cannot be null")
        setattr(lead, k, v)
    await db.commit()
    await db.refresh(lead)
    return _lead_out(lead)


@router.get("/leads.csv")
async def leads_csv(db: AsyncSession = Depends(get_db)) -> StreamingResponse:
    rows = (await db.execute(select(Lead).order_by(Lead.created_at.desc()))).scalars().all()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["Name", "Phone", "Status", "Visits", "Source", "Landing", "utm_source", "utm_medium", "utm_campaign",
                "utm_content", "Note", "First seen", "Last seen"])
    for r in rows:
        w.writerow([r.name, r.phone, r.status, r.visits, r.source, r.landing_path, r.utm_source, r.utm_medium,
                    r.utm_campaign, r.utm_content, r.admin_note, r.created_at.isoformat(), r.last_seen_at.isoformat()])
    return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv",
                             headers={"Content-Disposition": 'attachment; filename="travelbuddy-leads.csv"'})


@router.get("/growth/summary")
async def growth_summary(db: AsyncSession = Depends(get_db)) -> dict:
    """Optional if leads_new is added to the dashboard response (PATCHES.md §B6)."""
    leads_new = int(await db.scalar(select(func.count(Lead.id)).where(Lead.status == "new")) or 0)
    return {"leads_new": leads_new}



# ------------------------------------------------------------------ coupons
async def _coupon_out(db: AsyncSession, coupons: list[Coupon]) -> list[CouponAdmin]:
    uses = await coupon_uses(db, [c.id for c in coupons])
    trek_ids = {c.trek_id for c in coupons if c.trek_id}
    titles = dict((await db.execute(select(Trek.id, Trek.title).where(Trek.id.in_(trek_ids)))).all()) if trek_ids else {}
    out = []
    for c in coupons:
        o = CouponAdmin.model_validate(c)
        o.uses = uses.get(c.id, 0)
        o.trek_title = titles.get(c.trek_id, "") if c.trek_id else "All treks"
        out.append(o)
    return out


@router.get("/coupons", response_model=list[CouponAdmin])
async def list_coupons(db: AsyncSession = Depends(get_db), trek_id: int | None = None, active: bool | None = None) -> list[CouponAdmin]:
    stmt = select(Coupon)
    if trek_id is not None:
        stmt = stmt.where(or_(Coupon.trek_id == trek_id, Coupon.trek_id.is_(None)))
    if active is not None:
        stmt = stmt.where(Coupon.is_active.is_(active))
    rows = list((await db.execute(stmt.order_by(Coupon.trek_id.is_(None).desc(), Coupon.min_pax, Coupon.code))).scalars().all())
    return await _coupon_out(db, rows)


@router.post("/coupons", response_model=CouponAdmin, status_code=201)
async def create_coupon(data: CouponCreate, db: AsyncSession = Depends(get_db)) -> CouponAdmin:
    if data.trek_id is not None and await db.get(Trek, data.trek_id) is None:
        raise HTTPException(404, "Trek not found")
    dup = select(Coupon.id).where(Coupon.code == data.code)
    dup = dup.where(Coupon.trek_id.is_(None)) if data.trek_id is None else dup.where(Coupon.trek_id == data.trek_id)
    if await db.scalar(dup):
        raise HTTPException(409, "This code already exists for that scope")
    c = Coupon(discount_type="percent", **data.model_dump())
    db.add(c)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(409, "This code already exists for that scope") from exc
    await db.refresh(c)
    return (await _coupon_out(db, [c]))[0]


@router.patch("/coupons/{coupon_id}", response_model=CouponAdmin)
async def update_coupon(coupon_id: int, data: CouponUpdate, db: AsyncSession = Depends(get_db)) -> CouponAdmin:
    c = await db.get(Coupon, coupon_id)
    if c is None:
        raise HTTPException(404, "Coupon not found")
    for k, v in data.model_dump(exclude_unset=True).items():
        if v is None and k in {"description", "discount_value", "min_pax", "is_active"}:
            raise HTTPException(422, f"{k} cannot be null")
        setattr(c, k, v)
    if c.max_pax is not None and c.max_pax < c.min_pax:
        raise HTTPException(422, "Max people cannot be less than min people")
    if c.valid_from and c.valid_until and c.valid_until < c.valid_from:
        raise HTTPException(422, "Valid until cannot be before valid from")
    await db.commit()
    await db.refresh(c)
    return (await _coupon_out(db, [c]))[0]


@router.delete("/coupons/{coupon_id}", status_code=204)
async def delete_coupon(coupon_id: int, db: AsyncSession = Depends(get_db)) -> Response:
    """Soft-disable; retain coupon identity and historical booking references."""
    c = await db.get(Coupon, coupon_id)
    if c is None:
        raise HTTPException(404, "Coupon not found")
    c.is_active = False
    await db.commit()
    return Response(status_code=204)


@router.post("/treks/{trek_id}/default-coupons", response_model=list[CouponAdmin])
async def add_default_coupons_to_trek(trek_id: int, db: AsyncSession = Depends(get_db)) -> list[CouponAdmin]:
    if await db.get(Trek, trek_id) is None:
        raise HTTPException(404, "Trek not found")
    await ensure_default_coupons(db, trek_id)
    rows = list((await db.execute(select(Coupon).where(Coupon.trek_id == trek_id).order_by(Coupon.min_pax))).scalars().all())
    return await _coupon_out(db, rows)



@router.get("/payments/gateway")
async def gateway_status(db: AsyncSession = Depends(get_db)) -> dict:
    from app.core.growth_settings import growth_settings
    from app.services.payments.gateway import last_webhook_at
    return {"provider": growth_settings.active_provider, "configured": growth_settings.youpi_configured,
            "last_webhook_at": await last_webhook_at(db),
            "warning": YOUPI_WARNING if growth_settings.PAYMENT_PROVIDER == "youpi" else ""}
