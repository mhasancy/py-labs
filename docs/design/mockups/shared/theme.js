// Theme for the R1 mockups: dark by default (as the app), light on a click or with ?theme=light.
// The choice is made on load or by a click, never by scrolling.
(() => {
  const root = document.documentElement;
  const q = new URLSearchParams(location.search).get('theme');
  const saved = (() => { try { return localStorage.getItem('r1-theme-' + (root.dataset.direction || 'x')); } catch { return null; } })();
  const theme = q === 'light' || q === 'dark' ? q : saved || root.dataset.defaultTheme || 'dark';
  root.dataset.theme = theme;
  const label = () => (root.dataset.theme === 'light' ? 'Dark theme' : 'Light theme');
  addEventListener('DOMContentLoaded', () => {
    for (const b of document.querySelectorAll('[data-theme-toggle]')) {
      b.textContent = label();
      b.addEventListener('click', () => {
        root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
        try { localStorage.setItem('r1-theme-' + (root.dataset.direction || 'x'), root.dataset.theme); } catch {}
        for (const x of document.querySelectorAll('[data-theme-toggle]')) x.textContent = label();
      });
    }
  });
})();
