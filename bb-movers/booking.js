document.addEventListener('DOMContentLoaded',()=>{
 const by=id=>document.getElementById(id);
 const key='bb-movers-public-demo-v1';
 const dateAfter=days=>{const d=new Date();d.setDate(d.getDate()+days);return new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);};
 const sample=(id,name,days,status,service,pickup,destination,hours,truck,rate='opening')=>({id,customer_name:name,email:'demo@example.test',phone:'555-010-0000',move_date:dateAfter(days),time_window:'Morning (8 AM–12 PM)',pickup_area:pickup,destination_area:destination,service,crew:'2',hours,truck,rate,notes:'Fictional sample request',status});
 const seed=()=>[
 sample('DEMO-1003','Demo Customer A',3,'pending','Residential move','Clearwater, FL','Largo, FL',3,'85'),
 sample('DEMO-1002','Demo Customer B',5,'confirmed','Loading and unloading','Tampa, FL','St. Petersburg, FL',2,'0'),
 sample('DEMO-1001','Demo Customer C',-2,'completed','Furniture delivery','Largo, FL','Clearwater, FL',2,'65','regular')];
 let memory=seed();
 function readBookings(){try{const saved=localStorage.getItem(key);if(saved){const data=JSON.parse(saved);if(Array.isArray(data))return data;}localStorage.setItem(key,JSON.stringify(memory));}catch{}return memory;}
 function writeBookings(data){memory=data;try{localStorage.setItem(key,JSON.stringify(data));}catch{}}
 const form=by('booking-form');
 if(form){
  by('move_date').min=dateAfter(0);
  const fake={customer_name:'Demo Customer',email:'demo@example.test',phone:'555-010-0000',pickup_area:'Clearwater, FL',destination_area:'Largo, FL',notes:'Sample two-bedroom apartment'};
  for(const [key,value] of Object.entries(fake)){const input=by(key);input.value=value;input.readOnly=true;}
  const q=new URLSearchParams(location.search);for(const key of ['crew','hours','truck','rate']){const v=q.get(key);const el=by(key);if(v!==null&&el){if(el.tagName==='SELECT'){if([...el.options].some(o=>o.value===v))el.value=v}else if(Number(v)>=2&&Number(v)<=24)el.value=v}}
  const details=[];if(Number(q.get('packing'))>0)details.push('Packing: '+Math.min(12,Number(q.get('packing')))+' hrs');if(Number(q.get('stairs'))>0)details.push('Stairs: '+Math.min(20,Number(q.get('stairs')))+' flights');if(q.get('assembly')==='1')details.push('Furniture assembly');if(q.get('heavy')==='1')details.push('Heavy item handling');if(q.get('same')==='1')details.push('Same-day booking');if(details.length)by('notes').value=details.join('; ');
  form.addEventListener('submit',e=>{
   e.preventDefault();if(!form.reportValidity())return;
   const payload={id:'DEMO-'+Math.random().toString(36).slice(2,9).toUpperCase(),...fake,move_date:by('move_date').value,time_window:by('time_window').value,service:by('service').value,crew:by('crew').value,hours:by('hours').value,truck:by('truck').value,rate:by('rate').value,notes:details.length?details.join('; '):fake.notes,status:'pending'};
   writeBookings([payload,...readBookings()]);by('booking-reference').textContent=payload.id;form.classList.add('hidden');const ok=by('booking-success');ok.classList.remove('hidden');ok.focus();
  });return;
 }
 const list=by('booking-list');if(!list)return;let all=[];
 const statuses=['pending','confirmed','completed','declined'];
 function add(parent,tag,txt,cls){const el=document.createElement(tag);if(txt!==null)el.textContent=txt;if(cls)el.className=cls;parent.append(el);return el}
 function render(){
  const filter=by('status-filter').value;list.replaceChildren();const counts=by('admin-counts');counts.replaceChildren();for(const s of statuses){let card=add(counts,'div',null,'admin-count');add(card,'strong',String(all.filter(b=>b.status===s).length));card.append(document.createTextNode(s[0].toUpperCase()+s.slice(1)))}
  const filtered=all.filter(b=>filter==='all'||filter===b.status);
  by('admin-message').textContent=filtered.length?filtered.length+' request'+(filtered.length===1?'':'s'):'No '+(filter==='all'?'':filter+' ')+'booking requests yet.';
  for(const b of filtered){
   const row=add(list,'article',null,'booking-record');const top=add(row,'header',null);const title=add(top,'div',null);add(title,'h3',b.customer_name);add(title,'span',b.id+' · '+b.move_date,'fineprint');add(top,'span',b.status,'status-chip '+b.status);
   const meta=add(row,'div',null,'booking-meta');for(const [k,v] of [['Email',b.email],['Phone',b.phone],['Preferred time',b.time_window],['Pickup',b.pickup_area],['Destination',b.destination_area],['Service',b.service],['Crew & hours',b.crew+' movers · '+b.hours+' hrs'],['Truck',({unsure:'Not sure',0:'Customer truck',65:'10 ft',85:'15 ft',115:'20 ft',150:'26 ft'})[b.truck]||b.truck],['Rate',b.rate==='opening'?'Grand opening':'Regular'],['Notes',b.notes||'None']]){const val=add(meta,'div',null);add(val,'span',k);val.append(document.createTextNode(v))}
   if(all.some(other=>other.id!==b.id&&other.status==='confirmed'&&other.move_date===b.move_date)){add(row,'p','Another confirmed request shares this date. Review crew availability before confirming.','note')}
   const actions=add(row,'div',null,'action-row');const select=add(actions,'select',null);select.setAttribute('aria-label','Status for '+b.id);for(const s of statuses){const option=add(select,'option',s[0].toUpperCase()+s.slice(1));option.value=s;option.selected=s===b.status}
   const btn=add(actions,'button','Save Status','btn');btn.type='button';btn.addEventListener('click',()=>{all=readBookings();const record=all.find(item=>item.id===b.id);if(record){record.status=select.value;writeBookings(all);}render();by('admin-message').textContent='Sample status updated.';})
  }
 }
 function load(){all=readBookings();render();}
 by('status-filter').addEventListener('change',render);by('refresh-bookings').addEventListener('click',load);load();
});
