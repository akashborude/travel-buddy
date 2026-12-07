from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Protocol


class ProviderError(Exception):
    """Gateway unreachable or returned an unexpected response."""


class SignatureError(Exception):
    """Webhook signature missing, invalid or outside the replay window."""


@dataclass
class CreatedPayment:
    provider_ref: str
    checkout_url: str = ""
    qr_payload: str = ""
    expires_at: datetime | None = None
    raw: dict[str, Any] = field(default_factory=dict)


@dataclass
class ProviderEvent:
    """Provider-neutral view of a webhook / status response."""

    event_id: str
    provider_ref: str
    reference: str  # our order.code
    status: str  # success | failed | expired | pending
    amount: int | None  # rupees
    raw: dict[str, Any] = field(default_factory=dict)


class PaymentProvider(Protocol):
    name: str

    async def create_payment(self, *, amount: int, reference: str, customer_name: str, customer_phone: str) -> CreatedPayment: ...

    async def fetch_status(self, provider_ref: str) -> ProviderEvent: ...

    def verify_webhook(self, raw_body: bytes, headers: dict[str, str]) -> ProviderEvent: ...
