# Viendo pasar el tiempo

A Spanish and English, static, client-side exhibition of Madrid. The complete release directory is [site](site/). Open it through HTTP. The worker and data requests require a web origin.

[Explorar en español](https://danielalmazan.com/viendo-pasar-el-tiempo/) · [Explore in English](https://danielalmazan.com/viendo-pasar-el-tiempo/en/)

## Preview and release

- Run `npm start` in this folder with Python 3 installed. Visit [Spanish](http://127.0.0.1:8172/) or [English](http://127.0.0.1:8172/en/).
- The prepared site runs without npm dependencies. For changes to the JS, use `npm ci` and `npm run build`. Edit the bilingual template in scripts/index.html and the stylesheet in site/style.css. The build writes site/index.html, site/en/index.html, the versioned asset references and both JavaScript bundles. It copies the analytics loader from scripts/analytics.html into both entries. The JS entry points are scripts/app.js and scripts/worker.js. The renderer, film and postcard editor are in scripts/render.js, scripts/cinema.js and scripts/postcard.js.
- The files under site can be served unchanged from a GitHub Pages project subdirectory on danielalmazan.com. Keep the directory structure, case, worker script, local fonts, licences and all data files. No API credentials, database or external geocoder are required.
- The complete static package is about 832 MB. Clients fetch the images for their current view. At close zoom the renderer looks up populated 1 km cells in the local manifest. Small screens use lighter tiles at intermediate scales. Address search loads a separate 3 MB index on first use and runs locally.

## Using the exhibit

The guided tour advances after a reading interval. Pause with the round timeline control, move between chapters or exit into exploration. With reduced motion enabled, chapters wait for the reader. Select the Puerta de Alcalá to return home. Panning pauses a chapter. The map and comparison lens accept arrow keys when focused. Shift makes larger steps. Chapter time begins after the photograph loads. Free exploration offers a return to the last chapter or a fresh start. The × control dismisses a bookmark. Leaving the final chapter completes the journey. Bookmarks are kept only for the current page session. In free mode, scrub the ruler and release to snap to a source, choose a date, or start continuous playback. Scroll or pinch to zoom. Shift-drag or right-drag to rotate and tilt. Click a model in free exploration to inspect its cadastral date and estimated height. Madrid 3D returns to present-day geometry. Choose Light to change the illustrative time of day, Year or Height for classified colours, and Orbit to rotate. Tap either arrow to turn 15° or hold to sweep continuously. Manual turns pause Orbit. The play button next to the clock loops simulated light from 06:00 through 23:00 independently of rotation. Scrubbing the clock pauses the light cycle. The Places directory lists 57 stories across the 21 districts, with a comparison year for each. Dots remain clickable when labels collide. Census and Metro context appear within the narrative.

The divided circle compares an archive layer with the present. Drag the circular lens or change to a vertical split. The selector controls the archive side. The timeline controls the surrounding scene. Outside the central area the default comparison uses 1978 where the older flight has limited coverage.

## Postales del tiempo

Use the round postcard button below the film button. On the landing screen it opens Sol. During a visit it uses the current location. Select **Lugar** to find a landmark or street address. Click outside the list or press Escape to dismiss it. Choose an archive year and edit the title. **Ver en el mapa** opens the same location in the split portal. The editor uses two equally scaled, overhead square crops at the same bearing and centre. The left crop uses the selected historical source and the right uses the 2025 municipal mosaic. Neither includes the estimated 3D buildings. Historic registration and coverage are approximate. The editor checks source bounds and a minimum image coverage threshold.

Download a 1600 × 1080 PNG with credits, copy a link or use system sharing where available. The link encodes the location, width, bearing, year, title and language in a URL fragment. Anyone receiving it can read the title and locate the address. It reopens the editor using the same local assets. A link from localhost only works on that machine. Generate public links from the public site after deployment. No postcard upload service is needed.

## Madrid en un minuto

Use the round film button below zoom from any map view. The fragments [#minuto](http://127.0.0.1:8172/#minuto) and [#minute](http://127.0.0.1:8172/#minute) start the Spanish and English versions respectively. The silent film uses eight real-time camera shots with 60 seconds of playback. The ending offers a Sol postcard. The original #en language shortcut also works. It can buffer on slow connections. Space pauses or resumes. Use the progress slider to seek, replay at the end or close with Escape. Reduced motion removes continuous movement and dissolves. Without WebGL2 the last shot shows the aerial photograph of Sol.

## Evidence and interpretation

See [research and methods](SOURCES.md) for coverage, licence links and the limits of the model. The same distinctions appear in Spanish and English under the information button. The eleven stops represent discrete sources. Timeline distance is proportional to the number of stops. Calendar years interpolate within each interval. A blend is a visual transition. Historical playback uses imagery only. Building dates are available by selecting a present-day model.

## Data build

The local raw directory contains the input snapshots and is excluded from distribution. To renew it, save the Madrid municipality enclosures of the [building feed](https://www.catastro.hacienda.gob.es/INSPIRE/Buildings/28/ES.SDGC.BU.atom_28.xml) and [address feed](https://www.catastro.hacienda.gob.es/INSPIRE/Addresses/28/ES.SDGC.AD.atom_28.xml) as raw/bu.zip and raw/ad.zip. The cadastral municipality identifier is 28900. Save the [Cartoteca capabilities](https://servpub.madrid.es/georaster/CARTOTECA/ows?service=WMS&version=1.3.0&request=GetCapabilities) as raw/cart and the [flight capabilities](https://servpub.madrid.es/georaster/ORTOFOTOS_COMPLETAS/ows?service=WMS&version=1.3.0&request=GetCapabilities) as raw/ORTOFOTOS_COMPLETAS.

Use Python 3.9 or later, Pillow, NumPy and curl. Work in a fresh copy for a new snapshot since the downloaders reuse existing WebP files. Review any new licence, layer, schema and date changes before replacing a release. The published counts and credits describe the December 2026 build.

```sh
mkdir -p site/city site/img
python3 -m venv .venv
.venv/bin/pip install Pillow==11.3.0 numpy==2.0.2
.venv/bin/python scripts/city.py
.venv/bin/python scripts/maps.py
.venv/bin/python scripts/detail.py
.venv/bin/python scripts/districts.py
.venv/bin/python scripts/extra.py
.venv/bin/python scripts/streets.py
.venv/bin/python scripts/register.py
.venv/bin/python scripts/phone.py
.venv/bin/python scripts/previews.py
npm run scenes
npm run build
# With npm start running in another shell, refresh release artwork.
npm run artwork
.venv/bin/python scripts/audit.py
```

The downloaders keep the native 1622 and 1927 tiles in `raw/registration/`. The [registration pass](scripts/register.py) reads those originals on every run. Do not copy corrected tiles back into the native directory. Keep both control point tables with the build scripts. For an alignment-only rebuild, run `register.py`, `phone.py`, `previews.py 1622 1927`, `npm run scenes -- 1622 1927`, then `npm run build` and the audit.

The scenes command generates fixed-camera map composites, smaller overview tiles and the Sol print pair from existing imagery. Keep scripts/scenes.json in sync with camera anchors and review the 1622, 1927 and 1957 alignments when replacing any source. The build does not download any maps.

The audit checks the raster manifest, file presence and image headers, and walks each binary building record. The current build includes 2,392 map images, 450 mobile alternatives and 1,413 geometry tiles. The audit checks the address grid against the aerial manifest and records the two known empty 2025 cells. The journey lives in scripts/app.js. The bilingual landmark captions, approximate anchor points and comparison years live in scripts/places.js. Review those separately on refresh.

Mobile maps use the municipal outline in `scripts/boundary.json`. To regenerate it from the Barrios snapshot described in SOURCES.md, place the GeoJSON in `raw/barrios.json` and run `.venv/bin/python scripts/boundary.py` with Shapely and pyproj before building. The outline uses present-day limits for every date.

## Browser checks

Start the local server, install npm dependencies and use a local Chrome installation. The Playwright scripts write screenshots under /tmp.

- `npm run test:release` intercepts the intended public routes in Chrome, reads the local files, simulates the analytics script and tests close zoom and layer changes in Latina, both languages, compact controls, four selected-place layouts, postcard dismissal and sharing, retries and the final film shot. It does not need a local HTTP server.
- `node editions.cjs` checks postcard PNG exports and link round trips, portal entry and film controls at three widths. Add `search` for bilingual address search and missing coverage or `film` to time full playback and check replay.
- `node scripts/mobile.cjs` taps the building zoom prompt and compares rendered pixels around Puente de Toledo during repeated vertical drags in 3D and aerial views.
- `node check.cjs` captures the landing view and first chapter.
- `node journey.cjs` runs the seven chapters at 1280 and 390 CSS pixels with reduced motion, switches language, opens the sources, searches Gran Vía 1, checks the guide positions, resumption, restart, 3D, place comparisons and playback, and visits each timeline stop.
- `node interactions.cjs` checks the three 3D modes and orbit, wheel input on labels, the Sol portal, dismiss and finish paths, Barajas district selection, T4 and snapping across three screen sizes.
- `node motion.cjs` checks the title hover, rotation steps, hold, independent sunlight playback, button contrast and layout at four widths.
- `node automatic.cjs` checks the timed transition from 1622 to 1656, pause and resume, and a Hortaleza address.
- `node verify.cjs` checks picking, portal movement and timeline playback, then repeats the navigation with WebGL2 disabled.
- `node perf.cjs` reports transfer size and the count, median and maximum requestAnimationFrame intervals in three 1.5-second local windows. These are scheduling samples, including idle frames after short interactions. They do not measure sustained GPU throughput or field performance.

Mobile tests use emulation. The release review also covered WebKit and Firefox. Real phones, Safari and production network conditions remain unverified. See the [catalogue entry](publication/catalogue.yml) and [thumbnail list](publication/catalogue-assets.json).


## GitHub Pages

The [Pages workflow](.github/workflows/pages.yml) publishes only the reviewed `site/` directory on changes to the packaged files or deployment configuration on `main`. Build source changes locally and verify the site before updating the checksum manifest. To regenerate it, run the following from the repository root.

```sh
find site -type f | LC_ALL=C sort | while read -r file; do shasum -a 256 "$file"; done > publication/SHA256SUMS
```

The homepage uses the three catalogue WebP covers in `publication/assets/portfolio/`. Each language has a dedicated 1200 × 630 JPEG for social previews. The shared Cloudflare Web Analytics loader respects `exclude_cf_analytics` and skips direct postcard links.

## Branding

The home mark and cup paths are reproduced locally from the [shared support script](https://danielalmazan.com/assets/site-footer/v1/site-footer.js) used by [Chip Happens](https://github.com/danialmazan/chip-happens/blob/main/index.html). The fixed credit strip adapts the links to the fullscreen layout. Its implementation is local so script updates on the parent domain will not automatically change it.
