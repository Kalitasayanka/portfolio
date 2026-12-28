import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type XYZ = [number, number, number];
export const tau = 2 * Math.PI;
export const blend = T.MathUtils.lerp;
export const soft = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b);
export const bell = (x: number) => Math.exp(-x * x);
export const power = (x: number, e: number) => Math.sign(x) * Math.pow(Math.abs(x), e);

// Hermite profiles keep the loft tangent continuous between measured cross sections.
export function profile(points: number[][], t: number, col = 1) {
  let k = 0;
  while (k < points.length - 2 && points[k + 1][0] < t) k++;
  const a = points[k],
    b = points[k + 1],
    p = points[Math.max(k - 1, 0)],
    q = points[Math.min(k + 2, points.length - 1)];
  const d = b[0] - a[0],
    x = T.MathUtils.clamp((t - a[0]) / d, 0, 1);
  const m = ((b[col] - p[col]) * d) / (b[0] - p[0]),
    n = ((q[col] - a[col]) * d) / (q[0] - a[0]);
  return blend(a[col], b[col], x * x * (3 - 2 * x)) + x * (1 - x) * (m * (1 - x) - n * x);
}

// Weld the normals at the UV seam without forcing the texture to wrap backwards.
export function loft(
  sides: number,
  rows: number,
  sample: (t: number, a: number) => [number, number, number, number?],
  repeat = 1,
) {
  const count = (sides + 1) * (rows + 1),
    positions = new Float32Array(count * 3),
    colors = new Float32Array(count * 3),
    uv = new Float32Array(count * 2);
  const faces = new Uint16Array(6 * sides * rows);
  let f = 0;
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= sides; i++) {
      const k = j * (sides + 1) + i,
        t = j / rows,
        u = i / sides;
      const [x, y, z, shade = 1] = sample(t, u * tau);
      positions.set([x, y, z], k * 3);
      colors.fill(shade, k * 3, k * 3 + 3);
      uv[k * 2] = u * repeat;
      uv[k * 2 + 1] = t * repeat;
      if (i < sides && j < rows) {
        const b = k + sides + 1;
        faces[f++] = k;
        faces[f++] = b;
        faces[f++] = k + 1;
        faces[f++] = k + 1;
        faces[f++] = b;
        faces[f++] = b + 1;
      }
    }
  const g = new T.BufferGeometry();
  g.setIndex(new T.BufferAttribute(faces, 1));
  g.setAttribute('position', new T.BufferAttribute(positions, 3));
  g.setAttribute('color', new T.BufferAttribute(colors, 3));
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  g.userData.grid = { sides, rows };
  g.computeVertexNormals();
  const norm = g.attributes.normal,
    n = new T.Vector3(),
    tmp = new T.Vector3();
  for (let k = 0; k < count; k += sides + 1) {
    n.fromBufferAttribute(norm, k)
      .add(tmp.fromBufferAttribute(norm, k + sides))
      .normalize();
    norm.setXYZ(k, n.x, n.y, n.z);
    norm.setXYZ(k + sides, n.x, n.y, n.z);
  }
  return g;
}

// Fine woven relief is filtered with mipmaps, so it fades out on the distant flight.
export function weave() {
  const size = 256,
    bytes = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const u = (tau * i) / size,
        v = (tau * j) / size;
      // Ripstop grid over a low frequency bias of oblique, irregular creases.
      const a = 10 * u + 2 * Math.sin(3 * v) + 1.9 * Math.cos(4 * u + 2 * v);
      const b = 13 * v + 2 * Math.cos(3 * u - v) + 0.65 * Math.sin(8 * u);
      const weaveX = Math.cos(64 * u) * Math.sin(64 * v),
        weaveY = Math.sin(64 * u) * Math.cos(64 * v);
      const nx =
        0.2 * weaveX +
        0.075 * Math.sin(a) +
        0.045 * Math.sin(b + u * 16) +
        0.055 * Math.sin(27 * v + u * 7) +
        0.08 * Math.sin(121 * i + 31 * j);
      const ny =
        0.2 * weaveY +
        0.065 * Math.cos(b) +
        0.048 * Math.sin(a + v * 13) +
        0.046 * Math.sin(18 * u - v * 7) +
        0.072 * Math.cos(43 * i + 97 * j);
      const o = 4 * (j * size + i);
      bytes[o] = 128 + 126 * nx;
      bytes[o + 1] = 128 + 126 * ny;
      bytes[o + 2] = 250;
      bytes[o + 3] = 255;
    }
  const map = new T.DataTexture(bytes, size, size, T.RGBAFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// Pack a second index range for distant shots. Both resolutions share
// vertex data, skinning, normals and the same rest pose.
export function detailRange(g: T.BufferGeometry, parts = [g]) {
  const base = g.index!;
  const far: number[] = [];
  const shadow: number[] = [];
  let offset = 0;
  for (const p of parts) {
    const grid = p.userData.grid;
    const shape = p instanceof T.SphereGeometry ? p.parameters : null;
    const sides = grid?.sides ?? shape?.widthSegments,
      rows = grid?.rows ?? shape?.heightSegments;
    if (sides && rows) {
      // The depth map needs a silhouette, not the full fabric tessellation.
      // Preserve the original winding for both lofts and Three's spheres.
      const sample = (out: number[], step: number) => {
        for (let j = 0; j < rows; j += step)
          for (let i = 0; i < sides; i += step) {
            const a = offset + j * (sides + 1) + i,
              b = offset + Math.min(j + step, rows) * (sides + 1) + i,
              dx = Math.min(sides - i, step);
            if (shape) out.push(a + dx, a, b, b, b + dx, a + dx);
            else out.push(a, b, a + dx, a + dx, b, b + dx);
          }
      };
      sample(far, sides >= 60 ? 5 : 3);
      sample(shadow, sides >= 60 ? 3 : 2);
    } else {
      const original = p.index!;
      for (let i = 0; i < original.count; i++) shadow.push(original.getX(i) + offset);
      p.computeBoundingSphere();
      if (p.boundingSphere!.radius > 0.162 && !(p instanceof T.TubeGeometry)) {
        const index = p.index!;
        for (let i = 0; i < index.count; i++) far.push(index.getX(i) + offset);
      }
    }
    offset += p.attributes.position.count;
  }
  const packed =
    g.attributes.position.count > 65535
      ? new Uint32Array(base.count + far.length + shadow.length)
      : new Uint16Array(base.count + far.length + shadow.length);
  packed.set(base.array);
  packed.set(far, base.count);
  packed.set(shadow, base.count + far.length);
  g.userData.shadowCount = shadow.length;
  g.userData.farCount = far.length;
  g.setIndex(new T.BufferAttribute(packed, 1));
  g.setDrawRange(0, base.count);
  g.userData.nearCount = base.count;
  return g;
}
export function tailor(mobile: boolean) {
  const parts = new Map<T.Material, T.BufferGeometry[]>();
  function put(g: T.BufferGeometry, m: T.Material, xyz: XYZ = [0, 0, 0], angles?: XYZ) {
    if (angles) g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...angles)));
    g.translate(...xyz);
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    if (!g.attributes.color)
      g.setAttribute(
        'color',
        new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3),
      );
    if (!parts.has(m)) parts.set(m, []);
    parts.get(m)!.push(g);
  }
  function box(p: XYZ, d: XYZ, r: number, m: T.Material, angles?: XYZ) {
    put(new RoundedBoxGeometry(...d, r > 0.05 ? (mobile ? 3 : 5) : 1, r), m, p, angles);
  }
  function oval(p: XYZ, d: XYZ, m: T.Material, n = mobile ? 32 : 48) {
    put(new T.SphereGeometry(1, n, Math.ceil(n * 0.68)).scale(...d), m, p);
  }
  function disc(p: XYZ, r: number, h: number, m: T.Material, angles: XYZ = [0, 0, 0]) {
    put(new T.CylinderGeometry(r, r, h, r > 0.21 ? (mobile ? 60 : 88) : 32), m, p, angles);
  }
  function cord(points: XYZ[], r: number, m: T.Material, closed = false) {
    const path = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
      closed,
    );
    put(
      new T.TubeGeometry(
        path,
        Math.max(10, points.length * (closed ? 2 : 5)),
        r,
        mobile ? 6 : 8,
        closed,
      ),
      m,
    );
  }
  function finish(target: T.Object3D) {
    for (const [material, list] of parts) {
      const geometry = detailRange(mergeGeometries(list), list);
      target.add(new T.Mesh(geometry, material));
      for (const g of list) g.dispose();
    }
    parts.clear();
  }
  return { put, box, oval, disc, cord, finish };
}

// A single fabric shell spans each upper and lower limb. Skin weights roll
// across the hinge so the outside stretches and the inside gathers on flexion.
export function limb(
  parent: T.Group,
  side: number,
  leg: boolean,
  material: T.Material,
  mobile: boolean,
) {
  const anchor = new T.Group(),
    upper = new T.Bone(),
    lower = new T.Bone(),
    end = new T.Group();
  anchor.name = (side < 0 ? 'Right ' : 'Left ') + (leg ? 'leg' : 'arm');
  const length = leg ? 2.31 : 1.56,
    hinge = leg ? 1.19 : 0.825;
  anchor.position.set(side * (leg ? 0.316 : 0.652), leg ? -0.66 : 0.822, 0);
  const radius = leg
    ? [
        [0, 0.19],
        [0.075, 0.333],
        [0.23, 0.322],
        [0.43, 0.278],
        [0.5, 0.267],
        [0.58, 0.272],
        [0.73, 0.265],
        [0.87, 0.236],
        [1, 0.215],
      ]
    : [
        [0, 0.03],
        [0.065, 0.202],
        [0.145, 0.25],
        [0.27, 0.243],
        [0.46, 0.222],
        [0.55, 0.206],
        [0.68, 0.223],
        [0.82, 0.212],
        [0.97, 0.166],
        [1, 0.151],
      ];
  const cap = leg ? 0.105 : 0.222;
  const geometry = loft(
    mobile ? 42 : 64,
    mobile ? 72 : 112,
    (t, a) => {
      const along = t * (length + cap) - cap;
      const joint = bell((along - hinge) / 0.27);
      const seam = bell((t - (leg ? 0.534 : 0.238)) / 0.009) + bell((t - 0.874) / 0.009);
      const phi =
        t * (leg ? 63 : 47) +
        2.1 * Math.cos(2 * a + 5 * t) +
        0.9 * Math.sin(3 * a - 7 * t) +
        side * 1.5;
      const crinkle =
        Math.sin(phi) +
        0.42 * Math.sin(2.1 * phi + Math.cos(a * 3)) +
        0.32 * Math.cos(a * 9 + 24 * t) +
        0.27 * Math.sin(13 * a + 12 * t + 2 * Math.cos(25 * t));
      const strength =
        (0.022 + 0.041 * joint + 0.025 * bell((t - 0.86) / 0.11)) * soft(0.02, 0.16, t);
      const pipe = bell(Math.sin(a + side * 0.21) * 13);
      const r =
        profile(radius, t) *
        (1 + strength * crinkle + 0.016 * Math.cos(6 * a + 5 * t) + 0.027 * seam + 0.014 * pipe);
      const occlusion =
        (0.91 + strength * crinkle * 2.7 - 0.1 * seam - 0.09 * pipe) *
        (leg ? 0.62 + 0.38 * soft(0.04, 0.155, t) : 0.69 + 0.31 * soft(0.03, 0.23, t));
      return [r * Math.sin(a), -along, r * Math.cos(a) * (leg ? 1.13 : 1.015), occlusion];
    },
    leg ? 3.75 : 2.9,
  );
  const p = geometry.attributes.position;
  const idx = new Uint16Array(p.count * 4),
    weights = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const weight = soft(hinge - 0.245, hinge + 0.245, -p.getY(i));
    idx[i * 4 + 1] = 1;
    weights[i * 4] = 1 - weight;
    weights[i * 4 + 1] = weight;
  }
  geometry.setAttribute('skinIndex', new T.BufferAttribute(idx, 4));
  geometry.setAttribute('skinWeight', new T.BufferAttribute(weights, 4));
  const mesh = new T.SkinnedMesh(detailRange(geometry), material);
  mesh.frustumCulled = false;
  mesh.add(upper);
  upper.add(lower);
  lower.position.y = -hinge;
  lower.add(end);
  end.position.y = hinge - length;
  mesh.bind(new T.Skeleton([upper, lower]));
  anchor.add(mesh);
  parent.add(anchor);
  return { upper, lower, end, mesh };
}
