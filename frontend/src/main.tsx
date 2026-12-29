import { Journey } from "./Journey";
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
  replayClock,
  clock,
  date,
  ist,
  type Category,
  type Network,
  type Train,
} from "./engine";
import "@fontsource-variable/manrope";
import "./style.css";
import Dashboard from "./Dashboard";
import { useAccount, useRecent } from "./access";
import { useSimulation, Playback } from "./Playback";
import { postcard } from "./postcard";
import { useHistory, snapshots } from "./history";
const Cloud = lazy(() => import("./Cloud"));

const GeoAtlas = lazy(() => import("./GeoAtlas"));
const Ride = lazy(() => import("./Ride"));
const categories = Object.keys(colors) as Category[];
const root = createRoot(document.querySelector("#root")!);

import { addSchedule, Departures, useFeed, type Schedule } from "./feeds";
function App({ net: base, earth }: { net: Network; earth: Earth }) {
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
  const [expanded, expand] = useState(false);
  const [vector, setVector] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [minimum, minSpeed] = useState(0);
  const [page, setPage] = useState(() => location.pathname.split("/")[1]);
  const [simulation, simulate] = useState(false);
  const [panel, show] = useState(""),
    [query, search] = useState(""),
    [focused, focus] = useState(false);
  const [selection, select] = useState<{ t: Train; start?: number }>(),
    [follow, track] = useState(false);
  const [station, openStation] = useState(""),
    [destination, dest] = useState("");
  const [hidden, hide] = useState<Category[]>([]),
    [light, theme] = useState(() => !document.cookie.includes("theme=dark")),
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
  const [net, setNet] = useState(base);
  const [lookup, setLookup] = useState("");
  const number = selection?.t.n || lookup;
  const live = useTracking(selection?.t.n, selection?.start, net.stations, now);
  const paused = live.health?.paused;
  const config = live.health?.firebase;
  const account = useAccount(
    config,
    date(Math.floor(time / 1440)),
    !live.health && live.configured === undefined,
  );
  const playback = useSimulation(base, simulation);
  useEffect(() => {
    document.cookie =
      "theme=" +
      (light ? "light" : "dark") +
      "; path=/; max-age=31536000; SameSite=Lax";
  }, [light]);
  const historyList = useRecent(account, selection?.t.n);
  const schedule = useFeed<Schedule>(
    number && paused === false ? "trains/" + number + "/schedule" : undefined,
  );
  const geo = useFeed<{ coordinates: [number, number][] }>(
    selection && paused === false ? "trains/" + number + "/route" : undefined,
  );
  const { trains, stations } = net;
  const t = useMemo(() => {
    const train = trains.find((v) => v.n === number);
    return train && geo?.data
      ? { ...train, geometry: geo.data.coordinates }
      : train;
  }, [trains, number, geo?.data]);
  useEffect(() => {
    if (!schedule?.data) return;
    const updated = addSchedule(net, schedule.data);
    if (updated) setNet(updated);
    else if (lookup) show("missing");
  }, [schedule?.data]);
  useEffect(() => {
    if (lookup && t) route();
  }, [lookup, t]);

  const { active, runs: currentRuns, value } = live;
  const samples = useHistory(active, value?.updatedAt);
  const [ago, scrub] = useState(0);
  const moment = now - ago * 60000;
  const runs = simulation
    ? playback.runs
    : ago
      ? snapshots(samples, moment)
      : currentRuns;
  const byNumber = useMemo(() => new Map(trains.map((t) => [t.n, t])), [net]);
  const visible = runs
    .filter(
      (r) =>
        (!simulation || ("speed" in r && Number(r.speed) >= minimum)) &&
        byNumber.has(r.n) &&
        !hidden.includes(byNumber.get(r.n)!.type),
    )
    .sort(
      (a, b) =>
        categories.indexOf(byNumber.get(a.n)!.type) -
        categories.indexOf(byNumber.get(b.n)!.type),
    );
  const name = (code: string) => stations[code]?.[2] || code;

  const clear = () => {
    inspect("");
    expand(false);
    scrub(0);
    track(false);
    setLookup("");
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
    const [, pathMode, id, d] = location.pathname.split("/");
    setPage(pathMode);
    simulate(
      pathMode === "map" &&
        new URLSearchParams(location.search).get("mode") === "simulation",
    );
    if (
      ["", "pricing", "passport", "admin", "nearby", "map"].includes(pathMode)
    )
      return;
    const mode = pathMode === "journey" ? "train" : pathMode;
    const train = byNumber.get(id);
    if ((mode === "train" || mode === "ride") && train) {
      const start = d ? Date.parse(d) / 86400000 : undefined;
      if (
        d &&
        (start === undefined || !Number.isInteger(start) || date(start) !== d)
      )
        return show("missing");
      expand(pathMode === "journey");
      select({ t: train, start });
      show(mode);
      track(true);
      move(home);
    } else if ((mode === "train" || mode === "ride") && /^\d{5}$/.test(id)) {
      setLookup(id);
      show("lookup");
    } else if (mode === "station" && /^[A-Z0-9]{1,8}$/.test(id)) {
      openStation(id);
      dest("");
      show(mode);
      if (Object.hasOwn(stations, id))
        move({ x: stations[id][0], y: stations[id][1], z: 3 });
    } else if (
      ["changes", "about", "saved", "layers", "filters"].includes(mode)
    )
      show(mode);
    else if (mode) show("missing");
  }
  const open = (n: string, start?: number) =>
    navigate("/train/" + n + (start === undefined ? "" : "/" + date(start)));
  const [inspected, inspect] = useState("");
  const pin = simulation
    ? playback.runs.find((r) => r.id === inspected)
    : undefined;
  const service = pin && byNumber.get(pin.n);
  const pickRun = (r: { id: string; n: string; start: number }) => {
    if (!simulation) return open(r.n, r.start);
    inspect(r.id);
    show("filters");
  };
  const board = (s: string) => navigate("/station/" + s);
  const close = () => navigate("/map");
  useEffect(() => {
    route();
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (["", "pricing", "passport", "admin", "nearby"].includes(page)) return;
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
  useEffect(() => {
    if (!follow || active || !value?.segment) return;
    const a = stations[value.segment.from],
      b = stations[value.segment.to];
    if (a && b)
      move({
        x: (a[0] + b[0]) / 2,
        y: (a[1] + b[1]) / 2,
        z: Math.min(
          94,
          8 / Math.max(0.04, Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])),
        ),
      });
  }, [follow, active?.id, value?.segment, stations]);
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
  }, [q, net]);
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
  const [boardMode, setBoardMode] = useState("all");
  function services() {
    return trains.flatMap((t) => {
      const list = t.stops.map((s) => t.path[s[0]]);
      const i = list.indexOf(station),
        j = list.indexOf(destination, i + 1);
      if (i < 0 || (destination && j < 0)) return [];
      const arriving = i > 0,
        departing = i < t.stops.length - 1;
      if (
        (boardMode === "arrive" && !arriving) ||
        (boardMode === "depart" && !departing)
      )
        return [];
      const [, arr, dep] = t.stops[i];
      const label = [
        arriving ? tr("Arr ", "आ ") + clock(arr) : "",
        departing ? tr("Dep ", "प्र ") + clock(dep) : "",
      ]
        .filter(Boolean)
        .join(" · ");
      return [
        {
          t,
          label,
          minute: (boardMode === "arrive" || !departing ? arr : dep) % 1440,
        },
      ];
    });
  }
  const events = useMemo(
    () =>
      panel === "station" ? services().sort((a, b) => a.minute - b.minute) : [],
    [panel, station, destination, boardMode, trains, hi],
  );
  const journeyPath = selection
    ? "/" +
      selection.t.n +
      (selection.start !== undefined ? "/" + date(selection.start) : "")
    : "";
  const pop = panel && panel !== "ride" && panel !== "filters";
  if (["", "pricing", "passport", "admin", "nearby"].includes(page))
    return (
      <Dashboard
        historyList={historyList}
        key={page}
        page={page}
        net={net}
        now={now}
        go={navigate}
        account={account}
        hi={hi}
        light={light}
        saved={saved}
        toggle={() => hindi(!hi)}
        theme={() => theme(!light)}
        paused={paused !== false}
      />
    );
  return (
    <main className={light ? "day" : ""}>
      <header>
        <button
          className="brand"
          onClick={() => {
            navigate("/");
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
                if (/^\d{5}$/.test(q)) open(q);
                else if (results.codes[0]?.toLowerCase() === q)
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
              {/^\d{5}$/.test(q) && !byNumber.has(q) && (
                <button className="row" onClick={() => open(q)}>
                  {tr("Look up train", "ट्रेन खोजें")} {q}
                </button>
              )}
              {/^[a-z]{2,6}$/.test(q) &&
                !results.codes.includes(q.toUpperCase()) && (
                  <button
                    className="row"
                    onClick={() => board(q.toUpperCase())}
                  >
                    {tr("Station board", "स्टेशन बोर्ड")} · {q.toUpperCase()}
                  </button>
                )}
              {q && !results.match.length && !results.codes.length && (
                <p>{tr("No archive matches", "संग्रह में कोई मिलान नहीं मिला")}</p>
              )}
            </div>
          )}
        </div>
        <nav>
          <button aria-label="Plans" onClick={() => navigate("/pricing")}>
            ₹
          </button>
          <button aria-label="Change language" onClick={() => hindi(!hi)}>
            {hi ? "EN" : "हिं"}
          </button>
          <button onClick={() => navigate("/saved")} aria-label="Saved trains">
            <Bookmark />
            <span>{tr("Saved", "सहेजी गई")}</span>
          </button>
          <button
            aria-label="Service changes"
            onClick={() => navigate("/changes")}
          >
            <Activity />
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
        {vector ? (
          <Suspense fallback={<div className="notice glass">Loading map…</div>}>
            <GeoAtlas
              net={net}
              runs={visible}
              view={view}
              light={light}
              tracks={tracks}
              showCities={cities}
              selected={service ?? t}
              pick={pickRun}
              station={board}
              onError={() => {
                setVector(false);
                setMapError(true);
              }}
            />
          </Suspense>
        ) : (
          <Atlas
            {...{
              view,
              runs: visible,
              earth,
              net,
              tracks,
              light,
              active,
              selected: service ?? t,
              segment: value?.segment,
              showCities: cities,
            }}
            move={(v) => {
              track(false);
              move(v);
            }}
            pick={pickRun}
            station={board}
          />
        )}
        {!pop && (
          <aside
            className={
              "glass summary " + (panel === "filters" ? "expanded" : "")
            }
          >
            <button
              className="heading"
              onClick={() => {
                if (panel === "filters") scrub(0);
                show(panel === "filters" ? "" : "filters");
              }}
            >
              <Activity />
              {tr("Network overview", "रेल नेटवर्क")}
              <SlidersHorizontal />
            </button>
            <section>
              <button
                className="mapChoice"
                onClick={() => {
                  setMapError(false);
                  setVector(!vector);
                }}
              >
                <Layers />
                {vector
                  ? tr("Offline atlas", "ऑफलाइन नक्शा")
                  : tr("Geographic map", "भौगोलिक नक्शा")}
              </button>
              {mapError && <p>Map tiles unavailable. Using offline atlas.</p>}
              <div className="modePicker">
                <button
                  aria-pressed={!simulation}
                  onClick={() => {
                    inspect("");
                    simulate(false);
                    history.replaceState({}, "", "/map");
                  }}
                >
                  {tr("Reports", "रिपोर्ट")}
                </button>
                <button
                  aria-pressed={simulation}
                  onClick={() => {
                    scrub(0);
                    simulate(true);
                    history.replaceState({}, "", "/map?mode=simulation");
                  }}
                >
                  {tr("Simulate", "सिमुलेशन")}
                </button>
              </div>
              <h1>
                {visible.length.toLocaleString("en-IN")}{" "}
                <span>
                  {simulation
                    ? tr("simulated trains", "सिमुलेटेड ट्रेनें")
                    : ago
                      ? tr("recorded positions", "दर्ज स्थान")
                      : tr("recent positions", "हालिया स्थान")}
                </span>
              </h1>
              {simulation ? (
                <>
                  {pin && service && (
                    <div className="simDetail">
                      <button
                        aria-label="Dismiss simulated train"
                        onClick={() => inspect("")}
                      >
                        <X />
                      </button>
                      <b>
                        {service.n} · {service.name}
                      </b>
                      <p>Simulation · {date(pin.start)} departure</p>
                      <p>
                        {pin.halt ? "At" : "From"}{" "}
                        {name(service.path[service.stops[pin.next - 1][0]])} →{" "}
                        {name(service.path[service.stops[pin.next][0]])} ·{" "}
                        {clock(service.stops[pin.next][1])}
                      </p>
                      <progress max={1} value={pin.progress} />{" "}
                      {Math.round(pin.progress * 100)}% · ~{pin.speed} km/h
                      <button
                        className="link"
                        onClick={() =>
                          navigate("/journey/" + pin.n + "/" + date(pin.start))
                        }
                      >
                        Leave simulation · Journey details
                      </button>
                    </div>
                  )}
                  <Playback state={playback} hi={hi} />
                  <label className="minimum">
                    Min. speed · {minimum} km/h
                    <input
                      aria-label="Minimum speed"
                      type="range"
                      min={0}
                      max={160}
                      step={5}
                      value={minimum}
                      onChange={(e) => minSpeed(+e.target.value)}
                    />
                  </label>
                </>
              ) : (
                <div className="history">
                  <small>
                    {ago
                      ? tr("REPLAY", "पुराने स्थान") +
                        " · " +
                        new Date(moment).toLocaleString("en-GB", {
                          timeZone: "Asia/Kolkata",
                          hour: "2-digit",
                          minute: "2-digit",
                          day: "numeric",
                          month: "short",
                        }) +
                        " IST"
                      : tr("LIVE · LAST 24 HOURS", "लाइव · पिछले २४ घंटे")}
                  </small>
                  <input
                    type="range"
                    aria-label="History"
                    min={-1440}
                    max={0}
                    value={-ago}
                    onChange={(e) => scrub(-Number(e.target.value))}
                  />
                  {ago ? (
                    <button className="link" onClick={() => scrub(0)}>
                      {tr("Return to live", "लाइव पर लौटें")}
                    </button>
                  ) : (
                    <small>
                      {samples.length}{" "}
                      {tr("reports on this device", "रिपोर्ट इस डिवाइस पर")}
                    </small>
                  )}
                </div>
              )}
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
              {categories
                .filter((k) => trains.some((t) => t.type === k))
                .map((k) => (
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
          <aside
            className={
              "glass details " +
              (panel === "train" ? "trainPanel " : "") +
              (expanded ? "wideJourney" : "")
            }
          >
            <div className="heading">
              <span>
                {(
                  {
                    changes: tr("Service changes", "सेवा में बदलाव"),
                    lookup: tr("Train lookup", "ट्रेन खोजें"),
                    train: expanded
                      ? tr("Journey overview", "यात्रा विवरण")
                      : tr("Train details", "ट्रेन विवरण"),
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
            {panel === "changes" && (
              <Departures paused={paused} open={open} hi={hi} />
            )}
            {panel === "lookup" && (
              <p>
                {lookup} ·{" "}
                {live.configured === false && !live.health
                  ? tr("Backend unavailable", "सर्वर उपलब्ध नहीं")
                  : paused
                    ? tr(
                        "RailRadar paused · service outside local directory",
                        "रेलरडार रुका है",
                      )
                    : schedule?.error
                      ? tr("Schedule unavailable", "समय सारणी उपलब्ध नहीं") +
                        " · " +
                        schedule.error
                      : tr("Fetching timetable…", "समय सारणी लोड हो रही है…")}
              </p>
            )}
            {panel === "train" && selection && t && (
              <div className="tripBody">
                <div className="actions">
                  <b style={{ color: colors[t.type] }}>
                    {t.n} · {t.type}
                  </b>
                  <button
                    aria-label="Save train"
                    onClick={() => {
                      if (
                        !saved.includes(t.n) &&
                        saved.length >=
                          (account.access?.plan.saved ??
                            (account.user ? 10 : 3))
                      ) {
                        report(
                          account.user
                            ? "Free plan limit reached"
                            : "Sign in to save up to ten trains",
                        );
                        return;
                      }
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
                      const link =
                        location.origin +
                        (expanded ? "/journey" : "/train") +
                        journeyPath;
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
                {live.text.includes("Sign in") && (
                  <button className="link" onClick={account.login}>
                    Sign in
                  </button>
                )}
                <div className="tripMeta">
                  <span>
                    {value?.date ??
                      (selection.start !== undefined
                        ? date(selection.start)
                        : "")}
                  </span>{" "}
                  {live.text}
                </div>
                {value?.exceptions?.map((e) => (
                  <p key={e}>{e}</p>
                ))}
                <Journey
                  key={t.n}
                  train={t}
                  report={value}
                  schedule={schedule?.data}
                  now={now}
                  hi={hi}
                  name={name}
                  board={board}
                  expanded={expanded}
                  onExpand={() => {
                    history.pushState(
                      {},
                      "",
                      (expanded ? "/train" : "/journey") + journeyPath,
                    );
                    expand(!expanded);
                    document.querySelector(".details")?.scrollTo(0, 0);
                  }}
                />
                {value?.formation?.length ? (
                  <details className="coachList">
                    <summary>
                      {countText(consist(value.formation))} ·{" "}
                      {tr("View order", "क्रम देखें")}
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
                  <p>{tr("Formation unavailable", "कोच क्रम उपलब्ध नहीं")}</p>
                )}
                <label>
                  {tr("Origin date", "प्रस्थान तिथि")}{" "}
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
                    {tr("Find current run", "वर्तमान यात्रा खोजें")}
                  </button>
                )}
                <div className="actions">
                  {(active || value?.segment) && (
                    <Button variant="outline" onClick={() => track(!follow)}>
                      <Navigation />
                      {follow
                        ? tr("Following", "अनुसरण जारी")
                        : tr("Follow", "अनुसरण करें")}
                    </Button>
                  )}
                  <Button onClick={() => navigate("/ride" + journeyPath)}>
                    <Box />
                    {tr("3D ride", "3D यात्रा")}
                  </Button>
                </div>
                <button
                  disabled={paused}
                  className="link"
                  onClick={live.refresh}
                >
                  {tr("Check running status", "ट्रेन की स्थिति देखें")}
                </button>
                <button className="row" onClick={() => postcard(t, stations)}>
                  {tr("Download route postcard", "मार्ग पोस्टकार्ड डाउनलोड करें")}
                </button>
                <p>{status}</p>
                <small>
                  {geo?.data
                    ? tr("RailRadar route", "रेलरडार मार्ग")
                    : tr("Station connections", "स्टेशन मार्ग")}
                </small>
              </div>
            )}
            {panel === "saved" && (
              <>
                <p>
                  {account.user?.displayName || tr("Guest", "अतिथि")} ·{" "}
                  {saved.length} /{" "}
                  {account.access?.plan.saved ?? (account.user ? 10 : 3)}{" "}
                  {tr("saved", "सहेजे गए")}
                </p>
                {account.access && (
                  <p>
                    {paused
                      ? tr("Live tracking paused", "लाइव ट्रैकिंग रुकी है")
                      : account.access.remaining + " live journeys left today"}
                  </p>
                )}
                <button className="link" onClick={() => navigate("/pricing")}>
                  {tr("Compare plans", "योजनाएँ देखें")}
                </button>
              </>
            )}
            {panel === "saved" && !config && (
              <p>
                {tr(
                  "Saved on this device · cloud backup is not configured",
                  "इस डिवाइस पर सहेजा गया · क्लाउड बैकअप उपलब्ध नहीं है",
                )}
              </p>
            )}
            {panel === "saved" && config && (
              <Suspense fallback="…">
                <Cloud
                  config={config}
                  hi={hi}
                  saved={saved}
                  restore={(numbers) => {
                    save(numbers);
                    try {
                      localStorage.setItem("saved", JSON.stringify(numbers));
                    } catch {}
                  }}
                />
              </Suspense>
            )}
            {panel === "saved" &&
              (saved.length ? (
                saved.map((n) =>
                  byNumber.has(n) ? (
                    row(byNumber.get(n)!)
                  ) : (
                    <button key={n} className="row" onClick={() => open(n)}>
                      {n}
                    </button>
                  ),
                )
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
                <Departures
                  paused={paused}
                  key={station}
                  station={station}
                  open={open}
                  hi={hi}
                />
                <button className="link" onClick={() => navigate("/changes")}>
                  {tr("View service changes", "सेवा में बदलाव देखें")}
                </button>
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
                <small>
                  {tr(
                    "ROUTE DIRECTORY · INCLUDES ARCHIVED SERVICES",
                    "मार्ग सूची · पुराने रिकॉर्ड सहित",
                  )}
                </small>
                <div className="modePicker">
                  {[
                    ["all", tr("All", "सभी")],
                    ["arrive", tr("Arrivals", "आगमन")],
                    ["depart", tr("Departures", "प्रस्थान")],
                  ].map(([key, title]) => (
                    <button
                      key={key}
                      aria-pressed={boardMode === key}
                      onClick={() => setBoardMode(key)}
                    >
                      {title}
                    </button>
                  ))}
                </div>
                <small>
                  {events.length} ·{" "}
                  {tr(
                    "Archived times in IST · days unverified",
                    "पुरानी समय सारणी · दिन अपुष्ट",
                  )}
                </small>
                {events.map((e) => row(e.t, undefined, e.label))}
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
                <h2>{tr("India in motion", "गतिशील भारत")}</h2>
                {categories
                  .filter((k) => trains.some((t) => t.type === k))
                  .map((k) => (
                    <div key={k} className="type">
                      <i style={{ background: colors[k] }} />
                      {k}
                      <b>{base.trains.filter((t) => t.type === k).length}</b>
                    </div>
                  ))}
                <p>
                  {base.trains.length} archived services ·{" "}
                  {Object.keys(stations).length} station points
                </p>
                <p>
                  Search combines a historical directory and five-digit
                  RailRadar lookups. Open a train to request its current run.
                  Only reports under five minutes old with coordinates or a
                  reported station appear on the map. Station pins use archived
                  coordinates. The 3D model is illustrative and uses reported
                  speed when available.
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
              {replayClock(simulation ? playback.time : time - ago)}{" "}
              <span>IST</span>
            </b>
            <small>
              {simulation
                ? tr("SIMULATION", "सिमुलेशन")
                : ago
                  ? tr("REPLAY", "पुराने स्थान")
                  : tr("INDIA TIME", "भारतीय समय")}
            </small>
          </div>
          <span>
            {simulation
              ? tr(
                  "Simulated · historical daily timetable",
                  "सिमुलेशन · पुरानी समय सारणी",
                )
              : ago
                ? tr("Recorded reports only", "केवल दर्ज रिपोर्ट")
                : t
                  ? live.text
                  : paused
                    ? tr(
                        "RailRadar paused · local directory",
                        "रेलरडार रुका है · स्थानीय सूची",
                      )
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
