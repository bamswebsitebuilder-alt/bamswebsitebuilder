(() => {
  'use strict';
  const spanish = document.documentElement.lang.toLowerCase().startsWith('es');
  const page = (location.pathname.replace(/\/$/, '').split('/').pop() || 'home').replace(/\.html$/, '');

  document.querySelectorAll('.desktop-navigation a, .mobile-navigation a').forEach((link) => {
    const isAbout = page === 'about' && link.dataset.page === 'about';
    if (isAbout) {
      link.classList.add('active');
      link.setAttribute('aria-current', 'page');
    }
  });

  const main = document.querySelector('main') || document.querySelector('section');
  if (main && !main.id) main.id = 'main-content';
  if (main && !document.querySelector('.skip-link, .site-skip-link, a[href="#main-content"]')) {
    const skip = document.createElement('a');
    skip.className = 'site-skip-link';
    skip.href = '#' + main.id;
    skip.textContent = spanish ? 'Saltar al contenido principal' : 'Skip to main content';
    document.body.prepend(skip);
  }
  document.querySelectorAll('img:not([loading])').forEach((img, i) => {
    if (i > 0) img.loading = 'lazy';
    img.decoding = 'async';
  });
  document.querySelectorAll('.bam-social-links').forEach((socialLinks) => {
    if (socialLinks.querySelector('a[href="https://x.com/bamswebsite"]')) return;
    const xLink = document.createElement('a');
    xLink.href = 'https://x.com/bamswebsite';
    xLink.target = '_blank';
    xLink.rel = 'noopener noreferrer';
    xLink.setAttribute('aria-label', "BAM's Website Builder on X");
    xLink.textContent = 'X';
    socialLinks.append(xLink);
  });
  document.querySelectorAll('[data-current-year], .current-year').forEach(el => el.textContent = new Date().getFullYear());
})();

// Share the footer updater without depending on the host site's layout or analytics.
(() => {
  if (document.getElementById('bam-copyright-year-script')) return;
  const script = document.createElement('script');
  script.id = 'bam-copyright-year-script';
  script.src = '/js/copyright-year.js';
  document.head.append(script);
})();
