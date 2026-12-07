# Team page

The full team appears directly on `/about#team`, linked from the footer.
The standalone `/team` page uses the same profiles. Edit `frontend/src/data/team.ts`
to fill the owner profile and eight leader slots. Each has name, role, age,
contact, email, bio, linkedin, instagram and photo fields. Leave unknown strings
empty and age null; empty details and links stay hidden. Social links require
full HTTPS URLs. All filled details appear publicly.

Put photos in `frontend/public/team/` and reference `/team/your-file.jpg`.
These are source-file edits, not an admin editor; rebuild and redeploy after
updating profiles. The owner profile uses Akash's supplied contact and social
details, with a bio based on his stated interests.

The edited portrait is `frontend/public/team/owner-portrait.png`. The original
attachment remains unchanged. It was edited with the built-in image_gen tool.

## Portrait prompt

Edit the supplied photograph of the TravelBuddy Tours & Treks owner for his website team profile. Identity-preserve editorial retouch: preserve his exact facial identity, natural skin tone and texture, hairstyle, sunglasses, smile, checked shirt and posture. Create a professional waist-up portrait crop, vertical 4:5 composition, with full head comfortably within frame and face prominent. Keep the real green tea plantation setting, subtly soften the background and reduce haze, balance exposure on his face, natural contrast and restrained warm forest-green color grading to suit a cream-paper and deep-forest travel website. Remove distracting foreground road barrier from the crop if feasible. Photographic, understated and authentic; no suit, no changed face, no plastic skin, no lettering, no logos. Output a finished portrait image.

## Manual checks

Preview `/team` on mobile and desktop in both themes. Fill one profile and check
long text wrapping, photo display, telephone/email links and social links.
