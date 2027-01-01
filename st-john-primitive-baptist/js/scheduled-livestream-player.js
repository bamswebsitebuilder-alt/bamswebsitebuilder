(() => {
  'use strict';
  const cards = Array.from(document.querySelectorAll('.upcoming-stream-card[data-event-start]'));
  const weekly = document.querySelector('[data-weekly-live]');
  if (!cards.length && !weekly) return;
  const configUrl = '/st-john-primitive-baptist/livestreams.json';
  const officialVideo = /^https:\/\/www\.facebook\.com\/StJohnPrimitiveBaptistChurch\/videos\/\d+\/$/;
  const mobilePlayer = window.matchMedia('(max-width: 767px), (pointer: coarse)');
  // Keep mobile playback inside the page where the Facebook player supports it.
  // The iframe's cross-origin video element is owned by Facebook, not this site.
  const inlinePermissions = "autoplay; encrypted-media; picture-in-picture; web-share; fullscreen 'none'";
  function restrictMobileFullscreen(iframe) {
    if (!mobilePlayer.matches) return;
    iframe.removeAttribute('allowfullscreen');
    iframe.setAttribute('allow', inlinePermissions);
  }
  // Apply the same mobile-only permission to the two recent Facebook replays.
  document.querySelectorAll('.hero-facebook-player iframe').forEach(restrictMobileFullscreen);
  let refreshing = false;
  let timer;
  let watchJumpPending = new URLSearchParams(location.search).get('watch') === 'live';
  function currentWorshipCard(requireVideo = false) {
    const now = Date.now();
    const current = cards.filter(card => !card.hidden &&
      now >= Date.parse(card.dataset.eventStart) && now < Date.parse(card.dataset.eventExpires))
      .sort((a, b) => Date.parse(b.dataset.eventStart) - Date.parse(a.dataset.eventStart));
    if (weekly && !weekly.hidden) current.push(weekly);
    const withVideo = current.find(card => card.querySelector('[data-event-player]')?.dataset.video);
    return withVideo || (!requireVideo ? current[0] : null);
  }
  function jumpToWorship() {
    if (!watchJumpPending) return;
    const card = currentWorshipCard();
    const section = document.getElementById('upcoming-livestreams');
    const video = card?.querySelector('[data-event-player]')?.dataset.video;
    // The countdown sits just above the embedded video on every device.
    const target = video ? (card.querySelector('[data-event-countdown]') || card.querySelector('h3') || card)
      : card || (section && !section.hidden ? section : document.getElementById('facebook-streams'));
    if (!target) return;
    watchJumpPending = false;
    const address = new URL(location.href);
    if (address.searchParams.get('watch') === 'live') {
      address.searchParams.delete('watch');
      history.replaceState(history.state, '', address.pathname + address.search + address.hash);
    }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      target.scrollIntoView({block:'start', behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    }));
  }
  window.addEventListener('stjohn:watch-live', event => {
    event.preventDefault();
    watchJumpPending = true;
    if (currentWorshipCard(true)) jumpToWorship();
    else refresh();
  });
  function clearPlayer(card) {
    const slot = card.querySelector('[data-event-player]');
    if (!slot?.dataset.video) return;
    card.classList.remove('has-live-player');
    slot.replaceChildren();
    slot.hidden = true;
    delete slot.dataset.video;
  }
  cards.forEach(card => card.addEventListener('stjohn:service-ended', () => clearPlayer(card)));
  const scheduled = cards.map(card => ({ card, id: card.querySelector('[data-event-link]').href.match(/^https:\/\/www\.facebook\.com\/events\/(\d+)\/$/)?.[1] }));
  function applyVideos(config) {
    const now = Date.now();
    let scheduledPlaying = false;
    for (const {card, id} of scheduled) {
      if (card.hidden || now >= Date.parse(card.dataset.eventExpires)) { clearPlayer(card); continue; }
      const eventLink = card.querySelector('[data-event-link]');
      if (now < Date.parse(card.dataset.eventStart)) continue;
      const url = id && config?.[id];
      if (typeof url !== 'string' || !officialVideo.test(url)) {
        eventLink.textContent = 'Open Facebook event to watch';
        continue;
      }
      render(card, url);
      scheduledPlaying = true;
    }
    if (!weekly) return;
    const start = Date.parse(config?.weeklyService?.scheduledStart);
    const url = config?.weeklyService?.videoUrl;
    const active = !scheduledPlaying && Number.isFinite(start) &&
      now >= start && now < start + 3 * 3600000 &&
      !window.StJohnWorshipSchedule?.isServiceComplete(start, now) &&
      typeof url === 'string' && officialVideo.test(url);
    weekly.hidden = !active;
    if (active) render(weekly, url);
    else if (weekly.querySelector('[data-event-player]').dataset.video) {
      const slot = weekly.querySelector('[data-event-player]');
      weekly.classList.remove('has-live-player');
      slot.replaceChildren();
      slot.hidden = true;
      delete slot.dataset.video;
    }
  }
  function render(card, url) {
    const slot = card.querySelector('[data-event-player]');
    const note = card.querySelector('[data-player-note]');
    if (slot.dataset.video === url) return;
    const title = card.querySelector('h3').textContent + ' — Facebook Live';
    const link = card.querySelector('[data-event-link]');
    link.href = url;
    link.textContent = 'Watch this service on Facebook';
    card.classList.add('has-live-player');
    slot.dataset.video = url;
    slot.hidden = false;
    // Use the same public embedded player on desktop and mobile. The live video
    // does not depend on the Facebook SDK loading or reporting XFBML readiness.
    const iframe = document.createElement('iframe');
    const width = mobilePlayer.matches ? Math.max(220, Math.min(560, Math.round(slot.clientWidth || 320))) : 560;
    const height = mobilePlayer.matches ? Math.round(width * 9 / 16) : 314;
    iframe.title = title;
    iframe.width = String(width);
    iframe.height = String(height);
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture; web-share; fullscreen';
    iframe.allowFullscreen = true;
    restrictMobileFullscreen(iframe);
    iframe.src = 'https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(url) + '&show_text=false&width=' + width +
      (mobilePlayer.matches ? '&height=' + height : '');
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    slot.replaceChildren(iframe);
    note.textContent = mobilePlayer.matches
      ? 'Tap play here and use the speaker control for sound. Facebook and your mobile browser control the actual inline video playback; if playback is unavailable, use the Facebook link below.'
      : 'Press play to watch here. Select the speaker icon to turn on sound. Facebook may require sign-in.';
  }
  let lastConfig = {};
  async function refresh() {
    if (refreshing) return;
    clearTimeout(timer);
    if (document.hidden) return;
    applyVideos(lastConfig);
    refreshing = true;
    try {
      const response = await fetch(configUrl + '?t=' + Date.now(), { cache: 'no-store' });
      if (response.ok) { lastConfig = await response.json(); applyVideos(lastConfig); }
    } catch {
      // The countdown and event link remain available if the player configuration cannot load.
    } finally {
      refreshing = false;
      jumpToWorship();
      const pending = cards.filter(card => Date.now() < Date.parse(card.dataset.eventExpires) && !card.querySelector('[data-event-player]').dataset.video);
      if (document.hidden) return;
      const now = Date.now();
      const nextStart = Math.min(...pending.map(card => Date.parse(card.dataset.eventStart)));
      const sunday = window.StJohnWorshipSchedule?.nextWorshipService(new Date(now));
      const nearSunday = sunday && (sunday.scheduledWindow || (sunday.start >= now && sunday.start - now <= 600000));
      timer = setTimeout(refresh, nearSunday || now >= nextStart - 600000 ? 30000 : Math.min(300000, nextStart - 600000 - now));
    }
  }
  refresh();
  window.addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
})();
