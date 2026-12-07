"""Apply the single Kalu cover preview: python -m scripts.apply_cover_preview.

Use --restore to put the original sample illustration back. Custom admin uploads
are preserved in either direction. No other trek or gallery is modified.
"""

import argparse
import asyncio

from sqlalchemy import select

from app.core.db import SessionLocal, engine
from app.models import Trek

SLUG = "kalu-waterfall-trek"
PREVIEW_URL = "/trek-covers/kalu-waterfall-v1.jpg"
ORIGINAL_URL = "/seed-photos/waterfall.svg"


async def apply_preview(restore: bool = False) -> None:
    source, target = (PREVIEW_URL, ORIGINAL_URL) if restore else (ORIGINAL_URL, PREVIEW_URL)
    try:
        async with SessionLocal() as db:
            trek = await db.scalar(select(Trek).where(Trek.slug == SLUG))
            if trek is None:
                status = "not found"
            elif trek.cover_url == target:
                status = "unchanged"
            elif trek.cover_url != source:
                status = "skipped (custom cover preserved)"
            else:
                trek.cover_url = target
                status = "updated"
            await db.commit()
        print(f"{SLUG}: {status}")
    finally:
        await engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--restore", action="store_true")
    asyncio.run(apply_preview(parser.parse_args().restore))
