# Red Island, Skerries

Walk, skate or fly around a 3D recreation of the Skerries coast, built from real maps and playable in your browser.

![The red-coated player approaches Skerries Pier, with the sea on the left and harbour buildings on the right.](harbour-gameplay.jpg)

_[Gameplay at Skerries Harbour. Map and terrain credits.](SOURCES.md)_

[Play in your browser](https://red-island-skerries.bman3210.workers.dev/) · [Watch the 8-second promo](promo/promo.mp4) · [Changelog](#changelog)

A third-person browser walk around the headland in Skerries, Co. Dublin. The outlines of the coast, paths, buildings and islands come from real maps. Terrain, landmarks and surfaces are recreated, not a photogrammetry scan. This is a game, not a navigation or swimming guide.

See [SOURCES.md](SOURCES.md) for attribution and the difference between mapped features and approximations. Broad elevation is still Copernicus GLO-30, with roughly 30 m source sampling; the cliff heights and steps are not surveyed.

## Play

- **Browser (phone or desktop):** [Play Red Island, Skerries](https://red-island-skerries.bman3210.workers.dev/) in a current browser with WebGL 2. On a phone, use this hosted version rather than the downloaded-file preview.
- **Desktop offline:** open [the standalone HTML file](Red-Island-Skerries.html) on GitHub, choose **Download raw file**, then open the downloaded file in your browser. It makes no network requests during play. The credits link to documentation when you choose to open them.
- **From source:** use Node.js 22.12+ or 20.19+, then `npm ci` and `npm run dev`. Open the local URL Vite shows.

| Input | Controls |
| --- | --- |
| Desktop | WASD or arrows to walk; click and drag in the direction you want to look, or use Q/E; Shift to sprint; scroll to zoom; F to fly; M for map; B to skate; R for a new starting spot. |
| Desktop, keyboard steering on | Toggle with the Keyboard steering button or physical K. A/D or left/right steer the character and follow camera; W/S or up/down move forward/back. On the skateboard, forward pushes and back brakes. Shift sprints, B switches skate/walk, F switches fly/land, and +/− zoom or change flight altitude. |
| Touch | Hold the left stick to walk and the right stick to look. Tap Sprint to switch pace, Fly to explore from above, and + or − to change camera distance or flight altitude. Land returns to your walking spot. Skate and Spawn again work while a stick is held. Walk or run into a low obstacle to auto-vault when there is a safe landing. |

Keyboard shortcuts follow the physical positions of the QWERTY keys in the table, so Dvorak works without setup. Arrow keys are available on any layout. Where a browser exposes key labels, the Controls panel uses them.

The phone renderer uses a lighter terrain mesh, fewer grass and rock triangles, smaller textures, and can lower pixel density when rendering falls behind. It works in portrait or landscape. Map, controls and credits pause movement until you close the panel and touch a stick again. Generated waves, wind and footsteps start when you press Play in the private page, or on the first input in the standalone game. Use the music note to mute or unmute.

Choose Skate or press B to take the board off the backpack. Choose Walk or press B again to strap it back on. If you switch back while airborne, the rider waits to land before stepping off.

The board builds speed faster on pavement (up to 13.25 m/s), rolls slower on gravel and grass, and brakes harder on pavement. Running speeds are unchanged.

While skating, Space or the phone’s Ollie button pops the board up to 1.45 m above a level surface and carries your rolling speed through a clear jump and landing. Walls and unsafe ground still stop you. On clear ground, jump again early in the ollie while rolling to kickflip with the same height and momentum. On foot, press Jump while holding Sprint and moving for a longer running jump. Both kinds of jump still stop short of blocked or unsafe ground. Roll close and roughly parallel to a low rail, wall, ledge or raised kerb and press Ollie when the slide cue appears. You land back on the side you approached from. Try the kerb north of the Strand Street monument or the railing by Red Island Green. Dipped crossing ramps, high fences and rails over water are not trick lines.

## Build and test

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run offline -- Red-Island-Skerries.html
```

### Typed modules

The spatial and rules modules that carry the game's decisions are TypeScript, and CI checks them:

- `camera-framing.ts`, `living-world-state.ts`, `perf-budget.ts`, `visual-weather.ts`
- `skate-chain.ts`, `skate-cues.ts`, `skate-tricks.ts`

`npm run typecheck` runs `tsc` in strict mode over every `.ts` file; the config is `tsconfig.json`, ambient browser globals are in `types/globals.d.ts`, and `geography.d.ts` gives the shared spatial helpers a checked surface while `geography.js` stays JavaScript. The Three.js scene modules are still plain JavaScript and can move over one at a time: a `.ts` file imports a `.js` module directly, Node runs the `.ts` modules in the unit tests, and Vite compiles them for the browser, so nothing needs a separate build step.

`SOFT_GL=1` enables Chromium software rendering for development; `OFFLINE_HTML` points to a generated HTML file for the end-to-end offline check. `SHOT_DIR` enables screenshots during browser tests. Run `node strand-browser-test.mjs` after building for a focused town check. `FULL_STRAND=1` adds the continuous Night route with a moving FPS sample. Run `node manowar-browser-test.mjs` after building for the Courtlough route, local waypoint, turn-by-turn region switch and moving FPS sample. Run `node north-house-browser-test.mjs` for the north roadside house and its walking route from the pub.

## Fast checks and release preparation

- Run `npm run check:focused -- unit` for a quick unit pass, or select `release`, `harbour`, `graphics`, `shoals`, `touch`, `movement`, or `skate` for the changed behaviour. Browser checks use the existing `dist`, so run `npm run build` first when gameplay source changed. The broader `npm run test:browser` is still available when the change warrants it.
- Set a new version with `npm version --no-git-tag-version <version>`. The lockfile must match. Vite and the hosted overlay both use this version; don't hand-edit version text in the page.
- Run `npm run release:prepare` to stage the web build, standalone HTML and hosted overlay from the same checkout in a new `dist-release/v<version>` directory. You can give a different unused path after `--`. The command checks versions and writes `release-manifest.json` with all artifact hashes. It never overwrites an existing release, uploads files, merges or publishes.
- Run `npm run check:release -- <stage-directory>` on the staged outputs for version, play and offline checks. Build the private hosted preview separately after copying `hosted-overlay/` into the hosted project's `src/` directory. The hosted shell should import `releaseVersion` from `walkMarkup.ts`. Play the exact preview before publishing the authorized revision. Use `npm run release:verify -- <stage-directory>` if you need to recheck staged hashes before copying/uploading.

## Hosted error monitoring

Sentry stays off unless `VITE_RED_ISLAND_SENTRY_ENABLED=true` and `VITE_RED_ISLAND_SENTRY_DSN` are set during a hosted production build. Use a separate staging DSN for validation and set `VITE_RED_ISLAND_SENTRY_ENVIRONMENT=staging`. Only enable the hosted production DSN once the site's disclosure and any required consent are in place. The offline HTML always builds without sending data to Sentry.

The SDK captures uncaught browser errors from the game's own bundled code. It only sends an error type and sanitized stack positions, not original error text, raw page URLs, browsing history, user data, logs, replay or traces. Never put a Sentry auth token in a `VITE_` variable.

## Repeatable turn benchmark

Run `CHROME_PATH=/path/to/chromium node performance-test.mjs /absolute/older/dist /absolute/newer/dist` on two production builds. It uses the same scripted 360° touch-look input at the playground, coast and harbour; add `PERF_DESKTOP=1` to test keyboard steering. Two runs alternate build order. JSON lines report frames sampled, median and 95th-percentile frame times, median triangles and draw calls, and camera distance changes during turns. This is a local Chromium SwiftShader comparison, not a physical-device FPS test.

For an average FPS check with movement, run `CHROME_PATH=/path/to/chromium node route-test.mjs /absolute/older/dist /absolute/newer/dist`. It drives three separately started four-second path legs with real touch inputs and a camera tilt (or use `ROUTE_DESKTOP=1` for mouse and keyboard, or `ROUTE_SKATE=1` for the same legs on a board). Average FPS is rendered frames divided by total elapsed seconds, not an average of the compass's rounded numbers. These are software-rendered tests at 0.7 pixel ratio, not physical-device results.

## Changelog

- The camera framing, living world state, performance budget, rain finish and skate chain, cue and trick modules are now TypeScript, type-checked in strict mode by `npm run typecheck` and by CI. Behaviour is unchanged.

Night is the default. Start at Harbour for streetlights, warm windows and lit pier markers, or visit the Martello Tower to see its lit entrance. Choose Noon, Golden hour or Rain in Controls → Light and weather. The night lighting is illustrative, not a record of the real fixtures.

Harbour Road has a mix of pitched and flat rooflines, with a few different render colours. The styles are based on Skerries references; individual façades are not surveyed.

The hiker steps around when turning in place with Keyboard steering, and leans into turns while walking or running. Movement and camera controls are unchanged.

- Choose **Explore → Parkour challenges** to try Harbour rail and Low roof round trip. Follow the gold rings and finish with the indicated jump or climb. Personal best times stay on this device when storage is available. Use × to leave a challenge; free roam still has no timer.
- Explore opens the living world panel: animated harbour work, Man O War night ambience, skate combo scoring and bails, a bike unlocked at a Strand Street rack, chip gulls, weather moods, routine neighbours with greetings, 12 collectible postcards, spatial sound walk with subtitles, optional day and night cycle, four mini games, accessibility options, distance culled instanced dressing, visited map colours with a custom pin, seasonal dressing and local Irish and street details. Keys: V bike, T interact or feed, G bell or risky skate trick.
- Choose **Man O'War pub** to explore the thatched pub, Old Coach Road junction and surrounding Courtlough fields. Follow Old Coach Road to the right from the pub to reach the North roadside house waypoint. The road south from Strand Street now continues as a compressed countryside route to the Old Coach Road junction, so you can walk or skate between Skerries and Courtlough without a loading seam. The real places are about 6 km apart, so the link road is shortened for play and its cottages and hedgerows are illustrative. Map, Road to Courtlough shows the combined route.
- Choose **Strand Street** to start just north of the Hamilton Monument. Walk south past the Methodist church to Gerry's Fresh Foods. The separate Strand Street view in the map can set a waypoint to either end. Pavement, facades and streetlights are game reconstructions, not a surveyed or current street view.
- Controls → Graphics offers Auto, Fast and High. Auto reduces resolution and selected effects under sustained load. Fast uses fewer details and lower render scale; High prioritises sharpness and stays fixed. The water's distant ripples fade smoothly instead of sparkling across individual pixels.
- Choose Tower, Harbour, Green, Strand Street or Random on the play page. In the game, Map → Start somewhere else does the same; the existing waypoint buttons and one-tap random Spawn again still work. A standalone URL can start at `?start=tower`, `?start=harbour` `?start=green` or `?start=strand`.
- Broken sea foam now follows the shore between incoming wave crests. Controls → Light and weather offers noon, golden hour, rain and night. These are fixed reference scenes, not live weather or a predicted tide.

- Walk or run into a low wall or ledge to vault automatically if there is room on the other side. You can also face a low wall and press Space or tap Jump to vault it without having to run into it. Jump at an eligible short fence, dry path-side railing or low bench to vault it. A clear, abrupt terrain lip can also be climbed with Jump. Face a reachable taller stone wall to grab and pull over it. Try Stone wall on the play page or in Map → Start somewhere else. Buildings, high fences, taller seawalls and unsafe landings stay blocked. The mapped Harbour path has an open gap in its wall with short rails on both sides.

- Choose **Low roof** under Map → Start somewhere else, or start with `?start=roof`. Face the building and press Jump to grab its low edge, pull up, and walk on the roof. Jump outward toward clear, dry ground to come down. Tall or steep roofs and unsafe landing areas stay blocked.

- The Martello Tower has a revised tapered profile, a corbelled projection and hand-made grey stonework with rain marks. Mapped walls around the path have a matching coastal stone palette. The hiker’s nose is less red, without recolouring the coat.

- Open Controls (?) and choose Phone controls to adjust move sensitivity, look sensitivity, and how much stick travel registers around the centre. The optional one-thumb ground mode follows the direction you move; pull back to brake on a board. Flight keeps both sticks. Supported browsers remember the settings locally.

- Skate farther on pavement, lose speed on gravel, and push harder through grass. The rider pushes, settles over the deck while coasting, leans into turns and lowers their stance under braking. Untagged surfaces use the map's rendered path type or land cover as an estimate.

- Mouse clicks on game toggles return focus to the scene. Tab to a control and use Space or Enter to activate it from the keyboard.
- Walk/run clips share a stride phase that advances with actual movement. The walk/run blend keeps its footing better during speed changes, and keyboard backpedalling reverses the gait. This is not slope-aware foot planting.

- A live FPS readout sits beside the compass. A more precise camera obstruction check and a softer outward return reduce camera jumps near railings and walls. The renderer skips off-screen land and vegetation in smaller batches and uses simpler wave and cloud shading in compact mode.

- The road now slopes continuously onto the playable Skerries Pier deck. The raised approach follows the mapped road's bend and keeps the water off either side non-walkable.

- Grass tufts stay in place and taper away gradually with distance. Player contact shadows follow the terrain. Fence rails connect across slopes, and the playground includes updated equipment and open mapped entrances.

- Desktop keyboard steering is optional. It lets you walk, sprint, skate and fly without a mouse. The default mouse and phone controls are unchanged.

- The rigged hiker blends walking and running. Normal walking is still 3.45 m/s; sprint is now 8.25 m/s. Skate over paths, coast or brake, and auto-vault low obstacles on foot where there is a safe landing.
- You start on a randomly selected walkable mapped path. Spawn again picks a different start. Walkers, simulated fish and illustrative boats add movement; the playable harbour deck follows the in-bounds portion of Skerries Pier.
- The official Tailte Éireann / EPA land cover layer places the exposed rock, coastal sediment, grass and paving where they were mapped in the 2018 survey. The same layer is visible on the field map, alongside walking paths, contour shading and waypoints.
- The Captains and The Springers now have concrete bathing platforms with pared-back representations of their stairs, walls and railings. The Captains' railed approach follows the mapped path.
- Touch controls have larger targets, a run toggle, and camera distance buttons; the UI fits short landscape screens and safe areas.

A school of fish keeps its original paths and tail motion, but each school now submits two shared meshes rather than individual bodies and tails. The game skips schools fully outside the view, without changing the pier or walking collision.
