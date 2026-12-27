import { WaveText } from './Motion';
import { ArrowUp, ArrowUpRight } from 'lucide-react';
import { PROFILE } from '../data/portfolio';

export function Socials() {
  return (
    <div className="socials">
      {PROFILE.socials.map((s) => (
        <a key={s.label} href={s.href} target="_blank" rel="noreferrer">
          {s.label} <ArrowUpRight className="arrow-icon arrow-out" size={15} />
        </a>
      ))}
    </div>
  );
}
export function FooterSection({ onContact }: { onContact: () => void }) {
  return (
    <footer id="contact">
      <div className="foot-head">
        <button onClick={onContact}>
          <WaveText text="Get in touch" />{' '}
          <ArrowUpRight className="arrow-icon arrow-out" strokeWidth={1.35} />
        </button>
        <a href="#top" aria-label="Back to top" className="back">
          <ArrowUp className="arrow-icon arrow-up" size={25} />
        </a>
      </div>
      <div className="foot-cols">
        <div>
          <p className="small">Based in India</p>
          {PROFILE.locationLines[0]}
        </div>
        <div>
          <p className="small">General enquiries</p>
          <a href={'mailto:' + PROFILE.emails.general}>{PROFILE.emails.general}</a>
        </div>
        {PROFILE.emails.collabs !== PROFILE.emails.general ? (
          <div>
            <p className="small">Collaborations</p>
            <a href={'mailto:' + PROFILE.emails.collabs}>{PROFILE.emails.collabs}</a>
          </div>
        ) : (
          <div>
            <p className="small">Available for</p>Indie collaborations &amp; internships
          </div>
        )}
      </div>
      <div className="foot-bottom">
        <span>
          © {new Date().getFullYear()} {PROFILE.fullName}
        </span>
        <Socials />
      </div>
    </footer>
  );
}
