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
    const serviceWindow = window.StJohnWorshipSchedule?.nextWorshipService(new Date()).scheduledWindow;
    const interval = serviceWindow ? 60000 : 300000;
    feeds.forEach(feed => {
      if (!feed.engaged && Date.now() - feed.refreshedAt >= interval) refreshFeed(feed);
    });
  }
  setInterval(refreshUnattendedFeeds, 60000);
  const countdowns = [...document.querySelectorAll('[data-worship-countdown]')];
  const upcomingSections = [...document.querySelectorAll('#upcoming-livestreams')];
  // The scheduled start provides a watch link, not proof of an active broadcast.
  // Existing livestream checks publish a verified video URL after a stream begins.
  const eventIds = {
    '2026-12-31T23:30:00.000Z': '1471474951828902',
    '2027-01-03T14:30:00.000Z': '1749744793229435',
    '2027-01-10T14:30:00.000Z': '1158183803481683'
  };
  const officialVideo = /^https:\/\/www\.facebook\.com\/StJohnPrimitiveBaptistChurch\/videos\/\d+\/$/;
  const watchDestination = '/st-john-primitive-baptist/sermons?watch=live';
  const watchLinks = new Map(countdowns.map(container => {
    const link = document.createElement('a');
    link.className = 'countdown-watch-link';
    link.href = watchDestination;
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      // On Sermons, jump to the existing player without reloading the broadcast.
      if (document.querySelector('[data-event-player]') &&
          !window.dispatchEvent(new CustomEvent('stjohn:watch-live', {cancelable:true}))) {
        event.preventDefault();
      }
    });
    link.hidden = true;
    const indicator = document.createElement('span');
    indicator.className = 'countdown-live-indicator';
    indicator.setAttribute('aria-hidden', 'true');
    indicator.hidden = true;
    const title = document.createElement('span');
    title.textContent = 'Watch Live';
    link.append(indicator, title);
    container.append(link);
    return [container, {link, indicator}];
  }));
  let liveConfig = {};
  let checkedAt = 0;
  let checking = false;
  function videoForService(start) {
    const eventId = eventIds[new Date(start).toISOString()];
    const weekly = liveConfig.weeklyService;
    const url = (eventId && officialVideo.test(liveConfig[eventId] || '') && liveConfig[eventId]) ||
      (Date.parse(weekly?.scheduledStart) === start && weekly?.videoUrl);
    return typeof url === 'string' && officialVideo.test(url);
  }
  async function refreshLiveConfig(now, start) {
    if (checking || document.hidden || location.protocol === 'file:' || now - checkedAt < 30000) return;
    checkedAt = now;
    checking = true;
    try {
      const response = await fetch('/st-john-primitive-baptist/livestreams.json?t=' + now, {cache:'no-store'});
      if (response.ok) liveConfig = await response.json() || {};
      // A replay of the exact verified scheduled video confirms the service ended.
      // Fail closed if the Page API is not connected or returns an unrelated video.
      const eventId = eventIds[new Date(start).toISOString()];
      const expected = eventId && liveConfig[eventId];
      if (typeof expected === 'string' && officialVideo.test(expected)) {
        const result = await fetch('/api/saint-john-live', {cache:'no-store'});
        if (result.ok) {
          const status = await result.json();
          if (status.connected === true && status.state === 'replay' &&
              status.video?.id === expected.match(/videos\/(\d+)\/$/)[1]) {
            window.StJohnWorshipSchedule.markCompleted(start);
          }
        }
      }
    } catch {
      // Keep Watch Live available even when Facebook's video has not been confirmed.
    } finally { checking = false; }
  }
  function writeDigits(container, values) {
    for (const [key, value] of Object.entries(values)) {
      const digit = container.querySelector(`[data-countdown-${key}]`);
      if (digit) digit.textContent = String(value).padStart(2, '0');
    }
  }
  function update() {
    const now = new Date();
    document.querySelectorAll('#year, [data-current-year]').forEach(element => { element.textContent = String(now.getFullYear()); });
    const schedule = window.StJohnWorshipSchedule;
    if (!schedule) return;
    const {start, scheduledWindow, label:serviceLabel} = schedule.nextWorshipService(now);
    const values = schedule.countdownValues(start, now);
    if (scheduledWindow && countdowns.length) refreshLiveConfig(now.getTime(), start);
    const videoAvailable = scheduledWindow && videoForService(start);
    countdowns.forEach(container => {
      const label = container.querySelector('[data-countdown-label]');
      if (label) label.textContent = scheduledWindow ? serviceLabel + (videoAvailable ? ' · Stream available' : ' · Scheduled now') : serviceLabel + ' in';
      const watch = watchLinks.get(container);
      watch.link.hidden = !scheduledWindow;
      watch.indicator.hidden = !videoAvailable;
      const digits = container.querySelector('[data-countdown-values]');
      if (digits) digits.hidden = scheduledWindow;
      writeDigits(container, values);
      const date = new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York', weekday:'long', month:'long', day:'numeric', hour:'numeric', minute:'2-digit', timeZoneName:'short'}).format(new Date(start));
      container.setAttribute('aria-label', (scheduledWindow ? 'Scheduled worship: ' : 'Countdown to ') + serviceLabel + ', ' + date);
      const dateNode = container.querySelector('[data-countdown-date]');
      if (dateNode) dateNode.textContent = date;
      const status = container.querySelector('[data-countdown-status]');
      const message = scheduledWindow ? serviceLabel + (videoAvailable ? ' video available. Watch Live on the Sermons page.' : ' is scheduled now. Select Watch Live to check availability.') : 'Counting down to the next scheduled worship service.';
      if (status && status.textContent !== message) status.textContent = message;
    });
    // Render the event cards from the same clock sample and digit calculation as the banner.
    for (const section of upcomingSections) {
      let visible = 0;
      for (const card of section.querySelectorAll('[data-event-start]')) {
        const eventStart = Date.parse(card.dataset.eventStart);
        const ended = now.getTime() >= Date.parse(card.dataset.eventExpires) ||
          schedule.isServiceComplete(eventStart, now.getTime());
        const wasVisible = !card.hidden;
        card.hidden = ended || (section.hasAttribute('data-next-livestream') && eventStart !== start);
        if (ended && wasVisible) card.dispatchEvent(new Event('stjohn:service-ended'));
        if (card.hidden) continue;
        visible++;
        const label = card.querySelector('[data-event-countdown-label]');
        const digits = card.querySelector('[data-event-countdown-values]');
        const link = card.querySelector('[data-event-link]');
        const started = now.getTime() >= eventStart;
        label.textContent = started ? 'Scheduled start time reached' : card.dataset.eventCountdownName + ' in';
        digits.hidden = started;
        writeDigits(card, schedule.countdownValues(eventStart, now));
        if (link && !card.querySelector('[data-event-player]')?.dataset.video) {
          link.textContent = started ? 'Watch on Facebook' : 'View Facebook event';
        }
      }
      section.hidden = visible === 0 && !section.querySelector('[data-weekly-live]:not([hidden])');
    }
  }
  update();
  setInterval(update, countdowns.length || upcomingSections.length ? 1000 : 60000);
  window.addEventListener('pageshow', update);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { update(); refreshUnattendedFeeds(); } });
})();
