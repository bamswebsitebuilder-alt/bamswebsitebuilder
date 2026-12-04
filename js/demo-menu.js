(() => {
  const toggle = document.querySelector('[data-demo-menu]');
  const navigation = toggle && document.getElementById(toggle.getAttribute('aria-controls'));
  if (!toggle || !navigation) return;

  const spanish = document.documentElement.lang.toLowerCase().startsWith('es');
  const openLabel = toggle.getAttribute('aria-label') || (spanish ? 'Abrir menú' : 'Open menu');
  const closeLabel = spanish ? 'Cerrar menú' : 'Close menu';

  function setOpen(open, restoreFocus = false) {
    navigation.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? closeLabel : openLabel);
    if (restoreFocus) toggle.focus();
  }

  toggle.addEventListener('click', () => {
    setOpen(toggle.getAttribute('aria-expanded') !== 'true');
  });

  navigation.addEventListener('click', (event) => {
    if (event.target.closest('a[href]') && toggle.getAttribute('aria-expanded') === 'true') {
      setOpen(false, true);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setOpen(false, true);
    }
  });

  window.addEventListener('resize', () => {
    if (!toggle.getClientRects().length) setOpen(false);
  });
})();
