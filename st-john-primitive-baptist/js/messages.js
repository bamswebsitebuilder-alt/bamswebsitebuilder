(() => {
  'use strict';
  const controls = document.querySelector('#platform-controls');
  const buttons = [...document.querySelectorAll('[data-platform]')];
  const panels = [...document.querySelectorAll('.platform-panel')];
  if (controls && buttons.length && panels.length) {
    const select = platform => {
      buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.platform === platform)));
      panels.forEach(panel => { panel.hidden = panel.id !== `${platform}-panel`; });
    };
    buttons.forEach(button => button.addEventListener('click', () => select(button.dataset.platform)));
    select('facebook');
    controls.hidden = false;
  }
  const load = document.querySelector('#load-message-videos');
  const feed = document.querySelector('#messages-feed');
  if (load && feed) {
    load.hidden = false;
    load.addEventListener('click', () => {
      const frame = document.createElement('iframe');
      const width = Math.max(180, Math.min(500, Math.floor(feed.clientWidth)));
      const params = new URLSearchParams({href:'https://www.facebook.com/StJohnPrimitiveBaptistChurch',tabs:'videos',width:String(width),height:'480',small_header:'true',adapt_container_width:'true',hide_cover:'false',show_facepile:'false'});
      frame.src = `https://www.facebook.com/plugins/page.php?${params}`;
      frame.title = 'St. John Primitive Baptist Church Facebook videos';
      frame.loading = 'lazy';
      frame.allow = 'encrypted-media; picture-in-picture; fullscreen';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      feed.replaceChildren(frame);
      feed.classList.add('is-loaded');
    });
  }
  // Keep the footer current even if this page stays open over New Year.
  let yearTimer;
  function updateYear() {
    clearTimeout(yearTimer);
    const now = new Date();
    document.querySelectorAll('[data-current-year],#year').forEach(el => { el.textContent = String(now.getFullYear()); });
    const nextYear = new Date(now.getFullYear() + 1, 0, 1, 0, 0, 1);
    yearTimer = setTimeout(updateYear, Math.max(1000, Math.min(nextYear - now, 86400000)));
  }
  updateYear();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) updateYear(); });
  window.addEventListener('pageshow', updateYear);
})();
