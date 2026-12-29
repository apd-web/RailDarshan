import * as T from "three";
// End cab attached to the driving coach. Lofted body sections share a curved windscreen.
export function drivingCab(rear: boolean) {
  const cab = new T.Group();
  if (rear) cab.rotation.y = Math.PI;
  const blue = 0x174c96,
    white = 0xe7eef6;
  const sections = [
    [0.69, 1.32, 12.83, 1.09],
    [0.86, 1.42, 13.14, 1.34],
    [1.22, 1.54, 13.49, 1.65],
    [1.5, 1.58, 13.63, 1.77],
    [1.77, 1.59, 13.65, 1.81],
    [2.01, 1.59, 13.56, 1.76],
    [2.25, 1.59, 13.36, 1.63],
    [2.47, 1.59, 13.17, 1.47],
    [2.7, 1.59, 12.98, 1.32],
    [3.1, 1.59, 12.65, 1.04],
    [3.55, 1.58, 12.17, 0.7],
    [3.73, 1.55, 12.13, 0.47],
    [3.88, 1.44, 11.96, 0.34],
    [4.05, 1.2, 11.61, 0.32],
    [4.16, 0.82, 11.5, 0.23],
    [4.21, 0.37, 11.42, 0.2],
  ];
  const surface = ([y, w, z, r]: number[], u: number) => [
    w * Math.sin(u),
    y,
    -z + r * (1 - Math.cos(u)),
  ];
  const vertices: number[] = [],
    indices: number[] = [];
  for (const [i, row] of sections.entries()) {
    for (let j = 0; j <= 48; j++) {
      const u = ((j - 24) * Math.PI) / 48;
      const [x, y, z] = surface(row, u);
      vertices.push(x, y, Math.abs(j - 24) === 24 ? -11.04 : z);
      if (!i || !j) continue;
      const a = i * 49 + j;
      indices.push(a - 50, a - 49, a, a - 50, a, a - 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const materials = [white, blue, 0x102135, 0x303945].map(
    (color) =>
      new T.MeshStandardMaterial({
        color,
        side: T.DoubleSide,
        metalness: 0.25,
        roughness: color === 0x102135 ? 0.13 : 0.36,
      }),
  );
  for (let i = 1; i < sections.length; i++) {
    for (let j = 0; j < 48; j++) {
      const edge = Math.abs(j - 23.5);
      const material =
        i < 2
          ? 3
          : i <= 3
            ? 1
            : i >= 8 && i <= 11 && edge < (i === 11 ? 15 : 16)
              ? 2
              : i === 6 && edge > 8 && edge < 17
                ? 2
                : edge > 16 && i >= 5 && i <= 11
                  ? 1
                  : 0;
      g.addGroup(((i - 1) * 48 + j) * 6, 6, material);
    }
  }
  // Merge adjacent strips sharing paint into one draw call.
  const faces = g.index!.array;
  const grouped: number[] = [];
  const groups = g.groups.slice();
  g.clearGroups();
  for (let m = 0; m < materials.length; m++) {
    const start = grouped.length;
    for (const group of groups)
      if (group.materialIndex === m)
        grouped.push(...faces.slice(group.start, group.start + 6));
    g.addGroup(start, grouped.length - start, m);
  }
  g.setIndex(grouped);
  const skin = new T.Mesh(g, materials);
  skin.castShadow = true;
  cab.add(skin);
  // Project trim onto the same continuous loft as the glass and nose.
  const onSkin = (x: number, y: number, lift = 0.015) => {
    const i = sections.findIndex((r) => r[0] >= y);
    const a = sections[i - 1],
      b = sections[i];
    const t = (y - a[0]) / (b[0] - a[0]);
    const row = a.map((v, k) => v + (b[k] - v) * t);
    const [, w, z, r] = row;
    return new T.Vector3(
      x,
      y,
      -z + r * (1 - Math.sqrt(Math.max(0, 1 - (x / w) ** 2))) - lift,
    );
  };
  const rubber = new T.MeshStandardMaterial({
    color: 0x171c22,
    roughness: 0.55,
  });
  const steel = new T.MeshStandardMaterial({
    color: 0xa5b0b6,
    metalness: 0.65,
    roughness: 0.24,
  });
  function trim(
    x: number,
    y: number,
    u: number,
    v: number,
    r: number,
    mat: T.Material = rubber,
    lift = 0.018,
  ) {
    const points = Array.from({ length: 15 }, (_, i) =>
      onSkin(x + ((u - x) * i) / 14, y + ((v - y) * i) / 14, lift),
    );
    cab.add(
      new T.Mesh(
        new T.TubeGeometry(new T.CatmullRomCurve3(points), 16, r, 8, false),
        mat,
      ),
    );
  }
  for (const y of [2.47, 3.73]) trim(-1.27, y, 1.27, y, 0.026);
  for (const sign of [-1, 1]) {
    trim(sign * 1.36, 2.48, sign * 1.29, 3.71, 0.022);
    trim(sign * 0.99, 2.49, sign * 0.45, 2.87, 0.016, steel, 0.055);
    trim(sign * 0.99, 2.5, sign * 0.5, 2.87, 0.015, rubber, 0.062);
    trim(sign * 0.17, 2.69, sign * 0.88, 3.26, 0.021, rubber, 0.07);
    trim(sign * 0.96, 2.5, sign * 1.03, 2.5, 0.042, rubber, 0.055);
    for (const u of [0.67, 0.83]) {
      const group = new T.Group();
      group.position.copy(onSkin(sign * 1.59 * Math.sin(u), 2.13, 0.027));
      group.rotation.y = -sign * u;
      group.rotation.x = 0.55;
      for (const [radius, depth, z, material] of [
        [0.11, 0.04, 0, rubber],
        [0.089, 0.025, -0.028, steel],
        [
          0.068,
          0.023,
          -0.047,
          new T.MeshBasicMaterial({ color: rear ? 0xd83f34 : 0xfff2c9 }),
        ],
      ] as const) {
        const lens = new T.Mesh(
          new T.CylinderGeometry(radius, radius, depth, 32).rotateX(
            Math.PI / 2,
          ),
          material,
        );
        lens.position.z = z;
        group.add(lens);
      }
      cab.add(group);
    }
    trim(sign * 0.45, 0.94, sign * 0.45, 1.5, 0.009);
    trim(sign * 0.45, 1.49, sign * 1.37, 1.49, 0.009);
    for (let j = 0; j < 4; j++)
      trim(sign * 0.63, 1.05 + j * 0.073, sign * 1.08, 1.05 + j * 0.073, 0.018);
    for (let j = 0; j < 3; j++)
      trim(
        sign * 0.2,
        1.91 - j * 0.033,
        sign * 0.81,
        1.89 - j * 0.033,
        0.016,
        new T.MeshStandardMaterial({
          color: [0xff9037, 0xfff9f1, 0x198039][j],
        }),
      );
  }
  for (const y of [0.94, 1.5]) trim(-0.45, y, 0.45, y, 0.01);
  const badge = new T.Mesh(
    new T.CylinderGeometry(0.164, 0.164, 0.039, 48).rotateX(Math.PI / 2),
    steel,
  );
  badge.position.copy(onSkin(0, 1.89, 0.052));
  badge.rotation.x = 0.34;
  cab.add(badge);
  const hub = new T.Mesh(
    new T.CylinderGeometry(0.137, 0.137, 0.042, 48).rotateX(Math.PI / 2),
    materials[1],
  );
  hub.position.copy(onSkin(0, 1.89, 0.073));
  hub.rotation.x = 0.34;
  cab.add(hub);
  for (let i = 0; i < 24; i++) {
    const a = (Math.PI * i) / 12;
    trim(
      0,
      1.89,
      0.123 * Math.cos(a),
      1.89 + 0.117 * Math.sin(a),
      0.004,
      steel,
      0.106,
    );
  }
  return cab;
}
