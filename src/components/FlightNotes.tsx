import { forwardRef } from 'react';
import { phase } from '../utils/seed';

const notes = [
  {
    label: 'Launch',
    title: ['Built for players.', 'Tuned for 60 FPS.'],
    body: 'I aim to fit everything into 16.7 milliseconds, from reading a player’s input to drawing the next frame.',
    start: 0,
    end: 0.175,
  },
  {
    label: 'Game systems',
    title: ['Inside the', 'machine.'],
    body: 'I build systems that move independently. Watch how each ring turns on its own axis as you scroll through the tunnel.',
    start: 0.175,
    end: 0.4,
  },
  {
    label: 'Procedural motion',
    title: ['A world from', 'a wave.'],
    body: 'The grid starts flat. Two waves lift its points at different speeds, turning a few lines of math into a moving landscape.',
    start: 0.4,
    end: 0.63,
  },
  {
    label: 'Game feel',
    title: ['The last', 'little details.'],
    body: 'A camera that eases into a turn. A flash that lands on impact. These are the details I tune until a game feels right in your hands.',
    start: 0.63,
    end: 0.85,
  },
];

export function NotesTranscript() {
  return (
    <section className="notes-transcript">
      <img
        width="735"
        height="650"
        loading="lazy"
        src="./images/orbit.webp"
        alt="An astronaut balancing a crystal above a blue planet."
      />
      <article>
        <h2>{notes[0].title.join(' ')}</h2>
        <p>{notes[0].body}</p>
      </article>
      <div>
        {notes.slice(1).map(({ label, title, body }) => (
          <article key={label}>
            <span className="small">{label}</span>
            <h3>{title.join(' ')}</h3>
            <p>
              {label === 'Game systems'
                ? 'I build systems that I can test independently, from the movement of a character to the camera following it.'
                : body}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

// Plot a different flight path for each chapter.
function trace(index: number) {
  return Array.from({ length: 121 }, (_, j) => {
    const t = j / 120;
    const y = [
      Math.sin(t * 2 * Math.PI) * 11,
      Math.sin(t * 23) * Math.exp(-3.4 * t) * 23,
      t < 0.33 ? 12 - 70 * t : t < 0.66 ? -11.1 + (t - 0.33) * 68 : 11.34 - (t - 0.66) * 59,
      Math.round((Math.sin(t * 9 + phase) * 8 + Math.sin(t * 23) * 4 + Math.cos(t * 50) * 1.8) / 3) * 3,
    ][index];
    return (j ? 'L' : 'M') + (4 + j * 1.5) + ',' + (21 + y).toFixed(2);
  }).join(' ');
}
const lines = notes.map((_, i) => trace(i));

export const FlightNotes = forwardRef<HTMLDivElement>(function FlightNotes(_, ref) {
  return (
    <div ref={ref} className="flight-notes">
      {notes.map(({ label, title, body }, i) => (
        <div className={'flight-note ' + (i % 2 ? 'port' : 'starboard')} key={label}>
          <div className="flight-copy">
            <div className="flight-label">
              <span>0{i + 1}</span>
              {label}
            </div>
            <h2>
              {title.map((line) => (
                <span key={line}>
                  <span>{line}</span>
                </span>
              ))}
            </h2>
            {body && <p>{body}</p>}
            <svg className="flight-curve" aria-hidden="true" viewBox="0 0 188 44" fill="none">
              <path d="M4 21H184" stroke="currentColor" strokeOpacity=".32" strokeDasharray="1 4" />
              <path
                d={lines[i]}
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                pathLength="1"
                strokeDasharray="1"
              />
              <circle fill="currentColor" r="3.7" />
            </svg>
          </div>
        </div>
      ))}
    </div>
  );
});

function ramp(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export function animateNotes(root: HTMLElement) {
  const panels = Array.from(root.querySelectorAll<HTMLElement>('.flight-note')).map((panel, i) => {
    const path = panel.querySelectorAll('path')[1];
    const dot = panel.querySelector('circle')!;
    const length = path.getTotalLength();
    const { start, end } = notes[i];
    let visible = false;
    return (p: number, enter: number) => {
      const active = p >= start - 0.022 && p < end + 0.022;
      if (!active) {
        if (visible) panel.style.opacity = '0';
        visible = false;
        return;
      }
      visible = true;
      const into = i === 0 ? ramp((enter - 0.34) / 0.58) : ramp((p - start) / 0.042);
      const out = ramp((p - end + 0.042) / 0.042);
      const progress = ramp((p - start) / (end - start));
      const amount = into * (1 - out);
      panel.style.setProperty('--approach', String(0.91 + 0.09 * into + 0.07 * out + 0.025 * progress));
      panel.style.opacity = String(amount);
      panel.style.setProperty('--row-a', 100 * (1 - into - out) + '%');
      panel.style.setProperty('--row-b', 100 * (1 - into * into - Math.sqrt(out)) + '%');
      panel.style.setProperty('--copy-shift', (1 - into - out) * 24 + 'px');
      const s = into * (0.38 + 0.62 * progress);
      path.style.strokeDashoffset = String(1 - s);
      const pos = path.getPointAtLength(s * length);
      dot.setAttribute('cx', String(pos.x));
      dot.setAttribute('cy', String(pos.y));
    };
  });
  return (p: number, enter: number) => panels.forEach((draw) => draw(p, enter));
}
