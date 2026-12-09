import { previewDestination, sourceWebsite } from './preview-navigation.js?v=20261013-clickable-1';
/* Optional, temporary personalization of the existing demo layouts. */
(() => {
  'use strict';
  const es = document.documentElement.lang.startsWith('es');
  const t = (en, spanish) => es ? spanish : en;
  // The public domain uses GitHub Pages; server functions run on the linked Vercel project.
  const importEndpoint = ['www.bamswebsitebuilder.com', 'bamswebsitebuilder.com', 'bamswebsitebuilder-alt.github.io'].includes(location.hostname)
    ? 'https://bamswebsitebuilder.vercel.app/api/template-preview' : '/api/template-preview';
  const grid = document.querySelector('#bt-grid[data-preview-designs]');
  const cards = grid ? [] : [...document.querySelectorAll('.template-card')];
  const catalog = grid ? JSON.parse(grid.dataset.previewDesigns) : cards.map(card => ({
    name: card.querySelector('h2')?.textContent.trim(),
    demo: card.querySelector('.template-demo')?.href,
    quote: card.querySelector('.template-select')?.href,
  }));
  const designs = catalog.map(({ name, demo, quote }) => ({
    name,
    demo: demo && new URL(demo, location.href),
    quote: quote && new URL(quote, location.href),
  })).filter(design => design.name && design.demo?.origin === location.origin && design.quote?.origin === location.origin)
    .map(({name, demo, quote}) => ({ name, demo: demo.href, quote: quote.href }));
  if (!designs.length) return;

  const previewSlot = document.querySelector('#bt-preview-slot');
  const section = document.createElement(previewSlot ? 'details' : 'section');
  section.className = 'personal-preview-intro';
  const intro = previewSlot
    ? '<summary>Already have a website? Preview it with a new design</summary>'
    : `<h2>${t('See your business in a new design', 'Ve tu negocio con un nuevo diseño')}</h2>
      <p>${t('Enter any public website URL, including Wix or GoDaddy sites. View the full original website first, then compare a concept redesign using your business details.', 'Introduce cualquier URL pública, incluso de Wix o GoDaddy. Consulta primero el sitio original completo y luego compara una propuesta de rediseño.')}</p>`;
  section.innerHTML = `${intro}
    <form><label for="preview-website">${t('Your website URL', 'URL de tu sitio web')}</label>
    <div class="preview-url-row"><input id="preview-website" name="website" type="text" inputmode="url" autocomplete="url" placeholder="www.yourbusiness.com" required maxlength="2048">
    <button type="submit">${t('Compare designs', 'Comparar diseños')}</button></div><a class="preview-direct-original" target="_blank" rel="noopener noreferrer" hidden>${t('Open full original website', 'Abrir sitio original completo')}</a></form>`;
  if (previewSlot) {
    previewSlot.append(section);
    previewSlot.hidden = false;
  } else {
    const main = document.querySelector('main');
    const hero = main.querySelector('section');
    if (hero) hero.after(section);
    else main.prepend(section);
  }

  const websiteField = section.querySelector('#preview-website');
  const directOriginal = section.querySelector('.preview-direct-original');
  const updateOriginalLink = () => {
    const address = sourceWebsite(websiteField.value);
    directOriginal.hidden = !address;
    if (address) directOriginal.href = address;
    else directOriginal.removeAttribute('href');
  };
  websiteField.addEventListener('input', updateOriginalLink);
  const dialog = document.createElement('dialog');
  dialog.className = 'personal-preview-dialog';
  dialog.setAttribute('aria-labelledby', 'personal-preview-title');
  dialog.innerHTML = `<div class="preview-dialog-heading"><h2 id="personal-preview-title">${t('Your business, in a new design', 'Tu negocio, con un nuevo diseño')}</h2>
    <button type="button" class="preview-close" aria-label="${t('Close preview', 'Cerrar vista previa')}">×</button></div>
    <p class="preview-note">${t('Concept preview using your website details. The selected template controls the layout. Imported content and your edits personalize it; remaining sections are illustrative. Menu links, page navigation, and contact links are clickable. Forms and purchase actions remain demonstrations.', 'Vista conceptual con los datos de tu sitio. El diseño elegido determina la estructura. Los datos importados y tus cambios lo personalizan; las demás secciones son ilustrativas. Los menús, las páginas y los enlaces de contacto se pueden usar. Los formularios y las compras son demostraciones.')}</p>
    <div class="preview-view-switch" role="group" aria-label="${t('Preview mode', 'Modo de vista previa')}">
      <button type="button" class="preview-show-original" aria-pressed="false">${t('View full original website', 'Ver sitio original completo')}</button>
      <button type="button" class="preview-show-redesign" aria-pressed="true">${t('View redesign concept', 'Ver propuesta de rediseño')}</button>
    </div>
    <p class="preview-original-warning" hidden>${t('Some Wix, GoDaddy and other websites block embedded previews. If the original does not appear, use Open current website to see the complete live site in a new tab.', 'Algunos sitios de Wix, GoDaddy y otros proveedores bloquean las vistas integradas. Si no aparece, abre el sitio original en otra pestaña.')}</p>
    <div class="preview-editor"><form class="preview-import"><label for="preview-import-url">${t('Your website URL', 'URL de tu sitio web')}</label>
      <div class="preview-url-row"><input id="preview-import-url" type="text" inputmode="url" autocomplete="url" required maxlength="2048"><button type="submit">${t('Import details', 'Importar datos')}</button></div></form>
      <label for="preview-design">${t('Template', 'Diseño')}</label><select id="preview-design"></select>
      <label for="preview-name">${t('Business name', 'Nombre del negocio')}</label><input id="preview-name" maxlength="100">
      <label for="preview-description">${t('Business description', 'Descripción del negocio')}</label><textarea id="preview-description" maxlength="300" rows="2"></textarea>
      <label for="preview-logo">${t('Logo URL (optional)', 'URL del logo (opcional)')}</label><input id="preview-logo" type="url" maxlength="2048" placeholder="https://…">
      <label for="preview-services">${t('Services (one per line)', 'Servicios (uno por línea)')}</label><textarea id="preview-services" maxlength="1000" rows="3"></textarea>
      <label for="preview-email">${t('Business email', 'Correo del negocio')}</label><input id="preview-email" type="email" maxlength="100">
      <label for="preview-phone">${t('Business phone', 'Teléfono del negocio')}</label><input id="preview-phone" maxlength="50">
      <label for="preview-image">${t('Main image URL (optional)', 'URL de la imagen principal (opcional)')}</label><input id="preview-image" type="url" maxlength="2048" placeholder="https://…">
      <label for="preview-color">${t('Brand color', 'Color de la marca')}</label><input id="preview-color" type="color" value="#d6ad50">
      <p class="preview-note">${t('Changes appear automatically. Try another template without importing again.', 'Los cambios aparecen automáticamente. Prueba otro diseño sin volver a importar.')}</p>
      <div class="preview-controls"><button class="preview-update" type="button">${t('Update preview', 'Actualizar vista previa')}</button>
      <button class="preview-home" type="button">${t('Back to preview home', 'Volver al inicio de la vista')}</button>
      <a class="preview-original" target="_blank" rel="noopener noreferrer" hidden>${t('Open current website', 'Abrir sitio actual')}</a>
      <button class="preview-mobile" type="button" aria-pressed="false">${t('Mobile view', 'Vista móvil')}</button>
      <a class="preview-quote">${t('Choose this design', 'Elegir este diseño')}</a></div></div>
    <p class="preview-status" role="status" aria-live="polite"></p>
    <div class="preview-frame-wrap" hidden><iframe title="${t('Personalized template preview', 'Vista previa personalizada')}" sandbox="allow-same-origin" referrerpolicy="no-referrer"></iframe></div>`;
  document.body.append(dialog);
  const originalButton = dialog.querySelector('.preview-show-original');
  const redesignButton = dialog.querySelector('.preview-show-redesign');
  const originalWarning = dialog.querySelector('.preview-original-warning');
  const originalFrame = document.createElement('iframe');
  originalFrame.className = 'preview-original-frame';
  originalFrame.title = t('Full original website', 'Sitio web original completo');
  originalFrame.referrerPolicy = 'no-referrer';
  originalFrame.loading = 'lazy';
  originalFrame.hidden = true;
  dialog.querySelector('.preview-frame-wrap').after(originalFrame);
  let showingOriginal = false;
  const syncPreviewMode = () => {
    const original = sourceWebsite(dialog.querySelector('#preview-import-url').value);
    if (showingOriginal && !original) showingOriginal = false;
    originalButton.setAttribute('aria-pressed', String(showingOriginal));
    redesignButton.setAttribute('aria-pressed', String(!showingOriginal));
    originalButton.disabled = !original;
    originalFrame.hidden = !showingOriginal;
    originalWarning.hidden = !showingOriginal;
    dialog.querySelector('.preview-frame-wrap').hidden = showingOriginal || !dialog.querySelector('.preview-frame-wrap iframe').hasAttribute('srcdoc');
    if (showingOriginal && originalFrame.src !== original) originalFrame.src = original;
    if (!showingOriginal) originalFrame.removeAttribute('src');
  };
  originalButton.addEventListener('click', () => { showingOriginal = true; syncPreviewMode(); });
  redesignButton.addEventListener('click', () => { showingOriginal = false; syncPreviewMode(); });
  const select = dialog.querySelector('select');
  designs.forEach((design, index) => select.add(new Option(design.name, String(index))));
  const urlInput = dialog.querySelector('#preview-import-url');
  const nameInput = dialog.querySelector('#preview-name');
  const descriptionInput = dialog.querySelector('textarea');
  const imageInput = dialog.querySelector('#preview-image');
  const colorInput = dialog.querySelector('#preview-color');
  const logoInput = dialog.querySelector('#preview-logo');
  const servicesInput = dialog.querySelector('#preview-services');
  const emailInput = dialog.querySelector('#preview-email');
  const phoneInput = dialog.querySelector('#preview-phone');
  let importedImages = [];
  let importedSections = [];
  let importSummary = '';
  const safeImage = value => {
    try {
      const url = new URL(value);
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
    } catch { return ''; }
  };
  const templates = new Map();
  let updateTimer;
  const status = dialog.querySelector('.preview-status');
  const wrap = dialog.querySelector('.preview-frame-wrap');
  const frame = dialog.querySelector('iframe');
  const quote = dialog.querySelector('.preview-quote');
  const importButton = dialog.querySelector('.preview-import button');
  let revision = 0;
  let currentPage = null;
  let importer;
  let lastFocus;
  const setQuote = () => {
    const target = new URL(designs[Number(select.value)].quote);
    if (urlInput.value.trim()) target.searchParams.set('website', urlInput.value.trim());
    quote.href = target.href;
    const website = sourceWebsite(urlInput.value);
    const original = dialog.querySelector('.preview-original');
    original.hidden = !website;
    if (website) original.href = website; else original.removeAttribute('href');
  };

  async function renderPreview({page, hash} = {}) {
    const current = ++revision;
    wrap.hidden = true;
    setQuote();
    if (!nameInput.value.trim()) {
      status.textContent = t('Enter your business name to see the preview.', 'Introduce el nombre de tu negocio para ver la vista previa.');
      return;
    }
    status.textContent = t('Preparing your preview…', 'Preparando tu vista previa…');
    const design = designs[Number(select.value)];
    page = page || currentPage || design.demo;
    try {
      if (!templates.has(page)) {
        const response = await fetch(page);
        if (!response.ok) throw new Error('Template unavailable');
        templates.set(page, await response.text());
      }
      const doc = new DOMParser().parseFromString(templates.get(page), 'text/html');
      if (current !== revision || !dialog.open) return;
      doc.querySelectorAll('script, iframe, object, embed, base, meta[http-equiv], noscript').forEach(node => node.remove());
      doc.querySelectorAll('*').forEach(node => {
        [...node.attributes].forEach(attr => {
          if (/^on/i.test(attr.name) || attr.name === 'srcdoc') node.removeAttribute(attr.name);
        });
      });
      const base = doc.createElement('base');
      base.href = page;
      doc.head.prepend(base);
      const businessName = nameInput.value.trim();
      const heading = doc.querySelector('main h1, h1');
      if (!heading) throw new Error('No heading');
      const brands = [...doc.querySelectorAll('header .brand, header .wordmark, header .logo, header .site-brand, header .navbar-brand, header .logo-text')];
      const oldNames = [design.name.replace(/ (Starter|Premium)$/, ''), ...brands.map(node => node.querySelector('img')?.alt?.replace(/\blogo\b/gi, '').trim() || node.textContent.trim())].filter(name => name && name.length > 3);
      const walker = doc.createTreeWalker(doc.body, 4);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.parentElement.closest('style, script')) continue;
        for (const name of oldNames) node.textContent = node.textContent.split(name).join(businessName);
      }
      heading.textContent = businessName;
      doc.title = businessName + ' — ' + t('design preview', 'vista del diseño');
      const hero = heading.closest('section, .hero') || heading.parentElement;
      const description = hero.querySelector('p.lead, p.hero-description, p.hero-subtitle, p.subtitle') || [...hero.querySelectorAll('p')].find(p => !p.matches('.eyebrow, .kicker, .hero-eyebrow, .note'));
      if (description) description.textContent = descriptionInput.value.trim();
      hero.querySelectorAll('.eyebrow, .kicker, .hero-eyebrow').forEach(node => node.textContent = t('Your business, redesigned', 'Tu negocio, rediseñado'));
      const logo = safeImage(logoInput.value.trim());
      for (const node of brands) {
        node.replaceChildren();
        if (logo) {
          const img = doc.createElement('img'); img.src = logo; img.alt = businessName;
          img.style.cssText = 'width:auto;max-width:240px;max-height:70px;object-fit:contain';
          node.append(img);
        } else node.textContent = businessName;
      }
      doc.querySelectorAll('img').forEach(img => {
        if (!/logo|brand/i.test(`${img.className} ${img.alt} ${img.getAttribute('src')}`) || img.closest('header')) return;
        if (logo) { img.src = logo; img.alt = businessName; img.removeAttribute('srcset'); }
        else { const text = doc.createElement('strong'); text.textContent = businessName; img.replaceWith(text); }
      });
      const image = safeImage(imageInput.value.trim());
      const photos = [...new Set([image, ...importedImages.map(safeImage)].filter(Boolean))];
      let photoIndex = 0;
      const nextPhoto = () => photos[photoIndex++ % photos.length];
      doc.querySelectorAll('main img').forEach(img => {
        if (/logo|icon|badge|avatar|payment/i.test(`${img.className} ${img.alt} ${img.getAttribute('src')}`)) return;
        img.closest('picture')?.querySelectorAll('source').forEach(source => source.remove());
        img.removeAttribute('srcset'); img.removeAttribute('sizes');
        if (photos.length) { img.src = nextPhoto(); img.alt = businessName; img.style.objectFit = 'cover'; }
        else { img.removeAttribute('src'); img.alt = t('Add your business photo', 'Añade una foto de tu negocio'); }
      });
      const visuals = new Set(doc.querySelectorAll('main [style*="background-image"], main .hero-image, main .hero-media, main .hero-art, main .hero-visual, main .project-image, main .gallery-image'));
      if (!hero.querySelector('img')) visuals.add(hero);
      for (const visual of visuals) {
        visual.style.backgroundImage = photos.length ? `linear-gradient(90deg,rgba(0,0,0,.65),rgba(0,0,0,.15)),url("${nextPhoto().replaceAll('"', '%22')}")` : 'linear-gradient(135deg,#222,#444)';
        visual.style.backgroundSize = 'cover'; visual.style.backgroundPosition = 'center';
      }
      const services = servicesInput.value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 8);
      const serviceSection = doc.querySelector('main #services, main .services, main [id*="service"]');
      if (serviceSection) {
        const title = serviceSection.querySelector('h2');
        if (title) title.textContent = t('Our services', 'Nuestros servicios');
        const cards = [...serviceSection.querySelectorAll('article, .service-card, .service')].filter(node => node.querySelector('h3, h2'));
        cards.forEach((card, index) => {
          if (!services[index]) { card.hidden = true; return; }
          card.querySelector('h3, h2').textContent = services[index];
          card.querySelectorAll('p').forEach(p => p.textContent = t('Contact us to discuss this service.', 'Contáctanos para hablar sobre este servicio.'));
          card.querySelectorAll('li, .service-meta, .service-price, .service-duration, .price-tag').forEach(node => node.remove());
        });
      }
      // Replace remaining demo copy with real imported sections, preserving the template's visual shell.
      if (importedSections.length) {
        const main = doc.querySelector('main');
        if (main) {
          const existing = [...main.querySelectorAll('section')].filter(node => node !== hero && !node.contains(hero) && node !== serviceSection && !node.contains(serviceSection));
          const used = new Set();
          for (const section of existing) {
            const headingNode = section.querySelector('h2, h3');
            const copyNodes = [...section.querySelectorAll('p')].filter(p => !p.closest('header,nav,footer'));
            if (!headingNode || !copyNodes.length) continue;
            const match = importedSections.find((item, index) => !used.has(index) && item.heading && item.paragraphs?.length);
            if (!match) { section.remove(); continue; }
            const index = importedSections.indexOf(match);
            used.add(index);
            headingNode.textContent = match.heading;
            copyNodes.forEach((node, i) => { if (match.paragraphs[i]) node.textContent = match.paragraphs[i]; else node.remove(); });
            section.querySelectorAll('article,li').forEach(node => {
              if (!node.contains(headingNode) && !copyNodes.some(p => node.contains(p))) node.remove();
            });
          }
          for (const [index, item] of importedSections.entries()) {
            if (used.has(index) || !item.heading || !item.paragraphs?.length) continue;
            const section = doc.createElement('section');
            section.className = 'imported-business-section';
            const inner = doc.createElement('div');
            inner.className = 'imported-business-content';
            const h = doc.createElement('h2'); h.textContent = item.heading; inner.append(h);
            item.paragraphs.forEach(value => { const p = doc.createElement('p'); p.textContent = value; inner.append(p); });
            section.append(inner); main.append(section);
          }
        }
      }
      // Suppress template-specific promotional claims and example pricing.
      doc.querySelectorAll('main .pricing,main #pricing,main .price-list,main .demo-content').forEach(node => node.remove());
      doc.querySelectorAll('a[href^="mailto:"]').forEach(node => { node.textContent = emailInput.value.trim() || t('Your business email', 'Correo de tu negocio'); });
      doc.querySelectorAll('a[href^="tel:"]').forEach(node => node.textContent = phoneInput.value.trim() || t('Your business phone', 'Teléfono de tu negocio'));
      // Sample reviews, outcome figures, and demo addresses do not describe the imported business.
      doc.querySelectorAll('main .stats, main .testimonials, main #testimonials, main #reviews, main .quotes, main .impact-list').forEach(node => node.remove());
      doc.querySelectorAll('address, .demo-bar, .demo-banner, .demo-notice').forEach(node => node.remove());
      const style = doc.createElement('style');
      style.textContent = '.imported-business-section{padding:clamp(3rem,7vw,6rem) 1.5rem}.imported-business-content{max-width:1100px;margin:auto}.imported-business-content p{max-width:75ch;line-height:1.75;margin:1rem 0}[hidden]{display:none!important}body{overflow-x:hidden}main h1,main h2{overflow-wrap:anywhere;max-width:100%}main img{max-width:100%}.reveal,[data-reveal],.fade-in{opacity:1!important;transform:none!important}header .brand,header .wordmark,header .logo,header .site-brand{font-weight:800;overflow-wrap:anywhere;max-width:320px}';
      if (/^#[0-9a-f]{6}$/i.test(colorInput.value)) {
        const rgb = colorInput.value.slice(1).match(/../g).map(hex => parseInt(hex, 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
        const luminance = .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
        const buttonText = luminance > .179 ? '#000' : '#fff';
        const variables = ['accent','gold','brand','primary','green','g','gold-light','color-primary','brand-color','accent-color'].map(key => `--${key}:${colorInput.value}!important`).join(';');
        style.textContent += `:root,body{${variables}}.btn,.button,.cta,.primary,.btn-primary,.button-primary,button[type=submit]{background:${colorInput.value}!important;border-color:${colorInput.value}!important;color:${buttonText}!important}h1 em,h1 span,.eyebrow,.kicker{color:${colorInput.value}!important}`;
      }
      doc.head.append(style);
      doc.querySelectorAll('a,button,input,select,textarea').forEach(node => node.removeAttribute('tabindex'));
      const details = { website: urlInput.value, email: emailInput.value.trim(), phone: phoneInput.value.trim() };
      doc.querySelectorAll('a[href]').forEach(link => {
        const destination = previewDestination(link.getAttribute('href'), page, design.demo, details);
        link.setAttribute('data-preview-href', link.getAttribute('href'));
        link.setAttribute('href', destination.href || '#');
        if (destination.kind === 'section') link.setAttribute('href', destination.hash || '#');
        link.removeAttribute('target');
        if (destination.kind === 'unavailable') link.setAttribute('aria-disabled', 'true');
      });
      currentPage = page;
      frame.onload = () => {
        const preview = frame.contentDocument;
        if (!preview || current !== revision || !dialog.open) return;
        const closeMenus = () => {
          preview.querySelectorAll('header nav').forEach(nav => nav.classList.remove('open', 'is-open', 'active'));
          preview.querySelectorAll('header button[aria-expanded]').forEach(button => button.setAttribute('aria-expanded', 'false'));
          preview.body.classList.remove('menu-open', 'nav-open');
        };
        const scrollTo = targetHash => {
          let target;
          try { target = targetHash ? preview.getElementById(decodeURIComponent(targetHash.slice(1))) : preview.body; } catch {}
          if (target && !target.hidden) { target.scrollIntoView({behavior:'smooth', block:'start'}); closeMenus(); }
          else status.textContent = t('This section is not included in this concept preview.', 'Esta sección no está incluida en la vista conceptual.');
        };
        preview.addEventListener('submit', event => {
          event.preventDefault();
          status.textContent = t('Demo form: no information was sent. Choose this design to request your working website.', 'Formulario de ejemplo: no se envió información. Elige este diseño para solicitar tu sitio funcional.');
        });
        preview.addEventListener('click', event => {
          const link = event.target.closest('a[href]');
          if (link) {
            event.preventDefault();
            const destination = previewDestination(link.getAttribute('data-preview-href'), page, design.demo, details);
            if (destination.kind === 'section') scrollTo(destination.hash);
            else if (destination.kind === 'page') renderPreview({page: destination.href, hash: new URL(destination.href).hash});
            else if (destination.kind === 'quote') window.open(quote.href, '_blank', 'noopener,noreferrer');
            else if (destination.kind === 'external') window.open(destination.href, '_blank', 'noopener,noreferrer');
            else status.textContent = t('Add your website or contact details above to activate this link.', 'Añade el sitio o los datos de contacto arriba para activar este enlace.');
            return;
          }
          const button = event.target.closest('button');
          if (!button) return;
          if (button.matches('header button[aria-controls], header .menu-button, header .menu-toggle, header .menu')) {
            const nav = preview.getElementById(button.getAttribute('aria-controls')) || preview.querySelector('header nav');
            if (!nav) return;
            const open = button.getAttribute('aria-expanded') !== 'true';
            button.setAttribute('aria-expanded', String(open));
            nav.classList.toggle('open', open); nav.classList.toggle('is-open', open); nav.classList.toggle('active', open);
            preview.body.classList.toggle('menu-open', open); preview.body.classList.toggle('nav-open', open);
          } else if (button.type !== 'submit') {
            status.textContent = t('This action is a demonstration. Choose this design to request the working feature.', 'Esta acción es de ejemplo. Elige este diseño para solicitar la función completa.');
          }
        });
        preview.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenus(); });
        if (hash) scrollTo(hash);
      };
      frame.srcdoc = '<!doctype html>' + doc.documentElement.outerHTML;
      wrap.hidden = false;
      status.textContent = importSummary || t('Preview ready. Your edits are shown in the selected design.', 'Vista previa lista. Tus cambios aparecen en el diseño elegido.');
    } catch {
      if (current === revision && dialog.open) { wrap.hidden = !frame.hasAttribute('srcdoc'); status.textContent = t('This page could not load. Use Back to preview home or try another design.', 'No se pudo cargar esta página. Vuelve al inicio de la vista o prueba otro diseño.'); }
    }
  }

  async function importDetails() {
    importer?.abort();
    const controller = new AbortController();
    importer = controller;
    ++revision;
    currentPage = null;
    wrap.hidden = true;
    importButton.disabled = true;
    // Keep the last usable preview intact until the new import succeeds.
    importSummary = '';
    status.textContent = t('Reading your business details…', 'Leyendo los datos de tu negocio…');
    try {
      const response = await fetch(importEndpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlInput.value.trim() }), signal: controller.signal,
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => ({}));
        throw new Error(failure.error || 'Import unavailable');
      }
      const details = await response.json();
      if (controller.signal.aborted || !dialog.open) return;
      nameInput.value = details.name || '';
      descriptionInput.value = details.description || '';
      imageInput.value = safeImage(details.image);
      logoInput.value = safeImage(details.logo);
      servicesInput.value = (details.services || []).join('\n');
      emailInput.value = details.email || '';
      phoneInput.value = details.phone || '';
      importedImages = details.images || [];
      importedSections = Array.isArray(details.sections) ? details.sections : [];
      const missing = [!details.logo && t('logo', 'logo'), !details.image && t('photos', 'fotos'), !details.services?.length && t('services', 'servicios'), !details.color && t('brand color', 'color de marca')].filter(Boolean);
      importSummary = missing.length ? t('Some details could not be extracted automatically: ', 'No se pudieron extraer automáticamente algunos datos: ') + missing.join(', ') + t('. You can add or correct them above.', '. Puedes añadirlos o corregirlos arriba.') : t('Preview updated with your business details, logo, photos, services, and brand color.', 'Vista actualizada con los datos, logo, fotos, servicios y color de tu negocio.');
      colorInput.value = /^#[0-9a-f]{6}$/i.test(details.color || '') ? details.color : '#d6ad50';
      await renderPreview();
      syncPreviewMode();
    } catch (error) {
      if (!controller.signal.aborted && dialog.open) {
        console.warn('Website import failed:', error);
        status.textContent = t('We could not read this website. Enter your business name and description, then choose Update preview.', 'No pudimos leer este sitio. Introduce el nombre y la descripción de tu negocio y pulsa Actualizar vista previa.');
        nameInput.focus();
      }
    } finally {
      if (importer === controller) importButton.disabled = false;
    }
  }

  function open(index) {
    lastFocus = document.activeElement;
    select.value = String(index);
    currentPage = null;
    urlInput.value = section.querySelector('input').value;
    dialog.showModal();
    showingOriginal = !!sourceWebsite(urlInput.value);
    syncPreviewMode();
    setQuote();
    if (urlInput.value.trim()) importDetails();
    else { status.textContent = t('Enter a website URL, or type your business details below.', 'Introduce una URL o escribe los datos de tu negocio abajo.'); wrap.hidden = true; }
  }
  section.querySelector('form').addEventListener('submit', event => { event.preventDefault(); open(0); });
  cards.forEach(card => {
    const index = designs.findIndex(design => design.demo === card.querySelector('.template-demo')?.href && design.name === card.querySelector('h2')?.textContent.trim());
    if (index < 0) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'template-personal-preview';
    button.textContent = t('Business Preview', 'Vista de mi negocio');
    button.setAttribute('aria-label', t(`Preview ${designs[index].name} with my business`, `Ver ${designs[index].name} con mi negocio`));
    button.addEventListener('click', () => open(index));
    card.querySelector('.template-actions').append(button);
  });
  if (grid) {
    grid.addEventListener('click', event => {
      const trigger = event.target.closest('button[data-preview-index]');
      if (!trigger) return;
      const option = catalog[Number(trigger.dataset.previewIndex)];
      const index = designs.findIndex(design => design.name === option?.name);
      if (index >= 0) open(index);
    });
    grid.closest('.bam-templates').setAttribute('data-preview-ready', '');
  }
  dialog.querySelector('.preview-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    ++revision;
    importer?.abort();
    clearTimeout(updateTimer);
    frame.removeAttribute('srcdoc');
    originalFrame.removeAttribute('src');
    showingOriginal = false;
    section.querySelector('input').value = urlInput.value;
    lastFocus?.focus();
  });
  dialog.querySelector('.preview-import').addEventListener('submit', event => { event.preventDefault(); importDetails(); });
  dialog.querySelector('.preview-update').addEventListener('click', renderPreview);
  select.addEventListener('change', () => { currentPage = null; renderPreview(); });
  dialog.querySelector('.preview-home').addEventListener('click', () => { currentPage = null; renderPreview(); });
  [nameInput, descriptionInput, imageInput, colorInput, logoInput, servicesInput, emailInput, phoneInput].forEach(input => input.addEventListener('input', () => {
    importSummary = '';
    clearTimeout(updateTimer);
    updateTimer = setTimeout(renderPreview, 350);
  }));
  urlInput.addEventListener('input', () => { setQuote(); syncPreviewMode(); });
  dialog.querySelector('.preview-mobile').addEventListener('click', event => {
    const mobile = wrap.classList.toggle('is-mobile');
    event.currentTarget.setAttribute('aria-pressed', String(mobile));
  });
})();
