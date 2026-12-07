"""Gateway orchestration: start a payment for a new order, apply webhook/poll events, reconcile."""

import logging
from datetime import UTC, timedelta

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.growth_settings import growth_settings
from app.core.timeutil import utcnow
from app.models import Order, Payment
from app.models.growth import WebhookEvent
from app.schemas.growth import CheckoutInfo
from app.services.payments.base import ProviderError, ProviderEvent
from app.services.payments.confirm import confirm_order_core
from app.services.payments.registry import active_provider_name, get_youpi

log = logging.getLogger("travelbuddy.payments")


def youpi_payment(order: Order) -> Payment | None:
    pays = [p for p in order.payments if p.method == "YOUPI"]
    return sorted(pays, key=lambda p: p.id)[-1] if pays else None


async def start_gateway_payment(db: AsyncSession, order: Order) -> CheckoutInfo | None:
    """Returns None when the manual UPI flow should be used (provider=manual or gateway down)."""
    if active_provider_name() != "youpi":
        return None
    try:
        created = await get_youpi().create_payment(
            amount=order.amount, reference=order.code, customer_name=order.customer.name, customer_phone=order.customer.phone,
        )
    except ProviderError as exc:
        log.warning("youpi create failed for %s, falling back to manual UPI: %s", order.code, exc)
        return None
    db.add(Payment(order_id=order.id, method="YOUPI", amount=order.amount, status="PENDING",
                   provider_ref=created.provider_ref, provider_status="pending",
                   provider_payload={**created.raw, "checkoutUrl": created.checkout_url}))
    await db.commit()
    log.info("youpi payment created order=%s ref=%s", order.code, created.provider_ref)
    return CheckoutInfo(provider="youpi", provider_ref=created.provider_ref, checkout_url=created.checkout_url,
                        qr_payload=created.qr_payload, expires_at=order.hold_expires_at)


def checkout_info(order: Order) -> CheckoutInfo | None:
    p = youpi_payment(order)
    if p is None or active_provider_name() != "youpi" or p.provider_status in ("failed", "expired"):
        return None
    raw = p.provider_payload or {}
    data = raw.get("data") if isinstance(raw.get("data"), dict) else raw
    return CheckoutInfo(provider="youpi", provider_ref=p.provider_ref,
                        checkout_url=str(data.get("checkoutUrl") or ""),
                        qr_payload=str(data.get("upi_uri") or data.get("qr") or ""), expires_at=order.hold_expires_at)


async def record_event(db: AsyncSession, ev: ProviderEvent) -> bool:
    """Idempotency gate. False = already seen."""
    db.add(WebhookEvent(provider="youpi", event_id=ev.event_id, payload=ev.raw))
    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        return False
    return True


async def apply_event(db: AsyncSession, ev: ProviderEvent, load_order) -> str:
    """Apply a verified provider event. Returns a short result string. Caller sends emails on 'confirmed'."""
    order_id = await db.scalar(select(Payment.order_id).where(Payment.method == "YOUPI", Payment.provider_ref == ev.provider_ref))
    if order_id is None:
        # A webhook may race checkout creation. Roll back its receipt and let the gateway retry.
        await db.rollback()
        return "unknown_payment"
    await db.execute(select(Order).where(Order.id == order_id).with_for_update().execution_options(populate_existing=True))
    order = await load_order(db, id=order_id)
    pay = next(p for p in order.payments if p.provider_ref == ev.provider_ref)
    result = ev.status
    if ev.reference != order.code or ev.amount != order.amount:
        result = "mismatch"
        log.warning("youpi mismatch order=%s", order.code)
    elif ev.status == "success":
        if order.status == "CONFIRMED":
            result = "already_confirmed"
        elif order.status not in ("PENDING_PAYMENT", "PAYMENT_SUBMITTED", "EXPIRED"):
            result = "not_confirmable"
        else:
            from fastapi import HTTPException
            try:
                await confirm_order_core(db, order, source="youpi", commit=False)
                result = "confirmed"
                pay.status = "VERIFIED"
            except HTTPException:
                result = "needs_review"
                order.admin_note = (order.admin_note or "") + "\nYouPI payment received; seats unavailable. Review/refund."
    if result != "mismatch":
        pay.provider_status = ev.status
        pay.provider_payload = {**(pay.provider_payload or {}), "last_event": ev.raw}
    pay.updated_at = utcnow()
    await db.execute(update(WebhookEvent).where(WebhookEvent.provider == "youpi", WebhookEvent.event_id == ev.event_id)
                     .values(processed=True, result=result))
    await db.commit()
    return result



async def reconcile(db: AsyncSession, order: Order, load_order) -> str:
    """Throttled server-side status check when a webhook may have been missed."""
    pay = youpi_payment(order)
    if pay is None or order.status != "PENDING_PAYMENT" or active_provider_name() != "youpi":
        return "skip"
    upd = pay.updated_at
    if upd is not None and upd.tzinfo is None:  # SQLite returns naive datetimes
        upd = upd.replace(tzinfo=UTC)
    if upd and utcnow() - upd < timedelta(seconds=growth_settings.YOUPI_RECONCILE_INTERVAL_SECONDS):
        return "throttled"
    pay.updated_at = utcnow()
    await db.commit()
    try:
        ev = await get_youpi().fetch_status(pay.provider_ref)
    except ProviderError as exc:
        log.warning("youpi reconcile failed order=%s: %s", order.code, exc)
        return "error"
    if not await record_event(db, ev):
        return "duplicate"
    return await apply_event(db, ev, load_order)


async def last_webhook_at(db: AsyncSession):
    return await db.scalar(select(WebhookEvent.received_at).where(~WebhookEvent.event_id.like("poll:%")).order_by(WebhookEvent.id.desc()).limit(1))
