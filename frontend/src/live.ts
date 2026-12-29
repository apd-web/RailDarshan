import { trackingHeaders } from "./access";
import { useState, useEffect } from "react";
import { date, type Network } from "./engine";

export type Position = {
  id: string;
  n: string;
  start: number;
  x: number;
  y: number;
  heading?: number;
};
export type Checkpoint = {
  code: string;
  name: string;
  halt: boolean;
  sequence?: number;
  status?: string;
  scheduledArrival?: string;
  scheduledDeparture?: string;
  actualArrival?: string;
  actualDeparture?: string;
  expectedArrival?: string;
  distance?: number;
  platform?: string;
};
export type Report = {
  checkpoints?: Checkpoint[];
  nextSequence?: number;
  currentSequence?: number;
  lastStation?: string;
  distanceKm?: number;
  nextStation?: string;
  exceptions?: string[];
  formation?: import("./formation").Vehicle[];
  number: string;
  date: string;
  updatedAt: string;
  source: string;
  coordinates?: [number, number];
  bearing?: number;
  atStation?: string;
  segment?: { from: string; to: string };
  speedKmh?: number;
  delayMin?: number;
};
type Entry = { value?: Report; reason?: string };
const messages: Record<string, string> = {
  "sign-in": "Sign in to track up to ten journeys a day",
  "daily-limit": "Daily limit reached · resets at midnight IST",
  paused: "RailRadar paused · no credits used",
  unconfigured: "Live provider not connected",
  credentials: "Provider access unavailable",
  quota: "Provider request limit reached",
  "no-report": "No live report for this service",
  "not-running": "No service reported for this departure",
  unavailable: "No recent report available",
  offline: "Live API unavailable",
};
export function fresh(v: Report | undefined, now: number) {
  if (!v) return;
  const age = now - Date.parse(v.updatedAt);
  if (age >= 0 && age < 300000) return v;
}
export function position(
  v: Report | undefined,
  stations: Network["stations"],
): Position | undefined {
  if (!v) return;
  const pair =
    v.coordinates ??
    (v.atStation && Object.hasOwn(stations, v.atStation)
      ? stations[v.atStation]
      : null);
  if (!pair || !Number.isFinite(pair[0]) || !Number.isFinite(pair[1])) return;
  return {
    id: v.number + ":" + v.date,
    n: v.number,
    start: Date.parse(v.date) / 86400000,
    x: pair[0],
    y: pair[1],
    heading: v.bearing == null ? undefined : (v.bearing * Math.PI) / 180,
  };
}
export function useTracking(
  n: string | undefined,
  start: number | undefined,
  stations: Network["stations"],
  now: number,
) {
  const [entries, save] = useState<Record<string, Entry>>({});
  const [attempt, retry] = useState(0);
  const [configured, connected] = useState<boolean>();
  const [health, setHealth] = useState<{
    paused?: boolean;
    firebase?: {
      projectId: string;
      appId: string;
      apiKey: string;
      authDomain?: string;
      emulated?: boolean;
    };
  }>();
  const key = n
    ? "/api/trains/" +
      n +
      "/live" +
      (start === undefined ? "" : "?date=" + date(start))
    : "";
  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((v) => {
        connected(v.configured);
        setHealth(v);
      })
      .catch(() => connected(false));
  }, []);
  useEffect(() => {
    const reset = () => {
      save({});
      retry((i) => i + 1);
    };
    window.addEventListener("rd-auth", reset);
    return () => window.removeEventListener("rd-auth", reset);
  }, []);
  useEffect(() => {
    if (!key || !health || health.paused) return;
    let blockedDay = "";
    let stopped = false,
      controller: AbortController | undefined;
    async function refresh() {
      const day = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
      if (document.hidden || controller || blockedDay === day) return;
      controller = new AbortController();
      let result: Entry;
      try {
        const auth = await trackingHeaders();
        if (stopped) return;
        const response = await fetch(key, {
          headers: auth,
          cache: "no-store",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(8000),
          ]),
        });
        const v = await response.json();
        if (!response.ok && !v.reason) throw Error();
        if (v.available || v.reason === "daily-limit" || v.reason === "sign-in")
          window.dispatchEvent(new Event("rd-usage"));
        if (v.reason === "daily-limit" || v.reason === "sign-in")
          blockedDay = day;
        connected(v.reason !== "unconfigured");
        result =
          v.available &&
          v.number === n &&
          (start === undefined || date(start) === v.date) &&
          fresh(v, Date.now())
            ? { value: v }
            : { reason: v.reason || "unavailable" };
      } catch {
        result = { reason: "offline" };
      }
      controller = undefined;
      if (!stopped) save((old) => ({ ...old, [key]: result }));
    }
    refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      stopped = true;
      controller?.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [key, attempt, health]);
  const entry = entries[key],
    value = fresh(entry?.value, now);
  const runs = new Map<string, Position>();
  for (const item of Object.values(entries)) {
    const p = position(fresh(item.value, now), stations);
    if (p) runs.set(p.id, p);
  }
  const text = health?.paused
    ? messages.paused
    : configured === false && !health
      ? messages.offline
      : value
        ? value.source +
          " · " +
          Math.floor((now - Date.parse(value.updatedAt)) / 1000) +
          " s ago"
        : entry
          ? messages[entry.reason ?? "unavailable"] || messages.unavailable
          : "Checking current service…";
  return {
    runs: [...runs.values()],
    value,
    active: position(value, stations),
    configured,
    health,
    text,
    refresh: () => retry((i) => i + 1),
  };
}
