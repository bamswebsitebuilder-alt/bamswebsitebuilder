const playerDialog = document.querySelector('.player-dialog');

if (typeof playerDialog?.showModal === 'function') {
  const video = playerDialog.querySelector('video');
  const title = playerDialog.querySelector('#player-title');
  const directLink = playerDialog.querySelector('.direct-video');
  let activeClip;

  for (const clip of document.querySelectorAll('.clip-link')) {
    clip.setAttribute('aria-haspopup', 'dialog');
    clip.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      event.preventDefault();
      activeClip = clip;
      title.textContent = clip.querySelector('h3').textContent;
      const poster = clip.querySelector('img');
      poster.loading = 'eager';
      video.poster = poster.src;
      video.src = clip.href;
      directLink.href = clip.href;
      playerDialog.showModal();
      video.play().catch(() => {
        // The native play control and direct video link remain available.
      });
    });
  }

  playerDialog.addEventListener('close', () => {
    video.pause();
    video.removeAttribute('src');
    video.removeAttribute('poster');
    video.load();
    activeClip?.focus();
  });
}
