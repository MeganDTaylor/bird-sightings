# Megan's Bird Sightings

A photo site published with GitHub Pages. No build step: the pages read `data/sightings.json`.

## Adding a sighting

1. Add or update an entry in `data/sightings.json`. A bird seen again gets another item in `sightings`, not a second entry. Keep birds in the order they should appear: taxonomic order, then family.
2. Run `python3 tools/make_photos.py FOLDER` with the folder of originals. It needs Pillow (`pip install pillow`). It writes the web copies, adds the "© Megan Taylor" watermark and leaves out camera and location data.
3. Commit and push.

`number` is the life list number, or `null` if it has not been filled in. Keep originals out of this repository, and don't add photos of people.
