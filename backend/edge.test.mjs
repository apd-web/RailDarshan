import test from "node:test";
import assert from "node:assert/strict";
import worker from "./edge.mjs";
import { localStore } from "./localStore.mjs";

test("worker uses the database binding and never forwards provider credentials", async (t) => {
  const db = localStore(":memory:");
  t.after(() => db.close());
  const env = {
    RAILRADAR_KEY: "unused",
    RAILRADAR_ENABLED: "true",
    STATUS_LIMIT: 500,
    RATE: { limit: async () => ({ success: true }) },
    DB: {
      prepare: (sql) => ({
        bind: (...args) => ({
          all: async () => ({ results: await db.query(sql, ...args) }),
        }),
      }),
    },
  };
  const call = (path, options) =>
    worker.fetch(
      new Request("https://example.org/api/v1/" + path, options),
      env,
    );
  const health = await (await call("health")).json();
  assert.equal(health.paused, true);
  assert.equal(health.configured, false);
  const response = await call("me");
  assert.match(response.headers.get("Set-Cookie"), /Secure/);
  assert.equal((await response.json()).remaining, 3);
  const body = JSON.stringify({
    email: "example@example.org",
    consent: true,
    plan: "team",
  });
  assert.equal(
    (
      await call("waitlist", {
        method: "POST",
        body,
        headers: {
          "Content-Type": "application/json",
          "Content-Length": String(body.length),
        },
      })
    ).status,
    200,
  );
  assert.equal((await db.query("SELECT plan FROM waitlist"))[0].plan, "team");
  env.RATE.limit = async () => ({ success: false });
  assert.equal((await call("me")).status, 429);
});
