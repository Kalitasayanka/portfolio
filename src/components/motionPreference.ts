// A preview link can request a mode without changing the visitor's saved setting.
const system = matchMedia('(prefers-reduced-motion: reduce)');
const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
export type Mode = 'auto' | 'full' | 'reduce';
const key = 'portfolio-motion';
function initialMode(): Mode {
  let mode = new URLSearchParams(location.search).get('motion');
  try {
    mode ??= localStorage.getItem(key);
  } catch {
    /* Storage can be blocked. */
  }
  if (mode === 'auto' || mode === 'full' || mode === 'reduce') return mode;
  return local ? 'full' : 'auto';
}
export let mode = initialMode();
export const reducedMotion = Object.assign(new EventTarget(), { matches: false });
function sync() {
  const reduced = mode === 'auto' ? system.matches : mode === 'reduce';
  document.documentElement.dataset.motion = reduced ? 'reduce' : 'full';
  if (reduced === reducedMotion.matches) return;
  reducedMotion.matches = reduced;
  reducedMotion.dispatchEvent(new Event('change'));
}
system.addEventListener('change', sync);
sync();
export function chooseMotion(value: Mode) {
  mode = value;
  try {
    localStorage.setItem(key, mode);
  } catch {
    /* Keep the choice in memory. */
  }
  const url = new URL(location.href);
  url.searchParams.delete('motion');
  if (location.href !== url.href) history.replaceState(history.state, '', url);
  sync();
}
