# TravelBuddy cover style — single-image preview

Current preview: **Kalu Waterfall**, `/trek-covers/kalu-waterfall-v1.jpg`.
Only this trek has been switched to the new style. Finalise this preview before
applying it to the rest of the catalogue.

## Design direction

Photo-first, inviting destination imagery that fits the existing cream Polaroid
cards, forest-green headings and mustard accents. Select a compelling real scene:
lush summit views, low clouds, strong waterfalls, flower carpets, open beaches,
or snowy peaks for Himalayan trips. Avoid flat, dry roadside views when a stronger
destination photograph is available. Keep the location and season truthful.

Use a full-bleed 4:3 landscape image. Keep the main subject inside the central 70%
so square thumbnails still work. No baked-in dates, prices, review stars, contact
details or logos: the live website card provides those details and branding.

## Reusable prompt

Attach a high-resolution photograph of the actual destination and paste this
prompt. Replace only the bracketed fields. For stronger consistency, also attach
the approved Kalu cover as a colour/style reference, clearly labelled as such.

```text
Use case: lighting-weather / editorial photo finishing.
Asset: TravelBuddy Tours & Treks website cover, Monsoon Journal style.
Destination: [TREK NAME].
Input image 1: the destination photograph to edit.
Input image 2, if supplied: approved TravelBuddy colour/style reference only.

Create one polished, photorealistic travel cover that makes the viewer want to
visit. Emphasize [THE PHOTO'S REAL HIGHLIGHT: green summit, sea of clouds,
waterfall, wildflowers, snowy mountain or beach].

Use landscape 4:3 framing, at least 1440 pixels wide, full bleed. Keep the main
landmark inside the central 70% so it also survives square/mobile crops.
Choose a strong foreground-to-background composition with natural depth.

Apply consistent editorial finishing: natural forest-green shadows, soft warm
cream highlights, restrained golden warmth, realistic blue water and sky,
clear but gentle contrast and visible shadow detail. Preserve real textures.
Lift dull exposure without neon greens, crushed blacks, HDR halos or excessive
saturation. Keep natural snow white and waterfall detail visible.

Preserve the actual terrain, rock formations, waterfall layout, mountain
silhouettes, buildings, people and season. Change only crop, exposure, white
balance and gentle colour treatment. Do not replace the sky, invent clouds,
increase waterfall volume, add snow or vegetation, or fabricate landmarks.
If the source is unsuitable, ask for a stronger source instead of inventing it.

No text, logo, dates, prices, phone numbers, review stars, decorative borders
or new watermark. The website's cream Polaroid frame and live text provide
the branding. Return one finished image, not a collage or poster mockup.
```

## Preview source and license

- Original: [Kalu Waterfall by Daksh121](https://commons.wikimedia.org/wiki/File:Kalu_Waterfall.jpg).
- License: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- Original resolution: 3024 × 4032; downloaded Wikimedia HD version: 1280 × 1707.
- Generated edit: 1448 × 1086, using the built-in image-generation tool.
- Changes: AI-assisted colour/exposure and landscape framing; JPEG encoding for
  web delivery. This is an edited destination photograph, not a TravelBuddy batch
  documentary photograph. The adapted cover is distributed under CC BY-SA 4.0.
- Source and license credit appear beneath the Kalu detail-page gallery.
- File: `frontend/public/trek-covers/kalu-waterfall-v1.jpg`.

## Apply or undo on an existing database

From `backend`, using its virtual environment:

```powershell
python -m scripts.apply_cover_preview
python -m scripts.apply_cover_preview --restore
```

The script only replaces Kalu's known sample illustration (or restores it from
this preview). It preserves custom covers and all other treks. Repeating it is
safe. Fresh seeds use the preview for Kalu; the remaining sample covers stay as-is.

## Review before rolling out

Open `/treks/kalu-waterfall-trek` and its card on Home and `/treks`. Check the
waterfall framing at mobile width, green colour intensity, light/dark UI fit,
and whether this photo-first treatment is the preferred direction. After the
style is approved, apply the same prompt to the remaining destination photos.
