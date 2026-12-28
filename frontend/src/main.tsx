import React, {
  useEffect,
  useMemo,
  useState,
  useRef,
  lazy,
  Suspense,
} from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  Search,
  Bookmark,
  Info,
  Plus,
  Minus,
  LocateFixed,
  Layers,
  Sun,
  Moon,
  Pause,
  Play,
  RotateCcw,
  X,
  Share2,
  TrainFront,
  MapPin,
  ChevronRight,
  Box,
  Navigation,
  SlidersHorizontal,
  Activity,
  Route,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { consist, countText } from "./formation";
import { useTracking } from "./live";
import { Atlas, home, type Earth } from "./Atlas";
import {
  prepare,
  colors,
  clock,
  replayClock,
  date,
  ist,
  type Category,
  type Network,
  type Train,
} from "./engine";
import "@fontsource-variable/manrope";
import "./style.css";
const Ride = lazy(() => import("./Ride"));
const categories = Object.keys(colors) as Category[];
const root = createRoot(document.querySelector("#root")!);

function App({ net, earth }: { net: Network; earth: Earth }) {
  const [hi, hindi] = useState(() =>
    document.cookie.split("; ").includes("lang=hi"),
  );
  const tr = (en: string, h: string) => (hi ? h : en);
  useEffect(() => {
    document.documentElement.lang = hi ? "hi" : "en";
    document.cookie =
      "lang=" + (hi ? "hi" : "en") + "; path=/; max-age=31536000; SameSite=Lax";
  }, [hi]);
  const [now, tick] = useState(Date.now);
  const time = now / 60000 + 330;
  const [view, move] = useState(home);
  const [panel, show] = useState(""),
    [query, search] = useState(""),
    [focused, focus] = useState(false);
  const [selection, select] = useState<{ t: Train; start?: number }>(),
    [follow, track] = useState(false);
  const [station, openStation] = useState(""),
    [destination, dest] = useState("");
  const [hidden, hide] = useState<Category[]>([]),
    [light, theme] = useState(false),
    [tracks, rails] = useState(true),
    [cities, labels] = useState(true);
  const [saved, save] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("saved") || "[]");
    } catch {
      return [];
    }
  });
  const [status, report] = useState(""),
    [copied, copy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { trains, stations } = net,
    t = selection?.t;
  const live = useTracking(t?.n, selection?.start, stations, now);
  const { active, runs, value } = live;
  const byNumber = useMemo(() => new Map(trains.map((t) => [t.n, t])), [net]);
  const visible = runs
    .filter((r) => !hidden.includes(byNumber.get(r.n)!.type))
    .sort(
      (a, b) =>
        categories.indexOf(byNumber.get(a.n)!.type) -
        categories.indexOf(byNumber.get(b.n)!.type),
    );
  const name = (code: string) => stations[code]?.[2] || code;
  const stop = (t: Train, i: number) => t.path[t.stops.at(i)![0]];
  const clear = () => {
    track(false);
    select(undefined);
    show("");
    focus(false);
    search("");
    report("");
    copy(false);
  };
  function navigate(path: string) {
    history.pushState({}, "", path);
    route();
  }
  function route() {
    clear();
    const [, mode, id, d] = location.pathname.split("/");
    const train = byNumber.get(id);
    if ((mode === "train" || mode === "ride") && train) {
      const start = d ? Date.parse(d) / 86400000 : undefined;
      if (
        d &&
        (start === undefined || !Number.isInteger(start) || date(start) !== d)
      )
        return show("missing");
      select({ t: train, start });
      show(mode);
      track(true);
      move(home);
    } else if (mode === "station" && Object.hasOwn(stations, id)) {
      openStation(id);
      dest("");
      show(mode);
      move({ x: stations[id][0], y: stations[id][1], z: 3 });
    } else if (["about", "saved", "layers", "filters"].includes(mode))
      show(mode);
    else if (mode) show("missing");
  }
  const open = (n: string, start?: number) =>
    navigate("/train/" + n + (start === undefined ? "" : "/" + date(start)));
  const board = (s: string) => navigate("/station/" + s);
  const close = () => navigate("/");
  useEffect(() => {
    route();
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") focused ? focus(false) : close();
      if (e.key === "/" && e.target !== input.current) {
        e.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener("keydown", key);
    window.addEventListener("popstate", route);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("popstate", route);
    };
  });
  useEffect(() => {
    if (follow && active)
      move((v) => ({ ...v, x: active.x, y: active.y, z: Math.max(v.z, 2.3) }));
  }, [active?.x, active?.y, follow]);
  const q = query.trim().toLowerCase();
  const results = useMemo(() => {
    const match = trains
      .filter((t) => t.n.includes(q) || t.name.toLowerCase().includes(q))
      .sort((a, b) => Number(b.n === q) - Number(a.n === q))
      .slice(0, 8);
    const codes = Object.keys(stations)
      .filter((c) => c.toLowerCase() === q || name(c).toLowerCase().includes(q))
      .sort(
        (a, b) => Number(b.toLowerCase() === q) - Number(a.toLowerCase() === q),
      )
      .slice(0, 6);
    return { match, codes };
  }, [q]);
  function row(train: Train, start?: number, extra?: string) {
    return (
      <button
        key={train.n + "-" + start + "-" + extra}
        className="row"
        onClick={() => open(train.n, start)}
      >
        <TrainFront style={{ color: colors[train.type] }} />
        <span>
          <b>
            {train.n} {extra}
          </b>
          {train.name}
        </span>
        <ChevronRight />
      </button>
    );
  }
  function services() {
    return trains.flatMap((t) => {
      const list = t.stops.map((s) => t.path[s[0]]);
      const i = list.indexOf(station),
        j = list.indexOf(destination, i + 1);
      if (i < 0 || (destination && j < 0)) return [];
      return [{ t }];
    });
  }
  const events = panel === "station" ? services() : [];
  const journeyPath = selection
    ? "/" +
      selection.t.n +
      (selection.start !== undefined ? "/" + date(selection.start) : "")
    : "";
  const pop = panel && panel !== "ride" && panel !== "filters";
  return (
    <main className={light ? "day" : ""}>
      <header>
        <button
          className="brand"
          onClick={() => {
            close();
            move(home);
          }}
        >
          <img src="/rail.svg" />
          Rail<span>Darshan</span>
        </button>
        <div
          className="search"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) focus(false);
          }}
        >
          <Search />
          <Input
            ref={input}
            aria-label="Search trains and stations"
            placeholder={tr(
              "Search train number, name or station",
              "ट्रेन नंबर, नाम या स्टेशन खोजें",
            )}
            value={query}
            onChange={(e) => {
              search(e.target.value);
              focus(true);
            }}
            onFocus={() => focus(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (results.codes[0]?.toLowerCase() === q)
                  board(results.codes[0]);
                else if (results.match.length) open(results.match[0].n);
                else if (results.codes.length) board(results.codes[0]);
              }
            }}
          />
          <kbd>/</kbd>
          {focused && (
            <div className="glass results">
              <small>
                {q
                  ? tr("STATIONS", "स्टेशन")
                  : tr("POPULAR STATIONS", "प्रमुख स्टेशन")}
              </small>
              {(q ? results.codes : ["NDLS", "BCT", "HWH"]).map((c) => (
                <button key={c} className="row" onClick={() => board(c)}>
                  <MapPin />
                  {name(c)} · {c}
                </button>
              ))}
              <small>
                {q ? tr("TRAINS", "ट्रेनें") : tr("FEATURED TRAINS", "प्रमुख ट्रेनें")}
              </small>
              {(q
                ? results.match
                : ["12951", "12002", "12259"]
                    .map((n) => byNumber.get(n))
                    .filter((t): t is Train => !!t)
              ).map((t) => row(t))}
              {q && !results.match.length && !results.codes.length && (
                <p>{tr("No archive matches", "संग्रह में कोई मिलान नहीं मिला")}</p>
              )}
            </div>
          )}
        </div>
        <nav>
          <button aria-label="Change language" onClick={() => hindi(!hi)}>
            {hi ? "EN" : "हिं"}
          </button>
          <button onClick={() => navigate("/saved")} aria-label="Saved trains">
            <Bookmark />
            <span>{tr("Saved", "सहेजी गई")}</span>
          </button>
          <button aria-label="Change theme" onClick={() => theme(!light)}>
            {light ? <Moon /> : <Sun />}
          </button>
          <button
            aria-label="About RailDarshan"
            onClick={() => navigate("/about")}
          >
            <Info />
          </button>
        </nav>
      </header>
      <div className="map">
        <Atlas
          {...{
            view,
            runs: visible,
            earth,
            net,
            tracks,
            light,
            active,
            selected: t,
            showCities: cities,
          }}
          move={(v) => {
            track(false);
            move(v);
          }}
          pick={(r) => open(r.n, r.start)}
          station={board}
        />
        {!pop && (
          <aside
            className={
              "glass summary " + (panel === "filters" ? "expanded" : "")
            }
          >
            <button
              className="heading"
              onClick={() => show(panel === "filters" ? "" : "filters")}
            >
              <Activity />
              {tr("Network overview", "रेल नेटवर्क")}
              <SlidersHorizontal />
            </button>
            <section>
              <h1>
                {visible.length.toLocaleString("en-IN")}{" "}
                <span>{tr("recent positions", "हालिया स्थान")}</span>
              </h1>
              <div className="flex justify-between">
                <small>{tr("TRAIN TYPES", "ट्रेन श्रेणियाँ")}</small>
                <button
                  className="link"
                  onClick={() => hide(hidden.length ? [] : categories)}
                >
                  {hidden.length
                    ? tr("Show all", "सभी दिखाएँ")
                    : tr("Hide all", "सभी छिपाएँ")}
                </button>
              </div>
              {categories.map((k) => (
                <div className="type" key={k}>
                  <i style={{ background: colors[k] }} />
                  {k}
                  <b>
                    {runs.filter((r) => byNumber.get(r.n)?.type === k).length}
                  </b>
                  <Switch
                    aria-label={k}
                    checked={!hidden.includes(k)}
                    onCheckedChange={(checked) =>
                      hide(
                        checked
                          ? hidden.filter((h) => h !== k)
                          : [...hidden, k],
                      )
                    }
                  />
                </div>
              ))}
              <button className="hint" onClick={() => navigate("/about")}>
                <Info />
                {tr("How tracking works", "ट्रैकिंग की जानकारी")}
                <ChevronRight />
              </button>
            </section>
          </aside>
        )}
        {pop && (
          <aside className="glass details">
            <div className="heading">
              <span>
                {(
                  {
                    train: tr("Train details", "ट्रेन विवरण"),
                    saved: tr("Saved trains", "सहेजी हुई ट्रेनें"),
                    about: tr("About RailDarshan", "रेलदर्शन के बारे में"),
                    layers: tr("Map layers", "नक्शे की परतें"),
                    station: tr("Station explorer", "स्टेशन विवरण"),
                  } as Record<string, string>
                )[panel] || "Unknown link"}
              </span>
              <button aria-label="Close panel" onClick={close}>
                <X />
              </button>
            </div>
            {panel === "train" && selection && t && (
              <>
                <div className="actions">
                  <b style={{ color: colors[t.type] }}>
                    {t.n} · {t.type}
                  </b>
                  <button
                    aria-label="Save train"
                    onClick={() => {
                      const list = saved.includes(t.n)
                        ? saved.filter((n) => n !== t.n)
                        : [...saved, t.n];
                      save(list);
                      try {
                        localStorage.setItem("saved", JSON.stringify(list));
                      } catch {
                        report("Saved for this session only.");
                      }
                    }}
                  >
                    <Bookmark
                      fill={saved.includes(t.n) ? "currentColor" : "none"}
                    />
                  </button>
                  <button
                    aria-label="Share train"
                    onClick={async () => {
                      const link = location.origin + "/train" + journeyPath;
                      try {
                        await navigator.clipboard.writeText(link);
                        copy(true);
                      } catch {
                        prompt("Copy journey link", link);
                      }
                    }}
                  >
                    {copied ? "Copied" : <Share2 />}
                  </button>
                </div>
                <h2>{t.name}</h2>
                <small>
                  LIVE STATUS ·{" "}
                  {value?.date ??
                    (selection.start !== undefined
                      ? date(selection.start)
                      : "CURRENT RUN")}
                </small>
                <p>{live.text}</p>
                {value?.formation?.length ? (
                  <details className="coachList">
                    <summary>
                      {countText(consist(value.formation))} · View order
                    </summary>
                    {consist(value.formation).map((car, i) => (
                      <div key={i}>
                        <b>
                          {i + 1}. {car.code}
                        </b>{" "}
                        {car.label}
                      </div>
                    ))}
                  </details>
                ) : (
                  <p>Formation unavailable</p>
                )}
                <label>
                  Origin date{" "}
                  <input
                    aria-label="Origin date"
                    type="date"
                    value={
                      selection.start === undefined ? "" : date(selection.start)
                    }
                    onChange={(e) =>
                      open(
                        t.n,
                        e.target.value
                          ? Date.parse(e.target.value) / 86400000
                          : undefined,
                      )
                    }
                  />
                </label>
                {selection.start !== undefined && (
                  <button className="link" onClick={() => open(t.n)}>
                    Find current run
                  </button>
                )}
                {value && (
                  <>
                    <p>
                      {value.atStation
                        ? "Reported at " + name(value.atStation)
                        : value.segment
                          ? "Reported between " +
                            name(value.segment.from) +
                            " and " +
                            name(value.segment.to)
                          : value.coordinates
                            ? "Reported position"
                            : "No reported location"}
                    </p>
                    <div className="stats">
                      {value.speedKmh != null && (
                        <b>{Math.round(value.speedKmh)} km/h</b>
                      )}
                      {value.delayMin != null && (
                        <b>{value.delayMin} min delay</b>
                      )}
                    </div>
                  </>
                )}
                <div className="actions">
                  {active && (
                    <Button variant="outline" onClick={() => track(!follow)}>
                      <Navigation />
                      {follow ? "Following" : "Follow"}
                    </Button>
                  )}
                  <Button onClick={() => navigate("/ride" + journeyPath)}>
                    <Box />
                    {tr("3D ride", "3D यात्रा")}
                  </Button>
                </div>
                <button className="link" onClick={live.refresh}>
                  {tr("Check running status", "ट्रेन की स्थिति देखें")}
                </button>
                <p>{status}</p>
                <small>ARCHIVED TIMETABLE · {t.stops.length} STOPS</small>
                {t.stops.map(([i, a, d], j) => (
                  <button
                    className={
                      "stop " + (value?.atStation === t.path[i] ? "next" : "")
                    }
                    key={i}
                    onClick={() => board(t.path[i])}
                  >
                    <MapPin />
                    {name(t.path[i])}
                    <span>
                      {clock(j ? a : d)}
                      {a >= 1440 ? " +" + Math.floor(a / 1440) : ""}
                    </span>
                  </button>
                ))}
              </>
            )}
            {panel === "saved" &&
              (saved.length ? (
                saved.map((n) => byNumber.has(n) && row(byNumber.get(n)!))
              ) : (
                <p>
                  {tr(
                    "Use the bookmark in train details to save a service on this device.",
                    "ट्रेन को सहेजने के लिए बुकमार्क दबाएँ।",
                  )}
                </p>
              ))}
            {panel === "station" && (
              <>
                <h2>
                  {name(station)} · {station}
                </h2>
                <p>Historical route directory · no live arrival board</p>
                <label>
                  <Route /> {tr("Direct trains to", "यहाँ तक सीधी ट्रेनें")}
                  <select
                    aria-label="Destination"
                    value={destination}
                    onChange={(e) => dest(e.target.value)}
                  >
                    <option value="">
                      {tr("All destinations", "सभी गंतव्य")}
                    </option>
                    {[
                      ...new Set(
                        trains.flatMap((t) => {
                          const list = t.stops.map((s) => t.path[s[0]]),
                            i = list.indexOf(station);
                          return i < 0 ? [] : list.slice(i + 1);
                        }),
                      ),
                    ]
                      .sort((a, b) => name(a).localeCompare(name(b)))
                      .map((c) => (
                        <option key={c} value={c}>
                          {name(c)} ({c})
                        </option>
                      ))}
                  </select>
                </label>
                <small>ARCHIVED SERVICES</small>
                {events.map((e) => row(e.t))}
                {!events.length && (
                  <p>{tr("No matching routes.", "इस समय में कोई ट्रेन नहीं है।")}</p>
                )}
              </>
            )}
            {panel === "layers" && (
              <>
                <label>
                  {tr("Rail corridors", "रेल मार्ग")}
                  <Switch checked={tracks} onCheckedChange={rails} />
                </label>
                <label>
                  {tr("Station names", "स्टेशन के नाम")}
                  <Switch checked={cities} onCheckedChange={labels} />
                </label>
              </>
            )}
            {panel === "about" && (
              <>
                <h2>India in motion</h2>
                <p>
                  {trains.length} archived services ·{" "}
                  {Object.keys(stations).length} station points
                </p>
                <p>
                  Search uses a historical directory. Open a train to request
                  its current run. Only reports under five minutes old with
                  coordinates or a reported station appear on the map. Station
                  pins use archived coordinates. The 3D model is illustrative
                  and uses reported speed when available.
                </p>
                <p>
                  Independent project. Not affiliated with Indian Railways.
                  Check{" "}
                  <a href="https://enquiry.indianrail.gov.in/" target="_blank">
                    NTES
                  </a>{" "}
                  before travelling.
                </p>
                <p>
                  Railways by{" "}
                  <a href="https://github.com/datameet/railways">DataMeet</a>.
                  Physical geography by{" "}
                  <a href="https://www.naturalearthdata.com/">Natural Earth</a>.
                  No political boundaries displayed.
                </p>
                {hi && (
                  <p>
                    समय और मार्ग पुराने आँकड़ों पर आधारित हैं। यात्रा से पहले एनटीईएस पर
                    पुष्टि करें।
                  </p>
                )}
              </>
            )}
          </aside>
        )}
        <div className="tools glass">
          {[
            [
              Plus,
              "Zoom in",
              () => move({ ...view, z: Math.min(view.z * 1.5, 100) }),
            ],
            [
              Minus,
              "Zoom out",
              () => move({ ...view, z: Math.max(view.z / 1.5, 0.8) }),
            ],
            [
              LocateFixed,
              "Reset view",
              () => {
                track(false);
                move(home);
              },
            ],
            [Layers, "Map layers", () => navigate("/layers")],
          ].map(([Icon, title, fn]: any) => (
            <button key={title} title={title} aria-label={title} onClick={fn}>
              <Icon />
            </button>
          ))}
        </div>
        <footer className="glass liveFooter">
          <div className="time">
            <b>
              {replayClock(time)} <span>IST</span>
            </b>
            <small>INDIA TIME</small>
          </div>
          <span>
            {t
              ? live.text
              : live.configured === false
                ? "Live provider not connected · directory only"
                : "Select a train to check its current run"}
          </span>
          <button
            aria-label="Search services"
            onClick={() => input.current?.focus()}
          >
            <Search />
          </button>
        </footer>
      </div>
      {panel === "ride" && t && (
        <Suspense
          fallback={<div className="notice glass">Preparing ride…</div>}
        >
          <Ride
            stations={stations}
            train={t}
            live={live}
            time={time}
            exit={() => navigate("/train" + journeyPath)}
          />
        </Suspense>
      )}
    </main>
  );
}
root.render(<div className="notice glass">Loading railway atlas…</div>);
Promise.all(
  ["network", "land"].map((k) =>
    fetch("/data/" + k + ".json").then((r) => r.json()),
  ),
)
  .then(([net, earth]) => root.render(<App net={prepare(net)} earth={earth} />))
  .catch(() =>
    root.render(
      <div className="notice glass">
        Map data unavailable.{" "}
        <button onClick={() => location.reload()}>Retry</button>
      </div>,
    ),
  );

if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js");
