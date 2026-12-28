# RailDarshan

A live-report railway tracker with a historical Indian express train directory and a Three.js model viewer. No provider credentials are included. Without a live feed there are no train pins, generated arrivals, timetable playback, or simulated speeds. A stationary illustrative train is available in the model viewer.

## Local development

Use Node 22.13+ and npm. Start these in separate terminals from the project root.

```sh
npm --prefix backend run dev
```

```sh
npm --prefix frontend ci
npm --prefix frontend run dev -- --host 127.0.0.1
```

Open http://127.0.0.1:5173. Vite proxies /api to 127.0.0.1:8787. Press / to search. Try 12951, choose a departure date if needed, then select 3D ride. Favourites stay on this device.

## Connect current train reports

Review the [RailRadar API terms](https://railradar.in/terms) and [live endpoint](https://railradar.in/docs/live-train-status). Put the following entries in backend/.env, replacing the placeholder privately, and restart the backend. Never expose a provider key through Vite or commit it.

```dotenv
RAILRADAR_KEY=your_provider_key
STATUS_LIMIT=450
```

- GET /api/health indicates whether credentials are configured. This does not verify the key.
- GET /api/trains/12951/live lets RailRadar identify the current run. Append ?date=YYYY-MM-DD to specify the origin departure date. Keep train numbers as strings.
- Opening a service checks immediately, then every minute while visible. Returning to a visible tab also checks. A manual refresh shares the server's 60-second cache. Recent positions from previously opened services expire within five minutes. The national map counts these positions, not the entire railway network.
- RailRadar must flag the matching service as running, live and real-time. Only recent reported coordinates or a station explicitly reported as the current location can produce a pin. Station pins use directory coordinates. A distance between stations is shown as a segment only. Unknown speed stays blank. The geographic view uses the latest report, with no movement extrapolation.
- A custom provider may instead use STATUS_URL and STATUS_KEY. The backend sends a Bearer token and number and date parameters, defaulting to today's IST date for this adapter. Expected JSON includes number, date, source and ISO updatedAt. Optional fields are delayMin, lastStation, position.lat, position.lng, position.speedKmh and position.bearingDegrees. Estimated reports are rejected. RAILRADAR_KEY takes priority.
- The server coalesces identical requests. It counts upstream attempts against STATUS_LIMIT (default 450, ceiling 27000) per UTC calendar month in backend/.quota.json. One continuously open service can consume about 60 calls per hour. This local guard is for a single Node process. A public deployment needs shared atomic quota accounting and client rate limits.

## 3D views

When a fresh report includes coachPosition, the app renders the supplied order, including duplicate vans. The current route point takes precedence over the train-level formation. In train details, expand View order. In 3D ride, select an ID in Inspect coach to frame that vehicle from the side. Engines are counted separately. Class labels are inferred from coach codes unless the provider supplies classType. Unknown codes stay in sequence as Unclassified. The generic provider can send formation as a hyphen-separated string or an ordered array of objects with code and optional classType.

A missing or malformed formation leaves a clearly labelled standalone locomotive preview. Physical models illustrate a WAP-7 and different coach classes. Equipment, paint, seats, individual vehicle dimensions and real-world substitutions are not independently verified. The offline cinematic view only moves with a fresh reported speed. Lighting uses the current IST clock. The terrain is procedural. Materials use CC0 [Sparse Grass](https://polyhaven.com/a/sparse_grass), [Rocky Terrain](https://polyhaven.com/a/rocky_terrain) and [Sunny Country Road](https://polyhaven.com/a/sunny_country_road) from Poly Haven.

The online 3D map uses [OpenFreeMap](https://openfreemap.org/), OpenMapTiles and OpenStreetMap. The dashed line is the historical corridor. When a fix exists the renderer attempts to align the model to nearby mapped rails within 15 metres. The readout retains the original fix. Track orientation and carriage placement are illustrative. Without a fix, the map shows the route only.

On board requests device location with permission on localhost or HTTPS. This follows the device independently of the provider. It cannot verify which train you are on. The app does not upload your device coordinates to the backend. External tile requests reveal the viewed area to the tile provider. Stop GPS or leave the map to end the watch.

## Directory and tests

The [DataMeet](https://github.com/datameet/railways) CC0 archive supplies historical routes, services, station points and stop times. Its coverage and operating days are incomplete. Station pages list matching historical services only. Verify journeys with [NTES](https://enquiry.indianrail.gov.in/). RailDarshan is independent of Indian Railways. Physical map features come from [Natural Earth](https://www.naturalearthdata.com/).

Generated files are included. To refresh upstream snapshots run npm --prefix backend run download then npm --prefix backend run data. Review changes before publishing.

Run npm --prefix backend test and npm --prefix frontend test. Run npm --prefix frontend run build to prepare the static frontend with offline assets. Production needs HTTPS, SPA fallback and a separate /api route. The external 3D map and live requests require connectivity.

With both dev servers running and Chrome installed, run node tests/formation.mjs, node tests/live.mjs, node tests/geo.mjs, node tests/visual.mjs and node tests/browser.mjs from frontend. Provider fixtures and mock GPS exist only in tests. For offline checks serve the production build with npm run preview -- --host 127.0.0.1 and run node tests/offline.mjs in another terminal.
