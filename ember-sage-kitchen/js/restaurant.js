(() => {
  'use strict';
  const form = document.getElementById('bookingForm');
  const date = document.getElementById('bookingDate');
  const time = document.getElementById('bookingTime');
  const message = document.getElementById('formMessage');
  const now = new Date();
  const localToday = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  date.min = localToday;

  function updateTimes() {
    date.setCustomValidity('');
    time.replaceChildren(new Option('Select a time', ''));
    message.textContent = '';
    if (!date.value) {
      time.replaceChildren(new Option('Select a date first', ''));
      return;
    }
    const day = new Date(date.value + 'T12:00:00').getDay();
    if (day === 1) {
      date.setCustomValidity('We are closed on Mondays. Please choose Tuesday through Sunday.');
      time.replaceChildren(new Option('Closed Mondays', ''));
      date.reportValidity();
      return;
    }
    // Last seating is 30 minutes before the closing time displayed in the footer.
    const slots = [];
    if (day === 0 || day === 6) for (let h = 10; h < 14; h++) slots.push(h * 60, h * 60 + 30);
    const close = day === 0 ? 20 : day === 5 || day === 6 ? 22 : 21;
    for (let h = 16; h < close; h++) slots.push(h * 60, h * 60 + 30);
    for (const minutes of slots) {
      if (date.value === localToday && minutes <= now.getHours() * 60 + now.getMinutes()) continue;
      const hour = Math.floor(minutes / 60);
      const label = `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
      time.add(new Option(label, label));
    }
    if (time.options.length === 1) {
      date.setCustomValidity('There are no remaining times for this date. Please choose another date.');
      time.replaceChildren(new Option('No times remaining', ''));
    }
  }
  date.addEventListener('change', updateTimes);
  form.addEventListener('input', () => { message.textContent = ''; });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const readableDate = new Date(date.value + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    message.textContent = `Demo preview: ${document.getElementById('partySize').value} on ${readableDate} at ${time.value}. No reservation has been sent or confirmed.`;
  });
})();
