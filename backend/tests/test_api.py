from datetime import timedelta

from sqlalchemy import update

from app.core.db import SessionLocal
from app.core.timeutil import today_ist, utcnow
from app.models import Order
from tests.conftest import order_payload


async def test_health(client):
    body = (await client.get("/api/health")).json()
    assert body["db"] is True and body["storage"] == "local"


async def test_public_config(client):
    assert (await client.get("/api/config")).json()["seat_hold_minutes"] == 30


async def test_public_stats_show_minimum_rounded_counts(client):
    stats = (await client.get("/api/stats")).json()
    assert stats["happy_travellers"] == 3000
    assert stats["treks"] == 20
    assert stats["batches_completed"] == 200


async def test_admin_routes_require_login(client):
    for method, url in [("get", "/api/admin/dashboard"), ("post", "/api/admin/treks"), ("get", "/api/admin/orders"), ("get", "/api/admin/media")]:
        r = await client.get(url) if method == "get" else await client.post(url, json={})
        assert r.status_code == 401, url


async def test_trek_edit_is_visible_on_public_pages_and_not_cached(admin_client, client, trek_and_batch):
    trek, _ = trek_and_batch
    r = await admin_client.patch(
        f"/api/admin/treks/{trek['id']}",
        json={"title": "Updated Aadrai Trek", "description": "Updated trek details"},
    )
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-store"

    detail = await client.get(f"/api/treks/{trek['slug']}")
    assert detail.status_code == 200
    assert detail.headers["cache-control"] == "no-store"
    assert detail.json()["title"] == "Updated Aadrai Trek"
    assert detail.json()["description"] == "Updated trek details"

    listing = await client.get("/api/treks")
    assert listing.headers["cache-control"] == "no-store"
    assert listing.json()[0]["title"] == "Updated Aadrai Trek"


async def test_login_wrong_password(client):
    assert (await client.post("/api/admin/login", json={"username": "admin", "password": "wrong-password"})).status_code == 401


async def test_login_me_logout(admin_client):
    assert (await admin_client.get("/api/admin/me")).json()["username"] == "admin"
    assert (await admin_client.post("/api/admin/logout")).status_code == 204


async def test_trek_listing_and_detail(client, trek_and_batch):
    trek, batch = trek_and_batch
    data = (await client.get("/api/treks")).json()
    assert len(data) == 1 and data[0]["next_batch"]["id"] == batch["id"] and data[0]["next_batch"]["seats_left"] == 3
    detail = (await client.get(f"/api/treks/{trek['slug']}")).json()
    assert detail["upcoming"][0]["seats_left"] == 3 and detail["itinerary"][1]["altitude_m"] == 1000
    assert (await client.get("/api/treks/does-not-exist")).status_code == 404
    assert (await client.get("/api/treks?category=fort")).json() == []
    assert len((await client.get("/api/treks?q=aadrai")).json()) == 1


async def test_public_trek_detail_filters_and_serializes_related_content(client, admin_client, trek_and_batch, past_batch):
    trek, upcoming = trek_and_batch
    _, past = past_batch

    closed_date = today_ist() + timedelta(days=14)
    closed = await admin_client.post("/api/admin/batches", json={
        "trek_id": trek["id"], "start_date": closed_date.isoformat(), "end_date": closed_date.isoformat(),
        "price": 1499, "total_seats": 10,
    })
    cancelled_date = today_ist() + timedelta(days=21)
    cancelled = await admin_client.post("/api/admin/batches", json={
        "trek_id": trek["id"], "start_date": cancelled_date.isoformat(), "end_date": cancelled_date.isoformat(),
        "price": 1499, "total_seats": 10,
    })
    assert closed.status_code == cancelled.status_code == 201
    assert (await admin_client.patch(f"/api/admin/batches/{closed.json()['id']}", json={"status": "closed"})).status_code == 200
    assert (await admin_client.patch(f"/api/admin/batches/{cancelled.json()['id']}", json={"status": "cancelled"})).status_code == 200

    assert (await client.post("/api/orders", json=order_payload(upcoming["id"], pax=3))).status_code == 201

    experiences = []
    for name, rating, body in [("Asha", 4, "A memorable trail."), ("Mira", 5, "A wonderful waterfall."), ("Pending", 1, "Awaiting moderation.")]:
        response = await client.post("/api/experiences", json={
            "trek_id": trek["id"], "batch_id": past["id"], "name": name, "rating": rating, "body": body,
        })
        assert response.status_code == 201
        experiences.append(response.json())
    for experience in experiences[:2]:
        assert (await admin_client.patch(f"/api/admin/experiences/{experience['id']}", json={"approved": True})).status_code == 200

    image = await admin_client.post("/api/admin/media", json={
        "batch_id": past["id"], "url": "https://images.example.com/aadrai.jpg", "kind": "image",
    })
    video = await admin_client.post("/api/admin/media", json={
        "trek_id": trek["id"], "url": "https://videos.example.com/aadrai.mp4", "kind": "video",
    })
    assert image.status_code == video.status_code == 201

    response = await client.get(f"/api/treks/{trek['slug']}")
    assert response.status_code == 200
    detail = response.json()
    assert [batch["id"] for batch in detail["upcoming"]] == [upcoming["id"]]
    assert detail["upcoming"][0]["seats_left"] == 0
    assert [batch["id"] for batch in detail["past"]] == [past["id"]]
    assert {experience["id"] for experience in detail["experiences"]} == {item["id"] for item in experiences[:2]}
    assert detail["rating_avg"] == 4.5 and detail["rating_count"] == 2
    assert {media["id"] for media in detail["gallery"]} == {image.json()["id"], video.json()["id"]}


async def test_duplicate_and_invalid_slug(admin_client, trek_and_batch):
    assert (await admin_client.post("/api/admin/treks", json={"title": "Another", "slug": "aadrai-jungle-trek"})).status_code == 409
    r = await admin_client.post("/api/admin/treks", json={"title": "Bad", "slug": "Bad Slug!"})
    assert r.status_code == 422 and "Slug" in r.json()["detail"]


async def test_full_booking_flow(client, admin_client, trek_and_batch):
    _, batch = trek_and_batch
    r = await client.post("/api/orders", json=order_payload(batch["id"], pax=2))
    assert r.status_code == 201, r.text
    booking = r.json()
    assert booking["amount"] == 2598 and booking["status"] == "PENDING_PAYMENT"
    assert booking["upi_uri"].startswith("upi://pay?") and "am=2598.00" in booking["upi_uri"]
    token = booking["public_token"]
    assert (await client.get("/api/treks/aadrai-jungle-trek")).json()["upcoming"][0]["seats_left"] == 1

    assert (await client.post(f"/api/orders/{token}/payment", data={"utr": "123"})).status_code == 422
    r = await client.post(f"/api/orders/{token}/payment", data={"utr": "123456789012"})
    assert r.status_code == 200 and r.json()["status"] == "PAYMENT_SUBMITTED"
    assert (await client.post(f"/api/orders/{token}/payment", data={"utr": "123456789013"})).status_code == 409

    page = (await admin_client.get("/api/admin/orders?status=PAYMENT_SUBMITTED")).json()
    assert page["total"] == 1
    order = page["items"][0]
    assert order["whatsapp_url"].startswith("https://wa.me/919876543210")
    assert (await admin_client.get("/api/admin/orders?q=123456789012")).json()["total"] == 1
    assert (await admin_client.get("/api/admin/dashboard")).json()["pending_verification"] == 1

    r = await admin_client.post(f"/api/admin/orders/{order['id']}/confirm")
    assert r.json()["status"] == "CONFIRMED" and r.json()["payments"][0]["status"] == "VERIFIED"
    assert (await client.get(f"/api/orders/{token}")).json()["status"] == "CONFIRMED"

    r = await client.post("/api/orders/lookup", json={"code": booking["code"].lower(), "phone": "+91 98765 43210"})
    assert r.status_code == 200 and r.json()["public_token"] == token
    assert (await client.post("/api/orders/lookup", json={"code": booking["code"], "phone": "9999999999"})).status_code == 404

    r = await admin_client.get(f"/api/admin/batches/{batch['id']}/participants.csv")
    assert r.status_code == 200 and "Person 0" in r.text
    assert (await client.get("/api/stats")).json()["happy_travellers"] == 3000


async def test_overbooking_prevented(client, trek_and_batch):
    _, batch = trek_and_batch
    assert (await client.post("/api/orders", json=order_payload(batch["id"], pax=2))).status_code == 201
    r = await client.post("/api/orders", json=order_payload(batch["id"], pax=2, phone="9123456780"))
    assert r.status_code == 409 and "1 seat" in r.json()["detail"]


async def test_duplicate_utr_rejected(client, trek_and_batch):
    _, batch = trek_and_batch
    a = (await client.post("/api/orders", json=order_payload(batch["id"], pax=1))).json()
    b = (await client.post("/api/orders", json=order_payload(batch["id"], pax=1, phone="9123456780"))).json()
    assert (await client.post(f"/api/orders/{a['public_token']}/payment", data={"utr": "111122223333"})).status_code == 200
    assert (await client.post(f"/api/orders/{b['public_token']}/payment", data={"utr": "111122223333"})).status_code == 409


async def test_hold_expiry_and_late_payment(client, trek_and_batch):
    _, batch = trek_and_batch
    booking = (await client.post("/api/orders", json=order_payload(batch["id"], pax=3))).json()
    async with SessionLocal() as db:
        await db.execute(update(Order).values(hold_expires_at=utcnow() - timedelta(minutes=1)))
        await db.commit()
    assert (await client.get("/api/treks/aadrai-jungle-trek")).json()["upcoming"][0]["seats_left"] == 3
    assert (await client.get(f"/api/orders/{booking['public_token']}")).json()["status"] == "EXPIRED"
    r = await client.post(f"/api/orders/{booking['public_token']}/payment", data={"utr": "999988887777"})
    assert r.status_code == 200 and r.json()["status"] == "PAYMENT_SUBMITTED"


async def test_validation_messages(client, trek_and_batch):
    _, batch = trek_and_batch
    p = order_payload(batch["id"], pax=2)
    p["items"][0]["participants"] = p["items"][0]["participants"][:1]
    r = await client.post("/api/orders", json=p)
    assert r.status_code == 422 and "every person" in r.json()["detail"]
    p = order_payload(batch["id"])
    p["customer"]["phone"] = "12345"
    assert (await client.post("/api/orders", json=p)).status_code == 422
    p = order_payload(batch["id"])
    p["accept_terms"] = False
    assert (await client.post("/api/orders", json=p)).status_code == 422


async def test_reject_and_cancel(client, admin_client, trek_and_batch):
    _, batch = trek_and_batch
    booking = (await client.post("/api/orders", json=order_payload(batch["id"], pax=1))).json()
    await client.post(f"/api/orders/{booking['public_token']}/payment", data={"utr": "555566667777"})
    oid = (await admin_client.get("/api/admin/orders")).json()["items"][0]["id"]
    r = await admin_client.post(f"/api/admin/orders/{oid}/reject", json={"reason": "UTR not found"})
    assert r.json()["status"] == "REJECTED"
    assert (await admin_client.post(f"/api/admin/orders/{oid}/confirm")).status_code == 409
    assert (await admin_client.post(f"/api/admin/orders/{oid}/cancel", json={"reason": "dup"})).json()["status"] == "CANCELLED"


async def test_batch_rules(admin_client, client, trek_and_batch):
    _, batch = trek_and_batch
    await client.post("/api/orders", json=order_payload(batch["id"], pax=2))
    assert (await admin_client.patch(f"/api/admin/batches/{batch['id']}", json={"total_seats": 1})).status_code == 409
    assert (await admin_client.delete(f"/api/admin/batches/{batch['id']}")).status_code == 409
    assert (await admin_client.patch(f"/api/admin/batches/{batch['id']}", json={"status": "cancelled"})).json()["status"] == "cancelled"
    r = await admin_client.post("/api/admin/batches", json={
        "trek_id": batch["trek_id"], "start_date": "2030-01-10", "end_date": "2030-01-09", "price": 100})
    assert r.status_code == 422


async def test_archive_trek_hides_it(admin_client, client, trek_and_batch):
    trek, _ = trek_and_batch
    assert (await admin_client.delete(f"/api/admin/treks/{trek['id']}")).status_code == 204
    assert (await client.get("/api/treks")).json() == []
    assert len((await admin_client.get("/api/admin/treks")).json()) == 1
    assert (await admin_client.post(f"/api/admin/treks/{trek['id']}/restore")).json()["is_archived"] is False


async def test_experiences_moderation(client, admin_client, trek_and_batch):
    trek, batch = trek_and_batch
    r = await client.post("/api/experiences", json={"trek_id": trek["id"], "batch_id": batch["id"], "name": "Sneha",
                                                    "rating": 5, "body": "Absolutely magical monsoon trek!"})
    assert r.status_code == 201 and r.json()["approved"] is False
    assert (await client.get("/api/experiences")).json() == []
    await admin_client.patch(f"/api/admin/experiences/{r.json()['id']}", json={"approved": True})
    assert len((await client.get("/api/experiences")).json()) == 1


async def test_public_batches(client, trek_and_batch):
    assert (await client.get("/api/batches?when=upcoming")).json()[0]["trek"]["slug"] == "aadrai-jungle-trek"
    assert (await client.get("/api/batches?when=past")).json() == []
