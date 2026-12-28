import { useId, useLayoutEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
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
  const waveClipId = useId();
  useLayoutEffect(() => {
    const header = nav.current!;
    const journey = document.getElementById('journey')!;
    const footer = document.querySelector('footer')!;
    const brand = header.querySelector<HTMLElement>('.brand')!;
    // Cache document coordinates. Scrolling only performs a single read on the expanding tablet when mounted.
    let end = Infinity,
      top = 0,
      bottom = 0,
      leftEdge = 0;
    let tablet: Element | null = null;
    let deviceObserver: MutationObserver | undefined;
    let zones: { top: number; bottom: number; media: boolean }[] = [];
    function update() {
      const y = scrollY;
      const atFooter = y >= end;
      let deviceOnBrand = false;
      if (tablet) {
        const r = tablet.getBoundingClientRect();
        deviceOnBrand = r.width > 0 && r.top <= bottom - 4 && r.bottom >= top + 4 && r.left <= leftEdge;
      }
      const zone = zones.find((r) => y > r.top && y < r.bottom);
      header.classList.toggle('at-footer', atFooter);
      header.classList.toggle('in-flight', !atFooter && (deviceOnBrand || !!zone?.media));
      header.classList.toggle('over-copy', !atFooter && !deviceOnBrand && !!zone && !zone.media);
    }
    function measure() {
      const y = scrollY;
      top = header.offsetTop;
      bottom = top + header.offsetHeight;
      const mid = (top + bottom) / 2;
      leftEdge = header.offsetLeft + brand.offsetWidth;
      deviceObserver?.disconnect();
      tablet = journey.querySelector('.flight-device');
      if (tablet) {
        deviceObserver = new MutationObserver(update);
        deviceObserver.observe(tablet, { attributes: true, attributeFilter: ['data-open'] });
      }
      end = y + footer.getBoundingClientRect().top - bottom - 6;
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
          <svg viewBox="0 0 24 16" width="22" height="16" fill="none" aria-hidden="true">
            <clipPath id={waveClipId}>
              <rect x="3" y="0" width="18" height="16" rx="1" />
            </clipPath>
            <line
              className={muted ? 'sound-dash is-muted' : 'sound-dash'}
              x1="4.5"
              y1="8"
              x2="19.5"
              y2="8"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <g clipPath={`url(#${waveClipId})`}>
              <g className={muted ? 'sound-wave is-muted' : 'sound-wave'}>
                <path
                  d="M-24 8q3-8.5 6 0t6 0 6 0 6 0 6 0 6 0 6 0 6 0 6 0"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  className="sine"
                />
              </g>
            </g>
          </svg>
        </button>
        <button className="pill dark dot-pill" onClick={onContact} aria-haspopup="dialog">
          <span className="pill-label">Let’s talk</span>
          <ArrowRight className="pill-arrow" size={14} strokeWidth={2.2} aria-hidden="true" />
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
