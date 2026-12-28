// Prefer the formation at the current route point, including changes after reversals.
export function readFormation(data) {
  const location = data.currentLocation;
  const route = Array.isArray(data.route) ? data.route : [];
  const point =
    location?.sequence != null
      ? route.find((s) => s.sequence === location.sequence)
      : location?.stationCode &&
        route.find((s) => s.stationCode === location.stationCode);
  const source =
    point?.coachPosition ||
    data.train?.coachPosition ||
    data.formation ||
    data.coachPosition;
  const raw = typeof source === "string" ? source.split("-") : source;
  if (!Array.isArray(raw) || !raw.length || raw.length > 64) return;
  const formation = [];
  for (const vehicle of raw) {
    const code = (typeof vehicle === "string" ? vehicle : vehicle?.code)
      ?.trim?.()
      .toUpperCase();
    // Reject partial formations rather than silently dropping a vehicle.
    if (
      !code ||
      !/^[A-Z0-9/]{1,14}$/.test(code) ||
      ["NA", "NULL", "NONE", "N/A", "UNKNOWN"].includes(code)
    )
      return;
    const type = vehicle?.classType;
    if (
      type !== undefined &&
      (typeof type !== "string" || !/^[A-Z0-9/]{1,14}$/i.test(type))
    )
      return;
    formation.push({
      code,
      ...(type ? { classType: type.toUpperCase() } : {}),
    });
  }
  return formation;
}
