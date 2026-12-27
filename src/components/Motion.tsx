import { useEffect } from 'react';
import { Plot } from './Plot';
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
  const TARGETS =
    '.story-lead h2,.story-meta,.story-copy p,.story-skill,.reel-cover-wrap,.work-head,.filters,.project,.bridge h2,.orbit-plot,.foot-head,.foot-cols,.foot-bottom';
  const work = document.querySelector<HTMLElement>('.projects')!;
  const visibleNodes = new Set<Element>();
  let observedNodes: Element[] = [];
  let revealRaf = 0;

  const stageSelectors = ['.hero', '.story-text', '.work', '.bridge', '#journey', 'footer'];
  const stageNodes = stageSelectors
    .map((sel) => document.querySelector<HTMLElement>(sel))
    .filter((el): el is HTMLElement => Boolean(el));
  stageNodes.forEach((el) => {
    if (!el.matches('.hero, #journey')) el.classList.add('stage-solo');
  });

  function isStageVisible(node: Element) {
    if (innerWidth <= 840) return true;
    const solo = node.closest('.stage-solo');
    return !solo || solo.classList.contains('stage-active');
  }

  function syncReveals() {
    const toReveal: Element[] = [];
    for (const node of observedNodes) {
      const r = node.getBoundingClientRect();
      const inView = r.top < innerHeight * 0.98 && r.bottom > 0;
      if (inView) visibleNodes.add(node);
      else visibleNodes.delete(node);

      const shouldShow = (visibleNodes.has(node) || inView) && isStageVisible(node);
      if (shouldShow) {
        if (!node.classList.contains('revealed')) toReveal.push(node);
      } else if (node.classList.contains('revealed')) {
        node.classList.remove('revealed');
      }
    }
    if (toReveal.length) {
      cancelAnimationFrame(revealRaf);
      revealRaf = requestAnimationFrame(() => {
        for (const node of toReveal) node.classList.add('revealed');
      });
    }
  }

  const reveal = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visibleNodes.add(e.target);
        else visibleNodes.delete(e.target);
      }
      syncReveals();
      queue();
    },
    { threshold: 0.02, rootMargin: '0px 0px -3% 0px' },
  );

  const collect = () => {
    let cardIdx = 0;
    let copyIdx = 0;
    let skillIdx = 0;
    const prevSet = new Set(observedNodes);
    const nextNodes = Array.from(document.querySelectorAll(TARGETS));
    for (const oldNode of prevSet) {
      if (!nextNodes.includes(oldNode)) {
        reveal.unobserve(oldNode);
        visibleNodes.delete(oldNode);
      }
    }
    observedNodes = nextNodes;
    observedNodes.forEach((node) => {
      if (node instanceof HTMLElement) {
        if (node.classList.contains('project')) {
          node.style.setProperty('--card-stagger', `${(cardIdx % 2) * 95}ms`);
          cardIdx += 1;
        } else if (node.matches('.story-copy p')) {
          node.style.setProperty('--item-stagger', `${copyIdx * 95}ms`);
          copyIdx += 1;
        } else if (node.classList.contains('story-skill')) {
          node.style.setProperty('--item-stagger', `${(skillIdx % 4) * 75}ms`);
          skillIdx += 1;
        } else if (node.matches('.story-meta')) {
          node.style.setProperty('--item-stagger', '120ms');
        }
      }
      if (!prevSet.has(node)) reveal.observe(node);
    });
    syncReveals();
  };

  const changed = new MutationObserver(() => collect());
  changed.observe(work, { childList: true });
  const ink = Array.from(
    document.querySelectorAll<HTMLElement>('.story-lead h2,.work-head,.bridge h2,.foot-head'),
  ).map((block) => {
    const lines = Array.from(block.querySelectorAll<HTMLElement>('.wave-text'));
    return { block, lines, values: lines.map(() => 0) };
  });
  const cover = document.querySelector<HTMLElement>('.reel-cover')!;
  const heroStage = document.querySelector<HTMLElement>('.hero');

  function updateStageFocus() {
    const vh = innerHeight;
    let best: HTMLElement | null = null;
    let bestArea = -1;
    for (const node of stageNodes) {
      const r = node.getBoundingClientRect();
      const vis = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
      if (vis > bestArea) {
        bestArea = vis;
        best = node;
      }
    }
    let toggled = false;
    for (const node of stageNodes) {
      if (node.matches('.hero, #journey')) continue;
      const active = node === best;
      if (node.classList.contains('stage-active') !== active) {
        node.classList.toggle('stage-active', active);
        toggled = true;
      }
    }
    if (toggled) syncReveals();
  }
  updateStageFocus();
  collect();

  let smoothU = -1;
  let smoothHero = -1;
  let frame = 0;
  let last = 0;
  function draw(now: number) {
    frame = 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - (last || now)) / 1000));
    last = now;
    const alpha = 1 - Math.exp(-dt * 6.5);
    const vh = innerHeight;
    let keepGoing = false;

    updateStageFocus();

    if (heroStage) {
      const targetHero = clamp(scrollY / Math.max(1, vh * 0.85));
      const hVal = smoothHero < 0 ? targetHero : smoothHero + (targetHero - smoothHero) * alpha;
      if (Math.abs(targetHero - hVal) > 0.0008) keepGoing = true;
      smoothHero = hVal;
      heroStage.style.setProperty('--hero-scroll', hVal.toFixed(4));
    }

    for (const entry of ink) {
      const { block, lines, values } = entry;
      const bounds = block.getBoundingClientRect();
      const onScreen = bounds.top < vh * 0.98 && bounds.bottom > 0 && isStageVisible(block);
      const progress = onScreen
        ? (vh - bounds.top) / Math.min(vh * 0.31, Math.max(145, bounds.height * 1.25))
        : 0;
      lines.forEach((line, i) => {
        const target = onScreen ? smooth((progress - 0.04 - i * 0.14) / 0.65) * 100 : 0;
        const rate = 1 - Math.exp(-dt * (onScreen ? 8.2 - i * 0.9 : 11));
        const next = values[i] + (target - values[i]) * rate;
        if (Math.abs(target - next) > 0.15) keepGoing = true;
        values[i] = Math.abs(target - next) <= 0.15 ? target : next;
        line.style.setProperty('--inked', values[i].toFixed(1) + '%');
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
    } else if (cover.style.clipPath) {
      cover.style.removeProperty('clip-path');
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
    cancelAnimationFrame(revealRaf);
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', queue);
    window.removeEventListener('resize', queue);
    stageNodes.forEach((el) => el.classList.remove('stage-solo', 'stage-active'));
    heroStage?.style.removeProperty('--hero-scroll');
    for (const { lines } of ink) for (const line of lines) line.style.removeProperty('--inked');
    cover.style.removeProperty('clip-path');
  };
}

export function Motion({ journey }: { journey: boolean }) {
  useEffect(trackSections, [journey]);
  return null;
}
