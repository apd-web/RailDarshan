import { useEffect, useState } from "react";
import { prepare, type Category, type Network, type Train } from "./engine";
export type Schedule = {
  number: string;
  name: string;
  category: Category;
  km: number;
  days: string[];
  stops: {
    code: string;
    name: string;
    lat: number;
    lng: number;
    arrival?: string;
    departure?: string;
    day: number;
    distance: number;
    platform?: string;
  }[];
};
type Board = {
  fetchedAt: string;
  trains: {
    number: string;
    name: string;
    status: string;
    date?: string;
    arrival?: string;
    departure?: string;
    delay?: number;
    platform?: string;
  }[];
};
export function useFeed<T>(path?: string, refresh = 0) {
  const [state, set] = useState<{ path: string; data?: T; error?: string }>();
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    let busy = false;
    async function read(url: string) {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const response = await fetch("/api/" + url, {
          signal: controller.signal,
        });
        const data = await response.json();
        if (!controller.signal.aborted)
          set(
            data.available
              ? { path: url, data }
              : { path: url, error: data.reason || "unavailable" },
          );
      } catch {
        if (!controller.signal.aborted) set({ path: url, error: "offline" });
      } finally {
        busy = false;
      }
    }
    const run = () => read(path);
    run();
    const timer = refresh ? window.setInterval(run, refresh) : undefined;
    document.addEventListener("visibilitychange", run);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", run);
    };
  }, [path, refresh]);
  return state?.path === path ? state : undefined;
}
export function addSchedule(net: Network, s: Schedule) {
  const stations = { ...net.stations };
  for (const r of s.stops)
    if (Number.isFinite(r.lng) && Number.isFinite(r.lat))
      stations[r.code] = [r.lng, r.lat, r.name];
  if (s.stops.some((r) => !Object.hasOwn(stations, r.code))) return;
  const mins = (time: string | undefined, day: number) => {
    const [h, m] = (time || "").split(":").map(Number);
    return (day - 1) * 1440 + h * 60 + m;
  };
  const t: Train = {
    n: s.number,
    name: s.name,
    type: s.category,
    km: s.km,
    path: s.stops.map((r) => r.code),
    dist: [],
    stops: s.stops.map((r, i) => [
      i,
      mins(r.arrival || r.departure, r.day),
      mins(r.departure || r.arrival, r.day),
    ]),
  };
  prepare({ stations, trains: [t] });
  return { stations, trains: [...net.trains.filter((v) => v.n !== t.n), t] };
}
const time = (s?: string) =>
  s && Number.isFinite(Date.parse(s))
    ? new Date(s).toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Kolkata",
      })
    : "—";
export function Departures({
  station,
  open,
  hi,
  paused,
}: {
  paused?: boolean;
  station?: string;
  open: (n: string, d?: number) => void;
  hi: boolean;
}) {
  const { data, error } =
    useFeed<Board>(
      paused
        ? undefined
        : station
          ? "stations/" + station + "/board"
          : "disruptions",
      station ? 120000 : 300000,
    ) ?? {};
  const [filter, set] = useState("");
  const list = data?.trains.filter((t) =>
    (t.number + " " + t.name + " " + t.status)
      .toLowerCase()
      .includes(filter.toLowerCase().trim()),
  );
  if (paused)
    return (
      <p>{hi ? "रेलरडार रुका है" : "RailRadar paused · live board unavailable"}</p>
    );
  return (
    <section className="departures">
      <small>
        {station
          ? hi
            ? "स्टेशन बोर्ड"
            : "STATION BOARD"
          : hi
            ? "सेवा में बदलाव"
            : "SERVICE CHANGES"}{" "}
        {data && " · " + time(data.fetchedAt) + " IST · RailRadar"}
      </small>
      {!data ? (
        <p>
          {error
            ? (hi ? "डेटा उपलब्ध नहीं" : "Feed unavailable") + " · " + error
            : "…"}
        </p>
      ) : (
        <>
          {data.trains.length > 8 && (
            <input
              aria-label="Filter services"
              placeholder={
                hi ? "नंबर, नाम या स्थिति" : "Filter by number, name or status"
              }
              value={filter}
              onChange={(e) => set(e.target.value)}
            />
          )}
          {!list?.length && (
            <p>{hi ? "कोई सेवा नहीं मिली" : "No matching services reported"}</p>
          )}
          <div className="boardScroll">
            {list?.map((r, i) => (
              <button
                key={i}
                onClick={() =>
                  open(
                    r.number,
                    r.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date)
                      ? Date.parse(r.date) / 86400000
                      : undefined,
                  )
                }
              >
                <b>
                  {r.number} · {r.status?.replaceAll("_", " ")}
                </b>
                <span>{r.name}</span>
                {station && (
                  <span>
                    {hi ? "आगमन" : "Arr"} {time(r.arrival)} ·{" "}
                    {hi ? "प्रस्थान" : "Dep"} {time(r.departure)}{" "}
                    {r.platform && " · PF " + r.platform}{" "}
                    {r.delay != null &&
                      " · " + (r.delay > 0 ? "+" : "") + r.delay + " min"}
                  </span>
                )}
                {r.date && (
                  <span>
                    {hi ? "यात्रा आरंभ" : "Starts"} {r.date}
                  </span>
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
