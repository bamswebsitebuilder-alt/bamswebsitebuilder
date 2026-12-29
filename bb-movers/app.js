document.addEventListener("DOMContentLoaded",()=>{
 const toggle=document.querySelector(".menu-toggle"), nav=document.querySelector(".nav-links");
 if(toggle&&nav){toggle.addEventListener("click",()=>{const open=nav.classList.toggle("open");toggle.setAttribute("aria-expanded",String(open));toggle.setAttribute("aria-label",open?"Close navigation":"Open navigation")}); nav.addEventListener("click",e=>{if(e.target.closest("a")){nav.classList.remove("open");toggle.setAttribute("aria-expanded","false")}})}
 const form=document.querySelector("#quote-form");if(!form)return;
 const money=n=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:2}).format(n);
 const val=id=>Math.max(0,Number(document.getElementById(id).value)||0);
 const checked=id=>document.getElementById(id).checked;
 const set=(id,s)=>document.getElementById(id).textContent=s;
 let last=null;
 function update(){
  const promo=document.getElementById("rate").value==="opening";
  const hrs=Math.max(2,Math.min(24,val("hours")));
  const movers=Math.max(2,Math.min(6,val("movers")));
  const pack=Math.min(12,val("packing"));const stair=Math.min(20,val("stairs"));const truck=val("truck");
  const labor=(promo?150:200)+Math.max(0,hrs-2)*(promo?75:100)+(movers-2)*hrs*(promo?40:50);
  const extras=pack*(promo?50:60)+stair*25+(checked("assembly")?50:0)+(checked("heavy")?50:0)+(checked("same-day")?50:0);
  const total=labor+truck+extras;const reg=200+Math.max(0,hrs-2)*100+(movers-2)*hrs*50+pack*60+stair*25+(checked("assembly")?50:0)+(checked("heavy")?50:0)+(checked("same-day")?50:0)+truck;
  set("estimate-total",money(total));set("labor-total",money(labor));set("truck-total",money(truck));set("extra-total",money(extras));set("rate-label",promo?"Grand opening rate":"Regular rate");set("savings",promo?"You save "+money(reg-total)+" compared with regular rates.":"Regular pricing selected.");
  last={promo,hrs,movers,pack,stair,truck,labor,extras,total,reg}; const book=document.getElementById("book-estimate");if(book)book.href="/bb-movers/book?"+new URLSearchParams({crew:String(movers),hours:String(hrs),truck:String(truck),rate:promo?"opening":"regular",packing:String(pack),stairs:String(stair),assembly:checked("assembly")?"1":"0",heavy:checked("heavy")?"1":"0",same:checked("same-day")?"1":"0"}).toString();
 }
 form.addEventListener("input",update);form.addEventListener("change",update);form.addEventListener("submit",e=>e.preventDefault());update();
 const summary=()=>{update();let v=last;return ["B & B Movers — preliminary moving estimate",v.promo?"Grand opening special":"Regular rate","Crew: "+v.movers+" movers","Time: "+v.hrs+" hours","Labor: "+money(v.labor),"Estimated truck expenses: "+money(v.truck),"Additional services: "+money(v.extras),"Estimated total: "+money(v.total),"This is a planning estimate, not a reservation or final written quote. Actual truck costs and move details may vary."].join("\n")};
 document.getElementById("download-estimate").addEventListener("click",()=>{const blob=new Blob([summary()],{type:"text/plain"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="BB-Movers-Estimate.txt";a.click();URL.revokeObjectURL(url);set("quote-status","Estimate downloaded.")});
 document.getElementById("copy-estimate").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(summary());set("quote-status","Estimate copied.")}catch(e){set("quote-status","Copy is unavailable. Download your estimate instead.")}});
});
