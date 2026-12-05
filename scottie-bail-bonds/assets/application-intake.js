(() => {
  const form = document.querySelector('#application-intake');
  const section = document.querySelector('#online-intake');
  const start = document.querySelector('#start-application');
  const heading = document.querySelector('#intake-heading');
  const status = document.querySelector('#intake-status');
  const submit = form.querySelector('button[type="submit"]');

  // The portfolio copy uses a different hosting project.
  if (location.pathname.startsWith('/scottie-bail-bonds/')) return;

  const unavailable = 'We couldn’t send your request. Please try again or call (727) 323-1110.';
  let requestId;

  start.addEventListener('click', () => heading.focus({ preventScroll: true }));
  form.addEventListener('input', () => { requestId = undefined; });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled) return;

    const data = Object.fromEntries(new FormData(form));
    requestId ??= crypto.randomUUID();
    const fields = [...form.querySelectorAll('input')];
    fields.forEach((field) => { field.readOnly = true; });
    submit.disabled = true;
    status.textContent = 'Sending your request…';

    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, requestId }),
        signal: AbortSignal.timeout(12000),
      });
      const result = await response.json();
      if (!response.ok || result.received !== true) {
        status.textContent = response.status === 400 && result.message
          ? result.message : unavailable;
        return;
      }

      form.reset();
      form.hidden = true;
      status.textContent = 'Your callback request was sent to Scottie Bonding Agency.';
    } catch {
      status.textContent = unavailable;
    } finally {
      submit.disabled = false;
      fields.forEach((field) => { field.readOnly = false; });
      status.focus();
    }
  });

  fetch(form.action, { signal: AbortSignal.timeout(5000) })
    .then(async (response) => {
      if (response.ok && (await response.json()).enabled === true) {
        section.hidden = false;
        start.hidden = false;
      }
    })
    .catch(() => {});
})();
