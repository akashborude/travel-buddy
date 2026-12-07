"""v1.2 Pydantic contracts. MERGE NOTE: import from app/schemas/__init__.py or merge in; mirror in frontend/src/lib/types.ts."""

import re
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas import normalize_indian_phone

LeadStatus = Literal["new", "contacted", "converted", "not_interested"]
CODE_RE = re.compile(r"^[A-Z0-9]{3,20}$")


def _clean_code(v: str) -> str:
    v = (v or "").strip().upper()
    if not CODE_RE.match(v):
        raise ValueError("Code must be 3-20 letters or digits")
    return v


# ------------------------------------------------------------------ leads
class LeadIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str
    source: str = Field(default="welcome_popup", max_length=40)
    landing_path: str = Field(default="", max_length=300)
    utm_source: str = Field(default="", max_length=120)
    utm_medium: str = Field(default="", max_length=120)
    utm_campaign: str = Field(default="", max_length=120)
    utm_content: str = Field(default="", max_length=120)

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        v = " ".join(v.split())
        if len(v) < 2:
            raise ValueError("Please enter your name")
        return v

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        return normalize_indian_phone(v)


class LeadCreated(BaseModel):
    id: int
    name: str


class LeadAdmin(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    phone: str
    source: str
    landing_path: str
    utm_source: str
    utm_medium: str
    utm_campaign: str
    utm_content: str
    visits: int
    status: LeadStatus
    admin_note: str
    created_at: datetime
    last_seen_at: datetime
    whatsapp_url: str = ""


class LeadPage(BaseModel):
    items: list[LeadAdmin]
    total: int
    page: int
    page_size: int


class LeadUpdate(BaseModel):
    status: LeadStatus | None = None
    admin_note: str | None = Field(default=None, max_length=2000)


# ------------------------------------------------------------------ coupons
class CouponBase(BaseModel):
    code: str
    description: str = Field(default="", max_length=255)
    discount_value: int = Field(ge=1, le=90)
    min_pax: int = Field(default=1, ge=1, le=100)
    max_pax: int | None = Field(default=None, ge=1, le=100)
    trek_id: int | None = None
    valid_from: date | None = None
    valid_until: date | None = None
    is_active: bool = True
    max_uses: int | None = Field(default=None, ge=1)
    max_discount_amount: int | None = Field(default=None, ge=1)

    @field_validator("code")
    @classmethod
    def _code(cls, v: str) -> str:
        return _clean_code(v)

    @model_validator(mode="after")
    def _ranges(self) -> "CouponBase":
        if self.max_pax is not None and self.max_pax < self.min_pax:
            raise ValueError("Max people cannot be less than min people")
        if self.valid_from and self.valid_until and self.valid_until < self.valid_from:
            raise ValueError("Valid until cannot be before valid from")
        return self


class CouponCreate(CouponBase):
    pass


class CouponUpdate(BaseModel):
    description: str | None = Field(default=None, max_length=255)
    discount_value: int | None = Field(default=None, ge=1, le=90)
    min_pax: int | None = Field(default=None, ge=1, le=100)
    max_pax: int | None = Field(default=None, ge=1, le=100)
    valid_from: date | None = None
    valid_until: date | None = None
    is_active: bool | None = None
    max_uses: int | None = Field(default=None, ge=1)
    max_discount_amount: int | None = Field(default=None, ge=1)


class CouponAdmin(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    description: str
    discount_type: str
    discount_value: int
    min_pax: int
    max_pax: int | None
    trek_id: int | None
    trek_title: str = ""
    valid_from: date | None
    valid_until: date | None
    is_active: bool
    max_uses: int | None
    max_discount_amount: int | None
    uses: int = 0


class GroupOffer(BaseModel):
    code: str
    min_pax: int
    max_pax: int | None
    percent: int
    description: str = ""


class QuoteItemIn(BaseModel):
    batch_id: int
    pax: int = Field(ge=1, le=50)


class QuoteIn(BaseModel):
    items: list[QuoteItemIn] = Field(min_length=1, max_length=10)
    code: str = Field(min_length=1, max_length=30)


class QuoteItemOut(BaseModel):
    batch_id: int
    trek_title: str
    pax: int
    unit_price: int
    subtotal: int
    discount: int
    applied_code: str | None = None


class QuoteOut(BaseModel):
    code: str
    valid: bool
    message: str
    items: list[QuoteItemOut]
    subtotal: int
    discount_amount: int
    total: int


# ------------------------------------------------------------------ payments
PaymentProviderName = Literal["manual", "youpi"]


class GatewayStatus(BaseModel):
    provider: PaymentProviderName
    configured: bool
    last_webhook_at: datetime | None = None
    warning: str = ""


class CheckoutInfo(BaseModel):
    """What the booking page needs to show the gateway checkout (shape depends on provider)."""

    provider: PaymentProviderName
    provider_ref: str = ""
    checkout_url: str = ""
    qr_payload: str = ""
    expires_at: datetime | None = None
