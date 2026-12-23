/* Apply the saved appearance before page styles render. Default to dark. */
(() => {
  let theme = 'dark';
  try {
    if (localStorage.getItem('bam-theme') === 'light') theme = 'light';
  } catch {
    // Use the default when browser storage is unavailable.
  }

  const applyTheme = (theme) => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    let browserColor = document.querySelector('meta[name="theme-color"]');
    if (!browserColor) {
      browserColor = document.createElement('meta');
      browserColor.name = 'theme-color';
      document.head.append(browserColor);
    }
    browserColor.content = theme === 'light' ? '#ffffff' : '#090909';
  };
  window.bamApplyTheme = applyTheme;
  applyTheme(theme);
})();

/* Metricool website analytics: load once without blocking page rendering. */
(() => {
  if (/^(?:\/es)?\/(?:admin(?:\/|$)|admin-dashboard(?:\.html)?(?:\/|$))/.test(location.pathname)) return;
  if (window.__bamMetricoolLoaded) return;
  window.__bamMetricoolLoaded = true;
  const tracker = document.createElement('script');
  tracker.src = 'https://tracker.metricool.com/resources/be.js';
  tracker.async = true;
  tracker.onload = () => {
    if (window.beTracker && typeof window.beTracker.t === 'function') {
      window.beTracker.t({ hash: '16d50785686d47a87829e526c5d592ab' });
    }
  };
  document.head.appendChild(tracker);
})();

// Share the footer updater without depending on the host site's layout or analytics.
(() => {
  if (document.getElementById('bam-copyright-year-script')) return;
  const script = document.createElement('script');
  script.id = 'bam-copyright-year-script';
  script.src = '/js/copyright-year.js';
  document.head.append(script);
})();


/* Home-screen web apps have no browser Back button. Keep this out of normal tabs. */
(() => {
  if (window.top !== window || !(navigator.standalone === true ||
      window.matchMedia('(display-mode: standalone)').matches)) return;

  const path = location.pathname.replace(/\/$/, '');
  const language = document.documentElement.lang.toLowerCase();
  const spanish = /^es(?:-|$)/.test(language) || /^\/es(?:\/|$)/.test(path);
  const home = spanish ? '/es/' : '/';
  const onHome = ['', '/index.html', '/es', '/es/index.html'].includes(path);
  const isLocal = (url) => {
    try { return new URL(url).origin === location.origin; }
    catch { return false; }
  };
  const canGoBack = () => {
    const nav = window.navigation;
    if (typeof nav?.entries === 'function' && nav.currentEntry?.index >= 0) {
      const previous = nav.entries()[nav.currentEntry.index - 1];
      return Boolean(nav.canGoBack && isLocal(previous?.url));
    }
    // Older iPhones don't expose session-history URLs. Only trust a site referrer.
    return history.length > 1 && isLocal(document.referrer);
  };

  const mount = () => {
    if (!document.body || document.getElementById('bam-app-back-bar')) return;
    const style = document.createElement('style');
    style.textContent = `
      #bam-app-back-bar {
        background: #111; color: #fff; border-bottom: 1px solid #555;
        padding: 4px max(12px, env(safe-area-inset-right)) 4px max(12px, env(safe-area-inset-left));
        font: 600 1rem/1.2 system-ui, sans-serif; text-align: start;
      }
      #bam-app-back-bar a {
        display: inline-flex; align-items: center; gap: 8px; box-sizing: border-box;
        min-height: 44px; padding: 0 12px; border-radius: 8px;
        color: inherit; background: transparent; text-decoration: none;
        font: inherit;
      }
      #bam-app-back-bar a:hover { text-decoration: underline; }
      #bam-app-back-bar a:focus-visible { outline: 2px solid currentColor; outline-offset: -2px; }
      html[data-theme="light"] #bam-app-back-bar {
        color: #111; background: #fff; border-color: #777;
      }
    `;
    document.head.append(style);

    const row = document.createElement('div');
    row.id = 'bam-app-back-bar';
    const link = document.createElement('a');
    link.href = home;
    const arrow = document.createElement('span');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '←';
    const caption = document.createElement('span');
    const update = () => {
      const available = canGoBack();
      row.hidden = onHome && !available;
      caption.textContent = available ? (spanish ? 'Atrás' : 'Back') : (spanish ? 'Inicio' : 'Home');
    };
    update();
    link.append(arrow, caption);
    link.addEventListener('click', (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (canGoBack()) {
        event.preventDefault();
        history.back();
      }
    });
    row.append(link);
    const skip = Array.from(document.body.children).find((child) =>
      child.matches('a.site-skip-link, a.skip-link, a.skip-to-content'));
    if (skip) skip.after(row);
    else document.body.prepend(row);
    window.addEventListener('pageshow', update);
    window.addEventListener('popstate', update);
    window.navigation?.addEventListener('currententrychange', update);
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
