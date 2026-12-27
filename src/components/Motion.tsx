import { useEffect } from 'react';
import { Plot } from './Plot';
import { installLens } from './imageLens';
import './motion.css';

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

export function WaveText({ text }: { text: string }) {
  return <span className="wave-text">{text}</span>;
}

export function TransitionRibbon() {
  return (
    <section className="bridge">
      <h2>
        <WaveText text="From code" />
        <br />
        <WaveText text="to orbit." />
      </h2>
      <Plot />
    </section>
  );
}

function trackSections() {
  const reveal = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) e.target.classList.add('revealed');
        else if (e.boundingClientRect.top > innerHeight) e.target.classList.remove('revealed');
      }
    },
    { threshold: 0, rootMargin: '0px 0px -6% 0px' },
  );
  const work = document.querySelector<HTMLElement>('.projects')!;
  const collect = () => {
    let cardIdx = 0;
    document
      .querySelectorAll(
        '.story-text h2,.story-text>div,.work-head,.project,.bridge h2,.foot-head,.foot-cols,.foot-bottom',
      )
      .forEach((node) => {
        if (node instanceof HTMLElement && node.classList.contains('project')) {
          node.style.setProperty('--card-stagger', `${(cardIdx % 2) * 85}ms`);
          cardIdx += 1;
        }
        reveal.observe(node);
      });
  };
  collect();
  const changed = new MutationObserver((changes) => {
    for (const change of changes)
      for (const node of change.removedNodes) if (node instanceof Element) reveal.unobserve(node);
    collect();
  });
  changed.observe(work, { childList: true });
  const ink = Array.from(
    document.querySelectorAll<HTMLElement>('.story-text h2,.work-head,.bridge h2,.foot-head'),
  ).map((block) => {
    const lines = Array.from(block.querySelectorAll<HTMLElement>('.wave-text'));
    return { block, lines, values: lines.map(() => -1) };
  });
  const cover = document.querySelector<HTMLElement>('.reel-cover')!;
  let smoothU = -1;
  let frame = 0;
  let last = 0;
  function draw(now: number) {
    frame = 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - (last || now)) / 1000));
    last = now;
    const alpha = 1 - Math.exp(-dt * 6.5);
    const vh = innerHeight;
    let keepGoing = false;

    for (const entry of ink) {
      const { block, lines, values } = entry;
      const bounds = block.getBoundingClientRect();
      if (bounds.top > vh + 80 || bounds.bottom < -40) continue;
      const progress = (vh - bounds.top) / Math.min(vh * 0.31, Math.max(145, bounds.height * 1.25));
      lines.forEach((line, i) => {
        const target = smooth((progress - 0.075 - i * 0.19) / 0.74) * 100;
        const next = values[i] < 0 ? target : values[i] + (target - values[i]) * alpha;
        if (Math.abs(target - next) > 0.12) keepGoing = true;
        values[i] = next;
        line.style.setProperty('--inked', next.toFixed(1) + '%');
      });
    }

    const rect = cover.getBoundingClientRect();
    if (rect.top < vh + 120 && rect.bottom > -120) {
      const targetU = clamp((vh - rect.top) / (vh + rect.height));
      const u = smoothU < 0 ? targetU : smoothU + (targetU - smoothU) * alpha;
      if (Math.abs(targetU - u) > 0.0008) keepGoing = true;
      smoothU = u;

      const open = smooth((u - 0.015) / 0.43);
      const exit = smooth((u - 0.62) / 0.44);
      const flex = 1 - open;

      const w = cover.offsetWidth,
        h = cover.offsetHeight;
      const left = w * (0.022 * flex + exit * 0.08),
        right = w * (1 - 0.26 * flex - 0.08 * exit);
      const top = h * 0.085 * flex;
      const bend = h * (0.085 * flex + 0.065 * exit);
      const r = Math.min(22, w * 0.03);
      // Curve the silhouette as the reel unfolds, then straighten the frame at centre.
      cover.style.clipPath = `path("M ${left + r} ${top + bend} Q ${w * 0.52} ${top - bend} ${right - r} ${top} Q ${right} ${top} ${right} ${top + r} Q ${right - bend * 0.47} ${h * 0.5} ${right - r * 0.2} ${h - r - bend} Q ${right} ${h - bend} ${right - r} ${h - bend} Q ${w * 0.45} ${h - bend * 0.75} ${left + r} ${h} Q ${left} ${h} ${left} ${h - r} Q ${left + bend * 0.7} ${h * 0.4} ${left} ${top + r + bend} Q ${left} ${top + bend} ${left + r} ${top + bend} Z")`;
      cover.style.setProperty('--bend', String(flex + exit));
    }

    if (keepGoing) frame = requestAnimationFrame(draw);
    else last = 0;
  }
  function queue() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  const resize = new ResizeObserver(queue);
  resize.observe(document.body);
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  queue();
  return () => {
    reveal.disconnect();
    changed.disconnect();
    resize.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', queue);
    window.removeEventListener('resize', queue);
    for (const { lines } of ink) for (const line of lines) line.style.removeProperty('--inked');
    cover.style.removeProperty('clip-path');
  };
}

export function Motion({ journey }: { journey: boolean }) {
  useEffect(trackSections, [journey]);
  useEffect(() => installLens(), []);
  return null;
}
