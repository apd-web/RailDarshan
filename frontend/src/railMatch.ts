// Approximate visual alignment only. East/north in metres relative to the source point.
export type RailLine = number[][];
type XY = [number, number];
const rad = Math.PI / 180;
export function matchTrack(
  lines: RailLine[],
  origin: XY,
  bearing: number,
  limit = 140,
  offsets: number[] = [0, 21.94],
) {
  const scale = 111320 * Math.cos(origin[1] * rad);
  const local = ([x, y]: number[]): XY => [
    (x - origin[0]) * scale,
    (y - origin[1]) * 111320,
  ];
  const segments = lines
    .flatMap((line) => {
      const points = line.map(local);
      return points.slice(1).map(([x, y], i) => {
        const [a, b] = points[i],
          dx = x - a,
          dy = y - b;
        return { a, b, dx, dy, length: Math.hypot(dx, dy) };
      });
    })
    .filter((s) => s.length > 0.1);
  function nearest(x: number, y: number, angle: number, max: number) {
    let best = Infinity,
      match;
    for (const { a, b, dx, dy, length } of segments) {
      const dot = (dx * Math.sin(angle) + dy * Math.cos(angle)) / length;
      if (Math.abs(dot) < 0.72) continue;
      const t = Math.max(
        0,
        Math.min(1, ((x - a) * dx + (y - b) * dy) / (length * length)),
      );
      const px = a + t * dx,
        py = b + t * dy,
        dist = Math.hypot(px - x, py - y);
      const score = dist + 25 * (1 - Math.abs(dot));
      if (score < best && dist <= max) {
        best = score;
        match = {
          x: px,
          y: py,
          angle: Math.atan2(dx * Math.sign(dot), dy * Math.sign(dot)),
        };
      }
    }
    return match;
  }
  const head = nearest(0, 0, bearing * rad, limit);
  if (!head) return;
  const poses = [head];
  for (let i = 1; i < offsets.length; i++) {
    const prev = poses[i - 1],
      d = offsets[i] - offsets[i - 1];
    const x = prev.x - d * Math.sin(prev.angle),
      y = prev.y - d * Math.cos(prev.angle);
    const p = nearest(x, y, prev.angle, 4);
    poses.push(
      p && Math.abs(Math.hypot(p.x - prev.x, p.y - prev.y) - d) < 0.75
        ? p
        : { x, y, angle: prev.angle },
    );
  }
  return {
    poses,
    point: [origin[0] + head.x / scale, origin[1] + head.y / 111320] as XY,
  };
}
