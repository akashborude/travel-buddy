"""Payment gateway webhook + reconciliation. MERGE NOTE: include with prefix "/api".

Register the DIRECT backend URL with YouPI (https://<render-service>.onrender.com/api/webhooks/youpi)
so no proxy alters the raw body used for signature verification.
"""

import logging

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.ratelimit import limiter
from app.services.orders import load_order
from app.services.payments.base import SignatureError
from app.services.payments.gateway import apply_event, checkout_info, reconcile, record_event
from app.services.payments.registry import active_provider_name, get_youpi

log = logging.getLogger("travelbuddy.webhooks")
router = APIRouter(tags=["payments"])
MAX_WEBHOOK_BYTES = 64 * 1024


async def _notify_confirmed(db: AsyncSession, order_id: int, background: BackgroundTasks) -> None:
    """MERGE NOTE: reuse the existing confirmation email (booking_confirmed_email + email_items + booking_url)."""
    from app.services import email as mail

    order = await load_order(db, id=order_id)
    if order is None:
        return
    builder = getattr(mail, "booking_confirmed_email", None)
    if builder is None:
        return
    from app.services.links import booking_url  # type: ignore[attr-defined]
    from app.services.orders import email_items  # type: ignore[attr-defined]

    subject, body = builder(order.customer.name, order.code, order.amount, email_items(order), booking_url(order.public_token))
    background.add_task(mail.send_email, order.customer.email, order.customer.name, subject, body)


@router.post("/webhooks/youpi")
@limiter.limit("120/minute")
async def youpi_webhook(request: Request, background: BackgroundTasks, db: AsyncSession = Depends(get_db)) -> dict:
    if active_provider_name() != "youpi":
        raise HTTPException(503, "Gateway disabled")
    raw = b""
    async for chunk in request.stream():
        raw += chunk
        if len(raw) > MAX_WEBHOOK_BYTES:
            raise HTTPException(413, "Payload too large")
    if len(raw) > MAX_WEBHOOK_BYTES:
        raise HTTPException(413, "Payload too large")
    try:
        ev = get_youpi().verify_webhook(raw, dict(request.headers))
    except SignatureError as exc:
        log.warning("youpi webhook rejected: %s", exc)
        raise HTTPException(401, "Invalid signature") from exc
    log.info("youpi webhook verified event=%s ref=%s status=%s", ev.event_id, ev.provider_ref, ev.status)
    if not await record_event(db, ev):
        return {"ok": True, "result": "duplicate"}
    result = await apply_event(db, ev, load_order)
    if result == "unknown_payment":
        raise HTTPException(503, "Payment not yet available; retry delivery")
    if result == "confirmed":
        from sqlalchemy import select

        from app.models import Payment

        pay = await db.scalar(select(Payment).where(Payment.provider_ref == ev.provider_ref))
        if pay is not None:
            await _notify_confirmed(db, pay.order_id, background)
    return {"ok": True, "result": result}


@router.get("/orders/{token}/payment-status")
@limiter.limit("30/minute")
async def payment_status(request: Request, token: str, background: BackgroundTasks, db: AsyncSession = Depends(get_db)) -> dict:
    """Polled by the booking page while pending. Never trusts the browser; asks the gateway server-side."""
    from app.api.orders import _order_by_token
    order = await _order_by_token(db, token)
    if order is None:
        raise HTTPException(404, "Booking not found")
    result = await reconcile(db, order, load_order)
    if result == "confirmed":
        await _notify_confirmed(db, order.id, background)
    order = await load_order(db, public_token=token)
    assert order is not None
    info = checkout_info(order)
    return {"status": order.status, "provider": active_provider_name(), "checkout": info.model_dump(mode="json") if info else None}
