import { useEffect, useLayoutEffect, useRef } from 'react';

interface ClickRing {
  x: number;
  y: number; // world Y
  r: number;
  life: number;
}

const CHAPTERS = [
  { id: 'story', label: '01' },
  { id: 'work', label: '02' },
  { id: 'journey', label: '03' },
  { id: 'contact', label: '04' },
];

// Minimalist Swiss editorial viewport layer with tactile hidden-until-touched interactivity:
// - Clean open paper at rest (zero visual clutter, zero eye strain)
// - Whisper-soft breathing cobalt wash + cursor light
// - Cursor-awakened magnetic '+' vector-compass field (invisible until you sweep nearby!)
// - Concentric click shockwave that ripples outward, briefly waking & spinning nearby '+' marks
// - Subtle live cursor coordinates when moving on open paper
// - Rotating corner '+' marks, quiet 01–04 chapter ticks, razor-thin right scroll hairline
// Never draws onto the dark interactive hero screen.
export function Ribbon({ motion, paused }: { motion: boolean; paused: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  const kickRef = useRef<(() => void) | null>(null);
  pausedRef.current = paused;

  useEffect(() => {
    if (!paused && motion) kickRef.current?.();
  }, [paused, motion]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rings: ClickRing[] = [];
    let w = 0;
    let h = 0;
    let dpr = 1;
    let frame = 0;
    let timer = 0;
    let last = performance.now();
    let t = 0;

    let smoothY = scrollY;
    let smoothPx = -999;
    let smoothPy = -999;
    let px = -999;
    let py = -999;
    let presence = 0;
    let targetPresence = 0;
    let moveEnergy = 0;

    let heroBounds = { left: 0, top: 0, right: 0, bottom: 0, radius: 24 };
    let docMax = 1;
    let journeyTop = Infinity;
    let chapterTops: number[] = [];

    const isMobile =
      innerWidth <= 820 || matchMedia('(hover: none), (pointer: coarse)').matches;
    const measure = () => {
      w = canvas.clientWidth || innerWidth;
      h = canvas.clientHeight || innerHeight;
      dpr = isMobile ? 1 : Math.min(2, devicePixelRatio || 1);
      const cw = Math.max(1, Math.round(w * dpr));
      const ch = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== cw) canvas.width = cw;
      if (canvas.height !== ch) canvas.height = ch;

      docMax = Math.max(1, document.documentElement.scrollHeight - h);
      const screen = document.querySelector<HTMLElement>('.screen-back');
      if (screen) {
        const r = screen.getBoundingClientRect();
        heroBounds = {
          left: r.left,
          top: r.top + scrollY,
          right: r.right,
          bottom: r.bottom + scrollY,
          radius: parseFloat(getComputedStyle(screen).borderTopLeftRadius) || 24,
        };
      }
      const journey = document.querySelector<HTMLElement>('#journey');
      journeyTop =
        journey && journey.classList.contains('journey-slot')
          ? journey.getBoundingClientRect().top + scrollY
          : Infinity;

      chapterTops = CHAPTERS.map(({ id }) => {
        const el = document.getElementById(id);
        return el ? el.getBoundingClientRect().top + scrollY : Infinity;
      });
    };

    // Invisible-at-rest compass crosshair grid awakened by cursor proximity & click shockwaves.
    const drawInteractiveField = (visibility: number) => {
      if (presence < 0.02 && rings.length === 0) return;

      const cell = w < 640 ? 58 : 70;
      const offsetY = -(((smoothY % cell) + cell) % cell);
      const startCol = 0;
      const endCol = Math.ceil(w / cell) + 1;
      const startRow = -1;
      const endRow = Math.ceil(h / cell) + 1;
      const revealR = w < 640 ? 155 : 225;
      const revealR2 = revealR * revealR;

      ctx.lineCap = 'round';

      for (let r = startRow; r <= endRow; r++) {
        const gy = offsetY + r * cell;
        if (gy < -20 || gy > h + 20) continue;

        for (let c = startCol; c <= endCol; c++) {
          const gx = 28 + c * cell;
          if (gx > w + 20) continue;

          // Cursor proximity activation
          let alpha = 0;
          let angle = 0;
          let dxPush = 0;
          let dyPush = 0;
          let scale = 1;

          if (presence > 0.02 && smoothPx > -100) {
            const dx = smoothPx - gx;
            const dy = smoothPy - gy;
            const d2 = dx * dx + dy * dy;
            if (d2 < revealR2) {
              const dist = Math.sqrt(d2);
              const f = 1 - dist / revealR;
              const sf = f * f * (3 - 2 * f);
              alpha = sf * 0.34 * presence;
              angle = Math.atan2(dy, dx);
              const push = sf * (9 + moveEnergy * 7) * presence;
              if (dist > 1) {
                dxPush = (-dx / dist) * push;
                dyPush = (-dy / dist) * push;
              }
              scale = 0.72 + sf * 0.72;
            }
          }

          // Click shockwave ring activation (wakes & spins crosshairs along expanding crest!)
          for (let i = 0; i < rings.length; i++) {
            const rp = rings[i];
            const ry = rp.y - smoothY;
            const rx = gx - rp.x;
            const rdy = gy - ry;
            const dist = Math.hypot(rx, rdy);
            const band = Math.abs(dist - rp.r);
            if (band < 64) {
              const rf = (1 - band / 64) * rp.life;
              const ra = rf * rf * 0.42;
              if (ra > alpha) {
                alpha = ra;
                angle = Math.atan2(rdy, rx) + rp.r * 0.025;
              }
              if (dist > 1) {
                dxPush += (rx / dist) * rf * 12;
                dyPush += (rdy / dist) * rf * 12;
              }
              scale = Math.max(scale, 0.8 + rf * 0.95);
            }
          }

          if (alpha < 0.012) continue;

          const drawX = gx + dxPush;
          const drawY = gy + dyPush;
          const arm = 4.2 * scale;
          const aFinal = Math.min(0.55, alpha * visibility);

          ctx.save();
          ctx.translate(drawX, drawY);
          ctx.rotate(angle);
          ctx.strokeStyle = `rgba(15, 82, 255, ${aFinal.toFixed(3)})`;
          ctx.lineWidth = 1.05;
          // Crisp asymmetric '+' reticle (long forward tick points toward cursor like a compass!)
          ctx.beginPath();
          ctx.moveTo(-arm * 0.8, 0);
          ctx.lineTo(arm * 1.15, 0);
          ctx.moveTo(0, -arm * 0.85);
          ctx.lineTo(0, arm * 0.85);
          ctx.stroke();
          ctx.restore();
        }
      }
    };

    const draw = (now: number) => {
      frame = 0;
      if (!w || !h || document.hidden) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (motion && !pausedRef.current) t += dt;

      const rawY = Math.max(0, scrollY);
      smoothY += (rawY - smoothY) * (motion ? 1 - Math.exp(-dt * 5.8) : 1);
      const prevSX = smoothPx;
      const prevSY = smoothPy;
      smoothPx += (px - smoothPx) * (1 - Math.exp(-dt * 5.8));
      smoothPy += (py - smoothPy) * (1 - Math.exp(-dt * 5.8));
      presence += (targetPresence - presence) * (1 - Math.exp(-dt * 4.8));

      const instMove = prevSX > -100 && smoothPx > -100 ? Math.hypot(smoothPx - prevSX, smoothPy - prevSY) / dt : 0;
      moveEnergy += (Math.min(1, instMove / 900) - moveEnergy) * (1 - Math.exp(-dt * 6.5));

      const progress = Math.max(0, Math.min(1, smoothY / Math.max(1, docMax)));
      const belowHero = Math.max(0, Math.min(1, (smoothY - (heroBounds.bottom - h * 0.72)) / 240));
      const journeyFade = Math.max(0, Math.min(1, (journeyTop - rawY + h * 0.15) / (h * 0.55)));
      const visibility = belowHero * journeyFade;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      if (visibility > 0.005) {
        // 1. Seamless, non-dominating multi-hue mesh gradient whose colors travel
        // continuously LEFT -> RIGHT along smooth sinusoidal wave paths (no visible bands/stripes).
        const maxSide = Math.max(w, h);
        const span = 1.95;
        const flowX = (phase: number, speed: number) =>
          (((t * speed + progress * 0.24 + phase) % span) + span) % span - 0.48;
        const lobes: { x: number; y: number; r: number; col: [number, number, number]; a: number }[] = [
          {
            x: w * flowX(0.0, 0.14),
            y: h * (0.28 + 0.18 * Math.sin(flowX(0.0, 0.14) * Math.PI * 2.1 + 0.2)),
            r: maxSide * (0.58 + 0.06 * Math.sin(t * 0.45)),
            col: [15, 82, 255], // studio cerulean ultramarine
            a: 0.135,
          },
          {
            x: w * flowX(0.42, 0.125),
            y: h * (0.48 + 0.20 * Math.sin(flowX(0.42, 0.125) * Math.PI * 1.9 + 1.8)),
            r: maxSide * (0.62 + 0.07 * Math.cos(t * 0.4 + 0.9)),
            col: [14, 165, 233], // fresh sky-cerulean wash
            a: 0.145,
          },
          {
            x: w * flowX(0.84, 0.15),
            y: h * (0.64 + 0.18 * Math.sin(flowX(0.84, 0.15) * Math.PI * 2.2 + 3.4)),
            r: maxSide * (0.54 + 0.07 * Math.sin(t * 0.52 + 1.7)),
            col: [45, 212, 191], // soft seafoam mint mist
            a: 0.115,
          },
          {
            x: w * flowX(1.24, 0.115),
            y: h * (0.74 + 0.16 * Math.sin(flowX(1.24, 0.115) * Math.PI * 1.8 + 4.6)),
            r: maxSide * (0.56 + 0.06 * Math.cos(t * 0.42)),
            col: [99, 102, 241], // iris highlight
            a: 0.11,
          },
          {
            x: w * flowX(1.62, 0.135),
            y: h * (0.38 + 0.19 * Math.sin(flowX(1.62, 0.135) * Math.PI * 2.0 + 2.5)),
            r: maxSide * (0.5 + 0.06 * Math.sin(t * 0.48)),
            col: [56, 189, 248], // crisp azure
            a: 0.095,
          },
        ];

        const ptrShiftX = presence * (smoothPx - w * 0.5) * 0.06;
        const ptrShiftY = presence * (smoothPy - h * 0.5) * 0.06;
        for (const l of lobes) {
          const lx = l.x + ptrShiftX;
          const ly = l.y + ptrShiftY;
          const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, l.r);
          const a0 = l.a * visibility;
          const a1 = a0 * 0.42;
          g.addColorStop(0, `rgba(${l.col[0]}, ${l.col[1]}, ${l.col[2]}, ${a0.toFixed(4)})`);
          g.addColorStop(0.46, `rgba(${l.col[0]}, ${l.col[1]}, ${l.col[2]}, ${a1.toFixed(4)})`);
          g.addColorStop(1, 'rgba(246, 244, 239, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        }

        // Smooth left-to-right sweeping ambient silk wash (no visible sharp edge)
        const sweepPos = ((t * 0.17 + progress * 0.25) % 2.0) - 0.5;
        const sx0 = (sweepPos - 0.5) * w;
        const sx1 = (sweepPos + 0.5) * w;
        const current = ctx.createLinearGradient(sx0, h * 0.5, sx1, h * 0.5);
        current.addColorStop(0, 'rgba(14, 165, 233, 0)');
        current.addColorStop(0.46, `rgba(15, 82, 255, ${(0.05 * visibility).toFixed(4)})`);
        current.addColorStop(0.54, `rgba(45, 212, 191, ${(0.045 * visibility).toFixed(4)})`);
        current.addColorStop(1, 'rgba(14, 165, 233, 0)');
        ctx.fillStyle = current;
        ctx.fillRect(0, 0, w, h);

        // Soft whisper spotlight following pointer on open paper
        if (presence > 0.02 && smoothPx > -100) {
          const ptrGlow = ctx.createRadialGradient(smoothPx, smoothPy, 0, smoothPx, smoothPy, 235);
          ptrGlow.addColorStop(0, `rgba(15, 82, 255, ${(0.05 * presence * visibility).toFixed(4)})`);
          ptrGlow.addColorStop(1, 'rgba(246, 244, 239, 0)');
          ctx.fillStyle = ptrGlow;
          ctx.beginPath();
          ctx.arc(smoothPx, smoothPy, 235, 0, Math.PI * 2);
          ctx.fill();
        }

        // 2. Hidden-until-touched magnetic '+' compass field & click wave
        drawInteractiveField(visibility);

        // Whisper-faint live cursor coordinate readout while gliding on open paper
        if (w >= 860 && presence > 0.1 && moveEnergy > 0.04 && smoothPx > 40 && smoothPx < w - 90) {
          const cx = Math.round(smoothPx);
          const cy = Math.round(smoothPy + smoothY);
          ctx.font = '500 8.5px "Plex Mono", monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'bottom';
          ctx.fillStyle = `rgba(15, 82, 255, ${(0.28 * Math.min(1, moveEnergy * 2) * presence * visibility).toFixed(3)})`;
          ctx.fillText(`${cx},${cy}`, smoothPx + 14, smoothPy - 12);
        }

        // 3. Outer margin '+' registration marks (gently pull & point toward pointer!)
        if (w >= 760) {
          const pad = Math.max(18, w * 0.021);
          const marks: [number, number][] = [
            [pad, h * 0.2],
            [w - pad, h * 0.2],
            [pad, h * 0.82],
            [w - pad, h * 0.82],
          ];
          ctx.lineWidth = 1;
          for (const [mx, my] of marks) {
            let drawX = mx;
            let drawY = my;
            let rot = smoothY * 0.0018;
            let boost = 0;

            if (presence > 0.02 && smoothPx > -100) {
              const dx = smoothPx - mx;
              const dy = smoothPy - my;
              const dist = Math.hypot(dx, dy);
              if (dist < 220 && dist > 1) {
                const f = 1 - dist / 220;
                drawX += (dx / dist) * f * 8 * presence;
                drawY += (dy / dist) * f * 8 * presence;
                rot = Math.atan2(dy, dx);
                boost = f * 0.4 * presence;
              }
            }

            ctx.save();
            ctx.translate(drawX, drawY);
            ctx.rotate(rot);
            ctx.strokeStyle = `rgba(15, 82, 255, ${(Math.min(0.75, 0.28 + boost) * visibility).toFixed(3)})`;
            const arm = 4.5 + boost * 3.5;
            ctx.beginPath();
            ctx.moveTo(-arm, 0);
            ctx.lineTo(arm, 0);
            ctx.moveTo(0, -arm);
            ctx.lineTo(0, arm);
            ctx.stroke();
            ctx.restore();
          }

          // 4. Quiet left-edge chapter ticks (01–04)
          let activeIdx = 0;
          const probe = smoothY + h * 0.42;
          for (let i = 0; i < chapterTops.length; i++) {
            if (probe >= chapterTops[i]) activeIdx = i;
          }
          ctx.font = '500 9px "Plex Mono", monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          const railY0 = h * 0.36;
          const railGap = h * 0.085;
          for (let i = 0; i < CHAPTERS.length; i++) {
            const cy = railY0 + i * railGap;
            const isActive = i === activeIdx;
            const a = (isActive ? 0.78 : 0.22) * visibility;
            ctx.fillStyle = isActive
              ? `rgba(15, 82, 255, ${a.toFixed(3)})`
              : `rgba(92, 99, 122, ${a.toFixed(3)})`;
            ctx.fillText(CHAPTERS[i].label, pad - 5, cy);
          }

          // 5. Razor-thin right-edge scroll progress hairline
          const lineTop = h * 0.32;
          const lineBottom = h * 0.68;
          const lineX = Math.round(w - pad) + 0.5;
          ctx.strokeStyle = `rgba(22, 24, 34, ${(0.09 * visibility).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(lineX, lineTop);
          ctx.lineTo(lineX, lineBottom);
          ctx.stroke();

          ctx.strokeStyle = `rgba(2, 132, 199, ${(0.76 * visibility).toFixed(3)})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(lineX, lineTop);
          ctx.lineTo(lineX, lineTop + (lineBottom - lineTop) * progress);
          ctx.stroke();
        }
      }

      // 6. Delicate expanding click ripple rings on open paper
      for (let i = rings.length - 1; i >= 0; i--) {
        const rp = rings[i];
        if (motion && !pausedRef.current) {
          rp.life -= dt * 0.85;
          rp.r += dt * 240;
        }
        if (rp.life <= 0) {
          rings.splice(i, 1);
          continue;
        }
        const sy = rp.y - smoothY;
        ctx.strokeStyle = `rgba(15, 82, 255, ${(rp.life * rp.life * 0.2 * journeyFade).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(rp.x, sy, rp.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Strict exclusion mask: NEVER draw onto the dark interactive hero screen.
      const hTop = heroBounds.top - smoothY;
      const hBottom = heroBounds.bottom - smoothY;
      const hw = heroBounds.right - heroBounds.left;
      const hh = hBottom - hTop;
      if (hw > 0 && hh > 0 && hBottom >= 0 && hTop <= h) {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.roundRect(heroBounds.left, hTop, hw, hh, heroBounds.radius);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();

      if (motion && !pausedRef.current && !document.hidden) {
        const scrollSettled = Math.abs(rawY - smoothY) < 0.45;
        const activeInteraction =
          presence > 0.02 || targetPresence > 0 || moveEnergy > 0.02 || rings.length > 0;
        if (visibility <= 0.005 && rings.length === 0 && scrollSettled) {
          // Off-stage (Hero top or deep 3D Journey): rest at 0% CPU until scroll or pointer activity.
          return;
        }
        if (isMobile && scrollSettled && !activeInteraction) {
          // Gentle ~20fps ambient drift on idle mobile screens instead of burning 60fps full-viewport gradients.
          if (!timer) {
            timer = window.setTimeout(() => {
              timer = 0;
              queue();
            }, 52);
          }
          return;
        }
        queue();
      }
    };

    const queue = () => {
      if (timer) {
        window.clearTimeout(timer);
        timer = 0;
      }
      if (!frame && motion && !document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    };
    kickRef.current = queue;

    const onMove = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      if (smoothPx < -100) {
        smoothPx = e.clientX;
        smoothPy = e.clientY;
      }
      px = e.clientX;
      py = e.clientY;
      targetPresence = 1;
      queue();
    };

    const onDown = (e: PointerEvent) => {
      if (!e.isPrimary || pausedRef.current) return;
      onMove(e);
      const rTop = heroBounds.top - smoothY;
      const rBottom = heroBounds.bottom - smoothY;
      if (
        e.clientX >= heroBounds.left &&
        e.clientX <= heroBounds.right &&
        e.clientY >= rTop &&
        e.clientY <= rBottom
      ) {
        return;
      }
      rings.push({ x: e.clientX, y: e.clientY + smoothY, r: 8, life: 1 });
      if (rings.length > 3) rings.shift();
      queue();
    };

    const onLeave = () => {
      targetPresence = 0;
    };

    const ro = new ResizeObserver(() => {
      measure();
      if (!motion) draw(performance.now());
      else queue();
    });
    ro.observe(document.body);
    ro.observe(canvas);
    const hero = document.querySelector('.screen-back');
    if (hero) ro.observe(hero);

    measure();
    if (motion) {
      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerdown', onDown, { passive: true });
      document.documentElement.addEventListener('pointerleave', onLeave);
      window.addEventListener('scroll', queue, { passive: true });
      document.addEventListener('visibilitychange', queue);
      queue();
    } else {
      draw(performance.now());
    }

    return () => {
      kickRef.current = null;
      if (timer) window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', queue);
      document.removeEventListener('visibilitychange', queue);
    };
  }, [motion]);

  return (
    <canvas
      ref={canvasRef}
      className="ribbon"
      aria-hidden="true"
      style={{ position: motion ? 'fixed' : 'absolute' }}
    />
  );
}
