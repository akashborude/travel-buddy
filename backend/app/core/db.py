"""Async SQLAlchemy engine/session setup."""

from collections.abc import AsyncIterator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.core.config import settings


class Base(DeclarativeBase):
    pass


def _engine_kwargs(url: str) -> dict:
    if url.startswith("postgresql+asyncpg"):
        # statement_cache_size=0 keeps asyncpg compatible with PgBouncer (Neon/Supabase pooled connections)
        return {"pool_pre_ping": True, "pool_size": 5, "max_overflow": 5, "connect_args": {"statement_cache_size": 0}}
    return {}


engine = create_async_engine(settings.async_database_url, **_engine_kwargs(settings.async_database_url))
SessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


async def get_db() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:
        yield session
