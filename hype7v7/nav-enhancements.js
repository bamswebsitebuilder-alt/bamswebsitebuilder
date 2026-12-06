(() => {
  'use strict';
  const nav = document.getElementById('hype-navigation');
  const toggle = document.querySelector('.hype-menu-button');
  if (!nav || !toggle) return;
  const normalize = p => p.replace(/\/+$/, '') || '/';
  nav.querySelectorAll('a[href]').forEach(a => {
    const url = new URL(a.href, location.href);
    if (url.origin === location.origin && normalize(url.pathname) === normalize(location.pathname)) {
      a.setAttribute('aria-current', 'page');
    }
  });
  const setOpen = open => {
    nav.classList.toggle('hype-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('pointerdown', e => {
    if (!nav.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('hype-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  window.addEventListener('resize', () => { if (innerWidth > 900) setOpen(false); });
})();
