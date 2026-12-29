import type { Network, Train } from "./engine";
const aliases: Record<string, string> = {
  mumbai: "BCT",
  bombay: "BCT",
  mmct: "BCT",
  delhi: "NDLS",
  "new delhi": "NDLS",
  दिल्ली: "NDLS",
  मुंबई: "BCT",
  kolkata: "HWH",
  calcutta: "HWH",
  bangalore: "SBC",
  bengaluru: "SBC",
  chennai: "MAS",
  madras: "MAS",
  hyderabad: "SC",
  goa: "MAO",
  varanasi: "BSB",
  pune: "PUNE",
  jaipur: "JP",
  ahmedabad: "ADI",
};
export function matches(net: Network, query: string) {
  const q = query.trim().toLowerCase();
  const stationEntries = Object.entries(net.stations);
  const exact = aliases[q] || q.toUpperCase();
  const codes = stationEntries
    .filter(
      ([c, s]) =>
        c === exact ||
        s[2].toLowerCase().includes(q) ||
        c.startsWith(q.toUpperCase()),
    )
    .sort(([a], [b]) => Number(b === exact) - Number(a === exact))
    .map(([c]) => c);
  const words = q
    .split(/\s+/)
    .filter((s) => !["train", "trains", "expresses"].includes(s));
  const trains = net.trains
    .filter(
      (t) =>
        t.n.includes(q) ||
        words.every((s) => (t.name + " " + t.type).toLowerCase().includes(s)),
    )
    .sort(
      (a, b) =>
        Number(b.n === q) - Number(a.n === q) ||
        Number(b.n.startsWith(q)) - Number(a.n.startsWith(q)),
    );
  return { codes, trains };
}
export function direct(net: Network, from: string, to: string) {
  const options: { t: Train; start: number; end: number; count: number }[] = [];
  for (const t of net.trains) {
    const a = t.stops.findIndex((s) => t.path[s[0]] === from);
    if (a < 0) continue;
    const b = t.stops.findIndex((s, i) => i > a && t.path[s[0]] === to);
    if (b > a)
      options.push({
        t,
        start: t.stops[a][2],
        end: t.stops[b][1],
        count: b - a - 1,
      });
  }
  return options.sort((a, b) => a.end - a.start - (b.end - b.start));
}
export function near(net: Network, x: number, y: number) {
  return Object.entries(net.stations)
    .map(([code, [lng, lat, name]]) => ({
      code,
      name,
      km:
        111.195 *
        Math.hypot((x - lng) * Math.cos((y * Math.PI) / 180), y - lat),
    }))
    .sort((a, b) => a.km - b.km)
    .slice(0, 10);
}
