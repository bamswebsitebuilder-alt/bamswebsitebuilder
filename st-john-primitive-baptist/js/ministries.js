(() => {
  'use strict';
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
  document.addEventListener('visibilitychange', () => { if (!document.hidden) updateYear(); });
  window.addEventListener('pageshow', updateYear);

  const filters = document.querySelector('#ministry-filters');
  const grid = document.querySelector('#ministry-grid');
  const count = document.querySelector('#ministry-count');
  if (!filters || !grid || !count) return;
  const buttons = [...filters.querySelectorAll('[data-filter]')];
  const cards = [...grid.querySelectorAll('.ministry-card')];
  function filterMinistries(selected) {
    let visible = 0;
    cards.forEach(card => {
      const categories = (card.dataset.category || '').split(/\s+/);
      const matches = selected === 'all' || categories.includes(selected);
      card.hidden = !matches;
      if (matches) visible++;
    });
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === selected)));
    const label = buttons.find(button => button.dataset.filter === selected)?.textContent.trim() || 'Selected';
    count.textContent = selected === 'all'
      ? `Showing all ${visible} ministry areas.`
      : `${label}: showing ${visible} ${visible === 1 ? 'ministry area' : 'ministry areas'}.`;
  }
  buttons.forEach(button => button.addEventListener('click', () => filterMinistries(button.dataset.filter)));
  filters.hidden = false;
  filterMinistries('all');
})();
