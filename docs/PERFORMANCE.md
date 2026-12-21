# Performance: version 4 and version 5

Measured on 22 December 2026 on one computer in Phnom Penh: Intel HD Graphics 630, Chrome, 1600 × 900, both versions online on Cloudflare Pages with the same line and the same camera views. Version 4 numbers are the middle of three runs on an otherwise idle computer. An earlier single run (41.7 s, 10 to 19 FPS) was disturbed by another test and has been replaced. Repeat with `tools/test/bench_v4.mjs` and `bench_v5.mjs`.

| | Version 4 | Version 5 |
| --- | --- | --- |
| Download until the first view is complete | 86.2 MB | 2.9 MB (phone size 3.7 MB) |
| First visible map | 29.3 s, range 24.9 to 29.9 s (its only state: everything loaded) | 1.25 to 1.41 s in five first visits |
| First view complete | 29.3 s | 1.8 s |
| Second visit | not measured | 0.6 s |
| Street view | 25 FPS | 57 FPS |
| Skyline | 15 FPS | 55 FPS |
| City overview | 13 FPS | 50 FPS |
| 7 km view | 12 FPS | 40 FPS |
| Script memory | 59 to 87 MB | 10 to 24 MB |
| Whole city on the server | 131 MB | 30 MB, plus 10 MB of pictures for the 2D map |

"First visible map" means at least 60% of the road and ground tiles in view are drawn. Buildings and the rest follow.

The FPS rows use a strict test that waits for the graphics card after each frame, in a hidden browser, as for version 4. In a normal Chrome window the city overview ran at 56.6 FPS at full resolution. Turning place names off did not make it faster, so this was probably the limit of the window.

## Targets

| Target | Result |
| --- | --- |
| First download under 5 MB | Met: 2.9 MB on a computer, 3.7 MB at phone size |
| First visible map under 3 s | Met on the tested line (1.3 s) and at 20 Mbit/s (1.4 s). At 10 Mbit/s with a slowed phone processor two runs gave 2.9 s and 3.7 s, so it is **not reliably met** there |
| Desktop 60 FPS | **Close, not fully met** on this older built-in graphics chip: 57 in a normal window, 40 to 57 in the strict test |
| Mobile 30+ FPS | 32 to 55 FPS in a phone **emulation** (processor slowed 4 times). **No real phone has been tested** |

## What made the difference
- Tiles: only what the camera sees is downloaded, nearest first. Tiles left behind are freed. A 30-stop tour of the city stayed below the 110 MB limit for weak devices.
- Levels of detail: small overview copies of roads, simplified landmarks, small buildings hidden when far away.
- Compression: packed coordinates, meshopt and gzip. Walls are rebuilt from roof outlines on the device.
- Web workers download, retry and unpack tiles. Signs and medians are drawn as repeated objects.
- Quality follows the device, and resolution drops for a moment when movement gets slow.
- Tiles are kept by the browser for a year and get a new address when the data changes.

## Nothing was lost
`tools/test/verify_data.mjs` compares the tiles with version 4. All 6,784,921 road, bridge, marking and landmark triangles were found, with the same count. All buildings match (1,269,951 roof triangles and 2,276,148 walls), and so do 1,955 signs and 5,483 median modules. Positions are rounded by at most 16 mm sideways and 2 mm in height.
