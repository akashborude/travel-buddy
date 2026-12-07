"""Import detailed Google review data into the backend and homepage collections."""

import json
import re
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "place-link-detailed-reviews.json"
BACKEND_OUTPUT = ROOT / "backend/app/data/google_reviews.json"
FRONTEND_OUTPUT = ROOT / "frontend/src/data/googleReviews.json"
FEATURED_REVIEW_COUNT = 15


def image_urls(review):
    photos = review.get("review_photos")
    if not isinstance(photos, list):
        return []
    return [
        photo["url"]
        for photo in photos
        if isinstance(photo, dict) and isinstance(photo.get("url"), str) and photo["url"].strip()
    ]


def main():
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else SOURCE
    raw_reviews = json.loads(source.read_text(encoding="utf-8"))
    if not isinstance(raw_reviews, list):
        raise ValueError("The detailed review export must contain a JSON array")

    reviews = []
    for source_index, review in enumerate(raw_reviews, start=1):
        if not isinstance(review, dict):
            raise ValueError(f"Review entry {source_index} must be a JSON object")
        raw_body = review.get("review_text")
        if not isinstance(raw_body, str) or not raw_body.strip():
            continue
        body = re.sub(r"<br\s*/?>", "\n", raw_body.strip(), flags=re.IGNORECASE)

        published = review.get("published_at_date")
        if not isinstance(published, str) or not published.strip():
            raise ValueError(f"Review entry {source_index} is missing its publication date")
        review_date = datetime.fromisoformat(published).date().isoformat()
        try:
            rating = int(review["rating"])
        except (KeyError, TypeError, ValueError) as error:
            raise ValueError(f"Review entry {source_index} has an invalid rating") from error
        if rating < 1 or rating > 5:
            raise ValueError(f"Review entry {source_index} has an invalid rating")

        reviews.append({
            "id": str(source_index),
            "author": review.get("name") or None,
            "avatar_link": review.get("avatar_link") or "",
            "author_url": review.get("reviewer_profile") or "",
            "rating": rating,
            "date": review_date,
            "body": body,
            "source_url": review.get("review_link") or "",
            "photos": image_urls(review),
        })

    if not reviews:
        raise ValueError("The detailed review export contains no written reviews")

    dates = [review["date"] for review in reviews]
    average = round(sum(review["rating"] for review in reviews) / len(reviews), 2)
    place_id = raw_reviews[0].get("place_id") if raw_reviews else ""
    source_url = f"https://www.google.com/maps/place/?q=place_id:{place_id}" if place_id else ""

    backend_collection = {
        "source_file": source.name,
        "source_total": len(raw_reviews),
        "excluded_empty": len(raw_reviews) - len(reviews),
        "reviews": reviews,
    }
    featured_reviews = sorted(
        reviews,
        key=lambda review: (review["date"], int(review["id"])),
        reverse=True,
    )[:FEATURED_REVIEW_COUNT]
    homepage_collection = {
        "sourceFile": source.name,
        "sourceUrl": source_url,
        "count": len(reviews),
        "average": average,
        "fromDate": min(dates),
        "toDate": max(dates),
        "reviews": [
            {
                "id": review["id"],
                "author": review["author"],
                "authorPhoto": review["avatar_link"],
                "rating": review["rating"],
                "date": review["date"],
                "body": review["body"],
                "sourceUrl": review["source_url"],
                "photos": review["photos"],
            }
            for review in featured_reviews
        ],
    }

    BACKEND_OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    FRONTEND_OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    BACKEND_OUTPUT.write_text(
        json.dumps(backend_collection, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    FRONTEND_OUTPUT.write_text(
        json.dumps(homepage_collection, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(
        f"Imported {len(reviews)} written reviews; excluded "
        f"{len(raw_reviews) - len(reviews)} empty reviews; average {average}/5."
    )


if __name__ == "__main__":
    main()
