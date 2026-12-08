(() => {
  const form = document.querySelector('[data-review-form]');
  if (!form || !window.fetch || !window.AbortController) return;
  const native = new URL(form.action);
  const thanks = new URL(form.elements._next.value);
  const es = document.documentElement.lang.startsWith('es');
  const thankYouPath = es ? '/es/review-thank-you' : '/review-thank-you';
  if (native.origin !== 'https://formsubmit.co' || !/^\/[^/]+$/.test(native.pathname) ||
      thanks.origin !== 'https://www.bamswebsitebuilder.com' || thanks.pathname !== thankYouPath) return;

  const t = (en, spanish) => es ? spanish : en;
  const status = form.querySelector('[data-review-status]');
  const submit = form.querySelector('[type="submit"]');
  const draft = form.querySelector('[data-review-draft]');
  const copy = form.querySelector('[data-review-copy]');
  const manual = form.querySelector('[data-review-manual]');
  const subject = t('Free Website Review Request', 'Solicitud de revisión gratuita');
  const emailLink = draft.getAttribute('href') + '?subject=' + encodeURIComponent(subject);
  const fields = [
    ['Name', t('Name', 'Nombre')],
    ['email', t('Email', 'Correo electrónico')],
    ['Website URL', t('Website', 'Sitio web')],
    ['Review Goals', t('What I’d like to improve', 'Qué me gustaría mejorar')]
  ];
  const details = () => fields.map(([name, label]) => {
    const value = form.elements.namedItem(name).value.trim();
    return value ? label + ': ' + value : '';
  }).filter(Boolean).join('\r\n\r\n');
  const manualCopy = (value) => {
    manual.value = value;
    manual.hidden = false;
    manual.focus();
    manual.select();
  };
  const setDraft = () => {
    const url = emailLink + '&body=' + encodeURIComponent(details());
    draft.href = url.length <= 1900 ? url : emailLink;
    return url.length <= 1900;
  };
  copy.hidden = false;
  setDraft();
  form.addEventListener('input', setDraft);
  draft.addEventListener('click', event => {
    if (setDraft()) return;
    event.preventDefault();
    manualCopy(details());
    status.textContent = t('Your request is too long for a prefilled draft. Copy it below, then open a draft and paste it.',
      'Tu solicitud es demasiado larga para un borrador rellenado. Cópiala abajo y pégala en un borrador.');
    emptyDraft.hidden = false;
  });
  const emptyDraft = form.querySelector('[data-review-empty-draft]');
  emptyDraft.href = emailLink;
  copy.addEventListener('click', async () => {
    const value = details();
    if (!value) {
      status.textContent = t('Add your details first.', 'Escribe tus datos primero.');
      form.elements.namedItem('Name').focus();
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      status.textContent = t('Details copied. Paste them into an email and send it.', 'Datos copiados. Pégalos en un correo y envíalo.');
    } catch {
      manualCopy(value);
      status.textContent = t('Select and copy your details below.', 'Selecciona y copia tus datos abajo.');
    }
  });

  let busy = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !form.reportValidity()) return;
    if (form.elements._honey.value) {
      status.textContent = t('We couldn’t send this request.', 'No pudimos enviar esta solicitud.');
      return;
    }
    busy = true;
    submit.disabled = true;
    status.textContent = t('Sending your request…', 'Enviando tu solicitud…');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const data = Object.fromEntries(new FormData(form));
      const response = await fetch(native.origin + '/ajax' + native.pathname, {
        method: 'POST',
        headers: {'Content-Type': 'application/json', Accept: 'application/json'},
        body: JSON.stringify(data), signal: controller.signal
      });
      const result = response.ok ? await response.json() : null;
      if (result?.success !== true && result?.success !== 'true') throw new Error('Unconfirmed');
      location.assign(thankYouPath);
    } catch {
      status.textContent = t('We couldn’t confirm delivery. Your details are still here. You can email them instead.',
        'No pudimos confirmar la entrega. Tus datos siguen aquí. Puedes enviarlos por correo.');
    } finally {
      clearTimeout(timer);
      busy = false;
      submit.disabled = false;
    }
  });
})();
