"""Create the default group coupons (DUODUO, TRIOTRIO, BULKBULK) if missing.

    python -m scripts.seed_coupons
"""

import asyncio

from app.core.db import SessionLocal, engine
from app.services.coupons import ensure_default_coupons


async def main() -> None:
    async with SessionLocal() as db:
        n = await ensure_default_coupons(db)
    await engine.dispose()
    print(f"Default coupons: {n} created ({3 - n} already existed).")


if __name__ == "__main__":
    asyncio.run(main())
