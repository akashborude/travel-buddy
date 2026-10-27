"""Photo/video storage with two backends, chosen automatically.

* **cloudinary** - used when CLOUDINARY_* settings are present. Required for production.
* **local**      - fallback that writes into backend/media/ and serves it at /media/...
                   so uploads work the moment you start developing, with no account needed.

IMPORTANT: local files live on the server's disk. Hosts like Render's free plan wipe the
disk on every restart/redeploy, so configure Cloudinary before going live.
"""

import hashlib
import logging
import re
import secrets
import time
from dataclasses import dataclass
from pathlib import Path

import httpx

from app.core.config import settings

log = logging.getLogger("travelbuddy.storage")

IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/heic": ".heic",
    "image/heif": ".heif",
    "image/avif": ".avif",
}
VIDEO_TYPES = {"video/mp4": ".mp4", "video/quicktime": ".mov", "video/webm": ".webm"}
ALLOWED_TYPES = IMAGE_TYPES | VIDEO_TYPES

LOCAL_WARNING = (
    "Photos are being saved on this server (development mode). They are lost if the server is "
    "redeployed or restarted. Add your CLOUDINARY_* keys before going live."
)


@dataclass(slots=True)
class StoredFile:
    url: str
    public_id: str
    kind: str
    width: int | None = None
    height: int | None = None


def storage_mode() -> str:
    return settings.storage_mode


def storage_warning() -> str:
    return LOCAL_WARNING if storage_mode() == "local" else ""


def kind_for(content_type: str) -> str:
    return "video" if content_type in VIDEO_TYPES else "image"


def safe_name(filename: str, content_type: str) -> str:
    stem = Path(filename or "photo").stem[:48]
    stem = re.sub(r"[^A-Za-z0-9_-]+", "-", stem).strip("-").lower() or "photo"
    ext = ALLOWED_TYPES.get(content_type) or (Path(filename).suffix.lower() if filename else "") or ".jpg"
    return f"{stem}-{secrets.token_hex(4)}{ext}"


# ------------------------------------------------------------------ image size
def _png_size(data: bytes) -> tuple[int, int] | None:
    if data[:8] == b"\x89PNG\r\n\x1a\n" and len(data) >= 24:
        return int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big")
    return None


def _jpeg_size(data: bytes) -> tuple[int, int] | None:
    if data[:2] != b"\xff\xd8":
        return None
    i = 2
    while i + 9 < len(data):
        if data[i] != 0xFF:
            i += 1
            continue
        marker = data[i + 1]
        if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
            i += 2
            continue
        length = int.from_bytes(data[i + 2:i + 4], "big")
        if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):
            return int.from_bytes(data[i + 7:i + 9], "big"), int.from_bytes(data[i + 5:i + 7], "big")
        i += 2 + length
    return None


def image_dimensions(data: bytes) -> tuple[int | None, int | None]:
    """Read width/height from the file header (no Pillow dependency)."""
    for reader in (_png_size, _jpeg_size):
        size = reader(data)
        if size:
            return size
    return None, None


# ------------------------------------------------------------------ cloudinary
def _sign(params: dict[str, str | int]) -> str:
    to_sign = "&".join(f"{k}={params[k]}" for k in sorted(params) if params[k] not in ("", None))
    return hashlib.sha1((to_sign + settings.CLOUDINARY_API_SECRET).encode()).hexdigest()


async def _cloudinary_upload(content: bytes, filename: str, content_type: str, folder: str) -> StoredFile:
    ts = int(time.time())
    kind = kind_for(content_type)
    data = {
        "api_key": settings.CLOUDINARY_API_KEY,
        "timestamp": ts,
        "folder": folder,
        "signature": _sign({"folder": folder, "timestamp": ts}),
    }
    url = f"https://api.cloudinary.com/v1_1/{settings.CLOUDINARY_CLOUD_NAME}/{'video' if kind == 'video' else 'image'}/upload"
    async with httpx.AsyncClient(timeout=60) as client:
        r = await client.post(url, data=data, files={"file": (filename, content, content_type)})
    if r.status_code >= 300:
        log.error("Cloudinary upload failed %s: %s", r.status_code, r.text[:300])
        raise RuntimeError("Cloudinary rejected the upload. Check your API keys and plan limits.")
    body = r.json()
    return StoredFile(
        url=body["secure_url"], public_id=body.get("public_id", ""), kind=kind,
        width=body.get("width"), height=body.get("height"),
    )


async def _cloudinary_destroy(public_id: str, kind: str) -> None:
    ts = int(time.time())
    data = {
        "public_id": public_id, "timestamp": ts, "api_key": settings.CLOUDINARY_API_KEY,
        "signature": _sign({"public_id": public_id, "timestamp": ts}),
    }
    resource = "video" if kind == "video" else "image"
    url = f"https://api.cloudinary.com/v1_1/{settings.CLOUDINARY_CLOUD_NAME}/{resource}/destroy"
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            await client.post(url, data=data)
    except httpx.HTTPError as exc:
        log.warning("Cloudinary destroy failed: %s", exc)


# ------------------------------------------------------------------ local disk
def _local_dir(folder: str) -> Path:
    sub = re.sub(r"[^a-z0-9/_-]", "", folder.lower()).strip("/") or "uploads"
    path = settings.local_media_path / sub
    path.mkdir(parents=True, exist_ok=True)
    return path


def _local_save(content: bytes, filename: str, content_type: str, folder: str) -> StoredFile:
    name = safe_name(filename, content_type)
    directory = _local_dir(folder)
    (directory / name).write_bytes(content)
    rel = (directory / name).relative_to(settings.local_media_path).as_posix()
    width, height = image_dimensions(content)
    return StoredFile(url=f"/media/{rel}", public_id=f"local:{rel}", kind=kind_for(content_type), width=width, height=height)


def _local_delete(public_id: str) -> None:
    rel = public_id.removeprefix("local:").lstrip("/")
    target = (settings.local_media_path / rel).resolve()
    try:
        target.relative_to(settings.local_media_path.resolve())  # refuse to escape the media folder
    except ValueError:
        log.warning("Refusing to delete outside media dir: %s", public_id)
        return
    target.unlink(missing_ok=True)


# ------------------------------------------------------------------ public API
async def save(content: bytes, filename: str, content_type: str, folder: str = "travelbuddy/gallery") -> StoredFile:
    """Store a file using whichever backend is configured."""
    if settings.cloudinary_enabled:
        return await _cloudinary_upload(content, filename, content_type, folder)
    return _local_save(content, filename, content_type, folder)


async def delete(public_id: str, kind: str = "image") -> None:
    if not public_id:
        return
    if public_id.startswith("local:"):
        _local_delete(public_id)
    elif settings.cloudinary_enabled:
        await _cloudinary_destroy(public_id, kind)
