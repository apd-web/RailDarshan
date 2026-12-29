import test from "node:test";
import assert from "node:assert/strict";
import { journey } from "./journey.mjs";
test("running log distinguishes observed departures from station status and protects optional metadata", () => {
  const when = "2026-12-28T23:58:00+05:30";
  const log = journey({
    currentLocation: { sequence: 3, distanceFromOriginKm: 0 },
    nextHalt: { sequence: 5 },
    route: [
      {
        stationCode: "A",
        status: "departed",
        actualDeparture: when,
        provenance: "observed",
        isHalt: true,
        coachPosition: "ENG",
      },
      {
        stationCode: "B",
        status: "departed",
        actualDeparture: when,
        provenance: "estimated",
        isHalt: false,
      },
      {
        stationCode: "C",
        actualArrival: "bad",
        provenance: "observed",
        platform: 0,
      },
      null,
    ],
  });
  assert.equal(log.checkpoints.length, 3);
  assert.equal(log.distanceKm, 0);
  assert.equal(log.checkpoints[0].actualDeparture, when);
  assert.equal(log.checkpoints[0].coachPosition, undefined);
  assert.equal(log.checkpoints[1].actualDeparture, undefined);
  assert.equal(log.checkpoints[2].actualArrival, undefined);
  assert.equal(log.checkpoints[2].platform, "0");
  assert.equal(log.nextSequence, 5);
});
