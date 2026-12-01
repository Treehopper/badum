/** Colour themes: `data-theme` on <html> picks the tokens in app.css. 'neon' is the default; 'auto' follows the
    device (light or dark).
    The choice is mirrored to localStorage so index.html can set it before the first paint. */
import type { Settings } from './types';

export type Theme = Settings['theme'];
const dark = () => matchMedia('(prefers-color-scheme: dark)');
let current: Theme = 'neon';
let listening = false;

/** Safari tints its bars and the strip outside a home-screen app from theme-color: keep it on the page's background. */
function syncThemeColor() {
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  if (bg) for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) m.content = bg;
}

export function applyTheme(theme: Theme | undefined) {
  current = theme ?? 'neon';
  const resolved = current === 'auto' ? (dark().matches ? 'dark' : 'light') : current;
  document.documentElement.dataset.theme = resolved;
  syncThemeColor();
  try { localStorage.setItem('lp:theme', current); } catch { /* private mode: the first paint is neon */ }
  if (!listening) {
    listening = true;
    dark().addEventListener('change', () => { if (current === 'auto') applyTheme('auto'); });
  }
}
