import { spring } from './spring';
import { ArrowRight } from 'lucide-react';
import { Kinetic, Lines, narrowScreen } from './Kinetic';
import { PROFILE } from '../data/portfolio';
import { reducedMotion } from './motionPreference';
import { useEffect } from 'react';
import { Ribbon } from './Ribbon';
import './motion.css';
import './choreography.css';

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

export function WaveText({ text }: { text: string }) {
  return (
    <span className="wave-text">
      <Kinetic text={text} />
    </span>
  );
}

export function TransitionRibbon() {
  return (
    <section className="bridge section">
      <Ribbon mint />
      <div className="more-projects rise">
        <a
          className="round-link"
          href={
            'https://github.com/' + encodeURIComponent(PROFILE.githubUsername) + '?tab=repositories'
          }
          target="_blank"
          rel="noreferrer"
        >
          <span className="pill-label">See all projects</span>
          <ArrowRight className="pill-arrow" size={14} strokeWidth={2.2} aria-hidden="true" />
        </a>
      </div>
      <h2 className="rise">
        <Lines
          wide={['From code to orbit.', 'How I turn a sketch', 'into a world.']}
          narrow={['From code', 'to orbit.', 'How I turn', 'a sketch', 'into a', 'world.']}
        />
      </h2>
      <div className="flight-intro-mobile rise">
        {PROFILE.journey.introduction.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </section>
  );
}

export function Motion({ journey }: { journey: boolean }) {
  useEffect(() => {
    const reduce = reducedMotion;
    const wrap = document.querySelector<HTMLElement>('.reel-cover-wrap')!;
    const slim = narrowScreen;
    const details = document.querySelector<HTMLDetailsElement>('.story-copy details')!;
    const frame = wrap.querySelector<HTMLElement>('.reel-frame')!;
    const shade = wrap.querySelector<HTMLElement>('.reel-cover')!;
    const progress = document.querySelector<HTMLElement>('.page-progress')!;
    const main = document.querySelector<HTMLElement>('main')!;
    const visible = new Set<HTMLElement>();
    const story = wrap.parentElement!;
    let lastFrame = '';
    const leading = spring(4.1, 4.1),
      trailing = spring(3.65, 3.25);
    let last = 0,
      raf = 0;
    function schedule() {
      if (!raf) raf = requestAnimationFrame(draw);
    }
    const reveal = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          if (entry.isIntersecting) visible.add(el);
          else visible.delete(el);
          if (entry.isIntersecting || entry.boundingClientRect.top < 0) el.classList.add('shown');
          else el.classList.remove('shown');
        }
        schedule();
      },
      { rootMargin: '60px 0px 40px 0px' },
    );
    const observe = () =>
      document.querySelectorAll('.rise,.project').forEach((el) => reveal.observe(el));
    const changes = new MutationObserver(() => {
      for (const el of visible) if (!el.isConnected) visible.delete(el);
      observe();
      schedule();
    });
    changes.observe(main, { childList: true, subtree: true });
    observe();
    function draw(now: number) {
      const dt = Math.min(0.1, (now - last) * 0.001);
      last = now;
      raf = 0;
      const vh = innerHeight;
      const rect = wrap.getBoundingClientRect();
      const cards = [];
      for (const el of visible)
        if (el.classList.contains('project')) cards.push({ el, y: el.getBoundingClientRect().top });
      const end = Math.max(1, document.documentElement.scrollHeight - vh);
      progress.style.setProperty('--scroll', String(clamp(scrollY / end)));
      progress.classList.toggle('tracking', scrollY > 16);
      if (scrollY >= end - 48) {
        document.querySelectorAll('footer .rise:not(.shown)').forEach((el) => {
          el.classList.add('shown');
        });
      }
      if (rect.bottom > -vh && rect.top < vh * 1.5) {
        const mobile = slim.matches;
        // Defer reel expansion slightly when toolkit is open so reading it never overlaps the expanding video.
        const start = details.open
          ? Math.min(vh * 0.22, innerWidth * 0.16)
          : Math.min(vh * 0.49, innerWidth * 0.32);
        const target = mobile || reduce.matches ? 1 : smooth((start - rect.top) / (start * 0.56));
        const snap = mobile || reduce.matches || rect.bottom < 0 || rect.top > vh;
        const front = leading.step(target, dt, snap);
        const tail = trailing.step(target, dt, snap);
        if (front !== target || tail !== target) schedule();
        const p = clamp(front);
        const bend =
          mobile || (front === tail && (p === 0 || p === 1))
            ? 0
            : Math.tanh(
                (front - tail) * 5.4 + Math.sin(Math.PI * p) * 0.47 - Math.max(0, front - 1) * 23,
              );
        const curl = Math.abs(bend);
        const sx = 0.448 + 0.552 * front,
          sy = 0.65 + 0.35 * p;
        const state = [rect.width, rect.height, front, tail, target, details.open, mobile].join(
          '/',
        );
        if (state !== lastFrame) {
          lastFrame = state;
          // Resize in compositor space. The iframe retains one viewport throughout the transition.
          const w = rect.width,
            h = rect.height;
          frame.style.transform = mobile
            ? 'none'
            : 'perspective(130vw) rotateY(' +
              -10 * bend +
              'deg) rotateZ(' +
              4.5 * bend +
              'deg) scale(' +
              sx +
              ',' +
              sy +
              ')';
          frame.style.borderRadius = mobile ? '' : 1.34 / sx + 'vw / ' + 1.34 / sy + 'vw';
          shade.style.setProperty('--cover-x', String(Math.max(1, sy / sx)));
          const r = Math.min(w * 0.04, innerWidth * 0.014 + 3);
          const drop = Math.max(0, bend) * h * 0.135,
            rise = Math.max(0, -bend) * h * 0.15;
          const pinch = Math.max(0, bend) * w * 0.225,
            pull = Math.max(0, -bend) * w * 0.115;
          const edge = [
            ['M', r, rise],
            ['Q', 0.46 * w, h * 0.022 * curl, w - r, drop],
            ['Q', w, drop, w, drop + r],
            ['Q', w - 0.94 * pinch - 0.28 * pull, 0.53 * h, w - pinch, h - rise - r],
            ['Q', w - pinch, h - rise, w - pinch - r, h - rise],
            ['Q', w * 0.51, h - h * curl * 0.18, r, h - drop * 0.33],
            ['Q', 0, h - drop * 0.33, 0, h - drop * 0.33 - r],
            ['Q', 0.26 * pinch + pull, 0.51 * h, 0, rise + r],
            ['Q', 0, rise, r, rise],
          ]
            .map((command) => command.join(' '))
            .join(' ');
          frame.style.clipPath = snap || !curl ? 'none' : 'path("' + edge + ' Z")';
          shade.style.setProperty('--curl', String(curl));
          shade.style.setProperty('--bend', String(bend));
          shade.style.setProperty('--open', String(smooth((p - 0.48) / 0.5)));
          wrap.style.setProperty(
            '--reel-title',
            String(smooth((Math.max(target * 0.81, p) - 0.055) / 0.45)),
          );
          const settled =
            smooth((Math.min(tail, front) - 0.913) / 0.08) *
            smooth(1 - Math.abs(leading.speed) * 2.2);
          wrap.style.setProperty('--ticks', String(settled));
          wrap.style.setProperty(
            '--play',
            String(settled * (1 + 0.17 * Math.sin(Math.PI * settled))),
          );

          const hide = !mobile && !reduce.matches ? smooth(Math.max(target, p) * 3.2) : 0;
          if (details.open && hide >= 0.99) {
            if (details.contains(document.activeElement) && document.activeElement instanceof HTMLElement)
              document.activeElement.blur();
            details.open = false;
          }
          story.style.setProperty('--hide-copy', String(1 - hide));
          story.classList.toggle('reel-fading', hide > 0.12);
          story.classList.toggle('reel-wide', hide === 1);
        }
      }
      for (const { el, y } of cards) {
        const edge = reduce.matches
          ? 0
          : smooth((y / vh - 0.42) / 0.65) - smooth((-y / vh + 0.035) / 0.62);
        el.style.setProperty('--tilt', (slim.matches ? edge * 0.26 : edge).toFixed(4));
        el.style.setProperty('--edge', Math.abs(edge).toFixed(4));
      }
    }
    const resize = new ResizeObserver(schedule);
    resize.observe(document.body);
    details.addEventListener('toggle', schedule);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    reduce.addEventListener('change', schedule);
    schedule();
    return () => {
      details.removeEventListener('toggle', schedule);
      cancelAnimationFrame(raf);
      changes.disconnect();
      reveal.disconnect();
      resize.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      reduce.removeEventListener('change', schedule);
    };
  }, [journey]);
  return (
    <div aria-hidden="true" className="page-progress">
      <i />
    </div>
  );
}
