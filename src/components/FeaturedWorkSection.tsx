import { Lines, Cascade } from './Kinetic';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { WaveText } from './Motion';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { PROFILE, type Project } from '../data/portfolio';
import { fetchGitHubProjects, initialProjects } from '../utils/githubProjects';
import { VirtualCardPreview } from './VirtualProjectRunner';

// Renders a live scaled-down website preview inside the card when a GitHub repo has a live URL.
function LiveWebsiteFrame({ url, title }: { url: string; title: string }) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(0.45);
  const [loaded, setLoaded] = useState(false);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width || el.clientWidth || 560;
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
    </span>
  );
}

export function FeaturedWorkSection({
  onSelectProject,
  onReady,
}: {
  motion: boolean;
  onSelectProject: (p: Project, list: Project[]) => void;
  onReady?: () => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState('ALL');
  const [githubProjects, setGithubProjects] = useState<Project[]>(() =>
    initialProjects(PROFILE.githubUsername),
  );
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let active = true;
    const handle = PROFILE.githubUsername;
    fetchGitHubProjects(handle)
      .then(({ projects, error }) => {
        if (!active) return;
        if (!error) setGithubProjects(projects);
        setStatus(error ? 'error' : 'ready');
      })
      .finally(() => {
        if (active) onReady?.();
      });
    return () => {
      active = false;
    };
  }, [attempt, onReady]);

  const categories =
    githubProjects.length > 0
      ? ['ALL', ...new Set(githubProjects.map((project) => project.category))]
      : [];
  const activeFilter = categories.length > 2 && categories.includes(filter) ? filter : 'ALL';
  const projects = githubProjects.filter(
    (p) => activeFilter === 'ALL' || p.category === activeFilter,
  );

  const lastProject = projects.length % 2 ? projects[projects.length - 1] : null;
  return (
    <section id="work" tabIndex={-1} className="work section">
      <div className="work-head">
        <h2 className="rise">
          <Lines wide={['Featured Work']} narrow={['Featured', 'Work']} />
        </h2>
        <p className="micro rise">
          <Cascade text="Selected projects in game development and real-time graphics, from playable prototypes to the tools behind them." />
        </p>
      </div>
      {categories.length > 2 && (
        <div className="filters rise" role="group" aria-label="Filter projects">
          {categories.map((cat) => (
            <button
              className="small"
              key={cat}
              aria-pressed={activeFilter === cat}
              onClick={() => {
                setFilter(cat);
              }}
            >
              {cat === 'IITM LAB' ? 'IITM Lab' : cat[0] + cat.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      )}

      {status === 'loading' && !githubProjects.length && (
        <p className="small" role="status" style={{ color: 'var(--ink-muted)', padding: '32px 0' }}>
          Loading projects…
        </p>
      )}

      {status !== 'loading' && githubProjects.length === 0 && (
        <div className="empty-work-card">
          <p role="status">
            {status === 'error'
              ? 'Projects couldn’t load. Try again or view my work on GitHub.'
              : 'Find my latest work on GitHub.'}
          </p>
          <div className="case-links">
            {status === 'error' && (
              <button
                className="pill small"
                onClick={() => {
                  setStatus('loading');
                  setAttempt((a) => a + 1);
                }}
              >
                Try again
              </button>
            )}
            <a
              className="pill dark small"
              href={`https://github.com/${encodeURIComponent(PROFILE.githubUsername)}`}
              target="_blank"
              rel="noreferrer"
            >
              Open GitHub <ArrowUpRight className="arrow-icon arrow-out" size={16} />
            </a>
          </div>
        </div>
      )}

      <div className="projects">
        {projects.map((p) => {
          const isLiveSite = Boolean(p.playUrl && /^https?:\/\//i.test(p.playUrl));
          return (
            <button
              className="project"
              key={activeFilter + p.id}
              aria-haspopup="dialog"
              aria-label={'View ' + p.title + ' project details'}
              onPointerMove={(e) => {
                const el = e.currentTarget;
                const bounds = el.getBoundingClientRect();
                el.style.setProperty(
                  '--px',
                  ((e.clientX - bounds.left) / bounds.width) * 100 + '%',
                );
                el.style.setProperty(
                  '--py',
                  ((e.clientY - bounds.top) / bounds.height) * 100 + '%',
                );
              }}
              onClick={(e) => {
                e.currentTarget.focus({ preventScroll: true });
                onSelectProject(p, projects);
              }}
            >
              {p.cover ? (
                <span className="artwork">
                  <img loading="eager" decoding="async" src={p.cover} alt="" />
                </span>
              ) : p.image ? (
                <span className="artwork">
                  <img alt="" loading="eager" decoding="async" src={p.image} />
                </span>
              ) : (
                <span className="artwork has-live-preview">
                  {isLiveSite && p.playUrl ? (
                    <LiveWebsiteFrame url={p.playUrl} title={p.title} />
                  ) : (
                    <VirtualCardPreview project={p} />
                  )}
                </span>
              )}
              <span className="small">{p.tags.join('  ·  ')}</span>
              <span className="project-name">
                <ArrowRight strokeWidth={1.45} />
                <WaveText text={p.title} />
              </span>
            </button>
          );
        })}
        {lastProject && (
          <aside className="project-note rise" key={lastProject.id}>
            <p className="micro">
              {lastProject.tags.join(' / ')} · {lastProject.year}
            </p>
            <p>
              <Cascade text={lastProject.summary} />
            </p>
          </aside>
        )}
      </div>
    </section>
  );
}
