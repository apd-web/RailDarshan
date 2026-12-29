import type { Checkpoint, Report } from "./live";
export function duration(minutes: number, hi = false) {
  const m = Math.round(Math.abs(minutes)),
    h = Math.floor(m / 60);
  return [
    h ? h + (hi ? " घं" : "h") : "",
    m % 60 || !h ? (m % 60) + (hi ? " मि" : "m") : "",
  ]
    .filter(Boolean)
    .join(" ");
}
export function arrival(
  stop: Checkpoint | undefined,
  report: Report,
  now: number,
) {
  if (
    !stop ||
    stop.status === "departed" ||
    stop.actualArrival ||
    report.exceptions?.length
  )
    return;
  const scheduled = Date.parse(stop.scheduledArrival || "");
  const expected = Date.parse(stop.expectedArrival || "");
  const at = Number.isFinite(expected)
    ? expected
    : scheduled + (report.delayMin ?? NaN) * 60000;
  if (!Number.isFinite(at) || at < now) return;
  return {
    at,
    remaining: Math.ceil((at - now) / 60000),
    projected: !Number.isFinite(expected),
  };
}
export function routeState(v?: Report) {
  const rows = v?.checkpoints ?? [];
  const at = rows.find(
    (r) =>
      r.code === v?.atStation &&
      (v.currentSequence == null || v.currentSequence === r.sequence),
  );
  const last = rows
    .slice()
    .reverse()
    .find((r) => r.status === "departed" || !!r.actualDeparture);
  const next = rows.find(
    (r) =>
      r.code === v?.nextStation &&
      (v.nextSequence == null || v.nextSequence === r.sequence),
  );
  const halts = rows.filter((r) => r.halt);
  const end = halts.at(-1);
  const left =
    end?.distance != null && v?.distanceKm != null
      ? end.distance - v.distanceKm
      : undefined;
  return {
    rows,
    at,
    last,
    next,
    end,
    halts,
    left: left != null && left >= 0 ? left : undefined,
  };
}
