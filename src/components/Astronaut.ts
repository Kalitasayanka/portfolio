import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type XYZ = [number, number, number];
const v = (a: XYZ) => new THREE.Vector3(...a);
const up = new THREE.Vector3(0, 1, 0);

// A small EVA rig. Rigid parts sharing a material are batched per joint.
export function buildAstronaut(mobile: boolean) {
  const root = new THREE.Group();
  const head = new THREE.Group();
  const reach = new THREE.Group();
  const reachForearm = new THREE.Group();
  const leftArm = new THREE.Group();
  const leftForearm = new THREE.Group();
  const leadLeg = new THREE.Group();
  const trailingLeg = new THREE.Group();
  const suit = new THREE.MeshStandardMaterial({ color: 0xe7ecf2, roughness: 0.75 });
  const shell = new THREE.MeshStandardMaterial({
    color: 0xf9faff,
    roughness: 0.27,
    metalness: 0.15,
  });
  const graphite = new THREE.MeshStandardMaterial({
    color: 0x131a29,
    roughness: 0.52,
    metalness: 0.26,
  });
  const steel = new THREE.MeshStandardMaterial({
    color: 0x8292a5,
    metalness: 0.89,
    roughness: 0.26,
  });
  const trim = new THREE.MeshStandardMaterial({ color: 0x8193a3, roughness: 0.45 });
  const light = new THREE.MeshBasicMaterial({ color: 0xc0f6ff });
  const copper = new THREE.MeshStandardMaterial({
    color: 0x677487,
    metalness: 0.9,
    roughness: 0.22,
  });
  const segments = mobile ? 16 : 28;
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  function put(
    geometry: THREE.BufferGeometry,
    mat: THREE.Material,
    at: XYZ,
    rotation?: THREE.Quaternion,
  ) {
    if (rotation) geometry.applyQuaternion(rotation);
    geometry.translate(...at);
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat)!.push(geometry);
  }
  function finish(target: THREE.Group) {
    for (const [mat, list] of parts) {
      const sources = list.map((g) => (g.index ? g.toNonIndexed() : g));
      const mesh = new THREE.Mesh(mergeGeometries(sources), mat);
      target.add(mesh);
      new Set([...sources, ...list]).forEach((g) => g.dispose());
    }
    parts.clear();
  }
  function box(pos: XYZ, size: XYZ, r: number, mat: THREE.Material) {
    put(new RoundedBoxGeometry(...size, 2, r), mat, pos);
  }
  function oval(pos: XYZ, r: XYZ, mat: THREE.Material, n = segments) {
    put(new THREE.SphereGeometry(1, n, Math.max(8, n * 0.66)).scale(...r), mat, pos);
  }
  // Each sleeve is a tapered cylinder with longitudinal creases and
  // compressed folds, densest where fabric collects against the cuff.
  function link(a: XYZ, b: XYZ, r: number, mat: THREE.Material, end = r, folds = false) {
    const delta = v(b).sub(v(a));
    const length = delta.length();
    const geo = new THREE.CylinderGeometry(end, r, length, segments, folds ? 38 : 1);
    if (folds) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = p.getY(i) / length + 0.5;
        const angle = Math.atan2(p.getZ(i), p.getX(i));
        const u = t * 31 + 1.5 * Math.cos(angle * 2 + 6 * t) + 0.7 * Math.cos(angle * 3);
        const k =
          1 +
          0.041 * Math.sin(u) +
          0.019 * Math.sin(u * 2.1) +
          0.023 * Math.cos(7 * angle + 3 * t) +
          0.065 * Math.sin(t * Math.PI);
        p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
      }
      geo.computeVertexNormals();
    }
    put(
      geo,
      mat,
      v(a).lerp(v(b), 0.5).toArray(),
      new THREE.Quaternion().setFromUnitVectors(up, delta.normalize()),
    );
  }
  function band(a: XYZ, b: XYZ, t: number, length: number, r: number, mat: THREE.Material) {
    link(
      v(a)
        .lerp(v(b), t - length / 2)
        .toArray(),
      v(a)
        .lerp(v(b), t + length / 2)
        .toArray(),
      r,
      mat,
    );
  }
  function hose(points: XYZ[], radius: number, mat: THREE.Material) {
    put(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(v)), 42, radius, 9, false),
      mat,
      [0, 0, 0],
    );
  }
  // Service pack, pressure garment, waist lock and chest console.
  box([0, 0.35, -0.6], [1.45, 1.97, 0.75], 0.17, graphite);
  box([0, 0.4, -0.72], [1.53, 1.8, 0.66], 0.14, shell);
  box([0, 0.33, -0.78], [1.57, 0.15, 0.68], 0.03, steel);
  box([-0.52, 1.41, -0.76], [0.19, 0.4, 0.19], 0.04, graphite);
  link([-0.52, 1.6, -0.76], [-0.52, 2.17, -0.76], 0.027, steel);
  oval([-0.52, 2.17, -0.76], [0.046, 0.046, 0.046], light);
  box([0, 0.34, 0], [1.35, 1.57, 1.02], 0.37, suit);
  oval([0, -0.43, 0], [0.703, 0.46, 0.54], suit);
  box([0, -0.28, 0], [1.41, 0.22, 1.1], 0.105, graphite);
  box([0, -0.27, 0.55], [0.46, 0.23, 0.096], 0.04, steel);
  box([0, -0.27, 0.611], [0.24, 0.09, 0.04], 0.014, trim);
  for (const s of [-1, 1]) {
    box([s * 0.48, 0.45, 0.452], [0.135, 1.05, 0.105], 0.03, graphite);
    box([s * 0.48, 0.68, 0.514], [0.145, 0.24, 0.06], 0.022, steel);
    box([s * 0.48, 0.69, 0.548], [0.1, 0.105, 0.03], 0.008, graphite);
    link([s * 0.46, 0.03, 0.45], [s * 0.46, 0.03, 0.64], 0.113, steel);
    link([s * 0.46, 0.03, 0.635], [s * 0.46, 0.03, 0.69], 0.086, graphite);
    hose(
      [
        [s * 0.46, 0.03, 0.69],
        [s * 0.62, -0.24, 0.83],
        [s * 0.96, -0.43, 0.25],
        [s * 0.93, -0.24, -0.59],
        [s * 0.68, 0.12, -0.67],
      ],
      0.058,
      graphite,
    );
  }
  box([0, 0.49, 0.52], [0.8, 0.61, 0.22], 0.09, shell);
  box([0, 0.51, 0.637], [0.68, 0.41, 0.053], 0.04, graphite);
  box([-0.078, 0.55, 0.67], [0.412, 0.162, 0.03], 0.018, steel);
  for (let j = 0; j < 5; j++)
    box([-0.23 + j * 0.073, 0.55, 0.69], [0.042, 0.081, 0.014], 0.005, light);
  for (let j = 0; j < 3; j++)
    box([-0.195 + j * 0.19, 0.388, 0.677], [0.119, 0.055, 0.037], 0.01, j === 2 ? trim : steel);
  link([0.229, 0.55, 0.65], [0.229, 0.55, 0.714], 0.063, trim);
  link([0, 0.95, 0], [0, 1.17, 0], 0.61, graphite);
  link([0, 1.07, 0], [0, 1.14, 0], 0.645, steel);
  link([0, 1.14, 0], [0, 1.19, 0], 0.61, trim);

  function upperArm(s: number) {
    const a: XYZ = [s * 0.755, 0.765, 0];
    const b: XYZ = [s * 1.34, 0.24, 0.16];
    // Shoulder joint and pressure seal.
    link([a[0], a[1], 0.305], [a[0], a[1], 0.38], 0.13, graphite);
    link([a[0], a[1], 0.38], [a[0], a[1], 0.39], 0.089, steel);
    link([a[0], a[1], 0.39], [a[0], a[1], 0.4], 0.052, trim);
    oval(a, [0.335, 0.363, 0.37], shell);
    link(a, b, 0.29, suit, 0.252, true);
    band(a, b, 0.25, 0.105, 0.336, graphite);
    band(a, b, 0.35, 0.065, 0.328, steel);
    band(a, b, 0.53, 0.122, 0.321, trim);
    oval(b, [0.266, 0.267, 0.273], graphite);
  }

  function forearm(s: number) {
    const b: XYZ = [s * 1.34, 0.24, 0.16];
    const c: XYZ = [s * 1.82, 0.44, 0.52];
    link(b, c, 0.26, suit, 0.203, true);
    band(b, c, 0.16, 0.086, 0.277, steel);
    band(b, c, 0.84, 0.155, 0.234, graphite);
    band(b, c, 0.93, 0.064, 0.23, trim);
    band(b, c, 1, 0.075, 0.21, steel);
    const palm: XYZ = [c[0] + s * 0.146, c[1] + 0.015, c[2] + 0.042];
    oval(palm, [0.205, 0.127, 0.194], suit);
    for (let i = 0; i < 4; i++) {
      const start: XYZ = [palm[0] + s * 0.107, palm[1] - 0.008, palm[2] + (i - 1.5) * 0.081];
      const mid: XYZ = [
        start[0] + s * (0.134 - 0.016 * Math.abs(i - 1)),
        start[1] + 0.022,
        start[2] + 0.016,
      ];
      const tip: XYZ = [mid[0] + s * 0.074, mid[1] + 0.056, mid[2] + 0.052];
      link(start, mid, 0.047, suit);
      oval(mid, [0.049, 0.049, 0.049], suit, 10);
      link(mid, tip, 0.046, graphite, 0.039);
      oval(tip, [0.039, 0.039, 0.039], graphite, 10);
    }
    const thumb: XYZ = [palm[0] + s * 0.022, palm[1] + 0.095, palm[2] + 0.195];
    link(palm, thumb, 0.079, suit, 0.06);
    oval(thumb, [0.062, 0.061, 0.065], graphite, 10);
  }

  function leg(s: number) {
    const hip: XYZ = [s * 0.355, -0.53, 0];
    const knee: XYZ = s === 1 ? [0.86, -1.11, 0.98] : [-0.64, -1.68, 0.32];
    const ankle: XYZ = s === 1 ? [0.72, -2.18, 0.57] : [-1.1, -2.5, -0.23];
    link(hip, knee, 0.347, suit, 0.316, true);
    band(hip, knee, 0.28, 0.09, 0.379, graphite);
    band(hip, knee, 0.37, 0.044, 0.39, steel);
    oval(knee, [0.336, 0.336, 0.325], graphite);
    box([knee[0], knee[1], knee[2] + 0.206], [0.535, 0.54, 0.275], 0.118, shell);
    for (const dir of [-1, 1])
      box([knee[0] + dir * 0.133, knee[1], knee[2] + 0.34], [0.032, 0.262, 0.031], 0.012, steel);
    link(knee, ankle, 0.309, suit, 0.255, true);
    band(knee, ankle, 0.56, 0.093, 0.32, trim);
    band(knee, ankle, 0.78, 0.15, 0.315, graphite);
    band(knee, ankle, 0.9, 0.079, 0.305, steel);
    const [x, y, z] = ankle;
    box([x, y - 0.082, z + 0.133], [0.587, 0.486, 0.91], 0.14, shell);
    box([x, y - 0.266, z + 0.146], [0.61, 0.18, 0.94], 0.071, graphite);
    box([x, y - 0.126, z + 0.578], [0.36, 0.064, 0.032], 0.015, steel);
    box([x, y + 0.103, z + 0.407], [0.295, 0.068, 0.104], 0.019, graphite);
    for (let j = -2; j <= 2; j++)
      box([x, y - 0.35, z + 0.146 + j * 0.16], [0.56, 0.049, 0.09], 0.017, graphite);
  }
  finish(root);
  // Multi-joint shoulder + elbow hierarchy so every limb moves smoothly like an articulated puppet.
  for (const side of [-1, 1]) {
    const a: XYZ = [side * 0.755, 0.765, 0];
    const b: XYZ = [side * 1.34, 0.24, 0.16];
    const shoulder = side > 0 ? reach : leftArm;
    const elbow = side > 0 ? reachForearm : leftForearm;
    upperArm(side);
    finish(shoulder);
    shoulder.position.set(...a);
    for (const part of shoulder.children) part.position.sub(shoulder.position);
    forearm(side);
    finish(elbow);
    elbow.position.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const elbowPivot = v(b);
    for (const part of elbow.children) part.position.sub(elbowPivot);
    shoulder.add(elbow);
  }
  for (const side of [-1, 1]) {
    const hip: XYZ = [side * 0.355, -0.53, 0];
    const legJoint = side > 0 ? leadLeg : trailingLeg;
    leg(side);
    finish(legJoint);
    legJoint.position.set(...hip);
    for (const part of legJoint.children) part.position.sub(legJoint.position);
  }
  root.add(head, reach, leftArm, leadLeg, trailingLeg);
  head.position.set(0, 1.68, 0);
  oval([0, 0, 0], [0.826, 0.84, 0.805], shell, 48);
  oval([0, -0.032, 0.295], [0.754, 0.672, 0.645], graphite, 48);
  oval([0, -0.033, 0.359], [0.729, 0.644, 0.617], copper, 48);
  for (const s of [-1, 1]) {
    link([s * 0.722, 0.003, 0], [s * 0.83, 0.003, 0], 0.277, graphite);
    link([s * 0.817, 0.003, 0], [s * 0.88, 0.003, 0], 0.233, shell);
    link([s * 0.874, 0.003, 0], [s * 0.895, 0.003, 0], 0.154, steel);
    link([s * 0.891, 0.003, 0], [s * 0.901, 0.003, 0], 0.094, graphite);
    box([s * 0.507, 0.532, 0.443], [0.268, 0.152, 0.167], 0.046, graphite);
    box([s * 0.507, 0.532, 0.531], [0.207, 0.076, 0.035], 0.015, light);
  }
  finish(head);
  const visor = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 n;
      varying vec3 eye;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 n;
      varying vec3 eye;
      void main(){
        vec3 N=normalize(n),V=normalize(eye),r=reflect(-V,N);
        float f=pow(1.-max(0.,dot(N,V)),3.);
        float h=r.y+.15*r.x+.28+.10*r.x*r.x;
        vec3 c=mix(vec3(.012,.022,.046),vec3(.002,.004,.009),smoothstep(.0,.8,h));
        c+=vec3(.017,.069,.18)*exp(-abs(h)*6.);
        c+=vec3(.52,.81,1.46)*exp(-abs(h)*65.);
        float clouds=sin(17.*r.x+sin(39.*r.y))*.16+sin(dot(r.xy,vec2(92.,34.)))*.06+cos(23.*r.y+sin(40.*r.x))*.09;
        c+=vec3(.012,.045,.09)*smoothstep(0.,.19,-h)*(.35+clouds);
        c+=vec3(.1,.35,.82)*pow(max(0.,dot(r,normalize(vec3(-.88,.1,.42)))),18.);
        float sun=max(dot(r,normalize(vec3(.71,-.25,.72))),0.);
        c+=vec3(1.,.79,.41)*(pow(sun,60.)*.84+pow(sun,680.)*12.);
        c+=vec3(.65,.79,1.)*smoothstep(.92,.99,r.y)*.65;
        c+=vec3(.25,.42,.65)*f;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 36), visor);
  dome.scale.set(0.711, 0.618, 0.599);
  dome.position.set(0, -0.036, 0.402);
  head.add(dome);
  function update(
    t: number,
    x: number,
    y: number,
    soar: number,
    spread: number,
    crouch: number,
    stand: number,
    wave: number,
  ) {
    const hover = Math.max(0, 1 - soar - spread - crouch - stand);

    // Head: horizon hover -> look ahead into dive -> bow into crunch -> upbeat wave glance.
    head.rotation.set(
      0.03 * hover - 0.32 * soar + 0.36 * crouch - y * 0.18 + Math.sin(t * 1.1) * 0.04,
      x * (0.28 + 0.1 * hover) + Math.sin(t * 0.65) * 0.06,
      -x * 0.07 + Math.sin(t * 0.88) * 0.045 - wave * Math.sin(t * 3.1) * 0.055,
    );

    const floatR = Math.sin(t * 1.35) * 0.12;
    const floatL = Math.sin(t * 1.35 + Math.PI * 0.72) * 0.12;
    const swim = Math.sin(t * 2.4) * 0.22 * soar;

    // Viewer's RIGHT arm (+X, `reach`): rests comfortably down at hip in stance, throws wide/high on shatter.
    reach.rotation.set(
      -0.06 * y + Math.cos(t * 1.08) * 0.06 - 0.65 * soar + 0.55 * crouch,
      -0.1 + 0.28 * soar + 0.55 * crouch + 0.08 * x,
      floatR * hover + swim - 0.38 * hover + 0.95 * spread - 0.72 * crouch - 1.06 * stand,
    );

    // Viewer's LEFT arm (-X, `leftArm`): rests down in stand, throws wide in shatter, lifts high overhead to wave!
    leftArm.rotation.set(
      -0.06 * y + Math.sin(t * 1.15) * 0.06 - 0.55 * soar + 0.55 * crouch - 0.24 * wave,
      0.1 - 0.28 * soar - 0.55 * crouch + 0.08 * x - 0.12 * wave,
      -floatL * hover - swim + 0.38 * hover - 0.95 * spread + 0.72 * crouch + 1.06 * stand - 2.68 * wave,
    );

    // Forearms follow shoulders naturally + bend inward on crouch + energetic overhead wave.
    reachForearm.rotation.set(
      -0.1 - 0.3 * soar - 0.55 * crouch + Math.sin(t * 1.35 - 0.8) * 0.1,
      -0.7 * crouch,
      Math.sin(t * 1.35 - 0.75) * 0.15 - 0.22 * stand,
    );
    leftForearm.rotation.set(
      -0.1 - 0.3 * soar - 0.55 * crouch + Math.cos(t * 1.35 - 0.75) * 0.1 + 0.15 * wave,
      0.7 * crouch,
      -Math.sin(t * 1.35 - 0.7) * 0.15 - wave * (0.28 + Math.sin(t * 6.8) * 0.34),
    );

    // Legs: relaxed drift -> streamlined tunnel kick -> tucked crouch -> clean upright stance.
    const kickA = Math.sin(t * (1.35 + 1.5 * soar)) * (0.14 + 0.2 * soar);
    const kickB = Math.sin(t * (1.35 + 1.5 * soar) + Math.PI * 0.9) * (0.14 + 0.22 * soar);
    leadLeg.rotation.set(
      kickA * (1 - stand * 0.7) + 0.42 * soar - 0.44 * crouch + 0.38 * stand + 0.04 * y,
      0.08 * soar,
      0.03 + 0.16 * stand + Math.cos(t * 0.9) * 0.04 * (1 - stand),
    );
    trailingLeg.rotation.set(
      kickB * (1 - stand * 0.7) + 0.56 * soar - 0.36 * crouch - 0.08 * stand - 0.04 * y,
      -0.08 * soar,
      -0.03 - 0.12 * stand - Math.cos(t * 0.9) * 0.04 * (1 - stand),
    );
  }
  return { root, update };
}

// A distant curved limb behind the suit. Screen-space shading keeps the
// atmosphere soft without another texture download or postprocessing pass.
export function buildHorizon() {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    uniforms: { opacity: { value: 1 }, aspect: { value: 1 }, offset: { value: 0 } },
    vertexShader: `varying vec2 point;
    void main(){point=position.xy;gl_Position=vec4(position.xy,.999,1.);}`,
    fragmentShader: `
    varying vec2 point;
    uniform float opacity,aspect,offset;
    float hash(vec2 p){
      vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
      v+=dot(v,v.yzx+33.33);
      return fract((v.x+v.y)*v.z);
    }
    float noise(vec2 p){
      vec2 a=floor(p),b=fract(p);
      b=b*b*(3.-2.*b);
      return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);
    }
    void main(){
      vec2 p=point*vec2(aspect,1.);
      float portrait=1.-smoothstep(.9,1.1,aspect);
      p.y+=offset-portrait*.47;
      float h=length(p-vec2(-.78,-5.45))-5.32;
      float sun=exp(-pow(abs(p.x+.65*aspect),2.)*1.35);
      float a=exp(-abs(h)*9.);
      float atmosphere=exp(-abs(h)*2.7);
      vec3 c=vec3(.004,.017,.089)*atmosphere;
      c+=vec3(.013,.096,.55)*a;
      c+=vec3(.046,.33,1.25)*exp(-abs(h)*37.);
      c+=vec3(.8,1.36,2.)*exp(-abs(h)*168.);
      if(h<0.){
        vec2 uv=vec2(atan(p.x+.78,p.y+5.45)*26.,sqrt(-h)*12.);
        float n=noise(uv)*.5+noise(uv*3.1)*.26+noise(uv*7.2)*.16+noise(uv*19.)*.08;
        c+=smoothstep(.33,.83,n)*vec3(.072,.205,.48)*exp(h*2.9);
      }
      c*=.28+.95*sun;
      c+=vec3(.08,.16,.48)*exp(-length(p-vec2(-.45*aspect,.2))*3.);
      gl_FragColor=vec4(c,opacity*clamp(atmosphere*2.+.065,0.,1.));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}
