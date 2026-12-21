(() => {
  'use strict';
  const hero = document.querySelector('[data-featured-livestream]');
  if (!hero) return;
  const iframe = hero.querySelector('iframe');
  const link = hero.querySelector('[data-featured-video-link]');
  if (!iframe || !link) return;
  const OFFICIAL = /^https:\/\/www\.facebook\.com\/StJohnPrimitiveBaptistChurch\/videos\/\d+\/$/;
  const BASE = '/st-john-primitive-baptist/';
  const tz = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const scheduled = [
    { id: '1739601267724121', start: Date.parse('2026-12-27T09:30:00-05:00'), label: 'Sunday Morning Worship' },
    { id: '1471474951828902', start: Date.parse('2026-12-31T18:30:00-05:00'), label: 'New Year’s Eve Worship Service' },
    { id: '1749744793229435', start: Date.parse('2027-01-03T09:30:00-05:00'), label: 'First Sunday Worship of 2027' },
    { id: '1158183803481683', start: Date.parse('2027-01-10T09:30:00-05:00'), label: 'Sunday Morning Worship' }
  ];
  function dateKey(ms) {
    const p = Object.fromEntries(tz.formatToParts(new Date(ms)).map(part => [part.type, part.value]));
    return p.year + '-' + p.month + '-' + p.day;
  }
  function captionDate(text) {
    const match = String(text).match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/i);
    if (!match) return null;
    const month = months.findIndex(m => m.toLowerCase() === match[1].toLowerCase()) + 1;
    const day = Number(match[2]), year = Number(match[3]);
    const d = new Date(Date.UTC(year, month - 1, day));
    if (d.getUTCMonth() + 1 !== month || d.getUTCDate() !== day) return null;
    return [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
  }
  function readReplays(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const cards = Array.from(doc.querySelectorAll('#facebook-streams figure')).slice(0,2).map(card => {
      const player = card.querySelector('iframe[src]');
      const a = card.querySelector('figcaption a[href]');
      const heading = card.querySelector('figcaption h3')?.textContent.trim();
      if (!player || !a || !heading || !OFFICIAL.test(a.getAttribute('href'))) return null;
      try {
        const embed = new URL(player.getAttribute('src'));
        if (embed.origin !== 'https://www.facebook.com' || embed.pathname !== '/plugins/video.php' || embed.searchParams.get('href') !== a.getAttribute('href')) return null;
        return { url: a.getAttribute('href'), title: heading, date: captionDate(heading + ' ' + player.title) };
      } catch { return null; }
    });
    return cards.length === 2 && cards.every(Boolean) && cards[0].url !== cards[1].url ? cards : [];
  }
  function readServices(config, now) {
    const services = scheduled.map(event => ({...event, url: config?.[event.id]}));
    const weekly = config?.weeklyService;
    if (weekly && typeof weekly.scheduledStart === 'string') {
      const start = Date.parse(weekly.scheduledStart);
      if (Number.isFinite(start)) services.push({start, url: weekly.videoUrl, label: 'Sunday Morning Worship', previousReplayUrl: weekly.previousReplayUrl});
    }
    return services.filter(s => Number.isFinite(s.start) && s.start <= now && typeof s.url === 'string' && OFFICIAL.test(s.url)).sort((a,b) => b.start-a.start);
  }
  function chooseFeatured(replays, config, now) {
    const latest = replays[0];
    const service = readServices(config, now)[0];
    if (!service) return latest;
    const serviceDate = dateKey(service.start);
    const candidate = {url:service.url, title:service.label + ' · ' + new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York', month:'long', day:'numeric', year:'numeric'}).format(new Date(service.start)), date:serviceDate};
    // A verified scheduled service takes priority during its planned window and
    // stays on the homepage until the ordered replay list catches up.
    if (now < service.start + 3 * 3600000 || !latest) return candidate;
    if (replays.some(r => r.url === candidate.url)) return latest;
    if (latest.url === service.previousReplayUrl || (latest.date && latest.date < serviceDate)) return candidate;
    // If the first replay has no confirmed date, trust the published list order.
    return latest;
  }
  let replayData = OFFICIAL.test(link.href) ? [{url:link.href, title:iframe.title, date:hero.dataset.featuredDate || null}] : [];
  let liveConfig = {};
  let currentUrl = link.href;
  let currentTitle = link.textContent;
  let timer, busy = false;
  function render(video) {
    if (!video || !OFFICIAL.test(video.url)) return;
    if (currentUrl !== video.url) {
      iframe.src = 'https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(video.url) + '&show_text=false&width=560';
      link.href = video.url;
      currentUrl = video.url;
    }
    iframe.title = video.title;
    const caption = video.title + ' — Watch on Facebook';
    if (currentTitle !== caption) {
      link.textContent = caption;
      currentTitle = caption;
    }
  }
  async function get(path, type) {
    const response = await fetch(BASE + path + '?featured=' + Date.now(), {cache:'no-store'});
    if (!response.ok) throw new Error('Unavailable');
    return type === 'json' ? response.json() : response.text();
  }
  function interval(now) {
    const next = window.StJohnWorshipSchedule?.nextWorshipService(new Date(now));
    const close = next && (next.scheduledWindow || (next.start >= now && next.start - now <= 10 * 60000));
    return close ? 30000 : 300000;
  }
  async function refresh() {
    if (busy) return;
    clearTimeout(timer);
    if (document.hidden) return;
    busy = true;
    try {
      await Promise.all([
        get('sermons', 'text').then(html => { const found = readReplays(html); if (found.length) replayData = found; }).catch(() => {}),
        get('livestreams.json', 'json').then(data => { if (data && typeof data === 'object') liveConfig = data; }).catch(() => {})
      ]);
      render(chooseFeatured(replayData, liveConfig, Date.now()));
    } finally {
      busy = false;
      timer = setTimeout(refresh, interval(Date.now()));
    }
  }
  refresh();
  window.addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(timer); else refresh();
  });
})();
