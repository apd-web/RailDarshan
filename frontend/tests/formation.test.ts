import { test } from "node:test";
import assert from "node:assert/strict";
import { consist, countText } from "../src/formation";
import { matchTrack } from "../src/railMatch";

test("ten coaches and one engine have eleven distinct track positions", () => {
  const vehicles = consist(
    "ENG-LPR-H1-A1-B1-B2-M1-S1-C1-PC-LPR".split("-").map((code) => ({ code })),
  );
  assert.equal(countText(vehicles), "10 coaches · 1 loco");
  assert.deepEqual(
    vehicles.map((v) => v.kind),
    ["LOCO", "EOG", "1A", "2A", "3A", "3A", "3E", "SL", "CC", "PC", "EOG"],
  );
  const match = matchTrack(
    [
      [
        [72, 18.98],
        [72, 19.02],
      ],
    ],
    [72, 19],
    0,
    15,
    vehicles.map((v) => v.offset),
  )!;
  assert.equal(match.poses.length, 11);
  assert.ok(Math.abs(match.poses[10].y + vehicles[10].offset) < 0.001);
});
test("unsupported IDs keep their position and explicit class overrides the ID", () => {
  const layout = consist([
    { code: "Z9" },
    { code: "B2", classType: "CC" },
    { code: "ENG" },
  ]);
  assert.equal(layout[0].label, "Unclassified");
  assert.equal(layout[1].label, "AC Chair Car");
  assert.equal(layout[2].engine, true);
  assert.equal(consist(undefined).length, 1);
});
