import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = p => fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const cfg=JSON.parse(read('vercel.json'));
const code=read('js/clean-section-urls.js');
const all=fs.readdirSync(new URL('..',import.meta.url),{recursive:true}).filter(x=>x.endsWith('.html')&&!x.startsWith('.git'));
const pages=all.flatMap(f=>{
 const s=read(f),m=s.match(/data-page="([^"]+)" data-sections="([^"]+)"/);
 return m?[{f,s,url:m[1],sections:JSON.parse(m[2].replaceAll('&quot;','"'))}]:[];
});
test('Every clean section destination is explicitly mapped to its existing document and ID',()=>{
 assert.ok(pages.length>=60);
 let n=0;
 for(const {f,s,url,sections} of pages) for(const [id,path] of Object.entries(sections)){
  assert.match(s,new RegExp('id=["\']'+id+'["\']'),f);
  assert.ok(!path.includes('#'));
  assert.ok(path===url || cfg.rewrites.some(r=>r.source===path&&r.destination===url),path);
  n++;
 }
 assert.ok(n>=240);
});
test('Preview, church, payment and private portal routes are not included in the clean section map',()=>{
 for(const {f} of pages) assert.doesNotMatch(f,/st-john|cedar-grove|blend-lab|kade-mercer|scottie-bail-bonds|(^|\/)(checkout|client-portal|admin|login|register)/);
});
function mock(start){
 const location=new URL(start,'https://example.test');
 const history={state:{},pushState(_,__,path){this.changes.push(['push',path]);location.href=new URL(path,location).href},replaceState(_,__,path){this.changes.push(['replace',path]);location.href=new URL(path,location).href},changes:[]};
 const handlers={},target=(id)=>({id,focus(){this.focused=true},scrollIntoView(){this.scrolled=true},hasAttribute(){return false},setAttribute(){}});
 const targets={services:target('services'),reviews:target('reviews'),home:target('home')};
 const window={addEventListener(k,fn){handlers[k]=fn},dispatchEvent(){},scrollTo(){this.scrolled=true}};
 const document={currentScript:{dataset:{page:'/demo',sections:JSON.stringify({services:'/demo/services',reviews:'/demo/reviews',home:'/demo'})}},getElementById:id=>targets[id],readyState:'complete'};
 vm.runInNewContext(code,{window,document,location,history,matchMedia:()=>({matches:false}),Event,URL});
 return {window,history,location,handlers,targets};
}
test('Old fragment deep links are converted without losing the query and focus the matching section',()=>{
 const m=mock('https://example.test/demo?ref=abc#services');
 assert.equal(m.location.pathname,'/demo/services');
 assert.equal(m.location.search,'?ref=abc');
 assert.equal(m.location.hash,'');
 assert.ok(m.targets.services.focused&&m.targets.services.scrolled);
});
test('Direct section links land at the right content and click/Back retain page state',()=>{
 const m=mock('https://example.test/demo/services');
 assert.ok(m.targets.services.scrolled);
 const a={href:'https://example.test/demo/reviews',target:'',hasAttribute:()=>false,getAttribute:()=>'/demo/reviews'};
 let prevented=false;
 m.handlers.click({target:{closest:()=>a},button:0,preventDefault(){prevented=true}});
 assert.ok(prevented);
 assert.equal(m.location.pathname,'/demo/reviews');
 assert.ok(m.targets.reviews.scrolled);
 m.location.href='https://example.test/demo/services';m.targets.services.scrolled=false;m.handlers.popstate();
 assert.ok(m.targets.services.scrolled);
});
test('Existing handler cancellations and modifier clicks are respected',()=>{
 const m=mock('https://example.test/demo');
 for(const props of [{ctrlKey:true},{defaultPrevented:true}]){
  m.handlers.click({target:{closest:()=>({href:'https://example.test/demo/services'})},button:0,...props,preventDefault(){throw Error('not allowed')}});
 }
 assert.equal(m.location.pathname,'/demo');
});
