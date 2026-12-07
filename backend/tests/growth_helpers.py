"""Shared helpers for v1.2 tests. Uses the existing fixtures from tests/conftest.py
(client, admin_client, trek_and_batch) and tests.conftest.order_payload."""

from datetime import timedelta

from app.core.timeutil import today_ist


async def make_trek(admin_client, slug: str, *, price: int = 1000, seats: int = 40, days: int = 7, title: str | None = None):
    r = await admin_client.post("/api/admin/treks", json={"title": title or slug.replace("-", " ").title(), "slug": slug,
                                                           "category": "hill", "base_price": price})
    assert r.status_code == 201, r.text
    trek = r.json()
    start = today_ist() + timedelta(days=days)
    r = await admin_client.post("/api/admin/batches", json={"trek_id": trek["id"], "start_date": start.isoformat(),
                                                             "end_date": start.isoformat(), "price": price, "total_seats": seats,
                                                             "pickup_points": ["Pune - Wakad"]})
    assert r.status_code == 201, r.text
    return trek, r.json()


def payload(batch_id: int, pax: int, phone: str = "9876543210", coupon: str | None = None, extra_items: list | None = None) -> dict:
    items = [{"batch_id": batch_id, "pax": pax, "pickup_point": "Pune - Wakad",
              "participants": [{"name": f"Person {i}", "age": 25 + i} for i in range(pax)]}]
    for bid, n in extra_items or []:
        items.append({"batch_id": bid, "pax": n, "pickup_point": "Pune - Wakad",
                      "participants": [{"name": f"Guest {i}", "age": 30 + i} for i in range(n)]})
    body = {"customer": {"name": "Rohan Patil", "email": "rohan@example.com", "phone": phone}, "items": items,
            "emergency_contact_name": "Aai Patil", "emergency_contact_phone": "9876500000", "accept_terms": True}
    if coupon is not None:
        body["coupon_code"] = coupon
    return body


async def seed_default_coupons():
    from app.core.db import SessionLocal
    from app.services.coupons import ensure_default_coupons

    async with SessionLocal() as db:
        return await ensure_default_coupons(db)
