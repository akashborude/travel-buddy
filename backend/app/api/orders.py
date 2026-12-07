"""Guest checkout: no customer login. A private token in the URL acts as the 'my booking' key."""

import re

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Request, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.db import get_db
from app.core.ratelimit import limiter
from app.models import Customer, Order
from app.schemas import BookingLookup, BookingLookupMatch, BookingLookupOut, BookingOut, OrderCreate
from app.services import email as mail
from app.services import storage
from app.services.inventory import expire_stale_orders
from app.services.links import booking_url
from app.services.orders import booking_out, create_order, email_items, load_order, submit_payment
from app.services.payments.gateway import start_gateway_payment
from app.services.turnstile import verify_turnstile

router = APIRouter(prefix="/orders", tags=["orders"])
UTR_RE = re.compile(r"^\d{12}$")


@router.post("", response_model=BookingOut, status_code=201)
@limiter.limit("10/minute")
async def place_order(request: Request, data: OrderCreate, db: AsyncSession = Depends(get_db)) -> BookingOut:
    client_ip = request.client.host if request.client else None
    if not await verify_turnstile(data.turnstile_token, client_ip):
        raise HTTPException(400, "Captcha verification failed, please retry")
    order = await create_order(db, data)
    await start_gateway_payment(db, order)
    await db.refresh(order, ["payments"])
    return booking_out(order)


async def _order_by_token(db: AsyncSession, token: str) -> Order:
    await expire_stale_orders(db)
    await db.commit()
    order = await load_order(db, public_token=token)
    if order is None:
        raise HTTPException(404, "Booking not found")
    return order


@router.get("/{token}", response_model=BookingOut)
async def get_booking(token: str, db: AsyncSession = Depends(get_db)) -> BookingOut:
    return booking_out(await _order_by_token(db, token))


@router.post("/{token}/payment", response_model=BookingOut)
@limiter.limit("10/minute")
async def submit_payment_proof(
    request: Request,
    token: str,
    background: BackgroundTasks,
    utr: str = Form(...),
    proof: UploadFile | None = File(default=None),
    db: AsyncSession = Depends(get_db),
) -> BookingOut:
    utr = re.sub(r"\s", "", utr)
    if not UTR_RE.match(utr):
        raise HTTPException(422, "UTR must be the 12-digit number shown in your UPI app")
    order = await _order_by_token(db, token)

    proof_url = ""
    if proof is not None and proof.filename:
        if proof.content_type not in storage.IMAGE_TYPES:
            raise HTTPException(422, "Screenshot must be a JPG, PNG, WEBP or HEIC image")
        limit = settings.MAX_PROOF_UPLOAD_MB * 1024 * 1024
        content = await proof.read(limit + 1)
        if len(content) > limit:
            raise HTTPException(413, f"Screenshot must be under {settings.MAX_PROOF_UPLOAD_MB} MB")
        try:
            stored = await storage.save(content, proof.filename, proof.content_type, "travelbuddy/payment-proofs")
            proof_url = stored.url
        except RuntimeError:  # storage down: never block the booking, the UTR is enough
            proof_url = ""

    order = await submit_payment(db, order, utr, proof_url)

    link = booking_url(order.public_token)
    subject, body = mail.payment_received_email(order.customer.name, order.code, order.amount, email_items(order), link)
    background.add_task(mail.send_email, order.customer.email, order.customer.name, subject, body)
    if settings.ADMIN_NOTIFY_EMAIL:
        s2, b2 = mail.admin_new_payment_email(order.code, order.amount, utr, order.customer.name)
        background.add_task(mail.send_email, settings.ADMIN_NOTIFY_EMAIL, "Admin", s2, b2)
    return booking_out(order)


@router.post("/lookup", response_model=BookingLookupOut)
@limiter.limit("10/minute")
async def lookup_booking(request: Request, data: BookingLookup, db: AsyncSession = Depends(get_db)) -> BookingLookupOut:
    conditions = [Customer.phone == data.phone]
    if data.name.strip():
        conditions.append(Customer.name.icontains(data.name.strip(), autoescape=True))
    if data.code.strip():
        token = await db.scalar(select(Order.public_token).join(Customer).where(
            *conditions, Order.code == data.code.strip().upper(),
        ))
        if not token:
            raise HTTPException(404, "No booking found for these details")
        return BookingLookupOut(public_token=token)
    # A phone number is a search key, not proof of identity. Do not disclose bearer
    # tokens, full booking codes, customer data or payment details in search results.
    rows = (await db.execute(select(Order.code, Order.created_at).join(Customer).where(*conditions)
                             .order_by(Order.created_at.desc(), Order.id.desc()).limit(21))).all()
    if not rows:
        raise HTTPException(404, "No bookings found for this mobile number and optional name")
    return BookingLookupOut(
        matches=[BookingLookupMatch(code_hint=f"TB-***{row.code[-3:]}", created_at=row.created_at) for row in rows[:20]],
        has_more=len(rows) > 20,
    )
