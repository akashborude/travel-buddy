"""v1.2 growth models: visitor leads, group coupons, payment-provider webhook log.

MERGE NOTE (Codex): keep this module and import its classes from app/models/__init__.py
(`from app.models.growth import Coupon, Lead, WebhookEvent`) and add them to __all__,
OR move the classes into app/models/__init__.py. Both keep Base.metadata complete for Alembic.
The snapshot columns on existing tables (orders, order_items, payments) are added by
PATCHES.md §B1, not here.
"""

from datetime import date, datetime
from typing import Any

from sqlalchemy import JSON, Boolean, Date, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint, func, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base

LEAD_STATUSES = ("new", "contacted", "converted", "not_interested")


class Lead(Base):
    __tablename__ = "leads"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(15), unique=True, index=True)
    source: Mapped[str] = mapped_column(String(40), default="welcome_popup")
    landing_path: Mapped[str] = mapped_column(String(300), default="")
    utm_source: Mapped[str] = mapped_column(String(120), default="")
    utm_medium: Mapped[str] = mapped_column(String(120), default="")
    utm_campaign: Mapped[str] = mapped_column(String(120), default="")
    utm_content: Mapped[str] = mapped_column(String(120), default="")
    visits: Mapped[int] = mapped_column(Integer, default=1)
    status: Mapped[str] = mapped_column(String(20), default="new", index=True)
    admin_note: Mapped[str] = mapped_column(Text, default="")
    consent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Coupon(Base):
    """A group discount code. trek_id NULL = applies to every trek.

    The same code may exist once globally and once per trek; the trek-specific row wins for that trek.
    """

    __tablename__ = "coupons"
    __table_args__ = (
        UniqueConstraint("code", "trek_id", name="uq_coupons_code_trek"),
        Index("ix_coupons_code_active", "code", "is_active"),
        Index("uq_coupons_global_code", "code", unique=True,
              sqlite_where=text("trek_id IS NULL"), postgresql_where=text("trek_id IS NULL")),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(20), index=True)
    description: Mapped[str] = mapped_column(String(255), default="")
    discount_type: Mapped[str] = mapped_column(String(10), default="percent")  # percent (flat reserved)
    discount_value: Mapped[int] = mapped_column(Integer)
    min_pax: Mapped[int] = mapped_column(Integer, default=1)
    max_pax: Mapped[int | None] = mapped_column(Integer, nullable=True)
    trek_id: Mapped[int | None] = mapped_column(ForeignKey("treks.id", ondelete="CASCADE"), index=True, nullable=True)
    valid_from: Mapped[date | None] = mapped_column(Date, nullable=True)
    valid_until: Mapped[date | None] = mapped_column(Date, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    max_uses: Mapped[int | None] = mapped_column(Integer, nullable=True)
    max_discount_amount: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    trek = relationship("Trek")


class WebhookEvent(Base):
    """Idempotency log for payment-provider webhooks."""

    __tablename__ = "webhook_events"
    __table_args__ = (UniqueConstraint("provider", "event_id", name="uq_webhook_events_provider_event"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    provider: Mapped[str] = mapped_column(String(20))
    event_id: Mapped[str] = mapped_column(String(120))
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    processed: Mapped[bool] = mapped_column(Boolean, default=False)
    result: Mapped[str] = mapped_column(String(60), default="")
    payload: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)
