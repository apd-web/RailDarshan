import { mkdir, writeFile } from "node:fs/promises";
await mkdir("raw", { recursive: true });
for (const name of [
  "trains",
  "stations",
  "schedules",
  "land",
  "lakes",
  "rivers_lake_centerlines",
]) {
  const source = ["trains", "stations", "schedules"].includes(name)
    ? "datameet/railways/master/" + name + ".json"
    : "nvkelso/natural-earth-vector/master/geojson/ne_50m_" + name + ".geojson";
  const response = await fetch("https://raw.githubusercontent.com/" + source);
  if (!response.ok) throw Error(response.status + " " + name);
  await writeFile(
    "raw/" + name + ".json",
    new Uint8Array(await response.arrayBuffer()),
  );
}
