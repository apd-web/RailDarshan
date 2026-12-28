import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { simulate, prepare, locate, clock, replayClock } from "../src/engine";
const net = prepare(
  JSON.parse(readFileSync("public/data/network.json", "utf8")),
);
const train = net.trains.find((t) => t.n === "12951")!;
test("overnight journey, halt and delay", () => {
  assert.equal(locate(train, net.stations, 999, 0), undefined);
  assert.equal(locate(train, net.stations, 1000, 0)?.progress, 0);
  assert.equal(locate(train, net.stations, 1178, 0)?.speed, 0);
  assert.equal(locate(train, net.stations, 1178, 0)?.halt, true);
  assert.equal(
    locate(train, net.stations, 1181, 0, 3)?.progress,
    locate(train, net.stations, 1178, 0)?.progress,
  );
  assert.equal(clock(1480), "00:40");
  assert.equal(locate(train, net.stations, 1480, 0)?.halt, true);
  assert.equal(locate(train, net.stations, 1950, 0), undefined);
});
test("multi-day runs keep separate identities", () => {
  const long = net.trains.find(
    (t) => t.stops.at(-1)![1] - t.stops[0][2] > 2880,
  )!;
  const runs = simulate({ ...net, trains: [long] }, long.stops[0][2] + 2880);
  assert.ok(runs.length >= 3);
  assert.equal(new Set(runs.map((r) => r.id)).size, runs.length);
});
test("positions and progress are finite throughout the day", () => {
  for (let m = 0; m < 1440; m += 15)
    for (const r of simulate(net, m)) {
      assert.ok(Number.isFinite(r.x + r.y + r.speed + r.heading));
      assert.ok(r.progress >= 0 && r.progress <= 1);
    }
});

test("replay shows seconds across midnight without changing timetable precision", () => {
  const t = Date.parse("2026-12-29") / 60000;
  assert.equal(replayClock(t - 1 / 60), "23:59:59");
  assert.equal(replayClock(t), "00:00:00");
  assert.equal(replayClock(t + 1 / 60), "00:00:01");
  assert.equal(clock(t + 1 / 60), "00:00");
});
import { matchTrack } from "../src/railMatch";
test("nearby rail alignment respects direction, distance and reversed ways", () => {
  const line = [
    [72.0001, 19.02],
    [72.0001, 18.98],
  ];
  const match = matchTrack([line], [72, 19], 0)!;
  assert.equal(match.point[0], 72.0001);
  assert.ok(Math.abs(match.poses[0].angle) < 1e-6);
  assert.ok(match.poses[1].y < match.poses[0].y);
  assert.equal(matchTrack([line], [72, 19], 90), undefined);
  assert.equal(matchTrack([line], [73, 19], 0), undefined);
});
import { fresh, position } from "../src/live";
test("only fresh coordinate and station reports create pins", () => {
  const report = {
    number: "12951",
    date: "2026-12-27",
    source: "test",
    updatedAt: new Date(0).toISOString(),
  };
  assert.equal(fresh(report, 300000), undefined);
  assert.equal(fresh(report, -1), undefined);
  assert.equal(
    position({ ...report, segment: { from: "BCT", to: "ST" } }, net.stations),
    undefined,
  );
  assert.equal(
    position({ ...report, atStation: "ST" }, net.stations)?.x,
    net.stations.ST[0],
  );
});
