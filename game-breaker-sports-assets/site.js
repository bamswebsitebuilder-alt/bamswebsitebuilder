
const $=id=>document.getElementById(id);
const data=[
{county:'Pinellas',home:'Sample North',away:'Sample South',h:28,a:14},
{county:'Hillsborough',home:'Sample Central',away:'Sample West',h:24,a:21},
{county:'Pasco',home:'Sample Ridge',away:'Sample Valley',h:35,a:27},
{county:'Pinellas',home:'Sample East',away:'Sample Coastal',h:17,a:10},
{county:'Hillsborough',home:'Sample Bay',away:'Sample Heights',h:31,a:20},
{county:'Pasco',home:'Sample Lakes',away:'Sample River',h:21,a:14}];
let mode='results',county='All';
function renderScores(){const filtered=data.filter(x=>county==='All'||x.county===county);$('scorecards').innerHTML=filtered.map(x=>`<article class="score"><div class="status"><span>${x.county}</span><span>${mode==='results'?'Sample final':'Sample upcoming'}</span></div><div class="team"><span class="crest">${x.home.split(' ')[1].slice(0,2).toUpperCase()}</span><b>${x.home}</b><strong>${mode==='results'?x.h:'—'}</strong></div><div class="team"><span class="crest">${x.away.split(' ')[1].slice(0,2).toUpperCase()}</span><b>${x.away}</b><strong>${mode==='results'?x.a:'—'}</strong></div><p class="subtle" style="margin-top:14px">${mode==='results'?'Illustrative final score':'Friday · 7:00 PM · illustrative'}</p></article>`).join('')||'<p class="empty">No games in this demo filter.</p>'}
function activate(group,attr,listener){document.querySelectorAll(group+' button').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll(group+' button').forEach(i=>i.setAttribute('aria-pressed',String(i===b)));listener(b.dataset[attr]);}));}
activate('#score-mode','mode',v=>{mode=v;renderScores()});activate('#county-filter','county',v=>{county=v;renderScores()});if($('scorecards'))renderScores();
function renderRank(v){$('rank-title').textContent=v+' · Demo Top 5';const names={Pinellas:['Sample North','Sample Coastal','Sample South','Sample East','Sample Gulf'],Hillsborough:['Sample Central','Sample Bay','Sample Heights','Sample West','Sample Park'],Pasco:['Sample Ridge','Sample Lakes','Sample River','Sample Valley','Sample Grove']}[v];$('rank-body').innerHTML=names.map((n,i)=>`<tr><td>${String(i+1).padStart(2,'0')}</td><td>${n}</td><td>${['10–1','9–2','8–3','7–4','6–5'][i]}</td></tr>`).join('')}
activate('#rank-filter','rank',renderRank);if($('rank-body'))renderRank('Pinellas');
$('athlete-search')?.addEventListener('input',e=>{let q=e.target.value.trim().toLowerCase(),count=0;document.querySelectorAll('.player').forEach(p=>{const match=p.dataset.search.includes(q);p.classList.toggle('hidden',!match);count+=match?1:0});$('no-athletes').classList.toggle('hidden',count!==0)});
const menu=document.querySelector('.menu'),nav=$('navlinks');menu.addEventListener('click',()=>{const active=menu.getAttribute('aria-expanded')==='true';menu.setAttribute('aria-expanded',String(!active));nav.classList.toggle('open',!active);menu.textContent=active?'Menu':'Close'});nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.textContent='Menu'}));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){nav.classList.remove('open');menu.setAttribute('aria-expanded','false');menu.textContent='Menu';menu.focus()}});
function year(){ $('year').textContent=new Date().getFullYear() }year();setInterval(year,60000);

// Forward legacy one-page anchors to the corresponding clean route.
if(location.pathname.replace(/\/$/,'')==='/game-breaker-sports'){const target=location.hash.slice(1);if(['scores','news','rankings','athletes','watch'].includes(target))location.replace('/game-breaker-sports/'+target);}
