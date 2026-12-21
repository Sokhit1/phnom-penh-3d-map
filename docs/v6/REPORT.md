# Version 6, Phase 3: realistic city (pilot around Independence Monument)

Branch `v6-realistic-city`, local only. Not pushed, not deployed. Version 5 (`v5-dev`) is unchanged; backup bundle in `D:\Claude Ai_Eng\v6-backup\v5-dev-befef22.bundle`.

## Run it
`cd tools`, `npm install`, `npm run serve`, open http://127.0.0.1:8080. The folder is ready for Cloudflare Pages as it is (no build step); `_headers` and the tile version are in place.

## Done
- Realistic view (switch in Environment; off = V5 look): sun from date and time (UTC+7), sky, haze, shadows, tone mapping, 7 time presets and a slider, automatic sun.
- Night: lit windows, warm street lights, floodlit monument and memorial, lit bridge with reflections, moonlight; no black areas (tested).
- Pilot area ~1 km²: rebuilt road surface, kerbs, paved footpaths, markings, street lights, bins, bollards, shop awnings.
- Buildings: facades with windows, balconies, shopfronts, roof tanks, AC units, varied materials, chosen from each building's own number so they never change. Sizes and positions are exactly V5 (test `same_city.mjs`: 7,025,120 corners identical).
- Trees, palms, gardens: separate switch; "estimated plants" switch shows only mapped trees when off.
- Water: moving surface, sun glints, reflections, softer banks.
- Cameras: Map, Drone (WASD, Q/E, mouse, speed), Street (1.70 m eye, walls stop you, follows kerbs, phone joystick), Back to map button, shareable address.
- Environment panel in English and Khmer: quality (incl. Ultra), time, camera, render distance, every heavy effect switch, FPS display.
- V5 fixes: both Khmer spellings of Independence Monument, spelling-tolerant search, Koh Pich–Koh Norea shown once, bridge lit at night, road seams east of the monument, Khmer card texts, phone card buttons on one row.
- Interfaces only (not built) for vehicles, people, traffic, weather, multiplayer: `src/world/api.js`.

## Measured on this PC (Intel HD 630, 1920×1080, Chrome)
| | realistic | V5 look |
|---|---|---|
| first map | 2.0 s | 2.0 s |
| download to first map | 0.87 MB | 0.87 MB |
| city overview | 57 FPS | 59 |
| monument | 51 | 61 |
| low view over monument | 34 | 57 |
| bridge | 61 | 60 |
| night | 48 | 60 |
| street level | 60 | – |
Memory stays level over three city tours (graphics 124→127→127 MB). Automatic quality lowers detail on slow chips.

## Tests (all pass)
ui desktop 61, phone 59, 2D 42; trouble 11; city 37 (sun times, brightness, switches, memory, walking, drone, search, Khmer texts); same_city 2.

## Not done / to check
- Realistic detail covers the pilot area only; the rest of the city has the light, sky and water but V5 buildings and roads.
- Phone frame rate measured only in emulation, not on a real phone.
- Khmer names I added (memorial and towers) should be checked by a Khmer reader.
- No new Blender models were made; the import steps in `docs/ADDING-MODELS.md` still apply.
- Small kerb step near the junction east of the monument; slight repeat pattern in the river.

Pictures: `docs/v6/screenshots/` (before_/after_, time_0600…2100, street_*, phone_*).
