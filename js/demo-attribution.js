(() => {
  'use strict';
  // Real client sites provide their own footer and working contact/booking links.
  if (document.body?.hasAttribute('data-bam-client-site')) return;
  const spanish = document.documentElement.lang.toLowerCase().startsWith('es') || location.pathname.includes('/es/');
  const demoDesigns = {"/gather-co": "Gather & Co.", "/afterhours": "AFTERHOURS", "/bams-original": "BAM Classic", "/titan-athletics": "Titan Athletics", "/ember-sage-kitchen": "Ember Sage", "/blend-lab": "G3 Blend Lab", "/blush-bloom": "Blush Bloom", "/rainforest-glow": "Rainforest Glow", "/connectsphere": "ConnectSphere", "/velocity-drive-rentals": "Velocity Drive Rentals", "/fleetflow": "FleetFlow", "/gulf-coast-pro-wash": "Gulf Coast Pro Wash", "/evergreen-lawn-care": "EverGreen Lawn Care", "/roofing-starter": "Summit Roofing Co.", "/roofing-premium": "IronPeak Roofing", "/hvac-starter": "Coastal Air Comfort", "/hvac-premium": "Precision Climate", "/medical-office-starter": "Harbor Health Clinic", "/medical-office-premium": "Everwell Medical", "/dentist-office-starter": "BrightBay Dental", "/dentist-office-premium": "Pearl & Pine Dentistry", "/construction-starter": "StoneLine Construction", "/construction-premium": "Forge & Frame Builders", "/fitness-starter": "CoreRise Fitness", "/fitness-premium": "Forge Athletics Club", "/coffee-shop-starter": "Ember Cup Coffee", "/coffee-shop-premium": "Juniper & Roast", "/auto-repair-starter": "Bayline Auto Care", "/auto-repair-premium": "TorqueWorks Garage", "/afterhours-premium": "AFTERHOURS Premium"};
  const demoPath = '/' + location.pathname.replace(/^\/es(?=\/)/, '').split('/').filter(Boolean)[0];
  const design = demoDesigns[demoPath];
  const contactUrl = (spanish ? 'https://www.bamswebsitebuilder.com/es/contact' : 'https://www.bamswebsitebuilder.com/contact') + (design ? '?template=' + encodeURIComponent(design) : '');
  const canonicalUrl = `https://www.bamswebsitebuilder.com${location.pathname.endsWith('/') ? location.pathname : `${location.pathname}/`}`;

  if (!document.querySelector('link[rel="canonical"]')) {
    const canonical = document.createElement('link');
    canonical.rel = 'canonical';
    canonical.href = canonicalUrl;
    document.head.append(canonical);
  }
  if (!document.querySelector('meta[property="og:title"]')) {
    const socialMeta = [
      ['og:title', document.title],
      ['og:description', document.querySelector('meta[name="description"]')?.content || 'Professional demo website created by Bam’s Website Builder™.'],
      ['og:url', canonicalUrl],
      ['og:type', 'website']
    ];
    socialMeta.forEach(([property, content]) => {
      const meta = document.createElement('meta');
      meta.setAttribute('property', property);
      meta.content = content;
      document.head.append(meta);
    });
  }

  document.querySelectorAll('form input, form select, form textarea').forEach((field, index) => {
    if (field.type === 'hidden' || field.type === 'submit' || field.closest('label') || field.labels?.length) return;
    const text = field.placeholder || field.name || `${spanish ? 'Campo' : 'Field'} ${index + 1}`;
    field.setAttribute('aria-label', field.getAttribute('aria-label') || text);
  });

  document.querySelectorAll('.contact-form:not([data-demo-preview])').forEach((form) => {
    form.action = contactUrl;
    form.method = 'get';
  });
  const quotePattern = /quote|estimate|consultation|free quote|request service|cotizaci[oó]n|presupuesto|estimado|consulta|solicitar servicio/i;
  document.querySelectorAll('a').forEach((link) => {
    const text = `${link.textContent} ${link.getAttribute('aria-label') || ''}`.trim();
    if (quotePattern.test(text) && !link.hasAttribute('data-template-action')) link.href = contactUrl;
  });
  const creditPattern = /(?:portfolio demonstration created by|demo website designed by|demo website by|fictional demo created by|demo concept by|website powered by|website created by|powered by|demo by|sitio web desarrollado por|desarrollado por|sitio web creado por)\s+BAM(?:'|’)?s Website Builder(?:™)?/i;
  let hasFooterCredit = false;
  document.querySelectorAll('footer, .footer').forEach((footer) => {
    if (footer.closest('blockquote')) return;
    if (creditPattern.test(footer.textContent)) hasFooterCredit = true;
    footer.querySelectorAll('*').forEach((node) => {
      if (node.children.length !== 0 || node.closest('a')) return;
      const original = node.textContent || '';
      const match = original.match(creditPattern);
      if (!match) return;
      const link = document.createElement('a');
      link.className = 'bam-credit-link';
      link.href = 'https://www.bamswebsitebuilder.com/';
      link.textContent = spanish ? 'Sitio web creado por Bam’s Website Builder™' : 'Website created by Bam’s Website Builder™';
      node.replaceChildren(original.slice(0, match.index), link, original.slice(match.index + match[0].length));
    });
  });
  if (!document.querySelector('.bam-demo-credit')) {
    const credit = document.createElement('nav');
    credit.className = 'bam-demo-credit';
    credit.setAttribute('aria-label', spanish ? 'Enlaces de la plantilla' : 'Template links');
    const brand = hasFooterCredit ? '' : `<a href="https://www.bamswebsitebuilder.com/">${spanish ? 'Sitio creado por' : 'Website created by'} Bam’s Website Builder™</a>`;
    // Kade Mercer is actual client work, not a fictional demo.
    const label = demoPath === '/kade-mercer' ? '' : `<span>${spanish ? 'Sitio de demostración' : 'Demo website'}</span>`;
    // Footerless app-style demos already have this attribution bar; do not add a new footer.
    const year = document.querySelector('footer, [role="contentinfo"], .site-footer, .footer')
      ? '' : '<span>© <span data-copyright-year>' + new Date().getFullYear() + '</span> ·</span>';
    credit.innerHTML = `${label}${year}${brand}
      <a href="${spanish ? '/es/templates' : '/templates'}">${spanish ? 'Volver a plantillas' : 'Back to templates'}</a>
      <a href="${contactUrl}">${spanish ? 'Elegir este diseño' : 'Choose this design'}</a>`;
    document.body.append(credit);
  }
  const style = document.createElement('style');
  style.textContent = `
    .bam-credit-link {color:inherit;text-decoration:underline;text-underline-offset:3px}
    body nav.bam-demo-credit {position:static;display:flex;flex-wrap:wrap;align-items:center;
      justify-content:center;gap:0 20px;width:100%;height:auto;margin:0;padding:4px 16px;
      box-sizing:border-box;background:#181818;color:#ededed;border-top:1px solid #646464;
      font:500 .875rem/1.4 system-ui,sans-serif;text-align:center}
    body nav.bam-demo-credit > a {display:inline-flex;align-items:center;min-height:44px;color:#fff!important;
      text-decoration:underline;text-underline-offset:3px;font:inherit;letter-spacing:normal;text-transform:none}
    body nav.bam-demo-credit > a:focus-visible {outline:2px solid #fff;outline-offset:2px}
  `;
  document.head.append(style);
})();

// Share the footer updater without depending on the host site's layout or analytics.
(() => {
  if (document.getElementById('bam-copyright-year-script')) return;
  const script = document.createElement('script');
  script.id = 'bam-copyright-year-script';
  script.src = '/js/copyright-year.js';
  document.head.append(script);
})();
