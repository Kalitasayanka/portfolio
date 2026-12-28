import * as T from 'three';
import { randomStream } from '../utils/seed';

// A bank of repeating trusses. Each bay has its own angle, but all bars and
// illuminated strips are instanced so the whole run takes just three draws.
export function corridor() {
  const root = new T.Group();
  const steel = new T.MeshStandardMaterial({
    color: 0x706077,
    metalness: 0.83,
    roughness: 0.24,
    envMapIntensity: 1.14,
    transparent: true,
    depthWrite: true,
  });
  const lights = new T.MeshBasicMaterial({ color: 0xefe1ff, transparent: true });
  const white = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true });
  const maxBays = 26;
  const section = 4.2;
  const random = randomStream(12);
  const twist = Math.PI / (21 + 6 * random());
  const geometry = new T.BoxGeometry();
  const countAtBay: number[][] = [[0, 0, 0]];
  function layer(material: T.Material, perSide: number) {
    const mesh = new T.InstancedMesh(geometry, material, maxBays * 8 * perSide);
    mesh.count = 0;
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  }
  const beams = layer(steel, 5),
    lines = layer(lights, 2),
    diodes = layer(white, 1);
  const layers = [beams, lines, diodes];
  const zAxis = new T.Vector3(0, 0, 1);
  function strut(
    items: T.InstancedMesh,
    a: T.Vector3,
    b: T.Vector3,
    width: number,
    thickness = width,
  ) {
    const direction = b.clone().sub(a);
    const size = new T.Vector3(width, thickness, direction.length());
    const mid = a.clone().lerp(b, 0.5);
    const q = new T.Quaternion().setFromUnitVectors(zAxis, direction.normalize());
    items.setMatrixAt(items.count++, new T.Matrix4().compose(mid, q, size));
  }
  const at = (i: number, bay: number, radius: number, z = 0) => {
    const angle = (i * Math.PI) / 4 + Math.PI / 8 + bay * twist;
    return new T.Vector3(
      Math.cos(angle) * radius,
      Math.sin(angle) * radius,
      12 - bay * section + z,
    );
  };
  function buildBay(j: number) {
    for (let i = 0; i < 8; i++) {
      const a = at(i, j, 5.8),
        b = at(i + 1, j, 5.8),
        c = at(i, j + 1, 5.8);
      strut(beams, a, b, 0.19, 0.23);
      strut(beams, a, c, 0.23, 0.23);
      strut(beams, b, c, 0.072);
      strut(beams, at(i, j, 5.63, -0.37), at(i + 1, j, 5.63, -0.37), 0.064);
      strut(beams, at(i, j, 5.55), at(i, j, 6.22), 0.39, 0.46);
      const edge = at(i, j, 5.47),
        next = at(i + 1, j, 5.47);
      strut(diodes, edge, edge.clone().lerp(next, 0.051), 0.066);
      if (random() < 0.36) {
        strut(lines, edge.clone().lerp(next, 0.11), edge.clone().lerp(next, 0.77), 0.044, 0.077);
        strut(lines, at(i, j, 5.57, -0.31), at(i, j + 1, 5.57, 0.31), 0.068);
      }
    }
  }
  // Generate only the bays reached by the camera. On the way back, shorten
  // the active instance ranges instead of throwing the matrices away.
  let shown = 0;
  function extend(n: number) {
    if (n === shown) return;
    shown = n;
    if (n >= countAtBay.length) {
      layers.forEach((mesh, i) => (mesh.count = countAtBay[countAtBay.length - 1][i]));
      while (countAtBay.length <= n) {
        buildBay(countAtBay.length - 1);
        countAtBay.push(layers.map((mesh) => mesh.count));
      }
      layers.forEach((mesh) => (mesh.instanceMatrix.needsUpdate = true));
    }
    layers.forEach((mesh, i) => (mesh.count = countAtBay[n][i]));
  }
  const lilac = new T.Color(0xf64a8a);
  const aqua = new T.Color(0x6de8ff);
  const purple = new T.Color(0xfc315a);
  const lamp = new T.PointLight(0xffaabd, 40, 26, 1.7);
  // Keep the point light registered across scene cuts to reuse one shader variant.
  lamp.intensity = 0;
  return {
    lamp,
    root,
    update(progress: number, time: number, fade: number, drive: number, swirl: number) {
      root.visible = fade > 0.005;
      if (!root.visible) {
        lamp.intensity = 0;
        return;
      }
      extend(Math.min(maxBays, 4 + Math.floor(Math.max(0, progress - 0.105) * 89)));
      const travel = progress * 183 + time * 6;
      // Rotate by exactly one bay's twist at the repeat boundary.
      root.position.z = travel % section;
      root.rotation.z =
        Math.sin(progress * 8.6) * 1.06 + time * 0.18 + Math.floor(travel / section) * twist;
      lights.color
        .copy(lilac)
        .lerp(aqua, swirl)
        .lerp(purple, drive)
        .multiplyScalar(1.26 + drive * 0.26);
      white.color.setScalar(2.25);
      lights.opacity = fade;
      white.opacity = fade;
      steel.opacity = fade;
      lamp.color.copy(lights.color);
      lamp.intensity = fade * (23 + 11 * Math.sin(time * 2));
      lamp.position
        .set(1.5 * Math.sin(time), 1.8 * Math.cos(time), -5)
        .applyQuaternion(root.quaternion);
    },
  };
}
