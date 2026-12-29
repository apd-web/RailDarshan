// The running-status response already contains the station log. Never issue a second lookup.
export function journey(data) {
  const timestamp = (v) =>
    typeof v === "string" &&
    /(?:Z|[+-]\d\d:\d\d)$/.test(v) &&
    Number.isFinite(Date.parse(v))
      ? v
      : undefined;
  const checkpoints = Array.isArray(data.route)
    ? data.route.flatMap((r) => {
        if (
          !r ||
          typeof r.stationCode !== "string" ||
          !/^[A-Z0-9]{1,8}$/.test(r.stationCode)
        )
          return [];
        const observed = r.provenance === "observed";
        return [
          {
            code: r.stationCode,
            name:
              typeof r.stationName === "string" ? r.stationName : r.stationCode,
            halt: r.isHalt === true,
            sequence: r.sequence,
            status: r.status,
            scheduledArrival: timestamp(r.scheduledArrival),
            scheduledDeparture: timestamp(r.scheduledDeparture),
            actualArrival: observed ? timestamp(r.actualArrival) : undefined,
            actualDeparture: observed
              ? timestamp(r.actualDeparture)
              : undefined,
            expectedArrival: timestamp(r.expectedArrival),
            distance: Number.isFinite(r.distance) ? r.distance : undefined,
            platform:
              typeof r.platform === "string" || typeof r.platform === "number"
                ? String(r.platform)
                : undefined,
          },
        ];
      })
    : [];
  const distance = data.currentLocation?.distanceFromOriginKm;
  return {
    checkpoints,
    nextSequence: data.nextHalt?.sequence,
    currentSequence: data.currentLocation?.sequence,
    distanceKm:
      Number.isFinite(distance) && distance >= 0 ? distance : undefined,
  };
}
