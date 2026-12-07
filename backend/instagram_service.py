"""Anonymous Instagram fetching with atomic, process-safe stale-while-revalidate caching."""

import json
import logging
import os
import tempfile
import threading
import time
from contextlib import contextmanager
from datetime import UTC, datetime
from itertools import islice
from pathlib import Path

import instaloader
import requests
from pydantic import BaseModel, Field, ValidationError

CACHE_TTL = 21600
REFRESH_INTERVAL = 300
POST_LIMIT = 9
log = logging.getLogger(__name__)


class Post(BaseModel):
    shortcode: str = Field(pattern=r"^[A-Za-z0-9_-]+$", max_length=100)
    is_video: bool
    caption: str = ""
    timestamp: datetime

    def public(self):
        kind = "reel" if self.is_video else "p"
        permalink = f"https://www.instagram.com/{kind}/{self.shortcode}/"
        return {
            **self.model_dump(mode="json"), "media_type": "REEL" if self.is_video else "POST",
            "permalink": permalink, "embed_url": permalink + "embed/",
        }


class Cache(BaseModel):
    username: str
    timestamp: float = Field(default=0, ge=0, allow_inf_nan=False)
    last_attempt: float = Field(default=0, ge=0, allow_inf_nan=False)
    posts: list[Post] = Field(default_factory=list, max_length=500)


class NoRateLimitWait(instaloader.RateController):
    def __init__(self, context):
        super().__init__(context)
        self.deadline = time.monotonic() + 30

    def wait_before_query(self, query_type):
        remaining = self.deadline - time.monotonic()
        if remaining <= 0 or self.query_waittime(query_type, time.monotonic()) > remaining:
            raise instaloader.exceptions.ConnectionException("Instagram refresh budget exhausted")
        super().wait_before_query(query_type)

    def handle_429(self, query_type):
        # Do not occupy a server worker sleeping through an upstream ban.
        raise instaloader.exceptions.TooManyRequestsException("Instagram rate limited the request")


def fetch_instaloader(username: str, limit: int = POST_LIMIT) -> list[Post]:
    with instaloader.Instaloader(
        quiet=True, max_connection_attempts=1, request_timeout=10,
        rate_controller=NoRateLimitWait, download_pictures=False, download_videos=False,
        download_video_thumbnails=False, save_metadata=False,
    ) as loader:
        profile = instaloader.Profile.from_username(loader.context, username)
        return [Post(shortcode=p.shortcode, is_video=p.is_video, caption=p.caption or "",
                     timestamp=p.date_utc.replace(tzinfo=UTC)) for p in islice(profile.get_posts(), limit)]


def fetch_fallback(username: str, limit: int = POST_LIMIT) -> list[Post]:
    response = requests.get(
        "https://www.instagram.com/api/v1/users/web_profile_info/", params={"username": username},
        headers={"x-ig-app-id": "936619743392459", "User-Agent": "Mozilla/5.0"},
        timeout=(5, 10), allow_redirects=False,
    )
    response.raise_for_status()
    edges = response.json()["data"]["user"]["edge_owner_to_timeline_media"]["edges"]
    if not isinstance(edges, list):
        raise ValueError("Invalid Instagram timeline")
    posts = []
    for edge in edges[:limit]:
        node = edge["node"]
        captions = node.get("edge_media_to_caption", {}).get("edges", [])
        posts.append(Post(
            shortcode=node["shortcode"], is_video=node["is_video"],
            caption=captions[0]["node"]["text"] if captions else "",
            timestamp=datetime.fromtimestamp(node["taken_at_timestamp"], UTC),
        ))
    return posts


@contextmanager
def file_lock(path: Path):
    """Non-blocking OS lock; released automatically even if a worker crashes."""
    with path.open("a+b") as handle:
        if os.name == "nt":
            import msvcrt
            if path.stat().st_size == 0:
                handle.write(b"0")
                handle.flush()
            handle.seek(0)
            try:
                msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
            except OSError:
                yield False
                return
            try:
                yield True
            finally:
                handle.seek(0)
                msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
        else:
            import fcntl
            try:
                fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                yield False
                return
            try:
                yield True
            finally:
                fcntl.flock(handle, fcntl.LOCK_UN)


class InstagramService:
    def __init__(self, username: str, path: Path, max_posts: int = 90):
        import re
        if not re.fullmatch(r"[A-Za-z0-9_.]{1,30}", username):
            raise ValueError("IG_USERNAME must be an Instagram username")
        self.username = username
        self.path = path
        self.max_posts = max(9, min(max_posts, 500))
        self._lock = threading.Lock()
        self._memory = Cache(username=username)

    def read(self) -> Cache:
        try:
            cache = Cache.model_validate_json(self.path.read_text(encoding="utf-8"))
            if cache.username == self.username:
                return cache
        except (OSError, ValidationError):
            pass
        return self._memory.model_copy(deep=True)

    def write(self, cache: Cache):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        temporary = None
        try:
            with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=self.path.parent, delete=False) as handle:
                temporary = Path(handle.name)
                json.dump(cache.model_dump(mode="json"), handle)
                handle.flush()
                os.fsync(handle.fileno())
            os.replace(temporary, self.path)
            self._memory = cache.model_copy(deep=True)
        finally:
            if temporary is not None:
                temporary.unlink(missing_ok=True)

    def fresh(self, cache: Cache) -> bool:
        return cache.timestamp > 0 and 0 <= time.time() - cache.timestamp < CACHE_TTL

    def payload(self, cache: Cache, limit: int = POST_LIMIT, offset: int = 0, media_type: str = "ALL"):
        posts = [p for p in cache.posts if media_type == "ALL" or p.is_video == (media_type == "REEL")]
        return {
            "username": self.username, "profile_url": f"https://www.instagram.com/{self.username}/",
            "cached_at": datetime.fromtimestamp(cache.timestamp, UTC).isoformat() if cache.timestamp else None,
            "posts": [p.public() for p in posts[offset:offset + limit]],
            "stale": not self.fresh(cache),
            "total": len(posts), "has_more": offset + limit < len(posts),
            "next_offset": offset + limit, "collection_limit": self.max_posts,
        }

    def refresh(self, force: bool = False) -> str:
        if not self._lock.acquire(blocking=False):
            return "in_progress"
        try:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            with file_lock(self.path.with_suffix(".lock")) as acquired:
                if not acquired:
                    return "in_progress"
                cache = self.read()
                now = time.time()
                if not force and self.fresh(cache):
                    return "fresh"
                if cache.last_attempt and now - cache.last_attempt < REFRESH_INTERVAL:
                    return "cooldown"
                cache.last_attempt = now
                # Persist BEFORE network access so failures/restarts also respect cooldown.
                self.write(cache)
                try:
                    try:
                        posts = fetch_instaloader(self.username, self.max_posts)
                    except (instaloader.exceptions.ConnectionException, instaloader.exceptions.LoginRequiredException):
                        posts = fetch_fallback(self.username, self.max_posts)
                    if not posts:
                        # Never erase a known-good feed after an empty/challenged response.
                        raise ValueError("Instagram returned no public posts")
                    merged = {post.shortcode: post for post in cache.posts}
                    merged.update({post.shortcode: post for post in posts})
                    cache.posts = sorted(merged.values(), key=lambda post: post.timestamp, reverse=True)[:self.max_posts]
                    cache.timestamp = time.time()
                    self.write(cache)
                    return "updated"
                except Exception as exc:  # upstream errors must never discard the last good cache
                    log.warning("Instagram refresh failed (%s); retaining cached feed", type(exc).__name__)
                    return "unavailable"
        except OSError:
            log.warning("Instagram cache storage unavailable; fetch skipped")
            return "unavailable"
        finally:
            self._lock.release()
