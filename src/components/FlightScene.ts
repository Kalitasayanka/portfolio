import * as T from 'three';

// Ray/box intersection maps each pixel onto one of four corridor walls.
// Both environments use the same vanishing point, so the lighting can switch
// while the camera continues travelling through the room.
export function flightScene() {
  const uniforms = {
    aspect: { value: 1 },
    travel: { value: 0 },
    clock: { value: 0 },
    phase: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    depthTest: false,
    vertexShader: `varying vec2 uvPlane;
 void main(){ uvPlane=position.xy;gl_Position=vec4(position.xy,1.,1.); }`,
    fragmentShader: `
 varying vec2 uvPlane;
 uniform float aspect,travel,clock,phase;
 float hash(vec2 p){return fract(sin(dot(p,vec2(12.781,51.36)))*43758.5);}
 float halo(float d,float r){return exp(-abs(d)*r);}
 float line(float d,float w,float aa){return 1.-smoothstep(w,w+aa,abs(d));}
 void main(){
   vec2 p=uvPlane*vec2(aspect,1.);
   float t=phase;
   float rad=length(p);
   float power=smoothstep(.313,.384,t)*(1.-smoothstep(.565,.64,t));
   float spin=smoothstep(.525,.64,t)*(1.-smoothstep(.698,.739,t));
   float blue=smoothstep(.693,.756,t)*(1.-smoothstep(.856,.914,t));
   vec3 color=vec3(.00016);
   // Pull the blue corridor back into a physical screen, with the pilot still
   // rendered in front. The pedestal and bezel leave together after impact.
   float reveal=smoothstep(.756,.813,t);
   float depart=smoothstep(.857,.900,t);
   float roll=(1.-smoothstep(.738,.814,t))*smoothstep(.69,.73,t)*1.82;
   float angle=roll+sin(reveal*3.14159)*.115;
   vec2 screen=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p;
   screen.y-=depart*2.5;
   float w=min(aspect*mix(.91,.85,smoothstep(.77,1.33,aspect)),1.46);
   vec2 frame=mix(vec2(max(aspect,1.)*2.45),vec2(w,w*.596),reveal);
   vec2 box=abs(screen)-frame;
   float dist=max(box.x,box.y);
   float border=.04*w;
   vec2 ray=mix(mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*p,screen/(frame.y+.001),reveal);
   if(power+blue>.001){
     vec2 xy=abs(ray);
     float extent=max(.001,max(xy.x,xy.y));
     float side=step(xy.x,xy.y);
     float depth=1.42/extent;
     vec2 uv=vec2(mix(ray.y,ray.x,side)/extent,depth+travel);
     float aa=min(.12,fwidth(uv.y)*.48);
     float fog=exp(-.063*depth);
     vec2 tile=fract(uv*vec2(1.5,1.))-.5;
     vec2 id=floor(uv*vec2(1.5,1.));
     float r=hash(id+side);
     float trim=1.-abs(uv.x);
     float rib=abs(abs(tile.y)-.475);
     float rim=abs(trim-.094);
     float bright=.15+.85*pow(r,5.);
     float spec=pow(abs(sin(uv.y*.95+uv.x*2.+clock*.4)),16.);
     vec3 tint=mix(vec3(.58,.85,1.),vec3(.18,1.,.66),smoothstep(.37,.427,t));
     tint=mix(tint,vec3(.63,1.,.05),smoothstep(.47,.535,t));
     vec3 metal=vec3(.018,.021,.026)*(.2+spec)*r;
     metal+=tint*(line(rib,.008,aa)*.09+line(rim,.008,.003)*.5+line(trim,.008,.007)*.4)*bright;
     metal+=tint*line(tile.x,.003,.002)*.024;
     float windowLight=step(.62,r)*line(tile.y,.118,aa);
     metal+=tint*(.05*halo(trim,13.)+windowLight*line(rim,.018,.01)*2.4);
     vec2 v=vec2(rim,.56*tile.y);
     float bulb=halo(length(v),20.)+.23*halo(abs(v.x),135.)+.33*halo(abs(v.y),120.);
     vec3 flashes=mix(tint,vec3(1.,.16,.065),smoothstep(.428,.454,t)*(1.-smoothstep(.46,.49,t))*step(.72,r));
     metal+=flashes*bulb*bright*(.36+spec*1.35);
     metal+=tint*halo(trim-.08,9.)*(.048+spec*.19)*bright;
     color+=metal*power*fog;
     vec2 ringUv=vec2(uv.x,mod(uv.y,1.55)-.775);
     ringUv.x+=.35*sin(floor(uv.y/1.55)*1.432+side*4.);
     float symbol=line(length(ringUv)-.38,.107,aa);
     vec3 wall=vec3(.012,.022,.72)*(.30+.35*side+.33*spec+.35*extent);
     wall=mix(wall,vec3(.68,.71,1.),symbol);
     float strip=abs(mod(uv.y+.83,2.95)-1.47);
     wall+=vec3(.49,.67,1.)*(halo(strip,8.)*.81+line(strip,.08,aa)*2.)*(1.-side);
     wall+=vec3(.02,.07,.37)*halo(trim,9.);
     float pane=1.-smoothstep(-.004,.004,dist);
     vec3 chassis=vec3(.001,.001,.002)+vec3(.012,.009,.024)*halo(dist-border,220.)*reveal;
     float glow=halo(max(dist,0.),5./w);
     chassis+=vec3(.003,.003,.068)*glow*step(border,dist);
     float stem=(1.-smoothstep(.22,.23,abs(screen.x)/w))*step(border,box.y)*step(screen.y,0.)*(1.-smoothstep(.36,.37,box.y/w));
     chassis+=stem*vec3(.11,.105,.24)*(.3+.7*glow);
     // Splits branch at different distances from the centre of impact.
     vec2 impact=screen/w;
     float dir=atan(impact.y,impact.x);
     float lengthFromHit=length(impact);
     float crack=abs(fract(dir*2.55+.18*sin(12.*lengthFromHit+floor(dir*3.)))-.5);
     float fracture=1.-smoothstep(.002,.012,crack);
     fracture*=smoothstep(.817,.841,t)*(1.-smoothstep(.847,.88,t))*smoothstep(.04,.34,lengthFromHit);
     wall+=vec3(.41,.61,.94)*fracture;
     color+=blue*mix(chassis,wall*min(1.,fog+.06),pane);
   }
   float iris=1.-smoothstep(.65,2.,rad);
   color+=spin*(vec3(.019,.002,.008)*iris+vec3(.25,.09,.19)*exp(-rad*7.));
   float spectrum=smoothstep(.115,.222,t)*(1.-smoothstep(.49,.54,t));
   float ring=rad/(min(aspect,1.96)*.78+.2)-1.+.18*sin(t*11.);
   color+=spectrum*vec3(halo(ring+.015,22.),halo(ring-.018,20.),halo(ring-.06,14.))*.043;
   float whiteout=halo(t-.716,100.)+.105*halo(t-.836,267.);
   color+=whiteout*vec3(1.35,1.52,2.3)*(.74+iris);
   gl_FragColor=vec4(color,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  return { mesh, uniforms };
}
