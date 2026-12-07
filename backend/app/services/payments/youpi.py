"""Hosted checkout adapter. Contract pinned in docs/YOUPI_INTEGRATION.md."""

import hashlib
import hmac
import json
import time
from decimal import Decimal, InvalidOperation
from urllib.parse import quote, urlparse

import httpx

from app.core.growth_settings import GrowthSettings, growth_settings
from app.services.payments.base import CreatedPayment, ProviderError, ProviderEvent, SignatureError


def normalize_status(value) -> str:
    value = str(value or "").upper().removeprefix("PAYMENT.")
    if value in {"SUCCESS", "RECONCILED"}:
        return "success"
    if value in {"FAILED", "CANCELLED"}:
        return "failed"
    if value == "EXPIRED":
        return "expired"
    return "pending"


def parse_event(payload: dict) -> ProviderEvent:
    amount = None
    try:
        rupees = Decimal(str(payload.get("amount")))
        paise = Decimal(str(payload.get("amountPaise", rupees * 100)))
        if payload.get("currency") == "INR" and rupees.is_finite() and rupees == rupees.to_integral_value() and paise == rupees * 100:
            amount = int(rupees)
    except (InvalidOperation, ValueError, TypeError):
        pass
    return ProviderEvent(
        event_id=str(payload.get("deliveryId") or ""), provider_ref=str(payload.get("paymentId") or ""),
        reference=str(payload.get("orderId") or ""), status=normalize_status(payload.get("event") or payload.get("status")),
        amount=amount, raw=payload,
    )


class YoupiProvider:
    name = "youpi"

    def __init__(self, cfg: GrowthSettings | None = None, transport: httpx.AsyncBaseTransport | None = None):
        self.cfg = cfg or growth_settings
        self.transport = transport

    async def _request(self, method: str, path: str, **kwargs) -> dict:
        try:
            async with httpx.AsyncClient(
                base_url=self.cfg.YOUPI_BASE_URL.rstrip("/"), timeout=self.cfg.YOUPI_TIMEOUT_SECONDS,
                headers={"X-Merchant-Id": self.cfg.YOUPI_MERCHANT_ID, "X-Merchant-Key": self.cfg.YOUPI_API_KEY,
                         "Accept": "application/json"}, transport=self.transport,
            ) as client:
                response = await client.request(method, path, **kwargs)
                response.raise_for_status()
                data = response.json()
                if not isinstance(data, dict):
                    raise ValueError("Unexpected payload")
                return data
        except (httpx.HTTPError, ValueError) as exc:
            # Never log credentials, customer data, or response bodies.
            raise ProviderError(f"YouPI request failed ({type(exc).__name__})") from exc

    async def create_payment(self, *, amount: int, reference: str, customer_name: str, customer_phone: str) -> CreatedPayment:
        data = await self._request("POST", self.cfg.YOUPI_CREATE_PATH, headers={"Idempotency-Key": reference}, json={
            "orderId": reference, "amount": f"{amount}.00", "currency": "INR",
            "customer": {"name": customer_name, "phoneNumber": customer_phone},
        })
        event = parse_event(data)
        url = str(data.get("checkoutUrl") or "")
        if not event.provider_ref or event.reference != reference or event.amount != amount or urlparse(url).scheme not in {"http", "https"}:
            raise ProviderError("YouPI returned an invalid checkout")
        return CreatedPayment(provider_ref=event.provider_ref, checkout_url=url, raw=data)

    async def fetch_status(self, provider_ref: str) -> ProviderEvent:
        data = await self._request("GET", self.cfg.YOUPI_STATUS_PATH.format(ref=quote(provider_ref, safe="")))
        event = parse_event(data)
        if event.provider_ref != provider_ref:
            raise ProviderError("YouPI status reference mismatch")
        event.event_id = "poll:" + hashlib.sha256(json.dumps(data, sort_keys=True).encode()).hexdigest()
        return event

    def verify_webhook(self, raw_body: bytes, headers: dict[str, str]) -> ProviderEvent:
        headers = {k.lower(): v for k, v in headers.items()}
        signature = headers.get(self.cfg.YOUPI_SIGNATURE_HEADER.lower(), "").removeprefix("sha256=")
        timestamp = headers.get(self.cfg.YOUPI_TIMESTAMP_HEADER.lower(), "")
        if not self.cfg.YOUPI_WEBHOOK_SECRET or not timestamp.isdigit():
            raise SignatureError("Missing secret or timestamp")
        if abs(time.time() - int(timestamp) / 1000) > self.cfg.YOUPI_WEBHOOK_TOLERANCE_SECONDS:
            raise SignatureError("Stale webhook")
        expected = sign_for_tests(self.cfg.YOUPI_WEBHOOK_SECRET, raw_body, timestamp)
        if not hmac.compare_digest(expected, signature):
            raise SignatureError("Invalid signature")
        try:
            data = json.loads(raw_body)
            if not isinstance(data, dict) or str(data.get("timestamp")) != timestamp:
                raise ValueError("Timestamp mismatch")
            event = parse_event(data)
            if not event.event_id or len(event.event_id) > 120 or not event.provider_ref:
                raise ValueError("Missing event identity")
            return event
        except (ValueError, TypeError) as exc:
            raise SignatureError("Invalid webhook payload") from exc


def sign_for_tests(secret: str, raw_body: bytes, ts: str) -> str:
    return hmac.new(secret.encode(), ts.encode() + b"." + raw_body, hashlib.sha256).hexdigest()
