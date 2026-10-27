"""Admin-only endpoints. Every route here depends on require_admin (enforced on the server)."""

import csv
import io
from datetime import datetime, time

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Query, Request, Response, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import false, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import require_admin
from app.core.config import settings
from app.core.db import get_db
from app.core.ratelimit import limiter
from app.core.security import COOKIE_NAME, create_access_token, verify_password
from app.core.timeutil import IST, today_ist, utcnow
from app.models import Admin, Batch, Customer, Experience, Media, Order, OrderItem, Participant, Payment, Trek
from app.schemas import (
    AdminOut,
    BatchAdmin,
    BatchCreate,
    BatchUpdate,
    DashboardOut,
    ExperienceAdminUpdate,
    ExperienceOut,
    LoginIn,
    MediaCreate,
    MediaOut,
    MediaPage,
    MediaUpdate,
    OrderAdmin,
    OrderPage,
    RejectIn,
    SetCoverIn,
    StorageInfo,
    TrekCreate,
    TrekDetail,
    TrekSummary,
    TrekUpdate,
)
from app.services import email as mail
from app.services import storage
from app.services.inventory import expire_stale_orders, pax_by_status, seats_taken
from app.services.links import booking_url
from app.services.orders import ORDER_LOAD, email_items, load_order, order_admin
from app.services.serializers import batch_public, media_out, media_stats, trek_mini, trek_summaries

auth_router = APIRouter(prefix="/admin", tags=["admin-auth"])
router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])

MEDIA_LOAD = (selectinload(Media.batch).selectinload(Batch.trek), selectinload(Media.trek))


def media_query(media_id: int):
    """Reload a photo with its trek/batch labels.

    populate_existing is required: without it SQLAlchemy returns the instance already in the
    identity map and keeps the relationship that was loaded *before* an update.
    """
    return select(Media).options(*MEDIA_LOAD).where(Media.id == media_id).execution_options(populate_existing=True)


# ------------------------------------------------------------------ auth
@auth_router.post("/login", response_model=AdminOut)
@limiter.limit("5/minute")
async def login(request: Request, data: LoginIn, response: Response, db: AsyncSession = Depends(get_db)) -> AdminOut:
    admin = await db.scalar(select(Admin).where(Admin.username == data.username.strip().lower()))
    if admin is None or not verify_password(data.password, admin.password_hash):
        raise HTTPException(401, "Invalid username or password")
    response.set_cookie(
        COOKIE_NAME, create_access_token(admin.id), httponly=True, secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE, max_age=settings.ACCESS_TOKEN_MINUTES * 60, path="/",
    )
    return AdminOut.model_validate(admin)


@auth_router.post("/logout", status_code=204)
async def logout() -> Response:
    response = Response(status_code=204)
    response.delete_cookie(COOKIE_NAME, path="/", secure=settings.COOKIE_SECURE, samesite=settings.COOKIE_SAMESITE)
    return response


@auth_router.get("/me", response_model=AdminOut)
async def me(admin: Admin = Depends(require_admin)) -> AdminOut:
    return AdminOut.model_validate(admin)


# ------------------------------------------------------------------ dashboard
@router.get("/dashboard", response_model=DashboardOut)
async def dashboard(db: AsyncSession = Depends(get_db)) -> DashboardOut:
    await expire_stale_orders(db)
    await db.commit()
    today = today_ist()
    month_start = datetime.combine(today.replace(day=1), time.min, tzinfo=IST)

    async def count_orders(status: str) -> int:
        return int(await db.scalar(select(func.count(Order.id)).where(Order.status == status)) or 0)

    confirmed = select(Order).where(Order.status == "CONFIRMED", Order.confirmed_at >= month_start).subquery()
    revenue = await db.scalar(select(func.coalesce(func.sum(confirmed.c.amount), 0)))
    n_confirmed = await db.scalar(select(func.count()).select_from(confirmed))
    travellers = await db.scalar(
        select(func.coalesce(func.sum(OrderItem.pax), 0)).join(Order)
        .where(Order.status == "CONFIRMED", Order.confirmed_at >= month_start)
    )
    return DashboardOut(
        pending_verification=await count_orders("PAYMENT_SUBMITTED"),
        pending_payment=await count_orders("PENDING_PAYMENT"),
        upcoming_batches=int(await db.scalar(
            select(func.count(Batch.id)).where(Batch.start_date >= today, Batch.status == "open")) or 0),
        confirmed_this_month=int(n_confirmed or 0), revenue_this_month=int(revenue or 0),
        travellers_this_month=int(travellers or 0),
        treks=int(await db.scalar(select(func.count(Trek.id)).where(Trek.is_archived.is_(False))) or 0),
        experiences_pending=int(await db.scalar(
            select(func.count(Experience.id)).where(Experience.approved.is_(False))) or 0),
        photos=int(await db.scalar(select(func.count(Media.id))) or 0),
    )


# ------------------------------------------------------------------ treks
@router.get("/treks", response_model=list[TrekSummary])
async def admin_list_treks(db: AsyncSession = Depends(get_db), include_archived: bool = True) -> list[TrekSummary]:
    stmt = select(Trek)
    if not include_archived:
        stmt = stmt.where(Trek.is_archived.is_(False))
    treks = list((await db.execute(stmt.order_by(Trek.is_archived, Trek.title))).scalars().all())
    return await trek_summaries(db, treks)


async def _trek_or_404(db: AsyncSession, trek_id: int) -> Trek:
    trek = await db.get(Trek, trek_id)
    if trek is None:
        raise HTTPException(404, "Trek not found")
    return trek


@router.get("/treks/{trek_id}", response_model=TrekDetail)
async def admin_get_trek(trek_id: int, db: AsyncSession = Depends(get_db)) -> TrekDetail:
    trek = await _trek_or_404(db, trek_id)
    summary = (await trek_summaries(db, [trek]))[0]
    return TrekDetail(
        **summary.model_dump(), start_point=trek.start_point, description=trek.description,
        highlights=trek.highlights or [], inclusions=trek.inclusions or [], exclusions=trek.exclusions or [],
        things_to_carry=trek.things_to_carry or [], itinerary=trek.itinerary or [],
    )


@router.post("/treks", response_model=TrekSummary, status_code=201)
async def create_trek(data: TrekCreate, db: AsyncSession = Depends(get_db)) -> TrekSummary:
    trek = Trek(**data.model_dump())
    db.add(trek)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(409, "A trek with this slug already exists") from exc
    await db.refresh(trek)
    return (await trek_summaries(db, [trek]))[0]


@router.patch("/treks/{trek_id}", response_model=TrekSummary)
async def update_trek(trek_id: int, data: TrekUpdate, db: AsyncSession = Depends(get_db)) -> TrekSummary:
    trek = await _trek_or_404(db, trek_id)
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(trek, key, value)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(409, "A trek with this slug already exists") from exc
    await db.refresh(trek)
    return (await trek_summaries(db, [trek]))[0]


@router.delete("/treks/{trek_id}", status_code=204)
async def archive_trek(trek_id: int, db: AsyncSession = Depends(get_db)) -> Response:
    """Soft delete: bookings, photos and stories stay intact."""
    trek = await _trek_or_404(db, trek_id)
    trek.is_archived = True
    await db.commit()
    return Response(status_code=204)


@router.post("/treks/{trek_id}/restore", response_model=TrekSummary)
async def restore_trek(trek_id: int, db: AsyncSession = Depends(get_db)) -> TrekSummary:
    trek = await _trek_or_404(db, trek_id)
    trek.is_archived = False
    await db.commit()
    await db.refresh(trek)
    return (await trek_summaries(db, [trek]))[0]


# ------------------------------------------------------------------ batches
async def _batch_admin(db: AsyncSession, batches: list[Batch]) -> list[BatchAdmin]:
    ids = [b.id for b in batches]
    taken = await seats_taken(db, ids)
    stats = await media_stats(db, ids)
    by_status = await pax_by_status(db, ids)
    out = []
    for b in batches:
        s = by_status.get(b.id, {})
        out.append(BatchAdmin(
            **batch_public(b, taken.get(b.id, 0), stats.get(b.id)).model_dump(), trek=trek_mini(b.trek),
            confirmed_pax=s.get("CONFIRMED", 0), pending_pax=s.get("PENDING_PAYMENT", 0) + s.get("PAYMENT_SUBMITTED", 0),
        ))
    return out


@router.get("/batches", response_model=list[BatchAdmin])
async def admin_list_batches(
    db: AsyncSession = Depends(get_db), trek_id: int | None = None,
    when: str = Query(default="all", pattern="^(all|upcoming|past)$"),
) -> list[BatchAdmin]:
    await expire_stale_orders(db)
    await db.commit()
    stmt = select(Batch).options(selectinload(Batch.trek))
    if trek_id:
        stmt = stmt.where(Batch.trek_id == trek_id)
    today = today_ist()
    if when == "upcoming":
        stmt = stmt.where(Batch.end_date >= today).order_by(Batch.start_date)
    elif when == "past":
        stmt = stmt.where(Batch.end_date < today).order_by(Batch.start_date.desc())
    else:
        stmt = stmt.order_by(Batch.start_date.desc())
    return await _batch_admin(db, list((await db.execute(stmt.limit(300))).scalars().all()))


async def _batch_or_404(db: AsyncSession, batch_id: int) -> Batch:
    b = await db.scalar(select(Batch).options(selectinload(Batch.trek)).where(Batch.id == batch_id))
    if b is None:
        raise HTTPException(404, "Batch not found")
    return b


@router.post("/batches", response_model=BatchAdmin, status_code=201)
async def create_batch(data: BatchCreate, db: AsyncSession = Depends(get_db)) -> BatchAdmin:
    await _trek_or_404(db, data.trek_id)
    b = Batch(**data.model_dump())
    db.add(b)
    await db.commit()
    return (await _batch_admin(db, [await _batch_or_404(db, b.id)]))[0]


@router.patch("/batches/{batch_id}", response_model=BatchAdmin)
async def update_batch(batch_id: int, data: BatchUpdate, db: AsyncSession = Depends(get_db)) -> BatchAdmin:
    b = await _batch_or_404(db, batch_id)
    changes = data.model_dump(exclude_unset=True)
    for key, value in changes.items():
        setattr(b, key, value)
    if b.end_date < b.start_date:
        raise HTTPException(422, "end_date cannot be before start_date")
    if "total_seats" in changes:
        taken = (await seats_taken(db, [b.id])).get(b.id, 0)
        if b.total_seats < taken:
            raise HTTPException(409, f"{taken} seats are already booked; total cannot be lower")
    await db.commit()
    return (await _batch_admin(db, [await _batch_or_404(db, b.id)]))[0]


@router.delete("/batches/{batch_id}", status_code=204)
async def delete_batch(batch_id: int, db: AsyncSession = Depends(get_db)) -> Response:
    b = await _batch_or_404(db, batch_id)
    has_orders = await db.scalar(select(func.count(OrderItem.id)).where(OrderItem.batch_id == b.id))
    if has_orders:
        raise HTTPException(409, "This batch has bookings. Set its status to 'cancelled' instead of deleting.")
    await db.delete(b)
    await db.commit()
    return Response(status_code=204)


@router.get("/batches/{batch_id}/participants.csv")
async def participants_csv(batch_id: int, db: AsyncSession = Depends(get_db)) -> StreamingResponse:
    b = await _batch_or_404(db, batch_id)
    rows = (await db.execute(
        select(Order.code, Order.status, Customer.name, Customer.phone, Customer.email, OrderItem.pickup_point,
               Participant.name, Participant.age, Participant.gender, Order.emergency_contact_name,
               Order.emergency_contact_phone)
        .join(OrderItem, OrderItem.order_id == Order.id).join(Customer, Customer.id == Order.customer_id)
        .join(Participant, Participant.order_item_id == OrderItem.id)
        .where(OrderItem.batch_id == b.id, Order.status.in_(("CONFIRMED", "PAYMENT_SUBMITTED")))
        .order_by(Order.status, Order.code, Participant.id)
    )).all()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["Booking", "Status", "Booked by", "Phone", "Email", "Pickup", "Participant", "Age", "Gender",
                "Emergency contact", "Emergency phone"])
    w.writerows(rows)
    filename = f"{b.trek.slug}-{b.start_date.isoformat()}-participants.csv"
    return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv",
                             headers={"Content-Disposition": f'attachment; filename="{filename}"'})


# ------------------------------------------------------------------ orders
@router.get("/orders", response_model=OrderPage)
async def admin_list_orders(
    db: AsyncSession = Depends(get_db),
    status: str | None = None,
    batch_id: int | None = None,
    q: str | None = Query(default=None, max_length=80),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
) -> OrderPage:
    await expire_stale_orders(db)
    await db.commit()
    base = select(Order.id).join(Customer)
    if status:
        base = base.where(Order.status == status)
    if batch_id:
        base = base.where(Order.id.in_(select(OrderItem.order_id).where(OrderItem.batch_id == batch_id)))
    if q:
        like = f"%{q.strip()}%"
        base = base.where(or_(
            Order.code.ilike(like), Customer.name.ilike(like), Customer.phone.ilike(like), Customer.email.ilike(like),
            Order.id.in_(select(Payment.order_id).where(Payment.utr.ilike(like))),
        ))
    total = int(await db.scalar(select(func.count()).select_from(base.subquery())) or 0)
    ids = list((await db.execute(
        base.order_by(Order.created_at.desc(), Order.id.desc()).offset((page - 1) * page_size).limit(page_size)
    )).scalars().all())
    orders = []
    if ids:
        loaded = {o.id: o for o in (await db.execute(select(Order).options(*ORDER_LOAD).where(Order.id.in_(ids)))).scalars().all()}
        orders = [order_admin(loaded[i]) for i in ids]
    return OrderPage(items=orders, total=total, page=page, page_size=page_size)


async def _order_or_404(db: AsyncSession, order_id: int) -> Order:
    order = await load_order(db, id=order_id)
    if order is None:
        raise HTTPException(404, "Order not found")
    return order


@router.get("/orders/{order_id}", response_model=OrderAdmin)
async def admin_get_order(order_id: int, db: AsyncSession = Depends(get_db)) -> OrderAdmin:
    return order_admin(await _order_or_404(db, order_id))


@router.post("/orders/{order_id}/confirm", response_model=OrderAdmin)
async def confirm_order(order_id: int, background: BackgroundTasks, db: AsyncSession = Depends(get_db)) -> OrderAdmin:
    order = await _order_or_404(db, order_id)
    if order.status not in ("PAYMENT_SUBMITTED", "PENDING_PAYMENT", "EXPIRED"):
        raise HTTPException(409, f"Cannot confirm an order with status {order.status}")
    if order.status == "EXPIRED":
        taken = await seats_taken(db, [i.batch_id for i in order.items], exclude_order_id=order.id)
        for item in order.items:
            if item.pax > item.batch.total_seats - taken.get(item.batch_id, 0):
                raise HTTPException(409, "Not enough seats left in this batch. Increase seats or refund.")
    for p in order.payments:
        if p.status == "SUBMITTED":
            p.status = "VERIFIED"
    order.status = "CONFIRMED"
    order.confirmed_at = utcnow()
    await db.commit()
    order = await _order_or_404(db, order_id)
    subject, body = mail.booking_confirmed_email(order.customer.name, order.code, order.amount, email_items(order),
                                                 booking_url(order.public_token))
    background.add_task(mail.send_email, order.customer.email, order.customer.name, subject, body)
    return order_admin(order)


@router.post("/orders/{order_id}/reject", response_model=OrderAdmin)
async def reject_order(order_id: int, data: RejectIn, background: BackgroundTasks,
                       db: AsyncSession = Depends(get_db)) -> OrderAdmin:
    order = await _order_or_404(db, order_id)
    if order.status not in ("PAYMENT_SUBMITTED", "PENDING_PAYMENT"):
        raise HTTPException(409, f"Cannot reject an order with status {order.status}")
    for p in order.payments:
        if p.status == "SUBMITTED":
            p.status = "REJECTED"
    order.status = "REJECTED"
    if data.reason:
        order.admin_note = (order.admin_note + "\n" if order.admin_note else "") + f"Rejected: {data.reason}"
    await db.commit()
    order = await _order_or_404(db, order_id)
    subject, body = mail.booking_rejected_email(order.customer.name, order.code, data.reason, booking_url(order.public_token))
    background.add_task(mail.send_email, order.customer.email, order.customer.name, subject, body)
    return order_admin(order)


@router.post("/orders/{order_id}/cancel", response_model=OrderAdmin)
async def cancel_order(order_id: int, data: RejectIn, db: AsyncSession = Depends(get_db)) -> OrderAdmin:
    order = await _order_or_404(db, order_id)
    if order.status == "CANCELLED":
        raise HTTPException(409, "Order already cancelled")
    order.status = "CANCELLED"
    if data.reason:
        order.admin_note = (order.admin_note + "\n" if order.admin_note else "") + f"Cancelled: {data.reason}"
    await db.commit()
    return order_admin(await _order_or_404(db, order_id))


# ------------------------------------------------------------------ photo library
@router.get("/storage", response_model=StorageInfo)
async def storage_info() -> StorageInfo:
    return StorageInfo(mode=storage.storage_mode(), warning=storage.storage_warning(),
                       max_upload_mb=settings.MAX_UPLOAD_MB)


@router.get("/media", response_model=MediaPage)
async def list_media(
    db: AsyncSession = Depends(get_db),
    batch_id: int | None = None,
    trek_id: int | None = None,
    scope: str = Query(default="all", pattern="^(all|batch|trek|unassigned)$"),
    q: str | None = Query(default=None, max_length=80),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=60, ge=1, le=200),
) -> MediaPage:
    """Every photo in one place. `scope=unassigned` finds photos not linked to a trek or batch."""
    stmt = select(Media).options(*MEDIA_LOAD)
    count_stmt = select(func.count(Media.id))

    filters = []
    if batch_id:
        filters.append(Media.batch_id == batch_id)
    if trek_id:
        # photos attached to the trek itself OR to any of its batches
        batch_ids = list((await db.execute(select(Batch.id).where(Batch.trek_id == trek_id))).scalars().all())
        filters.append(or_(Media.trek_id == trek_id, Media.batch_id.in_(batch_ids) if batch_ids else false()))
    if scope == "unassigned":
        filters.append(Media.batch_id.is_(None))
        filters.append(Media.trek_id.is_(None))
    elif scope == "batch":
        filters.append(Media.batch_id.is_not(None))
    elif scope == "trek":
        filters.append(Media.trek_id.is_not(None))
    if q:
        filters.append(Media.caption.ilike(f"%{q.strip()}%"))

    for f in filters:
        stmt = stmt.where(f)
        count_stmt = count_stmt.where(f)

    total = int(await db.scalar(count_stmt) or 0)
    rows = (await db.execute(
        stmt.order_by(Media.id.desc()).offset((page - 1) * page_size).limit(page_size)
    )).scalars().all()
    return MediaPage(
        items=[media_out(m) for m in rows], total=total, page=page, page_size=page_size,
        storage_mode=storage.storage_mode(), storage_warning=storage.storage_warning(),
    )


@router.post("/media/upload", response_model=list[MediaOut], status_code=201)
async def upload_media(
    db: AsyncSession = Depends(get_db),
    files: list[UploadFile] = File(...),
    batch_id: int | None = Form(default=None),
    trek_id: int | None = Form(default=None),
    caption: str = Form(default=""),
) -> list[MediaOut]:
    """Upload one or more photos/videos. Works with Cloudinary or local storage automatically."""
    batch = await _batch_or_404(db, batch_id) if batch_id else None
    trek = await _trek_or_404(db, trek_id) if trek_id else None
    if not files:
        raise HTTPException(422, "No files received")

    folder = "travelbuddy/batches" if batch else ("travelbuddy/treks" if trek else "travelbuddy/library")
    limit = settings.MAX_UPLOAD_MB * 1024 * 1024
    created: list[Media] = []
    for upload in files:
        if not upload.filename:
            continue
        if upload.content_type not in storage.ALLOWED_TYPES:
            raise HTTPException(422, f"{upload.filename}: only JPG, PNG, WEBP, GIF, HEIC or MP4 files are allowed")
        content = await upload.read(limit + 1)
        if len(content) > limit:
            raise HTTPException(413, f"{upload.filename} is larger than {settings.MAX_UPLOAD_MB} MB")
        try:
            stored = await storage.save(content, upload.filename, upload.content_type, folder)
        except RuntimeError as exc:
            raise HTTPException(502, str(exc)) from exc
        media = Media(
            batch_id=batch.id if batch else None, trek_id=trek.id if trek else None, url=stored.url,
            public_id=stored.public_id, kind=stored.kind, caption=caption[:255], width=stored.width, height=stored.height,
        )
        db.add(media)
        created.append(media)

    if not created:
        raise HTTPException(422, "No valid files received")
    await db.commit()
    for m in created:
        await db.refresh(m)
    return [media_out(m, trek=trek or (batch.trek if batch else None), batch=batch) for m in created]


@router.post("/media", response_model=MediaOut, status_code=201)
async def add_media_by_url(data: MediaCreate, db: AsyncSession = Depends(get_db)) -> MediaOut:
    """Register a photo that is already hosted somewhere (paste-a-link flow)."""
    batch = await _batch_or_404(db, data.batch_id) if data.batch_id else None
    trek = await _trek_or_404(db, data.trek_id) if data.trek_id else None
    m = Media(**data.model_dump())
    db.add(m)
    await db.commit()
    await db.refresh(m)
    return media_out(m, trek=trek or (batch.trek if batch else None), batch=batch)


@router.patch("/media/{media_id}", response_model=MediaOut)
async def update_media(media_id: int, data: MediaUpdate, db: AsyncSession = Depends(get_db)) -> MediaOut:
    m = await db.scalar(media_query(media_id))
    if m is None:
        raise HTTPException(404, "Photo not found")
    changes = data.model_dump(exclude_unset=True)
    if changes.get("batch_id"):
        await _batch_or_404(db, changes["batch_id"])
    if changes.get("trek_id"):
        await _trek_or_404(db, changes["trek_id"])
    for key, value in changes.items():
        setattr(m, key, value)
    await db.commit()
    refreshed = await db.scalar(media_query(media_id))
    assert refreshed is not None
    return media_out(refreshed)


@router.post("/media/{media_id}/set-cover", response_model=MediaOut)
async def set_cover(media_id: int, data: SetCoverIn, db: AsyncSession = Depends(get_db)) -> MediaOut:
    """Use this photo as the trek's cover image (shown on cards, hero and the map)."""
    m = await db.scalar(media_query(media_id))
    if m is None:
        raise HTTPException(404, "Photo not found")
    if m.kind != "image":
        raise HTTPException(422, "Only an image can be used as a cover")
    trek_id = data.trek_id or m.trek_id or (m.batch.trek_id if m.batch else None)
    if not trek_id:
        raise HTTPException(422, "This photo is not linked to a trek. Assign it to a trek or batch first.")
    trek = await _trek_or_404(db, trek_id)
    trek.cover_url = m.url
    await db.commit()
    refreshed = await db.scalar(media_query(media_id))
    assert refreshed is not None
    return media_out(refreshed, trek=trek)


@router.delete("/media/{media_id}", status_code=204)
async def delete_media(media_id: int, background: BackgroundTasks, db: AsyncSession = Depends(get_db)) -> Response:
    m = await db.scalar(media_query(media_id))
    if m is None:
        raise HTTPException(404, "Photo not found")
    public_id, kind, url = m.public_id, m.kind, m.url
    # if this photo was a trek cover, clear it so the site doesn't show a broken image
    for trek in (await db.execute(select(Trek).where(Trek.cover_url == url))).scalars().all():
        trek.cover_url = ""
    await db.delete(m)
    await db.commit()
    background.add_task(storage.delete, public_id, kind)
    return Response(status_code=204)


# ------------------------------------------------------------------ experiences
@router.get("/experiences", response_model=list[ExperienceOut])
async def admin_experiences(db: AsyncSession = Depends(get_db), approved: bool | None = None) -> list[ExperienceOut]:
    stmt = select(Experience)
    if approved is not None:
        stmt = stmt.where(Experience.approved.is_(approved))
    rows = (await db.execute(stmt.order_by(Experience.created_at.desc()).limit(300))).scalars().all()
    return [ExperienceOut.model_validate(e) for e in rows]


@router.patch("/experiences/{exp_id}", response_model=ExperienceOut)
async def moderate_experience(exp_id: int, data: ExperienceAdminUpdate, db: AsyncSession = Depends(get_db)) -> ExperienceOut:
    e = await db.get(Experience, exp_id)
    if e is None:
        raise HTTPException(404, "Experience not found")
    e.approved = data.approved
    await db.commit()
    await db.refresh(e)
    return ExperienceOut.model_validate(e)


@router.delete("/experiences/{exp_id}", status_code=204)
async def delete_experience(exp_id: int, db: AsyncSession = Depends(get_db)) -> Response:
    e = await db.get(Experience, exp_id)
    if e is None:
        raise HTTPException(404, "Experience not found")
    await db.delete(e)
    await db.commit()
    return Response(status_code=204)
