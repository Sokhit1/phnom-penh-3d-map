# How it works

`src/main.js` checks for WebGL 2, then opens either `MapView` (3D) or `FlatMap` (2D pictures). Both have the same methods, so the interface in `src/ui/app.js` works with both.

| Data | Content | Loaded |
| --- | --- | --- |
| `data/o` | Overview copy of roads and ground, 3.2 km sectors | first |
| `data/g` | Full roads and ground | closer than 1.6 m per pixel |
| `data/h` | Buildings | in view, nearest first |
| `data/d` | Markings, bridges, landmarks, 800 m cells | close views |
| `data/x` | Full detail of heavy models | very close |
| `landmarks.bin`, `base.bin`, `instances.bin` | Far landmarks, large ground shapes, signs and medians | once |
| `data/2d` | Pictures for the 2D map | only in 2D fallback |

**Rebuild from version 4** (in `tools`): `1_export_v4.mjs`, `2_pack.mjs` (empties the data folder), `3_houses.mjs`, `4_places.mjs`, `5_overview.mjs`, `7_models.mjs`, `6_flat.mjs`. The first line of each file shows its use. Then run `test/verify_data.mjs`.

**Later phases:** a new layer is a new `tag` on chunks plus a switch in `MapView.shows` and `App.layers`. A new menu section is an entry in `SECTIONS` and a case in `App.show`. Text goes in `src/ui/i18n.js`. A new city is a second data folder with its own `index.json`.
