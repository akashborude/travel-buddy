from sqlalchemy import select

from app.core.db import SessionLocal
from app.models import Trek
from scripts.fix_coordinates import COORDINATES, fix_coordinates
from scripts.seed import seed


async def test_seed_and_coordinate_repair(capsys):
    await seed()
    async with SessionLocal() as db:
        treks = list((await db.scalars(select(Trek))).all())
        assert len(treks) == 10
        assert {t.slug: (t.lat, t.lng) for t in treks} == COORDINATES
        for trek in treks:
            trek.lat, trek.lng = 0, 0
        await db.commit()
    capsys.readouterr()
    await fix_coordinates()
    assert "10 updated, 0 unchanged, 0 not found" in capsys.readouterr().out
    async with SessionLocal() as db:
        treks = list((await db.scalars(select(Trek))).all())
        assert {t.slug: (t.lat, t.lng) for t in treks} == COORDINATES
    await fix_coordinates()
    output = capsys.readouterr().out
    assert "0 updated, 10 unchanged, 0 not found" in output
    assert all(f"{slug}: unchanged" in output for slug in COORDINATES)


async def test_coordinate_repair_skips_missing(capsys):
    await fix_coordinates()
    output = capsys.readouterr().out
    assert "0 updated, 0 unchanged, 10 not found" in output
    assert all(f"{slug}: not found" in output for slug in COORDINATES)
