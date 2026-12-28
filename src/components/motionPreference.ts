document.documentElement.dataset.motion = 'full';
try {
  localStorage.removeItem('portfolio-motion');
} catch {
  /* Storage can be blocked. */
}
export const reducedMotion = Object.assign(new EventTarget(), { matches: false });
