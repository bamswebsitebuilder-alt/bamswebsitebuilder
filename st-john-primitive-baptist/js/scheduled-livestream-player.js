(() => {
  'use strict';
  const cards = Array.from(document.querySelectorAll('.upcoming-stream-card[data-event-start]'));
  if (!cards.length) return;
  const configUrl = '/st-john-primitive-baptist/livestreams.json';
  const officialVideo = /^https:\/\/www\.facebook\.com\/StJohnPrimitiveBaptistChurch\/videos\/\d+\/$/;
  let refreshing = false;
  let timer;
  function applyVideos(config) {
    for (const card of cards) {
      if (Date.now() >= Date.parse(card.dataset.eventExpires)) continue;
      const eventLink = card.querySelector('[data-event-link]');
      const slot = card.querySelector('[data-event-player]');
      const note = card.querySelector('[data-player-note]');
      const id = eventLink.href.match(/^https:\/\/www\.facebook\.com\/events\/(\d+)\/$/)?.[1];
      const url = id && config?.[id];
      if (typeof url !== 'string' || !officialVideo.test(url)) continue;
      if (slot.dataset.video === url) continue;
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
      note.textContent = 'Watch here when the broadcast is available. Facebook controls playback and may require sign-in.';
    }
  }
  async function refresh() {
    if (refreshing) return;
    clearTimeout(timer);
    if (cards.every(card => Date.now() >= Date.parse(card.dataset.eventExpires))) return;
    refreshing = true;
    try {
      const response = await fetch(configUrl + '?t=' + Date.now(), { cache: 'no-store' });
      if (response.ok) applyVideos(await response.json());
    } catch {
      // The countdown and event link remain available if the player configuration cannot load.
    } finally {
      refreshing = false;
      const pending = cards.filter(card => Date.now() < Date.parse(card.dataset.eventExpires) && !card.querySelector('[data-event-player]').dataset.video);
      if (pending.length) {
        const nextStart = Math.min(...pending.map(card => Date.parse(card.dataset.eventStart)));
        timer = setTimeout(refresh, Date.now() >= nextStart - 600000 ? 30000 : Math.min(3600000, nextStart - 600000 - Date.now()));
      }
    }
  }
  refresh();
  window.addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
})();
