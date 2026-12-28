import { PROFILE } from '../data/portfolio';
import { Kinetic } from './Kinetic';
import { lazy, Suspense } from 'react';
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
          <Kinetic text={'I’m ' + PROFILE.fullName + ', a game'} />
          <Kinetic text="developer building 3D worlds" line={1} />
          <Kinetic text="in Unreal Engine and Unity." line={2} />
        </h1>
      </div>
      <div className="screen-back" aria-hidden="true" />
      <div className="stage">
        {(!ready || !motion) && (
          <picture>
            <source media="(max-aspect-ratio: 13/25)" srcSet="./images/marks-portrait.webp" />
            <source media="(max-aspect-ratio: 1/1)" srcSet="./images/marks-square.webp" />
            <img
              className="poster"
              alt="A pile of D-pads, thumbsticks, six-way connectors and PlayStation, Xbox, Rockstar, Valorant, Fortnite, Steam, Roblox, Nintendo Switch and League of Legends logos"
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
        <i aria-hidden="true" />
        <i aria-hidden="true" />
        <button className="small explore" onClick={onExplore}>
          <Kinetic text="Scroll to explore" />
        </button>
        <i aria-hidden="true" />
        <i aria-hidden="true" />
      </div>
    </section>
  );
}
