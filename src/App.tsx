import { OrbitFallback } from './components/FlightFinale';
import { PointerWake } from './components/PointerWake';
import { reducedMotion } from './components/motionPreference';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { StorySection } from './components/StorySection';
import { FeaturedWorkSection } from './components/FeaturedWorkSection';
import { FooterSection } from './components/FooterSection';
import { Panels, type Panel } from './components/Panels';
import { LoadingScreen } from './components/LoadingScreen';
import { PROFILE, type Project } from './data/portfolio';

import { Motion, TransitionRibbon } from './components/Motion';
import { GlassElements } from './components/GlassElements';
import { SceneBoundary } from './components/SceneBoundary';
const TunnelJourney = lazy(() => import('./components/TunnelJourney'));

export default function App() {
  const [reelQueue] = useState(() => {
    const list = [...PROFILE.reelUrls];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  });
  const [muted, setMuted] = useState(true);
  const [loading, setLoading] = useState(true);
  const [gallery, setGallery] = useState<Project[]>([]);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [heroStatus, setHeroStatus] = useState<'pending' | 'ready' | 'unsupported'>('pending');
  const [journeyReady, setJourneyReady] = useState(false);
  const [workReady, setWorkReady] = useState(false);
  const webgl = heroStatus === 'ready';
  const allReady =
    heroStatus !== 'pending' && (heroStatus === 'unsupported' || journeyReady) && workReady;
  const lenis = useRef<Lenis | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const handleLoaded = useCallback(() => setLoading(false), []);
  const handleHeroSupport = useCallback(
    (supported: boolean) => setHeroStatus(supported ? 'ready' : 'unsupported'),
    [],
  );
  const handleJourneyReady = useCallback(() => setJourneyReady(true), []);
  const handleWorkReady = useCallback(() => setWorkReady(true), []);

  useEffect(() => {
    const scroll = new Lenis({
      smoothWheel: !reducedMotion.matches,
      autoRaf: true,
      anchors: true,
      duration: 1.35,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });
    lenis.current = scroll;
    const preference = () => {
      scroll.options.smoothWheel = !reducedMotion.matches;
    };
    reducedMotion.addEventListener('change', preference);
    return () => {
      reducedMotion.removeEventListener('change', preference);
      scroll.destroy();
      lenis.current = null;
    };
  }, []);

  useEffect(() => {
    if (panel || loading) lenis.current?.stop();
    else {
      lenis.current?.start();
      requestAnimationFrame(() => lenis.current?.resize());
    }
  }, [panel, loading]);

  // The WebGL scene changes the document height after the browser resolves the initial fragment.
  useEffect(() => {
    if (loading || !location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    const frame = requestAnimationFrame(() => {
      lenis.current?.resize();
      lenis.current?.scrollTo(target, { immediate: true, force: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [loading]);

  function navigate(id: string) {
    setPanel(null);
    requestAnimationFrame(() => {
      const target = document.getElementById(id);
      if (!target) return;
      target.focus({ preventScroll: true });
      if (lenis.current)
        lenis.current.scrollTo(target, { force: true, immediate: reducedMotion.matches });
      else target.scrollIntoView();
    });
  }

  const contact = () => setPanel('contact');
  const reel = () => setPanel('reel');

  return (
    <div className="animated">
      {loading && <LoadingScreen heroReady={allReady} onDone={handleLoaded} />}
      <Motion journey={webgl} />
      <GlassElements motion />
      <PointerWake />
      <Navbar
        motion
        muted={muted}
        onSound={() => setMuted(!muted)}
        onContact={contact}
        onMenu={() => setPanel('menu')}
      />
      <main>
        <HeroSection
          motion
          ready={webgl}
          setReady={handleHeroSupport}
          onExplore={() => navigate('story')}
        />
        <StorySection
          muted={muted}
          motion
          paused={panel === 'reel' || loading}
          reelUrls={reelQueue}
          onOpenReel={reel}
        />
        <FeaturedWorkSection
          motion
          onReady={handleWorkReady}
          onSelectProject={(p, list) => {
            setGallery(list);
            setPanel(p);
          }}
        />
        <TransitionRibbon />
        <div id="journey" ref={end} className={heroStatus !== 'unsupported' ? 'journey-slot' : ''} tabIndex={-1}>
          {heroStatus === 'unsupported' && (
            <div className="flight-fallback">
              <img src="./images/orbit.webp" alt="An astronaut floating above Earth" />
              <p>
                I build responsive game systems, procedural worlds and real-time graphics with Unity
                and Unreal Engine.
              </p>
            </div>
          )}
          {!loading && heroStatus === 'unsupported' && <OrbitFallback />}
          {webgl && (
            <SceneBoundary onSupport={handleHeroSupport}>
              <Suspense fallback={null}>
                <TunnelJourney onSupport={handleHeroSupport} onReady={handleJourneyReady} />
              </Suspense>
            </SceneBoundary>
          )}
        </div>
      </main>
      <FooterSection onContact={contact} onAbout={() => navigate('story')} />
      {panel && (
        <Panels
          panel={panel}
          gallery={gallery}
          journey={webgl}
          reelUrls={reelQueue}
          muted={muted}
          onSound={() => setMuted((m) => !m)}
          onChange={setPanel}
          onNavigate={navigate}
        />
      )}
    </div>
  );
}
