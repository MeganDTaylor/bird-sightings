# Megan's Bird Sightings

A photo site published with GitHub Pages. No build step: the pages read `data/sightings.json`.

## Adding a sighting

1. Add or update an entry in `data/sightings.json`. A bird seen again gets another item in `sightings`, not a second entry. Give each new photo its `place`, `state` and `date`. Keep birds in the order they should appear: taxonomic order, then family.
2. Run `python3 tools/make_photos.py FOLDER` with the folder of originals. It needs Pillow (`pip install pillow`). It writes the web copies, adds the "© Megan Taylor" watermark and leaves out camera and location data.
3. Commit and push.

Every photo on the wall is the same size. The newest come first. `order` and `family` drive the type menu; the common names and their sequence are in `data/groups.json`, so add any new order or family there. The opening photo is the `site-hero` entry. If a bird is added from a new state, update "nine states" in `index.html`.

`number` is the life list number, or `null` if it has not been filled in. Keep originals out of this repository, and don't add photos of people.

Each bird's `photos` are shown in order, so the first one is its picture on the wall. Files ending in `-g1`, `-g2` and so on came from the earlier Google Site. Every photo has its own `place`, `state` and `date` (from the camera), and that is what the site shows and filters by. `sightings` is the bird's life list record, used for "First seen", the map and birds with no photo. `videos` holds YouTube IDs; they play in the photo viewer after the photos. Only `nature` entries use `group`.

"First seen" is the earliest date among a bird's `sightings` and `photos`, so keep `sightings` in step with the life list spreadsheet.

## The map

`data/places.json` gives the middle of each park or town. Every new `place` needs a line there with the same `place` and `state` as in `sightings.json`, or it won't get a pin. Use parks and towns only, never a home or street address. The map uses Leaflet and Leaflet.markercluster (in `vendor/leaflet`) with OpenStreetMap tiles.

Browsers keep old files for a while. When `style.css` or `app.js` changes, raise the `?v=` number on both in `index.html`. When replacing a photo, give it a new file name.
