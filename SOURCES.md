# Map and asset sources

## Map geometry

© OpenStreetMap contributors. [Copyright and attribution](https://www.openstreetmap.org/copyright) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

`osm-red-island.json` is the independently redistributable, ODbL 1.0 local vector extract used in the game. It preserves OpenStreetMap feature IDs and geometry; it selects local features and transforms their coordinates from WGS84 to a local metric frame. The coastline-distance channel in `red-island-height.bin` is derived from this extract. Both files are shipped, with the build script. Character, game code and original rendering materials are separate from this database. Map and source attribution is visible from the game viewport.

- Snapshot retrieved 22 December 2026 from the [OpenStreetMap map API](https://api.openstreetmap.org/api/0.6/map.json?bbox=-6.1095,53.5788,-6.095,53.5870).
- The offshore silhouettes use a second [OpenStreetMap map API extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=-6.0947,53.568,-6.073,53.593) for Colt, Saint Patrick’s and Shenick islands. The separate `islands-dem.json` uses cropped Copernicus elevation interpolated to 10 m for their background meshes.
- [Martello Tower footprint](https://www.openstreetmap.org/way/299254958), [mainland coastline](https://www.openstreetmap.org/way/362767944), [coastal footway](https://www.openstreetmap.org/way/23511530), [The Captain’s](https://www.openstreetmap.org/way/299487824), [The Springboards](https://www.openstreetmap.org/way/299487739).
- Local X is east, local Z is south, relative to Irish Transverse Mercator (EPSG:2157) easting 725628, northing 760988. The `build-geodata.py` script recreates the extract and raster from the downloaded input files. The 345 × 443 binary grid stores two little-endian signed 16-bit channels per cell, in decimetres: Copernicus elevation and signed distance from the OSM coastline (positive inland). Channel spacing in-game is 2 m; that is an interpolation grid, **not** the source elevation resolution.

## Elevation

Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30. This independent game is not endorsed by the data providers. Anyone redistributing the elevation data, in modified or original form, must comply with the source terms, including the notices and downstream obligations in Article 6.

- [Copernicus GLO-30 access and dataset documentation](https://registry.opendata.aws/copernicus-dem/) · [GLO-30 licence](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf) · [Source tile](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N53_00_W007_00_DEM/Copernicus_DSM_COG_10_N53_00_W007_00_DEM.tif).
- The source is a roughly 30 m **surface model**, not bare-earth lidar. The game crops and reprojects it, interpolates it into the local grid, and adds a separate shoreline/water treatment and small-scale relief at runtime. Heights around buildings, promontories and cliffs are approximate.
- [GSI open lidar index](https://data.gov.ie/dataset/open-topographic-lidar-data) was checked; the candidate high-resolution public hillshade services returned no pixel at the headland or did not cover it. [Tailte Éireann's aerial/mapping reproduction terms](https://tailte.ie/map-shop/map-licences-and-copyright/) do not provide a blanket reuse grant. Neither source is bundled. No satellite or local aerial photography is bundled.

## Surfaces and reconstruction

`surfaces.webp` contains resized CC0 diffuse textures from [Poly Haven](https://polyhaven.com/license): [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock), [Rock Boulder Dry](https://polyhaven.com/a/rock_boulder_dry), [Gravel Floor](https://polyhaven.com/a/gravel_floor), [Rough Plaster 03](https://polyhaven.com/a/rough_plaster_03), [Cobblestone Floor 08](https://polyhaven.com/a/cobblestone_floor_08), and [Rock Wall 08](https://polyhaven.com/a/rock_wall_08). Material images describe generic surfaces, not photographs of their locations in Skerries. The [Skerries News park guide](https://skerriesnews.ie/directory/red-island/) was used as a reference for the headland and tower's appearance; its photos are not shipped. The original fallback hiker, buildings, shore rocks, vegetation, sky, water and optional soundscape were built for this game. Buildings are representative renderings over map footprints and are not meant to depict exact current façades.

The local coastal rock templates are `rock_smallA` and `rock_largeC` from [Kenney Nature Kit 2.1](https://kenney.nl/assets/nature-kit), available under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) in the [creator’s OpenGameArt mirror](https://opengameart.org/content/nature-kit). `bake-coastal-rocks.py` fits their meshes to the game’s existing rock bounds and gives them UVs for the game’s existing rock texture. The low coastal shrub batches also use the foliage portions of `tree_fat` and `tree_small` from the same CC0 kit, baked to fit the game’s foliage material. Only these four baked geometries ship. Existing placement and path clearances are unchanged, and mapped trees retain their original canopies.

## National land cover and bathing places (v0.2)

`red-island-cover.json` contains 46 clipped and simplified polygons from [High Value Dataset: National Land Cover 2018](https://data-osi.opendata.arcgis.com/datasets/osi::high-value-dataset-national-land-cover-2018), © Tailte Éireann and the Environmental Protection Agency, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Publisher's source item](https://www.arcgis.com/home/item.html?id=3f3cec799db545a684f1361ab433ab5e). `python build-landcover.py` selects five classes, clips to the local extent, simplifies at 0.42 m tolerance and translates into game coordinates. The polygons guide the in-game materials and field map; they are a circa-2018 land classification, not a more recent elevation or imagery survey. The rocky ledge shapes, damp tide band, and finished materials are rendered approximations.

- [The Springers](https://skerriesnews.ie/directory/the-springers/) and [The Captains](https://skerriesnews.ie/directory/the-captains/) were used as appearance references. The concrete platforms follow OSM footprints (ways [299487739](https://www.openstreetmap.org/way/299487739) and [299487824](https://www.openstreetmap.org/way/299487824)); the latter approach follows [299487825](https://www.openstreetmap.org/way/299487825). Deck heights, steps and railings are representative recreations, not a survey and not a guide for real-world access. No reference photos are bundled.
- The nine published [GSI topographic lidar and photogrammetry coverage services](https://gsi.geodata.gov.ie/server/rest/services/Lidar) were queried against the game extent (EPSG:2157 bbox 725292, 760656, 725980, 761356). None reported an intersecting tile. The source of broad elevations remains Copernicus GLO-30.

## Character and harbour (v0.3)

- [Hiker by Grab3D](https://grab3d.com/models/characters/hiker/) is [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The local `red-hiker.glb` was simplified to 13,500 triangles and its textures resized for mobile. The source walk/run clips are blended in game, with a separate idle posture and skate/vault poses.
- The western part of [Skerries Pier, OSM way 299252824](https://www.openstreetmap.org/way/299252824) extends beyond the game's terrain boundary. Only the in-bounds portion is built. Quay finishes and boat placements are illustrative, with the [Fingal Harbour service](https://www.fingal.ie/council/service/harbours) and the [published 2024 engineering/planning report](https://www.fingal.ie/sites/default/files/2024-03/cm1400-ma-rp-004-rev01_planning-report-2024.03.04.pdf) as references. Models show no actual moorings, closures or harbour operations.
- The [Skerries Lifeboat Station footprint](https://www.openstreetmap.org/way/34234128) is unchanged. The stepped twin gables, stone frontage, tall boat doors and small blue panel are original geometry based on the [Wikimedia Commons exterior reference](https://commons.wikimedia.org/wiki/File:Skerries_Lifeboat_Station.jpg) and the [station’s official listing](https://rnli.org/find-my-nearest/lifeboat-stations/skerries-lifeboat-station). Heights and colours are approximate; reference photos and emblems are not bundled.
- The [mapped Coast Guard building](https://www.openstreetmap.org/way/492149198) keeps its outline. The [unit’s exterior photo](https://www.skerriescoastguard.com/about.html) informs the blue-grey rendered wall and metal roller door; the in-game door size and finish are approximate. The reference photo, vehicles and insignia are not bundled.
- Fish are stylized and inspired by shoaling species described by [Inland Fisheries Ireland](https://www.fisheriesireland.ie/fish-species/mackerel-scomber-scombrus) and the [Skerries angling guide](https://anglingireland.ie/public/water_detail.php?slug=skerries). This is not a live or seasonal fish report.

The playground boundary follows the mapped OpenStreetMap polygon; the game leaves openings where the mapped footway meets it. [Fingal County Council](https://www.fingal.ie/directory/amenities/playgrounds/balbriggan-area-playgrounds-and-games-areas) confirms the playground; [Skerries News](https://skerriesnews.ie/directory/red-island-playground/) describes the fence and swings. Equipment layout, colours and the play surface in the game are illustrative.

## Harbour road (v0.6)

- The connector follows the existing snapshot centreline for [Skerries Pier service road, OSM way 23511978](https://www.openstreetmap.org/way/23511978). The ramp width, grade and masonry are game reconstruction, not surveyed work or real-world access guidance. The pier remains clipped to the same terrain bounds.

## Red Island Martello Tower (v0.11)

- [Wikimedia Commons: Martello Tower, Red Island](https://commons.wikimedia.org/wiki/Category:Martello_Tower,_Red_Island), [Skerries News: Red Island](https://skerriesnews.ie/directory/red-island/) and [Visit Skerries: A Walk Around Red Island](https://www.skerrieshomepage.com/itinerary-coastal-walk.html) are visual and location references. The stone courses, rain streaks, capped lip, shallow corbelled projection and sealed upper opening are original model details. Photos were only viewed, not copied into a game texture. The low stone approach uses existing mapped wall lines (OpenStreetMap 1363508854, 1363508855, 1363508856, 1363522590). Its height and the tower's openings are visual approximations; geometry and collision still use the existing map data.
- The color correction is local to the CC0 hiker's nose on the existing color atlas; the source model, rig, animation, and other maps are unchanged.

## Harbour path junction (v0.12)

- The opening uses the node shared by the OSM Harbour footway (103171681) and wall (1363522586). Railing shapes, dimensions and the modeled opening are game approximations. Safety checks apply to gameplay; they do not describe current access or safe crossings in Skerries.

## Harbour equipment (v0.16)

- The [2022 structural assessment](https://www.fingal.ie/sites/default/files/2024-03/skerries-pier-structural-assessment-2022.pdf) documents mooring bollards and hanging fenders or tyres. The [2021 underwater survey](https://www.fingal.ie/sites/default/files/2024-03/underwater-survey-report-2021.pdf) documents fixed berth ladders. In-game types are based on these references; positions, quantities and hardware are approximations, not a current survey or access advice. The objects were modelled with original geometry. Boat paint takes cues from [Colin Park’s harbour photograph](https://www.geograph.ie/photo/7673412), used as a visual reference only; no image pixels are embedded.

## Harbour at night (v0.18)

- [Patrick Comerford’s evening photos and notes from Skerries Harbour](https://www.patrickcomerford.com/2015/11/a-walk-on-skerries-beach-and-around.html) and [Sarah Gallagher’s summer sunset photo](https://www.geograph.ie/photo/1342021) guided the contrast between dark harbour surfaces and scattered warm lights. Window placement, light levels and which rooms are lit are illustrative, not an occupancy report or a reconstruction of that evening. No photo pixels were used in the game.

## Streetlights and lit landmarks (v0.19)

- The same harbour evening photos informed warm light colour and contrast. Mapped Harbour Road ways 103171680, 103171686 and 299379873, the service pier (way 23511978), and the Martello Tower (way 299254958) provided layout anchors. The streetlights, pier markers, light pools and tower accent are game scenery, not surveyed placements or proof the tower is lit this way.

## Harbour rooflines (v0.20)

- [Fingal's Coastal Architectural Heritage Project](https://www.fingal.ie/sites/default/files/2019-04/Fingal%20Coastal%20Architecture%20Study.pdf), pp. 20 and 44, documents both flat roofs on Harbour Road and a slate-clad gable at the pier. [Sarah Gallagher's harbour view, 2009](https://www.geograph.ie/photo/1342031) and [Mark Zanzig's historical Harbour Road view, 1999](https://zanzig.com/2023/09/30/skerries-ireland-1999-iii/) show varied roof silhouettes and painted frontages. Some buildings in the historical view have since changed. These sources guide the mix, not a one-to-one assignment: no surveyed pitch, present-day paint colour or identification of a particular historic building is claimed. No photograph is embedded.

## Strand Street

- The southward extension follows the [Hamilton Monument map pin](https://www.openstreetmap.org/node/2807890396), [Gerry's map pin](https://www.openstreetmap.org/node/3011362780) and [the shop's mapped footprint](https://www.openstreetmap.org/way/1222366339). [Fingal's Skerries audio guide](https://www.fingal.ie/sites/default/files/2023-08/Skerries%20Audio%20Guide_0.pdf) identifies the obelisk as "The Monument"; [Skerries News](https://skerriesnews.ie/community/defibrillators/) lists Gerry's on Strand Street.
- [Fingal's Skerries Architectural Conservation Area statement](https://www.fingal.ie/sites/default/files/2019-04/Skerries%20ACA%20SoC.pdf), the [National Inventory description of the Hamilton Monument](https://lookaroundireland.ie/heritage/fingal/11311010-hamilton-monument), the [National Inventory record of the Methodist church](https://www.buildingsofireland.ie/buildings-search/building/11311011/skerries-methodist-church-strand-street-convent-lane-townparks-ba-e-by-skerries-dublin), and [storefront photos](https://vymaps.com/IE/Gerry-s-Fresh-Foods-3125205/) informed original models, pavement and sign artwork. No pixels from the reference photos are shipped. Pavement widths, fixtures, neighbouring facades and lighting are illustrative.

- The Garda station uses [OpenStreetMap building 299257774](https://www.openstreetmap.org/way/299257774), identified by the station, adjoining frontage and Methodist church sequence in [Fingal’s conservation statement, p. 17, fig. 17](https://www.fingal.ie/sites/default/files/2019-04/Skerries%20ACA%20SoC.pdf). The [station map pin](https://www.openstreetmap.org/node/599393337) is outside the footprint. The [National Inventory record 11311026](https://lookaroundireland.ie/heritage/fingal/11311026-skerries-garda-siochana-station) informs the four bays, sash windows, limestone doorcase, slate roof and chimney stacks. The garden and exterior heights are approximations; the existing footprint, collision and roads are unchanged. No photographs or official emblems are embedded.

- [McLoughlin's Lane](https://www.openstreetmap.org/way/50459583) follows the mapped paved footway from the [Strand Street roundabout](https://www.openstreetmap.org/way/23404933) to [South Strand](https://www.openstreetmap.org/way/23404955). The map now shows the whole connection. The in-world name sign is game wayfinding, not a surveyed sign. The lane stops at the street, not at a beach entrance.

## Courtlough and Man O'War

- `manowar-data.json` contains a separate ODbL vector map of public roads, mapped buildings, fields and walls around the [Man O'War building footprint](https://www.openstreetmap.org/way/65473843). [OpenStreetMap map API extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=-6.1895,53.5585,-6.1782,53.5653), retrieved 22 December 2026. Use `python build-manowar.py <osm-json> <copernicus-geotiff> manowar-data.json` to rebuild.
- Courtlough mapping uses a separate local EPSG:2157 origin at easting 720292, northing 758424. In game the patch is placed at the south-west end of a compressed link road from Strand Street instead of its true position about 6 km away, so both areas form one continuous walk. Local mapped layout is unchanged and the elevation datum is shifted to join the coastal height frame. The playable patch is approximately 496 × 544 m, plus a visual-only horizon. Its 63 × 69 decimetre elevation grid is sampled at 8 m from the same Copernicus GLO-30 source as the coast. This spacing does not improve the elevation source's resolution.
- [The official pub history](https://manowar.ie/history), [Buildings of Ireland](https://www.buildingsofireland.ie/buildings-search/building/11317001/man-of-war-courtlough-dublin) and [a Geograph frontage photo](https://www.geograph.ie/photo/5098588) ([wider view](https://www.geograph.ie/photo/1735637)) informed the thatch edge, slate rooflights, paved frontage, painted sign, porch and window details. No reference photo pixels are bundled. Roof dimensions, vegetation, window lights, nearby buildings and some surfaces are game approximations. No pub interior is included. The departure from Little Strand Street follows [Strand Street way 6167651](https://www.openstreetmap.org/way/6167651) to the edge of mapped coastal terrain. Beyond that edge the road is still a compressed game route with illustrative cottages, hedgerows and signposts, not the real road layout between the places.

- The first detached house north of the pub uses [its OpenStreetMap footprint](https://www.openstreetmap.org/way/1225663222). [Esri World Imagery](https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer) was inspected for roof massing, the short roadside access and tree cover, not copied or bundled. No road-level source confirmed the facade, windows, finish or exact roof angles; those are game approximations. The adjoining OSM ruins footprint is shown as a low, partly screened wall, not an intact roofed building. The waypoint is on the public road.

- The weathered east approach follows the existing [mapped east lane](https://www.openstreetmap.org/way/362390053). The Geograph wider view informs the unmarked grey asphalt and ragged gravel edge. Texture, wear and precise shoulder dimensions are illustrative; road geometry and collision are unmodified, and no photograph is bundled.

## Satellite and aerial imagery evaluation

- No satellite or aerial imagery is bundled, hotlinked or traced in the game. Field parcel colours and hedgerow patterns on the link road are procedural and reference-derived only.
- [Tailte Eireann aerial orthophotography](https://tailte.ie/map-shop/map-licences-and-copyright) is supplied on a licensed basis. Reuse or publication needs a copyright licence or permit, so it is not used.
- [Esri World Imagery](https://www.esri.com/content/dam/arcgisonline/docs/tou_summary.pdf) terms do not permit redistributing, downloading or self-hosting basemap tiles, so tiles are not bundled or cached for offline play. Earlier visual inspection for massing is credited above, with no pixels copied.
- Copernicus Sentinel-2 data is free, full and open with attribution, but its 10 m pixels are too coarse for ground texture at building scale. If Sentinel-derived imagery is ever shipped, credit it as Contains modified Copernicus Sentinel data with the year, per the Copernicus legal notice.


## Harbour props pilot (issue #47)

- Barrel, box and table props on Skerries Pier are from [KayKit Dungeon Remastered 1.0](https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0) by Kay Lousberg, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The pack licence text is kept at `assets/kaykit-dungeon-remastered/LICENSE.txt`. Source commit `b0ca9bd96a8072ab36a3a5464f00ed1e06a16d07`, files `barrel_large.gltf.glb`, `box_large.gltf.glb` and `table_medium.gltf.glb`. Geometry and textures are unchanged. Each binary GLB buffer is embedded as base64 in a text `.gltf` file so the models can travel through the text snapshot push route. Placements are illustrative harbour storage along the pier edge, not a survey of real objects, and collision and mapped layout are unchanged.

### Skerries Sea Pole Memorial

- [OpenStreetMap sculpture node 3044381552](https://www.openstreetmap.org/node/3044381552) and [bandstand way 1363522587](https://www.openstreetmap.org/way/1363522587) locate and size the Red Island plinth.

- [Office of the President of Ireland, 2013 unveiling](https://president.ie/en/news/article/remarks-at-the-official-unveiling-of-the-seapole-memorial) and [Coast Monkey photos, credited to Shane Holland](https://coastmonkey.ie/rescue-116-skerries-pole-sea-memorial/) identify the restored look-out pole, stepped circular base and stainless steel memorial plaques. The geometry is original and approximate; no images or plaque inscriptions ship.

### Percy French Memorial Bench
- [OpenStreetMap bench 3043891353](https://www.openstreetmap.org/node/3043891353) supplies the location, seaward bearing and green metal finish; [plaque node 12624749665](https://www.openstreetmap.org/node/12624749665) locates the ground marker.
- [Irish Independent](https://www.independent.ie/county/dublin/percys-seat-great-tribute-to-visitor/a/147845538.html) records the bronze two-seater by Bríd Ní Rinn. [Stephanie Green's exterior photos](http://stephaniegreensblog.blogspot.com/2015/09/night-airs-soundwaves-festival-skerries.html) show the slatted back, green patina and ground-set marker. Game meshes are simplified; the photos, inscriptions and sculpted relief are not reproduced.
