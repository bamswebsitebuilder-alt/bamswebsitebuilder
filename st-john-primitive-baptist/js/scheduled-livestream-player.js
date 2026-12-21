(() => {
  'use strict';
  const cards = Array.from(document.querySelectorAll('.upcoming-stream-card[data-event-start]'));
  const weekly = document.querySelector('[data-weekly-live]');
  if (!cards.length && !weekly) return;
  const configUrl = '/st-john-primitive-baptist/livestreams.json';
  const officialVideo = /^https:\/\/www\.facebook\.com\/StJohnPrimitiveBaptistChurch\/videos\/\d+\/$/;
  let refreshing = false;
  let timer;
  const scheduled = cards.map(card => ({ card, id: card.querySelector('[data-event-link]').href.match(/^https:\/\/www\.facebook\.com\/events\/(\d+)\/$/)?.[1] }));
  function applyVideos(config) {
    const now = Date.now();
    let scheduledPlaying = false;
    for (const {card, id} of scheduled) {
      if (now >= Date.parse(card.dataset.eventExpires)) continue;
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
      typeof url === 'string' && officialVideo.test(url);
    weekly.hidden = !active;
    if (active) render(weekly, url);
    else if (weekly.querySelector('[data-event-player]').dataset.video) {
      const slot = weekly.querySelector('[data-event-player]');
      slot.replaceChildren();
      slot.hidden = true;
      delete slot.dataset.video;
    }
  }
  function render(card, url) {
      const slot = card.querySelector('[data-event-player]');
      const note = card.querySelector('[data-player-note]');
      if (slot.dataset.video === url) return;
      const iframe = document.createElement('iframe');
      iframe.src = 'https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(url) + '&show_text=false&width=560';
      iframe.title = card.querySelector('h3').textContent + ' — Facebook Live';
      iframe.width = '560';
      iframe.height = '314';
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture; web-share; fullscreen';
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      slot.replaceChildren(iframe);
      slot.dataset.video = url;
      slot.hidden = false;
      note.textContent = 'Press play to watch here. Facebook may require sign-in.';
      const link = card.querySelector('[data-event-link]');
      link.href = url;
      link.textContent = 'Watch this service on Facebook';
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
