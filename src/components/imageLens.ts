// One WebGL context moves between the reel and the active project.
const vertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 p = vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  uv = p;
  gl_Position=vec4(2.*p-1.,0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
uniform sampler2D photo;
uniform vec2 mouse,drag,crop;
uniform float aspect,time,hover,reel,flex;
in vec2 uv;
out vec4 color;
void main(){
  vec2 dir=(uv-mouse)*vec2(aspect,1.);
  float radius=length(dir);
  vec2 normal=dir/(radius+.001);
  float t=time*2.8;
  float weight=exp(-radius*3.);
  float ripple=sin(radius*26.-t*2.3)*.023*weight;
  vec2 lens=normal*(ripple-weight*.082);
  vec2 swirl=vec2(sin(uv.y*9.+t),cos(uv.x*8.+t*.82));
  vec2 bend = lens*hover + swirl*(reel*.012+hover*.005)
            - drag*weight*.68 + vec2(0.,sin(uv.x*4.-.6)*.097*flex);
  float zoom=.985-.055*hover-reel*(.055+.04*sin(time));
  vec2 coord=.5+((uv-.5)*zoom+bend)*crop;
  vec2 rgb=(normal*.005*hover+drag*.14)*weight+swirl*flex*.006;
  vec3 result=vec3(texture(photo,coord+rgb).r,texture(photo,coord).g,texture(photo,coord-rgb).b);
  result+=vec3(.05,.12,.35)*hover*weight*.34;
  color=vec4(result,1.);
}`;

export function installLens() {
  const canvas = document.createElement('canvas');
  canvas.className = 'lens';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    depth: false,
    antialias: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return () => {};
  const program = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return () => {};
  }
  gl.useProgram(program);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const uniform = (key: string) => gl.getUniformLocation(program, key);
  const u = {
    crop: uniform('crop'),
    mouse: uniform('mouse'),
    drag: uniform('drag'),
    aspect: uniform('aspect'),
    time: uniform('time'),
    hover: uniform('hover'),
    reel: uniform('reel'),
    flex: uniform('flex'),
  };
  const cover = document.querySelector<HTMLElement>('.reel-cover')!;
  const hasLiveReel = cover.classList.contains('has-live-reel');
  let current: HTMLElement | null = null,
    target: HTMLElement | null = null;
  let reelVisible = false,
    frame = 0,
    last = 0,
    ratio = 1,
    mix = 0;
  let px = 0.5,
    py = 0.5,
    x = 0.5,
    y = 0.5,
    tiltX = 0,
    tiltY = 0;
  function resize() {
    if (!current) return;
    const { clientWidth: w, clientHeight: h } = current;
    const scale = Math.min(devicePixelRatio, 1.35, 1300 / Math.max(1, w));
    canvas.width = Math.max(1, w * scale);
    canvas.height = Math.max(1, h * scale);
    gl!.viewport(0, 0, canvas.width, canvas.height);
  }
  const observer = new ResizeObserver(resize);
  const intersection = new IntersectionObserver(([e]) => {
    reelVisible = !hasLiveReel && e.isIntersecting;
    schedule();
  });
  if (!hasLiveReel) intersection.observe(cover);
  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  function detach() {
    if (current) observer.unobserve(current);
    canvas.remove();
    current = null;
  }
  function render(now: number) {
    frame = 0;
    if (document.querySelector('dialog[open]')) return;
    if (target && !target.isConnected) target = null;
    const next = target || (reelVisible ? cover : null);
    const dt = Math.min(0.06, Math.max(0.001, (now - (last || now)) * 0.001));
    last = now;
    const amount = 1 - Math.exp(-dt * 6.5);
    mix += ((target === current && target ? 1 : 0) - mix) * amount;
    if (current !== next && (target || mix < 0.015 || !current?.isConnected)) {
      detach();
      if (!next) return;
      const img = next.querySelector('img');
      if (!img?.naturalWidth) {
        if (img && !img.complete) schedule();
        return;
      }
      ratio = img.naturalWidth / img.naturalHeight;
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, img);
      current = next;
      mix = 0;
      x = px;
      y = py;
      resize();
      observer.observe(current);
      current.append(canvas);
    }
    if (!current) return;
    const ar = canvas.width / canvas.height;
    x += (px - x) * amount;
    y += (py - y) * amount;
    if (target && target !== cover) {
      const targetTX = 0.5 - y;
      const targetTY = x - 0.5;
      tiltX += (targetTX - tiltX) * amount;
      tiltY += (targetTY - tiltY) * amount;
      const deg = Math.hypot(tiltX, tiltY) * 10;
      target.style.rotate = `${tiltX} ${tiltY} 0 ${deg}deg`;
    } else {
      tiltX *= 1 - amount;
      tiltY *= 1 - amount;
    }
    gl!.uniform2f(u.crop, Math.min(1, ar / ratio), Math.min(1, ratio / ar));
    gl!.uniform2f(u.mouse, x, y);
    gl!.uniform2f(u.drag, Math.tanh((px - x) * 3) * 0.17 * mix, Math.tanh((py - y) * 3) * 0.17 * mix);
    gl!.uniform1f(u.aspect, ar);
    gl!.uniform1f(u.time, now * 0.001);
    gl!.uniform1f(u.reel, current === cover ? 1 : 0);
    gl!.uniform1f(u.flex, current === cover ? Number(cover.style.getPropertyValue('--bend')) : 0);
    gl!.uniform1f(u.hover, mix);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    schedule();
  }
  function clear() {
    if (target) {
      target.style.removeProperty('rotate');
      target.classList.remove('lens-active');
    }
    target = null;
  }
  function move(e: PointerEvent) {
    const surface =
      e.target instanceof Element
        ? e.target.closest<HTMLElement>(hasLiveReel ? '.artwork' : '.artwork,.reel-cover')
        : null;
    if (surface !== target) clear();
    if (!surface) return;
    target = surface;
    surface.classList.add('lens-active');
    const r = surface.getBoundingClientRect();
    px = (e.clientX - r.left) / Math.max(1, r.width);
    py = 1 - (e.clientY - r.top) / Math.max(1, r.height);
    schedule();
  }
  function onScroll() {
    if (!target) return;
    const r = target.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) clear();
  }
  function release(e: PointerEvent) {
    if (e.pointerType !== 'mouse') clear();
  }
  const panels = new MutationObserver(() => {
    clear();
    schedule();
  });
  panels.observe(document.querySelector('main')!.parentElement!, { childList: true });
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerdown', move, { passive: true });
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', clear);
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('pointerleave', clear);
  return () => {
    panels.disconnect();
    clear();
    detach();
    observer.disconnect();
    intersection.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerdown', move);
    window.removeEventListener('pointerup', release);
    window.removeEventListener('pointercancel', clear);
    window.removeEventListener('scroll', onScroll);
    document.removeEventListener('pointerleave', clear);
    gl.deleteTexture(texture);
    gl.deleteProgram(program);
  };
}
