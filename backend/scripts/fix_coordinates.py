"""Correct sample trek locations. Run from backend: python -m scripts.fix_coordinates."""

import asyncio

from sqlalchemy import select

from app.core.db import SessionLocal, engine
from app.models import Trek

COORDINATES = {
    "aadrai-jungle-trek": (19.35813, 73.78973),
    "harishchandragad-fort-trek": (19.3882, 73.7759),
    "kalsubai-peak-trek": (19.6011, 73.7092),
    "ratangad-fort-trek": (19.5002, 73.7022),
    "vasota-trek-and-camping": (17.6633, 73.6969),
    "kaas-plateau-trip": (17.7251, 73.8253),
    "bhimashankar-to-bhorgiri": (19.0496, 73.5684),
    "andharban-jungle-trek": (18.5097, 73.4252),
    "diveagar-beach-trip": (18.1920, 72.9789),
    "kalu-waterfall-trek": (19.3333, 73.7833),
}


async def fix_coordinates() -> None:
    counts = {"updated": 0, "unchanged": 0, "not found": 0}
    lines = []
    try:
        async with SessionLocal() as db:
            for slug, (lat, lng) in COORDINATES.items():
                trek = await db.scalar(select(Trek).where(Trek.slug == slug))
                if trek is None:
                    status = "not found"
                elif (trek.lat, trek.lng) == (lat, lng):
                    status = "unchanged"
                else:
                    trek.lat, trek.lng = lat, lng
                    status = "updated"
                counts[status] += 1
                lines.append(f"{slug}: {status}")
            await db.commit()
        # Report success only after the transaction commits.
        for line in lines:
            print(line)
        print(f"Coordinates: {counts['updated']} updated, {counts['unchanged']} unchanged, {counts['not found']} not found.")
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(fix_coordinates())
