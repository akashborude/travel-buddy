import asyncio

import pytest

from app.core.config import settings
from tests.conftest import order_payload

pytestmark = pytest.mark.skipif(not settings.async_database_url.startswith("postgresql"),
                                reason="row locking is only meaningful on PostgreSQL")


async def test_parallel_bookings_never_oversell(client, trek_and_batch):
    _, batch = trek_and_batch  # 3 seats
    phones = [f"98000000{i:02d}" for i in range(10)]
    results = await asyncio.gather(*[client.post("/api/orders", json=order_payload(batch["id"], 1, p)) for p in phones])
    codes = sorted(r.status_code for r in results)
    assert codes.count(201) == 3 and codes.count(409) == 7
