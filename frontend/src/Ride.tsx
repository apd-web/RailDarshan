import { consist, countText } from "./formation";
import { useMemo, lazy, Suspense, useEffect, useRef, useState } from "react";
import * as T from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { X, Camera } from "lucide-react";
import { rollingStock } from "./rollingStock";
import { landscape, curve, heading } from "./landscape";
import { replayClock, type Train, type Network } from "./engine";
import type { useTracking } from "./live";
import { useWeather, useRailSound } from "./ambience";
const GeoRide = lazy(() => import("./GeoRide"));
const angles = [
  "Front",
  "Chase",
  "Side",
  "Aerial",
  "Driver",
  "Orbit",
  "Trackside",
  "Window",
  "Cinema",
  "3D map",
  "Detail",
];
export default function Ride({
  train,
  stations,
  live,
  time,
  exit,
}: {
  train: Train;
  stations: Network["stations"];
  live: ReturnType<typeof useTracking>;
  time: number;
  exit: () => void;
}) {
  const div = useRef<HTMLDivElement>(null);
  const [angle, set] = useState(0),
    [failed, fail] = useState(false);
  const raw = live.value?.formation;
  const layoutKey = JSON.stringify(raw);
  const [sample, preview] = useState("");
  const model = !raw?.length && angle !== 9 ? sample : "";
  const type = model === "VB" ? "Vande Bharat" : model ? "Express" : train.type;
  const layout = useMemo(
    () =>
      consist(
        raw?.length
          ? raw
          : type === "Vande Bharat"
            ? [{ code: "CAB", classType: "CC" }]
            : model && model !== "LOCO"
              ? [{ code: model, classType: model }]
              : undefined,
      ),
    [layoutKey, model, type],
  );
  const [focus, choose] = useState(0);
  const selected = layout[focus] ? focus : 0;
  const speed = raw?.length ? live.value?.speedKmh : undefined;
  const weather = useWeather(live.active);
  const sound = useRailSound(speed);
  const code = weather.report?.code ?? -1;
  const wet =
    (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
  const fog = code === 45 || code === 48;
  const current = useRef({ angle, speed, selected });
  current.current = { angle, speed, selected };
  useEffect(() => choose(0), [layoutKey]);
  const geo = angle === 9;
  const night = time % 1440 < 360 || time % 1440 >= 1120;
  useEffect(() => {
    if (geo) return;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true });
    } catch {
      fail(true);
      return;
    }
    const root = div.current!,
      scene = new T.Scene(),
      cam = new T.PerspectiveCamera(47, 1, 0.1, 1000);
    root.append(renderer.domElement);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    const updateWorld = landscape(scene, night);
    if (fog || wet)
      scene.fog = new T.FogExp2(
        night ? 0x182536 : 0x9faeb6,
        fog ? 0.035 : 0.009,
      );
    let rain: T.LineSegments | undefined;
    const drops = new T.BufferGeometry();
    if (wet) {
      const coords = new Float32Array(1200 * 6);
      for (let i = 0; i < coords.length; i += 6) {
        const x = Math.random() * 40 - 20,
          y = Math.random() * 24,
          z = Math.random() * 40 - 20;
        coords.set([x, y, z, x - 0.04, y - 0.48, z + 0.02], i);
      }
      drops.setAttribute("position", new T.BufferAttribute(coords, 3));
      scene.add(
        (rain = new T.LineSegments(
          drops,
          new T.LineBasicMaterial({
            color: 0xc9e2ff,
            transparent: true,
            opacity: 0.36,
            depthWrite: false,
          }),
        )),
      );
    }
    // Exclude foreground obstacles from inspection without clipping the ground.
    const cut = new T.Plane(new T.Vector3(0, 1, 0), 10000);
    renderer.localClippingEnabled = true;
    scene.traverse((obj) => {
      if (obj instanceof T.InstancedMesh) obj.material.clippingPlanes = [cut];
    });
    const coaches = rollingStock(type, night, layout);
    scene.add(...coaches);
    const fill = new T.DirectionalLight(0xffe2be, night ? 0.92 : 0.6);
    fill.position.set(9, 6, -14);
    scene.add(fill);
    if (night && layout[0].engine) {
      const glow = new T.PointLight(0xffe6b7, 2.2, 2.2);
      glow.position.set(0, 3.86, -9.7);
      coaches[0].add(glow);
    }
    let alive = true;
    new HDRLoader().load("/materials/country.hdr", (texture) => {
      if (!alive) {
        texture.dispose();
        return;
      }
      texture.mapping = T.EquirectangularReflectionMapping;
      scene.environment = texture;
      scene.environmentIntensity = night ? 0.045 : 0.36;
    });
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = night ? 0.98 : 1.02;
    if (night && layout[0].engine) {
      const lamp = new T.SpotLight(0xffe9b6, 1300, 95, 0.38, 0.6, 1.5);
      lamp.position.set(0, 3.87, -9.84);
      lamp.target.position.set(0, 0, -45);
      coaches[0].add(lamp, lamp.target);
    }
    const resize = () => {
      cam.aspect = root.clientWidth / root.clientHeight;
      cam.fov = cam.aspect < 0.9 ? 58 : 37;
      cam.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
      renderer.setSize(root.clientWidth, root.clientHeight);
    };
    resize();
    window.addEventListener("resize", resize);
    const start = performance.now();
    let frame = 0,
      prev = start,
      s = 0;
    function draw(now: number) {
      const { angle, speed, selected } = current.current,
        seconds = (now - start) / 1000;
      const velocity = (speed ?? 0) / 3.6;
      s += (Math.max(0, now - prev) * velocity) / 1000;
      prev = now;
      const mode =
        angle === 8 ? [0, 2, 3, 1, 5, 6][Math.floor(seconds / 9) % 6] : angle;
      // Keep the inspected coach at the center of the recycled landscape, even for long rakes.
      const origin =
        s -
        (mode === 2 || mode === 10
          ? layout[selected].offset
          : mode === 3
            ? layout.at(-1)!.offset / 2
            : 0);
      const sideDistance = Math.max(
        25,
        14 / (Math.tan((cam.fov * Math.PI) / 360) * cam.aspect),
      );
      cut.constant = 10000;
      coaches.forEach((g, i) => {
        const pos = s - layout[i].offset;
        g.position.set(curve(pos), 0, origin - pos);
        g.rotation.y = heading(pos);
      });
      const engine = coaches[0];
      const local = (x: number, y: number, z: number) =>
        new T.Vector3(x, y, z)
          .applyQuaternion(engine.quaternion)
          .add(engine.position);
      const portrait = cam.aspect < 0.9;
      cam.position.copy(
        portrait ? local(6.4, 2.72, -25) : local(8.4, 2.55, -21.6),
      );
      cam.lookAt(portrait ? local(0, 2.55, -5) : local(0, 2.39, -4.5));
      if (mode === 1) {
        cam.position.copy(local(6, 7, 22));
        cam.lookAt(local(0, 2, -6));
      } else if (mode === 2) {
        const target = coaches[selected];
        cam.position.copy(
          new T.Vector3(sideDistance, 3.1, 2)
            .applyQuaternion(target.quaternion)
            .add(target.position),
        );
        cam.lookAt(target.position.x, 2.35, target.position.z);
        cut.setFromNormalAndCoplanarPoint(
          cam.getWorldDirection(new T.Vector3()),
          cam.position
            .clone()
            .addScaledVector(
              cam.getWorldDirection(new T.Vector3()),
              sideDistance - 6,
            ),
        );
      } else if (mode === 3) {
        const mid = layout.at(-1)!.offset / 2;
        cam.position.set(
          curve(s - mid) + Math.max(22, mid * 0.56),
          Math.max(42, mid * 1.5),
          Math.max(36, mid * 0.72),
        );
        cam.lookAt(curve(s - mid), 0, 0);
      } else if (mode === 4) {
        cam.position.copy(local(0.68, 3.17, layout[0].engine ? -9.92 : -15));
        cam.lookAt(curve(s + 62), 1.85, -62);
      } else if (mode === 5) {
        cam.position.copy(
          local(
            26 * Math.cos(seconds * 0.22),
            6,
            26 * Math.sin(seconds * 0.22),
          ),
        );
        cam.lookAt(local(0, 2, 0));
      } else if (mode === 6) {
        const k = Math.floor(s / 130) * 130 + 56;
        cam.position.set(curve(k) + 6, 2, s - k);
        cam.lookAt(local(0, 2, 0));
      } else if (mode === 10) {
        const target = coaches[selected];
        const point = (x: number, y: number, z: number) =>
          new T.Vector3(x, y, z)
            .applyQuaternion(target.quaternion)
            .add(target.position);
        const engine = layout[selected].engine,
          driving = type === "Vande Bharat" && selected === 0;
        const t = Math.sin(seconds * 0.18);
        if (engine || driving) {
          const tip = engine ? -9.6 : -13.55;
          cam.position.copy(
            point(
              (portrait ? 3.6 : 3.15) + t * 1.45,
              2.55 + t * 0.63,
              tip - (portrait ? 8.2 : 6.5),
            ),
          );
          cam.lookAt(point(0, 2.49, tip + 0.45));
        } else {
          const z = 8 * Math.sin(seconds * 0.125);
          cam.position.copy(point(portrait ? 8.6 : 7.7, 2.23, z - 1.65));
          cam.lookAt(point(1.56, 2.25, z));
        }
      } else if (mode === 7) {
        cam.position.set(curve(s - 22) + 1.9, 2.85, 22);
        cam.lookAt(curve(s) + 8, 2, 0);
      }
      updateWorld(((origin % 960) + 960) % 960, cam.position);
      if (wet) {
        const coords = drops.attributes.position;
        for (let i = 0; i < coords.count; i += 2) {
          const seed = (i * 1.317) % 24;
          const level = ((seed + 24 - ((seconds * 13) % 24)) % 24) - 12;
          coords.setY(i, level);
          coords.setY(i + 1, level - 0.48);
        }
        coords.needsUpdate = true;
        rain?.position.copy(cam.position);
      }
      renderer.render(scene, cam);
      frame = requestAnimationFrame(draw);
    }
    draw(start);
    return () => {
      alive = false;
      scene.environment?.dispose();
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      renderer.dispose();
      renderer.domElement.remove();
      const resources = new Set<{ dispose(): void }>();
      scene.traverse((node) => {
        if (
          node instanceof T.DirectionalLight ||
          node instanceof T.InstancedMesh
        )
          resources.add(node);
        if (node instanceof T.Mesh || node instanceof T.LineSegments) {
          resources.add(node.geometry);
          for (const mat of [node.material].flat()) {
            resources.add(mat);
            if (mat.map) resources.add(mat.map);
          }
        }
      });
      resources.forEach((item) => item.dispose());
    };
  }, [night, type, geo, layout, wet, fog]);
  return (
    <div className="ride">
      {geo ? (
        <Suspense
          fallback={<div className="glass notice">Loading geographic map…</div>}
        >
          <GeoRide
            layout={layout}
            train={train}
            live={live}
            stations={stations}
          />
        </Suspense>
      ) : (
        <div ref={div} className="scene" />
      )}
      <div className="glass ridebar">
        <div>
          <small>
            {geo
              ? "INDIA TIME"
              : speed == null
                ? "MODEL PREVIEW"
                : "REPORTED SPEED"}{" "}
            · <time>{replayClock(time)} IST</time>
          </small>
          <h3>
            {model ? "Model gallery" : train.n + " · " + train.type}
            {!geo && speed != null && " · " + Math.round(speed) + " km/h"}
          </h3>
          {raw?.length ? (
            <div className="consistPicker">
              <span>{countText(layout)}</span>
              <select
                aria-label="Inspect coach"
                value={selected}
                onChange={(e) => {
                  choose(+e.target.value);
                  set(angle === 10 ? 10 : 2);
                }}
              >
                {layout.map((v, i) => (
                  <option key={i} value={i}>
                    {i + 1}. {v.code} · {v.label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="missingFormation">
              Formation unavailable
              {!geo && (
                <select
                  aria-label="Model preview"
                  value={sample}
                  onChange={(e) => {
                    preview(e.target.value);
                    set(10);
                  }}
                >
                  <option value="">
                    Preview ·{" "}
                    {train.type === "Vande Bharat" ? "Vande Bharat" : "WAP-7"}
                  </option>
                  {Object.entries({
                    LOCO: "WAP-7",
                    VB: "Vande Bharat",
                    "1A": "First AC",
                    "2A": "AC 2 Tier",
                    "3A": "AC 3 Tier",
                    SL: "Sleeper",
                    CC: "Chair Car",
                    EC: "Executive Chair",
                    EOG: "Generator",
                  })
                    .filter(
                      ([key]) =>
                        key !== (train.type === "Vande Bharat" ? "VB" : "LOCO"),
                    )
                    .map(([key, label]) => (
                      <option key={key} value={key}>
                        Preview · {label}
                      </option>
                    ))}
                </select>
              )}
            </div>
          )}
        </div>
        <div className="atmos">
          <button
            disabled={!speed && !sound.on}
            title="Wheel sounds require a reported speed"
            aria-pressed={sound.on}
            onClick={sound.toggle}
          >
            {sound.on ? "Mute" : "Sound"}
          </button>
          <button
            disabled={!live.active && !weather.enabled}
            title="Weather near the reported train location requires a position"
            aria-pressed={weather.enabled}
            onClick={() => weather.toggle(!weather.enabled)}
          >
            {weather.enabled
              ? weather.report?.temp != null
                ? weather.report.temp + " °C"
                : weather.report
                  ? "Unavailable"
                  : live.active
                    ? "…"
                    : "No fix"
              : "Weather"}
          </button>
          {weather.enabled && (
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
              Open-Meteo
            </a>
          )}
        </div>
        <button onClick={exit} aria-label="Exit ride">
          <X />
        </button>
      </div>
      {failed ? (
        <div className="glass notice">
          WebGL unavailable. Use the 2D map on this device.
        </div>
      ) : (
        <div className="glass cameras">
          <Camera />
          {angles.map((a, i) => (
            <button
              key={a}
              className={angle === i ? "on" : ""}
              onClick={() => set(i)}
            >
              {a}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
