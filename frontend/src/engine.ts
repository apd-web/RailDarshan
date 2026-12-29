export const colors = {
  "Vande Bharat": "#96d5ff",
  DEMU: "#64dbf2",
  MEMU: "#ffc56d",
  Suburban: "#ff8db4",
  Passenger: "#53ce86",
  "Garib Rath": "#aac16f",
  "Sampark Kranti": "#f59863",
  Heritage: "#eb94ff",
  Special: "#eb7446",
  Parcel: "#9eafff",
  Freight: "#92aba7",
  Tejas: "#ffab3f",
  "Amrit Bharat": "#fc9244",
  Rajdhani: "#ff667a",
  Duronto: "#ffc653",
  Shatabdi: "#bd93ff",
  Superfast: "#34e2bb",
  Express: "#56aeff",
};
export type Category = keyof typeof colors;
export type Station = [number, number, string];
export type Train = {
  n: string;
  name: string;
  type: Category;
  km: number;
  geometry?: [number, number][];
  path: string[];
  stops: [number, number, number][];
  dist: number[];
};
export type Network = { stations: Record<string, Station>; trains: Train[] };
export type Run = {
  id: string;
  n: string;
  start: number;
  x: number;
  y: number;
  heading: number;
  speed: number;
  progress: number;
  next: number;
  halt: boolean;
};
export function prepare(net: Network) {
  for (const t of net.trains) {
    let total = 0;
    t.dist = t.path.map((c, i) => {
      const [x, y] = net.stations[c],
        [u, v] = net.stations[t.path[i - 1] || c];
      total += Math.hypot((x - u) * Math.cos((y * Math.PI) / 180), y - v);
      return total;
    });
  }
  return net;
}
export function locate(
  t: Train,
  stations: Network["stations"],
  time: number,
  start: number,
  delay = 0,
): Run | undefined {
  const local = time - start * 1440 - delay,
    s = t.stops;
  if (local < s[0][2] || local >= s.at(-1)![1]) return;
  const next = s.findIndex((stop) => stop[1] > local);
  const [from, ar, dep] = s[next - 1],
    [to, end] = s[next];
  const halt = local < dep,
    d = t.dist;
  const length = d[to] - d[from];
  const offset = d[from] + (halt ? 0 : (length * (local - dep)) / (end - dep));
  let i = from;
  while (i < to - 1 && d[i + 1] <= offset) i++;
  const f = (offset - d[i]) / (d[i + 1] - d[i] || 1);
  const [x, y] = stations[t.path[i]],
    [u, v] = stations[t.path[i + 1]];
  return {
    id: t.n + ":" + start,
    n: t.n,
    start,
    x: x + (u - x) * f,
    y: y + (v - y) * f,
    heading: Math.atan2(u - x, (v - y) / 0.93),
    speed: halt
      ? 0
      : Math.round(((length / d.at(-1)!) * t.km * 60) / (end - dep)),
    progress: offset / d.at(-1)!,
    next,
    halt,
  };
}
// A synthetic daily replay. The archive does not contain operating calendars.
export function simulate(net: Network, time: number) {
  const runs: Run[] = [];
  for (const t of net.trains) {
    for (
      let start = Math.floor(time / 1440);
      start * 1440 + t.stops.at(-1)![1] > time;
      start--
    ) {
      const r = locate(t, net.stations, time, start);
      if (r) runs.push(r);
    }
  }
  return runs;
}
export const clock = (m: number) =>
  new Date(Math.floor(m) * 60000).toISOString().slice(11, 16);
export const date = (day: number) =>
  new Date(day * 86400000).toISOString().slice(0, 10);
export const ist = () => Date.now() / 60000 + 330;
export const replayClock = (minutes: number) =>
  new Date(Math.floor(minutes * 60 + 1e-6) * 1000).toISOString().slice(11, 19);
