import { reducedMotion } from './motionPreference';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  X,
} from 'lucide-react';
import { PROFILE, type Project } from '../data/portfolio';
import { Socials } from './FooterSection';
import { VirtualSystemWindow } from './VirtualProjectRunner';

export type Panel = 'menu' | 'contact' | 'reel' | Project;

export function getYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') return parsed.pathname.slice(1).split('/')[0] || null;
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname.startsWith('/embed/'))
        return parsed.pathname.slice(7).split('/')[0] || null;
      if (parsed.pathname.startsWith('/shorts/'))
        return parsed.pathname.slice(8).split('/')[0] || null;
      return parsed.searchParams.get('v') || null;
    }
    return null;
  } catch {
    return null;
  }
}

export function getYouTubeEmbedUrl(
  url: string,
  options: {
    mute?: boolean;
    loop?: boolean;
    controls?: boolean;
    enableJsApi?: boolean;
    playlistUrls?: string[];
  } = {},
): string | null {
  const id = getYouTubeId(url);
  if (!id) return null;
  const params = new URLSearchParams({
    autoplay: '1',
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
  });
  if (options.mute) params.set('mute', '1');
  if (options.playlistUrls && options.playlistUrls.length > 0) {
    const ids = options.playlistUrls.map(getYouTubeId).filter((v): v is string => Boolean(v));
    if (ids.length > 0) {
      // YouTube plays the main video ID first, then cycles through the playlist query param.
      const rest = ids.slice(1);
      params.set('playlist', options.loop ? [...rest, id].join(',') : rest.join(','));
      if (options.loop) params.set('loop', '1');
    }
  } else if (options.loop) {
    params.set('loop', '1');
    params.set('playlist', id);
  }
  if (options.controls === false) {
    params.set('controls', '0');
    params.set('disablekb', '1');
  }
  if (options.enableJsApi) {
    params.set('enablejsapi', '1');
    if (typeof window !== 'undefined' && window.location.origin) {
      params.set('origin', window.location.origin);
    }
  }
  return `https://www.youtube.com/embed/${encodeURIComponent(id)}?${params.toString()}`;
}

function ReelQueueModal({ urls }: { urls: string[] }) {
  const [index, setIndex] = useState(0);
  const count = urls.length;
  const currentUrl = urls[index];

  useEffect(() => {
    if (count < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setIndex((i) => (i - 1 + count) % count);
      if (e.key === 'ArrowRight') setIndex((i) => (i + 1) % count);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [count]);

  const orderedPlaylist = [...urls.slice(index), ...urls.slice(0, index)];
  const embedSrc = getYouTubeEmbedUrl(currentUrl, {
    loop: true,
    playlistUrls: orderedPlaylist,
  });

  if (!embedSrc) return null;

  return (
    <div className="reel-embed">
      <iframe
        key={currentUrl}
        width="1920"
        height="1080"
        title={`${PROFILE.fullName} showreel ${index + 1} of ${count}`}
        src={embedSrc}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
      {count > 1 && (
        <div className="reel-queue-bar">
          <div className="reel-controls">
            <button
              type="button"
              aria-label="Previous reel"
              onClick={() => setIndex((i) => (i - 1 + count) % count)}
            >
              <ChevronLeft className="arrow-icon arrow-left" size={18} />
            </button>
            <span className="reel-queue-count small">
              {String(index + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
            </span>
            <button
              type="button"
              aria-label="Next reel"
              onClick={() => setIndex((i) => (i + 1) % count)}
            >
              <ChevronRight className="arrow-icon arrow-right" size={18} />
            </button>
          </div>
          <div className="reel-steps" aria-hidden="true">
            {urls.map((u, i) => (
              <span key={u} className={index === i ? 'current' : ''} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Contact({ project }: { project?: Project }) {
  const [copied, setCopied] = useState('');
  const [topic, setTopic] = useState(project ? 'About ' + project.title : 'Game development');
  const [sendState, setSendState] = useState<'idle' | 'sending' | 'sent' | 'activate' | 'fallback'>(
    'idle',
  );
  const [draft, setDraft] = useState<{ subject: string; body: string; mailto: string } | null>(
    null,
  );
  const [draftCopied, setDraftCopied] = useState('');
  const sending = sendState === 'sending';
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    feedback.current?.scrollIntoView({ block: 'nearest' });
  }, [sendState]);
  const resetFeedback = () => {
    if (!sending) setSendState('idle');
  };
  const email = project ? PROFILE.emails.collabs : PROFILE.emails.general;

  async function copyText(text: string, onDone: (msg: string) => void) {
    try {
      await navigator.clipboard.writeText(text);
      onDone('Copied');
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        const before = document.activeElement;
        (document.querySelector('dialog[open]') ?? document.body).appendChild(ta);
        try {
          ta.select();
          if (!document.execCommand('copy')) throw new Error('Clipboard unavailable');
          onDone('Copied');
        } finally {
          ta.remove();
          if (before instanceof HTMLElement) before.focus({ preventScroll: true });
        }
      } catch {
        onDone('Copy failed. Select the text and copy it manually.');
      }
    }
  }

  return (
    <>
      <h2>Let’s talk.</h2>
      <div className="address">
        <a href={'mailto:' + email}>{email}</a>
        <button aria-label="Copy address" onClick={() => copyText(email, setCopied)}>
          {copied === 'Copied' ? <Check size={18} /> : <Copy size={18} />}
        </button>
      </div>
      <span role="status">{copied}</span>
      <form
        onInput={resetFeedback}
        aria-busy={sending}
        onSubmit={async (e) => {
          e.preventDefault();
          if (sending) return;
          const form = e.currentTarget;
          const data = new FormData(form);
          const honey = String(data.get('_honey') ?? '');
          if (honey) return;
          const name = String(data.get('name') ?? '').trim();
          const sender = String(data.get('email') ?? '').trim();
          const message = String(data.get('message') ?? '').trim();
          const body = `${message}\n\n— ${name}\n${sender}`;
          const subject = `[Portfolio] ${topic}`;
          const mailto =
            'mailto:' +
            email +
            '?subject=' +
            encodeURIComponent(subject) +
            '&body=' +
            encodeURIComponent(body);
          setDraft({ subject, body, mailto });
          setDraftCopied('');
          setSendState('sending');

          // Static-host-friendly email relay (FormSubmit SMTP handshakes can take >30s on cold starts).
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 95000);
          try {
            const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(email)}`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
              },
              signal: controller.signal,
              body: JSON.stringify({
                name,
                email: sender,
                topic,
                message,
                _subject: subject,
                _url: location.hostname === 'localhost' || location.hostname === '127.0.0.1'
                  ? 'https://kalitasayanka.github.io/portfolio/'
                  : location.href,
                _captcha: 'false',
                _template: 'table',
              }),
            });
            const json = (await res.json().catch(() => null)) as {
              success?: string | boolean;
              message?: string;
            } | null;
            const msg = String(json?.message ?? '').toLowerCase();
            if (res.ok && (json?.success === true || json?.success === 'true')) {
              setSendState('sent');
              form.reset();
              return;
            }
            if (msg.includes('activat') || msg.includes('confirm')) {
              setSendState('activate');
              return;
            }
            setSendState('fallback');
          } catch {
            setSendState('fallback');
          } finally {
            window.clearTimeout(timer);
          }
        }}
      >
        <input
          type="text"
          name="_honey"
          tabIndex={-1}
          autoComplete="off"
          style={{ display: 'none' }}
          aria-hidden="true"
        />
        <fieldset disabled={sending}>
          <legend>What’s this about?</legend>
          <div className="topics">
            {[
              ...(project ? ['About ' + project.title] : []),
              'Game development',
              'Shaders & 3D',
              'Internship',
              'Game jam',
            ].map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={t === topic}
                onClick={() => {
                  setTopic(t);
                  resetFeedback();
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="contact-identity">
          <label>
            Name
            <input
              readOnly={sending}
              name="name"
              autoComplete="name"
              maxLength={90}
              required
              pattern=".*\S.*"
            />
          </label>
          <label>
            Email
            <input
              readOnly={sending}
              name="email"
              type="email"
              maxLength={160}
              autoComplete="email"
              required
            />
          </label>
        </div>
        <label>
          Message
          <textarea
            name="message"
            readOnly={sending}
            rows={3}
            placeholder="Tell me about the project or opportunity."
            onInput={(e) =>
              e.currentTarget.setCustomValidity(
                e.currentTarget.value.trim() ? '' : 'Please enter a message.',
              )
            }
            maxLength={1000}
            required
          />
        </label>
        <button className="pill small dark" type="submit" disabled={sending}>
          {sendState === 'sending' ? 'Sending…' : sendState === 'sent' ? 'Sent' : 'Send message'}{' '}
          {sendState === 'sent' ? (
            <Check size={17} />
          ) : (
            <ArrowUpRight className="arrow-icon arrow-out" size={17} />
          )}
        </button>
        {sendState === 'sent' && (
          <div className="draft-ready" ref={feedback} role="status">
            <p>
              <strong>Message sent.</strong> Thanks for reaching out!
            </p>
          </div>
        )}
        {(sendState === 'activate' || sendState === 'fallback') && draft && (
          <div className="draft-ready" ref={feedback} role="status">
            <p>
              <strong>
                {sendState === 'activate'
                  ? 'This form isn’t active yet.'
                  : 'I couldn’t confirm delivery.'}
              </strong>{' '}
              {sendState === 'activate'
                ? `Open the newest FormSubmit activation email in ${email} (check Spam and open the link in a browser) — or use your email app / copy below.`
                : `Your draft is still here. Open it in your email app or copy it to send to ${email}.`}
            </p>
            <div className="case-links">
              <a className="pill small" href={draft.mailto}>
                Open email app <ArrowUpRight className="arrow-icon arrow-out" size={16} />
              </a>
              <button
                type="button"
                className="pill small"
                onClick={() =>
                  copyText(`Subject: ${draft.subject}\n\n${draft.body}`, setDraftCopied)
                }
              >
                {draftCopied === 'Copied' ? <Check size={16} /> : <Copy size={16} />}
                {draftCopied === 'Copied' ? 'Copied message' : 'Copy message'}
              </button>
            </div>
          </div>
        )}
        {draftCopied && sendState !== 'idle' && <span role="status">{draftCopied}</span>}
      </form>
    </>
  );
}

function CaseStudy({
  p,
  onContact,
  next,
  onNext,
}: {
  p: Project;
  onContact: () => void;
  next?: Project;
  onNext: (project: Project) => void;
}) {
  const isLiveSite = Boolean(p.playUrl && /^https?:\/\//i.test(p.playUrl));
  return (
    <>
      <div className="case-text">
        <span className="small">
          {p.year} &nbsp; / &nbsp; {p.engine} &nbsp; / &nbsp; {p.status}
        </span>
        <h2>{p.title}</h2>
        <p>{p.summary}</p>
        <h3>My role</h3>
        <p>{p.role}</p>
        {!p.image && (
          <div className="metrics">
            {p.metrics.map((m) => (
              <div key={m.label}>
                <b>{m.value}</b>
                <span>{m.label}</span>
              </div>
            ))}
          </div>
        )}
        {p.challenge && (
          <>
            <h3>Challenge</h3>
            <p>{p.challenge}</p>
          </>
        )}
        {p.solution && (
          <>
            <h3>How I built it</h3>
            <p>{p.solution}</p>
          </>
        )}
        {p.techStack.length > 1 && <p className="stack">{p.techStack.join(' · ')}</p>}
        <div className="case-links">
          {p.playUrl && (
            <a className="pill dark small" href={p.playUrl} target="_blank" rel="noreferrer">
              Visit site <ArrowUpRight className="arrow-icon arrow-out" size={16} />
            </a>
          )}
          {p.repoUrl && (
            <a className="pill dark small" href={p.repoUrl} target="_blank" rel="noreferrer">
              View code <ArrowUpRight className="arrow-icon arrow-out" size={16} />
            </a>
          )}
          <button className="pill dark small" onClick={onContact}>
            Ask about this project <ArrowUpRight className="arrow-icon arrow-out" size={16} />
          </button>
        </div>
      </div>
      {p.cover && <img className="case-art" src={p.cover} alt="" />}
      {p.image ? (
        <img className="case-cover" src={p.image} alt="" />
      ) : (
        <VirtualSystemWindow project={p} initialPlayUrl={isLiveSite ? p.playUrl : undefined} />
      )}
      {next && (
        <button className="next-case" onClick={() => onNext(next)}>
          <span>{next.title}</span>
          <span className="micro">
            Next project <ArrowRight strokeWidth={1.5} />
          </span>
        </button>
      )}
    </>
  );
}

interface Props {
  gallery: Project[];
  panel: Panel;
  onChange: (value: Panel | null) => void;
  journey: boolean;
  reelUrls: string[];
  muted?: boolean;
  onSound?: () => void;
  onNavigate: (id: string) => void;
}
export function Panels({
  panel,
  gallery,
  onChange,
  journey,
  reelUrls,
  muted,
  onSound,
  onNavigate,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [context, setContext] = useState<Project>();
  const initial = useRef(panel);
  const intro =
    initial.current === panel && typeof panel !== 'string' ? panel.cover || panel.image : null;
  const kind = typeof panel === 'string' ? panel : 'case';
  // Close while the dialog is still attached so the browser can restore focus.
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const art = document.activeElement?.closest('.project')?.querySelector('.artwork');
    if (art && kind === 'case') {
      const r = art.getBoundingClientRect();
      dialog.style.setProperty(
        '--origin',
        [r.top, innerWidth - r.right, innerHeight - r.bottom, r.left]
          .map((v) => v + 'px')
          .join(' '),
      );
      dialog.style.setProperty('--cx', r.left + r.width / 2 - innerWidth / 2 + 'px');
      dialog.style.setProperty('--cy', r.top + r.height / 2 - innerHeight / 2 + 'px');
      dialog.style.setProperty('--sx', String(r.width / innerWidth));
      dialog.style.setProperty('--sy', String(r.height / innerHeight));
    }
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    ref.current!.scrollTop = 0;
    ref.current!.querySelector('button')?.focus({ preventScroll: true });
  }, [panel]);
  const closing = useRef(false);
  function close() {
    const dialog = ref.current;
    if (!dialog || reducedMotion.matches || kind === 'reel') {
      onChange(null);
      return;
    }
    if (closing.current) return;
    closing.current = true;
    const origin = dialog.style.getPropertyValue('--origin');
    const exit = dialog.animate(
      kind === 'case' && origin
        ? [
            { clipPath: 'inset(0 round 0)', opacity: 1 },
            { clipPath: 'inset(' + origin + ' round 1.35vw)', opacity: 0 },
          ]
        : [
            { opacity: 1, translate: '0' },
            { opacity: 0, translate: '0 20px' },
          ],
      {
        duration: kind === 'case' ? 470 : 225,
        easing: 'cubic-bezier(.46,0,.2,1)',
        fill: 'forwards',
      },
    );
    exit.onfinish = () => onChange(null);
  }
  const next =
    typeof panel === 'object' && gallery.length > 1
      ? gallery[(gallery.findIndex((p) => p.id === panel.id) + 1) % gallery.length]
      : undefined;
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = track.current!;
    if (typeof panel === 'string') return;
    const horizontal = () => el.scrollWidth > el.clientWidth && !el.querySelector('.fullscreen');
    const wheel = (event: WheelEvent) => {
      if (!horizontal() || event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY))
        return;
      const inner = (event.target as HTMLElement).closest<HTMLElement>(
        '.vm-code-viewer,.vm-file-list,.vm-log-box,.case-text',
      );
      if (
        inner &&
        inner.scrollHeight > inner.clientHeight &&
        (event.deltaY < 0
          ? inner.scrollTop > 0
          : inner.scrollTop + inner.clientHeight < inner.scrollHeight - 1)
      )
        return;
      event.preventDefault();
      el.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 18 : 1);
    };
    const keys = (e: KeyboardEvent) => {
      if (
        !horizontal() ||
        !['ArrowLeft', 'ArrowRight'].includes(e.key) ||
        (e.target as Element).closest('.case-browser')
      )
        return;
      e.preventDefault();
      el.scrollBy({
        left: innerWidth * (e.key === 'ArrowLeft' ? -0.65 : 0.65),
        behavior: reducedMotion.matches ? 'instant' : 'smooth',
      });
    };
    el.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('keydown', keys);
    return () => {
      el.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', keys);
    };
  }, [panel]);

  return (
    <dialog
      data-lenis-prevent
      ref={ref}
      className={'panel ' + kind + '-panel'}
      aria-label={typeof panel === 'string' ? panel : panel.title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      {intro && kind === 'case' && <img className="case-zoom" src={intro} alt="" />}
      {kind === 'case' ? (
        <div className="case-header">
          <span>{PROFILE.fullName}</span>
          <button className="micro" onClick={close}>
            <ArrowLeft size={15} />
            Back
          </button>
          <button className="micro" onClick={() => onChange('contact')}>
            Let’s talk
          </button>
        </div>
      ) : (
        <div className="close-wrap">
          <button className="close" onClick={close} aria-label="Close">
            <X size={18} />
          </button>
        </div>
      )}
      <div className="panel-body" ref={track} key={typeof panel === 'string' ? panel : panel.id}>
        {panel === 'menu' && (
          <>
            <h2 className="menu-title">Menu</h2>
            <nav aria-label="Portfolio">
              {(
                [
                  ['Home', 'top', 'up'],
                  ['About me', 'story', 'down'],
                  ...(reelUrls.length ? ([['Showreel', 'reel', 'out']] as const) : []),
                  ['Featured work', 'work', 'down'],
                  [journey ? '3D journey' : 'Game development', 'journey', 'down'],
                  ['Let’s talk', 'contact', 'out'],
                ] as const
              ).map(([label, id, dir], i) => (
                <button
                  key={id}
                  onClick={() => {
                    if (id === 'contact' || id === 'reel') onChange(id);
                    else onNavigate(id);
                  }}
                >
                  <span className="nav-index" aria-hidden="true">
                    0{i + 1}
                  </span>
                  {label}
                  {dir === 'up' && <ArrowUp className="arrow-icon arrow-up" />}
                  {dir === 'down' && <ArrowDown className="arrow-icon arrow-down" />}
                  {dir === 'out' && <ArrowUpRight className="arrow-icon arrow-out" />}
                </button>
              ))}
            </nav>
            {onSound && (
              <button type="button" className="menu-sound micro" onClick={onSound}>
                Music: {muted ? 'Off' : 'On'}
              </button>
            )}
            <Socials />
          </>
        )}
        {panel === 'reel' && <ReelQueueModal urls={reelUrls} />}
        {panel === 'contact' && <Contact project={context} />}
        {typeof panel !== 'string' && (
          <CaseStudy
            p={panel}
            next={next}
            onNext={onChange}
            onContact={() => {
              setContext(panel);
              onChange('contact');
            }}
          />
        )}
      </div>
    </dialog>
  );
}
