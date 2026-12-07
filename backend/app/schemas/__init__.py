"""Pydantic request/response schemas (the API contract used by the React app)."""

import re
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

Category = Literal["waterfall", "fort", "hill", "forest", "camping", "beach"]
Difficulty = Literal["easy", "moderate", "difficult"]
BatchStatus = Literal["open", "closed", "cancelled"]
OrderStatus = Literal["PENDING_PAYMENT", "PAYMENT_SUBMITTED", "CONFIRMED", "EXPIRED", "REJECTED", "CANCELLED"]

SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def normalize_indian_phone(value: str) -> str:
    digits = re.sub(r"\D", "", value or "")
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if not re.fullmatch(r"[6-9]\d{9}", digits):
        raise ValueError("Enter a valid 10-digit Indian mobile number")
    return digits


def _clean_slug(v: str) -> str:
    v = v.strip().lower()
    if not SLUG_RE.match(v):
        raise ValueError("Slug may contain lowercase letters, numbers and single hyphens only")
    return v


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------------- Treks
class ItineraryStop(BaseModel):
    label: str = Field(min_length=1, max_length=120)
    time: str = Field(default="", max_length=40)
    altitude_m: int = Field(default=0, ge=0, le=9000)
    note: str = Field(default="", max_length=500)


class TrekBase(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    slug: str = Field(min_length=2, max_length=120)
    tagline: str = Field(default="", max_length=255)
    category: Category = "hill"
    difficulty: Difficulty = "moderate"
    duration_label: str = Field(default="1 Day", max_length=40)
    region: str = Field(default="Pune", max_length=120)
    start_point: str = Field(default="Pune", max_length=160)
    base_price: int = Field(default=0, ge=0, le=500000)
    max_altitude_m: int | None = Field(default=None, ge=0, le=9000)
    description: str = Field(default="", max_length=20000)
    highlights: list[str] = Field(default_factory=list)
    inclusions: list[str] = Field(default_factory=list)
    exclusions: list[str] = Field(default_factory=list)
    things_to_carry: list[str] = Field(default_factory=list)
    itinerary: list[ItineraryStop] = Field(default_factory=list)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    cover_url: str = Field(default="", max_length=500)
    is_featured: bool = False

    @field_validator("slug")
    @classmethod
    def _slug(cls, v: str) -> str:
        return _clean_slug(v)


class TrekCreate(TrekBase):
    pass


class TrekUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=160)
    slug: str | None = Field(default=None, min_length=2, max_length=120)
    tagline: str | None = Field(default=None, max_length=255)
    category: Category | None = None
    difficulty: Difficulty | None = None
    duration_label: str | None = Field(default=None, max_length=40)
    region: str | None = Field(default=None, max_length=120)
    start_point: str | None = Field(default=None, max_length=160)
    base_price: int | None = Field(default=None, ge=0, le=500000)
    max_altitude_m: int | None = Field(default=None, ge=0, le=9000)
    description: str | None = Field(default=None, max_length=20000)
    highlights: list[str] | None = None
    inclusions: list[str] | None = None
    exclusions: list[str] | None = None
    things_to_carry: list[str] | None = None
    itinerary: list[ItineraryStop] | None = None
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    cover_url: str | None = Field(default=None, max_length=500)
    is_featured: bool | None = None

    @field_validator("slug")
    @classmethod
    def _slug(cls, v: str | None) -> str | None:
        return None if v is None else _clean_slug(v)


class NextBatch(BaseModel):
    is_this_weekend: bool = False
    id: int
    start_date: date
    end_date: date
    price: int
    seats_left: int


class TrekSummary(ORM):
    id: int
    slug: str
    title: str
    tagline: str
    category: str
    difficulty: str
    duration_label: str
    region: str
    base_price: int
    max_altitude_m: int | None
    lat: float | None
    lng: float | None
    cover_url: str
    is_featured: bool
    is_archived: bool = False
    next_batch: NextBatch | None = None
    upcoming_batches: int = 0


class BatchPublic(BaseModel):
    is_this_weekend: bool = False
    id: int
    trek_id: int
    start_date: date
    end_date: date
    price: int
    total_seats: int
    seats_left: int
    pickup_points: list[str]
    notes: str
    status: str
    is_past: bool
    photo_count: int = 0
    cover_url: str = ""


# ---------------------------------------------------------------- Media
class MediaOut(ORM):
    id: int
    batch_id: int | None
    trek_id: int | None
    url: str
    public_id: str
    kind: str
    caption: str
    width: int | None
    height: int | None
    created_at: datetime | None = None
    # Enriched for the admin Photo Library (not stored in the table):
    trek_title: str = ""
    trek_slug: str = ""
    batch_label: str = ""
    is_cover: bool = False


class MediaPage(BaseModel):
    items: list[MediaOut]
    total: int
    page: int
    page_size: int
    storage_mode: Literal["cloudinary", "local"]
    storage_warning: str = ""


class MediaCreate(BaseModel):
    batch_id: int | None = None
    trek_id: int | None = None
    url: str = Field(min_length=4, max_length=500)
    public_id: str = Field(default="", max_length=255)
    kind: Literal["image", "video"] = "image"
    caption: str = Field(default="", max_length=255)
    width: int | None = None
    height: int | None = None

    @model_validator(mode="after")
    def _owner(self) -> "MediaCreate":
        if not self.url.startswith(("https://", "/")):
            raise ValueError("url must start with https:// or /")
        return self


class MediaUpdate(BaseModel):
    caption: str | None = Field(default=None, max_length=255)
    batch_id: int | None = None
    trek_id: int | None = None


class SetCoverIn(BaseModel):
    trek_id: int | None = None


class StorageInfo(BaseModel):
    mode: Literal["cloudinary", "local"]
    warning: str = ""
    max_upload_mb: int


class ExperienceOut(ORM):
    id: int
    trek_id: int
    batch_id: int | None
    name: str
    rating: int
    body: str
    approved: bool
    created_at: datetime


class TrekDetail(TrekSummary):
    start_point: str
    description: str
    highlights: list[str]
    inclusions: list[str]
    exclusions: list[str]
    things_to_carry: list[str]
    itinerary: list[ItineraryStop]
    upcoming: list[BatchPublic] = Field(default_factory=list)
    past: list[BatchPublic] = Field(default_factory=list)
    experiences: list[ExperienceOut] = Field(default_factory=list)
    gallery: list[MediaOut] = Field(default_factory=list)
    rating_avg: float | None = None
    rating_count: int = 0


class TrekMini(BaseModel):
    id: int
    slug: str
    title: str
    category: str
    difficulty: str
    duration_label: str
    cover_url: str


class BatchWithTrek(BatchPublic):
    trek: TrekMini


class BatchDetail(BatchWithTrek):
    media: list[MediaOut] = Field(default_factory=list)
    experiences: list[ExperienceOut] = Field(default_factory=list)


# ---------------------------------------------------------------- Batches (admin)
class BatchCreate(BaseModel):
    trek_id: int
    start_date: date
    end_date: date
    price: int = Field(ge=0, le=500000)
    total_seats: int = Field(default=40, ge=1, le=1000)
    pickup_points: list[str] = Field(default_factory=list)
    notes: str = Field(default="", max_length=5000)
    status: BatchStatus = "open"

    @model_validator(mode="after")
    def _dates(self) -> "BatchCreate":
        if self.end_date < self.start_date:
            raise ValueError("end_date cannot be before start_date")
        return self


class BatchUpdate(BaseModel):
    start_date: date | None = None
    end_date: date | None = None
    price: int | None = Field(default=None, ge=0, le=500000)
    total_seats: int | None = Field(default=None, ge=1, le=1000)
    pickup_points: list[str] | None = None
    notes: str | None = Field(default=None, max_length=5000)
    status: BatchStatus | None = None


class BatchAdmin(BatchWithTrek):
    confirmed_pax: int = 0
    pending_pax: int = 0


# ---------------------------------------------------------------- Experiences
class ExperienceCreate(BaseModel):
    trek_id: int
    batch_id: int | None = None
    name: str = Field(min_length=2, max_length=120)
    rating: int = Field(ge=1, le=5)
    body: str = Field(min_length=10, max_length=2000)


class ExperienceAdminUpdate(BaseModel):
    approved: bool


# ---------------------------------------------------------------- Orders
class CustomerIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: str

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        return " ".join(v.split())

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        return normalize_indian_phone(v)


class ParticipantIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    age: int = Field(ge=5, le=90)
    gender: Literal["", "male", "female", "other"] = ""


class OrderItemIn(BaseModel):
    batch_id: int
    pax: int = Field(ge=1, le=50)
    pickup_point: str = Field(default="", max_length=160)
    participants: list[ParticipantIn]

    @model_validator(mode="after")
    def _match(self) -> "OrderItemIn":
        if len(self.participants) != self.pax:
            raise ValueError("Please add details for every person")
        return self


class OrderCreate(BaseModel):
    coupon_code: str | None = Field(default=None, max_length=30)
    customer: CustomerIn
    items: list[OrderItemIn] = Field(min_length=1, max_length=10)
    emergency_contact_name: str = Field(min_length=2, max_length=120)
    emergency_contact_phone: str
    notes: str = Field(default="", max_length=1000)
    accept_terms: bool
    turnstile_token: str = ""

    @field_validator("emergency_contact_phone")
    @classmethod
    def _ephone(cls, v: str) -> str:
        return normalize_indian_phone(v)

    @field_validator("accept_terms")
    @classmethod
    def _terms(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Please accept the terms to continue")
        return v

    @model_validator(mode="after")
    def _unique_batches(self) -> "OrderCreate":
        ids = [i.batch_id for i in self.items]
        if len(ids) != len(set(ids)):
            raise ValueError("Each batch can appear only once in the backpack")
        return self


class ParticipantOut(ORM):
    name: str
    age: int
    gender: str


class OrderItemOut(BaseModel):
    discount_amount: int = 0
    batch_id: int
    trek_title: str
    trek_slug: str
    start_date: date
    end_date: date
    pax: int
    unit_price: int
    subtotal: int
    pickup_point: str
    participants: list[ParticipantOut]


class PaymentOut(ORM):
    id: int
    method: str
    utr: str
    proof_url: str
    amount: int
    status: str
    created_at: datetime


class BookingOut(BaseModel):
    payment_provider: str = "manual"
    checkout: dict | None = None
    subtotal: int = 0
    discount_amount: int = 0
    coupon_code: str | None = None
    code: str
    public_token: str
    status: OrderStatus
    amount: int
    hold_expires_at: datetime
    created_at: datetime
    confirmed_at: datetime | None
    customer_name: str
    customer_email: str
    customer_phone_masked: str
    items: list[OrderItemOut]
    upi_uri: str
    upi_id: str
    payee_name: str
    utr: str = ""


class BookingLookup(BaseModel):
    code: str = Field(default="", max_length=20)
    name: str = Field(default="", max_length=120)
    phone: str

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        return normalize_indian_phone(v)


class BookingLookupMatch(BaseModel):
    code_hint: str
    created_at: datetime


class BookingLookupOut(BaseModel):
    public_token: str | None = None
    matches: list[BookingLookupMatch] = Field(default_factory=list)
    has_more: bool = False


class OrderAdmin(BaseModel):
    subtotal: int = 0
    discount_amount: int = 0
    coupon_code: str | None = None
    id: int
    code: str
    status: OrderStatus
    amount: int
    created_at: datetime
    hold_expires_at: datetime
    confirmed_at: datetime | None
    customer_name: str
    customer_email: str
    customer_phone: str
    emergency_contact_name: str
    emergency_contact_phone: str
    notes: str
    admin_note: str
    items: list[OrderItemOut]
    payments: list[PaymentOut]
    whatsapp_url: str
    public_url: str


class OrderPage(BaseModel):
    items: list[OrderAdmin]
    total: int
    page: int
    page_size: int


class RejectIn(BaseModel):
    reason: str = Field(default="", max_length=500)


# ---------------------------------------------------------------- Auth / misc
class LoginIn(BaseModel):
    username: str = Field(min_length=3, max_length=64)
    password: str = Field(min_length=8, max_length=128)


class AdminOut(ORM):
    id: int
    username: str


class PublicConfig(BaseModel):
    business_name: str
    business_phone: str
    business_email: str
    upi_id: str
    upi_payee_name: str
    seat_hold_minutes: int
    max_pax_per_booking: int
    google_rating: float
    google_reviews: int
    payments_mode: Literal["manual_upi", "razorpay"] = "manual_upi"


class PublicStats(BaseModel):
    happy_travellers: int
    treks: int
    batches_completed: int
    google_rating: float
    google_reviews: int
    photos: int = 0


class DashboardOut(BaseModel):
    leads_new: int = 0
    pending_verification: int
    pending_payment: int
    upcoming_batches: int
    confirmed_this_month: int
    revenue_this_month: int
    travellers_this_month: int
    treks: int
    experiences_pending: int
    photos: int = 0
