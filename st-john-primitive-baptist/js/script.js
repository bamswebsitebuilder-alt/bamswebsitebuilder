(() => {
  'use strict';
  const root = document.documentElement;
  const masthead = document.querySelector('.site-masthead');
  if (masthead) {
    const measureMasthead = () => root.style.setProperty('--masthead-height', `${Math.ceil(masthead.getBoundingClientRect().height)}px`);
    measureMasthead();
    if ('ResizeObserver' in window) new ResizeObserver(measureMasthead).observe(masthead);
    else window.addEventListener('resize', measureMasthead, {passive: true});
  }
  const menu = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#main-nav');
  if (menu && nav) {
    const close = (focus = false) => {
      nav.classList.remove('is-open');
      menu.setAttribute('aria-expanded', 'false');
      if (focus) menu.focus();
    };
    menu.addEventListener('click', () => {
      const open = menu.getAttribute('aria-expanded') !== 'true';
      menu.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
    });
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => close()));
    document.addEventListener('click', event => {
      if (!event.target.closest('.site-header')) close();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && nav.classList.contains('is-open') && !nav.querySelector('.dropdown-toggle[aria-expanded="true"]')) close(true);
    });
    window.matchMedia('(min-width: 1101px)').addEventListener('change', () => close());
    root.classList.add('nav-ready');
  }

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const video = document.querySelector('#hero-video');
  const toggle = document.querySelector('#video-toggle');
  if (video && toggle) {
    const update = () => {
      toggle.textContent = video.paused ? 'Play video' : 'Pause video';
      toggle.setAttribute('aria-label', video.paused ? 'Play background video' : 'Pause background video');
    };
    video.addEventListener('play', update);
    video.addEventListener('pause', update);
    toggle.addEventListener('click', async () => {
      if (!video.paused) video.pause();
      else try { await video.play(); } catch { toggle.textContent = 'Video unavailable'; }
    });
    if (motion.matches) { video.autoplay = false; video.pause(); }
    motion.addEventListener('change', event => { if (event.matches) video.pause(); });
    update();
  }

  const dialog = document.querySelector('#film-dialog');
  const film = document.querySelector('#welcome-video');
  const openFilm = document.querySelector('#open-film');
  const closeFilm = document.querySelector('#close-film');
  if (dialog && film && openFilm && closeFilm) {
    openFilm.addEventListener('click', async () => {
      dialog.showModal();
      try { await film.play(); } catch { /* Native controls are available. */ }
    });
    closeFilm.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { film.pause(); openFilm.focus(); });
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
  }

  const load = document.querySelector('#load-facebook');
  const feed = document.querySelector('#facebook-feed');
  if (load && feed) load.addEventListener('click', () => {
    const frame = document.createElement('iframe');
    const params = new URLSearchParams({href:'https://www.facebook.com/StJohnPrimitiveBaptistChurch',tabs:'timeline',width:'340',height:'380',small_header:'true',adapt_container_width:'true',hide_cover:'false',show_facepile:'false'});
    frame.src = `https://www.facebook.com/plugins/page.php?${params}`;
    frame.title = 'Saint John Primitive Baptist Church Facebook feed';
    frame.loading = 'lazy';
    frame.allow = 'encrypted-media; picture-in-picture';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    feed.replaceChildren(frame);
  });

  const sections = document.querySelectorAll('.reveal');
  let observer;
  const showAll = () => {
    sections.forEach(section => section.classList.add('visible'));
    if (observer) observer.disconnect();
  };
  if ('IntersectionObserver' in window && !motion.matches) {
    observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, {threshold: .08});
    sections.forEach(section => observer.observe(section));
    root.classList.add('js');
  } else showAll();
  motion.addEventListener('change', event => { if (event.matches) showAll(); });
  const year = document.querySelector('#year');
  if (year) year.textContent = new Date().getFullYear();
})();

/* Section navigation without visible hashtags. */
(() => {
  'use strict';
  const key = 'st-john-scroll-target';
  const normalize = pathname => pathname.replace(/\/+$/, '') || '/';
  function scrollToSection(id) {
    const target = document.getElementById(id);
    if (!target) return;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      target.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'});
      if (!target.hasAttribute('tabindex')) {
        target.setAttribute('tabindex', '-1');
        target.addEventListener('blur', () => target.removeAttribute('tabindex'), {once:true});
      }
      target.focus({preventScroll:true});
    }));
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-scroll-target]');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank') return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin) return;
    const id = link.dataset.scrollTarget;
    if (normalize(url.pathname) === normalize(location.pathname)) {
      if (!document.getElementById(id)) return;
      event.preventDefault();
      history.replaceState(null, '', location.pathname + location.search);
      scrollToSection(id);
    } else {
      try { sessionStorage.setItem(key, JSON.stringify({path:normalize(url.pathname),id})); } catch {}
    }
  });
  let initial = location.hash.slice(1);
  if (initial) {
    try { initial = decodeURIComponent(initial); } catch { initial = ''; }
    history.replaceState(null, '', location.pathname + location.search);
  }
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
    sessionStorage.removeItem(key);
    if (saved && saved.path === normalize(location.pathname)) initial = saved.id;
  } catch {}
  if (initial) scrollToSection(initial);
})();
