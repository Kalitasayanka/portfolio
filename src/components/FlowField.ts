import * as T from 'three';

// Screen-space ink behind the foreground meshes. The last few pointer samples
// spread out with age so fast movements leave a longer wake.
export function flowField() {
  const trail = Array.from({ length: 8 }, () => new T.Vector2());
  const uniforms = {
    trail: { value: trail },
    origin: { value: new T.Vector2() },
    age: { value: 10 },
    aspect: { value: 1 },
    time: { value: 0 },
    strength: { value: 0 },
    charge: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    depthTest: true,
    vertexShader: `
      varying vec2 vUv;
      void main(){vUv=uv-.5;gl_Position=vec4(position.xy,1.,1.);}
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform vec2 trail[8], origin;
      uniform float age,time,aspect,strength,charge;
      void main(){
        vec2 ratio = vec2(aspect,1.) / min(1.,aspect);
        vec2 p=vUv*ratio;
        float t=time*.45;
        vec2 q=p;
        for(int i=1;i<4;i++){
          float n=float(i);
          q+=.155/n*sin(q.yx*4.*n+vec2(t,-t)+n*1.6);
        }
        float cloud=.5+.5*sin(q.x*7.+q.y*5.+t);
        float wake=0.;
        for(int i=0;i<8;i++){
          vec2 d=p-trail[i]*ratio + (q-p)*.25;
          wake+=exp(-dot(d,d)*(24.-float(i)*2.5))*(8.-float(i))/36.;
        }
        vec3 ink=mix(vec3(.18,.31,.94),vec3(.53,.64,1.),cloud);
        float d=length(p-origin*ratio);
        float front=d-(1.-exp(-age*2.6))*1.6;
        float pulse=exp(-age*3.3);
        float alpha=clamp(wake*strength*(.075+charge*.28)+pulse*.45*(exp(-abs(front)*7.)*.8+exp(-abs(front)*95.)),0.,1.);
        float edge=1.-smoothstep(.385,.5,max(abs(vUv.x),abs(vUv.y)));
        alpha*=edge;
        gl_FragColor=vec4(ink*alpha,alpha);
      }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 100;
  return {
    mesh,
    burst(at: T.Vector2) {
      uniforms.origin.value.copy(at);
      uniforms.age.value = 0;
    },
    update(dt: number, mouse: T.Vector2, active: boolean, charge: number, aspect: number) {
      if (active)
        trail.forEach((v, i) =>
          v.lerp(i ? trail[i - 1] : mouse, 1 - Math.exp(-dt * (i ? 12 : 32))),
        );
      // Skip the transparent wake after both the ripple and pointer tail have settled.
      mesh.visible = active || uniforms.strength.value > 0.001 || uniforms.age.value < 2;
      uniforms.aspect.value = aspect;
      uniforms.time.value += dt;
      uniforms.age.value += dt;
      uniforms.charge.value = charge;
      uniforms.strength.value +=
        ((active ? 1 : 0) - uniforms.strength.value) * (1 - Math.exp(-dt * 5));
    },
  };
}
