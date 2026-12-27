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
  const [muted, setMuted] = useState(true);
  const cover = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [previewRequested, setPreviewRequested] = useState(false);
  const [previewLoaded, setPreviewLoaded] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting);
      if (entry.isIntersecting) setPreviewRequested(true);
    });
    observer.observe(cover.current!);
    return () => observer.disconnect();
  }, []);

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

  // Only an explicit sound toggle can unmute the inline player.
  useEffect(() => {
    if (!previewLoaded) return;
    if (paused || !inView) {
      sendCommand('mute');
      sendCommand('pauseVideo');
      return;
    }
    sendCommand('playVideo');
    if (!muted) sendCommand('setVolume', [80]);
    sendCommand(muted ? 'mute' : 'unMute');
  }, [paused, muted, inView, previewLoaded, sendCommand]);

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
      <div className="reel-cover-wrap" ref={cover}>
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
          {inlineReelUrl && previewRequested && (
            <iframe
              onLoad={() => setPreviewLoaded(true)}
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
            onClick={() => setMuted((value) => !value)}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            <span>{muted ? 'Sound off' : 'Sound on'}</span>
          </button>
        )}
      </div>
    </section>
  );
}
