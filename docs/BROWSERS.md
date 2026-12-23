# Browser test results

22 December 2026, Windows 11. `tools/test/ui.mjs` clicks through search, menus, cards, layers, camera, language, night mode, sharing, saved pictures and version 4 links.

| Browser | Size | Result |
| --- | --- | --- |
| Chrome | 1440 × 900 | 61 of 61 passed, on the online preview |
| Chrome, phone emulation with touch | 390 × 844 | 59 of 59 passed, on the online preview |
| Edge | 1440 × 900 | 61 of 61 passed, on this computer |
| Edge, 2D map | 1440 × 900 | 42 of 42 passed, on the online preview |
| Chrome, tablet size | 820 × 1180 | Opens and looks right. Functions not clicked through |
| Firefox | | **Not tested**, not installed on this computer |
| Safari on Mac, iPhone and iPad | | **Not tested**, needs an Apple device |
| Real Android phone | | **Not tested** |

The 3D map needs WebGL 2, module workers and DecompressionStream: Chrome or Edge 80+, Firefox 114+, Safari 16.4+ according to their published support. Others get the 2D map.

`tools/test/trouble.mjs`, 11 of 11 passed: every file failing once, one file missing, server down, no WebGL 2, lost graphics, memory on a long tour.
