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
    group.addEventListener('focusout', () => { requestAnimationFrame(() => { if (!group.contains(document.activeElement)) expand(group, false); }); });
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

  const feeds = [...document.querySelectorAll('[data-facebook-feed]')].map(container => ({container, frame:container.querySelector('iframe'), engaged:false, mode:'timeline', videoId:null}));
  function fitFeed(feed) {
    if (feed.mode !== 'timeline') return;
    const width = Math.max(180, Math.min(500, Math.floor(feed.container.getBoundingClientRect().width)));
    const url = new URL(feed.frame.src);
    if (Number(url.searchParams.get('width')) !== width && !feed.engaged) {
      url.searchParams.set('width', String(width));
      feed.frame.src = url.href;
    }
  }
  feeds.forEach(feed => {
    fitFeed(feed);
    if ('ResizeObserver' in window) new ResizeObserver(() => fitFeed(feed)).observe(feed.container);
  });
  window.addEventListener('blur', () => {
    setTimeout(() => feeds.forEach(feed => { if (document.activeElement === feed.frame) feed.engaged = true; }), 0);
  });
  document.querySelectorAll('[data-refresh-facebook]').forEach(button => button.addEventListener('click', () => {
    const feed = feeds.find(item => button.closest('.broadcast-main')?.contains(item.container));
    if (feed) { feed.engaged = false; if (feed.mode === 'video') checkLiveBroadcast(); else feed.frame.src = feed.frame.src; }
  }));
  // Refresh unattended feeds, but never reset a frame the visitor has interacted with.
  let refreshMinutes = 0;
  setInterval(() => {
    refreshMinutes++;
    if (document.hidden) return;
    const serviceWindow = window.StJohnWorshipSchedule?.nextSundayService(new Date()).scheduledWindow;
    if (serviceWindow || refreshMinutes % 5 === 0) feeds.forEach(feed => { if (!feed.engaged && feed.mode === 'timeline') feed.frame.src = feed.frame.src; });
  }, 60000);
  const liveFeed = feeds.find(feed => feed.container.dataset.facebookFeed === 'home');
  let liveCheckPending = false;
  async function checkLiveBroadcast() {
    if (!liveFeed || liveCheckPending || document.hidden) return;
    liveCheckPending = true;
    try {
      const endpoint = location.protocol === 'file:' ? 'https://bamswebsitebuilder.com/api/saint-john-live' : '/api/saint-john-live';
      const response = await fetch(endpoint, {signal:AbortSignal.timeout(15000)});
      if (!response.ok) throw new Error('Broadcast could not be checked');
      const data = await response.json();
      if (!data.connected || !data.video || !['live','replay'].includes(data.state)) {
        const label = liveFeed.container.parentElement.querySelector('[data-live-video-status]');
        if (label) label.textContent = 'Facebook worship. Use the current-live button to check broadcast availability.';
        return;
      }
      const video = data.video;
      const embed = new URL(video.embedUrl);
      if (embed.hostname !== 'www.facebook.com' || embed.pathname !== '/plugins/video.php' || !/^\d{5,30}$/.test(video.id)) return;
      if (liveFeed.videoId !== video.id) {
        const frame = document.createElement('iframe');
        frame.src = embed.href;
        frame.title = video.title || 'Saint John Facebook worship';
        frame.allow = 'autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen';
        frame.allowFullscreen = true;
        frame.referrerPolicy = 'strict-origin-when-cross-origin';
        liveFeed.container.replaceChildren(frame);
        liveFeed.container.dataset.mode = 'video';
        liveFeed.frame = frame; liveFeed.mode = 'video'; liveFeed.videoId = video.id;
      }
      let label = liveFeed.container.parentElement.querySelector('[data-live-video-status]');
      if (!label) {
        label = document.createElement('p'); label.dataset.liveVideoStatus = ''; label.setAttribute('role','status');
        liveFeed.container.after(label);
      }
      label.textContent = data.state === 'live' ? 'Live now — Saint John. Use the player controls to turn on sound.' : 'Latest Facebook service. New live broadcasts will appear here automatically.';
    } catch {
      const label = liveFeed.container.parentElement.querySelector('[data-live-video-status]');
      if (label) label.textContent = 'Facebook worship. Use the current-live button to check broadcast availability.';
      // The public timeline and current-live link remain available if the Page connection expires.
    } finally { liveCheckPending = false; }
  }
  checkLiveBroadcast();
  if (liveFeed) setInterval(checkLiveBroadcast, 60000);
  const countdowns = [...document.querySelectorAll('[data-worship-countdown]')];
  function update() {
    const now = new Date();
    document.querySelectorAll('#year, [data-current-year]').forEach(element => { element.textContent = String(now.getFullYear()); });
    if (!countdowns.length || !window.StJohnWorshipSchedule) return;
    const {start, scheduledWindow} = window.StJohnWorshipSchedule.nextSundayService(now);
    const total = Math.max(0, Math.floor((start - now.getTime()) / 1000));
    const values = {days:Math.floor(total / 86400), hours:Math.floor(total % 86400 / 3600), minutes:Math.floor(total % 3600 / 60), seconds:total % 60};
    countdowns.forEach(container => {
      for (const [key, value] of Object.entries(values)) container.querySelector(`[data-countdown-${key}]`).textContent = String(value).padStart(2, '0');
      container.querySelector('[data-countdown-date]').textContent = new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York', weekday:'long', month:'long', day:'numeric', hour:'numeric', minute:'2-digit', timeZoneName:'short'}).format(new Date(start));
      const status = container.querySelector('[data-countdown-status]');
      const message = scheduledWindow ? 'Sunday worship is scheduled now. Check Facebook for the current broadcast.' : 'Counting down to the next scheduled Sunday service.';
      if (status.textContent !== message) status.textContent = message;
    });
  }
  update();
  setInterval(update, countdowns.length ? 1000 : 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { update(); checkLiveBroadcast(); } });
})();
