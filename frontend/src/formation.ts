export type Vehicle = { code: string; classType?: string };
const names: Record<string, string> = {
  LOCO: "Locomotive",
  "1A": "First AC",
  "2A": "AC 2 Tier",
  "3A": "AC 3 Tier",
  "3E": "AC 3 Economy",
  SL: "Sleeper",
  CC: "AC Chair Car",
  EC: "Executive Chair Car",
  "2S": "Second Sitting",
  GEN: "General",
  PC: "Pantry Car",
  EOG: "Generator Car",
  SLR: "Guard & Luggage",
  SLRD: "Accessible & Luggage",
  VP: "Parcel Van",
  HA: "First AC / AC 2 Tier",
  AB: "AC 2 / 3 Tier",
  EV: "Vistadome",
};
const codes: Record<string, string> = {
  ENG: "LOCO",
  LOCO: "LOCO",
  H: "1A",
  A: "2A",
  AE: "2A",
  B: "3A",
  BE: "3A",
  M: "3E",
  S: "SL",
  C: "CC",
  E: "EC",
  D: "2S",
  GS: "GEN",
  GEN: "GEN",
  UR: "GEN",
  GN: "GEN",
  PC: "PC",
  P: "PC",
  LPR: "EOG",
  EOG: "EOG",
  SLR: "SLR",
  SLRD: "SLRD",
  VP: "VP",
  HA: "HA",
  AB: "AB",
  EV: "EV",
};
export function describe(v: Vehicle) {
  const kind = v.classType ?? codes[v.code.replace(/\d+$/, "")] ?? "UNKNOWN";
  return {
    ...v,
    kind,
    label: names[kind] ?? "Unclassified",
    engine: kind === "LOCO",
  };
}
export function consist(formation: Vehicle[] | undefined) {
  const list = formation?.length ? formation : [{ code: "ENG" }];
  let distance = 0;
  return list.map((v, i) => {
    const car = describe(v);
    if (i)
      distance +=
        (car.engine ? 9.6 : 11.45) +
        (describe(list[i - 1]).engine ? 9.6 : 11.45) +
        0.73;
    return { ...car, offset: distance };
  });
}
export type Car = ReturnType<typeof consist>[number];
export function countText(list: Car[]) {
  const count = list.filter((v) => !v.engine).length;
  return (
    count +
    " coach" +
    (count === 1 ? "" : "es") +
    " · " +
    (list.length - count) +
    " loco" +
    (list.length - count === 1 ? "" : "s")
  );
}
