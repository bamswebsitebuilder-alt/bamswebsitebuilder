const toggle=document.querySelector('.menu-toggle');
const navigation=document.querySelector('#navigation');
toggle.addEventListener('click',()=>{const open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));navigation.classList.toggle('open',open);});
document.addEventListener('keydown',event=>{if(event.key==='Escape'){document.querySelectorAll('details[open]').forEach(d=>d.open=false);if(toggle.getAttribute('aria-expanded')==='true'){toggle.setAttribute('aria-expanded','false');navigation.classList.remove('open');toggle.focus();}}});
document.addEventListener('click',event=>{const more=document.querySelector('.more-menu');if(!more.contains(event.target))more.open=false;});

// Show the agency introduction once per tab session, including direct page visits.
(() => {
  if (document.body.hasAttribute('data-skip-call-popup')) return;
  const key = 'scottie-call-popup-v1';
  const logoUrl = new URL('scottie-bonding-agency.webp', document.currentScript.src).href;
  try { if (sessionStorage.getItem(key)) return; } catch (_) {}
  const popup = document.createElement('dialog');
  popup.className = 'scottie-popup';
  popup.setAttribute('aria-labelledby', 'scottie-popup-title');
  popup.setAttribute('aria-describedby', 'scottie-popup-description');
  popup.innerHTML = `
    <button class="popup-close" type="button" aria-label="Close popup" autofocus>×</button>
    <div class="popup-grid">
      <div class="popup-poster">
        <p class="popup-kicker">SCOTTIE BONDING AGENCY</p>
        <p class="popup-headline">Stuck<br>in jail?</p>
        <p class="popup-script">We’re here to help.</p>
        <img src="${logoUrl}" width="1280" height="1280" alt="Scottie Bonding Agency logo">
        <p class="popup-poster-footer">PINELLAS COUNTY · 35+ YEARS</p>
      </div>
      <div class="popup-copy">
        <p class="eyebrow">AVAILABLE 24 HOURS · 7 DAYS A WEEK</p>
        <h2 id="scottie-popup-title">A difficult moment.<br>A personal conversation.</h2>
        <p id="scottie-popup-description">Call Scottie Bonding Agency for bail bond assistance in Pinellas County. We’re here to help you understand the next step.</p>
        <a class="button popup-call" href="tel:+17273231110">Call now <span aria-hidden="true">↗</span></a>
        <a class="popup-number" href="tel:+17273231110">(727) 323-1110</a>
      </div>
    </div>`;
  document.body.append(popup);
  let previousFocus;
  let previousOverflow;
  const close = () => popup.close();
  popup.querySelector('.popup-close').addEventListener('click', close);
  popup.addEventListener('click', event => {
    const bounds = popup.getBoundingClientRect();
    if (event.target === popup && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) close();
  });
  popup.addEventListener('close', () => {
    document.body.style.overflow = previousOverflow;
    if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
  });
  const show = () => {
    if (document.visibilityState !== 'visible') return;
    if (typeof popup.showModal !== 'function') return;
    previousFocus = document.activeElement;
    previousOverflow = document.body.style.overflow;
    popup.showModal();
    document.body.style.overflow = 'hidden';
    try { sessionStorage.setItem(key, 'shown'); } catch (_) {}
    document.removeEventListener('visibilitychange', show);
  };
  window.setTimeout(() => {
    if (document.visibilityState === 'visible') show();
    else document.addEventListener('visibilitychange', show);
  }, 900);
})();

// Fade the decorative cuffs in and out on every scroll pass. No content depends on motion.
(() => {
  const scene = document.querySelector('[data-cuff-scene]');
  if (!scene) return;
  const art = scene.querySelector('.cuff-art');
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let scheduled = false;
  let nearViewport = true;
  const clamp = value => Math.max(0, Math.min(1, value));
  const paint = () => {
    scheduled = false;
    if (preference.matches) {
      art.style.removeProperty('opacity');
      art.style.removeProperty('transform');
      return;
    }
    if (!nearViewport) return;
    const bounds = scene.getBoundingClientRect();
    const height = window.innerHeight;
    const enter = clamp((height * .95 - bounds.top) / (height * .4));
    const leave = clamp(bounds.bottom / (height * .4));
    const progress = clamp((height - bounds.top) / (height + bounds.height));
    art.style.opacity = String(Math.min(enter, leave));
    art.style.transform = 'translate3d(0,' + ((.5 - progress) * 70).toFixed(1) + 'px,0) rotate(' + ((progress - .5) * 7).toFixed(2) + 'deg)';
  };
  const schedule = () => {
    if (!scheduled) { scheduled = true; window.requestAnimationFrame(paint); }
  };
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      nearViewport = entries[0].isIntersecting;
      if (nearViewport) schedule();
    }, {rootMargin: '100px'});
    observer.observe(scene);
  }
  window.addEventListener('scroll', schedule, {passive: true});
  window.addEventListener('resize', schedule, {passive: true});
  preference.addEventListener('change', schedule);
  schedule();
})();

// Shared by both the BAM portfolio copy and the standalone Scottie website.
(() => {
  const refreshYear = () => {
    const year = new Date().getFullYear();
    document.querySelectorAll('footer .footer-bottom span').forEach(span => {
      const text = span.firstChild;
      if (text?.nodeType === Node.TEXT_NODE) {
        text.data = text.data.replace(/^(\s*\u00a9\s*)((?:19|20)\d{2})(?!\d)/, (line, prefix, previous) =>
          Number(previous) < year ? prefix + year : line);
      }
    });
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', refreshYear, { once: true });
  } else {
    refreshYear();
  }
  window.addEventListener('pageshow', event => { if (event.persisted) refreshYear(); });
})();
