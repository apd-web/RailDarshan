# RailDarshan

RailDarshan is an individual railway explorer in free beta. Search a historical directory of 4,058 services and 7,221 station points. Live requests are paused by default. No paid plan, billing integration or team workspace is enabled.

## Explore the beta

- Open `/` to search train numbers, stations or a pair such as `Mumbai to Delhi`. Direct services are ordered by archived duration. Station pages separate scheduled arrivals and departures from any provider reports.
- Open `/map` for reports or choose **Simulate** to animate the historical timetable. Simulation assumes daily operation and interpolates between archive points. It never produces live reports or consumes live unlocks. The optional geographic map requests external OpenFreeMap tiles. The offline atlas works without them.
- Open `/nearby` to find the closest archived stations using device location. Open `/saved` for bookmarks, Google sign-in and manual Firestore backup. The app allows three local guest saves and ten free account saves. Bookmarks are device-local after sign-out.
- The last eight viewed train numbers sync for signed-in users. Guests have separate browser history. Clear recent history from the home page. The private `/passport` stores self-recorded full journeys, notes and archive distance totals. Trips can be exported or deleted.
- Open `/pricing` for a consent-based waitlist. Proposed Pro is ₹49/month for one person with 25 distinct daily journeys and three simultaneous monitors. Team is ₹499/month for five seats with 100 shared daily journeys and ten monitors. These are hypotheses. The form stores interest only and sends no email.
- When licensed live tracking is enabled, a guest can view three distinct successful live journeys per IST day. Signing in merges that browser’s guest journeys into ten total. The key is train number plus origin departure date. Failures, repeat views and archive features cost no unlocks. A guest is identified by a 30-day HTTP-only cookie. Clearing it or changing browsers resets the anonymous identity. The provider’s separate monthly cap remains essential.

## Start the full app

Use Node 22.13 or later with npm. The backend uses Node built-ins. The frontend has its own lockfile.

```sh
npm run setup
npm run dev
```

Open http://127.0.0.1:5173. The Node API listens at http://127.0.0.1:8787/api/health. To run them separately use `npm run backend` and `npm --prefix frontend run dev -- --host 127.0.0.1`. A duplicate startup reuses the running service. Restart the original backend after editing backend/.env. Set PORT in backend/.env before starting both processes to change the API port.

For one production server run `npm run build` then `npm start` and open http://127.0.0.1:8787. See [Hosting and Firebase](DEPLOY.md) for container, Firebase and security setup.

## Protect live data credits

RailRadar is paused by default. No key is needed for the map, archived timetables, local favourites, postcards, PWA or model previews. A paused server rejects live requests before contacting the provider. This does not change the subscription or other applications using the same key.

The optional backend/.env.example lists runtime settings. Keep backend/.env private. Enabling RailRadar requires all three settings together, RAILRADAR_ENABLED=true, RAILRADAR_KEY and a positive integer STATUS_LIMIT. Keep the limit at zero while paused. Review the [API terms](https://railradar.in/terms) and your account usage before enabling any live calls.

- GET /api/health indicates whether credentials are configured. This does not verify the key.
- GET /api/trains/12951/live lets RailRadar identify the current run. Append ?date=YYYY-MM-DD to specify the origin departure date. Keep train numbers as strings.
- Opening a service checks immediately, then every minute while visible. Returning to a visible tab also checks. A manual refresh shares the server's 60-second cache. Recent positions from previously opened services expire within five minutes. The national map counts these positions, not the entire railway network.
- RailRadar must flag the matching service as running, live and real-time. Only recent reported coordinates or a station explicitly reported as the current location can produce a pin. Station pins use directory coordinates. A distance between stations is shown as a segment only. Unknown speed stays blank. The geographic view uses the latest report, with no movement extrapolation.
- A custom provider may instead use STATUS_URL and STATUS_KEY. The backend sends a Bearer token and number and date parameters, defaulting to today's IST date for this adapter. Expected JSON includes number, date, source and ISO updatedAt. Optional fields are delayMin, lastStation, position.lat, position.lng, position.speedKmh and position.bearingDegrees. Estimated reports are rejected. RAILRADAR_KEY takes priority.
- The server coalesces identical requests. It counts upstream attempts against STATUS_LIMIT (default zero, ceiling 27000) per UTC calendar month in backend/.quota.json. When explicitly enabled, opening a service can request status, timetable and geometry, followed by up to about 60 status calls per hour. A visible station board can add 30 calls per hour and service changes 12. The attempt count is not an account balance. This local guard is for a single Node process. A public deployment needs shared atomic quota accounting and client rate limits.

## 3D views

When a fresh report includes coachPosition, the app renders the supplied order, including duplicate vans. The current route point takes precedence over the train-level formation. In train details, expand View order. In 3D ride, select an ID in Inspect coach to frame that vehicle from the side. Engines are counted separately. Class labels are inferred from coach codes unless the provider supplies classType. Unknown codes stay in sequence as Unclassified. The generic provider can send formation as a hyphen-separated string or an ordered array of objects with code and optional classType.

A missing or malformed formation leaves a labelled model preview. Vande Bharat uses driving cabs on the end coaches. Physical models illustrate a WAP-7 and different coach classes. Equipment, paint, seats, individual vehicle dimensions and real-world substitutions are not independently verified. The offline cinematic view only moves with a fresh reported speed. Lighting uses the current IST clock. The terrain is procedural. Materials use CC0 [Sparse Grass](https://polyhaven.com/a/sparse_grass), [Rocky Terrain](https://polyhaven.com/a/rocky_terrain) and [Sunny Country Road](https://polyhaven.com/a/sunny_country_road) from Poly Haven.

The online 3D map uses [OpenFreeMap](https://openfreemap.org/), OpenMapTiles and OpenStreetMap. The dashed line follows the provider route where available, otherwise it connects directory stations. Optional terrain uses [Mapzen terrain tiles](https://registry.opendata.aws/terrain-tiles/). Weather uses [Open-Meteo](https://open-meteo.com/) only when selected and sends rounded train report coordinates. Wheel sounds require reported speed. When a fix exists the renderer attempts to align the model to nearby mapped rails within 15 metres. The readout retains the original fix. Track orientation and carriage placement are illustrative. Without a fix, the map shows the route only.

On board requests device location with permission on localhost or HTTPS. This follows the device independently of the provider. It cannot verify which train you are on. The app does not upload your device coordinates to the backend. External tile requests reveal the viewed area to the tile provider. Stop GPS or leave the map to end the watch.

## Directory and tests

The [DataMeet](https://github.com/datameet/railways) CC0 archive supplies historical routes, services, station points and stop times. Its coverage and operating days are incomplete. Station pages include historical route matches and, when enabled, a separate live board. Five-digit number lookup fetches updated schedules. Local replay shows only recent reports saved by this browser in the last 24 hours for services loaded in the directory. Verify journeys with [NTES](https://enquiry.indianrail.gov.in/). RailDarshan is independent of Indian Railways. Physical map features come from [Natural Earth](https://www.naturalearthdata.com/).

Generated files are included. To refresh upstream snapshots run npm --prefix backend run download then npm --prefix backend run data. Review changes before publishing.

Run npm --prefix backend test and npm --prefix frontend test. Run npm --prefix frontend run build to prepare the static frontend with offline assets. The production Node server handles SPA routes and /api. Put HTTPS in front of it. The external maps and live requests require connectivity. Large model and geography bundles are cached after first use.

With both dev servers running and Chrome installed, run node tests/beta.mjs, node tests/formation.mjs, node tests/live.mjs, node tests/geo.mjs, node tests/visual.mjs and node tests/browser.mjs from frontend. Provider fixtures and mock GPS exist only in tests. Use BASE_URL=http://localhost:5173 if your server listens on IPv6 localhost. For offline checks serve the production build with npm run preview -- --host 127.0.0.1 and run node tests/offline.mjs in another terminal.

## Journey details and model inspection

Open /journey/12951 or select Full journey in train details. The live log shows reported crossings, observed arrival or departure times, the next halt and the remaining journey. When a fresh report has no forecast, an estimate adds the current delay to the run's scheduled timestamp. The calculation is suppressed for reported exceptions and expired times. An archived timetable alone never generates live events. The All crossings toggle includes passing stations.

In 3D ride, select Detail to examine an individual vehicle. If formation data is unavailable, use Model preview to view a single illustrative vehicle. The gallery is independent of the train's actual coach order. The geography view does not use gallery selections.
