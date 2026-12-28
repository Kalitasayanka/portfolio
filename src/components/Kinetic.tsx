import { useSyncExternalStore } from 'react';
import type { CSSProperties } from 'react';

const timing = (line: number, offset = 0) =>
  ({ '--row': line, '--beat': offset + 'ms' }) as CSSProperties;

// Keep each word together. The masks follow the actual line box, including descenders.
export function Kinetic({ text, line = 0 }: { text: string; line?: number }) {
  const words = text.split(' ');
  let n = 0;
  const beat = Math.min(25, 310 / text.length);
  return (
    <span className="kinetic" style={timing(line)}>
      {words.map((word, w) => (
        <span className="word" key={w}>
          {Array.from(word).map((letter, i) => (
            <span className="glyph" style={timing(line, Math.round(n++ * beat))} key={i}>
              {letter}
            </span>
          ))}
          {w < words.length - 1 ? '\u00a0' : null}
        </span>
      ))}
    </span>
  );
}

export function Cascade({ text }: { text: string }) {
  return (
    <>
      {text.split(' ').map((word, i) => (
        <span key={i} className="copy-word" style={timing(0, Math.min(540, i * 14))}>
          {word}{' '}
        </span>
      ))}
    </>
  );
}

export const narrowScreen = matchMedia(
  '(max-width:740px), (max-width:1024px) and (orientation:portrait)',
);
function subscribe(onChange: () => void) {
  narrowScreen.addEventListener('change', onChange);
  return () => narrowScreen.removeEventListener('change', onChange);
}
export function Lines({ wide, narrow }: { wide: string[]; narrow: string[] }) {
  const phone = useSyncExternalStore(subscribe, () => narrowScreen.matches);
  return (
    <>
      {(phone ? narrow : wide).map((line, i) => (
        <Kinetic key={line} text={line} line={i} />
      ))}
    </>
  );
}
