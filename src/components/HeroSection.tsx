import { SignatureSource } from './Signature';
import { lazy, Suspense } from 'react';
import { ArrowDown } from 'lucide-react';
import { SceneBoundary } from './SceneBoundary';

const HeroCanvas = lazy(() => import('./HeroCanvas'));

interface Props {
  motion: boolean;
  ready: boolean;
  setReady: (ready: boolean) => void;
  onExplore: () => void;
}

export function HeroSection({ motion, ready, setReady, onExplore }: Props) {
  return (
    <section id="top" tabIndex={-1} className="hero">
      <div className="introduce">
        <h1>
          <span>
            I’m <SignatureSource />, a game{' '}
          </span>
          <span>developer crafting interactive </span>
          <span>3D worlds and experiences.</span>
        </h1>
      </div>
      <div className="screen-back" aria-hidden="true" />
      {motion && (
        <svg className="frame-sketch" aria-hidden="true">
          <rect width="100%" height="100%" pathLength="1" fill="none" />
        </svg>
      )}
      <div className="stage">
        {(!ready || !motion) && (
          <picture>
            <source media="(max-aspect-ratio: 13/25)" srcSet="./images/marks-portrait.webp" />
            <source media="(max-aspect-ratio: 1/1)" srcSet="./images/marks-square.webp" />
            <img
              className="poster"
              alt="A pile of D-pads, thumbsticks, controller buttons and PlayStation, Xbox, Rockstar, Valorant, Fortnite, Steam, Roblox, Nintendo Switch and League of Legends logos"
              src="./images/marks.webp"
            />
          </picture>
        )}
        <div className={ready && motion ? 'playground ready' : 'playground'}>
          {motion && (
            <SceneBoundary onSupport={setReady}>
              <Suspense fallback={null}>
                <HeroCanvas onReady={setReady} />
              </Suspense>
            </SceneBoundary>
          )}
        </div>
      </div>
      <div className="register">
        {motion && ready && (
          <span className="gesture-note" aria-hidden="true">
            <svg width="30" height="20" viewBox="0 0 30 20" fill="none">
              <ellipse cx="15" cy="11" rx="14" ry="6" stroke="currentColor" />
              <ellipse cx="15" cy="11" rx="8" ry="3.45" stroke="currentColor" />
              <circle cx="15" cy="9" r="2.4" fill="currentColor" />
            </svg>
            <span>Hold &amp; release</span>
          </span>
        )}
        <button className="small explore" onClick={onExplore}>
          Scroll to explore <ArrowDown size={17} strokeWidth={1.7} />
        </button>
      </div>
    </section>
  );
}
