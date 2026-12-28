import { useEffect, useRef, useState } from "react";
import maplibre, { type CustomLayerInterface } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import * as T from "three";
import { matchTrack } from "./railMatch";
import { rollingStock } from "./rollingStock";
import type { useTracking } from "./live";
import { type Network, type Train } from "./engine";
import { LocateFixed, Radio, Navigation } from "lucide-react";
type Fix = {
  point: [number, number];
  bearing: number;
  label: string;
  stamp: number;
};
type Props = {
  layout: import("./formation").Car[];
  train: Train;
  live: ReturnType<typeof useTracking>;
  stations: Network["stations"];
};
export default function GeoRide({ layout, train, live, stations }: Props) {
  const container = useRef<HTMLDivElement>(null),
    mapRef = useRef<maplibre.Map | null>(null);
  const [device, watch] = useState(false),
    [fix, set] = useState<Fix>(),
    [message, note] = useState(""),
    [offline, warn] = useState(false);
  const [follow, track] = useState(true);
  const [terrain,relief]=useState(false)
 const [aligned, align] = useState(false);
  const requestId = useRef(0);
  const following = useRef(true);
  following.current = follow;
  const refresh = useRef<() => void>(() => {});
  const origin = stations[train.path[0]];
  const pos = live.active;
  const active: Fix = fix || {
    point: pos ? [pos.x, pos.y] : [origin[0], origin[1]],
    bearing: pos?.heading != null ? (pos.heading * 180) / Math.PI : 0,
    label: pos
      ? live.value!.source +
        (live.value?.atStation
          ? " · station " + live.value.atStation
          : " · reported coordinates")
      : live.text,
    stamp: pos ? Date.parse(live.value!.updatedAt) : 0,
  };
  const current = useRef(active);
  current.current = active;
  const [lng, lat] = active.point;
  useEffect(() => {
    if (!fix) return;
    const timer = setTimeout(
      () => {
        set(undefined);
        note("Device position expired");
      },
      Math.max(0, fix.stamp + (device ? 60000 : 900000) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [fix, device]);
  useEffect(() => {
    if (!device) return;
    if (!navigator.geolocation) {
      note("Device location unavailable");
      watch(false);
      return;
    }
    const id = navigator.geolocation.watchPosition(
      ({ coords, timestamp }) => {
        set({
          point: [coords.longitude, coords.latitude],
          bearing: coords.heading ?? 0,
          label: "Your device · ±" + Math.round(coords.accuracy) + " m",
          stamp: timestamp,
        });
        note("");
      },
      () => {
        note("Device location unavailable");
        watch(false);
        set(undefined);
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [device]);
  function check() {
    watch(false);
    set(undefined);
    note("");
    track(true);
    live.refresh();
  }
  useEffect(() => {
    let map: maplibre.Map;
    try {
      map = new maplibre.Map({
        container: container.current!,
        style: "https://tiles.openfreemap.org/styles/liberty",
        zoom: active.stamp ? 18.5 : 12,
        pitch: 61,
        maxPitch: 75,
        bearing: active.bearing + 145,
        center: active.point,
        canvasContextAttributes: { antialias: true },
        attributionControl: { compact: true },
      });
    } catch {
      warn(true);
      return;
    }
    mapRef.current = map;
    map.on("error", (e) => {
      if (!map.isStyleLoaded() || e.error.message.includes("fetch")) warn(true);
    });
    map.on("dragstart", () => track(false));
    map.addControl(new maplibre.NavigationControl(), "bottom-right");
    const scene = new T.Scene(),
      camera = new T.Camera();
    const cars = rollingStock(train.type, false, layout);
    const sun = new T.DirectionalLight(0xfff4dc, 2.5);
    sun.position.set(-20, 50, -60);
    scene.add(new T.HemisphereLight(0xf4f9ff, 0xb7aaa2, 1.5), sun, ...cars);
    cars.forEach((car, i) => (car.position.z = layout[i].offset));
    let renderer: T.WebGLRenderer | undefined;
    let displayed = active.point;
    let hasFix = !!active.stamp;
    const update = () => {
      const { point, bearing, stamp } = current.current;
      cars.forEach((car) => (car.visible = !!stamp));
      if (!stamp) {
        hasFix = false;
        align(false);
        map.triggerRepaint();
        return;
      }
      if (!hasFix) {
        hasFix = true;
        map.jumpTo({ center: point, zoom: 18.5,pitch:61,bearing:bearing+145 });
      }
      const paths = map.getSource("openmaptiles")
        ? map
            .querySourceFeatures("openmaptiles", {
              sourceLayer: "transportation",
              filter: [
                "all",
                ["==", "class", "rail"],
                ["!=", "brunnel", "tunnel"],
                ["!in", "service", "yard", "siding", "spur"],
                ["!in", "subclass", "subway", "tram", "light_rail"],
              ],
            })
            .flatMap((f) =>
              f.geometry.type === "LineString"
                ? [f.geometry.coordinates]
                : f.geometry.type === "MultiLineString"
                  ? f.geometry.coordinates
                  : [],
            )
        : [];
      const result = matchTrack(
        paths,
        point,
        bearing,
        15,
        layout.map((v) => v.offset),
      );
      displayed = result?.point ?? point;
      align(!!result);
      cars.forEach((car, i) => {
        const offset = layout[i].offset;
        const angle = (bearing * Math.PI) / 180;
        const pose = result?.poses[i];
        car.position.set(
          pose ? pose.x - result!.poses[0].x : -Math.sin(angle) * offset,
          0,
          pose ? result!.poses[0].y - pose.y : Math.cos(angle) * offset,
        );
        car.rotation.y = -(pose?.angle ?? angle);
      });
      if (following.current) {
        const center = map.getCenter();
        if (center.distanceTo(maplibre.LngLat.convert(displayed)) > 0.25)
          map.setCenter(displayed);
      }
      map.triggerRepaint();
    };
    refresh.current = update;
    const model: CustomLayerInterface = {
      id: "rail-model",
      type: "custom",
      renderingMode: "3d",
      onAdd(m, gl) {
        renderer = new T.WebGLRenderer({
          canvas: m.getCanvas(),
          context: gl as WebGL2RenderingContext,
        });
        renderer.autoClear = false;
      },
      render(gl, options) {
        const point = displayed;
        const center = maplibre.MercatorCoordinate.fromLngLat(point, (map.queryTerrainElevation(point)??0)+0.25),
          scale = center.meterInMercatorCoordinateUnits();
        const local = new T.Matrix4()
          .makeTranslation(center.x, center.y, center.z)
          .scale(new T.Vector3(scale, -scale, scale))
          .multiply(new T.Matrix4().makeRotationX(Math.PI / 2));
        camera.projectionMatrix
          .fromArray(options.defaultProjectionData.mainMatrix)
          .multiply(local);
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        if (!current.current.stamp) return;
        renderer?.resetState();
        renderer?.clearDepth();
        renderer?.render(scene, camera);
      },
    };
    map.on("load", () => {
      warn(false);
      if(terrain){
 map.addSource("elevation",{type:"raster-dem",tiles:["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],encoding:"terrarium",tileSize:256,maxzoom:15,attribution:'<a href="https://registry.opendata.aws/terrain-tiles/">Terrain Tiles · Mapzen</a>'})
 map.setTerrain({source:"elevation",exaggeration:1})
 }
 if(!current.current.stamp){
 const bounds=new maplibre.LngLatBounds()
 for(const k of train.path)bounds.extend([stations[k][0],stations[k][1]])
 map.fitBounds(bounds,{padding:65,duration:0,pitch:0,bearing:0,maxZoom:13})
 }
      map.addSource("journey", {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: {
            type: "LineString",
            coordinates: train.geometry??train.path.map(
              (k) => stations[k].slice(0, 2) as number[],
            ),
          },
        },
      });
      map.addLayer({
        id: "corridor",
        source: "journey",
        type: "line",
        paint: {
          "line-color": "#007e85",
          "line-width": 3,
          "line-dasharray": [3, 2],
        },
      });
      if (map.getLayer("building-3d"))
        map.setPaintProperty("building-3d", "fill-extrusion-opacity", 0.47);
      map.addLayer(model);
      update();
      let queued = false;
      map.on("sourcedata", (e) => {
        if (e.sourceId !== "openmaptiles" || queued || !e.isSourceLoaded)
          return;
        queued = true;
        requestAnimationFrame(() => {
          queued = false;
          if (mapRef.current === map) update();
        });
      });
    });
    return () => {
      map.remove();
      mapRef.current = null;
      renderer?.dispose();
      const items = new Set<{ dispose(): void }>();
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          items.add(obj.geometry);
          for(const mat of [obj.material].flat()){items.add(mat);if(mat.map)items.add(mat.map)}
        }
      });
      items.forEach((item) => item.dispose());
    };
  }, [train, layout,terrain]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    refresh.current();
  }, [lng, lat, follow, active.bearing, active.stamp]);
  return (
    <>
      <div ref={container} className="geoScene" />
      <div className="geoHUD glass">
        <strong>{active.label}</strong>
        {live.value && <div>Departure · {live.value.date}</div>}
        {!active.stamp ? (
          <div>{live.value?.segment?live.value.segment.from+" – "+live.value.segment.to+" · segment only":"No current fix · route only"}</div>
        ) : (
          <>
            <div>
              {aligned
                ? "Model aligned to nearby rail"
                : "Model follows approximate heading"}
            </div>
            <div>
              {lat.toFixed(5)}° · {lng.toFixed(5)}°{" "}
              {active.stamp > 0 &&
                " · " +
                  new Date(active.stamp).toLocaleTimeString("en-GB", {
                    timeZone: "Asia/Kolkata",
                  }) +
                  " IST"}
            </div>
          </>
        )}
        {offline && (
          <p>Map unavailable. Switch to Front for offline scenery.</p>
        )}
        {message && <p>{message}</p>}
        <div className="geoBtns">
          <button aria-pressed={terrain} onClick={()=>relief(!terrain)}>{terrain?"Flat":"Terrain"}</button><button onClick={check}>
            <Radio />
            Check train
          </button>
          <button
            onClick={() => {
              if (
                !device &&
                !confirm(
                  "Use your device location for this view? OpenFreeMap will receive map tile requests for the area. Only use this to approximate the train if you are on board.",
                )
              )
                return;
              requestId.current++;
              watch(!device);
              set(undefined);
              track(true);
              note(device ? "" : "Locating device…");
            }}
          >
            <Navigation />
            {device ? "Stop GPS" : "On board"}
          </button>
          {!follow && (
            <button aria-label="Recenter" onClick={() => track(true)}>
              <LocateFixed />
            </button>
          )}
        </div>
      </div>
    </>
  );
}
