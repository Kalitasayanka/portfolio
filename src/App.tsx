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
import { PROFILE } from './data/portfolio';

import { Motion, TransitionRibbon } from './components/Motion';
import { Ribbon } from './components/Ribbon';
import { GlassElements } from './components/GlassElements';
import { PageLens } from './components/PageLens';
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
  const [loading, setLoading] = useState(true);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [webgl, setWebgl] = useState(false);
  const [nearJourney, setNearJourney] = useState(false);
  const lenis = useRef<Lenis | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const handleLoaded = useCallback(() => setLoading(false), []);

  useEffect(() => {
    const scroll = new Lenis({
      autoRaf: true,
      anchors: true,
      duration: 1.35,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });
    lenis.current = scroll;
    return () => {
      scroll.destroy();
      lenis.current = null;
    };
  }, []);

  useEffect(() => {
    if (panel || loading) lenis.current?.stop();
    else lenis.current?.start();
  }, [panel, loading]);

  useEffect(() => {
    if (!webgl || nearJourney) return;
    if (!loading) {
      setNearJourney(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNearJourney(true);
      },
      { rootMargin: '1600px' },
    );
    if (end.current) observer.observe(end.current);
    return () => observer.disconnect();
  }, [nearJourney, webgl, loading]);

  function navigate(id: string) {
    setPanel(null);
    if (id === 'journey') setNearJourney(true);
    requestAnimationFrame(() => {
      const target = document.getElementById(id);
      if (!target) return;
      target.focus({ preventScroll: true });
      if (lenis.current) lenis.current.scrollTo(target, { force: true });
      else target.scrollIntoView();
    });
  }

  const contact = () => setPanel('contact');
  const reel = () => setPanel('reel');

  return (
    <div className="animated">
      {loading && <LoadingScreen heroReady={webgl} onDone={handleLoaded} />}
      <Motion journey={webgl} />
      <PageLens motion />
      <GlassElements motion />
      <Navbar motion onContact={contact} onMenu={() => setPanel('menu')} />
      <main>
        <Ribbon motion paused={!!panel || loading} />
        <HeroSection motion ready={webgl} setReady={setWebgl} onExplore={() => navigate('work')} />
        <StorySection
          motion
          paused={!!panel || loading}
          reelUrls={reelQueue}
          onOpenAbout={() => setPanel('about')}
          onOpenReel={reel}
        />
        <FeaturedWorkSection motion onSelectProject={setPanel} />
        {webgl && <TransitionRibbon />}
        <div id="journey" ref={end} className={webgl ? 'journey-slot' : ''} tabIndex={-1}>
          {webgl && nearJourney && (
            <SceneBoundary onSupport={setWebgl}>
              <Suspense fallback={null}>
                <TunnelJourney onSupport={setWebgl} />
              </Suspense>
            </SceneBoundary>
          )}
        </div>
      </main>
      <FooterSection onContact={contact} />
      {panel && (
        <Panels
          panel={panel}
          journey={webgl}
          reelUrls={reelQueue}
          onChange={setPanel}
          onNavigate={navigate}
        />
      )}
    </div>
  );
}
