import { Fragment, useLayoutEffect, useRef } from 'react';
import { PROFILE } from '../data/portfolio';

const names = PROFILE.fullName.split(' ');
const ease = (n: number) => {
  const x = Math.min(1, Math.max(0, n));
  return x * x * (3 - 2 * x);
};

export function SignatureSource() {
  return (
    <span className="signature-source">
      {names.map((name, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span>{name}</span>
        </Fragment>
      ))}
    </span>
  );
}

// Smoothly flies the full "Sayanka Kalita" wordmark straight out of the hero
// headline into the top-left header logo — no abbreviation to "SK".
export function Signature({ motion }: { motion: boolean }) {
  const mark = useRef<HTMLAnchorElement>(null);
  const overlay = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const brand = mark.current!;
    const header = brand.parentElement!;
    const heading = document.querySelector('h1')!;
    const source = document.querySelector<HTMLElement>('.signature-source')!;
    const flight = overlay.current!;
    const word = flight.firstElementChild as HTMLElement;

    let origin = { x: 0, y: 0 };
    let targetX = 0;
    let travel = 0;
    let scale = 1;
    let lift = 0;
    let sourceWeight = 480;
    let targetWeight = 540;
    let previous = -1;
    let smoothT = -1;
    let frame = 0;
    let lastTime = 0;

    const apply = (t: number) => {
      if (t === previous) return;
      previous = t;
      const docking = motion ? ease((t - 0.06) / 0.82) : +(t === 1);
      const locked = motion ? ease((t - 0.84) / 0.16) : docking;
      const backing = motion ? ease((t - 0.62) / 0.22) : locked;

      header.style.setProperty('--lift', -lift * docking + 'px');
      header.style.setProperty('--dock', String(locked));
      header.style.setProperty('--backing', String(backing));
      brand.style.visibility = locked > 0.02 || backing > 0.05 ? 'visible' : 'hidden';

      if (!motion) return;
      heading.style.opacity = String(1 - ease(t / 0.22));
      source.style.opacity = t > 0 ? '0' : '1';
      flight.style.opacity = t > 0 ? String(1 - locked) : '0';
      if (t === 0 || t === 1) return;

      flight.style.fontWeight = String(
        Math.round(sourceWeight + (targetWeight - sourceWeight) * docking),
      );
      const s = 1 + (scale - 1) * docking;
      const approxScroll = t * travel;
      const x = origin.x + (targetX - origin.x) * docking;
      const y = (origin.y - Math.min(approxScroll, travel * 0.08)) * (1 - docking);
      word.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;
    };

    const tick = (now: number) => {
      frame = 0;
      const target = Math.min(1, Math.max(0, scrollY / travel));
      const dt = Math.min(0.05, Math.max(0.001, (now - (lastTime || now)) / 1000));
      lastTime = now;
      if (!motion || smoothT < 0) smoothT = target;
      else smoothT += (target - smoothT) * (1 - Math.exp(-dt * 6.5));
      const done = Math.abs(target - smoothT) < 0.0008;
      if (done) smoothT = target;
      apply(smoothT);
      if (!done && motion) frame = requestAnimationFrame(tick);
      else lastTime = 0;
    };

    const paint = () => {
      if (!motion) {
        apply(Math.min(1, Math.max(0, scrollY / travel)));
        return;
      }
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const measure = () => {
      const box = header.getBoundingClientRect();
      const sourceRect = source.getBoundingClientRect();
      const brandRect = brand.getBoundingClientRect();
      const sourceStyle = getComputedStyle(source);
      const brandStyle = getComputedStyle(brand);

      const sourceSize = parseFloat(sourceStyle.fontSize) || 40;
      const brandSize = parseFloat(brandStyle.fontSize) || 20;
      sourceWeight = parseFloat(sourceStyle.fontWeight) || 480;
      targetWeight = parseFloat(brandStyle.fontWeight) || 540;

      flight.style.fontSize = sourceSize + 'px';
      lift = parseFloat(getComputedStyle(header).top) - 16;
      travel = Math.max(120, Math.min(innerHeight * 0.24, 220));
      scale = brandSize / sourceSize;

      const brandPadLeft = parseFloat(brandStyle.paddingLeft) || 0;
      targetX = brandRect.left - box.left + brandPadLeft;
      origin = {
        x: sourceRect.left - box.left,
        y: sourceRect.top + sourceRect.height * 0.5 + scrollY - header.offsetTop - box.height * 0.5,
      };
      previous = -1;
      smoothT = Math.min(1, Math.max(0, scrollY / travel));
      apply(smoothT);
    };

    const observer = new ResizeObserver(measure);
    observer.observe(source);
    observer.observe(header);
    observer.observe(heading);
    observer.observe(brand);
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', paint, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', paint);
      heading.style.removeProperty('opacity');
      source.style.removeProperty('opacity');
      flight.style.opacity = '0';
    };
  }, [motion]);

  return (
    <>
      <a ref={mark} href="#top" aria-label={PROFILE.fullName + ' home'} className="brand">
        <span>{PROFILE.fullName}</span>
      </a>
      <div ref={overlay} aria-hidden="true" className="signature-flight">
        <span>{PROFILE.fullName}</span>
      </div>
    </>
  );
}
