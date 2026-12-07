"""Database models.

Trek  = a permanent product (e.g. "Aadrai Jungle Trek").
Batch = one dated run of a trek (e.g. 15-16 Aug, Rs 1299, 40 seats).
Customers never log in: an Order is created at checkout with their contact details.
"""

from datetime import date, datetime
from typing import Any

from sqlalchemy import JSON, Boolean, Date, DateTime, Float, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )


class Admin(TimestampMixin, Base):
    __tablename__ = "admins"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))


class Trek(TimestampMixin, Base):
    __tablename__ = "treks"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(160))
    tagline: Mapped[str] = mapped_column(String(255), default="")
    category: Mapped[str] = mapped_column(String(20), default="hill", index=True)
    difficulty: Mapped[str] = mapped_column(String(20), default="moderate")
    duration_label: Mapped[str] = mapped_column(String(40), default="1 Day")
    region: Mapped[str] = mapped_column(String(120), default="Pune")
    start_point: Mapped[str] = mapped_column(String(160), default="Pune")
    base_price: Mapped[int] = mapped_column(Integer, default=0)
    max_altitude_m: Mapped[int | None] = mapped_column(Integer, nullable=True)
    description: Mapped[str] = mapped_column(Text, default="")
    highlights: Mapped[list[str]] = mapped_column(JSON, default=list)
    inclusions: Mapped[list[str]] = mapped_column(JSON, default=list)
    exclusions: Mapped[list[str]] = mapped_column(JSON, default=list)
    things_to_carry: Mapped[list[str]] = mapped_column(JSON, default=list)
    itinerary: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    cover_url: Mapped[str] = mapped_column(String(500), default="")
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False)
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False, index=True)

    batches: Mapped[list["Batch"]] = relationship(back_populates="trek", cascade="all, delete-orphan")


class Batch(TimestampMixin, Base):
    __tablename__ = "batches"

    id: Mapped[int] = mapped_column(primary_key=True)
    trek_id: Mapped[int] = mapped_column(ForeignKey("treks.id", ondelete="CASCADE"), index=True)
    start_date: Mapped[date] = mapped_column(Date, index=True)
    end_date: Mapped[date] = mapped_column(Date, index=True)
    price: Mapped[int] = mapped_column(Integer)
    total_seats: Mapped[int] = mapped_column(Integer, default=40)
    pickup_points: Mapped[list[str]] = mapped_column(JSON, default=list)
    notes: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(20), default="open")  # open | closed | cancelled

    trek: Mapped[Trek] = relationship(back_populates="batches")
    media: Mapped[list["Media"]] = relationship(back_populates="batch", cascade="all, delete-orphan")


class Media(TimestampMixin, Base):
    __tablename__ = "media"

    id: Mapped[int] = mapped_column(primary_key=True)
    batch_id: Mapped[int | None] = mapped_column(ForeignKey("batches.id", ondelete="CASCADE"), index=True, nullable=True)
    trek_id: Mapped[int | None] = mapped_column(ForeignKey("treks.id", ondelete="CASCADE"), index=True, nullable=True)
    url: Mapped[str] = mapped_column(String(500))
    public_id: Mapped[str] = mapped_column(String(255), default="")
    kind: Mapped[str] = mapped_column(String(10), default="image")  # image | video
    caption: Mapped[str] = mapped_column(String(255), default="")
    width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height: Mapped[int | None] = mapped_column(Integer, nullable=True)

    batch: Mapped[Batch | None] = relationship(back_populates="media")
    trek: Mapped[Trek | None] = relationship()


class Experience(TimestampMixin, Base):
    __tablename__ = "experiences"

    id: Mapped[int] = mapped_column(primary_key=True)
    trek_id: Mapped[int] = mapped_column(ForeignKey("treks.id", ondelete="CASCADE"), index=True)
    batch_id: Mapped[int | None] = mapped_column(ForeignKey("batches.id", ondelete="SET NULL"), nullable=True)
    name: Mapped[str] = mapped_column(String(120))
    rating: Mapped[int] = mapped_column(Integer, default=5)
    body: Mapped[str] = mapped_column(Text)
    approved: Mapped[bool] = mapped_column(Boolean, default=False, index=True)

    trek: Mapped[Trek] = relationship()


class Customer(TimestampMixin, Base):
    __tablename__ = "customers"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(254), index=True)
    phone: Mapped[str] = mapped_column(String(15), unique=True, index=True)  # 10-digit Indian mobile


class Order(TimestampMixin, Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    public_token: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"), index=True)
    amount: Mapped[int] = mapped_column(Integer)  # rupees
    status: Mapped[str] = mapped_column(String(24), default="PENDING_PAYMENT", index=True)
    hold_expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    emergency_contact_name: Mapped[str] = mapped_column(String(120), default="")
    emergency_contact_phone: Mapped[str] = mapped_column(String(15), default="")
    notes: Mapped[str] = mapped_column(Text, default="")
    admin_note: Mapped[str] = mapped_column(Text, default="")
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    subtotal: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    discount_amount: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    coupon_code: Mapped[str | None] = mapped_column(String(20), nullable=True)

    customer: Mapped[Customer] = relationship()
    items: Mapped[list["OrderItem"]] = relationship(back_populates="order", cascade="all, delete-orphan")
    payments: Mapped[list["Payment"]] = relationship(back_populates="order", cascade="all, delete-orphan")


class OrderItem(Base):
    __tablename__ = "order_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    batch_id: Mapped[int] = mapped_column(ForeignKey("batches.id"), index=True)
    pax: Mapped[int] = mapped_column(Integer)
    unit_price: Mapped[int] = mapped_column(Integer)
    pickup_point: Mapped[str] = mapped_column(String(160), default="")

    discount_amount: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    coupon_id: Mapped[int | None] = mapped_column(ForeignKey("coupons.id", ondelete="SET NULL"), index=True, nullable=True)

    order: Mapped[Order] = relationship(back_populates="items")
    batch: Mapped[Batch] = relationship()
    participants: Mapped[list["Participant"]] = relationship(back_populates="item", cascade="all, delete-orphan")


class Participant(Base):
    __tablename__ = "participants"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_item_id: Mapped[int] = mapped_column(ForeignKey("order_items.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    age: Mapped[int] = mapped_column(Integer)
    gender: Mapped[str] = mapped_column(String(20), default="")

    item: Mapped[OrderItem] = relationship(back_populates="participants")


class Payment(TimestampMixin, Base):
    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    method: Mapped[str] = mapped_column(String(20), default="UPI_MANUAL")  # UPI_MANUAL | RAZORPAY
    utr: Mapped[str] = mapped_column(String(40), default="", index=True)
    proof_url: Mapped[str] = mapped_column(String(500), default="")
    amount: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(20), default="SUBMITTED")  # SUBMITTED | VERIFIED | REJECTED
    razorpay_order_id: Mapped[str] = mapped_column(String(64), default="")
    razorpay_payment_id: Mapped[str] = mapped_column(String(64), default="")

    provider_ref: Mapped[str] = mapped_column(String(120), default="", server_default="", index=True)
    provider_status: Mapped[str] = mapped_column(String(30), default="", server_default="")
    provider_payload: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)

    order: Mapped[Order] = relationship(back_populates="payments")


from app.models.growth import Coupon, Lead, WebhookEvent  # noqa: E402

__all__ = [
    "Coupon", "Lead", "WebhookEvent",
    "Admin", "Trek", "Batch", "Media", "Experience", "Customer", "Order", "OrderItem", "Participant", "Payment",
]
