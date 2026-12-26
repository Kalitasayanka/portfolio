import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { WaveText } from './Motion';
import { ArrowUpRight } from 'lucide-react';
import { PROFILE, type Project } from '../data/portfolio';
import { fetchGitHubProjects } from '../utils/githubProjects';

// Renders a live scaled-down website preview inside the card when a GitHub repo has a live URL.
function LiveWebsiteFrame({ url, title }: { url: string; title: string }) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(0.45);
  const [loaded, setLoaded] = useState(false);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth || 560;
      setScale(w / 1280);
    };
    const ro = new ResizeObserver(update);
    ro.observe(el);
    update();
    return () => ro.disconnect();
  }, []);

  return (
    <span ref={wrapRef} className="live-preview-layer" aria-hidden="true">
      <iframe
        title={`${title} live preview`}
        src={url}
        loading="lazy"
        sandbox="allow-scripts allow-same-origin"
        referrerPolicy="no-referrer"
        tabIndex={-1}
        onLoad={() => setLoaded(true)}
        style={{
          width: 1280,
          height: 740,
          transform: `scale(${scale.toFixed(4)})`,
          transformOrigin: 'top left',
          opacity: loaded ? 1 : 0,
        }}
      />
      <span className="live-pill">
        <i />
        Live site
      </span>
    </span>
  );
}

export function FeaturedWorkSection({
  onSelectProject,
}: {
  motion: boolean;
  onSelectProject: (p: Project) => void;
}) {
  const [filter, setFilter] = useState('ALL');
  const [githubProjects, setGithubProjects] = useState<Project[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let active = true;
    const handle = PROFILE.githubUsername;
    fetchGitHubProjects(handle).then(({ projects, error }) => {
      if (!active) return;
      setGithubProjects(projects);
      setStatus(error ? 'error' : 'ready');
    });
    return () => {
      active = false;
    };
  }, []);

  const categories =
    githubProjects.length > 0
      ? ['ALL', ...new Set(githubProjects.map((project) => project.category))]
      : [];
  const projects = githubProjects.filter((p) => filter === 'ALL' || p.category === filter);

  return (
    <section id="work" tabIndex={-1} className="work section">
      <div className="work-head">
        <h2>
          <WaveText text="Featured work" />
          <sup>({String(projects.length).padStart(2, '0')})</sup>
        </h2>
        {categories.length > 1 && (
          <div className="filters" role="group" aria-label="Filter projects">
            {categories.map((cat) => (
              <button
                className="small"
                key={cat}
                aria-pressed={filter === cat}
                onClick={() => {
                  setFilter(cat);
                }}
              >
                {cat === 'IITM LAB' ? 'IITM Lab' : cat[0] + cat.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        )}
      </div>

      {status === 'loading' && (
        <p className="small" style={{ color: 'var(--ink-muted)', padding: '32px 0' }}>
          Syncing repositories from github.com/{PROFILE.githubUsername}…
        </p>
      )}

      {status !== 'loading' && githubProjects.length === 0 && (
        <div className="glass-surface empty-work-card">
          <span className="small" style={{ color: 'var(--accent)' }}>
            {status === 'error' ? 'GitHub Sync Unavailable' : 'GitHub Connected'}
          </span>
          <p
            style={{
              fontSize: 'clamp(18px, 1.8vw, 28px)',
              letterSpacing: '-0.03em',
              maxWidth: '46ch',
              lineHeight: 1.35,
            }}
          >
            {status === 'error'
              ? `Could not load public repositories for @${PROFILE.githubUsername}. Update githubUsername in src/data/portfolio.ts or check your connection.`
              : `No public repositories found on @${PROFILE.githubUsername} yet. Any new repo you push will appear here automatically.`}
          </p>
          <a
            className="pill dark small"
            href={`https://github.com/${encodeURIComponent(PROFILE.githubUsername)}`}
            target="_blank"
            rel="noreferrer"
          >
            Open GitHub <ArrowUpRight size={16} />
          </a>
        </div>
      )}

      <div className="projects">
        {projects.map((p) => {
          const isLiveSite = Boolean(p.playUrl && /^https?:\/\//i.test(p.playUrl));
          return (
            <button
              className={isLiveSite ? 'project' : 'project project-repo-only'}
              key={filter + p.id}
              onClick={() => onSelectProject(p)}
            >
              {isLiveSite && p.playUrl ? (
                <span className="artwork has-live-preview">
                  <LiveWebsiteFrame url={p.playUrl} title={p.title} />
                </span>
              ) : (
                <span className="repo-card-surface">
                  <span className="repo-card-meta small">
                    <span>{p.engine}</span>
                    <span>{p.year}</span>
                  </span>
                  <span className="repo-card-summary">{p.summary}</span>
                </span>
              )}
              <span className="small">
                <span className="project-index">{p.index}</span>
                {p.tags.join('  ·  ')}
              </span>
              <span className="project-name">
                <WaveText text={p.title} /> <ArrowUpRight />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
