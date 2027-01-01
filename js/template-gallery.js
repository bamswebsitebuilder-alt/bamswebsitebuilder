(() => {
  'use strict';
  const gallery = document.querySelector('.bam-gallery');
  if (!gallery) return;
  const es = document.documentElement.lang.startsWith('es');
  const one = (selector) => gallery.querySelector(selector);
  const search = one('#bg-search');
  const industry = one('#bg-industry');
  const feature = one('#bg-feature');
  const tier = one('#bg-tier');
  const sort = one('#bg-sort');
  const status = one('#bg-status');
  const grid = one('#bt-grid');
  const empty = one('.bg-empty');
  const normalize = (value) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
  const rank = { starter: 250, business: 500, premium: 850 };
  const cards = [...grid.children].map((node) => ({
    node,
    ...node.dataset,
    keywords: normalize([
      node.dataset.name,
      node.querySelector('.bg-category').textContent,
      node.querySelector('.bg-card-features').textContent,
      [...industry.options].find((o) => o.value === node.dataset.group)?.textContent,
      ...[...feature.options].filter((o) => node.dataset.features.split(' ').includes(o.value)).map((o) => o.textContent)
    ].join(' '))
  }));
  function render() {
    const keys = normalize(search.value).split(/\s+/).filter(Boolean);
    const ordered = [...cards];
    if (sort.value === 'az') ordered.sort((a, b) => a.name.localeCompare(b.name, es ? 'es' : 'en'));
    if (sort.value === 'low' || sort.value === 'high') {
      ordered.sort((a, b) => {
        const x = rank[a.tier], y = rank[b.tier];
        if (x === undefined || y === undefined) return Number(x === undefined) - Number(y === undefined);
        return (x - y) * (sort.value === 'low' ? 1 : -1);
      });
    }
    let count = 0;
    for (const [index, card] of ordered.entries()) {
      const matches = (industry.value === 'all' || card.group === industry.value) &&
        (feature.value === 'all' || card.features.split(' ').includes(feature.value)) &&
        (tier.value === 'any' || card.tier === tier.value) &&
        keys.every((key) => card.keywords.includes(key));
      card.node.hidden = !matches;
      if (matches) count++;
      if (grid.children[index] !== card.node) grid.insertBefore(card.node, grid.children[index]);
    }
    grid.hidden = count === 0;
    empty.hidden = count !== 0;
    status.textContent = es ? `${count} ${count === 1 ? 'diseño' : 'diseños'}` : `${count} ${count === 1 ? 'design' : 'designs'}`;
  }
  function onImageError(img) {
    if (img.tagName !== 'IMG') return;
    img.hidden = true;
    img.nextElementSibling.hidden = false;
  }
  grid.addEventListener('error', ({target}) => onImageError(target), true);
  grid.querySelectorAll('img').forEach((img) => {
    if (img.complete && !img.naturalWidth) onImageError(img);
  });
  const params = new URLSearchParams(location.search);
  const requestedIndustry = params.get('industry');
  const aliases = { service: 'home', professional: 'pro', tech: 'pro', fashion: 'retail', events: 'retail', nonprofit: 'retail' };
  const initial = Object.hasOwn(aliases, requestedIndustry) ? aliases[requestedIndustry] : requestedIndustry;
  if ([...industry.options].some((o) => o.value === initial)) industry.value = initial;
  const searchFromLink = params.get('q');
  if (searchFromLink) search.value = searchFromLink.slice(0, 160);
  const bookmark = Array.from(grid.children).find((node) => node.id && ('#' + node.id === location.hash || location.pathname.replace(/\/$/, '').endsWith('/templates/' + node.id)));
  if (bookmark) { industry.value = 'all'; search.value = ''; }
  search.addEventListener('input', render);
  for (const control of [industry, feature, tier, sort]) control.addEventListener('change', render);
  one('#bg-reset').addEventListener('click', () => {
    search.value = '';
    industry.value = feature.value = 'all';
    tier.value = 'any';
    sort.value = 'featured';
    render();
    search.focus();
  });
  render();
  one('.bg-tools').hidden = false;
  one('.bg-more').hidden = false;
})();
