import * as T from 'three';
import { randomStream } from '../utils/seed';

// The same seeds travel down the tunnel and fan out into the final orbit.
// The shader keeps the movement reversible without allocating per-frame geometry.
export function flightParticles(mobile: boolean) {
  const rng = randomStream(918);
  const count = mobile ? 550 : 1200;
  const data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    data[i * 3] = rng();
    data[i * 3 + 1] = rng();
    data[i * 3 + 2] = rng();
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(data, 3));
  const uniforms = {
    phase: { value: 0 },
    clock: { value: 0 },
    pixel: { value: 1 },
    aspect: { value: 1 },
  };
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms,
    vertexShader: `
   uniform float phase,clock,pixel,aspect;
   varying float intensity,prism,angle;
   void main(){
    float seed=position.x;
    float t=phase;
    float wave=smoothstep(.30,.42,t)*(1.-smoothstep(.68,.74,t));
    float emerge=smoothstep(.82,.925,t);
    float finish=smoothstep(.90,.953,t);
    float depth=fract(position.z+clock*.028+4.8*t);
    float spin=6.283185*seed+.037*clock+wave*depth*1.25;
    float radius=(.14+position.y)*(.35+depth*1.24);
    vec2 orbit=vec2(cos(spin),sin(spin));
    vec2 xy=orbit*radius;
    xy.x/=aspect;
    xy.y+=wave*.21*sin(9.*xy.x+4.*depth+clock*1.1);
    vec2 drift=vec2(2.*seed-1.,2.*position.y-1.);
    drift+=.035*vec2(sin(clock*.64+seed*12.),cos(clock*.74+position.z*7.));
    xy=mix(xy,drift*(.28+.8*emerge),emerge);
    float edge=smoothstep(.28,.71,length(xy));
    float twinkle=.5+.5*sin(11.*seed+clock*(1.+position.z*2.));
    prism=step(.972,fract(position.z*29.37))*finish*edge*(1.-smoothstep(.76,.92,abs(xy.y)));
    intensity=mix(.22+wave*.57,.23,emerge)*(.4+twinkle*.65)*smoothstep(.01,.13,depth)*(1.-smoothstep(.86,.999,depth));
    intensity*=mix(1.,.2+.8*edge,emerge);
    intensity+=prism*(.56+twinkle*.95);
    angle=spin+clock*.35;
    gl_PointSize=pixel*mix(1.2+2.2*depth+wave*1.45,14.+26.*twinkle,prism);
    gl_Position=vec4(xy,.996,1.);
   }`,
    fragmentShader: `
   varying float intensity,prism,angle;
   void main(){
    vec2 q=gl_PointCoord-.5;
    float r=length(q);
    float c=cos(angle),s=sin(angle);
    vec2 v=mat2(c,s,-s,c)*q;
    float core=exp(-r*mix(6.,25.,prism));
    float rim=exp(-abs(length(v*vec2(.72,1.26))-.148)*65.);
    vec3 ice=.55+.45*cos(vec3(.47,2.1,4.4)+v.y*21.+angle);
    vec3 color=vec3(.68,.83,1.)*core*2.;
    float beam=exp(-47.*min(abs(v.x),abs(v.y))-5.*r);
    color+=prism*(ice*rim*.59+beam*vec3(.72,.85,1.));
    gl_FragColor=vec4(color,intensity*(1.-smoothstep(.32,.5,r)));
   }`,
  });
  const points = new T.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 1;
  return { points, uniforms };
}
