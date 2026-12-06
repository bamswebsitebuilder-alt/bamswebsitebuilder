(() => {
  'use strict';
  // Update on opening, on returning to the page, and across New Year.
  let yearTimer;
  function updateYear() {
    clearTimeout(yearTimer);
    const now = new Date();
    document.querySelectorAll('[data-current-year], #year').forEach(element => {
      element.textContent = String(now.getFullYear());
    });
    const nextYear = new Date(now.getFullYear() + 1, 0, 1, 0, 0, 1);
    yearTimer = setTimeout(updateYear, Math.max(1000, Math.min(nextYear - now, 86400000)));
  }
  updateYear();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updateYear();
  });
  window.addEventListener('pageshow', updateYear);
})();
