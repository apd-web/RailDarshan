import * as T from "three";

// Longitudinal loft. Each belt is a ring with rolled corners, narrowing at the roof.
export function shell(half: number, loco: boolean, color: string) {
  const rings = loco
    ? [
        [1.285, 1.48, 0.12],
        [1.35, 1.59, 0.18],
        [1.93, 1.59, 0.19],
        [2.05, 1.59, 0.19],
        [2.37, 1.59, 0.19],
        [2.47, 1.59, 0.19],
        [2.55, 1.59, 0.19],
        [3.58, 1.59, 0.19],
        [3.74, 1.59, 0.22],
        [3.83, 1.55, 0.24],
        [3.98, 1.37, 0.23],
        [4.09, 1.16, 0.18],
        [4.16, 0.92, 0.12],
        [4.2, 0.52, 0.07],
      ]
    : [
        [1.29, 1.49, 0.14],
        [1.4, 1.59, 0.18],
        [1.94, 1.59, 0.18],
        [2.03, 1.59, 0.18],
        [3.51, 1.59, 0.17],
        [3.6, 1.58, 0.17],
        [3.73, 1.54, 0.16],
        [3.86, 1.44, 0.15],
        [3.98, 1.28, 0.14],
        [4.08, 1.06, 0.1],
        [4.16, 0.76, 0.08],
        [4.2, 0.39, 0.05],
      ];
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const steps = 9,
    count = 4 * (steps + 1);
  for (let i = 0; i < rings.length; i++) {
    const [y, w, r] = rings[i];
    for (let j = 0; j < 4; j++)
      for (let k = 0; k <= steps; k++) {
        const theta = ((j + k / steps) * Math.PI) / 2;
        positions.push(
          (j === 0 || j === 3 ? 1 : -1) * (w - r) + r * Math.cos(theta),
          y,
          (j < 2 ? 1 : -1) * (half - r) + r * Math.sin(theta),
        );
      }
    if (!i) continue;
    for (let j = 0; j < count; j++) {
      const a = (i - 1) * count + j,
        b = (i - 1) * count + ((j + 1) % count);
      indices.push(a, a + count, b, b, a + count, b + count);
    }
  }
  const top = (rings.length - 1) * count;
  for (let i = 1; i < count - 1; i++) indices.push(top, top + i + 1, top + i);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const expanded = geo.toNonIndexed();
  const attr = expanded.attributes.position;
  for (let i = 0; i < attr.count; i += 3) {
    const y = (attr.getY(i) + attr.getY(i + 1) + attr.getY(i + 2)) / 3;
    const tint = new T.Color(
      loco
        ? y > 3.83
          ? "#767777"
          : y < 1.35
            ? "#4c4843"
            : y > 2.05 && y < 2.37
              ? "#c63c18"
              : color
        : y > 3.6
          ? "#a8aaa9"
          : y < 2.03
            ? "#a5a8a8"
            : color,
    );
    for (let k = 0; k < 3; k++) colors.push(...tint.toArray());
  }
  expanded.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  expanded.setAttribute(
    "uv",
    new T.Float32BufferAttribute(new Float32Array(attr.count * 2), 2),
  );
  return expanded;
}
// Apply the same cab rake to the shell, glazing, windscreen bars and lamps.
export function rakeCab(g: T.BufferGeometry) {
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i),
      y = pos.getY(i),
      x = pos.getX(i);
    const f = T.MathUtils.smoothstep(Math.abs(z), 7.68, 9.44);
    const rise = Math.min(1.64, Math.max(0, y - 2.47)) * f;
    pos.setXYZ(i, x * (1 - rise * 0.045), y, z - Math.sign(z) * rise * 0.255);
  }
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) {
    if (pos.getY(i) < 2.47 || Math.abs(pos.getZ(i)) < 8.5) continue;
    const v = new T.Vector3().fromBufferAttribute(n, i);
    v.y += 0.255 * v.z * Math.sign(pos.getZ(i));
    v.normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
}
