const num = (x) => typeof x === "number" && Number.isFinite(x);
const id = (x) => typeof x === "string" && /^\d{5}$/.test(x);
const text = (x) => (typeof x === "string" ? x.slice(0, 160) : undefined);
const point = (p) =>
  Array.isArray(p) &&
  num(p[0]) &&
  num(p[1]) &&
  p[0] >= 65 &&
  p[0] <= 100 &&
  p[1] >= 5 &&
  p[1] <= 39;
function kind(t) {
  const s = (t.type + " " + t.name).toLowerCase();
  if (/\blocal\b|\bemu\b/.test(s)) return "Suburban";
  for (const k of [
    "MEMU",
    "DEMU",
    "Suburban",
    "Garib Rath",
    "Amrit Bharat",
    "Tejas",
    "Sampark Kranti",
    "Heritage",
    "Parcel",
    "Freight",
    "Special",
    "Passenger",
  ])
    if (s.includes(k.toLowerCase())) return k;
  if (s.includes("vande bharat")) return "Vande Bharat";
  for (const k of ["Shatabdi", "Duronto", "Rajdhani", "Superfast"])
    if (s.includes(k.toLowerCase())) return k;
  if (/express|mail|\bexp\b|garib rath/.test(s)) return "Express";
}
export function resource(path) {
  const m = path.match(
    /^\/api\/(stations|trains)\/([A-Z0-9]{1,8})\/(board|schedule|route)$/,
  );
  if (path === "/api/disruptions")
    return { name: "disruptions", path: "trains/exceptions", ttl: 300000 };
  if (!m) return;
  const [, group, key, name] = m;
  if (group === "stations" && name === "board")
    return { name, key, path: "stations/" + key + "/live?hours=2", ttl: 90000 };
  if (group === "trains" && id(key) && name !== "board")
    return {
      name,
      key,
      path:
        "trains/" +
        key +
        (name === "route"
          ? "/route?format=geojson&stops=true"
          : "?haltsOnly=true"),
      ttl: 21600000,
    };
}
export function normalize({ name, key }, data) {
  if (name === "schedule") {
    const t = data?.train;
    if (!t || t.number !== key || !kind(t) || !Array.isArray(data.route))
      return;
    const stops = data.route
      .filter((r) => r.isHalt !== false)
      .map((r) => ({
        code: text(r.station?.code),
        name: text(r.station?.name),
        lat: r.station?.lat,
        lng: r.station?.lng,
        arrival: text(r.arrival),
        departure: text(r.departure),
        day: r.arrivalDay ?? r.departureDay,
        distance: r.distance,
        platform: r.platform,
      }));
    if (stops.length < 2 || !stops.every((s) => s.code && s.name)) return;
    return {
      number: key,
      name: text(t.name),
      category: kind(t),
      km: t.distance,
      days: Array.isArray(t.runDays)
        ? t.runDays.filter((d) => typeof d === "string")
        : [],
      stops,
    };
  }
  if (name === "route") {
    const coords = data?.geojson?.geometry?.coordinates;
    if (
      data?.trainNumber !== key ||
      data.geojson?.geometry?.type !== "LineString" ||
      !Array.isArray(coords) ||
      coords.length < 2 ||
      !coords.every(point)
    )
      return;
    return { number: key, coordinates: coords.map((p) => p.slice(0, 2)) };
  }
  if (!Array.isArray(data?.trains)) return;
  if (name === "board") {
    if (data.station?.code !== key) return;
    return {
      station: key,
      name: text(data.station.name),
      trains: data.trains
        .filter((r) => id(r.train?.number) && kind(r.train) && r.live)
        .map(({ train: t, live: l, stop: s }) => ({
          number: t.number,
          name: text(t.name),
          date: l.startDate,
          status: l.type,
          arrival: l.expectedArrivalTime,
          departure: l.expectedDepartureTime,
          delay: l.delayMinutes,
          platform: s?.platform,
          source: t.source,
          destination: t.destination,
        })),
    };
  }
  if (name === "disruptions")
    return {
      updatedAt: data.summary?.updatedAt,
      trains: data.trains
        .filter(
          (t) =>
            id(t.trainNumber) && kind({ name: t.trainName, type: t.trainType }),
        )
        .map((t) => ({
          number: t.trainNumber,
          name: text(t.trainName),
          date: t.startDate,
          status: t.primaryType || t.status,
        })),
    };
}
