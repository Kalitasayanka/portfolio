import { Kinetic, Cascade } from './Kinetic';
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
  const [previewRequested, setPreviewRequested] = useState(false);
  const [previewLoaded, setPreviewLoaded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);

  const pausedRef = useRef(paused);
  const mutedRef = useRef(muted);
  pausedRef.current = paused;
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
        if (data.info.playerState === 1) setPlaying(true);
        // Recover cleanly if a browser/embed pauses playback while still unpaused on the site.
        if (data.info.playerState === 2 && !pausedRef.current) {
          sendCommand('playVideo');
        }
      } else if (data.event === 'onStateChange' && typeof data.info === 'number') {
        if (data.info === 1) setPlaying(true);
        if (data.info === 2 && !pausedRef.current) {
          sendCommand('playVideo');
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [syncPlayback]);

  // Keep playing continuously throughout the portfolio once started (paused only when fullscreen reel opens).
  useEffect(() => {
    syncPlayback();
  }, [paused, muted, previewLoaded, playerReady, syncPlayback]);

  // Reset loaded/ready flags whenever the inline iframe unmounts (e.g. while fullscreen reel is open).
  useEffect(() => {
    if (paused) {
      setPreviewLoaded(false);
      setPlaying(false);
      setPlayerReady(false);
    }
  }, [paused]);

  return (
    <section className="story section" id="story" tabIndex={-1}>
      <Ribbon />
      <div className="story-text">
        <h2 className="rise">
          <Kinetic text="From Code" />
          <Kinetic text="to Playable Worlds" line={1} />
        </h2>
        <div className="story-body">
          <div className="story-copy rise">
            <p>
              <Cascade
                text={
                  'I’m an indie game developer and student at ' +
                  PROFILE.university +
                  '. I use Unreal Engine, Unity and Blender to build procedural landscapes, responsive controls and real-time effects.'
                }
              />
            </p>
            <details
              onToggle={(event) => {
                const details = event.currentTarget;
                if (details.open)
                  requestAnimationFrame(() =>
                    details.scrollIntoView({
                      block: 'nearest',
                      behavior: reducedMotion.matches ? 'instant' : 'smooth',
                    }),
                  );
              }}
            >
              <summary className="round-link">My toolkit</summary>
              <div className="story-skills">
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
      <div className="reel-cover-wrap">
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
            <img
              loading="lazy"
              src="./images/showreel-core.webp"
              alt=""
              width="1344"
              height="768"
            />
            {inlineReelUrl && previewRequested && !paused && (
              <iframe
                onLoad={() => setPreviewLoaded(true)}
                ref={iframeRef}
                className="reel-cover-embed"
                style={{ opacity: playing ? 1 : 0, transition: 'opacity .45s' }}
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
      </div>
    </section>
  );
}
