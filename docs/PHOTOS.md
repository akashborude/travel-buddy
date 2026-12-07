# Photos — how to see and manage every picture

> **Admin → Photos** (`/admin/photos`) shows every photo in the app. The public version is **`/gallery`**.

## Where photos appear

| Place | URL | Shows |
|---|---|---|
| **Admin → Photos** | `/admin/photos` | Every photo: upload, filter, assign, set as cover, delete |
| **Public Photo Wall** | `/gallery` | Every photo as polaroids, filter by trek, lightbox |
| Trek page | `/treks/<slug>` | Cover + gallery strip |
| Stories | `/stories` | One polaroid per past batch with a photo count |
| Batch reunion wall | `/stories/<batch-id>` | All photos from that batch |

## Photos that ship with the app
`python -m scripts.seed` creates 10 Sahyadri treks and **60 sample pictures** (covers + past-batch galleries) so no screen is empty. They are **illustrations** (SVG scenes in `frontend/public/seed-photos/`), not photographs — replace them with your own TravelBuddy pictures. Regenerate them with `node frontend/scripts/make-seed-photos.mjs`.

## Uploading your own
1. Open `/admin/photos`.
2. In **"Add these photos to"** pick a batch, or leave it on **Photo library only** and assign later.
3. **Choose photos** or drag a folder onto the dashed box. JPG, PNG, WEBP, GIF, HEIC, MP4/MOV — up to 10 MB each.

| Button | Effect |
|---|---|
| ⭐ Set as trek cover | Headline image on cards, trek page and map |
| 📋 Copy URL | Copies the direct image link |
| ↗ Open | Full-size original |
| 🗑 Delete | Removes it everywhere; clears the cover if it was one |
| Batch dropdown | Move the photo to another batch |

The **Unassigned** filter finds photos not yet linked to anything. **Add a photo by URL** registers an image hosted elsewhere.

## Where files are stored

| Mode | When | Files |
|---|---|---|
| **Local** | `CLOUDINARY_*` empty | `backend/media/…`, served at `/media/…` — development only |
| **Cloudinary** | all three `CLOUDINARY_*` set | your Cloudinary account — **use in production** |

While in local mode the Photos page shows an amber **Development storage** banner. **Set up Cloudinary before going live** — Render's free plan erases the disk on every deploy, which would delete local photos.

Cloudinary's free plan gives 25 credits/month (1 credit ≈ 1 GB storage, or 1 GB bandwidth, or 1,000 transformations). Resize phone photos to about 2000px before bulk uploads and you'll stay well within it. Check usage monthly in the Cloudinary dashboard — the free plan has no pay-as-you-go option.

## Troubleshooting

| Problem | Fix |
|---|---|
| Photos page empty on a fresh install | `python -m scripts.seed` (or `--photos`) |
| "only JPG, PNG…" | Unsupported type — convert RAW/TIFF/PDF first |
| Size error | Over `MAX_UPLOAD_MB` (10 MB) — resize |
| Photos vanished after deploy | You were on local storage in production — configure Cloudinary, re-upload |
| "Cloudinary rejected the upload" | Wrong keys or credits used up |
| Set-as-cover greyed out | Assign the photo to a batch first |
