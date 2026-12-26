import { useLayoutEffect, useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Signature } from './Signature';

export function Navbar({
  onContact,
  onMenu,
  motion,
}: {
  motion: boolean;
  onContact: () => void;
  onMenu: () => void;
}) {
  const nav = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const header = nav.current!;
    let ranges: { from: number; to: number }[] = [];
    function update() {
      header.classList.toggle(
        'over-scene',
        ranges.some(({ from, to }) => scrollY >= from && scrollY < to),
      );
      header.classList.toggle('past-register', scrollY >= ranges[0].to - 86);
      const flight = ranges[ranges.length - 1];
      header.classList.toggle(
        'in-flight',
        scrollY >= flight.from + innerHeight * 0.45 && scrollY < flight.to,
      );
    }
    function measure() {
      const covers = Array.from(
        document.querySelectorAll<HTMLElement>(
          '.screen-back,.story-text,.reel-cover,.projects,.orbit-plot,#journey',
        ),
      );
      ranges = covers.map((cover) => {
        if (cover.id === 'journey' && !cover.classList.contains('journey-slot'))
          return { from: Infinity, to: Infinity };
        const box = cover.getBoundingClientRect();
        const cutoff = cover.id === 'journey' ? innerHeight * 0.52 : header.offsetHeight + 32;
        return { from: Math.max(1, scrollY + box.top - cutoff), to: scrollY + box.bottom - 8 };
      });
      update();
    }
    const observer = new ResizeObserver(measure);
    document
      .querySelectorAll('main,.hero,.projects,.screen-back,.reel-cover,header,body')
      .forEach((el) => observer.observe(el));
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
        <button className="pill dark" onClick={onContact}>
          Let’s talk{' '}
          <span className="talk-arrow">
            <ArrowUpRight size={18} strokeWidth={2} />
          </span>
        </button>
        <button className="menu" onClick={onMenu} aria-label="Menu" aria-haspopup="dialog">
          Menu{' '}
          <span aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
        </button>
      </div>
    </header>
  );
}
