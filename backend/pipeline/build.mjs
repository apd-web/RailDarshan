import fs from "node:fs";
const read = (name) =>
  JSON.parse(fs.readFileSync("raw/" + name + ".json", "utf8"));
const save = (name, data) =>
  fs.writeFileSync(
    "../frontend/public/data/" + name + ".json",
    JSON.stringify(data),
  );
const round = (n) => +n.toFixed(4);
const stations = {};
for (const { geometry: g, properties: p } of read("stations").features) {
  if (!g || !p.code || !p.name) continue;
  const [x, y] = g.coordinates;
  if (x > 67 && x < 98 && y > 7 && y < 36)
    stations[p.code] = [round(x), round(y), p.name];
}
const groups = new Map();
for (const row of read("schedules")) {
  if (!groups.has(row.train_number)) groups.set(row.train_number, []);
  groups.get(row.train_number).push(row);
}
const types = {
  DEMU: "DEMU",
  MEMU: "MEMU",
  Pass: "Passenger",
  GR: "Garib Rath",
  SKr: "Sampark Kranti",
  Toy: "Heritage",
  Hyd: "Suburban",
  Klkt: "Suburban",
  Del: "Suburban",
  Raj: "Rajdhani",
  Drnt: "Duronto",
  Shtb: "Shatabdi",
  JShtb: "Shatabdi",
  SF: "Superfast",
  Exp: "Express",
  Mail: "Express",
};
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const trains = [],
  used = {},
  counts = {};
for (const { properties: p } of read("trains").features) {
  const type = /special/i.test(p.name) ? "Special" : types[p.type],
    n = p.number;
  if (!type || !/^\d{5}$/.test(n) || !groups.has(n) || !p.distance) continue;
  const rows = groups.get(n).sort((a, b) => a.id - b.id);
  const path = [],
    stops = [];
  let valid = true,
    last = -1,
    km = 0;
  for (const row of rows) {
    const { station_code: c, arrival: a, departure: d, day } = row;
    const halt = a !== d;
    if (!stations[c]) {
      if (halt) valid = false;
      continue;
    }
    const arr = minutes(a === "None" ? d : a) + (day - 1) * 1440;
    let dep = d === "None" ? arr : minutes(d) + (day - 1) * 1440;
    if (dep < arr) dep += 1440;
    if (!Number.isFinite(dep + arr) || arr < last || dep - arr > 360) {
      valid = false;
      break;
    }
    const [x, y] = stations[c];
    if (path.length) {
      const [u, v] = stations[path.at(-1)];
      const len =
        111 * Math.hypot((x - u) * Math.cos((y * Math.PI) / 180), y - v);
      if (len > Math.max(22, (arr - last) * 3.6 + 6)) {
        valid = false;
        break;
      }
      km += len;
    }
    path.push(c);
    if (halt) stops.push([path.length - 1, arr, dep]);
    last = dep;
  }
  if (
    !valid ||
    stops.length < 2 ||
    path[0] !== p.from_station_code ||
    path.at(-1) !== p.to_station_code ||
    stops[0][0] !== 0 ||
    stops.at(-1)[0] !== path.length - 1 ||
    km < p.distance * 0.65 ||
    km > p.distance * 1.3
  )
    continue;
  for (const c of path) used[c] = stations[c];
  trains.push({ n, name: p.name, type, km: p.distance, path, stops });
  counts[type] = (counts[type] || 0) + 1;
}
console.log(
  counts,
  trains.length,
  Object.keys(used).length,
  trains.some((t) => t.n === "12951"),
);
save("network", { trains, stations: used });
// Preserve the outlines of crossing polygons by projecting distant points onto a surrounding rectangle.
const clip = (ring) => {
  let out = ring;
  for (const [axis, value, sign] of [
    [0, 34, 1],
    [0, 128, -1],
    [1, -12, 1],
    [1, 55, -1],
  ]) {
    let prev = out.at(-1),
      input = out;
    out = [];
    for (const pt of input) {
      const inside = (p) => (p[axis] - value) * sign >= 0;
      if (inside(pt) !== inside(prev))
        out.push(
          pt.map(
            (v, i) =>
              prev[i] +
              ((v - prev[i]) * (value - prev[axis])) / (pt[axis] - prev[axis]),
          ),
        );
      if (inside(pt)) out.push(pt);
      prev = pt;
    }
  }
  return out.map((p) => p.map(round));
};
const polygons = (file) =>
  read(file)
    .features.flatMap(({ geometry: g }) =>
      (g.type === "MultiPolygon" ? g.coordinates : [g.coordinates]).map((p) =>
        clip(p[0]),
      ),
    )
    .filter((p) => p.length > 2);
const rivers = read("rivers_lake_centerlines")
  .features.flatMap(({ geometry: g }) =>
    g.type === "MultiLineString" ? g.coordinates : [g.coordinates],
  )
  .filter((r) => r.some(([x, y]) => x > 48 && x < 115 && y > 0 && y < 43));
save("land", { land: polygons("land"), water: polygons("lakes"), rivers });
