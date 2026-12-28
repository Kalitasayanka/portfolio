import { reducedMotion } from './motionPreference';
import { useEffect, useState } from 'react';
import './loading.css';

interface LoadingScreenProps {
  heroReady: boolean;
  onDone: () => void;
}

export function LoadingScreen({ heroReady, onDone }: LoadingScreenProps) {
  const [progress, setProgress] = useState(8);
  const [assetsDone, setAssetsDone] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  // The hero already requests the correct responsive poster. Keep below-fold work off the critical path.
  useEffect(() => {
    let cancelled = false;
    const tasks = [
      document.fonts.ready,
      import('./HeroCanvas'),
      document.querySelector<HTMLImageElement>('.poster')?.decode(),
    ];
    let finished = 0;
    for (const task of tasks) {
      Promise.resolve(task)
        .catch(() => null)
        .then(() => {
          if (cancelled) return;
          finished++;
          const next = Math.round(8 + (82 * finished) / tasks.length);
          setProgress((previous) => Math.max(previous, next));
          if (finished === tasks.length) setAssetsDone(true);
        });
    }

    // Hard safety cap so slow networks or browsers without WebGL never hang forever.
    const safety = window.setTimeout(() => {
      if (!cancelled) {
        setAssetsDone(true);
        setTimedOut(true);
      }
    }, 1800);

    return () => {
      cancelled = true;
      window.clearTimeout(safety);
    };
  }, []);

  // Once assets are decoded and HeroCanvas reports ready (or safety cap elapses), smoothly exit.
  useEffect(() => {
    if (!assetsDone || (!heroReady && !timedOut)) return;
    setProgress(100);
    const reduced = reducedMotion.matches;
    const startExit = window.setTimeout(() => setExiting(true), reduced ? 0 : 295);
    const finish = window.setTimeout(() => onDone(), reduced ? 0 : 1280);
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
      <div className="loader-track" aria-hidden="true">
        <div className="loader-fill" style={{ transform: `scaleX(${progress / 100})` }} />
      </div>
      <div className="loader-count" aria-hidden="true">
        {String(progress)
          .padStart(3, '0')
          .split('')
          .map((digit, i) => (
            <span key={i}>
              <span style={{ transform: `translateY(-${Number(digit)}em)` }}>0123456789</span>
            </span>
          ))}
      </div>
    </div>
  );
}
