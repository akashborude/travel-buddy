"""Photo library: upload (local storage), listing, assigning, covers and deletion."""

from pathlib import Path

from app.core.config import settings
from tests.conftest import make_png, order_payload


def upload_files(*names: str) -> list[tuple[str, tuple[str, bytes, str]]]:
    return [("files", (n, make_png(), "image/png")) for n in names]


async def test_storage_mode_is_local_without_cloudinary(admin_client):
    body = (await admin_client.get("/api/admin/storage")).json()
    assert body["mode"] == "local"
    assert "lost if the server is redeployed" in body["warning"]


async def test_upload_requires_admin(client):
    assert (await client.post("/api/admin/media/upload", files=upload_files("a.png"))).status_code == 401


async def test_upload_stores_file_and_reads_dimensions(admin_client, past_batch):
    _, batch = past_batch
    r = await admin_client.post("/api/admin/media/upload", data={"batch_id": batch["id"]}, files=upload_files("Trek Photo!.png", "b.png"))
    assert r.status_code == 201, r.text
    items = r.json()
    assert len(items) == 2
    first = items[0]
    assert first["url"].startswith("/media/travelbuddy/batches/")
    assert first["width"] == 8 and first["height"] == 8
    assert first["batch_id"] == batch["id"]
    assert first["trek_title"] == "Aadrai Jungle Trek"
    assert first["batch_label"]
    stored = settings.local_media_path / first["public_id"].removeprefix("local:")
    assert stored.exists() and stored.stat().st_size > 0
    assert "trek-photo-" in stored.name and " " not in stored.name


async def test_upload_rejects_bad_type_and_size(admin_client):
    r = await admin_client.post("/api/admin/media/upload", files=[("files", ("notes.txt", b"hello", "text/plain"))])
    assert r.status_code == 422 and "only JPG" in r.json()["detail"]
    big = b"\x89PNG\r\n\x1a\n" + b"0" * (settings.MAX_UPLOAD_MB * 1024 * 1024 + 10)
    assert (await admin_client.post("/api/admin/media/upload", files=[("files", ("big.png", big, "image/png"))])).status_code == 413


async def test_library_listing_filters(admin_client, past_batch):
    _, batch = past_batch
    await admin_client.post("/api/admin/media/upload", data={"batch_id": batch["id"]}, files=upload_files("a.png", "b.png"))
    await admin_client.post("/api/admin/media/upload", files=upload_files("loose.png"))  # unassigned

    page = (await admin_client.get("/api/admin/media")).json()
    assert page["total"] == 3 and page["storage_mode"] == "local"
    assert (await admin_client.get("/api/admin/media?scope=unassigned")).json()["total"] == 1
    assert (await admin_client.get(f"/api/admin/media?batch_id={batch['id']}")).json()["total"] == 2
    assert (await admin_client.get(f"/api/admin/media?trek_id={batch['trek_id']}")).json()["total"] == 2
    paged = (await admin_client.get("/api/admin/media?page_size=2&page=2")).json()
    assert len(paged["items"]) == 1 and paged["page"] == 2


async def test_assign_photo_to_batch(admin_client, past_batch):
    _, batch = past_batch
    media = (await admin_client.post("/api/admin/media/upload", files=upload_files("x.png"))).json()[0]
    assert media["batch_id"] is None
    r = await admin_client.patch(f"/api/admin/media/{media['id']}", json={"batch_id": batch["id"], "caption": "Summit!"})
    assert r.status_code == 200
    assert r.json()["batch_id"] == batch["id"]
    assert r.json()["caption"] == "Summit!"
    assert r.json()["trek_title"] == "Aadrai Jungle Trek"
    assert (await admin_client.patch(f"/api/admin/media/{media['id']}", json={"batch_id": 9999})).status_code == 404


async def test_set_cover_updates_trek_everywhere(admin_client, client, past_batch):
    trek, batch = past_batch
    media = (await admin_client.post("/api/admin/media/upload", data={"batch_id": batch["id"]}, files=upload_files("cover.png"))).json()[0]
    r = await admin_client.post(f"/api/admin/media/{media['id']}/set-cover", json={})
    assert r.status_code == 200 and r.json()["is_cover"] is True
    assert (await client.get(f"/api/treks/{trek['slug']}")).json()["cover_url"] == media["url"]
    assert (await client.get("/api/treks")).json()[0]["cover_url"] == media["url"]


async def test_set_cover_needs_a_trek(admin_client):
    media = (await admin_client.post("/api/admin/media/upload", files=upload_files("loose.png"))).json()[0]
    r = await admin_client.post(f"/api/admin/media/{media['id']}/set-cover", json={})
    assert r.status_code == 422 and "not linked to a trek" in r.json()["detail"]


async def test_delete_removes_file_and_clears_cover(admin_client, client, past_batch):
    trek, batch = past_batch
    media = (await admin_client.post("/api/admin/media/upload", data={"batch_id": batch["id"]}, files=upload_files("c.png"))).json()[0]
    await admin_client.post(f"/api/admin/media/{media['id']}/set-cover", json={})
    path = Path(settings.local_media_path / media["public_id"].removeprefix("local:"))
    assert path.exists()
    assert (await admin_client.delete(f"/api/admin/media/{media['id']}")).status_code == 204
    assert (await admin_client.get("/api/admin/media")).json()["total"] == 0
    assert (await client.get(f"/api/treks/{trek['slug']}")).json()["cover_url"] == ""
    assert not path.exists()


async def test_add_media_by_url(admin_client, past_batch):
    _, batch = past_batch
    r = await admin_client.post("/api/admin/media", json={"url": "https://res.cloudinary.com/demo/image/upload/a.jpg", "batch_id": batch["id"]})
    assert r.status_code == 201 and r.json()["trek_title"] == "Aadrai Jungle Trek"
    assert (await admin_client.post("/api/admin/media", json={"url": "ftp://nope"})).status_code == 422
    assert (await admin_client.post("/api/admin/media", json={"url": "/seed-photos/waterfall.svg"})).status_code == 201


async def test_public_photo_wall(client, admin_client, past_batch):
    trek, batch = past_batch
    await admin_client.post("/api/admin/media/upload", data={"batch_id": batch["id"]}, files=upload_files("a.png", "b.png"))
    wall = (await client.get("/api/gallery")).json()
    assert len(wall) == 2 and wall[0]["trek_slug"] == trek["slug"] and wall[0]["batch_label"]
    assert len((await client.get(f"/api/gallery?trek_slug={trek['slug']}")).json()) == 2
    assert (await client.get("/api/gallery?trek_slug=nope")).status_code == 404
    assert (await client.get("/api/stats")).json()["photos"] == 2
    assert (await admin_client.get("/api/admin/dashboard")).json()["photos"] == 2


async def test_batch_gallery_and_counts(client, admin_client, past_batch):
    trek, batch = past_batch
    await admin_client.post("/api/admin/media/upload", data={"batch_id": batch["id"]}, files=upload_files("a.png"))
    detail = (await client.get(f"/api/batches/{batch['id']}")).json()
    assert detail["photo_count"] == 1 and len(detail["media"]) == 1
    past = (await client.get("/api/batches?when=past")).json()
    assert past[0]["photo_count"] == 1 and past[0]["cover_url"].startswith("/media/")
    assert len((await client.get(f"/api/treks/{trek['slug']}")).json()["gallery"]) == 1


async def test_payment_proof_upload_is_stored(client, admin_client, trek_and_batch):
    _, batch = trek_and_batch
    booking = (await client.post("/api/orders", json=order_payload(batch["id"], pax=1))).json()
    r = await client.post(f"/api/orders/{booking['public_token']}/payment", data={"utr": "123456789012"},
                          files={"proof": ("proof.png", make_png(), "image/png")})
    assert r.status_code == 200
    order = (await admin_client.get("/api/admin/orders")).json()["items"][0]
    assert order["payments"][0]["proof_url"].startswith("/media/travelbuddy/payment-proofs/")
