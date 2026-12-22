"use strict";
(() => {
  const audio = typeof Audio === "function" ? new Audio() : null;
  let version = 0;
  const clip = (key, bank) => Object.prototype.hasOwnProperty.call(bank, key) ? bank[key] : null;
  const stop = () => {
    version++;
    if (audio) {
      audio.onerror = null;
      audio.pause();
    }
  };
  function play(key, onError, bank = window.taleTallyClips || {}) {
    stop();
    const token = version;
    const data = clip(key, bank);
    let reported = false;
    const fail = () => {
      if (token !== version || reported) return;
      reported = true;
      onError();
    };
    if (!audio || !data) { fail(); return; }
    try {
      audio.onerror = fail;
      audio.src = "data:audio/mpeg;base64," + data;
      audio.play()?.catch(error => { if (error?.name !== "AbortError") fail(); });
    } catch { fail(); }
  }
  window.taleTallyHear = {play, stop, has: (key, bank = window.taleTallyClips || {}) => Boolean(audio && clip(key, bank))};
})();
