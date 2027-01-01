(() => {
  'use strict';
  const script = document.currentScript;
  const base = script.dataset.page;
  const sections = JSON.parse(script.dataset.sections);
  const normalize = path => path.replace(/\/index(?:\.html)?$/, '').replace(/\.html$/, '').replace(/\/+$/, '') || '/';
  const page = normalize(base);
  const targets = new Map(Object.entries(sections).map(([id,path]) => [normalize(path),id]));
  const known = () => targets.has(normalize(location.pathname)) || normalize(location.pathname) === page;
  const announce = () => window.dispatchEvent(new Event('bam-sectionchange'));
  function focusSection(id, smooth = false) {
    const target = document.getElementById(id);
    if (!target || target.hidden) return;
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'start',behavior:smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant'});
  }
  function sync() {
    if (!known()) return;
    const hash = location.hash.slice(1);
    if (Object.hasOwn(sections,hash)) {
      const dest = sections[hash] + location.search;
      history.replaceState(history.state,'',dest);
      focusSection(hash);
      announce();
      return;
    }
    if (!hash && normalize(location.pathname) !== page) {
      focusSection(targets.get(normalize(location.pathname)));
      announce();
    }
  }
  // Run after the existing page handlers (including the demo’s menus and forms).
  window.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
        link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const raw = link.getAttribute('href');
    if (raw === '#' && known()) {
      // Empty-fragment links historically scrolled to the top. Preserve that behavior without appending #.
      event.preventDefault();
      if (location.pathname + location.search + location.hash !== page + location.search) history.pushState(history.state,'',page + location.search);
      window.scrollTo({top:0,behavior:'instant'});
      announce();
      return;
    }
    if (/^#(?:main|main-content|content|skip|skip-link)$/.test(raw) && document.getElementById(raw.slice(1))) {
      event.preventDefault();
      focusSection(raw.slice(1));
      return;
    }
    const url = new URL(link.href,location.href);
    const id = targets.get(normalize(url.pathname));
    if (url.origin !== location.origin || !id || url.hash || !document.getElementById(id) || !known()) return;
    event.preventDefault();
    const next = normalize(url.pathname) + (url.search || location.search);
    if (next !== location.pathname + location.search + location.hash) history.pushState(history.state,'',next);
    focusSection(id,true);
    announce();
  });
  window.addEventListener('popstate', () => {
    if (normalize(location.pathname) === page && !location.hash) {
      window.scrollTo({top:0,behavior:'instant'});
      announce();
    } else sync();
  });
  window.addEventListener('hashchange', sync);
  if (document.readyState === 'complete') sync();
  else window.addEventListener('load',sync,{once:true});
})();
