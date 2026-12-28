import { Lines, Cascade } from './Kinetic';
import { ArrowRight } from 'lucide-react';
import { reducedMotion } from './motionPreference';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Plot } from './Plot';
import { Ribbon } from './Ribbon';
import { PROFILE, SKILLS } from '../data/portfolio';
import { getYouTubeEmbedUrl } from './Panels';

export function StorySection({
  motion,
  muted,
  paused = false,
  reelUrls,
  onOpenReel,
}: {
  motion: boolean;
  muted: boolean;
  paused?: boolean;
  reelUrls: string[];
  onOpenReel: () => void;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const [inRange, setInRange] = useState(false);
  const [previewRequested, setPreviewRequested] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => setInRange(entry.isIntersecting), {
      rootMargin: '1200px 0px',
    });
    io.observe(coverRef.current!);
    return () => io.disconnect();
  }, []);
  const idle = muted && !inRange;
  const [previewLoaded, setPreviewLoaded] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);

  const pausedRef = useRef(paused);
  const mutedRef = useRef(muted);
  pausedRef.current = paused || idle;
  mutedRef.current = muted;

  useEffect(() => {
    if (!paused) setPreviewRequested(true);
  }, [paused]);

  const inlineReelUrl = reelUrls.length
    ? getYouTubeEmbedUrl(reelUrls[0], {
        mute: true,
        loop: true,
        controls: false,
        enableJsApi: true,
        playlistUrls: reelUrls,
      })
    : null;

  const sendCommand = useCallback((func: string, args: unknown[] = []) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(JSON.stringify({ event: 'command', func, args }), 'https://www.youtube.com');
  }, []);

  const syncPlayback = useCallback(() => {
    if (!previewLoaded || pausedRef.current) return;
    sendCommand('playVideo');
    if (mutedRef.current) {
      sendCommand('mute');
    } else {
      sendCommand('setVolume', [80]);
      sendCommand('unMute');
    }
  }, [previewLoaded, sendCommand]);

  // Complete YouTube iframe JS API handshake once mounted so play/unMute commands never drop.
  useEffect(() => {
    if (!previewLoaded || paused) return;
    const pingListening = () => {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }),
        'https://www.youtube.com',
      );
    };
    pingListening();
    let attempts = 0;
    const timer = window.setInterval(() => {
      if (playerReady || ++attempts > 32) {
        window.clearInterval(timer);
        return;
      }
      pingListening();
    }, 250);
    return () => window.clearInterval(timer);
  }, [previewLoaded, playerReady, paused]);

  // Keep the preview in sync when the embedded player finishes loading.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (
        event.origin !== 'https://www.youtube.com' ||
        event.source !== iframeRef.current?.contentWindow
      )
        return;
      let data: { event?: string; info?: { muted?: boolean; playerState?: number } } | null = null;
      try {
        data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      if (!data) return;
      if (data.event === 'onReady') {
        setPlayerReady(true);
        syncPlayback();
      } else if (data.event === 'infoDelivery' && data.info) {
        setPlayerReady(true);
        // Recover cleanly if a browser/embed pauses playback while still unpaused on the site.
        if (data.info.playerState === 2 && !pausedRef.current) {
          sendCommand('playVideo');
        }
      } else if (data.event === 'onStateChange' && typeof data.info === 'number') {
        if (data.info === 2 && !pausedRef.current) {
          sendCommand('playVideo');
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [syncPlayback]);

  // Keep music playing by choice. Pause muted video decoding outside the reel on every device.
  useEffect(() => {
    if (idle && previewLoaded) {
      sendCommand('mute');
      sendCommand('pauseVideo');
    } else syncPlayback();
  }, [idle, paused, muted, previewLoaded, playerReady, syncPlayback, sendCommand]);

  // Reset loaded/ready flags whenever the inline iframe unmounts (e.g. while fullscreen reel is open).
  useEffect(() => {
    if (paused) {
      setPreviewLoaded(false);
      setPlayerReady(false);
    }
  }, [paused]);

  return (
    <section className="story section" id="story" tabIndex={-1}>
      <Ribbon />
      <div className="story-text">
        <h2 className="rise">
          <Lines wide={['Worlds made', 'to play.']} narrow={['Worlds', 'made', 'to play.']} />
        </h2>
        <div className="story-body">
          <div className="story-copy rise">
            <p>
              <Cascade
                text={
                  'I’m an indie game developer and student at ' +
                  PROFILE.university +
                  ', building procedural maps, rich 3D environments, and tactile gameplay systems. I tune small details like the arc of a jump and the way a camera settles after a landing.'
                }
              />
            </p>
            <details
              onToggle={(event) => {
                const details = event.currentTarget;
                if (!details.open) return;
                requestAnimationFrame(() => {
                  if (matchMedia('(max-width: 780px)').matches) {
                    details.scrollIntoView({
                      block: 'nearest',
                      behavior: reducedMotion.matches ? 'instant' : 'smooth',
                    });
                    return;
                  }
                  const sk = details.querySelector<HTMLElement>('.story-skills');
                  const reel = document.querySelector<HTMLElement>('.reel-cover-wrap');
                  if (!sk || !reel) return;
                  const overflow = sk.getBoundingClientRect().bottom - (innerHeight - 24);
                  if (overflow <= 0) return;
                  // Scroll just enough to keep the full toolkit card readable without crossing the reel expansion trigger.
                  const openStart = Math.min(innerHeight * 0.22, innerWidth * 0.16);
                  const safeRoom = Math.max(0, reel.getBoundingClientRect().top - openStart - 16);
                  const delta = Math.min(overflow, safeRoom);
                  if (delta > 4) {
                    window.scrollBy({
                      top: delta,
                      behavior: reducedMotion.matches ? 'instant' : 'smooth',
                    });
                  }
                });
              }}
            >
              <summary className="round-link">
                <span className="pill-label">My toolkit</span>
                <ArrowRight className="pill-arrow" size={14} strokeWidth={2.2} aria-hidden="true" />
              </summary>
              <div className="story-skills">
                <p className="toolkit-intro">
                  Specializing in Unreal Engine 5, Unity, and Blender, I architect
                  performance-critical systems in C++ and C# and offload heavy world-generation and
                  simulation workloads onto the GPU with CUDA.
                </p>
                {SKILLS.map((skill) => (
                  <div key={skill.group}>
                    <h3>{skill.group}</h3>
                    <p>{skill.items.join(' · ')}</p>
                  </div>
                ))}
              </div>
            </details>
          </div>
        </div>
      </div>
      <div className="reel-cover-wrap" ref={coverRef}>
        <ReelTicker above />
        <div className="ticks above" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="reel-frame">
          <a
            href="#showreel"
            aria-label="Open showreel"
            className={inlineReelUrl ? 'reel-cover has-live-reel' : 'reel-cover'}
            onClick={(e) => {
              e.preventDefault();
              onOpenReel();
            }}
          >
            {inlineReelUrl && previewRequested && !paused && (
              <iframe
                onLoad={() => setPreviewLoaded(true)}
                ref={iframeRef}
                className="reel-cover-embed"
                title={`${PROFILE.fullName} showreel preview`}
                src={inlineReelUrl}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
                tabIndex={-1}
                aria-hidden="true"
              />
            )}
            {motion && !inlineReelUrl && <Plot index={0} />}
          </a>
        </div>
        <span className="reel-label" aria-hidden="true">
          <span>Play</span>
          <i />
          <span>Reel</span>
        </span>
        <div className="ticks" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
        <ReelTicker />
      </div>
    </section>
  );
}

function ReelTicker({ above = false }: { above?: boolean }) {
  return (
    <div className={above ? 'reel-ticker above' : 'reel-ticker'} aria-hidden="true">
      <div>
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i}>
            <i />
            Play reel
          </span>
        ))}
      </div>
    </div>
  );
}
