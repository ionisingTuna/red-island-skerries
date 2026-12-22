# Red Island, Skerries

Version 0.2.0. A third-person browser walk around the headland in Skerries, Co. Dublin. The outlines of the coast, paths, buildings and islands come from real maps. Terrain, landmarks and surfaces are recreated, not a photogrammetry scan. This is a game, not a navigation or swimming guide.

## Play

- **Browser (phone or desktop):** open an authorised hosted copy in Safari, Chrome or another current WebGL 2 browser. For phones, use the hosted page rather than the browser's downloaded-file preview. GitHub's file preview is not a game host. This repo is private and GitHub Pages is not enabled here.
- **Desktop offline:** sign in to GitHub, open `Red-Island-Skerries.html`, click **Download raw file**, then open the saved HTML in a current browser. It makes no network requests during play. The credits link to documentation when you choose to open them.
- **From source:** use Node.js 22.12+ or 20.19+, then `npm ci` and `npm run dev`. Open the local URL Vite shows.

| Input | Controls |
| --- | --- |
| Desktop | WASD or arrows to walk; drag or Q/E to look; Shift to sprint; scroll to zoom; F to fly; M for map; R to reset. |
| Touch | Hold the left stick to walk and the right stick to look. Tap Sprint to switch pace, Fly to explore from above, and + or − to change camera distance or flight altitude. Land returns to your walking spot. |

The phone renderer uses a lighter terrain mesh, fewer grass and rock triangles, smaller textures, and can lower pixel density when rendering falls behind. It works in portrait or landscape. Map and help pause movement. Tap the music note to hear generated waves, wind and surface-sensitive footsteps. Audio is off at launch.

## What's new

- The official Tailte Éireann / EPA land cover layer places the exposed rock, coastal sediment, grass and paving where they were mapped in the 2018 survey. The same layer is visible on the field map, alongside walking paths, contour shading and waypoints.
- The Captains and The Springers now have concrete bathing platforms with pared-back representations of their stairs, walls and railings. The Captains' railed approach follows the mapped path.
- Touch controls have larger targets, a run toggle, and camera distance buttons; the UI fits short landscape screens and safe areas.

See [SOURCES.md](SOURCES.md) for attribution and the difference between mapped features and approximations. Broad elevation is still Copernicus GLO-30, with roughly 30 m source sampling; the cliff heights and steps are not surveyed.

## Build and test

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run offline -- Red-Island-Skerries.html
```

`SOFT_GL=1` enables Chromium software rendering for development; `OFFLINE_HTML` points to a generated HTML file for the end-to-end offline check. `SHOT_DIR` enables screenshots during browser tests.
