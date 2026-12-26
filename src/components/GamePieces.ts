import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { phase } from '../utils/seed';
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
  panel(-4, 7, 3, 10, 5, 3.6, 0xf3faff, -0.35);
  panel(0, 6, -5, 11, 2, 7);
  panel(6, 2, -3, 1.2, 9, 9, 0x98a0ff, 0.25);
  panel(-7, 1, -3, 2, 8, 3, 0xffffff, -0.15);
  panel(-6, -3, 1, 1, 7, 1.3, 0x3861ff, -0.3);
  panel(4, -6, -3, 7, 0.8, 3, 0x3b54fc);
  panel(5, 2, 6, 4, 6, 0.58, 0x8bb5ff, -0.45);
  panel(-3, 2, 7, 5, 4, 0.47, 0xecefff, 0.35);
  panel(-6, 0, 5, 0.53, 10, 3.25, 0xf4faff, 0.35);
  panel(-1, -5, -6, 11, 3, 2.6, 0x95acff, 0.32);
  panel(3, -4, 3, 3, 0.38, 1.8, 0xf1efff, -0.22);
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

function ring(mat: T.Material, tube = 0.27) {
  const g = new T.Group();
  add(g, new T.TorusGeometry(1 - tube, tube, 64, 120), mat);
  return g;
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
  const sweep = { value: new T.Vector4(1, 1, 1, phase) };
  const cameraDepth = { value: 0 };
  const materials = new Set<T.MeshStandardMaterial>();
  pieces.forEach((p) =>
    p.object.traverse((child) => {
      if (child instanceof T.Mesh) materials.add(child.material);
    }),
  );
  materials.forEach((material) => {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.sweep = sweep;
      shader.uniforms.cameraDepth = cameraDepth;
      shader.uniforms.blockers = { value: occluders };
      shader.fragmentShader =
        'uniform vec4 sweep; uniform float cameraDepth; uniform vec4 blockers[' +
        blockers.length +
        '];\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        float exposure = mix(0.28, 1.0, smoothstep(-3.5, 2.1, cameraDepth - vViewPosition.z));
        for (int i=0; i<${blockers.length}; i++) {
          vec3 delta=blockers[i].xyz + vViewPosition;
          float d2=dot(delta,delta) + 0.001;
          float r=blockers[i].w;
          float coverage = min(1.0, r*r/d2);
          float facing = smoothstep(-0.38,0.88,dot(normal,delta)*inversesqrt(d2));
          exposure *= 1.0 - 0.8 * coverage * facing;
        }
        outgoingLight *= exposure;
        // Plot the profile of each piece in blue before exposing its finish.
        if (sweep.z < 1.0) {
          vec2 uv=gl_FragCoord.xy/sweep.xy;
          float offset=0.047*sin(uv.y*11.+sweep.w)+.085*(1.-uv.y);
          float front=sweep.z*1.4-uv.x-offset-.09;
          float contour=pow(1.-abs(normal.z),2.);
          float lines=smoothstep(.79,1.,cos(uv.y*174.+uv.x*22.));
          vec3 draft=vec3(.045,.11,.65)*(.35+contour+lines*.55);
          outgoingLight=mix(draft,outgoingLight,smoothstep(-.11,.09,front));
          outgoingLight+=vec3(.15,.24,.55)*exp(-120.*abs(front));
        }
        #include <opaque_fragment>
        float grain = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
        gl_FragColor.rgb *= 1.0+grain*.063;
      `,
        );
    };
  });
  return (camera: T.Camera, canvas: HTMLCanvasElement, build: number) => {
    sweep.value.set(canvas.width, canvas.height, build, phase);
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
  const porcelain = finish(0xe0e4ed, 0.28, 0.25);
  const silver = finish(0xc4d0e6, 0.6, 0.29);
  const carbon = finish(0x101219, 0.4, 0.34);
  const blue = finish(0x164aff, 0.21, 0.3);
  const white = finish(0xf9fbff, 0.08, 0.32);
  const navy = finish(0x070f63, 0.55, 0.34);
  const chrome = finish(0xdce2ed, 0.97, 0.16);
  const rubber = finish(0x191b23, 0.12, 0.51);
  const cobalt = finish(0x0015f7, 0.42, 0.27);
  const key = new T.Group();
  add(key, extrude(cross(0.92, 0.252, 0.12), 0.54, 0.08), cobalt);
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
    const logo = symbol(name, face, 0.05, 0.003);
    logo.scale.setScalar(square ? 0.77 : 0.913);
    logo.position.z = 0.237;
    g.add(logo);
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
  const dpad = pad(cobalt, carbon, navy, navy);
  const analog = stick(rubber, carbon, chrome, cobalt);
  return [
    // Front row
    place(
      symbol('Playstation', porcelain, 0.245, 0.014),
      [-0.017, -0.02, 0.48],
      [-0.025, -0.042, 0.468],
      4.72,
      -0.2,
      -0.38,
      -0.14,
    ),
    place(dpad, [-0.379, 0.107, 0.476], [-0.264, 0.224, 0.394], 2.62, -0.32, -0.54, -0.47),
    place(
      badge('Rockstargames', porcelain, carbon, true),
      [0.348, 0.044, 0.35],
      [0.265, 0.19, 0.324],
      2.52,
      0.28,
      -0.41,
      -0.22,
    ),
    place(
      badge('Steam', carbon, porcelain),
      [0.145, 0.314, 0.293],
      [0.063, 0.399, 0.291],
      1.37,
      -0.38,
      -0.32,
      0.26,
    ),
    place(
      symbol('Fortnite', silver, 0.277, 0.017),
      [0.61, 0.045, 0.273],
      [0.32, -0.157, 0.254],
      1.1,
      -0.28,
      -0.44,
      -0.26,
    ),
    // Partially buried in the pile
    place(
      badge('Xbox', blue, white),
      [-0.235, -0.212, 0.356],
      [-0.23, -0.341, 0.324],
      0.54,
      0.34,
      0.3,
      0.29,
    ),
    place(
      symbol('Valorant', porcelain, 0.26, 0.012),
      [0.158, -0.257, 0.335],
      [0.131, -0.346, 0.307],
      0.15,
      -0.26,
      0.42,
      0.18,
    ),
    place(
      symbol('Leagueoflegends', porcelain, 0.216, 0.004),
      [-0.369, 0.327, 0.219],
      [-0.208, 0.44, 0.205],
      0.44,
      0.24,
      0.32,
      0.24,
    ),
    place(analog, [-0.532, -0.195, 0.396], [-0.34, -0.073, 0.31], -0.64, -1.04, -0.42, -0.18),
    place(analog.clone(), [0.454, -0.218, 0.389], [0.288, -0.49, 0.287], -0.52, -0.61, 0.45, 0.44),
    place(
      symbol('Roblox', blue, 0.34, 0.025),
      [-0.609, 0.026, 0.254],
      [-0.053, -0.529, 0.24],
      -0.65,
      0.41,
      -0.61,
      -0.18,
    ),
    place(
      symbol('Nintendoswitch', silver, 0.24, 0.007),
      [0.427, 0.289, 0.267],
      [0.339, 0.418, 0.213],
      -0.42,
      0.36,
      -0.36,
      -0.19,
    ),
    place(ring(cobalt, 0.25), [-0.15, 0.386, 0.374], [-0.129, 0.309, 0.318], 0.19, -0.5, 0.82, -0.09),
    // Back layer peeking through the gaps and cropped by the stage
    place(
      pad(carbon, chrome, rubber, rubber),
      [0.005, 0.296, 0.565],
      [0.08, 0.215, 0.484],
      -2.34,
      -0.4,
      -0.41,
      0.61,
    ),
    place(
      pad(porcelain, carbon, silver, carbon),
      [-0.015, -0.349, 0.496],
      [0.043, -0.407, 0.454],
      -2.65,
      0.51,
      -0.33,
      0.48,
    ),
    place(key, [0.314, -0.316, 0.456], [0.179, -0.219, 0.422], -2.51, -0.41, 0.59, 0.76),
    place(ring(chrome, 0.236), [0.539, 0.135, 0.394], [0.315, 0.012, 0.315], -2.37, -0.73, 0.36, 0.29),
    place(dpad.clone(), [-0.382, -0.138, 0.512], [-0.258, -0.21, 0.394], -3.46, 0.4, 0.52, 0.27),
  ];
}
