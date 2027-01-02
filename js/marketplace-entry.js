// The existing Worker remains the fallback until the branded site is served by it.
(async () => {
  const paths = new Set(['/templates/', '/dashboard/']);
  const links = [...document.querySelectorAll('[data-marketplace-link]')];
  if (!links.length) return;
  try {
    const response = await fetch('/api/health', {
      credentials: 'omit', cache: 'no-store', redirect: 'error',
      headers: { Accept: 'application/json' }
    });
    if (!response.ok || !(response.headers.get('Content-Type') || '').includes('application/json')) return;
    const status = await response.json();
    if (!(status.ok === true && status.database === true && status.storage === true)) return;
    for (const link of links) {
      const path = link.dataset.marketplaceLink;
      if (paths.has(path)) link.setAttribute('href', path);
    }
  } catch {
    // GitHub Pages, slow network, or unavailable API: keep the existing Worker destination.
  }
})();
