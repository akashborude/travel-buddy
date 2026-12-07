"""Public lead capture. MERGE NOTE: include in app/main.py -> app.include_router(leads.router, prefix="/api")."""

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.ratelimit import limiter
from app.schemas.growth import LeadCreated, LeadIn
from app.services.leads import upsert_lead

router = APIRouter(tags=["leads"])
MAX_BODY = 4096


@router.post("/leads", response_model=LeadCreated, status_code=201)
@limiter.limit("5/minute")
async def create_lead(request: Request, data: LeadIn, db: AsyncSession = Depends(get_db)) -> LeadCreated:
    if int(request.headers.get("content-length") or 0) > MAX_BODY:
        raise HTTPException(413, "Request too large")
    lead = await upsert_lead(db, data)
    return LeadCreated(id=lead.id, name=lead.name)
