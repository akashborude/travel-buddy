"""Seed sample Sahyadri treks, batches and photos so the site isn't empty on day one.

Safe to re-run (skips treks whose slug already exists).

    python -m scripts.seed          # treks + batches + sample photos
    python -m scripts.seed --photos # only (re)attach sample photos to existing treks

Most sample gallery images are illustrations in frontend/public/seed-photos/.
Kalu uses the single photographic cover preview in frontend/public/trek-covers/.
Replace sample galleries with your own TravelBuddy pictures from Admin -> Photos.
"""

import argparse
import asyncio
from datetime import timedelta

from sqlalchemy import select

from app.core.db import SessionLocal, engine
from app.core.timeutil import today_ist
from app.models import Batch, Experience, Media, Trek
from app.services.coupons import ensure_default_coupons

PHOTO = "/seed-photos/{}.svg"
PICKUPS = ["Pune - Shivajinagar", "Pune - Wakad", "Mumbai - Dadar", "Thane"]
CARRY = ["2 litres of water", "Raincoat / poncho", "Trekking shoes with good grip", "Snacks & energy bars",
         "ID proof", "Small first-aid kit"]
INCLUDED = ["Travel by private bus from Pune/Mumbai", "Breakfast & lunch", "Experienced trek leaders",
            "Forest/entry fees", "First-aid support"]
EXCLUDED = ["Personal expenses", "Anything not mentioned in inclusions"]

# Photos used for every past batch gallery (so the Stories page and Photo Wall have content).
GALLERY = ["group-ridge", "trail-steps", "monsoon-valley", "ghat-road", "forest-stream", "summit-clouds"]


def _stops(*s: tuple[str, str, int]) -> list[dict]:
    return [dict(label=label, time=t, altitude_m=alt) for label, t, alt in s]


TREKS = [
    dict(slug="aadrai-jungle-trek", title="Aadrai Jungle Trek", category="forest", difficulty="moderate", duration_label="1 Day",
         region="Junnar, Pune", base_price=1299, max_altitude_m=1100, lat=19.35813, lng=73.78973, is_featured=True,
         cover_url=PHOTO.format("jungle-trail"), tagline="Misty forests, stream crossings and hidden waterfalls",
         description="A monsoon favourite: walk through dense Sahyadri jungle, cross streams and reach waterfalls tucked inside the valley.",
         highlights=["Lush jungle trail", "Multiple waterfalls", "Monsoon magic"],
         itinerary=_stops(("Base village", "07:30", 650), ("Forest trail", "09:00", 850), ("Waterfall point", "11:00", 1050),
                          ("Return to base", "15:00", 650))),
    dict(slug="bhimashankar-to-bhorgiri", title="Bhimashankar to Bhorgiri Trek", category="forest", difficulty="moderate",
         duration_label="1 Day", region="Bhimashankar, Pune", base_price=1499, max_altitude_m=1030, lat=19.0496, lng=73.5684,
         is_featured=True, cover_url=PHOTO.format("forest-stream"), tagline="Ancient forest, spiritual vibes and the Bhorgiri caves",
         description="Trek through the Bhimashankar wildlife sanctuary forest from the jyotirlinga temple to the village of Bhorgiri.",
         highlights=["Bhimashankar temple", "Sanctuary forest", "Bhorgiri caves"],
         itinerary=_stops(("Bhimashankar temple", "08:00", 1000), ("Forest descent", "10:00", 800), ("Bhorgiri caves", "12:30", 650),
                          ("Bhorgiri village", "14:00", 600))),
    dict(slug="kalu-waterfall-trek", title="Kalu Waterfall Trek", category="waterfall", difficulty="moderate", duration_label="1 Day",
         region="Malshej Ghat", base_price=1299, max_altitude_m=750, lat=19.3333, lng=73.7833, is_featured=True,
         cover_url="/trek-covers/kalu-waterfall-v1.jpg", tagline="Chase one of the tallest waterfalls in the Sahyadri",
         description="Walk along the valley floor and boulder-hop to the base of the giant Kalu waterfall.",
         highlights=["Huge waterfall", "Valley walk", "Monsoon greens"],
         itinerary=_stops(("Khireshwar base", "08:00", 500), ("Valley trail", "09:30", 600), ("Kalu waterfall", "11:30", 750),
                          ("Return", "15:00", 500))),
    dict(slug="harishchandragad-fort-trek", title="Harishchandragad Fort Trek", category="fort", difficulty="difficult",
         duration_label="1 Day", region="Ahilyanagar", base_price=1299, max_altitude_m=1424, lat=19.3882, lng=73.7759,
         cover_url=PHOTO.format("fort-sunrise"), tagline="Konkan Kada, Kedareshwar cave and the clouds",
         description="One of the most loved forts in Maharashtra, famous for the overhanging Konkan Kada cliff.",
         highlights=["Konkan Kada", "Kedareshwar cave", "Taramati peak"],
         itinerary=_stops(("Pachnai base", "07:00", 850), ("Ridge trail", "09:00", 1150), ("Konkan Kada", "11:00", 1250),
                          ("Taramati peak", "12:30", 1424), ("Return", "16:00", 850))),
    dict(slug="kalsubai-peak-trek", title="Kalsubai Peak Trek", category="hill", difficulty="moderate", duration_label="1 Day",
         region="Bari, Ahilyanagar", base_price=1299, max_altitude_m=1646, lat=19.6011, lng=73.7092,
         cover_url=PHOTO.format("summit-clouds"), tagline="Stand on the highest point of Maharashtra",
         description="Ladders, ridges and a summit temple on Maharashtra's highest peak.",
         highlights=["Highest peak in Maharashtra", "Iron ladders", "Sunrise views"],
         itinerary=_stops(("Bari village", "06:30", 650), ("First ladder", "08:00", 1000), ("Summit temple", "10:30", 1646),
                          ("Return", "14:00", 650))),
    dict(slug="andharban-jungle-trek", title="Andharban Jungle Trek", category="forest", difficulty="easy", duration_label="1 Day",
         region="Tamhini, Pune", base_price=1499, max_altitude_m=650, lat=18.5097, lng=73.4252,
         cover_url=PHOTO.format("trail-steps"), tagline="The 'dark forest' trail along the Tamhini plateau",
         description="A mostly downhill jungle walk with valley views, streams and waterfalls.",
         highlights=["Dense forest", "Valley views", "Streams"],
         itinerary=_stops(("Pimpri village", "08:30", 650), ("Forest trail", "10:00", 550), ("Valley viewpoint", "12:00", 450),
                          ("Hirdi village", "15:00", 150))),
    dict(slug="ratangad-fort-trek", title="Ratangad Fort Trek", category="fort", difficulty="moderate", duration_label="1 Day",
         region="Bhandardara", base_price=1299, max_altitude_m=1297, lat=19.5002, lng=73.7022,
         cover_url=PHOTO.format("monsoon-valley"), tagline="The jewel fort with the natural rock window",
         description="Climb to Nedhe, the natural rock window, with views of Bhandardara and the Sahyadri range.",
         highlights=["Nedhe rock window", "Amruteshwar temple", "Flower season"],
         itinerary=_stops(("Ratanwadi", "08:00", 650), ("Ladders", "10:00", 1100), ("Nedhe", "11:30", 1297), ("Return", "15:30", 650))),
    dict(slug="vasota-trek-and-camping", title="Vasota Trekking & Camping", category="camping", difficulty="moderate",
         duration_label="2 Days 1 Night", region="Satara", base_price=2999, max_altitude_m=1171, lat=17.6633, lng=73.6969,
         cover_url=PHOTO.format("camp-night"), tagline="Boat ride, jungle fort and a night under the stars",
         description="Boat across Shivsagar lake, trek the forest fort of Vasota and camp by the water.",
         highlights=["Boat ride", "Jungle fort", "Lakeside camping"],
         itinerary=_stops(("Bamnoli jetty", "08:00", 650), ("Forest climb", "11:00", 900), ("Vasota fort", "13:00", 1171),
                          ("Lakeside camp", "18:00", 650))),
    dict(slug="kaas-plateau-trip", title="Kaas Plateau Flower Trip", category="hill", difficulty="easy", duration_label="1 Day",
         region="Satara", base_price=1499, max_altitude_m=1200, lat=17.7251, lng=73.8253,
         cover_url=PHOTO.format("flower-plateau"), tagline="Maharashtra's valley of flowers in bloom",
         description="A UNESCO site that turns into a carpet of wildflowers for a few weeks every monsoon.",
         highlights=["Wildflower carpet", "Kaas lake", "Easy walking"],
         itinerary=_stops(("Kaas gate", "09:00", 1150), ("Flower plateau", "10:30", 1200), ("Kaas lake", "13:00", 1130),
                          ("Return", "16:00", 1150))),
    dict(slug="diveagar-beach-trip", title="Diveagar One Day Beach Trip", category="beach", difficulty="easy", duration_label="1 Day",
         region="Raigad, Konkan", base_price=999, max_altitude_m=20, lat=18.192, lng=72.9789,
         cover_url=PHOTO.format("coast-beach"), tagline="Soft sand, sunsets and Konkan food",
         description="A relaxed Konkan beach day: water sports, local seafood and a long sunset walk.",
         highlights=["Clean beach", "Water sports", "Konkan food"],
         itinerary=_stops(("Reach Diveagar", "09:00", 10), ("Beach time", "10:00", 5), ("Suvarna Ganesh temple", "14:00", 15),
                          ("Sunset point", "18:00", 5))),
]


async def attach_photos(db, trek: Trek, past_batch: Batch | None) -> int:
    """Fill a trek's past batch gallery with sample images (skipped if it already has photos)."""
    added = 0
    if past_batch is not None:
        existing = await db.scalar(select(Media.id).where(Media.batch_id == past_batch.id))
        if existing is None:
            for i, name in enumerate(GALLERY):
                db.add(Media(batch_id=past_batch.id, url=PHOTO.format(name), public_id="", kind="image",
                             caption=f"{trek.title} - sample photo {i + 1}", width=1200, height=800))
                added += 1
    return added


async def seed(photos_only: bool = False) -> None:
    today = today_ist()
    async with SessionLocal() as db:
        if photos_only:
            treks = list((await db.execute(select(Trek))).scalars().all())
            total = 0
            for trek in treks:
                last = await db.scalar(
                    select(Batch).where(Batch.trek_id == trek.id, Batch.end_date < today).order_by(Batch.start_date.desc())
                )
                total += await attach_photos(db, trek, last)
            await db.commit()
            await engine.dispose()
            print(f"Attached {total} sample photo(s).")
            return

        existing = set((await db.execute(select(Trek.slug))).scalars().all())
        created = photos = 0
        for i, data in enumerate(TREKS):
            if data["slug"] in existing:
                continue
            trek = Trek(start_point="Pune", inclusions=INCLUDED, exclusions=EXCLUDED, things_to_carry=CARRY, **data)
            nights = 1 if "Night" in data["duration_label"] else 0
            for offset in (6 + i % 3, 13 + i % 3, 27):
                start = today + timedelta(days=offset)
                trek.batches.append(Batch(start_date=start, end_date=start + timedelta(days=nights),
                                          price=data["base_price"], total_seats=40, pickup_points=PICKUPS))
            past_start = today - timedelta(days=20 + i)
            past = Batch(start_date=past_start, end_date=past_start + timedelta(days=nights), price=data["base_price"],
                         total_seats=40, pickup_points=PICKUPS)
            trek.batches.append(past)
            db.add(trek)
            await db.flush()
            db.add(Experience(trek_id=trek.id, batch_id=past.id, name="Sample Trekker", rating=5, approved=True,
                              body=f"Loved every bit of {data['title']}! Great leaders, great people, great views."))
            photos += await attach_photos(db, trek, past)
            created += 1
        await db.commit()
        await ensure_default_coupons(db)
    await engine.dispose()
    print(f"Seed complete: {created} trek(s) and {photos} sample photo(s) created.")
    if created:
        print("Sample images are illustrations - replace them with your own pictures in Admin -> Photos.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed sample treks and photos")
    parser.add_argument("--photos", action="store_true", help="only attach sample photos to existing treks")
    asyncio.run(seed(parser.parse_args().photos))
