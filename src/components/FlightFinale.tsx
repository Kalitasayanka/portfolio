import { useRef, useEffect } from 'react';
import { PROFILE } from '../data/portfolio';
import { Kinetic } from './Kinetic';
import { DieCutStickers, type DieCutStickersHandle } from './DieCutStickers';
import './journey.css';

export function FlightFinale({ visible = false }: { visible?: boolean }) {
  return (
    <div className={visible ? 'journey-finale printing' : 'journey-finale'}>
      <p className="micro">{PROFILE.journey.finalSmall}</p>
      <h2>
        {PROFILE.journey.finalBig.map((line, i) => (
          <Kinetic text={line} key={line} line={i} />
        ))}
      </h2>
      <a className="flight-continue" href="#contact">
        ↓ &nbsp; Get in touch &nbsp; ↓
      </a>
    </div>
  );
}
export function OrbitFallback() {
  const stickers = useRef<DieCutStickersHandle>(null);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const draw = (now: number) => {
      stickers.current?.update(1, now / 1000);
      frame = requestAnimationFrame(draw);
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(draw);
    });
    observer.observe(stage.current!);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div className="orbit-fallback" ref={stage}>
      <DieCutStickers ref={stickers} />
      <FlightFinale visible />
    </div>
  );
}
