import { Kinetic } from './Kinetic';
import { ArrowRight, ArrowUp, ArrowUpRight } from 'lucide-react';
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
export function FooterSection({
  onContact,
  onAbout,
}: {
  onContact: () => void;
  onAbout: () => void;
}) {
  return (
    <footer id="contact">
      <div className="footer-sheet">
        <div className="foot-cols rise">
          <div>
            <p>{PROFILE.fullName}</p>
            {PROFILE.locationLines.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </div>
          <div>
            <Socials />
            <p>
              General enquiries
              <br />
              <a href={'mailto:' + PROFILE.emails.general}>
                {PROFILE.emails.general.split('@')[0]}
                <wbr />@{PROFILE.emails.general.split('@')[1]}
              </a>
            </p>
            <p>{PROFILE.availability}</p>
          </div>
          <div className="write">
            <h2>
              <Kinetic text="Available for" />
              <Kinetic text="indie collaborations" line={1} />
            </h2>
            <button onClick={onContact}>
              Get in touch <ArrowRight strokeWidth={1.5} />
            </button>
          </div>
        </div>
        <div className="foot-bottom rise">
          <span>
            © {new Date().getFullYear()} {PROFILE.fullName}
          </span>
          <span>Built with Three.js</span>
          <a href="#top" aria-label="Back to top" className="back">
            <ArrowUp strokeWidth={1.7} />
          </a>
        </div>
      </div>
      <button className="next-page" onClick={onAbout}>
        <span className="micro">
          More about
          <br />
          my work
        </span>
        <span className="next-name rise">
          <Kinetic text="About me" />
        </span>
        <span className="micro next-arrow">
          Back to story <i />
          <ArrowRight strokeWidth={1.4} />
        </span>
        <span className="ticks" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
      </button>
    </footer>
  );
}
