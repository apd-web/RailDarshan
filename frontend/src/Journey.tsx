import { useState } from "react";
import {
  ArrowRight,
  Check,
  Clock3,
  Maximize2,
  Minimize2,
  TrainFront,
} from "lucide-react";
import { clock, type Train } from "./engine";
import { duration, arrival, routeState } from "./tripTimes";
import type { Report, Checkpoint } from "./live";
import type { Schedule } from "./feeds";
import "./journey.css";
const time = (s?: string) =>
  s ? clock(Date.parse(s) / 60000 + 330) : undefined;
const stamp = (ms: number) =>
  new Date(ms).toLocaleString("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
type Props = {
  train: Train;
  report?: Report;
  schedule?: Schedule;
  now: number;
  hi: boolean;
  name: (s: string) => string;
  board: (s: string) => void;
  expanded: boolean;
  onExpand: () => void;
};
export function Journey({
  train,
  report: v,
  schedule,
  now,
  hi,
  name,
  board,
  expanded,
  onExpand,
}: Props) {
  const [all, showAll] = useState(false);
  const tr = (a: string, b: string) => (hi ? b : a);
  const { rows, at, last, next, end, halts, left } = routeState(v);
  const useLog = halts.length >= 2;
  const terminal = useLog ? end : undefined;
  const nextETA = v && arrival(next, v, now);
  const eta = v && arrival(terminal, v, now);
  const archive = !schedule && !useLog;
  const stops: Checkpoint[] = useLog
    ? all
      ? rows
      : rows.filter((r) => r.halt || r === at || r === last)
    : schedule
      ? schedule.stops.map((r) => ({ ...r, halt: true }))
      : train.stops.map(([index]) => ({
          code: train.path[index],
          name: name(train.path[index]),
          halt: true,
        }));
  if (!stops.length) return null;
  const start = useLog ? halts[0] : stops[0],
    finish = terminal ?? stops.at(-1)!;
  const planned = useLog
    ? (Date.parse(end?.scheduledArrival || "") -
        Date.parse(halts[0].scheduledDeparture || "")) /
      60000
    : train.stops.at(-1)![1] - train.stops[0][2];
  const delay = v?.delayMin;
  const km = terminal?.distance ?? schedule?.km ?? train.km;
  const progress =
    terminal && left != null && km > 0 && left <= km
      ? 100 * (1 - left / km)
      : undefined;
  const lastCode = last?.code || v?.lastStation;
  const label = (code: string | undefined, item?: Checkpoint) =>
    code ? (item?.name ?? name(code)) : "—";
  return (
    <article className="journey">
      <div className="ticket">
        <div className="ticketTop">
          <span>
            {archive
              ? tr("ARCHIVED TIMETABLE", "पुरानी समय सारणी")
              : useLog
                ? tr("RUNNING LOG", "यात्रा विवरण")
                : tr("TIMETABLE", "समय सारणी")}{" "}
            · IST
          </span>
          <button onClick={onExpand}>
            {expanded ? <Minimize2 /> : <Maximize2 />}
            {expanded ? tr("Map", "नक्शा") : tr("Full journey", "पूरी यात्रा")}
          </button>
        </div>
        <div className="endpoints">
          <strong>{start.code}</strong>
          <div className="track">
            <TrainFront />
          </div>
          <strong>{finish.code}</strong>
        </div>
        <div className="places">
          <span>{start.name}</span>
          <span>{finish.name}</span>
        </div>
        <div className="metrics">
          <span>
            <b>
              {km > 0 ? Math.round(km).toLocaleString("en-IN") + " km" : "—"}
            </b>
            {tr("Distance", "दूरी")}
          </span>
          <span>
            <b>{useLog ? halts.length : stops.length}</b>
            {tr("Stations", "स्टेशन")}
          </span>
          <span>
            <b>{planned > 0 ? duration(planned, hi) : "—"}</b>
            {tr("Scheduled", "निर्धारित")}
          </span>
        </div>
        {v && (
          <>
            {progress != null && (
              <div className="journeyProgress">
                <div>
                  <i style={{ width: progress + "%" }} />
                </div>
                <span>
                  {Math.round(progress)}% · {Math.round(left!)} km{" "}
                  {tr("left", "बाकी")}
                </span>
              </div>
            )}
            <div className="runCards">
              <div>
                <small>{tr("Last crossed", "पिछला स्टेशन")}</small>
                <b>{label(lastCode, last)}</b>
                {time(last?.actualDeparture)}
              </div>
              <ArrowRight />
              <div>
                <small>{tr("Next halt", "अगला ठहराव")}</small>
                <b>{label(v.nextStation, next)}</b>
                {nextETA && (
                  <span>
                    {tr("Est.", "अनु.")} {clock(nextETA.at / 60000 + 330)} ·{" "}
                    {duration(nextETA.remaining, hi)}
                  </span>
                )}
              </div>
            </div>
            {v.atStation ? (
              <strong>
                {tr("At", "स्टेशन")} {label(v.atStation, at)}
              </strong>
            ) : v.segment ? (
              <strong>
                {tr("Between", "बीच में")} {v.segment.from} – {v.segment.to}
              </strong>
            ) : null}
            <div className="metrics">
              <span>
                <b className={delay && delay > 0 ? "late" : ""}>
                  {delay == null
                    ? "—"
                    : delay === 0
                      ? tr("On time", "समय पर")
                      : duration(delay, hi)}
                </b>
                {delay && delay < 0 ? tr("Early", "जल्दी") : tr("Delay", "देरी")}
              </span>
              <span>
                <b>{eta ? duration(eta.remaining, hi) : "—"}</b>
                {tr("Est. time left", "अनुमानित शेष")}
              </span>
              <span>
                <b>
                  {v.speedKmh != null ? Math.round(v.speedKmh) + " km/h" : "—"}
                </b>
                {tr("Speed", "गति")}
              </span>
            </div>
            {eta && (
              <div className="eta">
                <Clock3 />
                {tr("Est. arrival", "अनुमानित आगमन")} · {stamp(eta.at)} IST
              </div>
            )}
            {(eta?.projected || nextETA?.projected) && (
              <small>
                {tr(
                  "Estimates assume the current delay continues.",
                  "अनुमान में मौजूदा देरी शामिल है।",
                )}
              </small>
            )}
          </>
        )}
      </div>
      <Timeline
        {...{ stops, v, useLog, schedule, train, board, now, hi, all, showAll }}
      />
    </article>
  );
}
function Timeline({
  stops,
  v,
  useLog,
  schedule,
  train,
  board,
  now,
  hi,
  all,
  showAll,
}: {
  stops: Checkpoint[];
  v?: Report;
  useLog: boolean;
  schedule?: Schedule;
  train: Train;
  board: (s: string) => void;
  now: number;
  hi: boolean;
  all: boolean;
  showAll: (a: boolean) => void;
}) {
  const { rows, at, next, halts } = routeState(v);
  const tr = (a: string, b: string) => (hi ? b : a);
  return (
    <section className="timeline">
      <div className="ticketTop">
        <strong>{tr("Station timeline", "स्टेशन क्रम")}</strong>
        {useLog && halts.length < rows.length && (
          <button onClick={() => showAll(!all)}>
            {all
              ? tr("Halts only", "केवल ठहराव")
              : tr("All crossings", "सभी स्टेशन")}
          </button>
        )}
      </div>
      {schedule?.days.length ? (
        <small>{schedule.days.join(" · ").toUpperCase()}</small>
      ) : null}
      {next && (
        <button
          className="link"
          onClick={() =>
            document
              .getElementById("nextHalt")
              ?.scrollIntoView({ block: "center" })
          }
        >
          {tr("Jump to next halt", "अगला ठहराव देखें")}
        </button>
      )}
      {stops.map((r, i) => {
        const passed = r.status === "departed" || !!r.actualDeparture;
        const here = r === at,
          up = r === next;
        const sched = schedule?.stops[i];
        const [, a, d] = train.stops[i] ?? [];
        const arr = useLog
          ? time(r.scheduledArrival)
          : sched
            ? sched.arrival
            : i
              ? clock(a)
              : undefined;
        const dep = useLog
          ? time(r.scheduledDeparture)
          : sched
            ? sched.departure
            : i < stops.length - 1
              ? clock(d)
              : undefined;
        const stamp = r.scheduledArrival || r.scheduledDeparture;
        const day = useLog
          ? stamp && v
            ? 1 +
              Math.floor(
                (Date.parse(stamp) + 19800000 - Date.parse(v.date)) / 86400000,
              )
            : undefined
          : sched
            ? sched.day
            : 1 + Math.floor((i ? a : d) / 1440);
        const estimate = up && v ? arrival(r, v, now) : undefined;
        const actual = time(r.actualDeparture || r.actualArrival);
        const observed = r.actualDeparture || r.actualArrival;
        const scheduled = r.actualDeparture
          ? r.scheduledDeparture
          : r.scheduledArrival;
        const variance =
          observed && scheduled
            ? Math.round((Date.parse(observed) - Date.parse(scheduled)) / 60000)
            : undefined;
        return (
          <button
            key={i}
            id={up ? "nextHalt" : undefined}
            className={
              "stop checkpoint " +
              (here ? "here" : passed ? "passed" : up ? "upcoming" : "")
            }
            onClick={() => board(r.code)}
          >
            <i>{here ? <TrainFront /> : passed ? <Check /> : i + 1}</i>
            <span>
              <b>{r.name}</b>
              <em>
                {[
                  r.code,
                  day && tr("Day ", "दिन ") + day,
                  r.platform && "PF " + r.platform,
                  r.distance != null && Math.round(r.distance) + " km",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </em>
              {(passed || here || up || !r.halt) && (
                <strong>
                  {here
                    ? tr("At station", "स्टेशन पर")
                    : passed
                      ? tr("Crossed", "पार किया")
                      : up
                        ? tr("Next halt", "अगला ठहराव")
                        : tr("Pass through", "बिना ठहराव")}
                </strong>
              )}
            </span>
            <span className="stopTimes">
              <b>{arr || dep || "—"}</b>
              {arr && dep && arr !== dep && (
                <em>
                  {tr("Dep", "प्रस्थान")} {dep}
                </em>
              )}
              {variance != null && variance !== 0 && (
                <em className={variance > 0 ? "late" : ""}>
                  {variance > 0 ? "+" : "−"}
                  {duration(variance, hi)}
                </em>
              )}
              {actual ? (
                <strong>
                  {r.actualDeparture ? tr("Left", "छूटी") : tr("Arr", "आगमन")}{" "}
                  {actual}
                </strong>
              ) : estimate ? (
                <strong>
                  {tr("Est.", "अनु.")} {clock(estimate.at / 60000 + 330)}
                </strong>
              ) : null}
            </span>
          </button>
        );
      })}
    </section>
  );
}
