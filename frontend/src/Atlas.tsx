import type { Position as Run } from "./live";
import { useRef, useMemo, useLayoutEffect, useState } from "react";
import { colors, type Network, type Train } from "./engine";
type Point = [number, number];
export type Earth = { land: Point[][]; water: Point[][]; rivers: Point[][] };
export type Camera = { x: number; y: number; z: number };
export const home = { x: 80.5, y: 22, z: 1 };
const cities: Record<string, string> = {
  NDLS: "New Delhi",
  BCT: "Mumbai",
  HWH: "Kolkata",
  MAS: "Chennai",
  SBC: "Bengaluru",
  SC: "Hyderabad",
  ADI: "Ahmedabad",
  JP: "Jaipur",
  BPL: "Bhopal",
  LKO: "Lucknow",
  PNBE: "Patna",
  BBS: "Bhubaneswar",
  GHY: "Guwahati",
  NGP: "Nagpur",
  ERS: "Kochi",
  ASR: "Amritsar",
  JAT: "Jammu",
  PUNE: "Pune",
  VSKP: "Visakhapatnam",
  R: "Raipur",
  BSB: "Varanasi",
  JU: "Jodhpur",
  CDG: "Chandigarh",
  RNC: "Ranchi",
};
const labels: [number, number, string][] = [
  [66, 15, "Arabian Sea"],
  [88, 13, "Bay of Bengal"],
  [80.8, 6.8, "SRI LANKA"],
  [68, 29, "PAKISTAN"],
  [84, 28.6, "NEPAL"],
  [90, 24, "BANGLADESH"],
  [96, 19, "MYANMAR"],
  [91, 33, "TIBETAN PLATEAU"],
  [71, 36, "HINDU KUSH"],
];
function lines(paths: number[][][]) {
  const p = new Path2D();
  for (const line of paths)
    line.forEach(([x, y], i) => (i ? p.lineTo(x, -y) : p.moveTo(x, -y)));
  return p;
}
type Props = {
  net: Network;
  earth: Earth;
  view: Camera;
  move: (v: Camera) => void;
  runs: Run[];
  pick: (r: Run) => void;
  station: (c: string) => void;
  selected?: Train;
  segment?: { from: string; to: string };
  active?: Run;
  tracks: boolean;
  showCities: boolean;
  light: boolean;
};
export function Atlas({
  net,
  earth,
  view,
  move,
  runs,
  pick,
  station,
  selected,
  segment,
  active,
  tracks,
  showCities,
  light,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null),
    hits = useRef<[number, number, Run | string][]>([]);
  const pointers = useRef(new Map<number, Point>()),
    drag = useRef(false);
  const [[w, h], size] = useState([0, 0]);
  const scale = Math.min(w / (w < 690 ? 30 : 39), h / 34) * view.z;
  const cx = w * (w > 900 ? 0.55 : 0.5),
    cy = h * (w < 690 && selected ? 0.18 : 0.46);
  const lon = (x: number) => cx + (x - view.x) * scale * 0.93,
    lat = (y: number) => cy - (y - view.y) * scale;
  const paths = useMemo(() => {
    const seen = new Set<string>(),
      edges: number[][][] = [];
    for (const t of net.trains)
      for (let i = 1; i < t.path.length; i++) {
        const a = t.path[i - 1],
          b = t.path[i],
          key = [a, b].sort().join("/");
        if (!seen.has(key)) {
          seen.add(key);
          edges.push([
            net.stations[a].slice(0, 2),
            net.stations[b].slice(0, 2),
          ] as number[][]);
        }
      }
    return {
      land: lines(earth.land),
      water: lines(earth.water),
      rivers: lines(earth.rivers),
      rail: lines(edges),
      byNumber: new Map(net.trains.map((t) => [t.n, t])),
    };
  }, [net, earth]);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      size([entry.contentRect.width, entry.contentRect.height]),
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (!w || !h) return;
    const canvas = ref.current!,
      c = canvas.getContext("2d")!,
      ratio = Math.min(2, devicePixelRatio);
    if (
      canvas.width !== Math.round(w * ratio) ||
      canvas.height !== Math.round(h * ratio)
    ) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    const sea = light ? "#bddceb" : "#061524",
      land = light ? "#edf1eb" : "#162c3b",
      ink = light ? "#17374c" : "#e0ecfa";
    c.fillStyle = sea;
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(lon(0), lat(0));
    c.scale(scale * 0.93, scale);
    function stroke(path: Path2D, color: string, width: number) {
      c.strokeStyle = color;
      c.lineWidth = width / scale;
      c.stroke(path);
    }
    c.fillStyle = land;
    c.fill(paths.land);
    stroke(paths.land, light ? "#9abeca" : "#325369", 1.3);
    c.fillStyle = sea;
    c.fill(paths.water);
    stroke(paths.rivers, light ? "#abd1e7" : "#10212e", 1.1);
    if (tracks) {
      stroke(paths.rail, light ? "#a2bdca" : "#34566d", 1.35);
      stroke(paths.rail, light ? "#fff8" : "#7fbbd633", 0.6);
    }
    if (selected) {
      const p = lines([
        selected.geometry ??
          selected.path.map((k) => net.stations[k].slice(0, 2) as number[]),
      ]);
      stroke(p, "#02111e99", 6);
      stroke(p, colors[selected.type], 3);
    }
    c.restore();
    if (segment) {
      const a = net.stations[segment.from],
        b = net.stations[segment.to];
      if (a && b) {
        c.save();
        c.strokeStyle = "#ffba53";
        c.lineWidth = 4;
        c.setLineDash([7, 6]);
        c.beginPath();
        c.moveTo(lon(a[0]), lat(a[1]));
        c.lineTo(lon(b[0]), lat(b[1]));
        c.stroke();
        c.setLineDash([]);
        for (const p of [a, b]) {
          c.beginPath();
          c.arc(lon(p[0]), lat(p[1]), 7, 0, 2 * Math.PI);
          c.stroke();
        }
        c.restore();
      }
    }
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const [a, b, name] of labels) {
      const ocean = name.includes("Sea") || name.includes("Bay");
      c.font = ocean ? "italic 16px Georgia" : "bold 10px Manrope Variable";
      c.letterSpacing = ocean ? "2px" : "3px";
      c.fillStyle = light ? "#43658099" : "#88abc28c";
      c.fillText(name, lon(a), lat(b));
    }
    c.letterSpacing = "0px";
    hits.current = [];
    const taken: number[][] = [];
    function free(x: number, y: number, rx: number, ry: number, force = false) {
      if (
        x < 0 ||
        y < 0 ||
        x > w ||
        y > h ||
        (!force &&
          taken.some(
            ([a, b, u, v]) =>
              Math.abs(x - a) < rx + u && Math.abs(y - b) < ry + v,
          ))
      )
        return false;
      taken.push([x, y, rx, ry]);
      return true;
    }
    if (showCities) {
      const names = { ...cities };
      if (view.z > 3)
        for (const [k, [a, b, name]] of Object.entries(net.stations))
          if (!names[k] && lon(a) > 0 && lon(a) < w && lat(b) > 0 && lat(b) < h)
            names[k] = name;
      for (const [code, name] of Object.entries(names)) {
        const [a, b] = net.stations[code],
          x = lon(a),
          y = lat(b),
          major = code in cities;
        c.font = major
          ? "750 12px Manrope Variable"
          : "600 10px Manrope Variable";
        const len = c.measureText(name).width / 2;
        if (!free(x, y - 10, len + 4, 12)) continue;
        c.lineWidth = 3;
        c.strokeStyle = land;
        c.fillStyle = ink;
        c.beginPath();
        c.arc(x, y, 2.5, 0, 7);
        c.stroke();
        c.fill();
        c.strokeText(name, x, y - 12);
        c.fillText(name, x, y - 12);
        hits.current.push([x, y - 9, code]);
      }
    }
    const ordered = runs.filter((r) => r.id !== active?.id);
    if (active) ordered.unshift(active);
    for (const r of ordered) {
      const t = paths.byNumber.get(r.n)!,
        x = lon(r.x),
        y = lat(r.y),
        current = r.id === active?.id;
      if (!free(x, y, view.z > 4 ? 31 : 14, 14, current)) continue;
      c.save();
      c.translate(x, y);
      const color = colors[t.type];
      if (selected && !current) c.globalAlpha = 0.45;
      c.rotate(r.heading ?? 0);
      c.shadowColor = color;
      c.shadowBlur = current ? 18 : 6;
      c.fillStyle = color;
      c.strokeStyle = "#061422";
      c.lineWidth = 1.6;
      c.beginPath();
      if (r.heading === undefined) c.arc(0, 0, 7, 0, Math.PI * 2);
      else {
        c.roundRect(-7, -13, 14, 26, [7, 7, 3, 3]);
        c.strokeStyle = "white";
        c.lineWidth = 1.5;
      }
      c.fill();
      c.stroke();
      c.shadowBlur = 0;
      if (r.heading !== undefined) {
        c.fillStyle = "#122a46";
        c.beginPath();
        c.roundRect(-5, -9, 10, 6, 2);
        c.fill();
        c.fillStyle = "white";
        c.fillRect(-3.8, 0, 7.6, 8);
        c.fillStyle = "#385579";
        c.fillRect(-2.8, 1, 5.6, 2);
        c.fillRect(-2.8, 5, 5.6, 2);
      }
      c.rotate(-(r.heading ?? 0));
      if (current) {
        c.strokeStyle = color;
        c.beginPath();
        c.arc(0, 0, 17, 0, 7);
        c.stroke();
      }
      if (view.z > 4 || current) {
        c.fillStyle = "#091b2d";
        c.fillRect(-22, 14, 44, 16);
        c.fillStyle = "white";
        c.font = "bold 11px monospace";
        c.fillText(r.n, 0, 22);
      }
      c.restore();
      hits.current.unshift([x, y, r]);
    }
  });
  function zoom(factor: number, x: number, y: number) {
    const z = Math.min(100, Math.max(0.8, view.z * factor)),
      diff = (1 - view.z / z) / scale;
    move({
      z,
      x: view.x + ((x - cx) * diff) / 0.93,
      y: view.y - (y - cy) * diff,
    });
  }
  const hit = (x: number, y: number) =>
    hits.current.find(
      ([a, b, obj]) =>
        Math.abs(x - a) < (typeof obj === "string" ? 31 : 14) &&
        Math.abs(y - b) < 14,
    );
  return (
    <canvas
      aria-label="Interactive railway map"
      ref={ref}
      onWheel={(e) =>
        zoom(
          Math.exp(-e.deltaY * 0.002),
          e.nativeEvent.offsetX,
          e.nativeEvent.offsetY,
        )
      }
      onDoubleClick={(e) =>
        zoom(1.8, e.nativeEvent.offsetX, e.nativeEvent.offsetY)
      }
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
        drag.current = pointers.current.size > 1;
      }}
      onPointerMove={(e) => {
        const old = pointers.current.get(e.pointerId),
          x = e.clientX,
          y = e.clientY;
        if (!old) {
          const obj = hit(e.nativeEvent.offsetX, e.nativeEvent.offsetY)?.[2];
          e.currentTarget.style.cursor = obj ? "pointer" : "grab";
          e.currentTarget.title =
            typeof obj === "string"
              ? net.stations[obj][2]
              : obj
                ? obj.n + " · " + paths.byNumber.get(obj.n)?.name
                : "";
          return;
        }
        if (!drag.current && Math.hypot(x - old[0], y - old[1]) < 4) return;
        drag.current = true;
        pointers.current.set(e.pointerId, [x, y]);
        if (pointers.current.size === 2) {
          const [, p] = [...pointers.current].find(
            ([id]) => id !== e.pointerId,
          )!;
          zoom(
            Math.hypot(x - p[0], y - p[1]) /
              Math.max(1, Math.hypot(old[0] - p[0], old[1] - p[1])),
            cx,
            cy,
          );
        } else
          move({
            ...view,
            x: view.x - (x - old[0]) / scale / 0.93,
            y: view.y + (y - old[1]) / scale,
          });
      }}
      onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
      onPointerUp={(e) => {
        pointers.current.delete(e.pointerId);
        if (drag.current) return;
        const obj = hit(e.nativeEvent.offsetX, e.nativeEvent.offsetY)?.[2];
        if (typeof obj === "string") station(obj);
        else if (obj) pick(obj);
      }}
    />
  );
}
