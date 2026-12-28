import test from "node:test";
import assert from "node:assert/strict";
import { readFormation } from "./formation.mjs";
import { createApi } from "./api.mjs";

test("current sequence wins over earlier order after a reversal, including repeated vans", () => {
  const result = readFormation({
    currentLocation: { sequence: 6 },
    route: [{ sequence: 6, coachPosition: "ENG-LPR-B2-A1-LPR" }],
    train: { coachPosition: "ENG-A1-B2" },
  });
  assert.deepEqual(
    result.map((c) => c.code),
    ["ENG", "LPR", "B2", "A1", "LPR"],
  );
});
test("missing and partial formations are not filled in", () => {
  for (const formation of [
    null,
    "",
    "ENG-B1--C1",
    "UNKNOWN",
    [],
    [{ code: 7 }],
  ])
    assert.equal(readFormation({ formation }), undefined);
  assert.deepEqual(
    readFormation({ formation: [{ code: "X1", classType: "SL" }] }),
    [{ code: "X1", classType: "SL" }],
  );
});
test("live train response exposes formation on the matching journey only", async () => {
  const startDate = "2026-12-28";
  const api = createApi(
    { STATUS_LIMIT: "4", RAILRADAR_ENABLED: "true", RAILRADAR_KEY: "test" },
    async () =>
      Response.json({
        success: true,
        data: {
          trainNumber: "12951",
          startDate,
          lastUpdatedAt: new Date().toISOString(),
          isLive: true,
          trackingMode: "real-time",
          status: "running",
          train: { coachPosition: "ENG-B1-S1-C1" },
        },
      }),
  );
  const lookup = async (d) =>
    (await api("/api/trains/12951/live?date=" + d)).json();
  assert.deepEqual(
    (await lookup(startDate)).formation.map((c) => c.code),
    ["ENG", "B1", "S1", "C1"],
  );
  assert.equal((await lookup("2026-12-27")).formation, undefined);
});
