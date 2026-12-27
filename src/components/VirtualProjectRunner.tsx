import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Code2, Copy, Check, Maximize2, Minimize2, Play, RotateCw, Terminal } from 'lucide-react';
import type { Project } from '../data/portfolio';
import {
  fetchRepoFileContent,
  inspectRepoForVirtualRun,
  type VirtualRepoSession,
} from '../utils/virtualSandbox';

export function VirtualCardPreview({ project }: { project: Project }) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const [scale, setScale] = useState(0.36);
  const [session, setSession] = useState<VirtualRepoSession | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '900px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width || el.clientWidth;
      if (w > 0) setScale(w / 1280);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    inspectRepoForVirtualRun(project).then((res) => {
      if (alive) setSession(res);
    });
    return () => {
      alive = false;
    };
  }, [visible, project]);

  const isWebLive = session?.kind === 'web-live' && Boolean(session.srcDoc);
  const entryPreviewLines = session?.entryCode
    ? session.entryCode.split(/\r?\n/).slice(0, 9).join('\n')
    : '';
  const visibleFiles = session?.files.slice(0, 6) || [];

  return (
    <span ref={wrapRef} className="live-preview-layer vm-card-layer">
      {isWebLive && session?.srcDoc ? (
        <iframe
          title={`${project.title} virtual sandbox`}
          srcDoc={session.srcDoc}
          tabIndex={-1}
          aria-hidden="true"
          sandbox="allow-scripts allow-forms allow-modals"
          referrerPolicy="no-referrer"
          style={{
            width: 1280,
            height: 740,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            opacity: 1,
          }}
        />
      ) : (
        <span className="vm-card-screen" aria-hidden="true">
          <span className="vm-card-top">
            <span className="vm-card-host">
              vm://{session ? `${session.owner}/${session.repo}` : project.id}
            </span>
            <span className="vm-card-runtime">
              {session ? session.runtimeLabel : `Mounting ${project.engine}...`}
            </span>
          </span>
          <span className="vm-card-grid">
            <span className="vm-card-tree">
              {visibleFiles.length > 0 ? (
                visibleFiles.map((f) => (
                  <span
                    key={f.path}
                    className={
                      f.path === session?.entryPath
                        ? 'vm-card-file active'
                        : 'vm-card-file'
                    }
                  >
                    {f.path}
                  </span>
                ))
              ) : (
                <span className="vm-card-file active">{project.summary}</span>
              )}
            </span>
            <span className="vm-card-code">
              {entryPreviewLines || project.techStack.join('  ·  ')}
            </span>
          </span>
        </span>
      )}
    </span>
  );
}

type ModalMode = 'live' | 'vm' | 'code';

export function VirtualSystemWindow({
  project,
  initialPlayUrl,
}: {
  project: Project;
  initialPlayUrl?: string;
}) {
  const hasDeployedUrl = Boolean(initialPlayUrl && /^https?:\/\//i.test(initialPlayUrl));
  const [mode, setMode] = useState<ModalMode>(hasDeployedUrl ? 'live' : 'vm');
  const [session, setSession] = useState<VirtualRepoSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [runKey, setRunKey] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [selectedPath, setSelectedPath] = useState('');
  const [fileCode, setFileCode] = useState('');
  const [fileLoading, setFileLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setFullscreen(false);
  }, [project.id]);

  useEffect(() => {
    if (!fullscreen) return;
    const onCancel = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      setFullscreen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setFullscreen(false);
      }
    };
    document.addEventListener('cancel', onCancel, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('cancel', onCancel, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [fullscreen]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    inspectRepoForVirtualRun(project)
      .then((res) => {
        if (!alive) return;
        setSession(res);
        setSelectedPath(res.entryPath);
        setFileCode(res.entryCode);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [project]);

  async function selectFile(path: string) {
    setSelectedPath(path);
    if (!session) return;
    if (path === session.entryPath && session.entryCode) {
      setFileCode(session.entryCode);
      return;
    }
    setFileLoading(true);
    try {
      const fileRef = session.commitSha || session.branch.split('@')[0];
      const content = await fetchRepoFileContent(
        session.owner,
        session.repo,
        fileRef,
        path,
      );
      setFileCode(content);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to fetch file';
      setFileCode(`// ${msg}`);
    } finally {
      setFileLoading(false);
    }
  }

  function copyCode() {
    if (!fileCode) return;
    navigator.clipboard?.writeText(fileCode).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  }

  const hostLabel = session
    ? `vm://${session.owner}/${session.repo}@${session.branch}`
    : hasDeployedUrl
      ? initialPlayUrl!.replace(/^https?:\/\//, '')
      : `vm://${project.title.toLowerCase().replace(/\s+/g, '-')}`;

  const externalHref =
    mode === 'live' && hasDeployedUrl ? initialPlayUrl! : project.repoUrl || initialPlayUrl;

  return (
    <div className={fullscreen ? 'case-browser case-vm fullscreen' : 'case-browser case-vm'}>
      <div className="case-browser-bar">
        <span className="case-browser-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>

        <div className="vm-tabs" role="tablist" aria-label="Virtual system view">
          {hasDeployedUrl && (
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'live'}
              className={mode === 'live' ? 'vm-tab active' : 'vm-tab'}
              onClick={() => setMode('live')}
            >
              <Play size={11} /> Live
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'vm'}
            className={mode === 'vm' ? 'vm-tab active' : 'vm-tab'}
            onClick={() => setMode('vm')}
          >
            <Terminal size={11} /> Preview
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'code'}
            className={mode === 'code' ? 'vm-tab active' : 'vm-tab'}
            onClick={() => setMode('code')}
          >
            <Code2 size={11} /> Source
          </button>
        </div>

        <span className="case-browser-url small">{hostLabel}</span>

        <button
          type="button"
          className="vm-icon-btn"
          aria-label="Sync latest live commit and restart"
          title="Sync latest live commit and restart"
          onClick={() => {
            setLoading(true);
            inspectRepoForVirtualRun(project, { force: true })
              .then((res) => {
                setSession(res);
                setSelectedPath(res.entryPath);
                setFileCode(res.entryCode);
                setRunKey((k) => k + 1);
              })
              .finally(() => setLoading(false));
          }}
        >
          <RotateCw size={12} />
        </button>

        <button
          type="button"
          className={fullscreen ? 'vm-fullscreen-btn active' : 'vm-fullscreen-btn'}
          aria-pressed={fullscreen}
          aria-label={fullscreen ? 'Exit full screen' : 'Enter full screen'}
          title={fullscreen ? 'Exit full screen' : 'Enter full screen'}
          onClick={() => setFullscreen((v) => !v)}
        >
          {fullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
          <span>{fullscreen ? 'Exit' : 'Fullscreen'}</span>
        </button>

        {externalHref && (
          <a
            className="case-browser-open small"
            href={externalHref}
            target="_blank"
            rel="noreferrer"
          >
            Open <ArrowUpRight className="arrow-icon arrow-out" size={13} />
          </a>
        )}
      </div>

      {mode === 'live' && hasDeployedUrl ? (
        <iframe
          key={`live-${runKey}`}
          title={`${project.title} live website`}
          src={initialPlayUrl}
          loading="lazy"
          allow="fullscreen"
          allowFullScreen
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
          referrerPolicy="no-referrer"
        />
      ) : mode === 'vm' ? (
        loading ? (
          <div className="vm-loading">
            <span className="vm-status-dot" />
            <span>Booting virtual environment & fetching GitHub repository...</span>
          </div>
        ) : session?.kind === 'web-live' && session.srcDoc ? (
          <iframe
            key={`vm-${runKey}`}
            title={`${project.title} virtual sandbox`}
            srcDoc={session.srcDoc}
            allow="fullscreen"
            allowFullScreen
            sandbox="allow-scripts allow-forms allow-modals"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div key={`tty-${runKey}`} className="vm-console-stage">
            <div className="vm-console-banner">
              <div>
                <span className="vm-badge">{session?.runtimeLabel || project.engine}</span>
                <span className="vm-file-count">
                  {session?.files.length || 0} repo files indexed
                </span>
              </div>
              <button
                type="button"
                className="vm-action-pill"
                onClick={() => setMode('code')}
              >
                Browse {session?.files.length || 0} Files
              </button>
            </div>

            <div className="vm-console-split">
              <div className="vm-log-box">
                <div className="vm-pane-label">Runtime Output</div>
                {(session?.logs || []).map((line, i) => (
                  <div key={i} className="vm-log-line">
                    {line}
                  </div>
                ))}
                {session && session.dependencies.length > 0 && (
                  <div className="vm-deps-row">
                    {session.dependencies.slice(0, 10).map((dep) => (
                      <span key={dep} className="vm-dep-chip">
                        {dep}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="vm-entry-box">
                <div className="vm-pane-label">
                  {session?.entryPath ? `Entry: ${session.entryPath}` : 'Project Summary'}
                </div>
                <pre className="vm-code-snippet">
                  <code>
                    {(session?.entryCode || project.summary).split(/\r?\n/).slice(0, 22).join('\n')}
                  </code>
                </pre>
              </div>
            </div>
          </div>
        )
      ) : (
        <div className="vm-explorer">
          <div className="vm-file-list" aria-label="Repository files">
            {(session?.files || []).length === 0 ? (
              <div className="vm-empty-files">
                {loading ? 'Indexing files...' : 'No repository files available.'}
              </div>
            ) : (
              session!.files.map((f) => (
                <button
                  key={f.path}
                  type="button"
                  className={selectedPath === f.path ? 'vm-file-btn active' : 'vm-file-btn'}
                  onClick={() => selectFile(f.path)}
                  title={f.path}
                >
                  <span className="vm-file-path">{f.path}</span>
                  <span className="vm-file-size">
                    {f.size > 1024 ? `${(f.size / 1024).toFixed(1)}k` : `${f.size}b`}
                  </span>
                </button>
              ))
            )}
          </div>
          <div className="vm-code-viewer">
            <div className="vm-code-toolbar">
              <span className="vm-code-filename">{selectedPath || 'README'}</span>
              <button type="button" className="vm-action-pill" onClick={copyCode}>
                {copied ? <Check size={11} /> : <Copy size={11} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="vm-code-pre">
              <code>{fileLoading ? '// Loading file from GitHub...' : fileCode}</code>
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
