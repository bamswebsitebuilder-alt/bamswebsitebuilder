(() => {
  'use strict';
  const player = document.querySelector('#service-player');
  const title = document.querySelector('#recording-title');
  const container = document.querySelector('#recording-player');
  const choices = [...document.querySelectorAll('[data-recording]')];
  choices.forEach(choice => choice.addEventListener('click', () => {
    if (!player || !title || !container || !/^[a-zA-Z0-9_-]{11}$/.test(choice.dataset.recording)) return;
    player.src = 'https://www.youtube-nocookie.com/embed/' + choice.dataset.recording + '?rel=0&autoplay=1';
    player.title = choice.dataset.title;
    title.textContent = choice.dataset.title;
    choices.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.recording === choice.dataset.recording)));
    container.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'});
  }));
  let timer;
  function updateYear() {
    clearTimeout(timer);
    const now = new Date();
    document.querySelectorAll('[data-current-year], #year').forEach(el => { el.textContent = String(now.getFullYear()); });
    timer = setTimeout(updateYear, Math.max(1000, Math.min(new Date(now.getFullYear() + 1, 0, 1, 0, 0, 1) - now, 86400000)));
  }
  updateYear();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) updateYear(); });
  window.addEventListener('pageshow', updateYear);
})();
