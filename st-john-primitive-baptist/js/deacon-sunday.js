const EASTERN = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric'
});
const DISPLAY = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', dateStyle: 'long'
});

// Fill only with church-approved public roster entries, keyed by Sunday 1 through 5.
const DEACONS_BY_SUNDAY = Object.freeze({});

export function nextDeaconSunday(instant = new Date(), schedule = DEACONS_BY_SUNDAY) {
  const parts = Object.fromEntries(EASTERN.formatToParts(instant).map(({type, value}) => [type, Number(value)]));
  const sunday = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  sunday.setUTCDate(sunday.getUTCDate() + ((7 - sunday.getUTCDay()) % 7));
  const ordinal = Math.ceil(sunday.getUTCDate() / 7);
  const assignment = schedule[ordinal];
  return {ordinal, date: sunday.toISOString().slice(0, 10), displayDate: DISPLAY.format(sunday),
    deacon: typeof assignment === 'string' ? assignment.trim() : ''};
}

if (typeof document !== 'undefined') {
  const card = document.querySelector('#membership-deacon');
  const date = document.querySelector('#membership-deacon-date');
  const name = document.querySelector('#membership-deacon-name');
  if (card && date && name) {
    const update = () => {
      const next = nextDeaconSunday();
      card.hidden = !next.deacon;
      date.dateTime = next.date;
      date.textContent = next.displayDate;
      name.textContent = next.deacon;
    };
    update();
    if (Object.keys(DEACONS_BY_SUNDAY).length) {
      window.setInterval(update, 60000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
    }
  }
}
