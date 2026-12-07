import threading
import time
from datetime import UTC, datetime
from unittest.mock import Mock

import instaloader
import pytest

import instagram_service as ig
from app.api import instagram


def post(shortcode="ABC", video=False):
    return ig.Post(
        shortcode=shortcode, is_video=video, caption="On the trail",
        timestamp=datetime(2025 if shortcode == "OLD" else 2026, 1, 1, tzinfo=UTC),
    )


def test_scraper_stops_when_query_budget_is_exhausted():
    controller = ig.NoRateLimitWait(Mock())
    controller.deadline = 0
    with pytest.raises(instaloader.exceptions.ConnectionException):
        controller.wait_before_query("other")


@pytest.fixture
def service(tmp_path, monkeypatch):
    service = ig.InstagramService("travelbuddy.pune", tmp_path / "instagram_cache.json")
    monkeypatch.setattr(instagram, "service", service)
    return service


async def test_fresh_cache_never_fetches_and_limits(client, service, monkeypatch):
    service.write(ig.Cache(username=service.username, timestamp=time.time(), posts=[post(), post("DEF", True)]))
    fetch = Mock(side_effect=AssertionError("must not fetch"))
    monkeypatch.setattr(ig, "fetch_instaloader", fetch)
    response = await client.get("/api/instagram/feed?limit=1")
    assert response.status_code == 200
    assert len(response.json()["posts"]) == 1
    assert response.json()["posts"][0]["embed_url"] == "https://www.instagram.com/p/ABC/embed/"
    assert response.json()["stale"] is False
    fetch.assert_not_called()
    assert (await client.get("/api/instagram/feed?limit=100")).status_code == 422


async def test_expired_response_is_stale_and_background_updates(client, service, monkeypatch):
    service.write(ig.Cache(username=service.username, timestamp=time.time() - ig.CACHE_TTL - 1, posts=[post("OLD")]))
    monkeypatch.setattr(ig, "fetch_instaloader", lambda username, limit: [post("NEW", True)])
    response = await client.get("/api/instagram/feed")
    assert response.json()["posts"][0]["shortcode"] == "OLD"
    assert response.json()["stale"] is True
    assert service.read().posts[0].shortcode == "NEW"
    fresh = (await client.get("/api/instagram/feed")).json()
    assert fresh["posts"][0]["media_type"] == "REEL"
    assert fresh["posts"][0]["permalink"] == "https://www.instagram.com/reel/NEW/"


async def test_cold_cache_fallback_and_schema(client, service, monkeypatch):
    monkeypatch.setattr(ig, "fetch_instaloader", Mock(side_effect=instaloader.exceptions.TooManyRequestsException("429")))
    fallback = Mock(return_value=[post("REEL", True)])
    monkeypatch.setattr(ig, "fetch_fallback", fallback)
    body = (await client.get("/api/instagram/feed")).json()
    assert body["cached_at"]
    assert body["posts"][0]["embed_url"] == "https://www.instagram.com/reel/REEL/embed/"
    assert body["posts"][0]["timestamp"].endswith("Z")
    fallback.assert_called_once_with("travelbuddy.pune", 90)


def test_failed_refresh_keeps_stale_cache_and_persists_cooldown(service, monkeypatch):
    timestamp = time.time() - ig.CACHE_TTL - 1
    service.write(ig.Cache(username=service.username, timestamp=timestamp, posts=[post("OLD")]))
    fetch = Mock(side_effect=instaloader.exceptions.ConnectionException("rate limited"))
    monkeypatch.setattr(ig, "fetch_instaloader", fetch)
    monkeypatch.setattr(ig, "fetch_fallback", Mock(side_effect=ValueError("login wall")))
    assert service.refresh() == "unavailable"
    other_worker = ig.InstagramService(service.username, service.path)
    assert other_worker.read().timestamp == timestamp
    assert other_worker.read().posts[0].shortcode == "OLD"
    assert other_worker.refresh(force=True) == "cooldown"
    fetch.assert_called_once()


async def test_cold_failure_is_safe_empty_feed(client, service, monkeypatch):
    monkeypatch.setattr(ig, "fetch_instaloader", Mock(side_effect=RuntimeError("unavailable")))
    body = (await client.get("/api/instagram/feed")).json()
    assert body["posts"] == [] and body["cached_at"] is None
    assert body["profile_url"] == "https://www.instagram.com/travelbuddy.pune/"


async def test_refresh_requires_admin_and_respects_five_minutes(client, admin_client, service, monkeypatch):
    fetch = Mock(return_value=[post()])
    monkeypatch.setattr(ig, "fetch_instaloader", fetch)
    assert (await client.post("/api/instagram/refresh")).status_code == 401
    assert (await admin_client.post("/api/instagram/refresh")).json()["refresh_status"] == "updated"
    assert (await admin_client.post("/api/instagram/refresh")).json()["refresh_status"] == "cooldown"
    cache = service.read()
    cache.last_attempt -= 301
    service.write(cache)
    assert (await admin_client.post("/api/instagram/refresh")).json()["refresh_status"] == "updated"
    assert fetch.call_count == 2


def test_corrupt_cache_and_empty_upstream(service, monkeypatch):
    service.path.write_text("broken json", encoding="utf-8")
    monkeypatch.setattr(ig, "fetch_instaloader", lambda username, limit: [post()])
    assert service.refresh() == "updated"
    cache = service.read()
    cache.last_attempt -= 301
    service.write(cache)
    monkeypatch.setattr(ig, "fetch_instaloader", lambda username, limit: [])
    assert service.refresh(force=True) == "unavailable"
    assert service.read().posts[0].shortcode == "ABC"


def test_parallel_workers_only_fetch_once(service, monkeypatch):
    started, release = threading.Event(), threading.Event()

    def fetch(username, limit):
        started.set()
        assert release.wait(5)
        return [post()]

    monkeypatch.setattr(ig, "fetch_instaloader", fetch)
    worker = threading.Thread(target=service.refresh)
    worker.start()
    try:
        assert started.wait(5)
        assert service.refresh() == "in_progress"
        second = ig.InstagramService(service.username, service.path)
        assert second.refresh() == "in_progress"
    finally:
        release.set()
        worker.join(5)
    assert service.read().posts


def test_fallback_parses_actual_timeline_shape(monkeypatch):
    get = Mock(return_value=Mock(json=lambda: {"data": {"user": {"edge_owner_to_timeline_media": {"edges": [
        {"node": {"shortcode": "XYZ", "is_video": True, "taken_at_timestamp": 1700000000,
                  "edge_media_to_caption": {"edges": [{"node": {"text": "A new trail"}}]}}},
    ]}}}}))
    monkeypatch.setattr(ig.requests, "get", get)
    result = ig.fetch_fallback("travelbuddy.pune")
    assert result[0].caption == "A new trail"
    assert result[0].is_video
    assert get.call_args.kwargs["params"] == {"username": "travelbuddy.pune"}
    assert get.call_args.kwargs["timeout"] == (5, 10)


async def test_pagination_filters_entire_cache_without_refetch(client, service, monkeypatch):
    service.write(ig.Cache(username=service.username, timestamp=time.time(), posts=[post(f"P{i}", i % 2 == 0) for i in range(25)]))
    fetch = Mock(side_effect=AssertionError("must not fetch"))
    monkeypatch.setattr(ig, "fetch_instaloader", fetch)
    first = (await client.get("/api/instagram/feed?media_type=REEL&limit=9")).json()
    assert len(first["posts"]) == 9 and first["total"] == 13 and first["has_more"]
    second = (await client.get("/api/instagram/feed?media_type=REEL&limit=9&offset=9")).json()
    assert len(second["posts"]) == 4 and not second["has_more"]
    assert all(p["is_video"] for p in second["posts"])
    fetch.assert_not_called()
