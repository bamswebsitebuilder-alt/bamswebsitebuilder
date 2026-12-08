/* Optional visual introduction, never a dependency of homepage rendering. */
(() => {
 const loader=document.getElementById('bam-loader');
 if(!loader)return;
 const key='bam-intro-20261208';
 let seen=false;
 try{seen=sessionStorage.getItem(key)==='1';}catch{}
 if(seen||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const code=loader.querySelector('#bam-intro-code'),state=loader.querySelector('#bam-intro-state'),percent=loader.querySelector('#bam-intro-percent'),skip=loader.querySelector('.bam-intro-skip');
 if(!code||!state||!percent||!skip)return;
 const parts=[...loader.querySelectorAll('.bam-intro-wire>*')],timers=[];
 const prior=document.activeElement;
 let done=false;
 const finish=()=>{if(done)return;done=true;timers.forEach(clearTimeout);loader.classList.add('is-hidden');loader.setAttribute('aria-hidden','true');if(document.activeElement===skip){if(prior&&prior!==document.body&&prior.isConnected)prior.focus({preventScroll:true});else skip.blur();}document.removeEventListener('keydown',onKey);setTimeout(()=>{loader.hidden=true;loader.classList.remove('bam-intro-active');},320);};
 const onKey=e=>{if(e.key==='Escape')finish();};
 try{sessionStorage.setItem(key,'1');}catch{}
 loader.hidden=false;loader.classList.add('bam-intro-active');loader.removeAttribute('aria-hidden');
 skip.addEventListener('click',finish,{once:true});document.addEventListener('keydown',onKey);
 const lines=['<!DOCTYPE html>','<html lang="en">','  <head>','    <title>BAM Studio</title>','  </head>','  <body>','    <main id="experience">','    </main>','  </body>','</html>'];
 lines.forEach((line,i)=>timers.push(setTimeout(()=>{if(done)return;code.textContent+=line+'\n';const progress=(i+1)*10+'%';loader.style.setProperty('--bam-intro-progress',progress);percent.textContent=progress;if(i>=2&&i-2<parts.length)parts[i-2].classList.add('is-built');state.textContent=i===9?'Build complete':i>4?'Rendering interface':'Assembling components';},i*155)));
 timers.push(setTimeout(()=>loader.classList.add('bam-intro-brand'),1750),setTimeout(finish,3450));
})();
