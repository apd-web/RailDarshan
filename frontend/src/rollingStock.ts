import { glazing } from "./glazing";
import { drivingCab } from "./trainset";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { shell, rakeCab } from "./carbody";
import type { Car } from "./formation";
import type { Category } from "./engine";

// Build each vehicle once, then share the merged body geometry across the rake.
export function rollingStock(type: Category, night: boolean, layout: Car[]) {
  const paint = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.53,
    metalness: 0.12,
  });
  const metal = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.31,
    metalness: 0.68,
  });
  const glass = new T.MeshStandardMaterial({
    color: 0x102533,
    roughness: 0.09,
    metalness: 0.68,
    emissive: 0x03090e,
  });
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
    vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float horizon=smoothstep(-.09,.38,reflected.y);
    outgoingLight+=vec3(.07,.105,.135)*horizon*${night ? "0.1" : "1.0"};
    #include <opaque_fragment>`,
    );
  };
  paint.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 localPoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocalPoint=position;",
      );
    shader.fragmentShader =
      "varying vec3 localPoint;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
    #include <color_fragment>
    float grime=fract(sin(dot(floor(localPoint.xz*42.),vec2(56.7,32.3)))*42652.23);
    float runoff = fract(sin(floor(localPoint.z*92.)*2.77)*43080.7);
    float fine=fract(sin(dot(floor(localPoint.xy*135.)+floor(localPoint.zy*66.),vec2(14.53,54.471)))*22343.2);
    float edge=exp(-abs(localPoint.y-1.42)*9.)+exp(-abs(localPoint.y-3.75)*14.);
    float patina=(.035+edge*.24)*(.25+fine*.75);
    diffuseColor.rgb*=1.-patina;
    float dust=(1.-smoothstep(1.,2.4,localPoint.y))*(.19+.14*grime);
    float stain=exp(-abs(localPoint.y-3.4)*3.)*runoff*.16;
    diffuseColor.rgb*=.97+grime*.03-dust-stain;

    float wash=exp(-abs(localPoint.y-1.31)*2.5)*(.46+.33*runoff);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.092,.059,.034),.28*wash);
    diffuseColor.rgb+=vec3(.056,.029,.013)*dust;
  `,
      );
  };
  const lit = new T.MeshBasicMaterial({ color: 0xffedbd });
  const steel = "#45484a",
    rubber = "#1b2229",
    silver = "#b1b4b7",
    ivory = "#f6f2df";
  const livery = {
    "Vande Bharat": "#e7eef6",
    DEMU: "#22609a",
    MEMU: "#22609a",
    Suburban: "#22609a",
    Passenger: "#22609a",
    "Garib Rath": "#22609a",
    "Sampark Kranti": "#22609a",
    Heritage: "#22609a",
    Special: "#22609a",
    Parcel: "#22609a",
    Freight: "#22609a",
    Tejas: "#22609a",
    "Amrit Bharat": "#22609a",
    Rajdhani: "#bc2829",
    Express: "#21558b",
    Superfast: "#ac2523",
    Duronto: "#148971",
    Shatabdi: "#197bb0",
  }[type];
  function build(vehicle: Car) {
    const { engine: loco, kind, label } = vehicle;
    const barred = ["SL", "GEN", "2S", "SLR", "SLRD"].includes(kind);
    const service = ["VP", "SLR", "SLRD", "EOG", "PC"].includes(kind);
    const seated = ["CC", "EC", "2S", "EV"].includes(kind);
    const car = new T.Group();
    const panes =
      !loco && !service ? glazing(kind, night, seated, barred) : undefined;
    const batches = new Map<T.Material, T.BufferGeometry[]>();
    function part(
      geometry: T.BufferGeometry,
      color: string,
      x: number,
      y: number,
      z: number,
      mat: T.Material = paint,
    ) {
      const g = geometry.index ? geometry.toNonIndexed() : geometry;
      g.translate(x, y, z);
      const rgb = new T.Color(color),
        a = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < a.length; i += 3) rgb.toArray(a, i);
      g.setAttribute("color", new T.BufferAttribute(a, 3));
      if (!batches.has(mat)) batches.set(mat, []);
      batches.get(mat)!.push(g);
    }
    function box(
      c: string,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      r = 0,
      m: T.Material = paint,
    ) {
      part(
        r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
        c,
        x,
        y,
        z,
        m,
      );
    }
    function rod(c: string, a: T.Vector3Tuple, b: T.Vector3Tuple, r = 0.025) {
      const p = new T.Vector3(...a),
        v = new T.Vector3(...b).sub(p);
      const g = new T.CylinderGeometry(r, r, v.length(), r > 0.09 ? 32 : 10);
      g.applyQuaternion(
        new T.Quaternion().setFromUnitVectors(
          new T.Vector3(0, 1, 0),
          v.clone().normalize(),
        ),
      );
      part(g, c, ...p.addScaledVector(v, 0.5).toArray());
    }
    function pipe(
      c: string,
      points: T.Vector3Tuple[],
      r: number,
      mat: T.Material = paint,
      steps = 16,
    ) {
      const path = new T.CatmullRomCurve3(
        points.map((p) => new T.Vector3(...p)),
      );
      part(new T.TubeGeometry(path, steps, r, 7, false), c, 0, 0, 0, mat);
    }
    function lettering(
      text: string,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      rotation: number,
      ink = "#23282c",
    ) {
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 128;
      const ctx = canvas.getContext("2d")!;
      ctx.font = "900 110px Arial";
      ctx.textAlign = "center";
      ctx.fillStyle = ink;
      ctx.fillText(text, 512, 104, 1000);
      const map = new T.CanvasTexture(canvas);
      map.anisotropy = 8;
      map.colorSpace = T.SRGBColorSpace;
      const decal = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshStandardMaterial({
          map,
          transparent: true,
          depthWrite: false,
          roughness: 0.68,
        }),
      );
      decal.rotation.y = rotation;
      decal.position.set(x, y, z);
      car.add(decal);
    }
    const half = loco ? 9.6 : 11.45;
    box(rubber, 0, 1.19, 0, 3.02, 0.36, half * 2);
    // Transformer, battery enclosures, air reservoirs and underfloor conduits.
    for (const e of [-1, 1]) {
      rod("#393632", [e * 0.88, 0.73, -2.45], [e * 0.88, 0.73, 2.45], 0.31);
      for (const z of [-2.18, -0.96, 0.96, 2.18])
        rod("#69615a", [e * 0.88, 0.73, z], [e * 0.88, 0.73, z + 0.08], 0.328);
      for (const z of [-2.65, -0.85, 0.85, 2.65]) {
        box("#393d3d", e * 1.08, 0.897, z, 0.54, 0.52, 1.63, 0.04);
        box("#57554f", e * 1.36, 0.897, z, 0.031, 0.457, 1.55);
        for (let k = -4; k <= 4; k++)
          box("#232522", e * 1.38, 0.9, z + 0.095 * k, 0.019, 0.305, 0.039);
        for (const off of [-0.68, 0.68])
          box("#aaaa99", e * 1.385, 0.897, z + off, 0.016, 0.117, 0.032);
      }
      for (let j = 0; j < 3; j++)
        rod(
          j === 0 ? "#754b2d" : "#3e3933",
          [1.438 * e, 1.075 + j * 0.061, -5],
          [1.438 * e, 1.075 + j * 0.061, 5],
          0.021,
        );
    }
    box("#353333", 0, 0.71, 0, 1.27, 0.71, 6.65, 0.08);
    batches.get(paint)!.push(shell(half, loco, loco ? ivory : livery));
    function lens(x: number, y: number, end: number, r: number, on: boolean) {
      const side = Math.sign(end);
      for (const [radius, dist, c, m] of [
        [r * 1.24, 0.08, rubber, paint],
        [r * 1.1, 0.106, silver, paint],
        [r, 0.117, on ? "#fff4ba" : "#9a281a", on ? lit : paint],
      ] as const) {
        part(
          new T.CylinderGeometry(radius, radius, 0.038, 28).rotateX(
            Math.PI / 2,
          ),
          c,
          x,
          y,
          end + side * dist,
          m,
        );
      }
    }
    for (const side of [-1, 1]) {
      for (const z of [-5.8, -3.3, -1.25, 1.25, 3.3, 5.8]) {
        box("#77746d", side * 1.592, 1.73, z, 0.008, 0.64, 0.013);
        for (const h of [1.5, 1.94])
          rod(
            steel,
            [side * 1.592, h, z + 0.04],
            [side * 1.608, h, z + 0.04],
            0.016,
          );
      }
      box("#565450", side * 1.59, 1.383, 0, 0.045, 0.057, half * 2 - 0.34);
      for (const h of [3.74, 3.8])
        box(
          "#817f79",
          side * (loco ? 1.575 : 1.52),
          h,
          0,
          0.032,
          0.026,
          half * 2 - 0.39,
        );
      if (!loco)
        for (let i = 0; i < 9; i++)
          box(
            silver,
            side * (0.22 + i * 0.13),
            4.21 - i * i * 0.004,
            0,
            0.033,
            0.034,
            11.25,
          );
    }
    for (const sign of [-1, 1]) {
      const x = sign * 1.6;
      if (!loco) box("#9c9e99", 0, 0.94, sign * (half + 0.23), 0.45, 0.3, 0.75);
      if (!loco) box(rubber, 0, 1.68, sign * (half + 0.1), 1.16, 1.38, 0.24);
      // Bogie frames, suspension, hubs and axle boxes.
      for (const side of [-1, 1]) {
        const z = side * (half - 3.15);
        box("#34363a", sign * 1.14, 0.71, z, 0.25, 0.32, 4.22, 0.07);
        for (const dz of loco ? [-1.73, 0, 1.73] : [-1.28, 1.28]) {
          const axle = z + dz;
          rod(
            rubber,
            [sign * 0.75, 0.67, axle],
            [sign * 1.07, 0.67, axle],
            0.475,
          );
          rod(
            "#55575a",
            [sign * 1.07, 0.67, axle],
            [sign * 1.11, 0.67, axle],
            0.34,
          );
          box(steel, sign * 1.29, 0.67, axle, 0.22, 0.31, 0.36, 0.045);
          // Machined axle covers, flange bolts and actual helical coil springs.
          rod(
            "#514d47",
            [sign * 1.365, 0.67, axle],
            [sign * 1.44, 0.67, axle],
            0.162,
          );
          for (let i = 0; i < 6; i++) {
            const y = 0.67 + 0.113 * Math.sin((i * Math.PI) / 3),
              z = axle + 0.113 * Math.cos((i * Math.PI) / 3);
            rod("#b1a592", [sign * 1.44, y, z], [sign * 1.467, y, z], 0.02);
          }
          for (const offset of [-0.34, 0.34]) {
            const pts: T.Vector3Tuple[] = Array.from({ length: 46 }, (_, i) => [
              sign * (1.303 + 0.093 * Math.cos(i * 0.7)),
              0.74 + i * 0.0082,
              axle + offset + 0.093 * Math.sin(i * 0.7),
            ]);
            pipe("#8e8373", pts, 0.022, metal, 40);
            rod(
              "#27292b",
              [sign * 1.3, 0.72, axle + offset],
              [sign * 1.3, 1.11, axle + offset],
              0.048,
            );
          }
          rod(
            "#7b6c57",
            [sign * 1.41, 0.69, axle + 0.23],
            [sign * 1.41, 1.14, axle + 0.49],
            0.046,
          );
          rod(
            "#373330",
            [sign * 1.41, 0.86, axle + 0.33],
            [sign * 1.41, 1.14, axle + 0.49],
            0.072,
          );
        }
        const door = side * (half - (loco ? 2.35 : 1.22));
        // Recessed latch plate, external hinges, threshold and reflector tape.
        for (const y of [1.78, 2.45, 3.37]) {
          box(
            "#464d51",
            sign * 1.653,
            y,
            door + 0.415,
            0.043,
            0.13,
            0.068,
            0.01,
            metal,
          );
          rod(
            silver,
            [sign * 1.68, y - 0.063, door + 0.415],
            [sign * 1.68, y + 0.063, door + 0.415],
            0.019,
          );
        }
        box(
          "#41484a",
          sign * 1.648,
          2.34,
          door - 0.215,
          0.037,
          0.235,
          0.105,
          0.01,
        );
        rod(
          silver,
          [sign * 1.681, 2.38, door - 0.25],
          [sign * 1.681, 2.38, door - 0.056],
          0.021,
        );
        box("#e6b144", sign * 1.641, 1.468, door, 0.034, 0.036, 0.87);
        if (!loco) {
          box("#3c4546", sign * 1.6, 3.715, door, 0.054, 0.097, 0.312, 0.015);
          box(
            "#fff1cb",
            sign * 1.635,
            3.716,
            door,
            0.02,
            0.051,
            0.26,
            0,
            night ? lit : metal,
          );
        }
        box(rubber, x, 2.52, door, 0.03, 2.18, 0.9);
        box(loco ? ivory : "#b8c1c6", x * 1.014, 2.53, door, 0.035, 2.11, 0.84);
        if (loco) box("#c63c18", x * 1.026, 2.21, door, 0.009, 0.32, 0.837);
        for (const edge of [-0.43, 0.43])
          rod(
            "#36332e",
            [sign * 1.64, 1.49, door + edge],
            [sign * 1.64, 3.55, door + edge],
            0.011,
          );
        box(rubber, x * 1.03, 3.04, door, 0.025, 0.81, 0.51, 0.012);
        box("#fff", x * 1.04, 3.04, door, 0.025, 0.69, 0.4, 0, glass);
        rod(
          silver,
          [x * 1.05, 1.62, door - 0.38],
          [x * 1.05, 2.68, door - 0.38],
        );
        for (const d of [-0.39, 0.39]) {
          rod(
            steel,
            [sign * 1.52, 0.48, door + d],
            [sign * 1.52, 1.47, door + d],
            0.029,
          );
          pipe(
            silver,
            [
              [sign * 1.61, 1.45, door + d],
              [sign * 1.7, 1.55, door + d],
              [sign * 1.7, 2.6, door + d],
              [sign * 1.615, 2.69, door + d],
            ],
            0.019,
            metal,
          );
        }
        box(
          "#6f7271",
          sign * 1.65,
          2.32,
          door + 0.19,
          0.046,
          0.042,
          0.21,
          0.018,
        );
        for (let j = 0; j < 3; j++) {
          const h = 0.55 + j * 0.29;
          box(steel, sign * 1.52, h, door, 0.265, 0.046, 0.76);
          for (let k = -5; k <= 5; k++)
            box(
              "#a99e88",
              sign * 1.52,
              h + 0.024,
              door + k * 0.065,
              0.26,
              0.011,
              0.014,
            );
        }
      }
      if (!loco) {
        if (type === "Vande Bharat") {
          box("#174c96", sign * 1.594, 2.84, 0, 0.024, 1.35, 19.36);
          box("#174c96", sign * 1.594, 1.61, 0, 0.024, 0.34, 22.42);
        }
        box(rubber, 0, 2.55, sign * (half + 0.14), 1.65, 2.64, 0.37, 0.08);
        if (!barred && !service)
          box("#747b80", 0, 4.22, sign * 7.6, 1.95, 0.34, 3.4, 0.12);
        for (let i = 0; i < 7; i++)
          box(
            "#242626",
            0,
            2.58,
            sign * (half - 0.04 + i * 0.059),
            1.81,
            2.61,
            0.035,
          );
        for (const end of [-1, 1]) {
          box("#d6b360", x * 1.008, 2.37, end * 9.69, 0.02, 0.26, 0.33);
          for (let k = 0; k < 3; k++)
            box(
              "#383833",
              x * 1.014,
              2.31 + k * 0.055,
              end * 9.69,
              0.013,
              0.024,
              0.24,
            );
        }
        lettering(
          label.toUpperCase(),
          x * 1.008,
          3.485,
          0,
          Math.min(4.6, label.length * 0.2),
          0.17,
          (sign * Math.PI) / 2,
          type === "Vande Bharat" ? "#164185" : "#fff1cc",
        );
        if (service) {
          // Equipment bays, slatted cargo shutters and pantry vents.
          for (const end of [-1, 1]) {
            const z = end * 5.8;
            if (kind === "PC" || kind === "EOG") {
              box(steel, x, 2.8, z, 0.071, 1.18, 5.35);
              for (let j = 0; j < 11; j++)
                box("#818487", x * 1.03, 2.29 + j * 0.102, z, 0.06, 0.05, 5.25);
            } else {
              box(steel, x, 2.48, z, 0.065, 2.11, 3.7);
              for (let j = 0; j < 17; j++)
                box("#abadae", x * 1.03, 1.51 + j * 0.12, z, 0.04, 0.108, 3.56);
              box(rubber, x * 1.046, 1.58, z, 0.04, 0.065, 0.96);
            }
          }
        }
        const windows = service
          ? kind === "VP"
            ? 0
            : 3
          : ({
              "1A": 8,
              "2A": 10,
              "3A": 12,
              "3E": 13,
              SL: 13,
              CC: 15,
              EC: 12,
              "2S": 16,
              GEN: 15,
            }[kind] ?? 11);
        const pitch = service ? 1.5 : 18.86 / windows;
        const width = pitch * (seated ? 0.91 : 0.8),
          height = seated ? 1.03 : 0.89;
        for (let j = 0; j < windows; j++) {
          const z = (j - (windows - 1) / 2) * pitch;
          box(rubber, x, 2.84, z, 0.105, height + 0.105, width + 0.065, 0.045);
          box(
            "#fff",
            x * 1.032,
            2.84,
            z,
            0.03,
            height,
            width,
            0.015,
            night && j % 3 !== 0 && kind !== "EOG" ? lit : glass,
          );
          if (panes) {
            const pane = new T.PlaneGeometry(width - 0.025, height - 0.025);
            const uv = pane.attributes.uv;
            for (let i = 0; i < uv.count; i++)
              uv.setX(
                i,
                (((j + (sign > 0 ? 2 : 0)) % 8) + 0.01 + uv.getX(i) * 0.98) / 8,
              );
            pane.rotateY((sign * Math.PI) / 2);
            part(pane, "#ffffff", sign * 1.67, 2.84, z, panes);
            box(
              "#b9b9b3",
              sign * 1.662,
              2.84 - height * 0.5 - 0.042,
              z,
              0.028,
              0.026,
              width + 0.05,
            );
            if (j === Math.floor(windows / 2)) {
              box("#b5382b", sign * 1.619, 2.154, z, 0.035, 0.119, 0.76);
              lettering(
                "EMERGENCY",
                sign * 1.646,
                2.154,
                z,
                0.7,
                0.091,
                (sign * Math.PI) / 2,
                "#fff5dd",
              );
            }
          }
          if (barred) {
            for (let k = -2; k <= 2; k++)
              rod(
                silver,
                [sign * 1.675, 2.84 + k * 0.15, z - width / 2],
                [sign * 1.675, 2.84 + k * 0.15, z + width / 2],
                0.018,
              );
            box(steel, sign * 1.68, 2.84, z, 0.027, height, 0.045);
          } else if (seated) {
            box("#6a7f8a", sign * 1.675, 2.84, z, 0.03, height, 0.034);
          } else {
            box("#8499a0", x * 1.044, 3.19, z, 0.02, 0.046, width);
          }
        }
        if (barred)
          for (let i = -4; i <= 4; i++)
            box(
              "#88898c",
              sign * 0.49,
              4.235,
              i * 2.16,
              0.37,
              0.105,
              0.45,
              0.04,
            );
        continue;
      }
      for (let j = -2; j <= 2; j++) {
        box("#64635f", x, 3.52, j * 2.1, 0.04, 0.43, 1.92);
        for (let k = 0; k < 6; k++)
          box(
            "#34373b",
            x * 1.02,
            3.36 + k * 0.062,
            j * 2.1,
            0.025,
            0.026,
            1.84,
          );
      }
      lettering(
        "INDIAN RAILWAYS",
        x * 1.01,
        2.88,
        0,
        7.6,
        0.61,
        (sign * Math.PI) / 2,
      );
      lettering("WAP–7", x * 1.01, 1.8, 0, 1.42, 0.32, (sign * Math.PI) / 2);
      for (const end of [-1, 1]) {
        box(rubber, x, 3.09, end * 8.53, 0.06, 0.95, 1.17);
        box("#fff", x * 1.023, 3.09, end * 8.53, 0.03, 0.81, 1.03, 0, glass);
      }
      // High-voltage warnings, vent surrounds, equipment doors and sill fasteners.
      for (const end of [-1, 1]) {
        const z = end * 5.83;
        box("#e1ad37", sign * 1.599, 3.02, z, 0.018, 0.37, 0.29);
        lettering(
          "⚡",
          sign * 1.617,
          3.02,
          z,
          0.25,
          0.31,
          (sign * Math.PI) / 2,
        );
        for (const k of [-1, 1]) {
          box("#7a7872", sign * 1.599, 2.874, z + k * 0.48, 0.016, 0.85, 0.016);
          box("#615d52", sign * 1.62, 2.63, z + k * 0.48, 0.045, 0.12, 0.06);
        }
        for (let i = 0; i < 6; i++) {
          const dz = end * (0.62 + i * 1.043);
          box("#625e55", sign * 1.596, 1.506, dz, 0.024, 0.018, 0.94);
          for (const sx of [-0.39, 0.39])
            rod(
              silver,
              [sign * 1.604, 1.54, dz + sx],
              [sign * 1.626, 1.54, dz + sx],
              0.018,
            );
        }
      }
      for (let j = -2; j <= 2; j++) {
        for (const y of [3.292, 3.755])
          box("#959187", sign * 1.63, y, j * 2.1, 0.039, 0.035, 1.98);
        for (const dz of [-0.968, 0.968])
          box("#706e66", sign * 1.63, 3.52, j * 2.1 + dz, 0.037, 0.465, 0.034);
      }
      const face = sign * half;
      for (const side of [-1, 1]) {
        const z = face + sign * 0.035;
        for (const y of [1.516, 2.017])
          box("#86847e", side * 0.637, y, z, 0.611, 0.015, 0.013);
        for (const q of [0.332, 0.943]) {
          box("#878681", side * q, 1.767, z, 0.015, 0.51, 0.015);
          for (const y of [1.54, 1.99])
            rod(
              "#564f47",
              [side * q, y, z],
              [side * q, y, z + sign * 0.025],
              0.016,
            );
        }
        box(
          "#686764",
          side * 0.63,
          1.916,
          z + sign * 0.019,
          0.175,
          0.032,
          0.027,
        );
        box("#ce9822", side * 1.194, 1.592, z, 0.35, 0.07, 0.032);
        for (let j = 0; j < 4; j++)
          box(
            "#302d28",
            side * (1.07 + 0.083 * j),
            1.592,
            z + sign * 0.024,
            0.028,
            0.073,
            0.016,
          );
        for (let j = 0; j < 11; j++) {
          const bx = 0.94 + 0.192 * Math.cos((j * Math.PI * 2) / 11),
            by = 1.18 + 0.192 * Math.sin((j * Math.PI * 2) / 11);
          rod(
            "#8a8277",
            [side * bx, by, face + sign * 0.517],
            [side * bx, by, face + sign * 0.533],
            0.013,
          );
        }
      }

      box("#4b4644", 0, 1.17, face, 3.14, 0.48, 0.22);
      // Drawgear with a knuckle, keeper and twin looped air lines.
      box("#4d4135", 0, 1.04, face + sign * 0.22, 0.45, 0.33, 0.44, 0.065);
      for (const h of [0.917, 1.16])
        box("#604f41", -0.04, h, face + sign * 0.45, 0.48, 0.114, 0.39, 0.04);
      part(
        new T.CylinderGeometry(0.117, 0.117, 0.42, 24),
        "#3d352b",
        0.105,
        1.053,
        face + sign * 0.55,
        metal,
      );
      box(
        "#392e22",
        -0.145,
        1.02,
        face + sign * 0.655,
        0.16,
        0.28,
        0.17,
        0.065,
      );
      for (const side of [-1, 1]) {
        const f = (offset: number) => face + sign * offset;
        pipe(
          "#16181b",
          [
            [side * 0.41, 1.27, f(0.14)],
            [side * 0.39, 1.12, f(0.4)],
            [side * 0.49, 0.71, f(0.5)],
            [side * 0.7, 0.54, f(0.38)],
            [side * 0.72, 0.8, f(0.22)],
          ],
          0.043,
        );
        pipe(
          "#37332d",
          [
            [side * 0.52, 1.3, f(0.12)],
            [side * 0.54, 1.09, f(0.36)],
            [side * 0.64, 0.83, f(0.41)],
            [side * 0.81, 0.73, f(0.27)],
          ],
          0.025,
        );
        for (const h of [1.24, 1.31])
          box(
            side === 1 ? "#d09c3e" : "#b03820",
            side * 0.41,
            h,
            f(0.19),
            0.138,
            0.066,
            0.147,
            0.015,
          );
        rod(
          "#b7b39a",
          [side * 0.41, 1.31, f(0.2)],
          [side * 0.58, 1.39, f(0.2)],
          0.021,
        );
        rod(
          "#514842",
          [side * 0.71, 0.72, f(0.22)],
          [side * 0.71, 0.86, f(0.22)],
          0.064,
        );
        for (let n = 0; n < 4; n++)
          box(
            silver,
            side * (0.61 + n * 0.23),
            1.33,
            face + sign * 0.122,
            0.044,
            0.044,
            0.028,
          );
      }
      for (const h of [0.35, 0.59, 0.87])
        box("#323332", 0, h, face, 2.75, 0.074, 0.14);
      for (const side of [-1, 1])
        rod(
          "#474440",
          [side * 0.09, 0.85, face + sign * 0.09],
          [side * 1.33, 0.36, face + sign * 0.09],
          0.04,
        );
      for (const [idx, c] of ["#e88632", "#eae9dd", "#188245"].entries())
        box(c, 0, 2.324 - idx * 0.104, face + sign * 0.015, 0.56, 0.104, 0.022);
      part(
        new T.TorusGeometry(0.044, 0.0033, 5, 36),
        "#253187",
        0,
        2.22,
        face + sign * 0.035,
      );
      for (let i = 0; i < 24; i++) {
        const angle = (i * Math.PI) / 12;
        rod(
          "#253187",
          [0, 2.22, face + sign * 0.035],
          [
            0.043 * Math.sin(angle),
            2.22 + 0.043 * Math.cos(angle),
            face + sign * 0.035,
          ],
          0.00145,
        );
      }

      for (let k = -7; k <= 7; k++)
        box("#53575a", k * 0.17, 0.62, face + sign * 0.12, 0.06, 0.54, 0.1);
      for (const side of [-1, 1]) {
        const a = side * 0.73;
        box(rubber, a, 3.09, face, 1.32, 1.08, 0.18, 0.08);
        box("#fff", a, 3.09, face + sign * 0.09, 1.21, 0.94, 0.04, 0, glass);
        for (let k = -4; k <= 4; k++)
          box(
            "#798184",
            a + 0.13 * k,
            3.09,
            face + sign * 0.145,
            0.016,
            0.94,
            0.02,
          );
        for (let j = -3; j <= 3; j++)
          rod(
            "#535456",
            [a - 0.603, 3.09 + j * 0.131, face + sign * 0.155],
            [a + 0.603, 3.09 + j * 0.131, face + sign * 0.155],
            0.009,
          );
        for (const y of [2.614, 3.562])
          box("#3a3937", a, y, face + sign * 0.15, 1.29, 0.032, 0.041);
        box(steel, a, 3.65, face, 1.39, 0.055, 0.46);
        for (const y of [2.68, 3.47])
          for (const d of [-0.6, 0.6])
            rod(
              "#aaa596",
              [a + d, y, face + sign * 0.11],
              [a + d, y, face + sign * 0.17],
              0.023,
            );
        box(
          "#383631",
          a - 0.33,
          2.595,
          face + sign * 0.183,
          0.155,
          0.075,
          0.09,
          0.02,
        );
        rod(
          rubber,
          [a - 0.42, 2.62, face + sign * 0.2],
          [a + 0.27, 3.23, face + sign * 0.2],
        );
        rod(
          steel,
          [side * 0.94, 1.18, face],
          [side * 0.94, 1.18, face + sign * 0.4],
          0.16,
        );
        rod(
          rubber,
          [side * 0.94, 1.18, face + sign * 0.39],
          [side * 0.94, 1.18, face + sign * 0.51],
          0.26,
        );
        for (let i = 0; i < 5; i++)
          rod(
            "#534f47",
            [side * 0.94, 1.18, face + sign * (0.17 + 0.04 * i)],
            [side * 0.94, 1.18, face + sign * (0.185 + 0.04 * i)],
            0.18,
          );
        part(
          new T.CylinderGeometry(0.206, 0.206, 0.011, 36).rotateX(Math.PI / 2),
          "#514b44",
          side * 0.94,
          1.18,
          face + sign * 0.515,
          metal,
        );
        box(steel, side * 1.195, 1.84, face, 0.45, 0.29, 0.13, 0.052);
        for (const d of [-0.097, 0.097])
          lens(side * 1.195 + d, 1.84, face, 0.072, d > 0);
        rod(
          silver,
          [side * 1.48, 1.55, face + sign * 0.04],
          [side * 1.48, 2.42, face + sign * 0.04],
          0.019,
        );
        rod(
          silver,
          [side * 0.16, 2.49, face + sign * 0.08],
          [side * 1.39, 2.49, face + sign * 0.08],
          0.02,
        );
        for (const x of [0.16, 1.36])
          rod(
            silver,
            [side * x, 2.49, face],
            [side * x, 2.49, face + sign * 0.1],
            0.021,
          );
        const sx = side * 1.6;
        rod(
          "#303238",
          [sx, 3.45, sign * 8.94],
          [sx * 1.18, 3.41, sign * 8.94],
          0.026,
        );
        box("#2c3032", sx * 1.18, 3.24, sign * 8.94, 0.19, 0.36, 0.083, 0.04);
        for (const x of [0.35, 0.7, 1.05])
          rod(
            "#373531",
            [x * side, 1.39, face],
            [x * side, 1.39, face + sign * 0.052],
            0.031,
          );
      }
      box(rubber, 0, 3.865, face, 0.68, 0.33, 0.17, 0.079);
      for (const x of [-0.15, 0.15]) lens(x, 3.865, face, 0.112, true);
      for (const side of [-1, 1]) {
        const bell = new T.CylinderGeometry(
          0.087,
          0.039,
          0.33,
          20,
          1,
          true,
        ).rotateX((side * Math.PI) / 2);
        part(bell, "#333333", side * 0.35, 4.31, sign * 7.8);
        box(steel, side * 0.35, 4.2, sign * 7.8, 0.075, 0.17, 0.08);
      }
      lettering(
        "WAP–7",
        0,
        1.82,
        face + sign * 0.09,
        1.04,
        0.23,
        sign < 0 ? Math.PI : 0,
      );
      for (const x of [-0.6, 0.6]) {
        for (let i = 0; i < 4; i++)
          box("#804831", x, 4.23 + i * 0.06, sign * 6, 0.17, 0.05, 0.17);
        rod(
          steel,
          [x, 4.43, sign * 6],
          [x, sign < 0 ? 4.51 : 5.06, sign * 4.67],
          0.054,
        );
        rod(
          steel,
          [x, sign < 0 ? 4.51 : 5.06, sign * 4.67],
          [x, sign < 0 ? 4.65 : 5.93, sign * 6.1],
          0.04,
        );
      }
      box(rubber, 0, sign < 0 ? 4.67 : 5.95, sign * 6.1, 2.15, 0.055, 0.27);
    }
    if (loco) {
      for (const side of [-1, 1]) {
        for (const z of [3.68, 4.38, 7.24]) {
          for (let j = 0; j < 6; j++)
            part(
              new T.CylinderGeometry(0.114, 0.077, 0.053, 16),
              "#7f4830",
              0.79 * side,
              4.26 + j * 0.064,
              z * side,
            );
        }
        pipe(
          "#936245",
          [
            [0.79 * side, 4.59, 7.24 * side],
            [0.79 * side, 4.63, 4.38 * side],
            [0.79 * side, 4.69, 3.68 * side],
            [0.97 * side, 4.54, 2.81 * side],
          ],
          0.019,
          metal,
        );
      }
      // Ribbed porcelain insulators and copper bus connection to the pantograph.
      for (const end of [-1, 1]) {
        for (const side of [-1, 1]) {
          for (const z of [5.22, 6.77]) {
            rod(
              "#533528",
              [side * 0.805, 4.12, end * z],
              [side * 0.805, 4.49, end * z],
              0.055,
            );
            for (let j = 0; j < 6; j++)
              rod(
                "#985c39",
                [side * 0.805, 4.17 + 0.053 * j, end * z],
                [side * 0.805, 4.194 + 0.053 * j, end * z],
                0.105,
              );
          }
          rod(
            "#ae7957",
            [side * 0.805, 4.49, end * 5.22],
            [side * 0.805, 4.49, end * 6.77],
            0.023,
          );
        }
      }
      box(steel, 0, 4.24, 0, 2.32, 0.28, 6.9, 0.09);
      for (let j = -15; j <= 15; j++)
        box("#787d81", 0, 4.4, j * 0.2, 2, 0.044, 0.08);
    }
    for (const [material, parts] of batches) {
      const geometry = mergeGeometries(parts);
      if (loco) rakeCab(geometry);
      const mesh = new T.Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      car.add(mesh);
    }
    // Contact shadow keeps the undercarriage grounded beyond the sun shadow frustum.
    const shadow = new T.Mesh(
      new T.PlaneGeometry(3.9, half * 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader:
          "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec2 v;void main(){vec2 d=abs(v-.5);gl_FragColor=vec4(.02,.016,.012,.49*(1.-smoothstep(.29,.5,d.x))*(1.-smoothstep(.46,.5,d.y)));}",
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.244;
    car.add(shadow);
    return car;
  }
  // Share heavy geometry between vehicles of the same class, keeping each ID plate unique.
  const prototypes = new Map<string, T.Group>();
  return layout.map((vehicle, index) => {
    const key = vehicle.kind;
    if (!prototypes.has(key)) prototypes.set(key, build(vehicle));
    const car = prototypes.get(key)!.clone();
    car.name = vehicle.code;
    car.userData.className = vehicle.label;
    if (vehicle.engine) return car;
    if (type === "Vande Bharat") {
      if (index === 0) car.add(drivingCab(false));
      if (index === layout.length - 1) car.add(drivingCab(true));
    }
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffcf50";
    ctx.fillRect(0, 0, 256, 128);
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#372b13";
    ctx.strokeRect(3, 3, 250, 122);
    ctx.fillStyle = "#211808";
    ctx.font = "900 92px Arial";
    ctx.textAlign = "center";
    ctx.fillText(vehicle.code, 128, 98, 228);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const board = new T.PlaneGeometry(0.85, 0.425);
    const material = new T.MeshBasicMaterial({ map });
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        const plate = new T.Mesh(board, material);
        plate.rotation.y = (side * Math.PI) / 2;
        plate.position.set(side * 1.627, 1.745, end * 8.68);
        car.add(plate);
      }
    return car;
  });
}
