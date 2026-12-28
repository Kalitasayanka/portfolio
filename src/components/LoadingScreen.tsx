import { reducedMotion } from './motionPreference';
import { type CSSProperties, useEffect, useState } from 'react';
import './loading.css';

interface LoadingScreenProps {
  heroReady: boolean;
  onDone: () => void;
}

const SITE_IMAGES = [
  './images/marks.webp',
  './images/marks-portrait.webp',
  './images/marks-square.webp',
  './images/orbit.webp',
  './images/tiffy.webp',
  './images/letter.webp',
  './images/chipset.webp',
  './images/flower.webp',
  './images/studio.webp',
];

function preloadImage(src: string) {
  return new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => null).finally(resolve);
      } else {
        resolve();
      }
    };
    img.onerror = () => resolve();
    img.src = src;
  });
}

export function LoadingScreen({ heroReady, onDone }: LoadingScreenProps) {
  const [progress, setProgress] = useState(8);
  const [assetsDone, setAssetsDone] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  // Preload all fonts, WebGL scenes, and section artwork upfront before revealing the page.
  useEffect(() => {
    let cancelled = false;
    const tasks: Promise<unknown>[] = [
      document.fonts.ready,
      import('./HeroCanvas'),
      import('./TunnelJourney'),
      Promise.resolve(document.querySelector<HTMLImageElement>('.poster')?.decode()),
      ...SITE_IMAGES.map(preloadImage),
    ];
    let finished = 0;
    for (const task of tasks) {
      Promise.resolve(task)
        .catch(() => null)
        .then(() => {
          if (cancelled) return;
          finished++;
          const next = Math.round(8 + (84 * finished) / tasks.length);
          setProgress((previous) => Math.max(previous, next));
          if (finished === tasks.length) setAssetsDone(true);
        });
    }

    // Hard safety cap so slow networks or offline browsers never hang indefinitely.
    const safety = window.setTimeout(() => {
      if (!cancelled) {
        setAssetsDone(true);
        setTimedOut(true);
      }
    }, 12000);

    return () => {
      cancelled = true;
      window.clearTimeout(safety);
    };
  }, []);

  // Once assets, GitHub work, and both WebGL scenes are compiled/rendered, paint 2 frames then exit.
  useEffect(() => {
    if (!assetsDone || (!heroReady && !timedOut)) return;
    setProgress(100);
    const reduced = reducedMotion.matches;
    let raf1 = 0;
    let raf2 = 0;
    let startExit = 0;
    let finish = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        startExit = window.setTimeout(() => setExiting(true), reduced ? 0 : 420);
        finish = window.setTimeout(() => onDone(), reduced ? 0 : 1350);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.clearTimeout(startExit);
      window.clearTimeout(finish);
    };
  }, [assetsDone, heroReady, timedOut, onDone]);

  // Prevent scroll flicker while preloading.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <div
      className={exiting ? 'loader-overlay exiting' : 'loader-overlay'}
      role="status"
      aria-live="polite"
      aria-label={`Loading portfolio ${progress}%`}
    >
      <BootMark progress={progress} />
    </div>
  );
}
// A hand-drawn pixel monogram with one independent depth plane per tile.
const cells = [
  '01111010001',
  '10000010010',
  '10000010100',
  '01110011000',
  '00001010100',
  '00001010010',
  '11110010001',
].flatMap((row, y) => [...row].flatMap((v, x) => (v === '1' ? [{ x, y }] : [])));

function BootMark({ progress }: { progress: number }) {
  return (
    <div className="boot-mark" aria-hidden="true">
      <svg viewBox="-2 -2 117 78" fill="none">
        {cells.map(({ x, y }) => (
          <g key={x + '-' + y} transform={'translate(' + x * 10 + ' ' + y * 10 + ')'}>
            <g
              className="tile"
              style={
                {
                  '--dx': (x - 5) * 14 + 'px',
                  '--dy': (y - 3) * 16 + 'px',
                  '--lag': x * 15 + (y % 3) * 26 + 'ms',
                } as CSSProperties
              }
            >
              <path d="M0 9h9l3 3H3Z" fill="#2838bc" />
              <path d="M9 0l3 3v9L9 9Z" fill="#8195ff" />
              <rect width="9" height="9" rx=".7" fill={x < 5 ? '#101321' : '#3545ff'} />
            </g>
          </g>
        ))}
      </svg>
      <div className="boot-meter">
        <i>
          <b style={{ transform: 'scaleX(' + progress / 100 + ')' }} />
        </i>
        <span>{progress}%</span>
      </div>
    </div>
  );
}
