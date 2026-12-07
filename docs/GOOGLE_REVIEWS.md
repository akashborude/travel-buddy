# Google Reviews

`/reviews` replaces the Stories navigation tab. `/stories` redirects there;
individual batch stories keep their old URLs, and the archive is at `/past-trips`.

## Imported data

Source: `place-link-detailed-reviews.json`, supplied by the owner.
510 source entries, 429 non-empty written reviews, 81 null/empty entries excluded.
Included ratings: 385 five-star, 38 four-star, two three-star, one two-star, and
three one-star. Recalculated average: 4.87/5. 122 written reviews have supplied
photo URLs. These statistics describe
only the imported written-review collection, not Google's live overall rating.

Author names, profile photos, reviewer profiles, review photos, dates, ratings,
review text and source links are imported from the supplied JSON. If a future
entry has no author name, it is displayed as “Google reviewer”. Google image
URLs may expire.

Run `python scripts/import_detailed_google_reviews.py` to regenerate the
normalised API source and the homepage's 15 newest written-review highlights.
The API source is `backend/app/data/google_reviews.json`; homepage content is
`frontend/src/data/googleReviews.json`. Empty and null review text is excluded
from both. `scripts/import_google_reviews.py` handles an older Excel format and
is unrelated to this import.

## API

- GET `/api/reviews`: q, rating (1–5), photos_only, date_from, date_to,
  sort (newest, oldest, highest, lowest, longest), offset, limit (1–50).
  Returns filtered/paginated records, totals and calculated statistics.

## Checks

Preview search, rating/date/photo filters, sorting and all pages at 390px and
desktop sizes in both themes. Open review photos and attribution links, and
confirm filtering and pagination work as expected.
