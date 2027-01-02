// Match the main studio's theme choice, without running its full-page loader.
(() => {
  const root = document.documentElement;
  const key = 'pa-theme';
  const apply = theme => {
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#EFEBE3' : '#0C0D10');
    document.querySelectorAll('[data-commerce-theme-toggle]').forEach(button => {
      const light = theme === 'light';
      button.setAttribute('aria-pressed', String(light));
      button.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
      button.title = light ? 'Switch to dark mode' : 'Switch to light mode';
    });
  };
  let initial = 'dark';
  try { const saved = localStorage.getItem(key); if (saved === 'light' || saved === 'dark') initial = saved; } catch {}
  apply(initial);
  document.addEventListener('DOMContentLoaded', () => {
    apply(root.dataset.theme);
    document.querySelectorAll('[data-commerce-theme-toggle]').forEach(button => {
      button.addEventListener('click', () => {
        const theme = root.dataset.theme === 'light' ? 'dark' : 'light';
        apply(theme);
        try { localStorage.setItem(key, theme); } catch {}
      });
    });
  });
  window.addEventListener('storage', event => {
    if (event.key === key && ['light', 'dark'].includes(event.newValue)) apply(event.newValue);
  });
})();
