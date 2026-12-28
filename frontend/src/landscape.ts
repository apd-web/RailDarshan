import * as T from "three";
const length = 960,
  frequency = (Math.PI * 2) / length;
export const curve = (s: number) => Math.sin(s * frequency) * 38;
export const heading = (s: number) =>
  -Math.atan(Math.cos(s * frequency) * frequency * 38);
export function landscape(scene: T.Scene, night: boolean) {
  let seed = 42;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const ground = new T.Group();
  const haze = night ? 0x1b2942 : 0xf6ddba;
  scene.fog = new T.FogExp2(haze, 0.00345);
  scene.background = new T.Color(haze);
  const sky = new T.Mesh(
    new T.SphereGeometry(660, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        haze: { value: new T.Color(haze) },
        zenith: { value: new T.Color(night ? 0x050e22 : 0x407fba) },
        day: { value: night ? 0 : 1 },
      },
      vertexShader:
        "varying vec3 v;void main(){ v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 v;uniform vec3 haze,zenith;uniform float day;
  float hash(vec2 p){return fract(sin(dot(p,vec2(53.3,91.7)))*43758.54);}
  float noise(vec2 p){
   vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);
   return mix(mix(hash(i),hash(i+vec2(1,0)),a.x),mix(hash(i+vec2(0,1)),hash(i+1.),a.x),a.y);
  }
  void main(){
   vec3 d=normalize(v);float h=max(d.y,0.);
   vec3 col=mix(haze,zenith,1.-exp(-h*4.8));
   vec2 p=d.xz/(h+.055)*2.;
   float n=noise(p)*.54+noise(p*2.1)*.27+noise(p*4.5)*.13+noise(p*9.)*.06;
   col=mix(col,vec3(1.,.944,.86),smoothstep(.46,.77,n)*smoothstep(0.,.22,h)*day*.8);
   float a=max(0.,dot(d,normalize(vec3(.68,.31,-.72))));
   col+=vec3(1.,.71,.39)*day*(.46*pow(a,12.)+.56*pow(a,220.)+smoothstep(.9997,.99994,a));
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`,
    }),
  );
  scene.add(sky);
  scene.add(
    new T.HemisphereLight(
      night ? 0x93b8ff : 0xd8eaff,
      night ? 0x596278 : 0xd0a67c,
      night ? 1.12 : 1.52,
    ),
  );
  const sun = new T.DirectionalLight(
    night ? 0x99bbff : 0xffe4c2,
    night ? 1.16 : 2.5,
  );
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -34,
    right: 34,
    top: 34,
    bottom: -34,
    near: 1,
    far: 160,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.02;
  sun.shadow.bias = -0.0003;
  scene.add(sun, sun.target);
  // Tileable textured ground, altitude increases away from the right of way.
  function grain(scale: number) {
    const bytes = new Uint8Array(256 * 256 * 4);
    for (let i = 0; i < bytes.length; i += 4) {
      const shade = 105 + rand() * 150;
      bytes.set([shade, shade, shade, 255], i);
    }
    const tex = new T.DataTexture(bytes, 256, 256);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.magFilter = T.LinearFilter;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.repeat.set(scale, scale);
    tex.needsUpdate = true;
    return tex;
  }
  function photographed(name: string, repeat: number) {
    const texture = new T.TextureLoader().load("/materials/" + name + ".jpg");
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(repeat, repeat);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }
  const surface = new T.PlaneGeometry(960, length, 128, 128).rotateX(
    -Math.PI / 2,
  );
  const pos = surface.attributes.position,
    shades = [];
  function height(x: number, z: number) {
    const r = Math.max(0, Math.abs(x - curve(-z)) - 12),
      a = z * frequency;
    const noise =
      Math.sin(x * 0.081 + Math.cos(a * 9)) * 3 +
      Math.cos(a * 11 + x * 0.041) * 5 +
      Math.sin(a * 28 + x * 0.17) * 1.7;
    return (
      -0.235 +
      Math.min(1, r / 95) ** 2 *
        (noise +
          Math.max(0, r - 25) *
            (0.235 +
              0.11 * Math.sin(a * 3 + x * 0.017) +
              0.044 * Math.cos(a * 7 - x * 0.04)))
    );
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = height(x, z);
    pos.setY(i, y);
    const color = new T.Color("#ebeccf")
      .lerp(
        new T.Color("#fff5de"),
        0.5 + 0.32 * Math.sin(x * 0.21 + z * 0.041) + rand() * 0.18,
      )
      .lerp(new T.Color("#879883"), Math.min(1, Math.max(0, y / 33)));
    shades.push(...color.toArray());
  }
  surface.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
  surface.computeVertexNormals();
  const dirt = new T.Mesh(
    surface,
    new T.MeshLambertMaterial({
      vertexColors: true,
      map: photographed("sparse_grass", 154),
    }),
  );
  dirt.receiveShadow = true;
  ground.add(dirt);
  const cube = new T.BoxGeometry(),
    leaves = new T.IcosahedronGeometry(1, 1);
  const vertices = leaves.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i),
      z = vertices.getZ(i);
    const r = 0.93 + 0.21 * Math.sin(34 * x + 56 * y + 92 * z);
    vertices.setXYZ(i, x * r, y * r, z * r);
  }
  const ballast = new T.MeshLambertMaterial({
    color: 0xb5a598,
    map: photographed("rocky_terrain", 1.5),
  });
  const standard = new T.MeshLambertMaterial();
  const foliage = new T.MeshLambertMaterial({
    map: grain(1),
    side: T.DoubleSide,
  });
  foliage.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
      #include <map_fragment>
      float grain=texture2D(map, vMapUv*1.85).r;
      if(grain<.55) discard;
      diffuseColor.rgb*=.4+grain*.91;
    `,
    );
  };
  const batches = new Map<
    string,
    {
      geo: T.BufferGeometry;
      mat: T.Material;
      transforms: T.Matrix4[];
      colors: T.Color[];
    }
  >();
  const tmp = new T.Object3D();
  function add(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    angle = 0,
    geo: T.BufferGeometry = cube,
    mat: T.Material = standard,
  ) {
    const key =
      geo.uuid + mat.uuid + ":" + Math.floor((z >= 480 ? z - length : z) / 80);
    if (!batches.has(key))
      batches.set(key, { geo, mat, transforms: [], colors: [] });
    const b = batches.get(key)!;
    tmp.position.set(x, y, z);
    tmp.scale.set(w, h, d);
    tmp.rotation.set(0, angle, 0);
    tmp.updateMatrix();
    b.transforms.push(tmp.matrix.clone());
    b.colors.push(new T.Color(c));
  }
  for (let j = 0; j < length; j += 4) {
    const x = curve(-j),
      a = heading(-j),
      span = 4.03 / Math.cos(a);
    add("#ffffff", x, -0.23, j, 4.04, 0.5, span, a, cube, ballast);
    for (let k = 0; k < 6; k++) {
      const z = j - 2 + (k * 4) / 6;
      add("#a59b8b", curve(-z), 0.06, z, 2.8, 0.12, 0.24, heading(-z));
    }
    for (const sign of [-1, 1]) {
      add(
        "#ffffff",
        x + sign * 2.12,
        -0.38,
        j,
        1.32,
        0.35,
        span,
        a,
        cube,
        ballast,
      );
      const u = x + (sign * 0.84) / Math.cos(a);
      add("#594336", u, 0.158, j, 0.11, 0.107, span, a);
      add("#c7c4bb", u, 0.22, j, 0.084, 0.023, span, a);
    }
    add("#363839", x, 6, j, 0.032, 0.039, span, a);
    add("#363839", x, 6.7, j, 0.027, 0.024, span, a);
    if (j % 12 === 0) add("#363839", x, 6.36, j, 0.021, 0.67, 0.021);
    if (j % 48 === 0) {
      add("#646768", x - 3.55, 3.4, j, 0.21, 7.6, 0.23, a);
      add("#9a988b", x - 3.55, 0.06, j, 0.64, 0.94, 0.7);
      add("#393c3d", x - 1.65, 6.87, j, 4.2, 0.104, 0.084);
      add("#414443", x - 1.52, 6.02, j, 3.58, 0.07, 0.07);
      add("#f0b129", x - 3.55, 2.6, j, 0.33, 0.45, 0.31);
      for (let k = 0; k < 4; k++)
        add("#543c32", x - 3 + k * 0.09, 6.87, j, 0.045, 0.26, 0.25);
    }
  }
  for (let i = 0; i < 450; i++) {
    const z = length * (rand() - 0.5),
      side = rand() < 0.5 ? -1 : 1;
    const x = curve(-z) + side * (14 + rand() * 95),
      y = height(x, z) - 1,
      h = 3 + rand() * 7;
    add("#504033", x, y + h * 0.38, z, 0.36, h * 0.8, 0.37);
    const base = new T.Color("#28472a").lerp(
      new T.Color("#859538"),
      rand() * 0.85,
    );
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4,
        r = h * 0.18;
      add(
        "#" +
          base
            .clone()
            .multiplyScalar(j === 4 ? 1.21 : 0.68 + rand() * 0.32)
            .getHexString(),
        x + r * Math.sin(a),
        y + h * (j === 4 ? 1 : 0.7 + rand() * 0.15),
        z + r * Math.cos(a),
        r * 1.6,
        r * (1 + rand()),
        r * 1.42,
        a,
        leaves,
        foliage,
      );
    }
  }
  for (let i = 0; i < 1100; i++) {
    const z = length * (rand() - 0.5),
      x = curve(-z) + (rand() > 0.5 ? 1 : -1) * (3.25 + rand() * 10);
    const size = 0.2 + rand() ** 4;
    add(
      rand() < 0.5 ? "#818237" : "#596e2e",
      x,
      -0.4,
      z,
      size,
      size * 0.81,
      size * 1.2,
      rand() * 6,
      leaves,
      foliage,
    );
  }
  for (const { geo, mat, transforms, colors } of batches.values()) {
    const mesh = new T.InstancedMesh(geo, mat, transforms.length);
    transforms.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, colors[i]);
    });
    mesh.castShadow = geo === leaves;
    mesh.receiveShadow = true;
    ground.add(mesh);
  }
  // Rail sections span [0,960), terrain spans [-480,480). Align their repeat seams.
  const world = new T.Group();
  for (const g of [...ground.children]) {
    if (g instanceof T.InstancedMesh) {
      const matrix = new T.Matrix4();
      for (let i = 0; i < g.count; i++) {
        g.getMatrixAt(i, matrix);
        if (matrix.elements[14] >= 480) {
          matrix.elements[14] -= length;
          g.setMatrixAt(i, matrix);
        }
      }
    }
  }
  const tiles = [ground, ground.clone()];
  world.add(...tiles);
  scene.add(world);
  return (s: number, eye: T.Vector3) => {
    const offset = s % length;
    tiles[0].position.z = offset;
    tiles[1].position.z = offset - length;
    sky.position.copy(eye);
    sun.target.position.set(curve(s), 0, 0);
    sun.position.set(curve(s) + 47, 42, -51);
  };
}
