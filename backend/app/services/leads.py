"""Visitor leads: upsert by phone, conversion on booking, retention purge."""

import logging
from datetime import timedelta

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.timeutil import utcnow
from app.models.growth import Lead
from app.schemas.growth import LeadIn

log = logging.getLogger("travelbuddy.leads")


def mask(phone: str) -> str:
    return f"{phone[:2]}******{phone[-2:]}" if len(phone) >= 4 else "***"


async def upsert_lead(db: AsyncSession, data: LeadIn) -> Lead:
    now = utcnow()
    lead = await db.scalar(select(Lead).where(Lead.phone == data.phone))
    if lead is None:
        lead = Lead(
            name=data.name, phone=data.phone, source=data.source, landing_path=data.landing_path,
            utm_source=data.utm_source, utm_medium=data.utm_medium, utm_campaign=data.utm_campaign,
            utm_content=data.utm_content, consent_at=now, last_seen_at=now,
        )
        db.add(lead)
        action = "created"
    else:
        lead.name = data.name
        lead.visits = (lead.visits or 0) + 1
        lead.last_seen_at = now
        # keep first-touch attribution; only fill blanks
        for field in ("utm_source", "utm_medium", "utm_campaign", "utm_content", "landing_path"):
            if not getattr(lead, field) and getattr(data, field):
                setattr(lead, field, getattr(data, field))
        action = "updated"
    await db.commit()
    await db.refresh(lead)
    log.info("lead %s id=%s phone=%s visits=%s", action, lead.id, mask(lead.phone), lead.visits)
    return lead


async def mark_converted(db: AsyncSession, phone: str) -> bool:
    """Call inside create_order before commit. Does not commit itself."""
    lead = await db.scalar(select(Lead).where(Lead.phone == phone))
    if lead is not None and lead.status in ("new", "contacted"):
        lead.status = "converted"
        log.info("lead converted id=%s", lead.id)
        return True
    return False


async def purge_leads(db: AsyncSession, older_than_days: int, dry_run: bool = True) -> int:
    cutoff = utcnow() - timedelta(days=older_than_days)
    cond = (Lead.created_at < cutoff, Lead.status != "converted")
    ids = list((await db.execute(select(Lead.id).where(*cond))).scalars().all())
    if not dry_run and ids:
        await db.execute(delete(Lead).where(Lead.id.in_(ids)))
        await db.commit()
    return len(ids)
