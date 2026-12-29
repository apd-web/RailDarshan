import * as T from "three";
// Generate the interior visible behind a row of windows on a single atlas.
export function glazing(
  kind: string,
  night: boolean,
  seated: boolean,
  barred: boolean,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 256;
  const c = canvas.getContext("2d")!;
  const fabric =
    kind === "EC" ? "#764432" : kind === "CC" ? "#395d80" : "#3b6270";
  for (let i = 0; i < 8; i++) {
    c.save();
    c.translate(i * 256, 0);
    const lit = night && i % 4 !== 2;
    const gradient = c.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, lit ? "#bda06b" : "#293c49");
    gradient.addColorStop(0.4, lit ? "#ffe4ac" : "#526d7a");
    gradient.addColorStop(1, lit ? "#8b704a" : "#101d28");
    c.fillStyle = gradient;
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = lit ? "#fffbda" : "#80939d";
    c.fillRect(44, 10, 164, 7);
    c.fillStyle = "#182a34";
    c.fillRect(54, 47, 148, 107);
    c.fillStyle = lit ? "#37424a" : "#92aeba";
    c.fillRect(61, 54, 134, 93);
    c.fillStyle = "#455b63";
    c.fillRect(126, 54, 5, 94);
    if (seated) {
      for (const x of [12 + (i % 3) * 9, 132 + (i % 3) * 9]) {
        const cloth = c.createLinearGradient(x, 0, x + 106, 0);
        cloth.addColorStop(0, "#162635");
        cloth.addColorStop(0.23, fabric);
        cloth.addColorStop(0.77, fabric);
        cloth.addColorStop(1, "#142535");
        c.fillStyle = cloth;
        c.beginPath();
        c.roundRect(x, 110 + (i % 3) * 6, 106, 172, 18);
        c.fill();
        c.fillStyle = lit ? "#ecdbb6" : "#a6bbc3";
        c.fillRect(x + 18, 112 + (i % 3) * 6, 70, 42);
        c.fillStyle = "#243c4c";
        c.fillRect(x + 10, 182, 86, 9);
      }
    } else {
      for (const y of [65, 197]) {
        c.fillStyle = "#233f53";
        c.fillRect(0, y, 256, 27);
        c.fillStyle = "#829098";
        c.fillRect(0, y + 24, 256, 5);
      }
      c.fillStyle = "#c9c8b9";
      c.fillRect(13, 178, 71, 18);
    }
    if (!barred && !seated) {
      for (const side of [0, 1]) {
        for (let j = 0; j < 3 + ((i * 3 + side) % 8); j++) {
          c.fillStyle = j % 2 ? "#243949" : "#385563";
          c.fillRect(side ? 246 - j * 10 : j * 10, 0, 11, 256);
        }
      }
    }
    const reflection = c.createLinearGradient(0, 0, 40, 232);
    reflection.addColorStop(0, "#add3eb88");
    reflection.addColorStop(0.55, "#91c1d533");
    reflection.addColorStop(0.6, "#172b3c47");
    reflection.addColorStop(1, "#08182890");
    c.fillStyle = reflection;
    c.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 36; j++) {
      const x = (i * 113 + j * 91) % 256;
      c.fillStyle = "rgba(12,21,31,0.09)";
      c.fillRect(x, 0, 1, 90 + ((j * 37) % 154));
    }
    if (i % 4 === 1) {
      const blind = c.createLinearGradient(0, 0, 0, 112);
      blind.addColorStop(0, "#746e61");
      blind.addColorStop(1, "#aca697");
      c.fillStyle = blind;
      c.fillRect(0, 0, 256, 110);
      c.fillStyle = "#373635";
      c.fillRect(0, 109, 256, 6);
    }
    c.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new T.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: night ? 0.43 : 0.075,
    roughness: 0.19,
    metalness: 0.34,
  });
  return material;
}
