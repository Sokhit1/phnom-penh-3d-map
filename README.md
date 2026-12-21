# Cambodia 3D Map (version 5)

ផែនទីកម្ពុជា 3D. A 3D web map of Phnom Penh. This branch, `v5-dev`, is a preview. Production still runs version 4 from `main`.

| Folder | What it holds |
| --- | --- |
| `index.html`, `styles/`, `src/` | The website. Plain JavaScript modules, no build step |
| `src/map/` | Map engine: camera, tile loading, WebGL 2 drawing, 2D fallback |
| `src/ui/` | Interface: search, menu, cards, place names, English and Khmer text |
| `data/` | Map data in small compressed tiles, made from version 4 |
| `models/` | Your own Blender models and their positions |
| `tools/` | Data conversion, checks and measurements. Not needed by visitors |
| `docs/` | Guides and reports |

Run it on your computer (Node.js 20 or newer): `cd tools`, `npm install`, `npm run serve`, then open http://127.0.0.1:8080.

Guides: [performance](docs/PERFORMANCE.md), [browser tests](docs/BROWSERS.md), [publishing on Cloudflare](docs/DEPLOYMENT.md), [adding Blender models](docs/ADDING-MODELS.md), [how it works](docs/ARCHITECTURE.md), [changed files](docs/CHANGES.md).

## Sources
Map data © OpenStreetMap contributors (ODbL 1.0), OpenFreeMap, schema © OpenMapTiles. Buildings: Google Open Buildings, Microsoft, Copernicus Sentinel 2025. Six landmark models by MiniWorld3D. Marking evidence: Mapillary images by kaart_2, ThailandCambodia and vteck for SERVIR Global Collaborative, CC BY-SA 4.0. Fonts: Inter, Noto Sans Khmer (OFL 1.1). Tile codec: meshoptimizer (MIT). No Google Maps imagery is used.

Concept map. Not a survey and not an engineering approval. Bridge heights are estimates.
