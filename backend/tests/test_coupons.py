from datetime import timedelta

import pytest
from sqlalchemy import select, update

from app.core.db import SessionLocal
from app.core.timeutil import today_ist, utcnow
from app.models import Order
from app.models.growth import Coupon
from app.services.pricing import compute_discount
from tests.growth_helpers import make_trek, payload, seed_default_coupons


def quote(batch_id: int, pax: int, code: str, extra: list | None = None) -> dict:
    items = [{"batch_id": batch_id, "pax": pax}] + [{"batch_id": b, "pax": n} for b, n in (extra or [])]
    return {"items": items, "code": code}


@pytest.fixture
async def setup(admin_client):
    await seed_default_coupons()
    trek, batch = await make_trek(admin_client, "kalsubai-peak-trek", price=1000, seats=40, title="Kalsubai Peak Trek")
    return trek, batch


def test_compute_discount_rounding_and_cap():
    c = Coupon(code="X", discount_type="percent", discount_value=7, min_pax=1)
    assert compute_discount(1299, 3, c) == 272  # 3897 * 7% = 272.79 -> 272
    c.max_discount_amount = 100
    assert compute_discount(1299, 3, c) == 100


@pytest.mark.parametrize(("code", "pax", "discount"), [
    ("DUODUO", 2, 100), ("TRIOTRIO", 3, 210), ("TRIOTRIO", 4, 280), ("BULKBULK", 5, 500), ("BULKBULK", 12, 1200),
])
async def test_default_codes_apply(client, setup, code, pax, discount):
    _, batch = setup
    r = (await client.post("/api/coupons/quote", json=quote(batch["id"], pax, code.lower()))).json()
    assert r["valid"] is True
    assert r["discount_amount"] == discount
    assert r["total"] == 1000 * pax - discount
    assert r["items"][0]["applied_code"] == code


@pytest.mark.parametrize(("code", "pax"), [("DUODUO", 1), ("DUODUO", 3), ("TRIOTRIO", 2), ("TRIOTRIO", 5), ("BULKBULK", 4)])
async def test_wrong_group_size_rejected_with_explanation(client, setup, code, pax):
    _, batch = setup
    r = (await client.post("/api/coupons/quote", json=quote(batch["id"], pax, code))).json()
    assert r["valid"] is False and r["discount_amount"] == 0
    assert "Kalsubai Peak Trek" in r["message"] and f"you have {pax}" in r["message"]


async def test_unknown_code_is_generic(client, setup):
    _, batch = setup
    r = (await client.post("/api/coupons/quote", json=quote(batch["id"], 2, "NOPE123"))).json()
    assert r["valid"] is False and r["message"] == "This coupon code isn't valid."


async def test_inactive_expired_and_future(client, setup):
    _, batch = setup
    async with SessionLocal() as db:
        await db.execute(update(Coupon).where(Coupon.code == "DUODUO").values(is_active=False))
        await db.execute(update(Coupon).where(Coupon.code == "TRIOTRIO").values(valid_until=today_ist() - timedelta(days=1)))
        await db.execute(update(Coupon).where(Coupon.code == "BULKBULK").values(valid_from=today_ist() + timedelta(days=3)))
        await db.commit()
    assert "no longer active" in (await client.post("/api/coupons/quote", json=quote(batch["id"], 2, "DUODUO"))).json()["message"]
    assert "expired" in (await client.post("/api/coupons/quote", json=quote(batch["id"], 3, "TRIOTRIO"))).json()["message"]
    assert "starts on" in (await client.post("/api/coupons/quote", json=quote(batch["id"], 5, "BULKBULK"))).json()["message"]


async def test_order_snapshot_and_qr_amount(client, setup):
    _, batch = setup
    r = await client.post("/api/orders", json=payload(batch["id"], 3, coupon="triotrio"))
    assert r.status_code == 201, r.text
    b = r.json()
    assert (b["subtotal"], b["discount_amount"], b["amount"], b["coupon_code"]) == (3000, 210, 2790, "TRIOTRIO")
    assert "am=2790.00" in b["upi_uri"]
    # editing the coupon later never changes the existing order
    async with SessionLocal() as db:
        await db.execute(update(Coupon).where(Coupon.code == "TRIOTRIO").values(discount_value=50, is_active=False))
        await db.commit()
    again = (await client.get(f"/api/orders/{b['public_token']}")).json()
    assert again["amount"] == 2790 and again["discount_amount"] == 210


async def test_invalid_code_blocks_order(client, setup):
    _, batch = setup
    r = await client.post("/api/orders", json=payload(batch["id"], 1, coupon="DUODUO"))
    assert r.status_code == 422 and "exactly 2 people" in r.json()["detail"]


async def test_no_coupon_unchanged(client, setup):
    _, batch = setup
    b = (await client.post("/api/orders", json=payload(batch["id"], 2))).json()
    assert (b["subtotal"], b["discount_amount"], b["amount"], b["coupon_code"]) == (2000, 0, 2000, None)


async def test_client_amounts_ignored(client, setup):
    _, batch = setup
    body = payload(batch["id"], 2, coupon="DUODUO")
    body.update({"amount": 1, "discount_amount": 1999, "subtotal": 1})
    b = (await client.post("/api/orders", json=body)).json()
    assert b["amount"] == 1900


async def test_max_uses_and_release_on_expiry(client, setup):
    _, batch = setup
    async with SessionLocal() as db:
        await db.execute(update(Coupon).where(Coupon.code == "DUODUO").values(max_uses=1))
        await db.commit()
    assert (await client.post("/api/orders", json=payload(batch["id"], 2, coupon="DUODUO"))).status_code == 201
    r = await client.post("/api/orders", json=payload(batch["id"], 2, phone="9123456780", coupon="DUODUO"))
    assert r.status_code == 422 and "usage limit" in r.json()["detail"]
    async with SessionLocal() as db:  # first order's seat hold expires -> use is freed
        await db.execute(update(Order).values(hold_expires_at=utcnow() - timedelta(minutes=1)))
        await db.commit()
    await client.get("/api/orders/does-not-matter")  # any request; expiry also runs inside create_order
    r = await client.post("/api/orders", json=payload(batch["id"], 2, phone="9123456780", coupon="DUODUO"))
    assert r.status_code == 201, r.text


async def test_trek_specific_overrides_global_and_scope(client, admin_client, setup):
    trek, batch = setup
    _, other = await make_trek(admin_client, "ratangad-fort-trek", price=1000, title="Ratangad Fort Trek")
    r = await admin_client.post("/api/admin/coupons", json={"code": "duoduo", "trek_id": trek["id"], "discount_value": 12,
                                                             "min_pax": 2, "max_pax": 2})
    assert r.status_code == 201 and r.json()["code"] == "DUODUO" and r.json()["trek_title"]
    assert (await client.post("/api/coupons/quote", json=quote(batch["id"], 2, "DUODUO"))).json()["discount_amount"] == 240
    assert (await client.post("/api/coupons/quote", json=quote(other["id"], 2, "DUODUO"))).json()["discount_amount"] == 100
    r = await admin_client.post("/api/admin/coupons", json={"code": "KALSUBAI10", "trek_id": trek["id"], "discount_value": 10})
    q = (await client.post("/api/coupons/quote", json=quote(other["id"], 2, "KALSUBAI10"))).json()
    assert q["valid"] is False and q["message"] == "This coupon code isn't valid."  # other trek's code isn't revealed


async def test_multi_item_backpack(client, admin_client, setup):
    _, batch = setup
    _, other = await make_trek(admin_client, "kalu-waterfall-trek", price=1299, title="Kalu Waterfall Trek")
    q = (await client.post("/api/coupons/quote", json=quote(batch["id"], 3, "TRIOTRIO", extra=[(other["id"], 2)]))).json()
    assert q["valid"] is True
    assert [i["discount"] for i in q["items"]] == [210, 0]
    assert q["subtotal"] == 3000 + 2598 and q["total"] == 5598 - 210
    assert "Kalu Waterfall Trek" in q["message"]


async def test_group_offers_endpoint(client, admin_client, setup):
    trek, _ = setup
    offers = (await client.get(f"/api/treks/{trek['slug']}/group-offers")).json()
    assert [(o["code"], o["min_pax"], o["max_pax"], o["percent"]) for o in offers] == [
        ("DUODUO", 2, 2, 5), ("TRIOTRIO", 3, 4, 7), ("BULKBULK", 5, None, 10)]
    assert (await client.get("/api/treks/nope/group-offers")).status_code == 404


async def test_admin_crud_auth_and_soft_delete(client, admin_client, setup):
    trek, batch = setup
    assert (await client.get("/api/admin/coupons")).status_code == 401
    assert (await client.post("/api/admin/coupons", json={"code": "X1X", "discount_value": 5})).status_code == 401
    bad = await admin_client.post("/api/admin/coupons", json={"code": "BAD", "discount_value": 5, "min_pax": 5, "max_pax": 2})
    assert bad.status_code == 422
    assert (await admin_client.post("/api/admin/coupons", json={"code": "DUODUO", "discount_value": 5})).status_code == 409
    new = (await admin_client.post("/api/admin/coupons", json={"code": "MONSOON", "discount_value": 15})).json()
    upd = await admin_client.patch(f"/api/admin/coupons/{new['id']}", json={"discount_value": 20, "is_active": False})
    assert upd.json()["discount_value"] == 20 and upd.json()["is_active"] is False
    assert (await admin_client.delete(f"/api/admin/coupons/{new['id']}")).status_code == 204  # unused -> soft-disable
    await client.post("/api/orders", json=payload(batch["id"], 2, coupon="DUODUO"))
    duo = [c for c in (await admin_client.get("/api/admin/coupons")).json() if c["code"] == "DUODUO"][0]
    assert duo["uses"] == 1 and duo["trek_title"] == "All treks"
    assert (await admin_client.delete(f"/api/admin/coupons/{duo['id']}")).status_code == 204  # used -> soft-disable
    async with SessionLocal() as db:
        assert (await db.scalar(select(Coupon).where(Coupon.id == duo["id"]))).is_active is False


async def test_default_coupons_idempotent_and_per_trek(admin_client, setup):
    trek, _ = setup
    assert await seed_default_coupons() == 0
    r = await admin_client.post(f"/api/admin/treks/{trek['id']}/default-coupons")
    assert [c["code"] for c in r.json()] == ["DUODUO", "TRIOTRIO", "BULKBULK"]
    r2 = await admin_client.post(f"/api/admin/treks/{trek['id']}/default-coupons")
    assert len(r2.json()) == 3


@pytest.mark.skipif(not __import__("app.core.config", fromlist=["settings"]).settings.async_database_url.startswith("postgresql"),
                    reason="row locking is only meaningful on PostgreSQL")
async def test_max_uses_holds_under_concurrency(client, setup):
    import asyncio

    _, batch = setup
    async with SessionLocal() as db:
        await db.execute(update(Coupon).where(Coupon.code == "DUODUO").values(max_uses=1))
        await db.commit()
    results = await asyncio.gather(*[
        client.post("/api/orders", json=payload(batch["id"], 2, phone=f"98000000{i:02d}", coupon="DUODUO")) for i in range(6)
    ])
    assert sorted(r.status_code for r in results).count(201) == 1


async def test_disabled_specific_offer_does_not_fall_back_to_global(client, admin_client, setup):
    trek, batch = setup
    await admin_client.post("/api/admin/coupons", json={"code": "DUODUO", "trek_id": trek["id"],
                                                      "discount_value": 10, "is_active": False})
    offers = (await client.get(f"/api/treks/{trek['slug']}/group-offers")).json()
    assert "DUODUO" not in [o["code"] for o in offers]
    assert not (await client.post("/api/coupons/quote", json=quote(batch["id"], 2, "DUODUO"))).json()["valid"]
