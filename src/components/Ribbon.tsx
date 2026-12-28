import { spring } from './spring';
import { reducedMotion } from './motionPreference';
import { useEffect, useRef } from 'react';

// Both strokes live in the same coordinate system as the text they wrap.
// Scroll draws the path in either direction, with a little inertia at the tip.
export function Ribbon({ mint = false }: { mint?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = ref.current!;
    const path = svg.querySelector('path')!;
    const reel = svg.parentElement?.querySelector('.reel-cover-wrap');
    const original = path.getAttribute('d')!;
    const small = matchMedia('(max-width:740px), (max-width:1024px) and (orientation:portrait)');
    const motion = reducedMotion;
    const heading = svg.parentElement!.querySelector('h2')!;
    const gradient = svg.querySelector('linearGradient')!;
    const mobilePath =
      'M -60 8 C 236 18 120 274 137 360 C 143 456 50 529 15 437 C -14 349 59 282 112 370 C 175 478 25 645 414 635 C 720 630 915 773 1040 565';
    const tip = spring(7.6, 6.4),
      drift = spring(4.6, 7.3);
    let last = 0,
      frame = 0,
      target = 0,
      visible = false,
      first = true,
      impulse = 0,
      previousY = scrollY;
    let pointerX = -1e4,
      pointerY = -1e4,
      left = 0,
      top = 0,
      width = 1,
      height = 1;
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    function schedule() {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(paint);
    }
    function paint(now: number) {
      frame = 0;
      const dt = Math.min(0.08, (now - last) * 0.001);
      last = now;
      const snap = first || motion.matches;
      first = false;
      const fraction = clamp(tip.step(target, dt, snap));
      const wave = drift.step(impulse, dt, snap);
      impulse *= Math.exp(-dt * 6);
      const thrust = Math.tanh(tip.speed * 0.84);
      const phase = now * 0.00165;
      const curve = !mint && small.matches ? mobilePath : original;
      const mx = ((pointerX - left) * 1000) / width,
        my = ((pointerY - top) * 720) / height;
      let index = 0;
      // Each pair of control coordinates receives the same travelling wave with a phase lag.
      const d = motion.matches
        ? curve
        : curve.replace(/(-?[0-9]+) (-?[0-9]+)/g, (_, px, py) => {
            const x = Number(px),
              y = Number(py);
            const u = index++ * 0.47;
            const force = Math.exp(-((x - mx) ** 2 + (y - my) ** 2) / 42000);
            const dx =
              (5 + 21 * thrust) * Math.sin(phase - u) +
              wave * 16 * Math.cos(u * 1.5) +
              (x - mx) * force * 0.23;
            const dy =
              (7 + 29 * thrust) * Math.cos(0.87 * phase - u) +
              wave * 32 * Math.sin(u) +
              (y - my) * force * 0.22;
            return (x + dx).toFixed(2) + ' ' + (y + dy).toFixed(2);
          });
      path.setAttribute('d', d);
      path.style.strokeDashoffset = String(1 - fraction);
      path.style.visibility = fraction > 0.001 ? 'visible' : 'hidden';
      path.style.strokeWidth = String(
        (mint ? 19 : small.matches ? 25 : 22) * (1 - 0.16 * Math.abs(thrust) + 0.08 * wave),
      );
      gradient.setAttribute('x1', motion.matches ? '0%' : 12 * Math.sin(phase * 0.69) + '%');
      gradient.setAttribute('y2', motion.matches ? '72%' : 63 + 22 * Math.sin(phase * 0.77) + '%');
      if (!motion.matches && (fraction > 0 || target > 0 || tip.speed !== 0)) schedule();
    }
    function update() {
      const rect = svg.getBoundingClientRect();
      const y = heading.getBoundingClientRect().top / innerHeight;
      left = rect.left;
      top = rect.top;
      width = rect.width;
      height = rect.height;
      const wasVisible = visible;
      visible = rect.bottom > 0 && rect.top < innerHeight * 1.15;
      if (!wasVisible) first = true;
      if (!visible) return;
      impulse = Math.max(-1, Math.min(1, impulse + (scrollY - previousY) / 220));
      previousY = scrollY;
      if (mint) {
        target = 0.37 * clamp((1.43 - y) / 0.81) + 0.63 * clamp((0.61 - y) / 0.66);
      } else {
        const reelY = reel!.getBoundingClientRect().top / innerHeight;
        const start = small.matches ? 0.77 : Math.min(0.555, (innerWidth * 0.306) / innerHeight);
        target = small.matches
          ? clamp((0.85 - y) / 0.82)
          : 0.668 * clamp((0.57 - y) / 0.37) + 0.332 * clamp((start - reelY) / 0.21);
      }
      if (motion.matches) target = 1;
      schedule();
    }
    function mouse(e: PointerEvent) {
      if (e.pointerType === 'mouse') {
        pointerX = e.clientX;
        pointerY = e.clientY;
      }
    }
    window.addEventListener('pointermove', mouse, { passive: true });
    document.addEventListener('visibilitychange', update);
    const resize = new ResizeObserver(update);
    resize.observe(document.body);
    motion.addEventListener('change', update);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    return () => {
      window.removeEventListener('pointermove', mouse);
      document.removeEventListener('visibilitychange', update);
      path.setAttribute('d', original);
      cancelAnimationFrame(frame);
      resize.disconnect();
      motion.removeEventListener('change', update);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [mint]);
  const id = mint ? 'ice-thread' : 'blue-thread';
  return (
    <svg
      ref={ref}
      viewBox="0 0 1000 720"
      preserveAspectRatio="none"
      className={mint ? 'ribbon mint' : 'ribbon blue'}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0%" y1="0%" x2="64%" y2="72%">
          <stop stopColor={mint ? '#35dedb' : '#281bee'} />
          <stop offset=".46" stopColor={mint ? '#43e9de' : '#342afa'} />
          <stop offset="1" stopColor={mint ? '#8cfff6' : '#5e82ff'} />
        </linearGradient>
      </defs>
      <path
        stroke={'url(#' + id + ')'}
        pathLength="1"
        strokeDasharray="1 1"
        strokeLinecap="round"
        fill="none"
        d={
          mint
            ? 'M 1070 -36 C 929 101 698 -61 473 51 C 354 110 211 81 212 207 C 213 314 340 348 468 345 C 736 337 617 233 686 147 C 751 68 880 108 847 205 C 817 289 570 381 697 514 C 771 591 916 498 1050 501'
            : 'M -80 0 C 194 21 306 177 306 410 C 306 673 41 620 36 438 C 31 264 332 260 507 337 C 629 391 666 486 751 440 C 891 365 935 414 947 536 Q 959 677 1080 698'
        }
      />
    </svg>
  );
}
