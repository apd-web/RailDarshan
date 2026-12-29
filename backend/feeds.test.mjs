import { test } from "node:test";
import assert from "node:assert/strict";
import { resource, normalize } from "./feeds.mjs";
import { createApi } from "./api.mjs";
test("constrained routes, identity checks and geography", () => {
  assert.equal(resource("/api/stations/../board"), undefined);
  assert.equal(resource("/api/trains/12/route"), undefined);
  const path = resource("/api/trains/22436/route");
  const data = {
    trainNumber: "22436",
    geojson: {
      geometry: {
        type: "LineString",
        coordinates: [
          [77, 28],
          [82, 25],
        ],
      },
    },
  };
  assert.equal(normalize(path, data).coordinates.length, 2);
  assert.equal(normalize(path, { ...data, trainNumber: "11111" }), undefined);
  data.geojson.geometry.coordinates[0] = [0, 0];
  assert.equal(normalize(path, data), undefined);
});
test("station requests share cache and quota with disruption and live requests", async () => {
  let count = 0;
  const api = createApi(
    { RAILRADAR_ENABLED: "true", RAILRADAR_KEY: "fixture", STATUS_LIMIT: "1" },
    async () => {
      count++;
      return Response.json({
        success: true,
        data: {
          station: { code: "NDLS" },
          trains: ["Express", "Passenger"].map((type) => ({
            train: { type, number: "12625" },
            live: { delayMinutes: 7 },
          })),
        },
      });
    },
  );
  const board = () => api("/api/stations/NDLS/board").then((r) => r.json());
  const [r] = await Promise.all([board(), board()]);
  assert.equal(r.trains.length, 2);
  assert.equal(r.trains[0].delay, 7);
  assert.equal((await board()).available, true);
  for (const path of ["/api/disruptions", "/api/trains/12625/live"])
    assert.equal((await (await api(path)).json()).reason, "quota");
  assert.equal(count, 1);
});
test("no outbound requests or quota writes unless RailRadar is explicitly enabled with a positive cap", async () => {
  for (const config of [
    {},
    { STATUS_LIMIT: "450" },
    { RAILRADAR_ENABLED: "true" },
    { RAILRADAR_ENABLED: "true", STATUS_LIMIT: "0" },
    { RAILRADAR_ENABLED: "true", STATUS_LIMIT: "2.1" },
  ]) {
    let calls = 0;
    const api = createApi(
      { RAILRADAR_KEY: "private-test", ...config },
      () => {
        calls++;
      },
      Date.now,
      {
        read: () => 0,
        write: () => {
          calls++;
        },
      },
    );
    for (const path of [
      "/api/trains/12625/live",
      "/api/trains/12625/schedule",
      "/api/trains/12625/route",
      "/api/stations/NDLS/board",
      "/api/disruptions",
    ]) {
      const r = await (await api(path)).json();
      assert.equal(r.reason, "paused");
    }
    const health = await (await api("/api/health")).json();
    assert.equal(health.paused, true);
    assert.equal(JSON.stringify(health).includes("private-test"), false);
    assert.equal(calls, 0);
  }
});
test("only Firebase web settings are shared and production cannot use emulator settings", async () => {
  const env = {
    NODE_ENV: "production",
    FIREBASE_EMULATORS: "true",
    FIREBASE_PROJECT_ID: "test-project",
    FIREBASE_API_KEY: "public-web",
    FIREBASE_APP_ID: "web-app",
    RAILRADAR_KEY: "hidden",
    FIREBASE_PRIVATE_KEY: "hidden",
  };
  const res = await (await createApi(env)("/api/health")).json();
  assert.deepEqual(res.firebase, {
    projectId: "test-project",
    appId: "web-app",
    apiKey: "public-web",
    authDomain: "test-project.firebaseapp.com",
  });
  assert.equal(JSON.stringify(res).includes("hidden"), false);
});
