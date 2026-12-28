import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { marks } from '../data/marks';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PI = Math.PI;

// An HDR light tent. Narrow strips define the bevels, wide softboxes shape the reflective faces.
export function studio(renderer: T.WebGLRenderer) {
  const room = new T.Scene();
  room.background = new T.Color(0x202635);
  const panel = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    power: number,
    color = 0xffffff,
    tilt = 0,
  ) => {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        color: new T.Color(color).multiplyScalar(power),
        side: T.DoubleSide,
      }),
    );
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    mesh.rotateZ(tilt);
    room.add(mesh);
  };
  panel(-4, 7, 3, 9, 4.2, 1.95, 0xffffff, -0.35);
  panel(0, 6, -5, 10, 1.7, 5);
  panel(6, 2, -3, 1.2, 8, 6, 0xe6e8ff, 0.25);
  panel(-7, 1, -3, 1.2, 8, 4, 0xffffff, -0.15);
  panel(4, -6, -3, 7, 0.8, 1.1, 0x374dff);
  panel(-6, 0, 5, 0.72, 10, 5.6, 0xffffff, 0.35);
  panel(3, -4, 3, 3, 0.38, 1.2, 0xf1efff, -0.22);
  const generator = new T.PMREMGenerator(renderer);
  const env = generator.fromScene(room, 0.01, 0.1, 50);
  generator.dispose();
  disposeMeshes(room);
  return env;
}

export function disposeMeshes(scene: T.Object3D) {
  const materials = new Set<T.Material>();
  const geometries = new Set<T.BufferGeometry>();
  scene.traverse((m) => {
    if (m instanceof T.Mesh) {
      geometries.add(m.geometry);
      for (const mat of [m.material].flat()) materials.add(mat);
    }
  });
  materials.forEach((m) => m.dispose());
  geometries.forEach((g) => g.dispose());
}

function add(group: T.Group, geometry: T.BufferGeometry, material: T.Material, z = 0) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.z = z;
  group.add(mesh);
  return mesh;
}

function extrude(path: T.Shape, depth: number, r: number) {
  const raw = new T.ExtrudeGeometry(path, {
    depth: depth - 2 * r,
    bevelSize: r,
    bevelThickness: r,
    bevelSegments: 6,
    curveSegments: 7,
  });
  raw.translate(0, 0, r - depth / 2);
  const smooth = toCreasedNormals(raw, 0.65);
  // Planar caps need a constant normal even on long, thin triangles.
  const cap = raw.groups[0];
  const normals = smooth.getAttribute('normal');
  const pos = smooth.getAttribute('position');
  for (let i = 0; i < cap.count; i++) normals.setXYZ(i, 0, 0, Math.sign(pos.getZ(i)));
  return smooth;
}

function cross(size: number, halfWidth: number, radius: number) {
  const path = new T.Shape();
  const h = halfWidth,
    s = size,
    r = radius;
  path.moveTo(-h + r, s);
  for (let i = 0; i < 4; i++) {
    const rot = (x: number, y: number) =>
      new T.Vector2(x, y).rotateAround(new T.Vector2(), (-i * PI) / 2);
    const line = (x: number, y: number) => path.lineTo(...rot(x, y).toArray());
    const curve = (x: number, y: number, a: number, b: number) =>
      path.quadraticCurveTo(...rot(x, y).toArray(), ...rot(a, b).toArray());
    line(h - r, s);
    curve(h, s, h, s - r);
    line(h, h + r);
    curve(h, h, h + r, h);
    line(s - r, h);
    curve(s, h, s, h - r);
  }
  return path;
}

function pad(top: T.Material, edge: T.Material, base: T.Material, inset: T.Material) {
  const g = new T.Group();
  const face = cross(0.95, 0.292, 0.103);
  const marks = [];
  for (let i = 0; i < 4; i++) {
    const hole = new T.Shape();
    hole.moveTo(-0.108, 0.643);
    hole.quadraticCurveTo(-0.129, 0.643, -0.115, 0.665);
    hole.lineTo(-0.018, 0.797);
    hole.quadraticCurveTo(0, 0.82, 0.018, 0.797);
    hole.lineTo(0.115, 0.665);
    hole.quadraticCurveTo(0.129, 0.643, 0.108, 0.643);
    hole.closePath();
    const shape = new T.Shape(
      hole.getPoints().map((v) => v.rotateAround(new T.Vector2(), (i * PI) / 2)),
    );
    face.holes.push(shape);
    marks.push(new T.ShapeGeometry(shape));
  }
  add(g, extrude(face, 0.35, 0.046), top, 0.09);
  add(g, mergeGeometries(marks), inset, 0.239);
  add(g, extrude(cross(0.98, 0.322, 0.116), 0.047, 0.014), edge, -0.104);
  add(g, extrude(cross(0.97, 0.312, 0.11), 0.138, 0.025), base, -0.198);
  return g;
}

// Six bored arms share one turned profile, including the inner wall of each bore.
function connectorGeometry() {
  const profile = [
    [0.36, 0.18],
    [0.327, 0.34],
    [0.317, 0.41],
    [0.315, 0.47],
    [0.315, 0.986],
    [0.311, 0.997],
    [0.301, 1],
    [0.104, 1],
    [0.094, 0.996],
    [0.09, 0.986],
    [0.09, 0.49],
    [0, 0.49],
  ].map(([x, y]) => new T.Vector2(x, y));
  const arm = new T.LatheGeometry(profile, 48);
  return mergeGeometries([
    arm,
    arm.clone().rotateX(PI),
    arm.clone().rotateX(PI / 2),
    arm.clone().rotateX(-PI / 2),
    arm.clone().rotateZ(PI / 2),
    arm.clone().rotateZ(-PI / 2),
  ]);
}

function stick(grip: T.Material, shell: T.Material, metal: T.Material, trim: T.Material) {
  const g = new T.Group();
  function lathe(profile: number[][], mat: T.Material) {
    const shape = new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      96,
    );
    add(g, shape.rotateX(PI / 2), mat);
  }
  lathe(
    [
      [0, -0.82],
      [0.84, -0.82],
      [0.89, -0.8],
      [0.89, -0.72],
      [0.83, -0.63],
      [0.69, -0.5],
      [0.52, -0.4],
      [0.35, -0.34],
      [0.34, 0.36],
      [0, 0.36],
    ],
    shell,
  );
  lathe(
    [
      [0.32, -0.28],
      [0.364, -0.26],
      [0.364, 0.19],
      [0.32, 0.21],
    ],
    metal,
  );
  lathe(
    [
      [0.32, 0.08],
      [0.41, 0.1],
      [0.73, 0.21],
      [0.9, 0.29],
      [0.924, 0.32],
      [0.924, 0.48],
      [0, 0.49],
    ],
    shell,
  );
  lathe(
    [
      [0.9, 0.34],
      [0.94, 0.355],
      [0.94, 0.42],
      [0.9, 0.43],
    ],
    trim,
  );
  lathe(
    [
      [0.9, 0.418],
      [0.96, 0.431],
      [0.975, 0.49],
      [0.975, 0.62],
      [0.963, 0.703],
      [0.92, 0.76],
      [0.87, 0.79],
      [0.8, 0.792],
      [0.73, 0.751],
      [0.68, 0.7],
      [0.6, 0.666],
      [0.45, 0.632],
      [0.22, 0.608],
      [0, 0.6],
    ],
    grip,
  );
  const ridges = Array.from({ length: 112 }, (_, i) =>
    new T.CylinderGeometry(0.013, 0.013, 0.157, 6)
      .rotateX(PI / 2)
      .translate(0.976, 0, 0.556)
      .rotateZ((i * 2 * PI) / 112),
  );
  add(g, mergeGeometries(ridges), grip);
  for (const r of [0.57, 0.62, 0.67])
    add(g, new T.TorusGeometry(r, 0.009, 8, 90), shell, 0.66 + (r - 0.57) * 0.32);
  return g;
}

// Approximate contact shadows with solid angles of nearby pieces. The centres
// are shared between materials, so there are no shadow maps or extra passes.
export function shadePieces(pieces: ReturnType<typeof gamePieces>) {
  const blockers = pieces.filter((p) => p.depth > -2);
  const occluders = blockers.map(() => new T.Vector4());
  const cameraDepth = { value: 0 };
  const materials = new Set<T.MeshStandardMaterial>();
  pieces.forEach((p) =>
    p.object.traverse((child) => {
      if (child instanceof T.Mesh) materials.add(child.material);
    }),
  );
  materials.forEach((material) => {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.cameraDepth = cameraDepth;
      shader.uniforms.blockers = { value: occluders };
      shader.fragmentShader =
        'uniform float cameraDepth; uniform vec4 blockers[' +
        blockers.length +
        '];\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        float exposure = mix(0.12, 1.0, smoothstep(-4.2, 2.7, cameraDepth - vViewPosition.z));
        for (int i=0; i<${blockers.length}; i++) {
          vec3 delta=blockers[i].xyz + vViewPosition;
          float d2=dot(delta,delta) + 0.001;
          float r=blockers[i].w;
          float coverage = min(1.0, r*r/d2);
          float facing = smoothstep(-0.38,0.88,dot(normal,delta)*inversesqrt(d2));
          exposure *= 1.0 - 0.8 * coverage * facing;
        }
        outgoingLight *= exposure;
        #include <opaque_fragment>
        float grain = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
        gl_FragColor.rgb *= 1.0+grain*.024;
      `,
        );
    };
  });
  return (camera: T.Camera) => {
    cameraDepth.value = camera.position.z;
    blockers.forEach(({ object }, i) => {
      const v = object.position;
      occluders[i].set(v.x, v.y, v.z - camera.position.z, object.scale.x * 0.78);
    });
  };
}

type Mark = keyof typeof marks;
type Pose = [number, number, number];

// Use the vector outlines directly, including the counters inside letters.
// The unscaled symbol is two scene units across its longer axis.
function symbol(name: Mark, material: T.MeshStandardMaterial, depth: number, bevel: number) {
  const loader = new SVGLoader();
  const drawing = loader.parse(
    '<svg xmlns="http://www.w3.org/2000/svg"><path d="' + marks[name] + '"/></svg>',
  );
  const group = new T.Group();
  for (const path of drawing.paths) {
    for (const shape of SVGLoader.createShapes(path)) {
      const geometry = extrude(shape, 12 * depth, 12 * bevel);
      geometry.translate(-12, -12, 0);
      geometry.scale(1 / 12, -1 / 12, -1 / 12);
      if (depth > 0.09) {
        // A gently crowned face catches the softbox as each mark turns.
        const normals = geometry.getAttribute('normal'),
          vertices = geometry.getAttribute('position');
        const n = new T.Vector3();
        for (let i = 0; i < normals.count; i++) {
          n.fromBufferAttribute(normals, i);
          const bend = 0.155 * Math.abs(n.z);
          n.x += vertices.getX(i) * bend;
          n.y += vertices.getY(i) * bend;
          n.normalize();
          normals.setXYZ(i, n.x, n.y, n.z);
        }
      }
      add(group, geometry, material);
    }
  }
  return group;
}

export function gamePieces() {
  const finish = (color: number, metalness: number, roughness: number) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
  const porcelain = finish(0xd9d9d9, 0.13, 0.245);
  const silver = finish(0xbebec3, 0.38, 0.32);
  const carbon = finish(0x08080b, 0.15, 0.155);
  const blue = finish(0x101ac9, 0.28, 0.42);
  const white = finish(0xffffff, 0.12, 0.24);
  const chrome = finish(0xe4e4ec, 0.91, 0.15);
  const rubber = finish(0x151517, 0.08, 0.53);
  const cobalt = finish(0x000cdb, 0.39, 0.14);
  const joint = connectorGeometry();
  const connector = (material: T.Material) => {
    const group = new T.Group();
    add(group, joint, material);
    return group;
  };
  const badge = (
    name: Mark,
    shell: T.MeshStandardMaterial,
    face: T.MeshStandardMaterial,
    square = false,
  ) => {
    const g = new T.Group();
    if (square) {
      add(g, new RoundedBoxGeometry(1.91, 1.91, 0.48, 6, 0.25), shell);
    } else {
      // Rounded coin with a narrow machined rim.
      const profile = [
        [0, -0.235],
        [0.91, -0.235],
        [0.96, -0.219],
        [0.987, -0.19],
        [1, -0.15],
        [1, 0.15],
        [0.987, 0.19],
        [0.96, 0.219],
        [0.91, 0.235],
        [0, 0.235],
      ];
      const geo = new T.LatheGeometry(
        profile.map(([x, y]) => new T.Vector2(x, y)),
        96,
      );
      add(g, geo.rotateX(PI / 2), shell);
      add(g, new T.TorusGeometry(0.994, 0.009, 8, 96), silver, -0.07);
    }
    const logo = symbol(name, face, 0.074, 0.004);
    logo.scale.setScalar(square ? 0.77 : 0.913);
    logo.position.z = 0.237;
    const back = logo.clone();
    back.rotation.y = PI;
    back.position.z *= -1;
    g.add(logo, back);
    return g;
  };
  const place = (
    object: T.Group,
    wide: Pose,
    tall: Pose,
    z: number,
    rx: number,
    ry: number,
    rz: number,
  ) => ({
    object,
    wide,
    tall,
    depth: z,
    size: 1,
    home: new T.Vector3(0, 0, z),
    rotation: new T.Vector3(rx, ry, rz),
    offset: new T.Vector3(),
    velocity: new T.Vector3(),
    spin: 0,
    turn: 0,
  });
  // Centre offsets and diameter are in the same units so the pieces stay
  // packed as the stage changes shape. The last four values set depth and tilt.
  const dpad = pad(cobalt, carbon, blue, carbon);
  const analog = stick(rubber, carbon, chrome, cobalt);
  return [
    place(
      symbol('Playstation', cobalt, 0.42, 0.023),
      [-0.035, -0.06, 0.58],
      [-0.045, -0.04, 0.61],
      4.75,
      -0.22,
      -0.34,
      -0.14,
    ),
    place(
      badge('Xbox', carbon, white),
      [-0.43, -0.148, 0.45],
      [-0.26, -0.425, 0.44],
      2.3,
      0.33,
      0.43,
      0.19,
    ),
    place(
      badge('Rockstargames', porcelain, carbon, true),
      [0.41, 0.056, 0.419],
      [0.24, 0.315, 0.394],
      3.15,
      0.23,
      -0.45,
      -0.25,
    ),
    place(
      badge('Steam', carbon, white),
      [0.034, 0.326, 0.385],
      [-0.145, 0.57, 0.39],
      2.45,
      -0.31,
      0.45,
      0.16,
    ),
    place(dpad, [-0.416, 0.221, 0.475], [-0.306, 0.232, 0.437], 1.26, -0.38, -0.42, -0.4),
    place(connector(cobalt), [0.68, 0.143, 0.563], [0.315, -0.21, 0.443], 0.52, -0.4, -0.2, -0.22),
    place(
      symbol('Nintendoswitch', white, 0.34, 0.009),
      [0.286, -0.292, 0.393],
      [0.126, -0.576, 0.362],
      0.87,
      -0.32,
      -0.37,
      0.28,
    ),
    place(
      connector(porcelain),
      [-0.674, 0.067, 0.55],
      [-0.26, -0.184, 0.441],
      -0.64,
      0.45,
      -0.59,
      0.36,
    ),
    place(analog, [0.564, -0.236, 0.44], [0.267, -0.458, 0.36], -0.7, -0.77, 0.36, 0.31),
    place(
      symbol('Roblox', blue, 0.43, 0.027),
      [-0.226, -0.359, 0.39],
      [-0.26, -0.65, 0.336],
      -0.32,
      0.43,
      -0.45,
      -0.36,
    ),
    place(
      connector(carbon),
      [-0.027, -0.227, 0.59],
      [0.082, -0.267, 0.53],
      -0.9,
      -0.44,
      0.36,
      -0.26,
    ),
    place(
      symbol('Valorant', porcelain, 0.4, 0.018),
      [-0.221, 0.197, 0.443],
      [-0.04, 0.404, 0.39],
      -0.61,
      -0.34,
      0.28,
      0.24,
    ),
    place(
      connector(porcelain),
      [0.39, 0.354, 0.502],
      [0.21, 0.651, 0.455],
      -0.84,
      -0.69,
      -0.47,
      0.3,
    ),
    place(
      symbol('Fortnite', silver, 0.369, 0.02),
      [0.81, -0.114, 0.397],
      [-0.316, 0.491, 0.366],
      -2.7,
      0.34,
      -0.31,
      0.26,
    ),
    place(
      symbol('Leagueoflegends', porcelain, 0.32, 0.004),
      [-0.58, 0.323, 0.355],
      [0.27, 0.098, 0.335],
      -2.3,
      -0.26,
      -0.32,
      -0.27,
    ),
    place(connector(blue), [0.242, 0.062, 0.585], [0.224, 0.188, 0.48], -3.6, -0.22, -0.51, 0.54),
    place(
      analog.clone(),
      [-0.416, -0.027, 0.532],
      [-0.085, -0.043, 0.487],
      -3.5,
      -1.18,
      -0.3,
      -0.36,
    ),
    place(connector(carbon), [-0.864, -0.175, 0.546], [-0.24, 0.62, 0.433], -3.5, 0.6, 0.56, 0.36),
    place(
      pad(porcelain, carbon, silver, carbon),
      [0.013, 0.347, 0.55],
      [-0.066, -0.59, 0.47],
      -3.5,
      0.37,
      -0.33,
      0.52,
    ),
    place(dpad.clone(), [0.422, -0.319, 0.529], [0.02, 0.548, 0.452], -4.3, 0.45, 0.56, 0.33),
  ];
}
