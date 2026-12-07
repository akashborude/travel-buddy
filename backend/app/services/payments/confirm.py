"""Shared order confirmation, used by the admin Confirm button AND verified gateway webhooks.

MERGE NOTE: refactor the body of admin confirm_order() into confirm_order_core() so both paths
share one implementation (PATCHES.md §B5). Email sending stays with the caller (BackgroundTasks).
"""

from fastapi import HTTPException
from sqlalchemy import select

from app.core.timeutil import utcnow
from app.models import Batch, Order
from app.services.inventory import seats_taken

CONFIRMABLE = ("PAYMENT_SUBMITTED", "PENDING_PAYMENT", "EXPIRED")


async def confirm_order_core(db, order: Order, *, source: str, commit: bool = True) -> Order:
    await db.execute(select(Order.id).where(Order.id == order.id).with_for_update())
    await db.refresh(order, ["status", "confirmed_at"])
    if order.status == "CONFIRMED":
        return order  # idempotent
    if order.status not in CONFIRMABLE:
        raise HTTPException(409, f"Cannot confirm an order with status {order.status}")
    if order.status in CONFIRMABLE:
        await db.execute(select(Batch).where(Batch.id.in_([i.batch_id for i in order.items])).order_by(Batch.id).with_for_update())
        taken = await seats_taken(db, [i.batch_id for i in order.items], exclude_order_id=order.id)
        for item in order.items:
            if item.pax > item.batch.total_seats - taken.get(item.batch_id, 0):
                raise HTTPException(409, "Not enough seats left in this batch. Increase seats or refund.")
    for p in order.payments:
        if p.status in ("SUBMITTED", "PENDING"):
            p.status = "VERIFIED"
    order.status = "CONFIRMED"
    order.confirmed_at = utcnow()
    if source != "admin":
        order.admin_note = (order.admin_note + "\n" if order.admin_note else "") + f"Auto-confirmed by {source}."
    if commit:
        await db.commit()
    return order
