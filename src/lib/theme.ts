import type { Theme } from './types';

const COLORS = { light: '#f2f4f8', dark: '#000000' };

/** Apply the chosen theme to <html> and keep the browser bar color in step. */
export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const scheme = meta.dataset.scheme as 'light' | 'dark';
    if (theme === 'system') {
      meta.content = COLORS[scheme];
      meta.media = `(prefers-color-scheme: ${scheme})`;
    } else {
      meta.content = COLORS[theme];
      meta.removeAttribute('media');
    }
  }
}
