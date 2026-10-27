"""Order lifecycle: PENDING_PAYMENT -> PAYMENT_SUBMITTED -> CONFIRMED (or EXPIRED/REJECTED/CANCELLED)."""

import secrets
from datetime import timedelta

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.timeutil import today_ist, utcnow
from app.models import Batch, Customer, Order, OrderItem, Participant, Payment
from app.schemas import BookingOut, OrderAdmin, OrderCreate, OrderItemOut, ParticipantOut, PaymentOut
from app.services.inventory import expire_stale_orders, seats_taken
from app.services.links import booking_url, mask_phone, upi_uri, whatsapp_url

ORDER_LOAD = (
    selectinload(Order.customer),
    selectinload(Order.items).selectinload(OrderItem.batch).selectinload(Batch.trek),
    selectinload(Order.items).selectinload(OrderItem.participants),
    selectinload(Order.payments),
)


def _conflict(msg: str) -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, msg)


async def _new_code(db: AsyncSession) -> str:
    for _ in range(20):
        code = f"TB-{secrets.randbelow(900000) + 100000}"
        exists = await db.scalar(select(Order.id).where(Order.code == code))
        if not exists:
            return code
    raise HTTPException(500, "Could not generate booking code, please retry")


async def load_order(db: AsyncSession, **where) -> Order | None:
    stmt = select(Order).options(*ORDER_LOAD)
    for key, value in where.items():
        stmt = stmt.where(getattr(Order, key) == value)
    return (await db.execute(stmt)).scalar_one_or_none()


async def create_order(db: AsyncSession, data: OrderCreate) -> Order:
    await expire_stale_orders(db)
    batch_ids = [i.batch_id for i in data.items]
    # Lock the batch rows (Postgres) so two people can't grab the last seats at the same time.
    batches = {
        b.id: b for b in (await db.execute(
            select(Batch).where(Batch.id.in_(batch_ids)).with_for_update()
        )).scalars().all()
    }
    total_pax = sum(i.pax for i in data.items)
    if total_pax > settings.MAX_PAX_PER_BOOKING:
        raise HTTPException(422, f"Maximum {settings.MAX_PAX_PER_BOOKING} people per booking")

    taken = await seats_taken(db, batch_ids)
    today = today_ist()
    amount = 0
    for item in data.items:
        b = batches.get(item.batch_id)
        if b is None:
            raise HTTPException(404, f"Batch {item.batch_id} not found")
        if b.status != "open" or b.start_date < today:
            raise _conflict("This batch is no longer open for booking")
        left = b.total_seats - taken.get(b.id, 0)
        if item.pax > left:
            raise _conflict(f"Only {max(left, 0)} seat(s) left for {b.start_date:%d %b}")
        if b.pickup_points and item.pickup_point and item.pickup_point not in b.pickup_points:
            raise HTTPException(422, "Invalid pickup point")
        amount += b.price * item.pax

    customer = await db.scalar(select(Customer).where(Customer.phone == data.customer.phone))
    if customer is None:
        customer = Customer(name=data.customer.name, email=str(data.customer.email), phone=data.customer.phone)
        db.add(customer)
    else:
        customer.name = data.customer.name
        customer.email = str(data.customer.email)
    await db.flush()

    order = Order(
        code=await _new_code(db), public_token=secrets.token_urlsafe(24), customer_id=customer.id, amount=amount,
        status="PENDING_PAYMENT", hold_expires_at=utcnow() + timedelta(minutes=settings.SEAT_HOLD_MINUTES),
        emergency_contact_name=data.emergency_contact_name, emergency_contact_phone=data.emergency_contact_phone,
        notes=data.notes,
    )
    for item in data.items:
        b = batches[item.batch_id]
        oi = OrderItem(batch_id=b.id, pax=item.pax, unit_price=b.price,
                       pickup_point=item.pickup_point or (b.pickup_points[0] if b.pickup_points else ""))
        oi.participants = [Participant(name=p.name, age=p.age, gender=p.gender) for p in item.participants]
        order.items.append(oi)
    db.add(order)
    await db.commit()
    loaded = await load_order(db, id=order.id)
    assert loaded is not None
    return loaded


async def submit_payment(db: AsyncSession, order: Order, utr: str, proof_url: str) -> Order:
    if order.status not in ("PENDING_PAYMENT", "EXPIRED"):
        raise _conflict("Payment details were already submitted for this booking")
    dup = await db.scalar(
        select(Payment.id).where(Payment.utr == utr, Payment.status != "REJECTED", Payment.order_id != order.id)
    )
    if dup:
        raise _conflict("This UTR number is already used for another booking")

    if order.status == "EXPIRED":
        # Customer paid after the hold ended. Never lose their money: accept and flag for the admin.
        taken = await seats_taken(db, [i.batch_id for i in order.items], exclude_order_id=order.id)
        short = [i for i in order.items if i.pax > i.batch.total_seats - taken.get(i.batch_id, 0)]
        if short:
            order.admin_note = (order.admin_note + "\n" if order.admin_note else "") + \
                "Paid after seat hold expired and seats are no longer available. Contact customer / refund."

    order.payments.append(Payment(method="UPI_MANUAL", utr=utr, proof_url=proof_url, amount=order.amount))
    order.status = "PAYMENT_SUBMITTED"
    await db.commit()
    reloaded = await load_order(db, id=order.id)
    assert reloaded is not None
    return reloaded


def _items_out(order: Order) -> list[OrderItemOut]:
    return [
        OrderItemOut(
            batch_id=i.batch_id, trek_title=i.batch.trek.title, trek_slug=i.batch.trek.slug,
            start_date=i.batch.start_date, end_date=i.batch.end_date, pax=i.pax, unit_price=i.unit_price,
            subtotal=i.pax * i.unit_price, pickup_point=i.pickup_point,
            participants=[ParticipantOut.model_validate(p) for p in i.participants],
        )
        for i in order.items
    ]


def email_items(order: Order) -> list[dict]:
    out = []
    for i in order.items:
        b = i.batch
        dates = f"{b.start_date:%d %b %Y}" if b.start_date == b.end_date else f"{b.start_date:%d %b} - {b.end_date:%d %b %Y}"
        out.append({"trek_title": b.trek.title, "dates": dates, "pax": i.pax, "unit_price": i.unit_price})
    return out


def latest_utr(order: Order) -> str:
    pays = sorted(order.payments, key=lambda p: p.id)
    return pays[-1].utr if pays else ""


def booking_out(order: Order) -> BookingOut:
    return BookingOut(
        code=order.code, public_token=order.public_token, status=order.status, amount=order.amount,
        hold_expires_at=order.hold_expires_at, created_at=order.created_at, confirmed_at=order.confirmed_at,
        customer_name=order.customer.name, customer_email=order.customer.email,
        customer_phone_masked=mask_phone(order.customer.phone), items=_items_out(order),
        upi_uri=upi_uri(order.amount, order.code), upi_id=settings.UPI_ID, payee_name=settings.UPI_PAYEE_NAME,
        utr=latest_utr(order),
    )


def whatsapp_message(order: Order) -> str:
    lines = [f"Hi {order.customer.name.split()[0]}! "]
    if order.status == "CONFIRMED":
        lines.append(f"Your TravelBuddy booking {order.code} is CONFIRMED.")
    elif order.status == "REJECTED":
        lines.append(f"We could not verify the payment for booking {order.code}. Please share the payment screenshot.")
    else:
        lines.append(f"About your TravelBuddy booking {order.code}:")
    for item in email_items(order):
        lines.append(f"\n- {item['trek_title']} ({item['dates']}) x {item['pax']}")
    lines.append(f"\nAmount: Rs {order.amount:,}")
    lines.append(f"\nTicket: {booking_url(order.public_token)}")
    return "".join(lines)


def order_admin(order: Order) -> OrderAdmin:
    return OrderAdmin(
        id=order.id, code=order.code, status=order.status, amount=order.amount, created_at=order.created_at,
        hold_expires_at=order.hold_expires_at, confirmed_at=order.confirmed_at, customer_name=order.customer.name,
        customer_email=order.customer.email, customer_phone=order.customer.phone,
        emergency_contact_name=order.emergency_contact_name, emergency_contact_phone=order.emergency_contact_phone,
        notes=order.notes, admin_note=order.admin_note, items=_items_out(order),
        payments=[PaymentOut.model_validate(p) for p in sorted(order.payments, key=lambda p: p.id)],
        whatsapp_url=whatsapp_url(order.customer.phone, whatsapp_message(order)),
        public_url=booking_url(order.public_token),
    )
