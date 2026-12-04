const toggle=document.querySelector('.menu-toggle');const nav=document.querySelector('.nav');if(toggle){toggle.addEventListener('click',()=>nav.classList.toggle('open'));}

// Share the footer updater without depending on the host site's layout or analytics.
(() => {
  if (document.getElementById('bam-copyright-year-script')) return;
  const script = document.createElement('script');
  script.id = 'bam-copyright-year-script';
  script.src = '/js/copyright-year.js';
  document.head.append(script);
})();
