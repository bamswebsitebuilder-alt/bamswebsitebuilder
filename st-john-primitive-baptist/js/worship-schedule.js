/* Sunday worship uses Clearwater's local time, including daylight saving changes. */
(() => {
  'use strict';
  const formatter = new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'});
  function easternParts(date) {
    return Object.fromEntries(formatter.formatToParts(date).filter(p => p.type !== 'literal').map(p => [p.type, Number(p.value)]));
  }
  function easternInstant(year, month, day, hour = 9, minute = 30) {
    const target = Date.UTC(year, month - 1, day, hour, minute);
    let guess = target;
    for (let i = 0; i < 3; i++) {
      const p = easternParts(new Date(guess));
      guess += target - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    }
    return guess;
  }
  function nextSundayService(now = new Date()) {
    const local = easternParts(now), day = new Date(Date.UTC(local.year, local.month - 1, local.day));
    day.setUTCDate(day.getUTCDate() + (7 - day.getUTCDay()) % 7);
    let start = easternInstant(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate());
    const scheduledWindow = now.getTime() >= start && now.getTime() < start + 3 * 3600000;
    if (now.getTime() >= start + 3 * 3600000) {
      day.setUTCDate(day.getUTCDate() + 7);
      start = easternInstant(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate());
    }
    return {start, scheduledWindow};
  }
  window.StJohnWorshipSchedule = {nextSundayService};
})();
