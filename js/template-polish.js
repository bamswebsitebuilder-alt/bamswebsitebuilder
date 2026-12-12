(() => {
  'use strict';
  const body = document.body;
  if (!body?.hasAttribute('data-template-polish')) return;
  const spanish = document.documentElement.lang.startsWith('es');
  const words = spanish ? {
    menu:'Menú', open:'Abrir menú', close:'Cerrar menú', name:'Nombre completo', email:'Correo electrónico', phone:'Teléfono', date:'Fecha', service:'Servicio', message:'Mensaje',
    preview:'Vista previa de demostración. No se ha enviado ninguna solicitud ni confirmado ninguna reserva.',
    note:'Demostración: utiliza datos de ejemplo. Este formulario no envía información.',
    selected:'seleccionado. Completa los datos para ver una vista previa.',
    later:'La fecha de devolución debe ser posterior a la recogida.', results:'vehículos de demostración', noResults:'No hay vehículos en esta categoría. Prueba otra opción.'
  } : {
    menu:'Menu', open:'Open menu', close:'Close menu', name:'Full name', email:'Email address', phone:'Phone number', date:'Date', service:'Service', message:'Message',
    preview:'Demo preview ready. No request has been sent and no appointment or booking is confirmed.',
    note:'Demo only: use sample details. This form does not send information.',
    selected:'selected. Add your details below to preview an inquiry.',
    later:'Return date must be later than pickup date.', results:'demo vehicles', noResults:'No vehicles match this category. Try another option.'
  };
  const main = document.querySelector('main');
  if (main && !document.querySelector('a[href="#main-content"]')) {
    if (!main.id) main.id = 'main-content';
    main.setAttribute('tabindex', '-1');
    const skip = document.createElement('a');
    skip.className = 'template-skip';
    skip.href = '#' + main.id;
    skip.textContent = spanish ? 'Saltar al contenido' : 'Skip to content';
    body.prepend(skip);
  }

  // Keep labels visible without changing field names or application handlers.
  let sequence = 0;
  document.querySelectorAll('form input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]), form select, form textarea').forEach(field => {
    if (!field.id) field.id = 'template-field-' + (++sequence);
    if (/^(?:Field|Campo) \d+$/.test(field.getAttribute('aria-label') || '')) field.removeAttribute('aria-label');
    if (field.labels?.length) return;
    const parentLabel = field.parentElement?.querySelector(':scope > label');
    if (parentLabel && !parentLabel.htmlFor) {
      parentLabel.htmlFor = field.id;
      return;
    }
    const fallback = field.type === 'email' ? words.email : field.type === 'tel' ? words.phone : field.type === 'date' ? words.date : field.tagName === 'SELECT' ? words.service : field.tagName === 'TEXTAREA' ? words.message : words.name;
    const raw = field.getAttribute('aria-label') || field.placeholder || fallback;
    const text = /^(?:Field|Campo) \d+$/.test(raw) ? fallback : raw;
    const wrapper = document.createElement('div');
    wrapper.className = 'template-field' + (field.tagName === 'TEXTAREA' ? ' template-field--wide' : '');
    const label = document.createElement('label');
    label.className = 'template-field-label';
    label.htmlFor = field.id;
    label.textContent = text;
    field.before(wrapper);
    wrapper.append(label, field);
  });
  document.querySelectorAll('input[type="email"]').forEach(field => { if (!field.autocomplete) field.autocomplete = 'email'; });
  document.querySelectorAll('input[type="tel"]').forEach(field => { if (!field.autocomplete) field.autocomplete = 'tel'; });
  document.querySelectorAll('.toast,.form-status,#form-message,.result,#result,#toast').forEach(status => {
    if (!status.hasAttribute('role')) status.setAttribute('role','status');
    if (!status.hasAttribute('aria-live')) status.setAttribute('aria-live','polite');
  });
  const today = () => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  };
  document.querySelectorAll('[data-future-date]').forEach(field => { if (!field.min || field.min < today()) field.min = today(); });

  function feedback(form) {
    let output = form.querySelector('.template-form-feedback');
    if (!output) {
      output = document.createElement('p');
      output.className = 'template-form-feedback';
      output.setAttribute('role','status');
      output.setAttribute('aria-live','polite');
      form.append(output);
    }
    return output;
  }
  document.querySelectorAll('form[data-demo-preview]').forEach(form => {
    if (!form.querySelector('.form-note,.template-preview-note')) {
      const note = document.createElement('p');
      note.className = 'template-preview-note';
      note.textContent = words.note;
      form.append(note);
    }
    feedback(form);
    form.addEventListener('input', () => { feedback(form).textContent = ''; });
  });
  document.addEventListener('submit', event => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (form.matches('[data-demo-preview]')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!form.reportValidity()) return;
      feedback(form).textContent = words.preview;
    }
    if (form.matches('[data-industry-quick]')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!form.reportValidity()) return;
      chooseService(new FormData(form).get('service'));
    }
  }, true);

  function chooseService(service) {
    const form = document.querySelector('[data-demo-preview]');
    const field = form?.querySelector('[name="service"]');
    if (!field) return;
    if ([...field.options].some(option => option.value === service)) field.value = service;
    feedback(form).textContent = String(service) + ' ' + words.selected;
    document.getElementById('contact')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    const name = form.querySelector('[name="name"]');
    if (name) name.focus({preventScroll:true});
  }
  document.querySelectorAll('a[data-service]').forEach(link => link.addEventListener('click', event => {
    event.preventDefault();
    chooseService(link.dataset.service);
  }));

  // Supply a compact menu only to headers that had no phone navigation control.
  document.querySelectorAll('[data-template-nav]').forEach((nav,index) => {
    if (!nav.id) nav.id = 'template-navigation-' + index;
    const host = nav.parentElement;
    host.classList.add('template-nav-host');
    const button = document.createElement('button');
    button.className = 'template-nav-toggle';
    button.type = 'button';
    button.textContent = words.menu;
    button.setAttribute('aria-label', words.open);
    button.setAttribute('aria-controls',nav.id);
    button.setAttribute('aria-expanded','false');
    nav.before(button);
    const setOpen = (open, restore=false) => {
      nav.toggleAttribute('data-open',open);
      button.setAttribute('aria-expanded',String(open));
      button.setAttribute('aria-label',open ? words.close : words.open);
      if (restore) button.focus();
    };
    button.addEventListener('click', () => setOpen(!nav.hasAttribute('data-open')));
    nav.addEventListener('click', event => { if (event.target.closest('a[href]')) setOpen(false); });
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && nav.hasAttribute('data-open')) setOpen(false,true); });
    document.addEventListener('click', event => { if (!host.contains(event.target)) setOpen(false); });
    window.addEventListener('resize', () => { if (innerWidth > 850) setOpen(false); });
  });
  // Existing menu handlers remain authoritative; add Escape and accurate state labels.
  document.querySelectorAll('button[aria-controls]:not(.template-nav-toggle)').forEach(button => {
    const nav = document.getElementById(button.getAttribute('aria-controls'));
    if (!nav || !button.closest('header,.header,.site-header,.topbar') || !button.matches('[data-demo-menu],.menu,.menu-toggle,.menu-button,.mobile-menu-btn')) return;
    const sync = () => {
      if (!button.getClientRects().length) return;
      const open = nav.classList.contains('open') || nav.hasAttribute('data-open') || (body.classList.contains('mobile-open') && button.classList.contains('menu-button'));
      button.setAttribute('aria-expanded',String(open));
      button.setAttribute('aria-label',open ? words.close : words.open);
    };
    new MutationObserver(sync).observe(nav,{attributes:true,attributeFilter:['class','hidden']});
    new MutationObserver(sync).observe(body,{attributes:true,attributeFilter:['class']});
    document.addEventListener('keydown',event => { if (event.key==='Escape' && button.getAttribute('aria-expanded')==='true') { button.click(); button.focus(); } });
    sync();
  });
  const header = document.querySelector('header,.header,.site-header,.topbar');
  if (header) {
    const offset = () => document.documentElement.style.setProperty('--template-header-offset',Math.ceil(header.getBoundingClientRect().height)+'px');
    offset();
    new ResizeObserver(offset).observe(header);
  }

  // A rental search uses the choices rather than discarding them at the next page.
  const rentalBooking=document.querySelector('[data-rental-booking]');
  if(rentalBooking && !rentalBooking.querySelector('.template-preview-note')){const note=document.createElement('p');note.className='template-preview-note';note.textContent=spanish?'Estimación de demostración. No se reserva ni se paga ningún vehículo.':'Demo estimate only. No vehicle is booked and no payment is taken.';rentalBooking.append(note);}
  const rentalSearch = document.querySelector('[data-rental-search]');
  const pickup = document.querySelector('[data-rental-search] [name="pickup"], [data-rental-booking] #pickup');
  const returned = document.querySelector('[data-rental-search] [name="return"], [data-rental-booking] #return');
  function validateRental() {
    if (!pickup || !returned) return;
    pickup.min = today();
    returned.min = pickup.value ? new Date(new Date(pickup.value+'T12:00:00').getTime()+86400000).toISOString().slice(0,10) : today();
    returned.setCustomValidity(returned.value && pickup.value && returned.value <= pickup.value ? words.later : '');
  }
  pickup?.addEventListener('input',validateRental);
  returned?.addEventListener('input',validateRental);
  validateRental();
  rentalSearch?.addEventListener('submit',event => {
    event.preventDefault();
    validateRental();
    if (!rentalSearch.reportValidity()) return;
    const url = new URL((spanish?'/es':'')+'/velocity-drive-rentals/fleet',location.origin);
    for (const [key,value] of new FormData(rentalSearch)) url.searchParams.set(key,String(value));
    location.assign(url);
  });
  if (body.dataset.templateBrand === 'rental') {
    const query = new URLSearchParams(location.search);
    for (const key of ['pickup','return','location']) {
      const field = document.querySelector(`[data-rental-booking] [name="${key}"], [data-rental-booking] #${key}`);
      if (field && query.has(key)) field.value = query.get(key);
    }
    validateRental();
    const cards = [...document.querySelectorAll('.vehicle-card')];
    const category = query.get('class');
    if (category && category !== 'All vehicles' && cards.length) {
      let count=0;
      for (const card of cards) { const matches=card.querySelector('.pill')?.textContent.trim().toLowerCase() === category.toLowerCase(); card.hidden=!matches; if(matches)count++; }
      const status=document.createElement('p');
      status.className='template-form-feedback';
      status.setAttribute('role','status');
      status.textContent=count ? `${count} ${words.results} · ${category}` : words.noResults;
      cards[0].parentElement.before(status);
    }
    document.addEventListener('click',event => {
      const button=event.target.closest('[data-vehicle]');
      if(!button) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const url=new URL((spanish?'/es':'')+'/velocity-drive-rentals/booking',location.origin);
      url.searchParams.set('vehicle',button.dataset.vehicle);
      for(const key of ['pickup','return','location']) if(query.has(key))url.searchParams.set(key,query.get(key));
      location.assign(url);
    },true);
  }
  body.setAttribute('data-template-enhanced','');
})();
