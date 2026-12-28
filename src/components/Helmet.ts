import * as T from 'three';
import { detailRange, loft, tau, tailor, type XYZ } from './SuitGeometry';

export function buildHelmet(
  mobile: boolean,
  shell: T.Material,
  black: T.Material,
  metal: T.Material,
  cloth: T.Material,
) {
  const head = new T.Group();
  head.name = 'Helmet';
  head.position.set(0, 1.62, 0.012);
  const { oval, disc, cord, finish, box } = tailor(mobile);
  const sides = mobile ? 84 : 128;
  oval([0, 0, 0], [0.564, 0.568, 0.56], shell, sides);

  // A swept, slightly squared aperture follows the curvature of the pressure shell.
  function dome(t: number, a: number, offset = 0): XYZ {
    const x = -Math.sin(a),
      y = Math.cos(a);
    const radius = (Math.abs(x / 1.34) ** 2.55 + Math.abs(y / 0.765) ** 2.55) ** (-1 / 2.55);
    const angle = t * radius;
    const phi = Math.sin(angle),
      z = Math.cos(angle),
      r = 0.601 + offset;
    return [r * phi * x, r * (phi * y * 0.994 - z * 0.078), r * (z + phi * y * 0.078)];
  }
  function seal(t: number, d: number, r: number, m: T.Material) {
    cord(
      Array.from({ length: mobile ? 52 : 78 }, (_, i) =>
        dome(t, (i * tau) / (mobile ? 52 : 78), d),
      ),
      r,
      m,
      true,
    );
  }
  seal(1.045, -0.021, 0.038, black);
  seal(1.019, 0.003, 0.015, metal);
  seal(0.998, 0.003, 0.012, black);
  seal(1.08, -0.026, 0.031, cloth);
  // Raised fabric brow, hinge caps and chin latch.
  const brow: XYZ[] = [];
  for (let i = -24; i <= 24; i++) brow.push(dome(1.083, (1.21 * i) / 24, -0.018));
  cord(brow, 0.036, cloth);
  for (const s of [-1, 1]) {
    const side: XYZ = [0, 0, Math.PI / 2];
    disc([s * 0.548, -0.027, 0.016], 0.162, 0.062, black, side);
    disc([s * 0.58, -0.027, 0.016], 0.147, 0.026, metal, side);
    disc([s * 0.59, -0.027, 0.016], 0.113, 0.017, shell, side);
    disc([s * 0.603, -0.027, 0.016], 0.041, 0.008, black, side);
    for (let i = 0; i < 6; i++)
      disc(
        [
          s * 0.601,
          Math.sin((i * tau) / 6) * 0.128 - 0.027,
          Math.cos((i * tau) / 6) * 0.128 + 0.016,
        ],
        0.009,
        0.012,
        black,
        side,
      );
    cord(
      [
        [s * 0.54, 0.04, -0.12],
        [s * 0.41, 0.2, -0.348],
        [s * 0.22, 0.24, -0.47],
        [0, 0.26, -0.505],
      ],
      0.013,
      metal,
    );
  }
  box([0, -0.493, 0.364], [0.128, 0.073, 0.055], 0.014, black, [0.65, 0, 0]);
  box([0, -0.494, 0.389], [0.096, 0.044, 0.023], 0.009, metal, [0.65, 0, 0]);
  disc([0, 0, -0.55], 0.081, 0.042, black, [Math.PI / 2, 0, 0]);
  finish(head);

  const visor = new T.ShaderMaterial({
    uniforms: { lightAngle: { value: 0 }, orbital: { value: 1 }, lightLevel: { value: 1 } },
    vertexShader: `
   varying vec3 n,eye;
   void main(){
    vec4 v=modelViewMatrix*vec4(position,1.);
    n=normalMatrix*normal;eye=-v.xyz;
    gl_Position=projectionMatrix*v;
   }`,
    fragmentShader: `
   varying vec3 n,eye;
   uniform float orbital,lightLevel,lightAngle;
   float hash(vec2 p){vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
   float noise(vec2 p){
    vec2 c=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(c),hash(c+vec2(1.,0.)),f.x),mix(hash(c+vec2(0.,1.)),hash(c+1.),f.x),f.y);
   }
   void main(){
    vec3 N=normalize(n),V=normalize(eye),R=reflect(-V,N);
    float f=pow(1.-max(dot(V,N),0.),3.);
    vec3 col=vec3(.003,.004,.006)+vec3(.056,.072,.085)*f;
    col+=vec3(.018,.023,.03)*smoothstep(.46,1.,R.y);
    float limb=R.y+.52+.33*R.x*R.x-.09*R.x;
    vec2 uv=R.xz*vec2(9.,13.);
    float cloud=noise(uv)*.6+noise(uv*3.4)*.3+noise(uv*8.)*.1;
    vec3 earth=vec3(.016,.043,.082)+vec3(.38,.39,.42)*smoothstep(.28,.82,cloud);
    col+=orbital*(earth*smoothstep(-.01,.12,-limb)+vec3(.28,.44,.68)*exp(-abs(limb)*27.));
    vec2 d=N.xy-vec2(-.735+.086*lightAngle,.271+.045*lightAngle);
    float spot=length(d);
    float ray=exp(-abs(d.x)*6.-abs(d.y)*118.)+exp(-abs(d.y)*9.-abs(d.x)*120.);
    col+=vec3(.8,.92,1.)*(.22*exp(-spot*8.)+ray*.78+8.*exp(-spot*78.)+11.*exp(-spot*spot*1800.));
    col+=vec3(.028,.032,.037)*exp(-abs(R.x-.88)*31.)*smoothstep(-.1,.5,R.y);
    gl_FragColor=vec4(col*lightLevel,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
  });
  const lens = loft(sides, mobile ? 34 : 56, (t, a) => dome(0.0001 + t * 0.997, a));
  // Use the analytical normal of the curved shield, including at its pole.
  const pos = lens.attributes.position,
    norm = lens.attributes.normal;
  const normal = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    normal.fromBufferAttribute(pos, i).normalize();
    norm.setXYZ(i, normal.x, normal.y, normal.z);
  }
  head.add(new T.Mesh(detailRange(lens), visor));
  return { head, visor };
}
