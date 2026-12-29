import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
test("production server provides SPA routes, assets, paused APIs and duplicate-start protection", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "raildarshan-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const probe = createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const port = probe.address().port;
  probe.close();
  await once(probe, "close");
  const launch = () =>
    spawn(process.execPath, ["backend/server.mjs"], {
      env: {
        ...process.env,
        QUOTA_DIR: dir,
        HOST: "127.0.0.1",
        PORT: String(port),
        NODE_ENV: "production",
        RAILRADAR_ENABLED: "false",
        RAILRADAR_KEY: "private-test",
        STATUS_LIMIT: "450",
        STATUS_URL: "",
        STATUS_KEY: "",
      },
      timeout: 15000,
    });
  const child = launch();
  t.after(() => child.kill());
  await once(child.stdout, "data");
  const get = (path) => fetch("http://127.0.0.1:" + port + path);
  const health = await (await get("/api/health")).json();
  assert.equal(health.paused, true);
  assert.equal(health.configured, false);
  const me = await get("/api/v1/me");
  assert.match(me.headers.get("set-cookie"), /HttpOnly/);
  assert.equal((await me.json()).remaining, 3);
  const joined = await fetch("http://127.0.0.1:" + port + "/api/v1/waitlist", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "beta@example.org",
      plan: "team",
      consent: true,
    }),
  });
  assert.equal((await joined.json()).joined, true);
  for (const path of [
    "/api/trains/12951/live",
    "/api/stations/NDLS/board",
    "/api/disruptions",
  ])
    assert.equal((await (await get(path)).json()).reason, "paused");
  for (const path of [
    "/",
    "/pricing",
    "/nearby",
    "/map",
    "/passport",
    "/admin",
    "/train/12951",
    "/ride/12951",
    "/station/NDLS",
    "/changes",
    "/saved",
  ])
    assert.match(await (await get(path)).text(), /RailDarshan/);
  for (const path of [
    "/api/unknown",
    "/backend/.env",
    "/.git/config.json",
    "/missing.js",
  ])
    assert.equal((await get(path)).status, 404);
  assert.match((await get("/sw.js")).headers.get("content-type"), /javascript/);
  assert.equal((await get("/data/network.json")).status, 200);
  assert.equal((await once(launch(), "exit"))[0], 0);
});
