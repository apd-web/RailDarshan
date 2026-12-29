# Hosting RailDarshan

## One Node service

This is the simplest path for a paused account. It runs the compiled React app, railway API and deep links together. No Firebase billing or RailRadar access is needed for this mode.

1. Use a Linux host with Node 22.13+ and npm. Set the repository root as the working directory.
2. Use `npm run setup && npm run check` as the build command. This installs locked frontend dependencies, runs tests, compiles the PWA and starts a temporary server for deployment checks.
3. Set runtime variables `HOST=0.0.0.0`, `NODE_ENV=production`, `RAILRADAR_ENABLED=false` and `STATUS_LIMIT=0`. Accept the host-provided PORT. Omit all provider keys while paused.
4. Set `QUOTA_DIR` to an existing writable, persistent directory outside the public tree. Use `npm start`. Route HTTPS to this service, including /api. Check /api/health for ok true, configured false and paused true. Open /train/12951 and refresh. An archive timetable should appear.
5. Keep the same origin for frontend and API. Do not cache /api or sw.js at a proxy. Set per-client rate limits at the proxy. Behind a reverse proxy the built-in IP guard sees the proxy address.

Alternatively build the Dockerfile from the project root. It copies compiled assets and server code into an unprivileged runtime image. With Docker Compose v2.24+ run `docker compose up -d --build`. The service binds to 127.0.0.1:8787 for a local HTTPS reverse proxy. The usage volume survives restarts. Keep backend/.env private. The sample file is optional.

## Firebase Auth and Firestore

Local favourites work even if the Firebase web app is absent. Authentication enables manual cloud backup and merge. The browser receives only public Firebase web application settings from /api/health. Never use an admin private key here.

- For local testing install Firebase CLI and Java 21. Run `npm run emulators` and in a second terminal `npm run dev:emulated`. The demo project uses local Auth and Firestore only. To verify owner-only rules with no running emulators use `npm run test:firebase`.
- For a real project sign in with `firebase login`. Select your Firebase project, register a web app, enable Google in Authentication, add the host to authorized domains and create a default Firestore database. Choose its location deliberately.
- Find the web app ID with `firebase apps:list WEB --project PROJECT_ID`. Run `npm run firebase:config -- PROJECT_ID WEB_APP_ID` to import the web settings into ignored backend/.env, leaving the railway settings alone. For a hosted container, copy only FIREBASE_PROJECT_ID, FIREBASE_APP_ID, FIREBASE_AUTH_DOMAIN and FIREBASE_API_KEY to the runtime settings. Restart the server.
- Review the rules before publishing. For a dedicated project use `firebase deploy --only firestore:rules --project PROJECT_ID`. Merge with existing rules first if the database is shared. The application uses favourites/{uid}. Only the owner can fetch or change that document.
- Verify Google sign-in, backup, merge on a second device and sign-out. Local bookmarks remain on the device after sign-out.

## Optional Firebase Hosting and Cloud Run

This path requires a billing-enabled Google Cloud project. See [Firebase Hosting and Cloud Run](https://firebase.google.com/docs/hosting/cloud-run). Use the one-service path above to avoid that requirement. No deployment is triggered by a Git push.

The checked-in firebase.json sends /api/** to a Cloud Run service named raildarshan in asia-south1. The remaining paths serve frontend/dist with SPA fallback. Keep RailRadar disabled on Cloud Run. Its local filesystem cannot preserve a monthly counter across replacements. Use a dedicated project with hosting enabled and review billing, access and quotas first.

1. Build and verify with `npm run setup && npm run check`.
2. Publish the Docker image from the repository root to your private Artifact Registry. Deploy that image to the service above on port 8080, with the paused settings and Firebase web variables. Allow public invocation only when ready. Do not upload your working directory or backend/.env as build context to a cloud service.
3. After checking the API, deploy the compiled site with `firebase deploy --only hosting --project PROJECT_ID`. Verify /api/health is JSON, train links survive reload and unknown API paths return 404.

## Before resuming live reports

Use a single Node instance with a persistent writable QUOTA_DIR outside the public assets. Use one shared budget per provider key. The guard counts upstream attempts per UTC month. Preserve the previous .quota.json when migrating a budget and account for other usage shown by the provider. Multiple replicas need a shared atomic counter before enabling feeds. Keep the app paused until you have reviewed the provider terms, cost and public rate limits. To stop all calls, set RAILRADAR_ENABLED=false, set STATUS_LIMIT=0 and restart.

## Beta storage and access

Node uses built-in SQLite. Startup applies the idempotent schema in backend/migrations. Keep .beta.sqlite, its WAL and the separate provider quota file on a persistent volume. The development default is backend/. Run a single Node instance. Back up with a SQLite-aware tool, test restore and restrict database access. An ephemeral filesystem loses waitlist, passport, recent history and usage data. Do not ship this configuration to stateless Cloud Run.

The account endpoints verify Firebase bearer ID tokens with Identity Toolkit. Configure the web key to allow this server-side lookup. Never accept a UID sent as a request field. Existing Firestore favourites remain separate. Set ADMIN_UIDS to a comma-separated list of trusted Firebase UIDs without spaces. By default no account can open /admin. Administrators see aggregate counts and can add a provider pause. Clearing it cannot override disabled environment settings.

| Endpoint under /api/v1 | Behaviour |
| --- | --- |
| GET /plans | Beta limits, proposed plans and checkout status |
| GET /me, /me/usage, /me/entitlements | Current plan and daily usage |
| GET /trains/{number}/live | Same quota gate as unversioned API |
| GET, POST, DELETE /me/history | Last eight train numbers per signed-in user |
| GET, POST, DELETE /passport | Owner-scoped journeys |
| POST /waitlist | Requires email, pro or team plan, and explicit consent |
| GET /admin/overview | Aggregates and pause audit |
| POST /admin/feature-flags | Boolean paused field |

The waitlist stores normalized email, plan and signup time. Duplicates are ignored per email and plan. Before public signup, publish a privacy notice with a deletion contact and retention period. Remove withdrawn addresses from storage. Expired guest sessions and old unlock records are pruned automatically. The account history and passport controls delete their respective records. Firebase account deletion does not cascade to SQLite.

## Optional Workers staging

wrangler.jsonc is a deployment template. No cloud database is provisioned by this repository. Build the frontend, create a dedicated D1 database, replace the placeholder database ID, apply backend/migrations to that binding and configure the Firebase runtime settings and ADMIN_UIDS. The worker expects DB, RATE and ASSETS bindings. Run staging checks for SPA fallback, Google login, owner isolation, waitlist persistence, rate limits and scheduled cleanup before publishing. It deliberately omits provider credentials. Node data is independent and is not automatically migrated.

Keep the ₹1,000 monthly ceiling by leaving paid services off. Check actual hosting quotas and external map and data terms before launch. Commercial live tracking, multi-instance provider metering, alerts, payments and the five-seat business suite remain outside this individual beta.
