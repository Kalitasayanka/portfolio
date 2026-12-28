import { useEffect, useRef } from 'react';
import { reducedMotion } from './motionPreference';

// Neutral outside the lens. The two channels displace in the radial direction.
function makeMap() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const map = ctx.createImageData(192, 192);
  for (let i = 0; i < 192 * 192; i++) {
    const x = ((i % 192) - 96) / 96,
      y = (Math.floor(i / 192) - 96) / 96;
    const d = Math.hypot(x, y);
    const wave = d < 1 ? Math.cos(12 * d) * (1 - d) ** 2 * 3 : 0;
    map.data.set([128 + x * wave * 200, 128 + y * wave * 200, 128, 255], i * 4);
  }
  ctx.putImageData(map, 0, 0);
  return canvas.toDataURL();
}

export function PointerWake() {
  const map = useRef<SVGFEImageElement>(null);
  const field = useRef<SVGFEDisplacementMapElement>(null);
  const trail = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!matchMedia('(pointer:fine)').matches) return;
    const canvas = trail.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const image = map.current!;
    const lens = field.current!;
    let art: HTMLElement | null = null;
    let x = 0,
      y = 0,
      u = 0,
      v = 0,
      last = 0,
      raf = 0,
      kick = 0;
    let trailVisible = false;
    const points: { x: number; y: number; t: number }[] = [];
    function resize() {
      canvas.width = innerWidth;
      canvas.height = innerHeight;
    }
    resize();
    function release() {
      art?.classList.remove('refracting');
      art = null;
    }
    function draw(now: number) {
      raf = 0;
      const dt = Math.max(0, Math.min(0.1, (now - last) * 0.001));
      last = now;
      const ease = 1 - Math.exp(-dt * 14);
      u += (x - u) * ease;
      v += (y - v) * ease;
      kick *= Math.exp(-dt * 5);
      if (art) {
        const rect = art.getBoundingClientRect();
        const d = Math.min(365, rect.width * 0.65);
        image.setAttribute('width', String(d));
        image.setAttribute('height', String(d));
        image.setAttribute('x', String(u - rect.left - d * 0.5));
        image.setAttribute('y', String(v - rect.top - d * 0.5));
        lens.setAttribute('scale', String(8 + kick * 68));
      }
      while (points.length && now - points[0].t > 470) points.shift();
      if (trailVisible) ctx!.clearRect(0, 0, canvas.width, canvas.height);
      trailVisible = points.length > 1;
      ctx!.lineCap = 'round';
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1],
          b = points[i],
          age = Math.max(0, (now - b.t) / 470);
        const weight = Math.sin(Math.PI * age);
        ctx!.strokeStyle = 'rgba(255,255,255,' + weight * 0.48 + ')';
        ctx!.lineWidth = 2 + 14 * weight;
        ctx!.beginPath();
        ctx!.moveTo(a.x, a.y);
        ctx!.lineTo(b.x, b.y);
        ctx!.stroke();
      }
      if (points.length || (art && kick > 0.001)) raf = requestAnimationFrame(draw);
    }
    function move(e: PointerEvent) {
      if (e.pointerType !== 'mouse' || reducedMotion.matches) return;
      const target = e.target instanceof Element ? e.target : null;
      const next = target?.closest('.project')?.querySelector<HTMLElement>('.artwork') ?? null;
      if (art !== next) {
        release();
        art = next;
        if (art) {
          if (!image.hasAttribute('href')) image.setAttribute('href', makeMap());
          art.classList.add('refracting');
          u = e.clientX;
          v = e.clientY;
        }
      }
      if (!art && target?.closest('.stage,.flight-device,dialog')) return;
      const speed = Math.hypot(e.clientX - x, e.clientY - y);
      kick = Math.min(1, kick + speed / 120);
      x = e.clientX;
      y = e.clientY;
      if (
        !target?.closest('dialog,.stage,.flight-device,header,.reel-frame,.artwork') &&
        speed > 1
      ) {
        if (speed > 190) points.length = 0;
        const t = performance.now();
        // Coalesce high-rate pointer samples without changing the trail's lifespan.
        if (points.length > 1 && t - points[points.length - 2].t < 7) points.pop();
        points.push({ x, y, t });
        if (points.length > 64) points.shift();
      }
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(draw);
      }
    }
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', release);
    window.addEventListener('scroll', release, { passive: true });
    window.addEventListener('resize', resize);
    return () => {
      release();
      cancelAnimationFrame(raf);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', release);
      window.removeEventListener('scroll', release);
      window.removeEventListener('resize', resize);
    };
  }, []);
  return (
    <>
      <canvas className="pointer-wake" aria-hidden="true" ref={trail} />
      <svg width="0" height="0" aria-hidden="true" className="page-lens-defs">
        <defs>
          <filter id="wake" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feFlood floodColor="#808080" result="base" />
            <feImage ref={map} result="lens" />
            <feComposite in="lens" in2="base" operator="over" result="field" />
            <feDisplacementMap
              ref={field}
              in="SourceGraphic"
              in2="field"
              xChannelSelector="R"
              yChannelSelector="G"
              scale="0"
            />
          </filter>
        </defs>
      </svg>
    </>
  );
}
