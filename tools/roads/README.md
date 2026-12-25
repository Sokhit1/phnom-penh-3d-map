# Main road markings

These steps draw the paint of every main street (trunk to tertiary) from its middle line and its measured width.
All sizes, colours and their sources are in `style.json`. Change a number there, then run steps 3 and 4 again.

`WORK` is an empty folder. `SOURCE` is the `data/` folder from commit 0338887, before this work. Run from `tools/`:

1. `node roads/1_dump.mjs WORK SOURCE` writes the asphalt, medians and old paint as the map shows them.
2. `python3 roads/2_streets.py SEGMENTS.pkl WORK` writes the middle lines (Overture Maps, release 2026-12-16.0, © OpenStreetMap contributors).
3. `python3 roads/3_plan.py WORK all` measures widths, counts lanes and plans the new paint, yellow boxes, kerb bumps to close and bends to round. It needs about 6 GB of memory and 4 minutes.
   Then `python3 roads/3_bends.py WORK` cuts the outer corners of the bends out of the asphalt.
4. `node roads/4_bake.mjs WORK SOURCE` writes the tiles in `data/d` and `data/g`. Changed tiles have `done:1` and skip the repair steps in `decode.js`.
5. `python3 roads/5_lights.py WORK [SITE ...]` finds the place of every traffic light, then `node roads/6_lights.mjs WORK SOURCE` draws every light and camera model once and adds the places to `data/instances.bin`. Sources are in `style.json`, under lights.
6. `python3 roads/7_signs.py WORK [SITE ...]` draws the traffic signs and finds their places. Run it before `6_lights.mjs`, which writes lights and signs together. Without SITE it does the whole city. Now the map has the whole city.
7. `python3 roads/8_trees.py WORK` finds places for street trees and street lights along the big boulevards of the centre (area and rules in `style.json`, under trees), then `node roads/9_trees.mjs WORK` writes them to `data/p/street_I_J.bin`, one file for each 1200 m square. The models are the ones of the pilot area.
8. Building grounds, one area at a time. `BEFORE` is a copy of `data/` made just before this step:
   `node roads/grounds.mjs dump WORK BEFORE`, then `python3 roads/11_grounds.py WORK X,Y X,Y X,Y ...` with the outline of the area, then `node roads/grounds.mjs bake WORK BEFORE`.
   It removes the footpath edges of service roads that go into plots, and every piece of asphalt narrower than 4.4 m. Look for narrow public lanes in the area first.
   Done so far: one test block, outline `-1235,505 -733,578 -687,338 -1198,268`. There the dead-end piece of Street 118 behind the Peace Palace was removed: OpenStreetMap marks it as a service road without public access.

Not touched: zebras, bridges, small streets, the pilot area and the junction in `detailJunction.js`.
`hand.js` and `handData.js` hold Street 182 × Street 161, which was drawn by hand with `tools/markings/streets.mjs`.
The lane count is an estimate from the width. The pictures of the 2D fallback (`build/6_flat.mjs`) still show the old paint.
Bends: corners of 6 to 75 degrees on main streets become arcs that start at most 18 m from the corner. Corners next to a side street, a footpath or a zebra stay as they were.
