# Red Island · An tOileán Rua

A third-person browser walk around Red Island, the headland beside Skerries Harbour in County Dublin, Ireland. Start on the green near the Martello Tower, look around, and follow the coastal paths past the playground and out towards The Captain’s and The Springboards. Colt, Saint Patrick’s and Shenick islands are visible offshore and are not playable.

The coastline, path network and mapped building footprints come from OpenStreetMap. The large-scale terrain uses Copernicus elevation. The character, grass, masonry, water, street details and buildings are 3D reconstructions, not a photographic scan of the island. The roughly 30 m source elevation cannot resolve individual rocks, steps or low walls. The sea level is a fixed scene setting, not a live tide. No swimming, building interiors, or full Skerries town in this first version. This is not a navigation aid.

## Play

**Offline:** download [Red-Island-Skerries.html](./Red-Island-Skerries.html) with GitHub’s download button and open the downloaded file directly in a current desktop browser. If a download viewer displays it as a document instead of running it, choose Open With and use Chrome, Edge or Firefox. WebGL 2 and hardware acceleration are recommended. No account, map key, backend, tracker or network request is needed to play.

**From source:** clone or download this private repo, then use Node.js 22.12+ (or Node.js 20.19+) and run:

```sh
npm ci
npm run dev
```

Open the localhost address printed by Vite. `npm run build` produces `dist/`; `npm run preview` serves that build locally. `npm run offline` produces a single `red-island-offline.html` with all game assets embedded. `npm test` checks the bundled data, terrain and collision helpers. For browser interaction checks, install Chromium once with `npx playwright install chromium` and run `npm run test:browser` (or set `CHROME_PATH` if using a locally installed Chromium browser).

| Action | Input |
| --- | --- |
| Walk | WASD, arrow keys, or the on-screen left thumbstick |
| Look around | Drag the 3D view, or turn with Q and E |
| Run | Hold Shift |
| Camera distance | Mouse wheel |
| Field map | M or Map; a place button sets a waypoint, not a teleport |
| Reset walk | R, or Return to starting point in the help panel |

Coastal audio is off by default. The help panel can turn its generated surf sound on and off. Touch supports walking and independent camera drag at the same time.

See [SOURCES.md](./SOURCES.md) for provenance, redistribution terms, and details of the game data.
