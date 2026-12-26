import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { NotesTranscript } from './components/FlightNotes';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { StorySection } from './components/StorySection';
import { FeaturedWorkSection } from './components/FeaturedWorkSection';
import { FooterSection } from './components/FooterSection';
import { Panels, type Panel } from './components/Panels';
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
  const [motion, setMotion] = useState(() => {
    const explicit = new URLSearchParams(location.search).get('motion');
    if (explicit === 'on' || explicit === 'off') return explicit === 'on';
    try {
      const saved = localStorage.getItem('portfolio-motion');
      if (saved !== null) return saved === 'on';
    } catch {
      /* Storage may be blocked in private tabs. */
    }
    return !matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  function toggleMotion() {
    const url = new URL(location.href);
    if (url.searchParams.has('motion')) {
      url.searchParams.delete('motion');
      history.replaceState(history.state, '', url);
    }
    setMotion(!motion);
    try {
      localStorage.setItem('portfolio-motion', motion ? 'off' : 'on');
    } catch {
      /* Use the current tab. */
    }
  }
  const [panel, setPanel] = useState<Panel | null>(null);
  const [webgl, setWebgl] = useState(false);
  const [nearJourney, setNearJourney] = useState(false);
  const lenis = useRef<Lenis | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const journey = motion && webgl;
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setMotion(!query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (!motion) return;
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
  }, [motion]);
  useEffect(() => {
    if (panel) lenis.current?.stop();
    else lenis.current?.start();
  }, [panel, motion]);
  useEffect(() => {
    if (!journey || nearJourney) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNearJourney(true);
      },
      { rootMargin: '900px' },
    );
    observer.observe(end.current!);
    return () => observer.disconnect();
  }, [nearJourney, journey]);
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
    <div className={motion ? 'animated' : 'still'}>
      {motion && <Motion journey={journey} />}
      {motion && <PageLens motion={motion} />}
      {motion && <GlassElements motion={motion} />}
      <Navbar motion={motion} onContact={contact} onMenu={() => setPanel('menu')} />
      <main>
        <Ribbon motion={motion} paused={!!panel} />
        <HeroSection
          motion={motion}
          ready={webgl}
          setReady={setWebgl}
          onExplore={() => navigate('story')}
        />
        <StorySection
          motion={motion}
          paused={panel === 'reel'}
          reelUrls={reelQueue}
          onOpenAbout={() => setPanel('about')}
          onOpenReel={reel}
        />
        <FeaturedWorkSection motion={motion} onSelectProject={setPanel} />
        {journey && <TransitionRibbon />}
        <div id="journey" ref={end} className={journey ? 'journey-slot' : ''} tabIndex={-1}>
          {!journey && <NotesTranscript />}
          {journey && nearJourney && (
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
          journey={journey}
          motion={motion}
          reelUrls={reelQueue}
          onMotion={toggleMotion}
          onChange={setPanel}
          onNavigate={navigate}
        />
      )}
    </div>
  );
}
