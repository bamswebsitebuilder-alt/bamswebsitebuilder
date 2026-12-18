(() => {
  'use strict';
  const form = document.querySelector('#visitor-signup-form');
  if (!form) return;
  const button = form.querySelector('button[type="submit"]');
  const status = document.querySelector('#visitor-signup-status');
  button.disabled = true;
  const serviceStatus = document.querySelector('#visitor-service-status');
  const badge = document.querySelector('#visitor-captcha');
  let loading, widgetId, pending = false;
  const siteKey = '6LdMWewtAAAAALhvTMsECRl5Tn3pyITZ2nsrv_JD';

  async function checkService() {
    try {
      const response = await fetch('/api/st-john-visitors', {signal: AbortSignal.timeout(12000)});
      if (!response.ok || (await response.json()).ready !== true) throw new Error('Service unavailable');
      button.disabled = false;
      serviceStatus.textContent = '';
    } catch {
      button.disabled = true;
      serviceStatus.textContent = 'Online visitor signup is temporarily unavailable. Please call (727) 443-1861 or email sjPBc@tampabay.rr.com to connect with the church.';
    }
  }
  checkService();

  function prepareCaptcha() {
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const timeout = setTimeout(() => { script.remove(); reject(new Error('Verification timeout')); }, 15000);
      script.src = 'https://www.google.com/recaptcha/api.js?render=explicit';
      script.async = true;
      script.onload = () => {
        if (!window.grecaptcha) { clearTimeout(timeout); reject(new Error('Verification unavailable')); return; }
        window.grecaptcha.ready(() => {
          try { widgetId = window.grecaptcha.render(badge, {sitekey: siteKey, size: 'invisible', badge: 'inline'}); clearTimeout(timeout); resolve(); }
          catch (error) { clearTimeout(timeout); reject(error); }
        });
      };
      script.onerror = () => { clearTimeout(timeout); script.remove(); reject(new Error('Verification unavailable')); };
      document.head.appendChild(script);
    }).catch(error => { loading = undefined; throw error; });
    return loading;
  }

  form.addEventListener('focusin', () => prepareCaptcha().catch(() => {}), {once: true});
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || !form.reportValidity()) return;
    pending = true;
    button.disabled = true;
    button.textContent = 'Sending…';
    status.textContent = 'Sending your visitor signup…';
    let tokenTimeout;
    try {
      await prepareCaptcha();
      const token = await Promise.race([
        window.grecaptcha.execute(widgetId, {action: 'st_john_visitor'}),
        new Promise((resolve, reject) => { tokenTimeout = setTimeout(() => reject(new Error('Verification timeout')), 15000); })
      ]);
      clearTimeout(tokenTimeout);
      const fields = new FormData(form);
      const response = await fetch('/api/st-john-visitors', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({name: fields.get('name'), email: fields.get('email'), phone: fields.get('phone'),
          visitType: fields.get('visitType'), visitDate: fields.get('visitDate'), guests: fields.get('guests'), visitNotes: fields.get('visitNotes'),
          consent: fields.get('consent') === 'yes', companyWebsite: fields.get('companyWebsite'), token}),
        signal: AbortSignal.timeout(35000)
      });
      if (!response.ok || (await response.json()).ok !== true) throw new Error('Signup not accepted');
      form.reset();
      status.textContent = 'Thank you! Your first-time visitor signup has been sent to St. John. We look forward to welcoming you.';
      status.dataset.state = 'success';
      status.focus();
    } catch {
      clearTimeout(tokenTimeout);
      status.textContent = 'Your signup could not be confirmed. Your details are still here. Please try again, or call (727) 443-1861 to connect with the church.';
      status.dataset.state = 'error';
    } finally {
      pending = false;
      button.disabled = false;
      button.textContent = 'Send My Visitor Signup';
    }
  });
})();
