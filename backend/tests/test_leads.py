from datetime import timedelta

from sqlalchemy import update

from app.core.db import SessionLocal
from app.core.timeutil import utcnow
from app.models.growth import Lead
from app.services.leads import purge_leads
from tests.growth_helpers import payload

LEAD = {"name": "  Rohan   Patil ", "phone": "+91 98765 43210", "landing_path": "/treks/kalsubai",
        "utm_source": "instagram", "utm_campaign": "kalsubai_oct"}


async def test_create_and_upsert(client):
    r = await client.post("/api/leads", json=LEAD)
    assert r.status_code == 201
    assert r.json()["name"] == "Rohan Patil"
    r2 = await client.post("/api/leads", json={**LEAD, "name": "Rohan P", "utm_source": "google"})
    assert r2.json()["id"] == r.json()["id"]
    async with SessionLocal() as db:
        lead = await db.get(Lead, r.json()["id"])
        assert lead.visits == 2 and lead.phone == "9876543210" and lead.name == "Rohan P"
        assert lead.utm_source == "instagram"  # first-touch attribution kept
        assert lead.consent_at is not None


async def test_invalid_input(client):
    assert (await client.post("/api/leads", json={"name": "Ro", "phone": "12345"})).status_code == 422
    assert (await client.post("/api/leads", json={"name": " ", "phone": "9876543210"})).status_code == 422


async def test_response_reveals_nothing_else(client):
    body = (await client.post("/api/leads", json=LEAD)).json()
    assert set(body) == {"id", "name"}


async def test_booking_converts_lead(client, admin_client, trek_and_batch):
    _, batch = trek_and_batch
    lead = (await client.post("/api/leads", json=LEAD)).json()
    assert (await client.post("/api/orders", json=payload(batch["id"], 1))).status_code == 201
    async with SessionLocal() as db:
        assert (await db.get(Lead, lead["id"])).status == "converted"


async def test_not_interested_is_not_overwritten(client, admin_client, trek_and_batch):
    _, batch = trek_and_batch
    lead = (await client.post("/api/leads", json=LEAD)).json()
    await admin_client.patch(f"/api/admin/leads/{lead['id']}", json={"status": "not_interested"})
    await client.post("/api/orders", json=payload(batch["id"], 1))
    async with SessionLocal() as db:
        assert (await db.get(Lead, lead["id"])).status == "not_interested"


async def test_admin_requires_login(client):
    assert (await client.get("/api/admin/leads")).status_code == 401
    assert (await client.get("/api/admin/leads.csv")).status_code == 401
    assert (await client.patch("/api/admin/leads/1", json={"status": "contacted"})).status_code == 401


async def test_admin_list_filter_update_csv(client, admin_client):
    a = (await client.post("/api/leads", json=LEAD)).json()
    await client.post("/api/leads", json={"name": "Sneha Kulkarni", "phone": "9123456780"})
    page = (await admin_client.get("/api/admin/leads")).json()
    assert page["total"] == 2 and page["items"][0]["whatsapp_url"].startswith("https://wa.me/91")
    assert (await admin_client.get("/api/admin/leads?q=sneha")).json()["total"] == 1
    r = await admin_client.patch(f"/api/admin/leads/{a['id']}", json={"status": "contacted", "admin_note": "Call Sat"})
    assert r.json()["status"] == "contacted" and r.json()["admin_note"] == "Call Sat"
    assert (await admin_client.get("/api/admin/leads?status=contacted")).json()["total"] == 1
    assert (await admin_client.get("/api/admin/leads?status=bogus")).status_code == 422
    csv = await admin_client.get("/api/admin/leads.csv")
    assert csv.status_code == 200 and "Sneha Kulkarni" in csv.text and "kalsubai_oct" in csv.text
    assert (await admin_client.get("/api/admin/growth/summary")).json()["leads_new"] == 1


async def test_purge(client):
    a = (await client.post("/api/leads", json=LEAD)).json()
    await client.post("/api/leads", json={"name": "Fresh Lead", "phone": "9123456780"})
    async with SessionLocal() as db:
        await db.execute(update(Lead).where(Lead.id == a["id"]).values(created_at=utcnow() - timedelta(days=400)))
        await db.commit()
        assert await purge_leads(db, 365, dry_run=True) == 1
    async with SessionLocal() as db:
        assert await purge_leads(db, 365, dry_run=False) == 1
    async with SessionLocal() as db:
        assert await db.get(Lead, a["id"]) is None
