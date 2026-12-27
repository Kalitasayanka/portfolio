import { useLayoutEffect, useRef } from 'react';
import { phase, randomStream } from '../utils/seed';

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (t: number) => t * t * (3 - 2 * t);

// Sweep across the original art in staggered scan lines. Painting the
// negative space keeps both the actual image and the interactive lens intact.
function scan(index: number) {
  const random = randomStream(100 + index);
  const rows = Array.from({ length: index === 0 ? 26 : 16 }, (_, i) => ({
    delay: random() * 0.134 + (index === 0 ? Math.abs(13 - i) : i) * 0.014,
    width: 0.02 + random() * 0.13,
    blue: random() > 0.58,
  }));
  return (c: CanvasRenderingContext2D, w: number, h: number, t: number) => {
    if (t >= 1) return;
    if (index % 2 === 0) {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    const step = h / rows.length;
    c.fillStyle = '#f6f4ef';
    c.fillRect(0, 0, w, h);
    // A dimensioned grid and edge trace precede the colour pass.
    const line = Math.max(1, w / 840);
    c.lineWidth = line;
    c.strokeStyle = '#0f52ff38';
    c.beginPath();
    for (let x = step * 2; x < w; x += step * 2) {
      c.moveTo(x, 0);
      c.lineTo(x, h * clamp(t * 3.4 - (x / w) * 0.45));
    }
    for (let y = step * 2; y < h; y += step * 2) {
      c.moveTo(0, y);
      c.lineTo(w * clamp(t * 3.8 - (y / h) * 0.61), y);
    }
    c.stroke();
    c.beginPath();
    c.strokeStyle = '#0f52ff';
    c.lineWidth = line * 2;
    c.moveTo(0, line);
    c.lineTo(w * ease(clamp(t * 3.85)), line);
    c.moveTo(line, 0);
    c.lineTo(line, h * ease(clamp(t * 3)));
    c.stroke();
    rows.forEach(({ delay, width, blue }, i) => {
      const p = clamp((t - 0.095 - delay) / 0.557);
      const x = Math.ceil(ease(p) * w);
      const y = Math.floor(i * step);
      const band = Math.ceil((i + 1) * step) - y;
      c.clearRect(0, y, x, band);
      if (p > 0 && p < 1) {
        c.fillStyle = blue ? '#0f52ff' : '#38bdf8';
        c.fillRect(x, y, width * w * Math.sin(p * Math.PI) * 0.68, band);
        c.fillStyle = '#0f52ff';
        c.fillRect(x, y, line * 1.5, band);
      }
    });
  };
}

// A sphere made of individually plotted, rippling parallels. The longitude
// sweep, relief, spin and satellite all share a reversible scroll clock.
function globe(c: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const r = 0.408 * Math.min(w, h);
  c.translate(w / 2, h / 2);
  c.rotate(-0.32 + t * 0.45);
  c.strokeStyle = '#0f52ff';
  c.fillStyle = '#0284c7';
  const build = ease(clamp(t * 1.74));
  const spin = phase + t * 4.35;
  const rows = 48;
  for (let i = 1; i < rows; i++) {
    const latitude = (i / rows - 0.5) * Math.PI;
    const reach = clamp((build - (i / rows) * 0.55) / 0.45);
    if (reach === 0) continue;
    const radius = Math.cos(latitude);
    const altitude = Math.sin(latitude);
    c.lineWidth = Math.max(0.85, r * 0.0085) * (1 + 0.55 * altitude);
    c.beginPath();
    const steps = Math.ceil(104 * reach);
    for (let j = 0; j <= steps; j++) {
      const a = ((j / steps) * reach - 0.5) * Math.PI;
      const x = radius * Math.sin(a);
      const z = radius * Math.cos(a);
      const wave =
        Math.sin(3 * a + spin + 5 * latitude) * 0.064 +
        Math.sin(7 * a - spin - 4 * latitude) * 0.026 +
        Math.cos(11 * latitude + spin) * 0.028;
      const y = altitude - z * (0.23 + wave);
      c.lineTo(x * r * (1 + wave * 0.48), y * r * 0.972);
    }
    c.stroke();
  }
  c.rotate(-0.24);
  c.lineWidth = Math.max(1, r * 0.008);
  const end = 2 * Math.PI * build;
  c.beginPath();
  c.ellipse(0, 0, 1.19 * r, 0.43 * r, 0, 0, end);
  c.stroke();

  // Secondary counter-tilted telemetry ring with phase nodes
  c.save();
  c.rotate(0.46);
  c.globalAlpha = 0.36;
  c.setLineDash([r * 0.04, r * 0.055]);
  c.beginPath();
  c.ellipse(0, 0, 1.32 * r, 0.56 * r, 0, 0, end);
  c.stroke();
  c.restore();

  const satAngle = end + t * 3;
  const sx = Math.cos(satAngle) * 1.19 * r;
  const sy = Math.sin(satAngle) * 0.43 * r;
  c.beginPath();
  c.arc(sx, sy, r * 0.047 * build, 0, 2 * Math.PI);
  c.fill();

  // Subtle velocity halo around orbiting satellite node
  c.save();
  c.globalAlpha = 0.28;
  c.beginPath();
  c.arc(sx, sy, r * 0.11 * build, 0, 2 * Math.PI);
  c.stroke();
  c.restore();
}

export function Plot({ index }: { index?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const draw = index === undefined ? globe : scan(index);
    let frame = 0,
      last = 0,
      lastTime = 0,
      scanProgress = 0,
      active = false;
    const isScan = index !== undefined;
    const update = (now: number) => {
      frame = 0;
      const dt = Math.min(0.05, Math.max(0.001, (now - (lastTime || now)) / 1000));
      lastTime = now;
      const { top, height } = canvas.getBoundingClientRect();
      let t = 0;
      let settled = false;
      if (isScan) {
        if (active) {
          scanProgress = Math.min(1, scanProgress + dt / (0.82 + (index! % 2) * 0.09));
          t = ease(scanProgress);
          settled = scanProgress >= 1;
        } else {
          scanProgress = 0;
          t = 0;
          settled = true;
        }
      } else {
        const target = clamp((innerHeight - top) / (innerHeight + height));
        t = last + (target - last) * (1 - Math.exp(-dt * 5.8));
        settled = Math.abs(target - t) < 0.0007;
        if (settled) t = target;
      }
      const finalT = t;
      const dpr = Math.min(2, devicePixelRatio);
      const w = Math.round(canvas.clientWidth * dpr);
      const h = Math.round(canvas.clientHeight * dpr);
      if (last === finalT && w === canvas.width && h === canvas.height) {
        lastTime = 0;
        return;
      }
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      last = finalT;
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      draw(ctx, w, h, finalT);
      ctx.restore();
      if (!settled && active) frame = requestAnimationFrame(update);
      else lastTime = 0;
    };
    const queue = () => {
      if (active && !frame) frame = requestAnimationFrame(update);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        active = entry.isIntersecting;
        if (active) {
          if (isScan) scanProgress = 0;
          else last = 0;
          window.addEventListener('scroll', queue, { passive: true });
          queue();
        } else {
          window.removeEventListener('scroll', queue);
          if (isScan) scanProgress = 0;
          else last = 0;
        }
      },
      { rootMargin: '60px' },
    );
    const resize = new ResizeObserver(queue);
    resize.observe(canvas);
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      resize.disconnect();
      window.removeEventListener('scroll', queue);
      cancelAnimationFrame(frame);
    };
  }, [index]);
  return (
    <canvas aria-hidden="true" className={index === undefined ? 'orbit-plot' : 'scan-plot'} ref={ref} />
  );
}
