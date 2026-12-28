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
    const footer = document.querySelector('footer')!;
    const brand = header.querySelector<HTMLElement>('.brand')!;
    // Cache document coordinates. Scrolling and the device's opening animation never need a layout read.
    let end = Infinity,
      deviceOnBrand = false;
    let deviceObserver: IntersectionObserver | undefined;
    let zones: { top: number; bottom: number; media: boolean }[] = [];
    function update() {
      const y = scrollY;
      const atFooter = y >= end;
      const zone = zones.find((r) => y > r.top && y < r.bottom);
      header.classList.toggle('at-footer', atFooter);
      header.classList.toggle('in-flight', !atFooter && (deviceOnBrand || !!zone?.media));
      header.classList.toggle('over-copy', !atFooter && !deviceOnBrand && !!zone && !zone.media);
    }
    function measure() {
      const y = scrollY;
      const top = header.offsetTop,
        bottom = top + header.offsetHeight,
        mid = (top + bottom) / 2;
      // Watch a thin strip under the name. It follows the rotating tablet without
      // measuring a transformed 3D element in the scroll handler.
      deviceObserver?.disconnect();
      const tablet = journey.querySelector('.flight-device');
      if (tablet) {
        const bottomInset = Math.max(0, innerHeight - mid - 2);
        deviceObserver = new IntersectionObserver(
          ([entry]) => {
            deviceOnBrand = entry.isIntersecting;
            update();
          },
          { rootMargin: '-' + mid + 'px 0px -' + bottomInset + 'px 0px' },
        );
        deviceObserver.observe(tablet);
      } else deviceOnBrand = false;
      end = y + footer.getBoundingClientRect().top - bottom - 6;
      const leftEdge = header.offsetLeft + brand.offsetWidth;
      zones = [];
      const media = '.stage,.reel-cover-wrap,.artwork,.orbit-fallback,.flight-fallback img';
      document
        .querySelectorAll<HTMLElement>(
          media +
            ',.introduce,.story-copy,.flight-intro-mobile,.story-text h2,.bridge h2,.work-head,.reel-ticker,.filters,.project-name,.project .small',
        )
        .forEach((el) => {
          // Offset coordinates exclude the entrance translation on headings and cards.
          if (!el.offsetHeight) return;
          let x = 0,
            y = 0;
          for (
            let parent: HTMLElement | null = el;
            parent;
            parent = parent.offsetParent as HTMLElement | null
          ) {
            x += parent.offsetLeft;
            y += parent.offsetTop;
          }
          if (x > leftEdge) return;
          const image = el.matches(media);
          zones.push({
            top: y - (image ? mid : bottom - 6),
            bottom: y + el.offsetHeight - (image ? mid : top + 6),
            media: image,
          });
        });
      update();
    }
    const mount = new MutationObserver(measure);
    mount.observe(journey, { childList: true });
    const observer = new ResizeObserver(measure);
    document
      .querySelectorAll('main,#journey,header,body,.work,.story,.bridge')
      .forEach((el) => observer.observe(el));
    measure();
    window.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      mount.disconnect();
      deviceObserver?.disconnect();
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
