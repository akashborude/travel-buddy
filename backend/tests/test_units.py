import pytest

from app.core.config import normalize_database_url
from app.schemas import normalize_indian_phone
from app.services.storage import image_dimensions, kind_for, safe_name
from tests.conftest import make_png


def test_normalize_database_urls():
    url = normalize_database_url("postgresql://u:p@ep-x.neon.tech/db?sslmode=require&channel_binding=require")
    assert url == "postgresql+asyncpg://u:p@ep-x.neon.tech/db?ssl=require"
    assert normalize_database_url("postgres://u:p@h/db").startswith("postgresql+asyncpg://")
    assert normalize_database_url("sqlite+aiosqlite:///x.db") == "sqlite+aiosqlite:///x.db"


@pytest.mark.parametrize("raw", ["9876543210", "+91 98765 43210", "09876543210", "919876543210"])
def test_phone_ok(raw):
    assert normalize_indian_phone(raw) == "9876543210"


@pytest.mark.parametrize("raw", ["12345", "5876543210", "abc"])
def test_phone_bad(raw):
    with pytest.raises(ValueError):
        normalize_indian_phone(raw)


def test_png_dimensions():
    assert image_dimensions(make_png(16)) == (16, 16)
    assert image_dimensions(b"not an image") == (None, None)


def test_kind_and_safe_name():
    assert kind_for("video/mp4") == "video" and kind_for("image/png") == "image"
    name = safe_name("My Trek Photo (1).JPG", "image/jpeg")
    assert name.startswith("my-trek-photo-1") and name.endswith(".jpg") and " " not in name
    assert "/" not in safe_name("../../etc/passwd", "image/png")
