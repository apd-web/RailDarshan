import assert from "node:assert/strict";
import test from "node:test";
import { arrival, duration, routeState } from "../src/tripTimes";
const now = Date.parse("2026-12-28T23:40:00+05:30");
const report = {
  number: "12951",
  date: "2026-12-28",
  source: "fixture",
  updatedAt: new Date(now).toISOString(),
  delayMin: 20,
};
const stop = {
  code: "XYZ",
  name: "Station",
  halt: true,
  scheduledArrival: "2026-12-29T01:01:00+05:30",
};
test("cross-midnight ETA, no fabricated progress or expired countdown", () => {
  assert.equal(duration(arrival(stop, report, now)!.remaining), "1h 41m");
  assert.equal(
    arrival(stop, { ...report, delayMin: undefined }, now),
    undefined,
  );
  assert.equal(
    arrival(stop, { ...report, exceptions: ["DIVERTED"] }, now),
    undefined,
  );
  assert.equal(arrival(stop, report, now + 102 * 60000), undefined);
  assert.equal(
    arrival(
      { ...stop, expectedArrival: "2026-12-29T01:02:00+05:30" },
      report,
      now,
    )?.remaining,
    82,
  );
});
test("identifies the latest crossing and resolves repeated station calls by sequence", () => {
  const state = routeState({
    ...report,
    checkpoints: [
      { ...stop, status: "departed", sequence: 1 },
      { ...stop, halt: false, code: "X", status: "departed", sequence: 2 },
      { ...stop, distance: 130, sequence: 3 },
    ],
    nextStation: "XYZ",
    nextSequence: 3,
    distanceKm: 70,
  });
  assert.equal(state.last?.code, "X");
  assert.equal(state.next?.sequence, 3);
  assert.equal(state.left, 60);
  assert.equal(routeState().left, undefined);
});
