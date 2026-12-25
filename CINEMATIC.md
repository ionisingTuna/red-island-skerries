# Render a shot in Red Island

Cinematic capture is an opt-in mode for offline recording. It has no HUD or input, and a frame advances only when requested. The regular game, controls and lighting defaults are unchanged.

```sh
npm ci
npm run build
npm run preview
npx playwright install chromium
RED_MP4=1 node render-cinematic.mjs http://localhost:4173/ cinematic-strand.json frames/strand 1280 720
```

The command writes lossless PNG frames. `RED_MP4=1` adds a silent H.264 MP4 with FFmpeg. Use a fresh output directory for each render. A compatible Chrome can be selected with `CHROME_PATH`. `RED_SOFTWARE=1` uses software WebGL for a quick preview (reduced scene detail). Hardware mode is better for final renders. For MP4, use even dimensions.

The browser API is `window.redCinematic`, present only with `?cinematic` and once the scene has loaded:

- `point(x,z)` gives ground elevation and whether a coordinate is walkable.
- `await load(shot)` returns `fps`, `frames`, and the authored duration in seconds.
- `frame(index)` advances one frame and returns a PNG data URL in `image`, plus camera, actor position and heading, and pixel dimensions. Start at index 0; request frames sequentially. `frame(index, 'jpeg')` returns JPEG; `frame(index, null)` advances without copying pixels.

A shot has a `camera` track and, optionally, an `actor` track. Each track starts at `t: 0` and key times increase in seconds. An eye and look target use `[x, y, z]` in world metres, with y up. Safety clearance is the shot author's choice. The camera interpolates position, look target, vertical `fov` in degrees, and optional `roll` in radians. Segments ease by default, or use `linear: true` on the destination key. A single key makes a static camera. `actor` keys use `xz: [x, z]` and `heading` in radians (zero faces north); tracks use linear motion by default. The existing rig follows the ground, with gait speed taken from track motion. Omit the actor for establishing shots. Set `light` to `noon`, `golden`, `rain` or `night`; `exposure` scales that preset. Optional `fill` gives an actor-relative point light with `offset` in metres, a hex `colour`, `intensity` and `distance`.

This is a single-actor camera and capture pass. It has no timeline editor, facial acting, custom motion clips, prop controller, or audio recording. Author clear paths between actor keys: only the key positions are validated. When planning a shot across streamed regions or re-rendering with exact matching ambience, use separate takes and reload the page between takes. Fixed frame time controls shot and actor motion; it does not promise identical pixels across GPUs or sessions.
