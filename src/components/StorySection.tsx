import { useCallback, useEffect, useRef, useState } from 'react';
import { Plot } from './Plot';
import { WaveText } from './Motion';
import { Volume2, VolumeX } from 'lucide-react';
import { PROFILE, SKILLS } from '../data/portfolio';
import { getYouTubeEmbedUrl } from './Panels';

export function StorySection({
  motion,
  paused = false,
  reelUrls,
  onOpenReel,
}: {
  motion: boolean;
  paused?: boolean;
  reelUrls: string[];
  onOpenReel: () => void;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [muted, setMuted] = useState(false);
  const [previewRequested, setPreviewRequested] = useState(false);
  const [previewLoaded, setPreviewLoaded] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);

  const pausedRef = useRef(paused);
  const mutedRef = useRef(muted);
  const audioConfirmedRef = useRef(false);
  pausedRef.current = paused;
  mutedRef.current = muted;

  useEffect(() => {
    if (!paused) setPreviewRequested(true);
  }, [paused]);

  const visualEmbedUrl = reelUrls.length
    ? getYouTubeEmbedUrl(reelUrls[0], {
        mute: true,
        loop: true,
        controls: false,
        enableJsApi: false,
        playlistUrls: reelUrls,
      })
    : null;

  const soundtrackEmbedUrl = reelUrls.length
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
    if (!previewLoaded) return;
    if (pausedRef.current) {
      sendCommand('mute');
      sendCommand('pauseVideo');
      return;
    }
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
    if (!previewLoaded) return;
    const pingListening = () => {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'listening', id: 'story-reel' }),
        'https://www.youtube.com',
      );
    };
    pingListening();
    const timer = window.setInterval(() => {
      if (playerReady) {
        window.clearInterval(timer);
        return;
      }
      pingListening();
    }, 250);
    return () => window.clearInterval(timer);
  }, [previewLoaded, playerReady]);

  // Listen to YouTube player state so we know when unmuted audio is active.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== 'https://www.youtube.com') return;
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
        if (data.info.muted === false && data.info.playerState === 1) {
          audioConfirmedRef.current = true;
        }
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

  // Keep playing continuously throughout the portfolio once started (paused only when fullscreen reel opens).
  useEffect(() => {
    syncPlayback();
  }, [paused, muted, previewLoaded, playerReady, syncPlayback]);

  // If browser autoplay policy keeps the iframe muted before user interaction, unlock audio on first gesture anywhere.
  useEffect(() => {
    if (!previewLoaded) return;
    const unlock = () => {
      if (audioConfirmedRef.current || pausedRef.current || mutedRef.current) return;
      syncPlayback();
    };
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'click'];
    events.forEach((ev) => window.addEventListener(ev, unlock, { capture: true, passive: true }));
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, unlock, { capture: true }));
    };
  }, [previewLoaded, syncPlayback]);

  return (
    <section className="story section" id="story" tabIndex={-1}>
      <div className="story-text">
        <div className="story-lead">
          <h2>
            <WaveText text="Worlds made" />
            <br />
            <WaveText text="to play." />
          </h2>
          <p className="small story-meta">
            {PROFILE.fullName} &nbsp;·&nbsp; {PROFILE.university} &nbsp;·&nbsp;{' '}
            {PROFILE.availability}
          </p>
        </div>
        <div className="story-body">
          <div className="story-copy">
            <p>
              I’m an indie game developer and student at {PROFILE.university}, building procedural
              maps, rich 3D environments, and tactile gameplay systems built to feel responsive at
              every frame.
            </p>
            <p>
              Specializing in <strong>Unreal Engine 5</strong>, <strong>Unity</strong>, and{' '}
              <strong>Blender</strong>, I architect performance-critical systems in{' '}
              <strong>C++</strong> and <strong>C#</strong> and offload heavy world-generation and
              simulation workloads onto the GPU with <strong>CUDA</strong>.
            </p>
          </div>
          <div className="story-skills" aria-label="Technical disciplines">
            {SKILLS.map((skill) => (
              <div className="story-skill" key={skill.group}>
                <h3>{skill.group}</h3>
                <p>{skill.items.join(' · ')}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="reel-cover-wrap">
        <div className="reel-frame">
          <a
            href="#showreel"
            aria-label="Open showreel"
            className={visualEmbedUrl ? 'reel-cover has-live-reel' : 'reel-cover'}
            onClick={(e) => {
              e.preventDefault();
              onOpenReel();
            }}
          >
            <img loading="lazy" src="./images/showreel-core.webp" alt="" width="1344" height="768" />
            {visualEmbedUrl && previewRequested && (
              <iframe
                className="reel-cover-embed"
                title={`${PROFILE.fullName} showreel preview`}
                src={visualEmbedUrl}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
                tabIndex={-1}
                aria-hidden="true"
              />
            )}
            {motion && !visualEmbedUrl && <Plot index={0} />}
          </a>
          {soundtrackEmbedUrl && (
            <button
              type="button"
              className="reel-audio-toggle small"
              aria-label={muted ? 'Unmute showreel music' : 'Mute showreel music'}
              aria-pressed={!muted}
              onClick={() => {
                setMuted((value) => {
                  const next = !value;
                  if (!next) audioConfirmedRef.current = false;
                  return next;
                });
              }}
            >
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
              <span>{muted ? 'Sound off' : 'Sound on'}</span>
            </button>
          )}
        </div>
      </div>
      {soundtrackEmbedUrl && previewRequested && (
        <iframe
          onLoad={() => setPreviewLoaded(true)}
          ref={iframeRef}
          className="reel-soundtrack-host"
          title={`${PROFILE.fullName} showreel soundtrack`}
          src={soundtrackEmbedUrl}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          tabIndex={-1}
          aria-hidden="true"
        />
      )}
    </section>
  );
}
