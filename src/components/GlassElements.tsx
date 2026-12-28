import { reducedMotion } from './motionPreference';
import { useEffect } from 'react';

const SELECTOR = [
  '.round-link',
  '.flight-continue',
  '.pill',
  '.menu',
  '.brand',
  '.back',
  '.close',
  '.address button',
  '.reel-controls button',
  '.topics button',
  '.filters button',
  '.sound-toggle',
  '.case-browser-open',
  'nav button',
  '.skip-flight',
].join(',');

interface ActiveState {
  el: HTMLElement;
  tx: number;
  ty: number;
  x: number;
  y: number;
  strength: number;
  maxTilt: number;
}

function getMaxTilt(el: HTMLElement): number {
  if (el.matches('nav button')) return 2.2;
  const w = el.offsetWidth;
  if (w < 70) return 6;
  if (w > 320) return 2.5;
  return 4.5;
}

// Gentle tactile hover tilt for clear liquid-glass controls (no shiny glare or ripple bursts).
export function GlassElements({ motion }: { motion: boolean }) {
  useEffect(() => {
    if (!motion) return;
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!finePointer) return;

    let active: ActiveState | null = null;
    let frame = 0;
    let last = performance.now();

    const clear = (el: HTMLElement) => {
      el.classList.remove('glass-hover');
      el.style.removeProperty('--g-rx');
      el.style.removeProperty('--g-ry');
      el.style.removeProperty('--g-tx');
      el.style.removeProperty('--g-ty');
    };

    const tick = (now: number) => {
      frame = 0;
      if (!active) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const k = 1 - Math.exp(-dt * 10);

      active.x += (active.tx - active.x) * k;
      active.y += (active.ty - active.y) * k;
      active.strength += (1 - active.strength) * k;

      const nx = active.x - 0.5;
      const ny = active.y - 0.5;
      const maxTilt = active.maxTilt;
      const rx = -ny * maxTilt * active.strength;
      const ry = nx * maxTilt * active.strength;
      const shiftScale = active.el.matches('nav button,.foot-head button') ? 2 : 11;
      const shiftX = nx * shiftScale * active.strength;
      const shiftY = ny * (shiftScale * 0.8) * active.strength;

      active.el.style.setProperty('--g-rx', `${rx.toFixed(2)}deg`);
      active.el.style.setProperty('--g-ry', `${ry.toFixed(2)}deg`);
      active.el.style.setProperty('--g-tx', `${shiftX.toFixed(2)}px`);
      active.el.style.setProperty('--g-ty', `${shiftY.toFixed(2)}px`);

      if (
        Math.abs(active.tx - active.x) > 0.002 ||
        Math.abs(active.ty - active.y) > 0.002 ||
        active.strength < 0.99
      ) {
        frame = requestAnimationFrame(tick);
      }
    };

    const queue = () => {
      if (!frame && !document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (reducedMotion.matches || !e.isPrimary) return;
      const hit = e.target instanceof Element ? e.target.closest<HTMLElement>(SELECTOR) : null;
      if (!hit) {
        if (active) {
          clear(active.el);
          active = null;
        }
        return;
      }

      const r = hit.getBoundingClientRect();
      const tx = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
      const ty = Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, r.height)));

      if (!active || active.el !== hit) {
        if (active) clear(active.el);
        hit.classList.add('glass-hover');
        active = { el: hit, tx, ty, x: tx, y: ty, strength: 0.72, maxTilt: getMaxTilt(hit) };
      } else {
        active.tx = tx;
        active.ty = ty;
      }
      queue();
    };

    const onLeave = () => {
      if (active) {
        clear(active.el);
        active = null;
      }
    };

    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', onLeave, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      if (active) clear(active.el);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', onLeave);
    };
  }, [motion]);

  return null;
}
