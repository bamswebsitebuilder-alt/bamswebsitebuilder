(() => {
  'use strict';
  const video = document.getElementById('hype-hero-video');
  const toggle = document.getElementById('hype-hero-toggle');
  if (!video || !toggle) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let userPaused = false;
  let visible = true;
  video.muted = true;
  video.defaultMuted = true;
  const update = () => {
    toggle.textContent = video.paused ? 'Play video' : 'Pause video';
    toggle.setAttribute('aria-label', video.paused ? 'Play background video' : 'Pause background video');
  };
  const start = async () => {
    if (motion.matches || userPaused || !visible || document.hidden) return;
    const source = video.querySelector('source');
    if (!source.getAttribute('src')) {
      source.src = source.dataset.src;
      video.load();
    }
    toggle.hidden = false;
    try { await video.play(); } catch { update(); }
  };
  toggle.addEventListener('click', () => {
    userPaused = !video.paused;
    if (userPaused) video.pause();
    else start();
  });
  video.addEventListener('play', update);
  video.addEventListener('pause', update);
  video.addEventListener('error', () => { toggle.hidden = true; });
  motion.addEventListener('change', () => {
    if (motion.matches) { video.pause(); toggle.hidden = true; }
    else start();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) video.pause();
    else start();
  });
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (visible) start();
    else video.pause();
  }).observe(video.parentElement);
})();
