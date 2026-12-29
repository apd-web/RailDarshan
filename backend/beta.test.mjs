import test from "node:test";
import assert from "node:assert/strict";
import { betaApi } from "./beta.mjs";
import { localStore } from "./localStore.mjs";

function setup(t) {
  const db = localStore(":memory:");
  t.after(() => db.close());
  let time = Date.parse("2026-12-29T18:29:59Z"),
    calls = 0;
  const rail = async (path) => {
    if (path === "/api/health") return Response.json({ paused: false });
    calls++;
    const url = new URL(path, "https://example.org");
    const number = url.pathname.split("/")[3];
    return Response.json({
      number,
      date: url.searchParams.get("date") || "2026-12-29",
      available: number !== "00000",
    });
  };
  const handle = betaApi({
    db,
    rail,
    env: { ADMIN_UIDS: "owner" },
    now: () => time,
    verify: async (token) => (token === "invalid" ? undefined : token),
  });
  let cookie = "";
  async function api(path, user, data, method = data ? "POST" : "GET") {
    const headers = { "Content-Type": "application/json", cookie };
    if (user) headers.Authorization = "Bearer " + user;
    const res = await handle(
      new Request("https://example.org/api/v1/" + path, {
        method,
        headers,
        body: JSON.stringify(data),
      }),
    );
    if (res.headers.has("Set-Cookie"))
      cookie = res.headers.get("Set-Cookie").split(";")[0];
    return { status: res.status, ...(await res.json()) };
  }
  return { api, advance: () => (time += 1000), calls: () => calls };
}
const live = (n) => "trains/" + n + "/live";
test("origin date, repeats, quota merge and midnight IST", async (t) => {
  const { api, advance, calls } = setup(t);
  assert.equal((await api("me")).remaining, 3);
  await api(live("00000"));
  await api(live(12951));
  await api(live(12951));
  await api(live(12951) + "?date=2026-12-28");
  await api(live(12952));
  assert.equal((await api(live(12953))).status, 401);
  assert.equal(calls(), 5);
  assert.equal((await api("me", "alice")).remaining, 7);
  for (let i = 0; i < 7; i++) await api(live(12953 + i), "alice");
  assert.equal((await api(live(12960), "alice")).status, 429);
  assert.equal((await api(live(12951), "alice")).available, true);
  advance();
  assert.equal((await api("me", "alice")).remaining, 10);
});
test("parallel requests cannot unlock more journeys", async (t) => {
  const { api } = setup(t);
  await api("me");
  const responses = await Promise.all(
    Array.from({ length: 12 }, (_, i) => api(live(12000 + i))),
  );
  assert.equal(responses.filter((r) => r.available).length, 3);
});
test("waitlist consent, duplicate submissions, admin pause and no checkout", async (t) => {
  const { api, calls } = setup(t);
  const entry = { email: "test@example.org", plan: "pro" };
  assert.equal((await api("plans")).checkout, false);
  assert.equal((await api("waitlist", null, entry)).status, 400);
  for (let i = 0; i < 2; i++)
    assert.ok(
      (await api("waitlist", null, { ...entry, consent: true })).joined,
    );
  assert.equal((await api("admin/overview", "alice")).status, 403);
  assert.deepEqual((await api("admin/overview", "owner")).waitlist, [
    { plan: "pro", total: 1 },
  ]);
  await api("admin/feature-flags", "owner", { paused: true });
  assert.ok((await api("health")).paused);
  assert.equal((await api(live(12951))).reason, "paused");
  assert.equal(calls(), 0);
});
test("passport records scoped to verified owner", async (t) => {
  const { api } = setup(t);
  assert.equal((await api("passport", "invalid")).status, 401);
  assert.equal((await api("passport")).status, 401);
  const trip = { train: "12951", taken: "2026-12-22", note: "Delhi" };
  const { id } = (await api("passport", "alice", trip))[0];
  assert.ok(id);
  assert.equal((await api("passport", "bob", { id }, "DELETE"))[0], undefined);
  assert.equal((await api("passport", "alice"))[0].note, trip.note);
  assert.equal(
    (await api("passport", "alice", { id }, "DELETE"))[0],
    undefined,
  );
});
test("recent history is bounded, deduplicated, erasable and private", async (t) => {
  const { api } = setup(t);
  for (let i = 0; i < 10; i++)
    await api("me/history", "alice", { train: String(12951 + i) });
  const recent = await api("me/history", "alice", { train: "12954" });
  assert.equal(recent[0], "12954");
  assert.equal(recent[8], undefined);
  assert.equal((await api("me/history", "bob"))[0], undefined);
  assert.equal((await api("me/history", "alice", {}, "DELETE"))[0], undefined);
});
