import { useCallback, useEffect, useRef, useState } from 'react';
import { Plot } from './Plot';
import { WaveText } from './Motion';
import { ArrowUpRight, Volume2, VolumeX } from 'lucide-react';
import { PROFILE } from '../data/portfolio';
import { getYouTubeEmbedUrl } from './Panels';

export function StorySection({
  motion,
  paused = false,
  reelUrls,
  onOpenAbout,
  onOpenReel,
}: {
  motion: boolean;
  paused?: boolean;
  reelUrls: string[];
  onOpenAbout: () => void;
  onOpenReel: () => void;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [muted, setMuted] = useState(true);
  const userToggledRef = useRef(false);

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
    win.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
  }, []);

  // Mute & pause inline background preview when the full Showreel modal opens so audio never doubles.
  useEffect(() => {
    if (!inlineReelUrl) return;
    if (paused) {
      sendCommand('mute');
      sendCommand('pauseVideo');
    } else {
      sendCommand('playVideo');
      if (!muted) {
        sendCommand('setVolume', [80]);
        sendCommand('unMute');
      }
    }
  }, [paused, muted, inlineReelUrl, sendCommand]);

  // Browsers block unmuted autoplay until first user gesture; unlock reel audio on first interaction
  // unless the user already manually toggled mute.
  useEffect(() => {
    if (!inlineReelUrl) return;
    const unlock = () => {
      if (userToggledRef.current || paused) return;
      userToggledRef.current = true;
      setMuted(false);
      sendCommand('setVolume', [80]);
      sendCommand('unMute');
      sendCommand('playVideo');
    };
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
    window.addEventListener('keydown', unlock, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [inlineReelUrl, paused, sendCommand]);

  const toggleMute = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    userToggledRef.current = true;
    const next = !muted;
    setMuted(next);
    if (next) {
      sendCommand('mute');
    } else {
      sendCommand('setVolume', [80]);
      sendCommand('unMute');
      sendCommand('playVideo');
    }
  };

  return (
    <section className="story section" id="story" tabIndex={-1}>
      <div className="story-text">
        <h2>
          <WaveText text="Worlds made" />
          <br />
          <WaveText text="to play." />
        </h2>
        <div>
          <p>
            I’m an indie game developer and IITM student experienced in Unreal Engine 5, Unity,
            Blender, C++, C#, and CUDA — crafting procedural maps, GPU-accelerated systems, and
            interactive 3D worlds built to feel responsive at 60 FPS.
          </p>
          <button className="pill dark small" onClick={onOpenAbout}>
            About me <ArrowUpRight size={17} />
          </button>
        </div>
      </div>
      <div className="reel-cover-wrap">
        <a
          href="#showreel"
          aria-label="Open showreel"
          className={inlineReelUrl ? 'reel-cover has-live-reel' : 'reel-cover'}
          onClick={(e) => {
            e.preventDefault();
            onOpenReel();
          }}
        >
          <img loading="lazy" src="./images/showreel-core.webp" alt="" width="1344" height="768" />
          {inlineReelUrl && (
            <iframe
              ref={iframeRef}
              className="reel-cover-embed"
              width="1920"
              height="1080"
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
        {inlineReelUrl && (
          <button
            type="button"
            className="reel-audio-toggle small"
            aria-label={muted ? 'Unmute showreel' : 'Mute showreel'}
            aria-pressed={!muted}
            onClick={toggleMute}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            <span>{muted ? 'Sound off' : 'Sound on'}</span>
          </button>
        )}
      </div>
    </section>
  );
}
