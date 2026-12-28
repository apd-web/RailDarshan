import { consist, countText } from "./formation";
import { useMemo, lazy, Suspense, useEffect, useRef, useState } from "react";
import * as T from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { X, Camera } from "lucide-react";
import { rollingStock } from "./rollingStock";
import { landscape, curve, heading } from "./landscape";
import { replayClock, type Train, type Network } from "./engine";
import type { useTracking } from "./live";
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
  const layout = useMemo(() => consist(raw), [layoutKey]);
  const [focus, choose] = useState(0);
  const selected = layout[focus] ? focus : 0;
  const speed = raw?.length ? live.value?.speedKmh : undefined;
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
    // Exclude foreground obstacles from inspection without clipping the ground.
    const cut = new T.Plane(new T.Vector3(0, 1, 0), 10000);
    renderer.localClippingEnabled = true;
    scene.traverse((obj) => {
      if (obj instanceof T.InstancedMesh) obj.material.clippingPlanes = [cut];
    });
    const coaches = rollingStock(train.type, night, layout);
    scene.add(...coaches);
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
        (mode === 2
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
        cam.position.copy(local(0.68, 3.17, -9.92));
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
      } else if (mode === 7) {
        cam.position.set(curve(s - 22) + 1.9, 2.85, 22);
        cam.lookAt(curve(s) + 8, 2, 0);
      }
      updateWorld(((origin % 960) + 960) % 960, cam.position);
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
        if (node instanceof T.Mesh) {
          resources.add(node.geometry);
          resources.add(node.material);
          if (node.material.map) resources.add(node.material.map);
        }
      });
      resources.forEach((item) => item.dispose());
    };
  }, [night, train, geo, layout]);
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
            {train.n} · {train.type}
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
                  set(2);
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
              Formation unavailable · locomotive preview
            </div>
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
