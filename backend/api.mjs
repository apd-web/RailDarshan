import { journey } from "./journey.mjs";
import { resource, normalize } from "./feeds.mjs";
import { readFormation } from "./formation.mjs";
// Only interpolate along adjacent stations bracketing a fresh reported distance.
function reportedSegment(route, distance) {
  if (!Array.isArray(route) || !Number.isFinite(distance)) return;
  const index = route.findIndex((stop) => stop.distance > distance);
  if (index < 1) return;
  const a = route[index - 1],
    b = route[index];
  if (
    !Number.isFinite(a.distance) ||
    !Number.isFinite(b.distance) ||
    a.distance > distance ||
    !a.stationCode ||
    !b.stationCode
  )
    return;
  return {
    from: a.stationCode,
    to: b.stationCode,
    fraction: (distance - a.distance) / (b.distance - a.distance),
  };
}
function validDate(value) {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
export function createApi(env = {}, request = fetch, now = Date.now, budget) {
  const cache = new Map(),
    pending = new Map();
  let month = "",
    used = 0;
  const requestedLimit = Number(env.STATUS_LIMIT);
  const limit =
    Number.isSafeInteger(requestedLimit) && requestedLimit > 0
      ? Math.min(27000, requestedLimit)
      : 0;
  const radar = !!env.RAILRADAR_KEY;
  const custom = !radar && !!(env.STATUS_URL && env.STATUS_KEY);
  const paused = !custom && (env.RAILRADAR_ENABLED !== "true" || !limit);
  const configured = !paused && (radar || custom);
  const firebase =
    env.FIREBASE_EMULATORS === "true" && env.NODE_ENV !== "production"
      ? {
          projectId: "demo-raildarshan",
          apiKey: "demo-raildarshan",
          appId: "demo-raildarshan",
          emulated: true,
        }
      : env.FIREBASE_PROJECT_ID && env.FIREBASE_API_KEY && env.FIREBASE_APP_ID
        ? {
            projectId: env.FIREBASE_PROJECT_ID,
            apiKey: env.FIREBASE_API_KEY,
            appId: env.FIREBASE_APP_ID,
            authDomain:
              env.FIREBASE_AUTH_DOMAIN ||
              env.FIREBASE_PROJECT_ID + ".firebaseapp.com",
          }
        : undefined;
  const unavailable = (reason) => ({
    available: false,
    reason,
    updatedAt: null,
  });
  const fallback = unavailable("unavailable");
  const ttl = 60000;
  async function lookup(n, date, feed) {
    if (paused) return unavailable("paused");
    const key = feed?.path ?? n + ":" + date,
      ts = now();
    const period = new Date(ts).toISOString().slice(0, 7);
    if (month !== period) {
      month = period;
      used = budget?.read(period) ?? 0;
    }
    if (cache.get(key)?.expires > ts) return cache.get(key).value;
    if (cache.size >= 128) {
      for (const [id, item] of cache) if (item.expires <= ts) cache.delete(id);
      if (cache.size >= 128) cache.delete(cache.keys().next().value);
    }
    if (pending.has(key)) return pending.get(key);
    if (!configured || (feed && !radar)) return unavailable("unconfigured");
    if (!(used < limit)) return unavailable("quota");
    used++;
    budget?.write(period, used);
    const job = (async () => {
      try {
        const url = new URL(
          feed
            ? "https://api.railradar.in/v1/" + feed.path
            : radar
              ? "https://api.railradar.in/v1/trains/" + n + "/live"
              : env.STATUS_URL,
        );
        if (!radar) url.searchParams.set("number", n);
        if (date) url.searchParams.set("date", date);
        const result = await request(url, {
          headers: {
            Authorization:
              "Bearer " + (radar ? env.RAILRADAR_KEY : env.STATUS_KEY),
          },
          signal: AbortSignal.timeout(feed ? 12000 : 5000),
        });
        if (!result.ok)
          return unavailable(
            {
              401: "credentials",
              403: "credentials",
              422: "not-running",
              429: "quota",
            }[result.status] || "unavailable",
          );
        const body = await result.json();
        const data = body.data;
        if (feed) {
          const payload = body.success && normalize(feed, data);
          if (!payload) return fallback;
          const value = {
            available: true,
            source: "RailRadar",
            fetchedAt: new Date(now()).toISOString(),
            ...payload,
          };
          cache.set(key, { value, expires: ts + feed.ttl });
          return value;
        }
        if (
          radar &&
          (!body.success ||
            data?.isLive !== true ||
            data.trackingMode !== "real-time" ||
            data.status !== "running")
        )
          return unavailable("no-report");
        const v = radar
            ? {
                number: data.trainNumber,
                date: data.startDate,
                source: "RailRadar",
                updatedAt: data.lastUpdatedAt,
                delayMin: data.delayMinutes,
                lastStation: data.previousHalt?.stationCode,
                position: data.currentLocation,
              }
            : body,
          age = now() - Date.parse(v.updatedAt);
        if (
          v.number !== n ||
          !validDate(v.date) ||
          (date && v.date !== date) ||
          v.isEstimate === true ||
          !(age >= 0 && age <= 300000) ||
          typeof v.source !== "string"
        )
          return fallback;
        const p = v.position;
        const coordinates =
          Number.isFinite(p?.lat) &&
          Number.isFinite(p?.lng) &&
          p.lat >= 6 &&
          p.lat <= 38 &&
          p.lng >= 66 &&
          p.lng <= 99;
        const station =
          p?.status === "at-station" && typeof p.stationCode === "string"
            ? p.stationCode
            : null;
        const segment =
          radar && p && !station && !coordinates
            ? reportedSegment(data.route, p.distanceFromOriginKm)
            : undefined;
        const value = {
          ...(radar
            ? {
                ...journey(data),
                nextStation: data.nextHalt?.stationCode,
                exceptions: Array.isArray(data.exceptions)
                  ? data.exceptions
                      .map((e) => e.type)
                      .filter((x) => typeof x === "string")
                  : [],
              }
            : {}),
          formation: readFormation(radar ? data : body),
          ...(segment ? { segment } : {}),
          ...(coordinates ? { coordinates: [p.lng, p.lat] } : {}),
          ...(station ? { atStation: station } : {}),
          ...(Number.isFinite(p?.bearingDegrees)
            ? { bearing: p.bearingDegrees }
            : {}),
          available: true,
          number: n,
          date: v.date,
          ...(Number.isFinite(v.delayMin) ? { delayMin: v.delayMin } : {}),
          ...(Number.isFinite(p?.speedKmh) &&
          p.speedKmh >= 0 &&
          p.speedKmh <= 400
            ? { speedKmh: p.speedKmh }
            : {}),
          lastStation: String(v.lastStation || ""),
          source: v.source,
          updatedAt: v.updatedAt,
          isEstimate: !coordinates,
        };
        cache.set(key, { value, expires: ts + Math.min(ttl, 300000 - age) });
        return value;
      } catch {
        return fallback;
      }
    })();
    pending.set(key, job);
    try {
      return await job;
    } finally {
      pending.delete(key);
    }
  }
  return async function api(path) {
    const url = new URL(path, "http://localhost");
    if (url.pathname === "/api/health")
      return Response.json({
        ok: true,
        service: "RailDarshan",
        configured,
        railradar: radar && configured,
        paused,
        firebase,
      });
    const feed = resource(url.pathname);
    if (feed) return Response.json(await lookup(feed.key, null, feed));
    const match = url.pathname.match(/^\/api\/trains\/(\d{5})\/live$/);
    if (!match)
      return Response.json({ error: "Unknown endpoint" }, { status: 404 });
    const date = url.searchParams.get("date");
    if (date !== null && !validDate(date))
      return Response.json({ error: "Invalid start date" }, { status: 400 });
    return Response.json(
      await lookup(
        match[1],
        date ??
          (radar
            ? null
            : new Date(now() + 19800000).toISOString().slice(0, 10)),
      ),
    );
  };
}
