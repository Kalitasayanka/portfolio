import { useEffect, useState } from 'react';
import { PROFILE } from '../data/portfolio';
import { fetchGitHubProjects } from '../utils/githubProjects';
import './loading.css';

const LOCAL_IMAGES = [
  './images/marks.webp',
  './images/marks-square.webp',
  './images/marks-portrait.webp',
  './images/showreel-core.webp',
];

function preloadImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(resolve);
      } else {
        resolve();
      }
    };
    img.onerror = () => resolve();
    img.src = src;
  });
}

interface LoadingScreenProps {
  heroReady: boolean;
  onDone: () => void;
}

export function LoadingScreen({ heroReady, onDone }: LoadingScreenProps) {
  const [progress, setProgress] = useState(8);
  const [label, setLabel] = useState('Initializing experience');
  const [assetsDone, setAssetsDone] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  // Preload fonts, images, lazy 3D chunks, and GitHub Featured Work in parallel.
  useEffect(() => {
    let cancelled = false;
    const tasks: { name: string; run: Promise<unknown> }[] = [
      {
        name: 'Loading typography',
        run: document.fonts ? document.fonts.ready : Promise.resolve(),
      },
      ...LOCAL_IMAGES.map((src) => ({
        name: 'Decoding visuals',
        run: preloadImage(src),
      })),
      {
        name: 'Warming up 3D hero',
        run: import('./HeroCanvas').catch(() => null),
      },
      {
        name: 'Preloading 3D core',
        run: import('./TunnelJourney').catch(() => null),
      },
      {
        name: 'Syncing GitHub work',
        run: fetchGitHubProjects(PROFILE.githubUsername).catch(() => null),
      },
    ];

    let finished = 0;
    const total = tasks.length;

    tasks.forEach((task) => {
      task.run.finally(() => {
        if (cancelled) return;
        finished += 1;
        setLabel(finished >= total ? 'Preparing 3D stage' : task.name);
        setProgress(Math.round(8 + (finished / total) * 82));
        if (finished >= total) setAssetsDone(true);
      });
    });

    // Hard safety cap so slow networks or browsers without WebGL never hang forever.
    const safety = window.setTimeout(() => {
      if (!cancelled) {
        setAssetsDone(true);
        setTimedOut(true);
      }
    }, 4800);

    return () => {
      cancelled = true;
      window.clearTimeout(safety);
    };
  }, []);

  // Once assets are decoded and HeroCanvas reports ready (or safety cap elapses), smoothly exit.
  useEffect(() => {
    if (!assetsDone || (!heroReady && !timedOut)) return;
    setProgress(100);
    setLabel('Ready');
    const startExit = window.setTimeout(() => setExiting(true), 220);
    const finish = window.setTimeout(() => onDone(), 780);
    return () => {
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
      <div className="loader-inner">
        <div className="loader-top small">
          <span>{PROFILE.fullName}</span>
          <span>{String(progress).padStart(3, '0')}%</span>
        </div>
        <div className="loader-track" aria-hidden="true">
          <div className="loader-fill" style={{ transform: `scaleX(${progress / 100})` }} />
        </div>
        <p className="loader-status small">{label}</p>
      </div>
    </div>
  );
}
