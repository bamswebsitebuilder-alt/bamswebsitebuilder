(() => {
  'use strict';
  const root = document.querySelector('[data-portfolio-spotlight]');
  if (!root) return;
  const slides = [...root.querySelectorAll('[data-spotlight-card]')];
  if (slides.length < 2) return;
  const controls = root.querySelector('[data-spotlight-controls]');
  const status = root.querySelector('[data-spotlight-status]');
  const counter = root.querySelector('[data-spotlight-counter]');
  const pause = root.querySelector('[data-spotlight-pause]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const duration = 8000;
  let paused = reduce.matches;
  let hovered = false;
  let inView = false;
  let timer;
  let best = -1;
  let current = 0;

  // A week starts Monday at midnight in BAM's Florida time zone.
  // Convert the local calendar date (not the local instant) into UTC arithmetic so DST does not shift the boundary.
  const calendar = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric'
  });
  const weekIndex = now => {
    const fields = Object.fromEntries(calendar.formatToParts(now).map(({type, value}) => [type, Number(value)]));
    const days = (Date.UTC(fields.year, fields.month - 1, fields.day) - Date.UTC(2026, 11, 7)) / 86400000;
    const week = Math.floor(days / 7);
    return ((week % slides.length) + slides.length) % slides.length;
  };
  function setWeek() {
    const index = weekIndex(new Date());
    if (index === best) return;
    best = index;
    slides.forEach((card, i) => { card.querySelector('[data-spotlight-best]').hidden = i !== best; });
    const weeklyLink = root.querySelector('[data-spotlight-weekly]');
    weeklyLink.textContent = slides[best].querySelector('h3').textContent;
    weeklyLink.href = slides[best].querySelector('a').href;
  }
  function show(index, manual = false) {
    current = (index + slides.length) % slides.length;
    slides.forEach((card, i) => { card.hidden = i !== current; });
    counter.textContent = `${current + 1} / ${slides.length}`;
    if (manual) status.textContent = `${slides[current].querySelector('h3').textContent}. ${counter.textContent}.`;
  }
  function schedule() {
    clearTimeout(timer);
    if (!paused && !hovered && inView && !document.hidden && !root.contains(document.activeElement)) {
      timer = setTimeout(() => {
        setWeek();
        show(current + 1);
        schedule();
      }, duration);
    }
  }
  function toggleText() {
    pause.textContent = paused ? pause.dataset.play : pause.dataset.pause;
  }

  setWeek();
  show(best);
  toggleText();
  controls.hidden = false;
  root.querySelector('[data-spotlight-weekly-row]').hidden = false;
  root.addEventListener('click', event => {
    const button = event.target.closest('button[data-spotlight-action]');
    if (!button) return;
    if (button.dataset.spotlightAction === 'pause') {
      paused = !paused;
      toggleText();
    } else {
      setWeek();
      show(current + (button.dataset.spotlightAction === 'next' ? 1 : -1), true);
    }
    schedule();
  });
  root.addEventListener('focusin', schedule);
  root.addEventListener('focusout', () => setTimeout(schedule, 0));
  root.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') { hovered = true; schedule(); }
  });
  root.addEventListener('pointerleave', () => { hovered = false; schedule(); });
  reduce.addEventListener('change', event => {
    if (event.matches) { paused = true; toggleText(); schedule(); }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setWeek(); schedule(); });
  window.addEventListener('pageshow', () => { setWeek(); schedule(); });
  setInterval(() => { if (!document.hidden) setWeek(); }, 60000);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      inView = entries[0].isIntersecting;
      if (inView) setWeek();
      schedule();
    }, { threshold: 0.15 });
    observer.observe(root);
  } else {
    inView = true;
    schedule();
  }
})();
