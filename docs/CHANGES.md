# Changed files, version 4 to version 5

**Removed on this branch only:** `map-part0.txt` to `map-part5.txt` (still in `main` and in the history).
**Rewritten:** `index.html`, `README.md`.
**New:** `src/`, `styles/`, `data/`, `fonts/`, `images/`, `models/`, `tools/`, `docs/`, `_headers`, `404.html`.
The version 4 project folder on your computer was not changed.

Full list: `git diff --stat main v5-dev`.

**Kept from version 4:** all shapes and coordinates, 42 landmarks and views, 25 bridges with sources, 17 photo-checked junctions with Before/After, 2,798 yellow boxes, 207 median runs, the ITC campus, and links such as `#techno`, `#median-12` and `#box-…`.

**Fixed:** the click action for the Koh Pich area, which version 4 overwrote by mistake. All place names on the map are now clickable.
**Changed look:** the camera has real perspective, so distant buildings look smaller. Version 4 had none.
