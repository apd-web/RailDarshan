export const plans = [
  { id: "guest", price: 0, daily: 3, saved: 3, seats: 1, monitors: 1 },
  { id: "free", price: 0, daily: 10, saved: 10, seats: 1, monitors: 1 },
  {
    id: "pro",
    price: 49,
    daily: 25,
    saved: 100,
    seats: 1,
    monitors: 3,
    waitlist: true,
  },
  {
    id: "team",
    price: 499,
    daily: 100,
    saved: 500,
    seats: 5,
    monitors: 10,
    waitlist: true,
  },
];
const indiaDay = (now) => new Date(now + 19800000).toISOString().slice(0, 10);
const invalid = () =>
  Response.json({ error: "invalid-input" }, { status: 400 });
const fail = (reason, status) =>
  Response.json({ available: false, reason }, { status });
// Verify the ID token with the configured Firebase project. No UID or plan is
// accepted directly from browser input.
export async function identify(token, env) {
  if (!token || !env.FIREBASE_API_KEY) return;
  const domain =
    env.FIREBASE_EMULATORS === "true" && env.NODE_ENV !== "production"
      ? "http://127.0.0.1:9099/identitytoolkit.googleapis.com"
      : "https://identitytoolkit.googleapis.com";
  const r = await fetch(
    domain +
      "/v1/accounts:lookup?key=" +
      encodeURIComponent(env.FIREBASE_API_KEY),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
      signal: AbortSignal.timeout(7000),
    },
  );
  if (!r.ok) return;
  const u = (await r.json()).users?.[0];
  if (u && !u.disabled) return u.localId;
}
export function betaApi({ db, env, rail, verify = identify, now = Date.now }) {
  const query = db.query;
  async function one(...args) {
    return (await query(...args))[0];
  }
  return async function handle(request) {
    const url = new URL(request.url),
      path = url.pathname.replace(/^\/api\/v1\//, "/api/"),
      method = request.method;
    const json = (data) => Response.json(data);
    const result = () => rail(path + url.search);
    if (!["GET", "POST", "DELETE"].includes(method)) return fail("method", 405);
    if (method === "GET" && path === "/api/plans")
      return json({ plans, checkout: false, beta: true });
    const live = path.match(/^\/api\/trains\/(\d{5})\/live$/);
    const admin = path.startsWith("/api/admin/");
    const internal =
      admin ||
      live ||
      [
        "/api/me",
        "/api/me/history",
        "/api/me/usage",
        "/api/me/entitlements",
        "/api/passport",
        "/api/waitlist",
      ].includes(path);
    if (!internal) {
      if (method !== "GET") return fail("method", 405);
      if (
        (await one("SELECT value FROM settings WHERE key='pause'"))?.value ===
        "1"
      ) {
        if (path === "/api/health")
          return json({
            ...(await (await result()).json()),
            paused: true,
            configured: false,
          });
        return fail("paused", 200);
      }
      return result();
    }
    if (request.headers.get("sec-fetch-site") === "cross-site")
      return fail("origin", 403);
    let data;
    if (method !== "GET") {
      if (
        !(request.headers.get("content-type") || "").startsWith(
          "application/json",
        )
      )
        return invalid();
      try {
        data = await request.json();
      } catch {
        return invalid();
      }
      if (!data || typeof data !== "object") return invalid();
    }
    const ts = now(),
      day = indiaDay(ts);
    if (path === "/api/waitlist" && method === "POST") {
      const email =
        typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
      if (
        !data.consent ||
        data.consent !== true ||
        email.length > 254 ||
        !/^\S+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !["team", "pro"].includes(data.plan)
      )
        return invalid();
      await query(
        "INSERT OR IGNORE INTO waitlist VALUES(?,?,?)",
        email,
        data.plan,
        new Date(ts).toISOString(),
      );
      return json({ joined: true });
    }
    if (path === "/api/waitlist") return fail("method", 405);
    const token = request.headers
      .get("Authorization")
      ?.match(/^Bearer (.+)$/)?.[1];
    const uid = token && (await verify(token, env));
    if (token && !uid) return fail("sign-in", 401);
    const allowed = !!uid && !!env.ADMIN_UIDS?.split(",").includes(uid);
    if (admin) {
      if (!allowed) return fail("forbidden", 403);
      if (
        method === "POST" &&
        path === "/api/admin/feature-flags" &&
        typeof data.paused === "boolean"
      ) {
        await query(
          "INSERT OR REPLACE INTO settings VALUES('pause',?)",
          data.paused ? "1" : "0",
        );
        await query(
          "INSERT INTO audit(actor,event,stamp) VALUES(?,?,?)",
          uid,
          data.paused ? "pause" : "clear-pause",
          new Date(ts).toISOString(),
        );
      } else if (method !== "GET" || path !== "/api/admin/overview")
        return invalid();
      return json({
        waitlist: await query(
          "SELECT plan,count(*) AS total FROM waitlist GROUP BY plan",
        ),
        today: await one(
          "SELECT count(*) AS unlocked,count(distinct subject) AS visitors FROM unlocks WHERE day=?",
          day,
        ),
        pause:
          (await one("SELECT value FROM settings WHERE key='pause'"))?.value ===
          "1",
        audit: await query(
          "SELECT event,stamp FROM audit ORDER BY id DESC LIMIT 20",
        ),
      });
    }
    if (path === "/api/me/history") {
      if (!uid) return fail("sign-in", 401);
      if (method === "POST") {
        if (typeof data.train !== "string" || !/^\d{5}$/.test(data.train))
          return invalid();
        await query(
          "INSERT OR REPLACE INTO recent(uid,train) VALUES(?,?)",
          uid,
          data.train,
        );
        await query(
          "DELETE FROM recent WHERE uid=? AND id NOT IN (SELECT id FROM recent WHERE uid=? ORDER BY id DESC LIMIT 8)",
          uid,
          uid,
        );
      }
      if (method === "DELETE")
        await query("DELETE FROM recent WHERE uid=?", uid);
      return json(
        (
          await query(
            "SELECT train FROM recent WHERE uid=? ORDER BY id DESC LIMIT 8",
            uid,
          )
        ).map((r) => r.train),
      );
    }
    if (path === "/api/passport") {
      if (!uid) return fail("sign-in", 401);
      if (method === "POST") {
        const { train, taken, note } = data;
        if (
          typeof train !== "string" ||
          !/^\d{5}$/.test(train) ||
          typeof note !== "string" ||
          note.length > 400 ||
          typeof taken !== "string" ||
          !/^\d{4}-\d\d-\d\d$/.test(taken) ||
          taken > day ||
          !Number.isFinite(Date.parse(taken)) ||
          new Date(taken).toISOString().slice(0, 10) !== taken
        )
          return invalid();
        await query(
          "INSERT INTO passport VALUES(?,?,?,?,?) ON CONFLICT(uid,train,taken) DO UPDATE SET note=excluded.note",
          uid,
          crypto.randomUUID(),
          train,
          taken,
          note,
        );
      }
      if (method === "DELETE" && typeof data.id !== "string") return invalid();
      if (method === "DELETE")
        await query("DELETE FROM passport WHERE uid=? AND id=?", uid, data.id);
      return json(
        await query(
          "SELECT id,train,taken,note FROM passport WHERE uid=? ORDER BY taken DESC",
          uid,
        ),
      );
    }
    if (method !== "GET") return fail("method", 405);
    if (
      live &&
      ((await (await rail("/api/health")).json()).paused ||
        (await one("SELECT value FROM settings WHERE key='pause'"))?.value ===
          "1")
    )
      return fail("paused", 200);
    // A random opaque, server-issued session identifier stores no client claims.
    const sid = request.headers
      .get("cookie")
      ?.match(/(?:^|; *)rd_session=([0-9a-f-]{36})(?:;|$)/)?.[1];
    let guest =
      sid &&
      (await one("SELECT id FROM sessions WHERE id=? AND expires>?", sid, ts));
    let cookie;
    if (!guest && !uid) {
      guest = { id: crypto.randomUUID() };
      await query(
        "INSERT INTO sessions VALUES(?,?)",
        guest.id,
        ts + 2592000000,
      );
      cookie =
        "rd_session=" +
        guest.id +
        "; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000" +
        (url.protocol === "https:" || env.NODE_ENV === "production"
          ? "; Secure"
          : "");
    }
    const subject = uid ? "user:" + uid : "guest:" + guest.id,
      plan = plans[uid ? 1 : 0];
    if (uid && guest)
      await query(
        "INSERT OR IGNORE INTO unlocks SELECT day,?,journey FROM unlocks WHERE day=? AND subject=? AND journey NOT IN (SELECT journey FROM unlocks WHERE day=? AND subject=?) LIMIT max(0,?-(SELECT count(*) FROM unlocks WHERE day=? AND subject=?))",
        subject,
        day,
        "guest:" + guest.id,
        day,
        subject,
        plan.daily,
        day,
        subject,
      );
    const keys = async () =>
      (
        await query(
          "SELECT journey FROM unlocks WHERE day=? AND subject=?",
          day,
          subject,
        )
      ).map((x) => x.journey);
    const list = await keys();
    const quota = () => fail(uid ? "daily-limit" : "sign-in", uid ? 429 : 401);
    let response;
    if (live) {
      const date = url.searchParams.get("date");
      if (
        list.length >= plan.daily &&
        !list.some((k) =>
          date ? k === live[1] + ":" + date : k.startsWith(live[1] + ":"),
        )
      )
        return quota();
      const raw = await result(),
        value = await raw.clone().json();
      if (!value.available) return raw;
      const journey = value.number + ":" + value.date;
      if (!list.includes(journey)) {
        await query(
          "INSERT OR IGNORE INTO unlocks SELECT ?,?,? WHERE (SELECT count(*) FROM unlocks WHERE day=? AND subject=?)<?",
          day,
          subject,
          journey,
          day,
          subject,
          plan.daily,
        );
        if (!(await keys()).includes(journey)) return quota();
      }
      response = raw;
    } else {
      response = json({
        plan,
        day,
        used: list.length,
        remaining: Math.max(0, plan.daily - list.length),
        admin: allowed,
        checkout: false,
      });
    }
    if (cookie) response.headers.set("Set-Cookie", cookie);
    return response;
  };
}
