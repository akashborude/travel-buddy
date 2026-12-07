"""Delete non-converted leads older than N days (DPDP data minimisation).

    python -m scripts.purge_leads --older-than-days 365 --dry-run
    python -m scripts.purge_leads --older-than-days 365
"""

import argparse
import asyncio

from app.core.db import SessionLocal, engine
from app.core.growth_settings import growth_settings
from app.services.leads import purge_leads


async def main(days: int, dry_run: bool) -> None:
    async with SessionLocal() as db:
        n = await purge_leads(db, days, dry_run=dry_run)
    await engine.dispose()
    print(f"{'Would delete' if dry_run else 'Deleted'} {n} lead(s) older than {days} days.")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--older-than-days", type=int, default=growth_settings.LEAD_RETENTION_DAYS)
    p.add_argument("--dry-run", action="store_true")
    a = p.parse_args()
    asyncio.run(main(a.older_than_days, a.dry_run))
