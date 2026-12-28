import * as THREE from 'three';
import { buildHelmet } from './Helmet';
import { bell, blend, limb, loft, profile, soft, tailor, weave, type XYZ } from './SuitGeometry';

export function buildAstronaut(mobile: boolean) {
  const root = new THREE.Group(),
    spine = new THREE.Group();
  root.add(spine);
  spine.name = 'Pressure suit';
  const map = weave();
  const cloth = new THREE.MeshStandardMaterial({
    color: 0xdee4eb,
    roughness: 0.78,
    vertexColors: true,
    normalMap: map,
    normalScale: new THREE.Vector2(0.81, 0.81),
  });
  const webbing = new THREE.MeshStandardMaterial({
    color: 0xc2cad0,
    roughness: 0.82,
    normalMap: map,
    normalScale: new THREE.Vector2(0.38, 0.38),
  });
  const shell = new THREE.MeshStandardMaterial({
    color: 0xf5f6f8,
    roughness: 0.46,
    metalness: 0.07,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: 0x151820,
    roughness: 0.45,
    metalness: 0.18,
  });
  const metal = new THREE.MeshStandardMaterial({
    color: 0x9aa3ae,
    roughness: 0.3,
    metalness: 0.78,
  });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x69717c, roughness: 0.83 });
  const { box, oval, disc, cord, finish, put } = tailor(mobile);
  const front: XYZ = [Math.PI / 2, 0, 0];
  const chest = [
    [0, 0.367, 0.323],
    [0.054, 0.586, 0.395],
    [0.14, 0.678, 0.45],
    [0.28, 0.675, 0.465],
    [0.406, 0.65, 0.46],
    [0.55, 0.57, 0.409],
    [0.675, 0.55, 0.395],
    [0.77, 0.6, 0.42],
    [0.862, 0.621, 0.43],
    [0.96, 0.46, 0.36],
    [1, 0.22, 0.28],
  ];
  put(
    loft(
      mobile ? 72 : 104,
      mobile ? 90 : 136,
      (t, a) => {
        const x = Math.sin(a),
          z = Math.cos(a);
        const curve = (x ** 2 * x ** 2 + z ** 2 * z ** 2) ** -0.104;
        const ripple =
          Math.sin(43 * t + 2.6 * Math.cos(a * 3 + t * 7) + 0.6 * Math.sin(8 * a)) +
          Math.cos(79 * t + 6 * Math.cos(2 * a) + a * 3) * 0.29;
        const tension = bell((t - 0.59) / 0.18) * Math.abs(x) + 0.28;
        const wrinkle = 0.023 * tension * ripple + 0.005 * Math.sin(17 * a + 15 * t);
        const shade =
          0.94 -
          0.33 * bell((t - 0.433) / 0.034) * Math.max(z, 0) -
          0.41 * bell(t / 0.123) -
          0.22 * bell((Math.abs(x) - 0.04) / 0.07) -
          0.19 * bell((t - 0.283) / 0.04) -
          0.17 * bell((t - 0.872) / 0.042) -
          0.12 * bell((Math.abs(x) - 0.88) / 0.08) +
          wrinkle * 3;
        return [
          x * (profile(chest, t) + wrinkle) * curve,
          1.18 - t * 2.12,
          z * (profile(chest, t, 2) + wrinkle) * curve,
          shade,
        ];
      },
      4,
    ),
    cloth,
  );
  // Collar: nested pressure rings with a visible gasket below the helmet.
  disc([0, 1.093, 0], 0.499, 0.115, cloth);
  disc([0, 1.139, 0], 0.496, 0.067, dark);
  disc([0, 1.181, 0], 0.506, 0.027, metal);
  disc([0, 1.207, 0], 0.475, 0.041, dark);
  box([0, 0.254, -0.495], [1.096, 1.37, 0.53], 0.187, webbing);
  box([0, 0.262, -0.626], [1.073, 1.345, 0.469], 0.19, cloth);
  box([0, 0.26, -0.848], [0.72, 0.936, 0.07], 0.033, webbing);
  for (let i = 0; i < 5; i++) box([0, 0.42 + i * 0.045, -0.89], [0.44, 0.019, 0.02], 0.008, rubber);
  box([0, 0.05, -0.887], [0.535, 0.22, 0.034], 0.016, cloth);
  const axis: XYZ = [0, 0, Math.PI / 2];
  for (const side of [-1, 1]) {
    const s = side;
    // Puffy horizontal chest baffles, gathered around their sewn edge.
    put(
      loft(
        mobile ? 38 : 56,
        mobile ? 45 : 64,
        (u, a) => {
          const t = side === 1 ? u : 1 - u;
          const edge = soft(0, 0.12, t) * soft(0, 0.16, 1 - t);
          const gather =
            Math.cos(59 * t + 1.9 * Math.cos(2 * a + 7 * t) + s + 0.85 * Math.cos(25 * t)) *
            (0.011 + 0.041 * bell((Math.sin(a) + 0.8) / 0.36));
          const r = (0.74 + 0.26 * edge) * (1 + gather);
          return [
            s * (0.063 + t * 0.566),
            0.368 + 0.035 * t + 0.134 * r * Math.sin(a),
            0.427 + 0.146 * r * Math.cos(a) - 0.094 * t ** 3,
            0.77 + 0.22 * edge + gather * 1.6,
          ];
        },
        1.6,
      ),
      cloth,
    );
    for (const h of [0.244, 0.495])
      cord(
        [
          [s * 0.056, h, 0.478],
          [s * 0.26, h + 0.006, 0.492],
          [s * 0.48, h + 0.017, 0.465],
          [s * 0.623, h + 0.044, 0.378],
        ],
        0.012,
        webbing,
      );
    box([s * 0.255, 0.708, 0.455], [0.345, 0.283, 0.038], 0.018, cloth, [0, s * 0.042, s * 0.046]);
    box([s * 0.266, 0.834, 0.496], [0.501, 0.093, 0.054], 0.014, webbing, [0, s * 0.06, 0.065 * s]);
    box([s * 0.548, 0.874, 0.39], [0.127, 0.59, 0.088], 0.031, webbing, [
      -0.252,
      s * 0.275,
      0.097 * s,
    ]);
    box([s * 0.53, 0.85, 0.477], [0.136, 0.109, 0.053], 0.015, dark, [0, 0.22 * s, 0.091 * s]);
    box([s * 0.532, 0.89, 0.506], [0.08, 0.034, 0.015], 0.006, metal);
    cord(
      [
        [s * 0.47, 1.089, 0.28],
        [s * 0.579, 0.81, 0.42],
        [s * 0.636, 0.37, 0.339],
        [s * 0.52, -0.095, 0.291],
        [s * 0.552, -0.403, 0.302],
      ],
      0.031,
      webbing,
    );
    cord(
      [
        [s * 0.515, 0.98, -0.225],
        [s * 0.58, 0.79, -0.455],
        [s * 0.526, -0.2, -0.55],
        [s * 0.406, -0.57, -0.336],
        [s * 0.048, -0.804, -0.296],
      ],
      0.051,
      webbing,
    );
    // Low-profile rotary ports in the abdomen.
    const port: XYZ = [Math.PI / 2, s * 0.035, -s * 0.34];
    disc([s * 0.367, -0.309, 0.382], 0.15, 0.067, webbing, port);
    disc([s * 0.373, -0.309, 0.404], 0.13, 0.052, cloth, port);
    disc([s * 0.38, -0.309, 0.429], 0.102, 0.047, dark, port);
    disc([s * 0.385, -0.309, 0.455], 0.076, 0.008, metal, port);
    disc([s * 0.386, -0.309, 0.46], 0.066, 0.011, dark, port);
    box([s * 0.298, -0.586, 0.422], [0.62, 0.092, 0.049], 0.02, webbing, [0, s * 0.249, s * 0.443]);
    box([s * 0.525, -0.476, 0.383], [0.093, 0.123, 0.045], 0.012, metal, [0, s * 0.236, s * 0.459]);
    box([s * 0.525, -0.476, 0.41], [0.053, 0.106, 0.018], 0.007, cloth, [0, s * 0.236, s * 0.459]);
  }
  // Central zipper follows the abdomen rather than floating in front of it.
  const zip: XYZ[] = [
    [0, 1.026, 0.415],
    [0, 0.824, 0.495],
    [0, 0.39, 0.536],
    [0, 0.1, 0.47],
    [0, -0.12, 0.411],
    [0, -0.389, 0.453],
    [0, -0.69, 0.461],
    [0, -0.855, 0.358],
  ];
  cord(zip, 0.052, webbing);
  for (const s of [-1, 1])
    cord(
      zip.map(([x, y, z]) => [x + s * 0.029, y, z + 0.038]),
      0.009,
      cloth,
    );
  box([0, 0.822, 0.538], [0.104, 0.144, 0.058], 0.012, metal);
  box([0, 0.822, 0.568], [0.061, 0.102, 0.018], 0.005, webbing);
  box([0, -0.695, 0.477], [0.143, 0.077, 0.059], 0.01, dark);
  box([0, -0.704, 0.514], [0.105, 0.074, 0.031], 0.012, shell);
  box([0.182, 0.139, 0.475], [0.221, 0.057, 0.056], 0.009, shell, [0, 0, 0.082]);
  disc([0.264, 0.072, 0.508], 0.026, 0.214, dark);
  disc([0.264, 0.105, 0.508], 0.03, 0.058, metal);
  finish(spine);
  const { head, visor } = buildHelmet(mobile, shell, dark, metal, cloth);
  spine.add(head);

  const rigs = [-1, 1].map((s) => {
    const arm = limb(spine, s, false, cloth, mobile);
    const leg = limb(root, s, true, cloth, mobile);
    // Wrist couplings turn independently of the pressure glove.
    disc([0, -0.59, 0], 0.188, 0.096, webbing);
    disc([0, -0.663, 0], 0.189, 0.057, dark);
    disc([0, -0.694, 0], 0.186, 0.023, metal);
    disc([0, -0.727, 0], 0.17, 0.052, cloth);
    oval([0, -0.75, 0], [0.168, 0.116, 0.169], cloth);
    finish(arm.lower);
    const glove = new THREE.Group();
    arm.end.add(glove);
    oval([0, -0.124, 0], [0.157, 0.179, 0.094], cloth);
    box([0, -0.163, 0.069], [0.202, 0.128, 0.04], 0.02, webbing);
    for (let j = 0; j < 3; j++)
      cord(
        [
          [-0.104, -0.108 - j * 0.032, 0.066],
          [0, -0.123 - j * 0.032, 0.094],
          [0.104, -0.108 - j * 0.032, 0.066],
        ],
        0.007,
        cloth,
      );
    finish(glove);
    const fingers: THREE.Group[] = [];
    for (let i = 0; i < 4; i++) {
      const finger = new THREE.Group();
      finger.position.set(s * (i - 1.5) * 0.072, -0.231 + 0.024 * Math.abs(i - 1.4), 0);
      const length = [0.202, 0.243, 0.234, 0.192][i];
      put(
        loft(mobile ? 14 : 20, mobile ? 16 : 26, (t, a) => {
          const r =
            0.04 * (1 - 0.13 * t + 0.051 * Math.cos(t * 29)) * (1 - 0.975 * soft(0.794, 1, t));
          return [
            r * Math.sin(a),
            -t * length,
            r * Math.cos(a) + t * t * 0.061,
            0.99 - 0.1 * bell((t - 0.44) / 0.076),
          ];
        }),
        cloth,
      );
      finish(finger);
      glove.add(finger);
      fingers.push(finger);
    }
    const thumb = new THREE.Group();
    thumb.position.set(s * 0.102, -0.089, 0.012);
    oval([0, -0.098, 0], [0.059, 0.142, 0.067], cloth, 22);
    finish(thumb);
    glove.add(thumb);
    // Reinforced knees, stitched utility flap and flexible boots.
    box([s * 0.115, -0.581, 0.283], [0.345, 0.504, 0.111], 0.052, webbing, [0, 0.28 * s, 0]);
    box([s * 0.12, -0.591, 0.307], [0.328, 0.481, 0.095], 0.043, cloth, [0, 0.28 * s, 0]);
    box([s * 0.136, -0.442, 0.353], [0.33, 0.108, 0.037], 0.018, webbing, [0, 0.28 * s, 0]);
    finish(leg.upper);
    disc([0, -0.213, 0], 0.279, 0.046, webbing);
    disc([0, -0.914, 0], 0.247, 0.079, webbing);
    disc([0, -1.01, 0], 0.232, 0.1, dark);
    disc([0, -1.03, 0], 0.237, 0.04, metal);
    finish(leg.lower);
    oval([0, -0.023, 0.008], [0.234, 0.26, 0.253], cloth);
    box([0, -0.15, 0.127], [0.468, 0.318, 0.746], 0.146, cloth);
    box([0, -0.266, 0.125], [0.486, 0.107, 0.778], 0.052, dark);
    for (let i = 0; i < 9; i++)
      box([0, -0.326, -0.186 + i * 0.078], [0.402, 0.037, 0.052], 0.012, rubber);
    box([0, -0.142, 0.475], [0.337, 0.094, 0.06], 0.028, webbing);
    finish(leg.end);
    return { s, arm, leg, glove, thumb, fingers };
  });

  const meshes: THREE.Mesh[] = [];
  root.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    meshes.push(part);
    const geo = part.geometry;
    const { nearCount, farCount, shadowCount } = geo.userData;
    if (shadowCount && shadowCount < nearCount) {
      part.onBeforeShadow = () => geo.setDrawRange(nearCount + farCount, shadowCount);
      part.onAfterShadow = () =>
        geo.setDrawRange(distant ? nearCount : 0, distant ? farCount : nearCount);
    }
  });
  let distant = false;
  const down = new THREE.Vector3(0, -1, 0),
    direction = new THREE.Vector3();
  const parentInverse = new THREE.Quaternion(),
    target = new THREE.Quaternion();
  const euler = new THREE.Euler();
  function aim(q: THREE.Quaternion, a: number, b: number, c: number) {
    q.setFromUnitVectors(down, direction.set(a, b, c).normalize());
  }
  function update(
    time: number,
    x: number,
    y: number,
    soar: number,
    spread: number,
    crouch: number,
    stand: number,
    wave: number,
    phase: number,
  ) {
    const far = phase > 0.32 && phase < 0.756;
    if (far !== distant) {
      distant = far;
      for (const part of meshes) {
        const g = part.geometry,
          near = g.userData.nearCount;
        const count = far ? g.userData.farCount : near;
        part.visible = count > 0;
        g.setDrawRange(far ? near : 0, count);
      }
    }
    const altitude = soft(0.02, 0.143, phase);
    const reach = soft(0.105, 0.21, phase) * (1 - soft(0.233, 0.336, phase));
    const hover = 1 - Math.max(soar, spread, crouch, stand);
    const breath = Math.sin(time * 1.46);
    const turn = soft(0.159, 0.241, phase) * (1 - soft(0.26, 0.36, phase));
    const lift = soft(0.883, 0.94, phase);
    visor.uniforms.lightAngle.value = x + 0.24 * Math.sin(time * 1.16) + turn;
    visor.uniforms.orbital.value = (1 - altitude) * 0.75;
    visor.uniforms.lightLevel.value =
      1 - 0.91 * soft(0.251, 0.35, phase) * (1 - soft(0.75, 0.85, phase));
    spine.rotation.set(
      0.027 * breath + 0.36 * crouch - 0.126 * soar,
      -0.18 * turn + 0.05 * Math.sin(time * 0.73) - 0.067 * wave,
      0.049 * Math.cos(time * 0.87) * hover + 0.073 * wave,
    );
    spine.scale.y = 1 + breath * 0.004 - 0.061 * crouch;
    head.rotation.set(
      -0.035 +
        0.026 * Math.sin(time * 0.85) -
        0.12 * y -
        0.26 * soar +
        0.29 * crouch +
        0.097 * reach,
      x * 0.22 - 0.41 * turn + 0.082 * Math.sin(time * 0.75) - 0.16 * wave,
      0.039 * Math.sin(time * 1.29) + 0.056 * wave,
    );
    for (const { s, arm, leg, glove, thumb, fingers } of rigs) {
      const hello = s < 0 ? wave * lift : 0;
      const float = Math.sin(time * 1.18 + s * 1.29),
        lag = Math.sin(time * 1.18 + s * 1.29 - 0.62);
      const stroke = Math.sin(time * 2.35 + s * 1.41);
      const swing = Math.sin(time * 6.4);
      const drift = hover * (0.053 + 0.085 * float);
      // The elbow leads, then the palm catches up and the digits relax.
      aim(
        arm.upper.quaternion,
        s * (0.95 - 0.49 * stand - 0.44 * crouch - 0.32 * soar + 0.24 * hello),
        -0.06 +
          drift +
          0.13 * reach -
          0.92 * stand +
          0.325 * spread -
          0.5 * crouch -
          0.46 * soar +
          1.21 * hello,
        0.06 + 0.13 * lag + 0.12 * reach + 0.19 * crouch + 0.39 * soar + 0.05 * stroke * soar,
      );
      aim(
        target,
        s *
          (0.15 +
            0.19 * lag -
            0.92 * reach +
            0.5 * spread -
            0.67 * stand -
            0.52 * crouch +
            0.39 * hello +
            0.4 * swing * hello),
        0.254 +
          0.143 * float +
          0.168 * reach +
          spread * 0.41 -
          1.21 * stand -
          0.81 * crouch +
          0.3 * soar +
          2.29 * hello,
        1.1 - 0.58 * spread - 0.84 * stand + 0.05 * hello - 0.31 * soar + 0.26 * soar * stroke,
      );
      parentInverse.copy(arm.upper.quaternion).invert();
      arm.lower.quaternion.copy(parentInverse).multiply(target);
      parentInverse.copy(target).invert();
      const open = 1 - stand + hello * stand;
      euler.set(
        -0.18 + 0.93 * open - 0.68 * hello + 0.24 * lag * open,
        -s * (1.21 - 1.12 * open + 0.12 * float),
        s * (3.11 * open + 0.35 * reach + 0.32 * hello * swing - 0.21 * soar + 0.12 * lag),
        'YXZ',
      );
      glove.quaternion.copy(parentInverse).multiply(target.setFromEuler(euler));
      thumb.rotation.set(-0.25 + 0.16 * hello, 0, s * (0.69 + 0.26 * open));
      for (let i = 0; i < 4; i++) {
        fingers[i].rotation.set(
          -0.08 -
            0.45 * (1 - open) -
            0.12 * lag +
            0.11 * hello -
            0.11 * Math.sin(time * 2 + i * 0.64),
          0,
          s * (i - 1.5) * (0.086 + 0.057 * hello),
        );
      }
      // Independent knee flexion keeps the feet trailing the body, then settles both soles.
      const stride = 0.5 + 0.5 * Math.sin(time * 1.26 + s * 1.53);
      const kick = 0.5 + 0.5 * Math.sin(time * 2.13 + s * 1.53);
      const flex =
        hover * (s > 0 ? 0.64 + 0.28 * stride : 0.18 + 0.22 * stride) +
        soar * (0.115 + 0.34 * kick) +
        spread * 0.39 +
        crouch * 0.95;
      leg.upper.rotation.set(
        -flex - 0.046 * lift,
        s * 0.09,
        s * (0.06 + 0.145 * hover + 0.15 * spread + 0.126 * crouch),
      );
      leg.lower.rotation.x = flex * 1.45 + 0.102 + 0.317 * kick * soar + 0.21 * crouch;
      leg.end.rotation.set(
        0.26 * hover + 0.41 * soar - 0.34 * crouch - 0.059 * stand,
        s * 0.12,
        -s * 0.053 * stand,
      );
    }
  }
  function dispose() {
    for (const { arm, leg } of rigs) {
      arm.mesh.skeleton.dispose();
      leg.mesh.skeleton.dispose();
    }
    map.dispose();
  }
  return { root, update, dispose };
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
