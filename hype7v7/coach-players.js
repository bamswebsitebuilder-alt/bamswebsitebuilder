(() => {
  'use strict';
  const dialog = document.getElementById('hype-video-dialog');
  if (!dialog) return;
  const content = document.getElementById('hype-player-content');
  const title = document.getElementById('hype-player-title');
  const status = document.getElementById('hype-player-status');
  const original = document.getElementById('hype-player-original');
  const close = dialog.querySelector('.hype-player-close');
  let trigger;
  let instagramScript;
  const loadInstagram = () => {
    if (window.instgrm?.Embeds) return Promise.resolve();
    if (!instagramScript) {
      instagramScript = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.async = true;
        script.src = 'https://www.instagram.com/embed.js';
        script.onload = resolve;
        script.onerror = () => { script.remove(); reject(new Error('Instagram could not load')); };
        document.head.appendChild(script);
      }).catch(error => { instagramScript = undefined; throw error; });
    }
    return instagramScript;
  };
  const observer = new MutationObserver(() => {
    const frame = content.querySelector('iframe');
    if (frame) {
      frame.title = title.textContent + ' — Instagram video';
      status.textContent = 'If the player is unavailable, use the Instagram link below.';
    }
  });
  observer.observe(content, { childList: true, subtree: true });
  document.querySelectorAll('[data-coach-player]').forEach(button => {
    button.addEventListener('click', async () => {
      const template = document.getElementById('hype-player-' + button.dataset.coachPlayer);
      if (!template || dialog.open) return;
      trigger = button;
      title.textContent = button.dataset.coachName;
      original.href = 'https://www.instagram.com/reel/' + button.dataset.coachReel + '/';
      content.replaceChildren(template.content.cloneNode(true));
      status.textContent = 'Loading Instagram video…';
      dialog.showModal();
      close.focus();
      try {
        await loadInstagram();
        if (!dialog.open) return;
        if (!window.instgrm?.Embeds) throw new Error('Instagram player unavailable');
        window.instgrm.Embeds.process();
      } catch {
        status.textContent = 'Instagram could not load here. You can still watch using the link below.';
      }
    });
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    content.replaceChildren();
    status.textContent = '';
    trigger?.focus();
  });
})();
