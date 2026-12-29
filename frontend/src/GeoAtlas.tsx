import type * as GeoJSON from "geojson";
import maplibre, { type GeoJSONSource } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import { colors, type Network, type Train } from "./engine";
import type { Position } from "./live";
import type { Camera } from "./Atlas";

type Props = {
  net: Network;
  runs: Position[];
  view: Camera;
  light: boolean;
  tracks: boolean;
  showCities: boolean;
  selected?: Train;
  station: (c: string) => void;
  pick: (r: Position) => void;
  onError: () => void;
};
function icon(color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 44;
  canvas.height = 64;
  const c = canvas.getContext("2d")!;
  c.lineWidth = 3;
  c.strokeStyle = "#ffffff";
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(7, 4, 30, 55, [14, 14, 5, 5]);
  c.fill();
  c.stroke();
  c.fillStyle = "#142644";
  c.beginPath();
  c.roundRect(10, 11, 24, 14, 5);
  c.fill();
  c.fillStyle = "#ffffff";
  c.fillRect(13, 30, 18, 17);
  c.fillStyle = "#27446a";
  for (let y = 33; y < 46; y += 5) c.fillRect(15, y, 14, 2);
  return c.getImageData(0, 0, 44, 64);
}
function points(p: Props): GeoJSON.FeatureCollection<GeoJSON.Point> {
  const kinds = new Map(p.net.trains.map((t) => [t.n, t.type]));
  return {
    type: "FeatureCollection",
    features: p.runs.map((r) => ({
      type: "Feature",
      properties: {
        id: r.id,
        type: r.heading == null ? "fix" : kinds.get(r.n),
        angle: ((r.heading || 0) * 180) / Math.PI,
      },
      geometry: { type: "Point", coordinates: [r.x, r.y] },
    })),
  };
}
export default function GeoAtlas(props: Props) {
  const container = useRef<HTMLDivElement>(null),
    map = useRef<maplibre.Map | null>(null),
    latest = useRef(props);
  latest.current = props;
  const { light, tracks, showCities, view, selected, net } = props;
  useEffect(() => {
    let m: maplibre.Map;
    try {
      m = new maplibre.Map({
        container: container.current!,
        style:
          "https://tiles.openfreemap.org/styles/" +
          (light ? "liberty" : "dark"),
        center: [view.x, view.y],
        zoom:
          Math.log2(view.z) +
          Math.log2(
            Math.max(
              320,
              Math.min(
                container.current!.clientWidth,
                container.current!.clientHeight,
              ),
            ) / 52,
          ),
        maxZoom: 18,
        minZoom: 2,
        attributionControl: { compact: true },
      });
    } catch {
      props.onError();
      return;
    }
    map.current = m;
    const timeout = setTimeout(() => latest.current.onError(), 16000);
    m.once("styledata", () => {
      clearTimeout(timeout);
      if (map.current !== m) return;
      const current = latest.current;
      for (const [key, color] of Object.entries(colors))
        m.addImage(key, icon(color), { pixelRatio: 2 });
      m.addSource("services", {
        type: "geojson",
        data: points(current),
        cluster: true,
        clusterRadius: 32,
        clusterMaxZoom: 8,
      });
      m.addSource("stations", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: Object.entries(net.stations).map(([code, [x, y]]) => ({
            type: "Feature",
            properties: { code },
            geometry: { type: "Point", coordinates: [x, y] },
          })),
        },
      });
      m.addLayer({
        id: "places-rail",
        type: "circle",
        source: "stations",
        minzoom: 7,
        paint: {
          "circle-color": "#215ca9",
          "circle-stroke-color": "#fff",
          "circle-stroke-width": 1,
          "circle-radius": 4,
        },
        layout: { visibility: showCities ? "visible" : "none" },
      });
      m.addLayer({
        id: "station-tags",
        type: "symbol",
        source: "stations",
        minzoom: 8,
        layout: {
          "text-field": ["get", "code"],
          "text-font": ["Noto Sans Regular"],
          "text-size": 12,
          "text-offset": [0, 1.1],
          visibility: showCities ? "visible" : "none",
        },
        paint: {
          "text-color": "#154170",
          "text-halo-color": "#fff",
          "text-halo-width": 2,
        },
      });
      if (tracks) {
        m.addSource("network", {
          type: "geojson",
          data: {
            type: "Feature",
            properties: {},
            geometry: {
              type: "MultiLineString",
              coordinates: net.trains.map((t) =>
                t.path.map((c) => net.stations[c].slice(0, 2) as number[]),
              ),
            },
          },
        });
        m.addLayer(
          {
            id: "rail-lines",
            type: "line",
            source: "network",
            maxzoom: 9,
            paint: {
              "line-color": light ? "#205c8c" : "#81b3e3",
              "line-opacity": 0.18,
              "line-width": 1.1,
            },
          },
          "places-rail",
        );
      }
      if (selected) {
        m.addSource("journey", {
          type: "geojson",
          data: {
            type: "Feature",
            properties: {},
            geometry: {
              type: "LineString",
              coordinates:
                selected.geometry ??
                selected.path.map(
                  (c) => net.stations[c].slice(0, 2) as number[],
                ),
            },
          },
        });
        m.addLayer({
          id: "route",
          type: "line",
          source: "journey",
          paint: {
            "line-width": 4,
            "line-color": "#305aef",
            "line-dasharray": selected.geometry ? [1, 0] : [2, 1],
          },
        });
      }
      m.addLayer({
        id: "groups",
        type: "circle",
        source: "services",
        filter: ["has", "point_count"],
        paint: {
          "circle-radius": 17,
          "circle-color": "#2157cf",
          "circle-stroke-color": "white",
          "circle-stroke-width": 2,
        },
      });
      m.addLayer({
        id: "counts",
        type: "symbol",
        source: "services",
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-font": ["Noto Sans Regular"],
          "text-size": 12,
          "text-allow-overlap": true,
        },
        paint: { "text-color": "white" },
      });
      m.addLayer({
        id: "fixes",
        type: "circle",
        source: "services",
        filter: ["==", "type", "fix"],
        paint: {
          "circle-color": "#087c64",
          "circle-stroke-color": "white",
          "circle-stroke-width": 2,
          "circle-radius": 7,
        },
      });
      m.addLayer({
        id: "vehicles",
        type: "symbol",
        source: "services",
        filter: ["all", ["!has", "point_count"], ["!=", "type", "fix"]],
        layout: {
          "icon-image": ["get", "type"],
          "icon-rotate": ["get", "angle"],
          "icon-rotation-alignment": "map",
          "icon-allow-overlap": true,
        },
      });
      m.on("click", (e) => {
        const f = m.queryRenderedFeatures(e.point, {
          layers: [
            "groups",
            "vehicles",
            "places-rail",
            "station-tags",
            "fixes",
          ],
        })[0];
        if (!f) return;
        if (f.properties.cluster && f.geometry.type === "Point") {
          const center = f.geometry.coordinates as [number, number];
          m.easeTo({ center, zoom: m.getZoom() + 1.6 });
          return;
        }
        if (f.properties.code) {
          latest.current.station(f.properties.code);
          return;
        }
        const run = latest.current.runs.find((x) => x.id === f.properties.id);
        if (run) latest.current.pick(run);
      });
    });
    return () => {
      clearTimeout(timeout);
      map.current = null;
      m.remove();
    };
  }, [light, net, selected, tracks, showCities]);
  useEffect(() => {
    const m = map.current;
    if (m)
      m.easeTo({
        center: [view.x, view.y],
        zoom: Math.min(
          18,
          Math.log2(view.z) +
            Math.log2(
              Math.max(
                320,
                Math.min(
                  m.getContainer().clientWidth,
                  m.getContainer().clientHeight,
                ),
              ) / 52,
            ),
        ),
      });
  }, [view]);
  useEffect(() => {
    const src = map.current?.getSource<GeoJSONSource>("services");
    if (src) src.setData(points(latest.current));
  }, [props.runs]);
  return (
    <div
      className="vectorMap"
      ref={container}
      aria-label="Geographic railway map"
    />
  );
}
