import test from "node:test";
import assert from "node:assert/strict";
import { createApi } from "./api.mjs";
const path = "/api/trains/12951/live?date=2026-12-28";
const env = {
  STATUS_URL: "https://example.invalid",
  STATUS_KEY: "test",
  STATUS_LIMIT: "2",
};
test("missing credentials and invalid input", async () => {
  const api = createApi();
  assert.equal((await (await api(path)).json()).updatedAt, null);
  assert.equal((await api(path.replace("12-28", "02-30"))).status, 400);
  assert.equal((await api("/api/health")).status, 200);
});
test("coalesces concurrent requests, caches and caps usage", async () => {
  let calls = 0,
    time = Date.now();
  const api = createApi(
    env,
    async () => {
      calls++;
      return Response.json({
        source: "fixture",
        number: "12951",
        date: "2026-12-28",
        delayMin: 5,
        updatedAt: new Date(time).toISOString(),
      });
    },
    () => time,
  );
  const result = await Promise.all([api(path), api(path), api(path)]);
  assert.equal((await result[1].json()).delayMin, 5);
  await api(path);
  assert.equal(calls, 1);
  time += 301000;
  await api(path);
  time += 301000;
  assert.equal((await (await api(path)).json()).updatedAt, null);
  assert.equal(calls, 2);
});
test("timeouts and mismatched journey dates fall back", async () => {
  for (const provider of [
    async () => {
      throw Error("offline");
    },
    async () =>
      Response.json({
        source: "fixture",
        number: "12951",
        date: "2026-12-27",
        delayMin: 5,
        updatedAt: new Date().toISOString(),
      }),
  ]) {
    assert.equal(
      (await (await createApi(env, provider)(path)).json()).updatedAt,
      null,
    );
  }
});
test("RailRadar only presents recent real-time reports for the requested run", async () => {
  const now = Date.parse("2026-12-28T12:00:00Z");
  const data = {
    trainNumber: "12951",
    startDate: "2026-12-28",
    lastUpdatedAt: new Date(now).toISOString(),
    delayMinutes: 3,
    isLive: true,
    trackingMode: "real-time",
    status: "running",
    currentLocation: { stationCode: "ST", status: "at-station" },
  };
  async function read(overrides) {
    const api = createApi(
      {
        STATUS_LIMIT: "4",
        RAILRADAR_ENABLED: "true",
        RAILRADAR_KEY: "fixture",
      },
      async (url) => {
        assert.equal(
          url.href,
          "https://api.railradar.in/v1/trains/12951/live?date=2026-12-28",
        );
        return Response.json({
          success: true,
          data: { ...data, ...overrides },
        });
      },
      () => now,
    );
    return (await api(path)).json();
  }
  assert.equal((await read({})).atStation, "ST");
  assert.equal((await read({ isLive: false })).atStation, undefined);
  assert.equal((await read({ startDate: "2026-12-27" })).updatedAt, null);
  assert.equal(
    (await read({ lastUpdatedAt: new Date(now - 901000).toISOString() }))
      .updatedAt,
    null,
  );
  assert.deepEqual(
    (await read({ currentLocation: { lng: 73, lat: 20 } })).coordinates,
    [73, 20],
  );
});
test("provider distance is only an estimate between adjacent stations", async () => {
  const api = createApi(
    { STATUS_LIMIT: "4", RAILRADAR_ENABLED: "true", RAILRADAR_KEY: "test" },
    async () =>
      Response.json({
        success: true,
        data: {
          trainNumber: "12951",
          startDate: "2026-12-28",
          lastUpdatedAt: new Date().toISOString(),
          isLive: true,
          trackingMode: "real-time",
          status: "running",
          delayMinutes: 0,
          currentLocation: { distanceFromOriginKm: 26 },
          route: [
            { stationCode: "A", distance: 25 },
            { stationCode: "B", distance: 29 },
          ],
        },
      }),
  );
  const result = await (await api(path)).json();
  assert.deepEqual(result.segment, { from: "A", to: "B", fraction: 0.25 });
  assert.equal(result.isEstimate, true);
});
test("unconfigured provider never generates a train status", async () => {
  const api = createApi({ RAILRADAR_ENABLED: "true", STATUS_LIMIT: "1" });
  const v = await (await api("/api/trains/12951/live")).json();
  assert.deepEqual(v, {
    available: false,
    reason: "unconfigured",
    updatedAt: null,
  });
});
test("auto-detects origin day and enforces the budget across restarts", async () => {
  let used = 0;
  const budget = { read: () => used, write: (_, value) => (used = value) };
  const api = () =>
    createApi(
      { RAILRADAR_ENABLED: "true", RAILRADAR_KEY: "test", STATUS_LIMIT: "1" },
      async (url) => {
        assert.equal(url.searchParams.has("date"), false);
        return Response.json({
          success: true,
          data: {
            isLive: true,
            trackingMode: "real-time",
            status: "running",
            trainNumber: "12951",
            startDate: "2026-12-27",
            lastUpdatedAt: new Date().toISOString(),
            currentLocation: { speedKmh: 87 },
          },
        });
      },
      Date.now,
      budget,
    );
  const result = await (await api()("/api/trains/12951/live")).json();
  assert.equal(result.speedKmh, 87);
  assert.equal(result.date, "2026-12-27");
  assert.equal(
    (await (await api()("/api/trains/12951/live")).json()).reason,
    "quota",
  );
});
