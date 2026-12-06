(() => {
  'use strict';
  const groups = [...document.querySelectorAll('.nav-dropdown')];
  const desktop = matchMedia('(min-width:1101px)');
  function expand(group, open) {
    group.querySelector('.dropdown-toggle').setAttribute('aria-expanded', String(open));
    group.querySelector('.nav-submenu').hidden = !open;
  }
  function closeOthers(current) { groups.forEach(group => { if (group !== current) expand(group, false); }); }
  groups.forEach(group => {
    const button = group.querySelector('.dropdown-toggle');
    button.addEventListener('click', () => {
      const open = button.getAttribute('aria-expanded') !== 'true';
      closeOthers(group); expand(group, open);
    });
    button.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown') { event.preventDefault(); expand(group, true); group.querySelector('.nav-submenu a').focus(); }
    });
    group.querySelectorAll('.nav-submenu a').forEach(link => link.addEventListener('click', () => closeOthers(null)));
  });
  document.addEventListener('click', event => { if (!event.target.closest('.nav-dropdown')) closeOthers(null); });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const open = groups.find(group => group.querySelector('.dropdown-toggle').getAttribute('aria-expanded') === 'true');
    if (open) { expand(open, false); open.querySelector('.dropdown-toggle').focus(); }
  });
  desktop.addEventListener('change', () => closeOthers(null));

  const feeds = [...document.querySelectorAll('[data-facebook-feed]')].map(container => ({container, frame:container.querySelector('iframe'), engaged:false, refreshedAt:Date.now()}));
  function fitFeed(feed) {
    const width = Math.max(180, Math.min(500, Math.floor(feed.container.getBoundingClientRect().width)));
    const url = new URL(feed.frame.src);
    if (Number(url.searchParams.get('width')) !== width && !feed.engaged) {
      url.searchParams.set('width', String(width));
      feed.frame.src = url.href;
      feed.refreshedAt = Date.now();
    }
  }
  feeds.forEach(feed => {
    fitFeed(feed);
    if ('ResizeObserver' in window) new ResizeObserver(() => fitFeed(feed)).observe(feed.container);
  });
  window.addEventListener('blur', () => {
    setTimeout(() => feeds.forEach(feed => { if (document.activeElement === feed.frame) feed.engaged = true; }), 0);
  });
  function refreshFeed(feed) {
    feed.frame.src = feed.frame.src;
    feed.refreshedAt = Date.now();
  }
  document.querySelectorAll('[data-refresh-facebook]').forEach(button => button.addEventListener('click', () => {
    const feed = feeds.find(item => button.closest('.broadcast-main')?.contains(item.container));
    if (feed) { feed.engaged = false; refreshFeed(feed); }
  }));
  // Refresh the public timeline without interrupting a visitor's video playback.
  function refreshUnattendedFeeds() {
    if (document.hidden) return;
    const serviceWindow = window.StJohnWorshipSchedule?.nextSundayService(new Date()).scheduledWindow;
    const interval = serviceWindow ? 60000 : 300000;
    feeds.forEach(feed => {
      if (!feed.engaged && Date.now() - feed.refreshedAt >= interval) refreshFeed(feed);
    });
  }
  setInterval(refreshUnattendedFeeds, 60000);
  const countdowns = [...document.querySelectorAll('[data-worship-countdown]')];
  function update() {
    const now = new Date();
    document.querySelectorAll('#year, [data-current-year]').forEach(element => { element.textContent = String(now.getFullYear()); });
    if (!countdowns.length || !window.StJohnWorshipSchedule) return;
    const {start, scheduledWindow} = window.StJohnWorshipSchedule.nextSundayService(now);
    const total = Math.max(0, Math.floor((start - now.getTime()) / 1000));
    const values = {days:Math.floor(total / 86400), hours:Math.floor(total % 86400 / 3600), minutes:Math.floor(total % 3600 / 60), seconds:total % 60};
    countdowns.forEach(container => {
      const label = container.querySelector('[data-countdown-label]');
      if (label) label.textContent = scheduledWindow ? 'Sunday worship · scheduled now' : 'Sunday worship in';
      const digits = container.querySelector('[data-countdown-values]');
      if (digits) digits.hidden = scheduledWindow;
      for (const [key, value] of Object.entries(values)) container.querySelector(`[data-countdown-${key}]`).textContent = String(value).padStart(2, '0');
      container.querySelector('[data-countdown-date]').textContent = new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York', weekday:'long', month:'long', day:'numeric', hour:'numeric', minute:'2-digit', timeZoneName:'short'}).format(new Date(start));
      const status = container.querySelector('[data-countdown-status]');
      const message = scheduledWindow ? 'Sunday worship is scheduled now. Check Facebook for the current broadcast.' : 'Counting down to the next scheduled Sunday service.';
      if (status.textContent !== message) status.textContent = message;
    });
  }
  update();
  setInterval(update, countdowns.length ? 1000 : 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { update(); refreshUnattendedFeeds(); } });
})();
