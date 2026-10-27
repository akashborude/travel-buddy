import os
import struct
import tempfile
import zlib

# Configure settings BEFORE the app is imported.
os.environ["ENV"] = "test"
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///" + os.path.join(tempfile.gettempdir(), "travelbuddy_test.db"))
os.environ["BREVO_API_KEY"] = ""
os.environ["TURNSTILE_SECRET_KEY"] = ""
os.environ["CLOUDINARY_CLOUD_NAME"] = ""
os.environ["LOCAL_MEDIA_DIR"] = tempfile.mkdtemp(prefix="tb-media-")

from datetime import timedelta  # noqa: E402

import pytest  # noqa: E402
from httpx import ASGITransport, AsyncClient  # noqa: E402

from app.core.db import Base, SessionLocal, engine  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.core.timeutil import today_ist  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Admin  # noqa: E402

ADMIN_USER, ADMIN_PASS = "admin", "Sahyadri@123"


def make_png(size: int = 8, rgb: tuple[int, int, int] = (31, 77, 58)) -> bytes:
    """A real, valid PNG so storage/dimension code is exercised properly."""
    raw = b"".join(b"\x00" + bytes(rgb) * size for _ in range(size))

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )


@pytest.fixture(autouse=True)
async def fresh_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    async with SessionLocal() as db:
        db.add(Admin(username=ADMIN_USER, password_hash=hash_password(ADMIN_PASS)))
        await db.commit()
    yield


@pytest.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


@pytest.fixture
async def admin_client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        r = await c.post("/api/admin/login", json={"username": ADMIN_USER, "password": ADMIN_PASS})
        assert r.status_code == 200, r.text
        yield c


@pytest.fixture
async def trek_and_batch(admin_client):
    r = await admin_client.post("/api/admin/treks", json={
        "title": "Aadrai Jungle Trek", "slug": "aadrai-jungle-trek", "category": "forest", "base_price": 1299,
        "lat": 19.29, "lng": 73.72,
        "itinerary": [{"label": "Base", "altitude_m": 600}, {"label": "Waterfall", "altitude_m": 1000}],
    })
    assert r.status_code == 201, r.text
    trek = r.json()
    start = today_ist() + timedelta(days=7)
    r = await admin_client.post("/api/admin/batches", json={
        "trek_id": trek["id"], "start_date": start.isoformat(), "end_date": start.isoformat(), "price": 1299,
        "total_seats": 3, "pickup_points": ["Pune - Wakad", "Mumbai - Dadar"],
    })
    assert r.status_code == 201, r.text
    return trek, r.json()


@pytest.fixture
async def past_batch(admin_client, trek_and_batch):
    """A completed batch, which is what photo galleries normally hang off."""
    trek, _ = trek_and_batch
    start = today_ist() - timedelta(days=20)
    r = await admin_client.post("/api/admin/batches", json={
        "trek_id": trek["id"], "start_date": start.isoformat(), "end_date": start.isoformat(), "price": 1299,
        "total_seats": 40,
    })
    assert r.status_code == 201, r.text
    return trek, r.json()


def order_payload(batch_id: int, pax: int = 2, phone: str = "9876543210") -> dict:
    return {
        "customer": {"name": "Rohan Patil", "email": "rohan@example.com", "phone": phone},
        "items": [{"batch_id": batch_id, "pax": pax, "pickup_point": "Pune - Wakad",
                   "participants": [{"name": f"Person {i}", "age": 25 + i} for i in range(pax)]}],
        "emergency_contact_name": "Aai Patil", "emergency_contact_phone": "+91 98765 00000", "accept_terms": True,
    }
