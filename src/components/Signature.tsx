import { PROFILE } from '../data/portfolio';

export function Signature({ motion }: { motion: boolean }) {
  return (
    <a href="#top" aria-label={PROFILE.fullName + ' home'} className="brand">
      <span className={motion ? 'signature-flight' : undefined}>{PROFILE.fullName}</span>
    </a>
  );
}
