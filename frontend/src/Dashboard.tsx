import { useEffect, useState, useMemo, useRef } from "react";
import {
  Search,
  TrainFront,
  Map,
  ArrowUpRight,
  ArrowRight,
  ArrowRightLeft,
  MapPin,
  Bookmark,
  Moon,
  Sun,
  Navigation,
  Ticket,
  Box,
  Clock3,
  Landmark,
  ChevronRight,
  House,
  LocateFixed,
  ChartNoAxesCombined,
} from "lucide-react";
import { LandscapeArt } from "./LandscapeArt";
import { type Network, clock, replayClock } from "./engine";
import type { Account, useRecent } from "./access";
import { matches, direct, near } from "./directory";
import { duration } from "./tripTimes";
import { Pricing, Passport, Admin } from "./Membership";
import "./dashboard.css";
type Props = {
  historyList: ReturnType<typeof useRecent>;
  page: string;
  go: (p: string) => void;
  net: Network;
  now: number;
  account: Account;
  hi: boolean;
  toggle: () => void;
  light: boolean;
  theme: () => void;
  saved: string[];
  paused: boolean;
};
const cities = [
  "NDLS",
  "BCT",
  "HWH",
  "SBC",
  "MAS",
  "PNBE",
  "JP",
  "PUNE",
  "SC",
  "BPL",
  "JAT",
  "TVC",
];
function Planner({
  go,
  net,
  hi,
  initial,
}: {
  go: Props["go"];
  net: Network;
  hi: boolean;
  initial: number;
}) {
  const tr = (a: string, b: string) => (hi ? b : a);
  const [mode, change] = useState(initial),
    [q, query] = useState(""),
    [from, origin] = useState(""),
    [to, dest] = useState(""),
    [open, reveal] = useState(false),
    [error, note] = useState("");
  const [route, find] = useState<string[]>([]);
  const results = useMemo(
    () => (q.trim() ? matches(net, q) : { codes: cities, trains: [] }),
    [net, q],
  );
  const options = useMemo(
    () => (route.length ? direct(net, route[0], route[1]) : []),
    [net, route],
  );
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") reveal(false);
      if (e.key === "/" && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  function between(a: string, b: string) {
    const codes = [a, b].map(
      (v) => v.trim() && matches(net, v.split(" · ")[0]).codes[0],
    );
    if (!codes[0] || !codes[1] || codes[0] === codes[1]) {
      note(
        tr(
          "Choose two different stations from the directory.",
          "दो अलग स्टेशन चुनें।",
        ),
      );
      return;
    }
    change(1);
    origin(codes[0]);
    dest(codes[1]);
    find(codes);
    reveal(false);
  }
  function submit() {
    note("");
    if (mode === 1) return between(from, to);
    const pair = q.split(/\s+(?:to|से)\s+|\s*→\s*/i);
    if (pair.length === 2) return between(pair[0], pair[1]);
    if (!q.trim()) {
      reveal(true);
      input.current?.focus();
      return;
    }
    const code = results.codes[0];
    if (mode === 0 && /^\d{5}$/.test(q.trim())) go("/train/" + q.trim());
    else if (mode === 0 && results.trains.length)
      go("/train/" + results.trains[0].n);
    else if (code) go("/station/" + code);
    else
      note(
        tr(
          "No directory match. Try a station code or train number.",
          "कोई परिणाम नहीं मिला।",
        ),
      );
  }
  return (
    <div className="planner">
      <div className="tabs">
        {[TrainFront, ArrowRightLeft, Landmark].map((I, i) => (
          <button
            key={i}
            aria-pressed={mode === i}
            onClick={() => {
              change(i);
              reveal(false);
              note("");
              query("");
              find([]);
            }}
          >
            <I />
            {
              [
                tr("Find a train", "ट्रेन खोजें"),
                tr("Between stations", "स्टेशनों के बीच"),
                tr("Station board", "स्टेशन बोर्ड"),
              ][i]
            }
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {mode === 1 ? (
          <div className="pair">
            <input
              ref={input}
              list="stationList"
              aria-label="From station"
              placeholder={tr("From station", "कहाँ से")}
              value={from}
              onChange={(e) => {
                origin(e.target.value);
                find([]);
              }}
            />
            <button
              type="button"
              aria-label="Swap stations"
              onClick={() => {
                origin(to);
                dest(from);
                find([]);
              }}
            >
              <ArrowRightLeft />
            </button>
            <input
              list="stationList"
              aria-label="To station"
              placeholder={tr("To station", "कहाँ तक")}
              value={to}
              onChange={(e) => {
                dest(e.target.value);
                find([]);
              }}
            />
            <datalist id="stationList">
              {[
                ...new Set([
                  ...cities,
                  ...(from ? matches(net, from).codes.slice(0, 12) : []),
                  ...(to ? matches(net, to).codes.slice(0, 12) : []),
                ]),
              ].map((c) => (
                <option key={c} value={c + " · " + net.stations[c]?.[2]} />
              ))}
            </datalist>
          </div>
        ) : (
          <div
            className="queryBox"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) reveal(false);
            }}
          >
            <Search />
            <input
              ref={input}
              value={q}
              aria-label="Search trains and stations"
              onFocus={() => reveal(true)}
              onChange={(e) => {
                query(e.target.value);
                reveal(true);
                note("");
              }}
              placeholder={
                mode === 0
                  ? tr(
                      "Enter a train number, name or route",
                      "ट्रेन नंबर, नाम या मार्ग",
                    )
                  : tr("Enter a station name or code", "स्टेशन का नाम या कोड")
              }
            />
            <kbd>/</kbd>
            {open && (
              <div className="suggest">
                {mode === 0 &&
                  results.trains.slice(0, 5).map((t) => (
                    <button
                      type="button"
                      key={t.n}
                      onClick={() => go("/train/" + t.n)}
                    >
                      <TrainFront />
                      {t.n} · {t.name}
                    </button>
                  ))}
                {results.codes.slice(0, 5).map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => go("/station/" + c)}
                  >
                    <MapPin />
                    {c} · {net.stations[c]?.[2]}
                  </button>
                ))}
                {!results.codes.length &&
                  (!results.trains.length || mode === 2) && (
                    <p>
                      {q.includes(" to ")
                        ? "Press Enter to find direct trains"
                        : "No matching services in the archive"}
                    </p>
                  )}
              </div>
            )}
          </div>
        )}
        <button className="primary">
          {tr("Search", "खोजें")}
          <ArrowRight />
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {!route.length ? (
        <div className="popular">
          {tr("Popular", "लोकप्रिय")}
          {(mode === 0
            ? ["12951", "12625", "12002"]
            : ["NDLS", "BCT", "HWH"]
          ).map((n) => (
            <button
              key={n}
              onClick={() =>
                mode === 1
                  ? from
                    ? between(from, n)
                    : origin(n)
                  : go((mode === 0 ? "/train/" : "/station/") + n)
              }
            >
              {n}
              {mode === 0
                ? " · " + net.trains.find((t) => t.n === n)?.type
                : " · " + net.stations[n]?.[2]}
            </button>
          ))}
        </div>
      ) : (
        <div className="direct">
          <p>
            {route.join(" → ")} · {options.length}{" "}
            {tr("archived services, fastest first", "पुरानी सेवाएँ")}
          </p>
          {options.map(({ t, start, end, count }) => (
            <button key={t.n} onClick={() => go("/journey/" + t.n)}>
              <b>
                {t.n} · {t.name}
              </b>
              <span>
                {clock(start)} → {clock(end)} · {duration(end - start, hi)} ·{" "}
                {count} {tr("stops", "ठहराव")}
              </span>
              <ChevronRight />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
function Nearby({ net, go }: { net: Network; go: Props["go"] }) {
  const [state, set] = useState(""),
    [list, results] = useState<ReturnType<typeof near>>([]);
  function locate() {
    if (!navigator.geolocation) return set("Location unavailable");
    set("Locating…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        results(near(net, coords.longitude, coords.latitude));
        set("");
      },
      () => set("Couldn’t locate you. Check browser permissions."),
      { timeout: 10000 },
    );
  }
  return (
    <div className="member">
      <h1>Stations nearby</h1>
      <p>
        Location is used on this device only. Distances are approximate straight
        lines to archived station points.
      </p>
      <button className="primary" onClick={locate}>
        <LocateFixed />
        Use my location
      </button>
      <p>{state}</p>
      {list.map((s) => (
        <button
          className="nearRow"
          key={s.code}
          onClick={() => go("/station/" + s.code)}
        >
          <MapPin />
          {s.name} · {s.code}
          <b>{s.km.toFixed(1)} km</b>
        </button>
      ))}
    </div>
  );
}
export default function Dashboard({
  historyList,
  page,
  go,
  net,
  now,
  account,
  hi,
  toggle,
  light,
  theme,
  saved,
  paused,
}: Props) {
  const tr = (a: string, b: string) => (hi ? b : a);
  const recent = historyList.numbers;

  const links = [
    ["", tr("Home", "होम")],
    ["map", tr("Rail map", "रेल नक्शा")],
    ["passport", tr("Passport", "पासपोर्ट")],
    ["pricing", tr("Plans", "योजनाएँ")],
  ];
  const shortcuts = [
    [Map, tr("Rail map", "रेल नक्शा"), "/map"],
    [Navigation, tr("Nearby", "आसपास"), "/nearby"],
    [Box, tr("3D ride", "3D यात्रा"), "/ride/12951"],
    [Bookmark, tr("Saved", "सहेजे गए"), "/saved"],
    [Ticket, tr("Passport", "पासपोर्ट"), "/passport"],
    [ChartNoAxesCombined, tr("Network", "नेटवर्क"), "/about"],
  ] as const;
  const catalog = [
    ["12625", tr("Kerala Express", "केरल एक्सप्रेस"), 1],
    ["12951", tr("Mumbai Rajdhani", "मुंबई राजधानी"), 2],
    ["12425", tr("Jammu Rajdhani", "जम्मू राजधानी"), 3],
  ] as const;
  return (
    <main className={"dash " + (light ? "bright" : "midnight")} key={page}>
      <div className="top">
        <div className="wrap">
          <button className="word" onClick={() => go("/")}>
            <span>
              <TrainFront />
            </span>
            Rail<b>Darshan</b>
          </button>
          <div className="links">
            {links.map(([key, label]) => (
              <button
                key={key}
                aria-current={page === key ? "page" : undefined}
                onClick={() => go("/" + key)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="user">
            <button onClick={toggle} aria-label="Change language">
              {hi ? "EN" : "हिं"}
            </button>
            <button onClick={theme} aria-label="Change theme">
              {light ? <Moon /> : <Sun />}
            </button>
            <button
              className="account"
              onClick={() =>
                account.user || !account.configured
                  ? go("/saved")
                  : account.login()
              }
            >
              {account.user?.displayName?.split(" ")[0] ||
                tr("Sign in", "साइन इन")}
              <ArrowUpRight />
            </button>
          </div>
        </div>
      </div>
      {account.error && <p role="alert">{account.error}</p>}
      <div className="wrap content">
        {!page ? (
          <>
            <section className="hero">
              <LandscapeArt />
              <div className="heroText">
                <div className="eyebrow">
                  <span /> {tr("INDIAN RAILWAYS", "भारतीय रेल")} <i />{" "}
                  <span className="time">
                    <b>{replayClock(now / 60000 + 330)}</b> IST
                  </span>
                </div>
                <h1>
                  {tr("Where are you", "आप कहाँ")}
                  <br />
                  {tr("headed", "जा रहे हैं")}
                  <em>?</em>
                </h1>
                <p>
                  {tr(
                    "Find trains, explore routes and plan your journey.",
                    "ट्रेन खोजें, मार्ग देखें और यात्रा की योजना बनाएं।",
                  )}
                </p>
              </div>
            </section>
            <Planner initial={0} net={net} go={go} hi={hi} />
            <section className="quick">
              {shortcuts.map(([I, title, path]) => (
                <button key={path} onClick={() => go(path)}>
                  <span>
                    <I />
                  </span>
                  {title}
                </button>
              ))}
            </section>
            {historyList.error && <p role="alert">{historyList.error}</p>}
            {recent.length > 0 && (
              <section className="continue">
                <div className="sectTitle">
                  <h2>{tr("Recently viewed", "हाल ही में देखी गई")}</h2>
                  <button onClick={historyList.clear}>
                    {tr("Clear history", "इतिहास हटाएँ")}
                  </button>
                  <button onClick={() => go("/saved")}>
                    <Bookmark />
                    {saved.length} saved
                  </button>
                </div>
                <div>
                  {recent.slice(0, 3).map((n) => {
                    const t = net.trains.find((t) => t.n === n);
                    return (
                      t && (
                        <button onClick={() => go("/journey/" + n)} key={n}>
                          <Clock3 />
                          {n} · {t.name}
                          <ChevronRight />
                        </button>
                      )
                    );
                  })}
                </div>
              </section>
            )}
            <div className="sectTitle">
              <h2>{tr("Explore India by rail", "रेल से भारत की सैर")}</h2>
              <button onClick={() => go("/map?mode=simulation")}>
                {tr("Simulate timetable", "समय सारणी चलाएँ")}
                <ArrowRight />
              </button>
            </div>
            <section className="cards">
              {catalog.map(([number, title, kind]) => {
                const t = net.trains.find((t) => t.n === number);
                return (
                  t && (
                    <button
                      key={number}
                      onClick={() => go("/journey/" + number)}
                    >
                      <div className="picture">
                        <LandscapeArt kind={kind} />
                        <span>{number}</span>
                      </div>
                      <div className="caption">
                        <div>
                          <b>{title}</b>
                          <span>
                            {t.path[0]} → {t.path.at(-1)} ·{" "}
                            {t.km.toLocaleString("en-IN")} km
                          </span>
                        </div>
                        <ArrowUpRight />
                      </div>
                    </button>
                  )
                );
              })}
            </section>
            <section className="coverage">
              <div>
                <b>{tr("Timetable archive", "समय सारणी संग्रह")}</b>
                <p>
                  {net.trains.length.toLocaleString("en-IN")} services ·{" "}
                  {Object.keys(net.stations).length.toLocaleString("en-IN")}{" "}
                  station points ·{" "}
                  {paused
                    ? "Live tracking paused"
                    : "Check current service before travel"}
                </p>
              </div>
              <button onClick={() => go("/about")}>
                {tr("Coverage", "कवरेज")}
                <ArrowRight />
              </button>
            </section>
          </>
        ) : page === "pricing" ? (
          <Pricing account={account} />
        ) : page === "passport" ? (
          <Passport
            key={account.user?.uid}
            account={account}
            net={net}
            go={go}
          />
        ) : page === "nearby" ? (
          <Nearby net={net} go={go} />
        ) : (
          <Admin account={account} />
        )}
        <div className="fine">
          <span>
            RailDarshan ·{" "}
            {tr("Independent railway explorer", "स्वतंत्र रेल मार्गदर्शक")}
          </span>
          <button onClick={() => go("/pricing")}>Free beta</button>
          {account.access?.admin && (
            <button onClick={() => go("/admin")}>Admin</button>
          )}
          <button onClick={() => go("/about")}>Data & credits</button>
        </div>
      </div>
      <div className="dock">
        {links.map(([key, label], i) => {
          const I = [House, Map, Ticket, Bookmark][i];
          return (
            <button
              aria-current={page === key ? "page" : undefined}
              onClick={() => go("/" + key)}
              key={key}
            >
              <I />
              {label}
            </button>
          );
        })}
      </div>
    </main>
  );
}
