"""Payment providers. YouPI is always mocked (httpx.MockTransport) - tests never hit the network.

Fixtures follow the pinned upstream payment routes and webhook engine.
"""

import json
import time

import httpx
import pytest

from app.core.growth_settings import growth_settings
from app.services import email as mail
from app.services.payments.registry import active_provider_name, set_youpi_for_tests
from app.services.payments.youpi import YoupiProvider, sign_for_tests
from tests.growth_helpers import make_trek, payload

SECRET = "whsec_test_123"


@pytest.fixture
def sent(monkeypatch):
    out: list[tuple[str, str]] = []

    async def fake_send(to_email, to_name, subject, html_body):
        out.append((to_email, subject))
        return True

    monkeypatch.setattr(mail, "send_email", fake_send)
    return out


@pytest.fixture
def youpi(monkeypatch):
    """Enable YouPI with a mock gateway. Returns a dict to tweak gateway behaviour."""
    state = {"down": False, "status": "pending", "amount": None, "created": []}
    monkeypatch.setattr(growth_settings, "PAYMENT_PROVIDER", "youpi")
    monkeypatch.setattr(growth_settings, "YOUPI_BASE_URL", "https://youpi.test")
    monkeypatch.setattr(growth_settings, "YOUPI_API_KEY", "key_test")
    monkeypatch.setattr(growth_settings, "YOUPI_MERCHANT_ID", "merchant_test")
    monkeypatch.setattr(growth_settings, "YOUPI_WEBHOOK_SECRET", SECRET)
    monkeypatch.setattr(growth_settings, "YOUPI_RECONCILE_INTERVAL_SECONDS", 0)

    def handler(request: httpx.Request) -> httpx.Response:
        if state["down"]:
            raise httpx.ConnectError("down")
        assert request.headers["X-Merchant-Key"] == "key_test"
        if request.method == "POST":
            body = json.loads(request.content)
            state["created"].append(body)
            return httpx.Response(201, json={"paymentId": f"pay_{len(state['created'])}", "status": "INITIATED",
                                            "orderId": body["orderId"], "amount": body["amount"], "currency": "INR",
                                            "checkoutUrl": "https://youpi.test/pay/1"})
        ref = request.url.path.rsplit("/", 1)[-1]
        created = state["created"][-1]
        return httpx.Response(200, json={"paymentId": ref, "status": state["status"].upper(), "orderId": created["orderId"],
                                        "currency": "INR", "amount": state["amount"] if state["amount"] is not None else created["amount"]})


    set_youpi_for_tests(YoupiProvider(cfg=growth_settings, transport=httpx.MockTransport(handler)))
    yield state
    set_youpi_for_tests(None)


def webhook(ref: str, reference: str, amount: int, status: str = "success", event_id: str = "evt_1", ts: bool = True):
    stamp = str(int(time.time() * 1000)) if ts else ""
    body = json.dumps({"deliveryId": event_id, "timestamp": int(stamp or 0), "event": f"PAYMENT.{status.upper()}",
                       "paymentId": ref, "orderId": reference, "amount": f"{amount}.00", "amountPaise": amount * 100,
                       "currency": "INR", "method": "UPI"}).encode()
    headers = {"content-type": "application/json", "X-Gateway-Timestamp": stamp,
               "X-Gateway-Signature-V2": sign_for_tests(SECRET, body, stamp)}
    return body, headers


async def book(client, admin_client, pax=2):
    _, batch = await make_trek(admin_client, "kalsubai-peak-trek", price=1000)
    r = await client.post("/api/orders", json=payload(batch["id"], pax))
    assert r.status_code == 201, r.text
    return r.json()


def test_default_provider_is_manual():
    assert growth_settings.PAYMENT_PROVIDER == "manual"
    assert active_provider_name() == "manual"


def test_misconfigured_youpi_falls_back(monkeypatch):
    monkeypatch.setattr(growth_settings, "PAYMENT_PROVIDER", "youpi")
    monkeypatch.setattr(growth_settings, "YOUPI_BASE_URL", "")
    assert active_provider_name() == "manual"


async def test_manual_flow_unchanged(client, admin_client):
    b = await book(client, admin_client)
    assert b["payment_provider"] == "manual" and b["checkout"] is None and b["upi_uri"].startswith("upi://pay")


async def test_youpi_create_uses_server_amount(client, admin_client, youpi):
    b = await book(client, admin_client, pax=2)
    assert b["payment_provider"] == "youpi"
    assert b["checkout"]["provider_ref"] == "pay_1" and b["checkout"]["checkout_url"] == "https://youpi.test/pay/1"
    assert youpi["created"][0]["amount"] == "2000.00" and youpi["created"][0]["orderId"] == b["code"]


async def test_webhook_confirms_and_emails(client, admin_client, youpi, sent):
    b = await book(client, admin_client)
    body, headers = webhook("pay_1", b["code"], 2000)
    r = await client.post("/api/webhooks/youpi", content=body, headers=headers)
    assert r.json()["result"] == "confirmed"
    assert (await client.get(f"/api/orders/{b['public_token']}")).json()["status"] == "CONFIRMED"
    assert any("confirmed" in s.lower() for _, s in sent)


async def test_invalid_signature_401(client, admin_client, youpi):
    b = await book(client, admin_client)
    body, headers = webhook("pay_1", b["code"], 2000)
    headers["X-Gateway-Signature-V2"] = "0" * 64
    assert (await client.post("/api/webhooks/youpi", content=body, headers=headers)).status_code == 401
    headers.pop("X-Gateway-Signature-V2")
    assert (await client.post("/api/webhooks/youpi", content=body, headers=headers)).status_code == 401
    assert (await client.get(f"/api/orders/{b['public_token']}")).json()["status"] == "PENDING_PAYMENT"


async def test_stale_timestamp_rejected(client, admin_client, youpi):
    b = await book(client, admin_client)
    body = json.dumps({"event_id": "e", "data": {"payment_id": "pay_1", "status": "success", "reference": b["code"], "amount": 2000}}).encode()
    old = str(int((time.time() - 3600) * 1000))
    headers = {"X-Gateway-Signature-V2": sign_for_tests(SECRET, body, old), "X-Gateway-Timestamp": old}
    assert (await client.post("/api/webhooks/youpi", content=body, headers=headers)).status_code == 401


async def test_duplicate_event_noop(client, admin_client, youpi, sent):
    b = await book(client, admin_client)
    body, headers = webhook("pay_1", b["code"], 2000)
    assert (await client.post("/api/webhooks/youpi", content=body, headers=headers)).json()["result"] == "confirmed"
    assert (await client.post("/api/webhooks/youpi", content=body, headers=headers)).json()["result"] == "duplicate"
    assert len([s for _, s in sent if "confirmed" in s.lower()]) == 1


async def test_amount_or_reference_mismatch_not_confirmed(client, admin_client, youpi):
    b = await book(client, admin_client)
    body, headers = webhook("pay_1", b["code"], 1, event_id="e1")
    assert (await client.post("/api/webhooks/youpi", content=body, headers=headers)).json()["result"] == "mismatch"
    body, headers = webhook("pay_1", "TB-000000", 2000, event_id="e2")
    assert (await client.post("/api/webhooks/youpi", content=body, headers=headers)).json()["result"] == "mismatch"
    assert (await client.get(f"/api/orders/{b['public_token']}")).json()["status"] == "PENDING_PAYMENT"


async def test_failure_event_keeps_order_recoverable(client, admin_client, youpi):
    b = await book(client, admin_client)
    body, headers = webhook("pay_1", b["code"], 2000, status="failed", event_id="ef")
    assert (await client.post("/api/webhooks/youpi", content=body, headers=headers)).json()["result"] == "failed"
    assert (await client.get(f"/api/orders/{b['public_token']}")).json()["status"] == "PENDING_PAYMENT"


async def test_youpi_down_falls_back_to_manual(client, admin_client, youpi):
    youpi["down"] = True
    b = await book(client, admin_client)
    assert b["checkout"] is None and b["payment_provider"] == "manual" and b["upi_uri"].startswith("upi://pay")


async def test_reconcile_poll_confirms_missed_webhook(client, admin_client, youpi, sent):
    b = await book(client, admin_client)
    r = (await client.get(f"/api/orders/{b['public_token']}/payment-status")).json()
    assert r["status"] == "PENDING_PAYMENT"
    youpi["status"] = "success"
    r = (await client.get(f"/api/orders/{b['public_token']}/payment-status")).json()
    assert r["status"] == "CONFIRMED"
    assert any("confirmed" in s.lower() for _, s in sent)


async def test_reconcile_amount_mismatch_not_confirmed(client, admin_client, youpi):
    b = await book(client, admin_client)
    youpi["status"], youpi["amount"] = "success", 5
    r = (await client.get(f"/api/orders/{b['public_token']}/payment-status")).json()
    assert r["status"] == "PENDING_PAYMENT"


async def test_gateway_status_admin(client, admin_client, youpi):
    assert (await client.get("/api/admin/payments/gateway")).status_code == 401
    g = (await admin_client.get("/api/admin/payments/gateway")).json()
    assert g["provider"] == "youpi" and g["configured"] is True and "experimental" in g["warning"]


async def test_timestamp_required_and_fractional_amount_never_rounds_up(client, admin_client, youpi):
    from app.services.payments.youpi import parse_event
    b = await book(client, admin_client)
    body, headers = webhook("pay_1", b["code"], 2000, ts=False)
    assert (await client.post("/api/webhooks/youpi", content=body, headers=headers)).status_code == 401
    assert parse_event({"paymentId": "pay_1", "orderId": b["code"], "currency": "INR",
                        "amount": "1999.99", "amountPaise": 199999, "status": "SUCCESS"}).amount is None


async def test_checkout_survives_pending_webhook(client, admin_client, youpi):
    b = await book(client, admin_client)
    body, headers = webhook("pay_1", b["code"], 2000, status="pending")
    assert (await client.post("/api/webhooks/youpi", content=body, headers=headers)).json()["result"] == "pending"
    updated = (await client.get(f"/api/orders/{b['public_token']}")).json()
    assert updated["checkout"]["checkout_url"] == b["checkout"]["checkout_url"]
