from sqlalchemy import select

from app.core.db import SessionLocal
from app.models import Trek
from scripts.apply_cover_preview import ORIGINAL_URL, PREVIEW_URL, SLUG, apply_preview
from scripts.seed import seed


async def test_cover_preview_is_scoped_reversible_and_preserves_custom(capsys):
    await seed()
    async with SessionLocal() as db:
        treks = list(await db.scalars(select(Trek)))
        before = {t.slug: t.cover_url for t in treks if t.slug != SLUG}
        kalu = next(t for t in treks if t.slug == SLUG)
        assert kalu.cover_url == PREVIEW_URL
    await apply_preview(restore=True)
    async with SessionLocal() as db:
        kalu = await db.scalar(select(Trek).where(Trek.slug == SLUG))
        assert kalu.cover_url == ORIGINAL_URL
    await apply_preview()
    capsys.readouterr()
    await apply_preview()
    assert "unchanged" in capsys.readouterr().out
    async with SessionLocal() as db:
        treks = list(await db.scalars(select(Trek)))
        assert {t.slug: t.cover_url for t in treks if t.slug != SLUG} == before
        kalu = next(t for t in treks if t.slug == SLUG)
        assert kalu.cover_url == PREVIEW_URL
        kalu.cover_url = "/media/custom.jpg"
        await db.commit()
    await apply_preview()
    assert "custom cover preserved" in capsys.readouterr().out
    async with SessionLocal() as db:
        kalu = await db.scalar(select(Trek).where(Trek.slug == SLUG))
        assert kalu.cover_url == "/media/custom.jpg"
