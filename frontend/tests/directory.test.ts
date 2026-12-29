import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { matches, direct, near } from "../src/directory";
import type { Network } from "../src/engine";
const net: Network = JSON.parse(
  readFileSync(new URL("../public/data/network.json", import.meta.url), "utf8"),
);
test("directory aliases, numbers and nearby stations", () => {
  assert.equal(matches(net, "12951").trains[0].n, "12951");
  assert.equal(matches(net, "मुंबई").codes[0], "BCT");
  assert.equal(matches(net, "Delhi").codes[0], "NDLS");
  const [x, y] = net.stations.NDLS;
  assert.equal(near(net, x, y)[0].km, 0);
});
test("direct routes use ordered halts and sort by duration across midnight", () => {
  const options = direct(net, "BCT", "NDLS");
  assert.ok(options.some((o) => o.t.n === "12951"));
  assert.ok(!options.some((o) => o.t.n === "12952"));
  const times = options.map((o) => o.end - o.start);
  assert.ok(times.every((t) => t > 0));
  assert.deepEqual(
    times,
    [...times].sort((a, b) => a - b),
  );
});
