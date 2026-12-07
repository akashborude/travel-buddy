from app.services import reviews as service


async def test_import_excludes_null_and_recomputes_statistics(client):
    body = (await client.get("/api/reviews?limit=50")).json()
    assert body["total"] == 429
    assert body["excluded_empty"] == 81
    assert body["source_total"] == 510
    assert body["collection_stats"]["average"] == 4.87
    assert body["collection_stats"]["ratings"] == {"1": 3, "2": 1, "3": 2, "4": 38, "5": 385}
    assert all(r["body"].strip() for r in body["reviews"])
    assert len(body["reviews"]) == 50
    anurag = next(r for r in service.dataset()["reviews"] if r["author"] == "Anurag Kamble")
    assert anurag["avatar_link"]
    assert anurag["photos"]


async def test_filters_sort_and_all_pages(client):
    low = (await client.get("/api/reviews?rating=2")).json()
    assert low["total"] == 1 and low["reviews"][0]["rating"] == 2
    photos = (await client.get("/api/reviews?photos_only=true")).json()
    assert photos["total"] == 122 and all(r["photos"] for r in photos["reviews"])
    search = (await client.get("/api/reviews?q=jivdhan&sort=oldest")).json()
    assert search["total"] > 0
    assert all("jivdhan" in r["body"].lower() for r in search["reviews"])
    ids = []
    for offset in range(0, 429, 50):
        page = (await client.get(f"/api/reviews?offset={offset}&limit=50")).json()
        ids.extend(r["id"] for r in page["reviews"])
    assert len(ids) == len(set(ids)) == 429
    assert (await client.get("/api/reviews?date_from=2026-01-01&date_to=2025-01-01")).status_code == 422
    assert (await client.get("/api/reviews?rating=7")).status_code == 422
