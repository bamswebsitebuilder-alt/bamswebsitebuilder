(() => {
  'use strict';
  const cards = Array.from(document.querySelectorAll('.upcoming-stream-card[data-event-start]'));
  const weekly = document.querySelector('[data-weekly-live]');
  if (!cards.length && !weekly) return;
  const configUrl = '/st-john-primitive-baptist/livestreams.json';
  const officialVideo = /^https:\/\/www\.facebook\.com\/StJohnPrimitiveBaptistChurch\/videos\/\d+\/$/;
  const mobilePlayer = window.matchMedia('(max-width: 767px), (pointer: coarse)');
  const playerCleanup = new WeakMap();
  let sdkPromise;
  let playerNumber = 0;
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
    // The countdown sits just above the mobile play-with-sound button and video.
    // It stays in the same place even as Facebook initializes its player.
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
    playerCleanup.get(card)?.();
    playerCleanup.delete(card);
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
      playerCleanup.get(weekly)?.();
      playerCleanup.delete(weekly);
      weekly.classList.remove('has-live-player');
      slot.replaceChildren();
      slot.hidden = true;
      delete slot.dataset.video;
    }
  }
  function facebookSdk() {
    if (sdkPromise) return sdkPromise;
    sdkPromise = new Promise((resolve, reject) => {
      if (window.FB?.Event && window.FB?.XFBML) {
        resolve(window.FB);
        return;
      }
      const timeout = setTimeout(() => reject(new Error('Facebook SDK unavailable')), 4500);
      const previousInit = window.fbAsyncInit;
      window.fbAsyncInit = () => {
        try {
          if (typeof previousInit === 'function') previousInit();
          else window.FB.init({
            version: 'v27.0', xfbml: false, status: false,
            cookie: false, localStorage: false
          });
          clearTimeout(timeout);
          if (!window.FB?.Event || !window.FB?.XFBML) throw new Error('Facebook player API unavailable');
          resolve(window.FB);
        } catch (error) {
          clearTimeout(timeout);
          reject(error);
        }
      };
      const script = document.createElement('script');
      script.id = 'stjohn-facebook-sdk';
      script.src = 'https://connect.facebook.net/en_US/sdk.js';
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.onerror = () => { clearTimeout(timeout); reject(new Error('Facebook SDK blocked')); };
      if (!document.getElementById('fb-root')) {
        const root = document.createElement('div');
        root.id = 'fb-root';
        document.body.prepend(root);
      }
      document.head.append(script);
    });
    return sdkPromise;
  }
  function render(card, url) {
    const slot = card.querySelector('[data-event-player]');
    const note = card.querySelector('[data-player-note]');
    if (slot.dataset.video === url) return;
    playerCleanup.get(card)?.();
    const title = card.querySelector('h3').textContent + ' — Facebook Live';
    const link = card.querySelector('[data-event-link]');
    link.href = url;
    link.textContent = 'Watch this service on Facebook';
    card.classList.add('has-live-player');
    slot.dataset.video = url;
    slot.hidden = false;
    let cancelled = false;
    let readyTimer;
    let readyHandler;
    let fb;
    let soundButton;
    let settled = false;
    const stillCurrent = () => !cancelled && slot.dataset.video === url;
    const stopWaiting = () => {
      clearTimeout(readyTimer);
      if (readyHandler && fb) { try { fb.Event.unsubscribe('xfbml.ready', readyHandler); } catch {} }
      readyHandler = null;
    };
    playerCleanup.set(card, () => {
      cancelled = true;
      stopWaiting();
      soundButton?.remove();
    });
    const fallback = () => {
      if (!stillCurrent() || settled) return;
      settled = true;
      stopWaiting();
      const iframe = document.createElement('iframe');
      const width = mobilePlayer.matches ? Math.max(220, Math.min(560, Math.round(slot.clientWidth || 320))) : 560;
      const height = mobilePlayer.matches ? Math.round(width * 9 / 16) : 314;
      iframe.src = 'https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(url) + '&show_text=false&width=' + width + (mobilePlayer.matches ? '&height=' + height : '');
      iframe.title = title;
      iframe.width = String(width);
      iframe.height = String(height);
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture; web-share; fullscreen';
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      slot.replaceChildren(iframe);
      note.textContent = mobilePlayer.matches
        ? 'Tap the video to reveal its controls, then tap the speaker icon to turn on sound. You can stay on this page. If needed, turn up your phone’s media volume.'
        : 'Press play to watch here. Select the speaker icon to turn on sound. Facebook may require sign-in.';
    };
    if (!mobilePlayer.matches) { fallback(); return; }
    note.textContent = 'Loading the mobile player…';
    readyTimer = setTimeout(fallback, 6500);
    facebookSdk().then(api => {
      if (!stillCurrent() || settled) return;
      fb = api;
      const plugin = document.createElement('div');
      plugin.id = 'stjohn-live-player-' + (++playerNumber);
      plugin.className = 'fb-video';
      plugin.dataset.href = url;
      plugin.dataset.width = String(Math.max(220, Math.round(slot.clientWidth || 320)));
      plugin.dataset.allowfullscreen = 'true';
      plugin.dataset.autoplay = 'false';
      plugin.dataset.showText = 'false';
      readyHandler = msg => {
        if (!stillCurrent() || settled || msg.type !== 'video' || msg.id !== plugin.id) return;
        const player = msg.instance;
        if (!player || typeof player.play !== 'function' || typeof player.unmute !== 'function') {
          fallback();
          return;
        }
        settled = true;
        stopWaiting();
        soundButton = document.createElement('button');
        soundButton.type = 'button';
        soundButton.className = 'button maroon livestream-sound-button';
        soundButton.textContent = 'Play with sound';
        soundButton.addEventListener('click', () => {
          try {
            player.unmute();
            player.play();
            note.textContent = 'If you still cannot hear the service, tap the speaker in the video and turn up your phone’s media volume.';
          } catch {
            note.textContent = 'Tap play and then the speaker in the video to turn on sound.';
          }
        });
        slot.before(soundButton);
        note.textContent = 'Tap Play with sound to watch here without opening Facebook. If your phone blocks sound, tap the speaker icon in the video.';
      };
      fb.Event.subscribe('xfbml.ready', readyHandler);
      slot.replaceChildren(plugin);
      fb.XFBML.parse(slot);
    }).catch(fallback);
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
