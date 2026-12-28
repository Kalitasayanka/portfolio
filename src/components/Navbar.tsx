import { useLayoutEffect, useRef } from 'react';
import { Signature } from './Signature';

export function Navbar({
  onContact,
  onMenu,
  motion,
  muted,
  onSound,
}: {
  motion: boolean;
  muted: boolean;
  onSound: () => void;
  onContact: () => void;
  onMenu: () => void;
}) {
  const nav = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const header = nav.current!;
    const journey = document.getElementById('journey')!;
    const brand = header.querySelector<HTMLElement>('.brand')!;
    let from = 0,
      to = 0;
    let bounds: { top: number; bottom: number }[] = [];
    function update() {
      const flight = scrollY >= from && scrollY < to;
      header.classList.toggle('in-flight', flight);
      header.classList.toggle(
        'over-scene',
        !flight && bounds.some((rect) => scrollY > rect.top && scrollY < rect.bottom),
      );
    }
    function measure() {
      const area = journey.getBoundingClientRect();
      from = journey.classList.contains('journey-slot')
        ? scrollY + area.top + Math.max(0, area.height - innerHeight) * 0.101
        : Infinity;
      to = scrollY + area.bottom - header.offsetTop - 10;
      const leftEdge = header.offsetLeft + brand.offsetWidth;
      bounds = [];
      document
        .querySelectorAll(
          '.stage,.story-copy,.reel-cover-wrap,.project,.foot-cols,.foot-bottom,.story-text h2,.bridge h2,.work-head,.next-page',
        )
        .forEach((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.left > leftEdge) return;
          bounds.push({
            top: scrollY + rect.top - header.offsetTop - header.offsetHeight,
            bottom: scrollY + rect.bottom - header.offsetTop,
          });
        });
      update();
    }
    const observer = new ResizeObserver(measure);
    document.querySelectorAll('main,#journey,header,body').forEach((el) => observer.observe(el));
    measure();
    window.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', update);
    };
  }, []);
  return (
    <header ref={nav}>
      <Signature motion={motion} />
      <div className="controls">
        <button
          className="sound-toggle"
          onClick={onSound}
          aria-pressed={!muted}
          aria-label={muted ? 'Unmute showreel music' : 'Mute showreel music'}
        >
          <svg viewBox="0 0 24 16" width="20" height="16" fill="none" aria-hidden="true">
            <path
              d={muted ? 'M2 8H22' : 'M-22 8q3-9 6 0t6 0 6 0 6 0 6 0 6 0 6 0 6 0'}
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              className={muted ? undefined : 'sine'}
            />
          </svg>
        </button>
        <button className="pill dark" onClick={onContact} aria-haspopup="dialog">
          Let’s talk <span className="talk-arrow" aria-hidden="true" />
        </button>
        <button className="menu" onClick={onMenu} aria-label="Menu" aria-haspopup="dialog">
          Menu{' '}
          <span aria-hidden="true">
            <i />
            <i />
          </span>
        </button>
      </div>
    </header>
  );
}
