# Main road markings

These steps draw the paint of every main street (trunk to tertiary) from its middle line and its measured width.
All sizes, colours and their sources are in `style.json`. Change a number there, then run steps 3 and 4 again.

`WORK` is an empty folder. `SOURCE` is the `data/` folder from commit 0338887, before this work. Run from `tools/`:

1. `node roads/1_dump.mjs WORK SOURCE` writes the asphalt, medians and old paint as the map shows them.
2. `python3 roads/2_streets.py SEGMENTS.pkl WORK` writes the middle lines (Overture Maps, release 2026-12-16.0, © OpenStreetMap contributors).
3. `python3 roads/3_plan.py WORK all` measures widths, counts lanes and plans the new paint, yellow boxes, kerb bumps to close and bends to round. It needs about 6 GB of memory and 4 minutes.
   Then `python3 roads/3_zebras.py WORK` draws the zebras of the checked crossings again with equal bars (sites and sizes in `style.json`, under zebras).
   Then `python3 roads/3_bends.py WORK` cuts the outer corners of the bends out of the asphalt.
4. `node roads/4_bake.mjs WORK SOURCE` writes the tiles in `data/d` and `data/g`. Changed tiles have `done:1` and skip the repair steps in `decode.js`.
5. `python3 roads/5_lights.py WORK [SITE ...]` finds the place of every traffic light, then `node roads/6_lights.mjs WORK SOURCE` draws every light and camera model once and adds the places to `data/instances.bin`. Sources are in `style.json`, under lights.
6. `python3 roads/7_signs.py WORK [SITE ...]` draws the traffic signs and finds their places. Run it before `6_lights.mjs`, which writes lights and signs together. Without SITE it does the whole city. Now the map has the whole city.
7. `python3 roads/8_trees.py WORK` finds places for street trees and street lights along the big boulevards of the centre (area and rules in `style.json`, under trees), then `node roads/9_trees.mjs WORK` writes them to `data/p/street_I_J.bin`, one file for each 1200 m square. The models are the ones of the pilot area.
8. Building grounds in the city centre (area and rules in `style.json`, under grounds). `BEFORE` is a copy of `data/` made just before this step:
   `node roads/grounds.mjs dump WORK BEFORE`, then `python3 roads/11_grounds.py WORK SEGMENTS.pkl` (about 2 minutes), then `node roads/grounds.mjs bake WORK BEFORE`. It writes only the tiles that it changes, so run it on a `data/` that already holds the new steps 1 to 7.
   It removes the footpath edges that earlier service roads left in the plots, and the service roads without a name that touch the streets at one place only. Then it closes the street footpath there.
   Named streets, alleys and roads with two entrances stay. `WORK/grounds-roads.json` lists them, and the removed ones. The closed end of Street 118 behind the Peace Palace was removed by hand: OpenStreetMap marks it as a service road without public access.
9. `node roads/10_doubles.mjs` takes the older traffic lights, walk lights, lamps and bollards of the pilot area away where step 5 put newer ones. Run it again after `pilot/3_pack.mjs` or `6_lights.mjs`.

Not touched: zebras at crossings that are not in that list, bridges, small streets, the pilot area and the junction in `detailJunction.js`.
`hand.js` and `handData.js` hold Street 182 × Street 161, which was drawn by hand with `tools/markings/streets.mjs`.
Old paint under or beside new paint goes, also the lines and boxes that were drawn from photos (tags `vr:`). A yellow box that a zebra would cross is left out.
The lane count is an estimate from the width. The pictures of the 2D fallback (`build/6_flat.mjs`) still show the old paint.
Bends: corners of 6 to 75 degrees on main streets become arcs that start at most 18 m from the corner. Corners next to a side street, a footpath or a zebra stay as they were.
