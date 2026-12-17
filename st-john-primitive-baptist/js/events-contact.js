(() => {
  'use strict';
  // Automatic year change, including when a page stays open over New Year.
  let yearTimer;
  function updateYear() {
    clearTimeout(yearTimer);
    const now = new Date();
    document.querySelectorAll('[data-current-year],#year').forEach(el => {
      el.textContent = String(now.getFullYear());
    });
    const nextYear = new Date(now.getFullYear() + 1, 0, 1, 0, 0, 1);
    yearTimer = setTimeout(updateYear, Math.max(1000, Math.min(nextYear - now, 86400000)));
  }
  updateYear();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) updateYear(); });
  window.addEventListener('pageshow', updateYear);

  // Events page: filter the verified recurring schedule.
  const filters = document.querySelector('#event-filters');
  const cards = [...document.querySelectorAll('[data-event-day]')];
  const count = document.querySelector('#event-count');
  if (filters && count && cards.length) {
    const buttons = [...filters.querySelectorAll('[data-day]')];
    const select = day => {
      let visible = 0;
      cards.forEach(card => {
        card.hidden = day !== 'all' && card.dataset.eventDay !== day;
        if (!card.hidden) visible++;
      });
      buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.day === day)));
      count.textContent = `Showing ${visible} weekly ${visible === 1 ? 'gathering' : 'gatherings'}.`;
    };
    buttons.forEach(button => button.addEventListener('click', () => select(button.dataset.day)));
    select('all');
    filters.hidden = false;
  }

  // Contact page: prepare an email in the visitor's email app. Nothing is sent here.
  const form = document.querySelector('#contact-form');
  const submit = document.querySelector('#prepare-email');
  const status = document.querySelector('#email-status');
  if (form && submit && status) {
    submit.hidden = false;
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const fields = new FormData(form);
      const name = String(fields.get('name') || '').trim();
      const email = String(fields.get('email') || '').trim();
      const topic = String(fields.get('topic') || 'General inquiry');
      const message = String(fields.get('message') || '').trim();
      if (!name || !message) { status.textContent = 'Please enter your name and message.'; return; }
      const body = `Name: ${name}\nReply email: ${email}\n\n${message}`;
      const url = `mailto:sjPBc@tampabay.rr.com?subject=${encodeURIComponent(topic)}&body=${encodeURIComponent(body)}`;
      status.textContent = 'Your email app should open with a draft. Review it and send it there. If it does not open, use the church email link or call us.';
      window.location.href = url;
    });
  }

  // Prayer Line signup uses a visitor-reviewed draft, not the visitor signup API.
  const prayerForm = document.querySelector('#prayer-signup-form');
  const prayerStatus = document.querySelector('#prayer-signup-status');
  if (prayerForm && prayerStatus) {
    prayerForm.addEventListener('submit', event => {
      event.preventDefault();
      if (!prayerForm.reportValidity()) return;
      const name = String(new FormData(prayerForm).get('name') || '').trim();
      if (!name) { prayerStatus.textContent = 'Please enter your name.'; return; }
      const body = `Hello St. John,\r\n\r\nI’d like to sign up for the Prayer Line. Please send me the details on how to join.\r\n\r\nName: ${name}`;
      prayerStatus.textContent = 'Nothing has been sent yet. Review and send the draft in your email app.';
      window.location.href = `mailto:sjPBc@tampabay.rr.com?subject=Prayer%20Line%20Signup&body=${encodeURIComponent(body)}`;
    });
    prayerForm.hidden = false;
  }

  // Load Google Maps only when requested; the directions link is always available.
  const mapButton = document.querySelector('#load-church-map');
  const map = document.querySelector('#church-map');
  if (mapButton && map) {
    mapButton.hidden = false;
    mapButton.addEventListener('click', () => {
      const frame = document.createElement('iframe');
      frame.src = 'https://maps.google.com/maps?q=1002%20Palmetto%20Street%20Clearwater%20FL%2033755&output=embed';
      frame.title = 'Map to St. John Primitive Baptist Church, 1002 Palmetto Street, Clearwater';
      frame.loading = 'lazy';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      map.replaceChildren(frame);
      map.classList.add('is-loaded');
    });
  }
})();
