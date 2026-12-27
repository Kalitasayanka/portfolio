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
          <span>developer building 3D worlds </span>
          <span>in Unreal Engine and Unity.</span>
        </h1>
      </div>
      <div className="screen-back" aria-hidden="true" />
      {motion && (
        <>
          <svg className="frame-sketch" aria-hidden="true">
            <rect width="100%" height="100%" pathLength="1" fill="none" />
          </svg>
          <span className={ready ? 'build-trace ready small' : 'build-trace small'} aria-hidden="true">
            <i />
            <span>{ready ? 'SYS // 3D STAGE LIVE' : 'SYS // COMPILING'}</span>
          </span>
          <svg className="hud-orbit" width="68" height="68" viewBox="-48 -48 96 96" aria-hidden="true">
            <g className="hud-orbit-spin">
              <circle r="34" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" opacity="0.34" />
              <circle r="22" fill="none" stroke="currentColor" strokeWidth="0.9" strokeDasharray="18 28" opacity="0.55" />
              <circle cx="34" cy="0" r="2.2" fill="currentColor" opacity="0.8" />
            </g>
            <path d="M -8 0 H 8 M 0 -8 V 8" stroke="currentColor" strokeWidth="1" opacity="0.45" />
          </svg>
        </>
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
          Explore my work <ArrowDown size={17} strokeWidth={1.7} />
        </button>
      </div>
    </section>
  );
}
