(()=>{'use strict';const form=document.getElementById('bam-package-quiz');if(!form)return;form.addEventListener('submit',e=>{e.preventDefault();const d=new FormData(form);let points=0;points+=({small:0,medium:1,large:2})[d.get('pages')]??0;points+=({no:0,booking:1,advanced:3})[d.get('features')]??0;points+=({yes:0,some:0,no:1})[d.get('branding')]??0;points+=({presence:0,leads:1,custom:2})[d.get('goal')]??0;const name=points>=4?'Premium':points>=2?'Business':'Starter';const box=document.getElementById('bam-quiz-result');box.hidden=false;box.className='bam-quiz-result';box.innerHTML='<h2>Suggested starting point: '+name+'</h2><p>This is a guide, not a final quote. Page limits, booking features, branding support, and exact pricing are confirmed in your proposal.</p><div class="bam-growth-actions"><a class="bam-growth-button" href="/contact?package='+encodeURIComponent(name)+'">Request a '+name+' quote</a><a class="bam-growth-button secondary" href="/prices">Compare prices</a></div>';box.scrollIntoView({behavior:'smooth',block:'nearest'});});})();

// Share the footer updater without depending on the host site's layout or analytics.
(() => {
  if (document.getElementById('bam-copyright-year-script')) return;
  const script = document.createElement('script');
  script.id = 'bam-copyright-year-script';
  script.src = '/js/copyright-year.js';
  document.head.append(script);
})();
