const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const root=require('path').resolve(__dirname,'../../dashboard');
const html=fs.readFileSync(root+'/index.html','utf8');
class Element{
 constructor(tag='div'){this.tag=tag;this.children=[];this.hidden=false;this.textContent='';this.listeners={};this.attrs={};this.dataset={};this.style={setProperty(){}};this.classList={add(){}};this.open=false;}
 append(...a){this.children.push(...a);}replaceChildren(...a){this.children=a;}addEventListener(name,fn){this.listeners[name]=fn;}setAttribute(k,v){this.attrs[k]=v;}focus(){}showModal(){this.open=true;}close(){this.open=false;}
 async event(name,props={}){return this.listeners[name]?.({preventDefault(){},currentTarget:this,...props});}
}
const els=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(x=>[x[1],new Element()]));
const profileIcon=new Element(),location={origin:'https://example.test',pathname:'/dashboard/',search:'',hash:''},history={replaceState(){}};
const item={id:'item1',template_id:'wedding-01',title:'Palace garden',category:'wedding',template_status:'active',unit_price_paise:49900,base_days:30,extra_days:20,addon_price_paise:12900,invitation_status:null};
const paid={id:'order1',status:'paid',mode:'test',created_at:'2027-01-02 10:00:00',paid_at:'2027-01-02 10:00:01',payment_reference:'pay_test',total_paise:62800,items:[item]};
const pending={id:'order2',status:'pending',payment_status:'failed',mode:'test',created_at:'2027-01-02 10:00:00',total_paise:49900,items:[{...item,id:'item2',extra_days:0,addon_price_paise:0}]};
let requests=0,printed=0,copied='';
const ctx={document:{getElementById:id=>{assert.ok(els[id],id);return els[id]},querySelector:()=>profileIcon,createElement:tag=>new Element(tag),createTextNode:t=>t},window:{addEventListener(){},print(){printed++;}},navigator:{clipboard:{async writeText(s){copied=s;}}},location,history,URL,Intl,Date,sessionStorage:{setItem(){},removeItem(){}},fetch:async url=>{requests++;return {ok:true,json:async()=>({customer:{name:'Test Customer',email:'test@example.test'},summary:{order_count:2,invitation_count:1},orders:url.endsWith('offset=0')?[paid]:[pending],next_offset:url.endsWith('offset=0')?20:null})}}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(root+'/dashboard.js','utf8'),ctx);
const allText=e=>typeof e==='string'?e:[e.textContent,...e.children.map(allText)].join(' ');
(async()=>{await new Promise(r=>setTimeout(r,0));assert.equal(els.loading.hidden,true);assert.equal(els.dashboard.hidden,false);assert.equal(els.greeting.textContent,'Hello, Test.');assert.equal(els.gallery.children.length,1);assert.match(allText(els.gallery),/50 days/);assert.equal(els['orders-list'].children.length,1);await els['tab-orders'].event('click');assert.equal(els['panel-orders'].hidden,false);assert.equal(els['panel-invitations'].hidden,true);await els['load-more'].event('click');await new Promise(r=>setTimeout(r,0));assert.equal(els['orders-list'].children.length,2);assert.equal(els.gallery.children.length,1);assert.equal(els['more-area'].hidden,true);assert.equal(requests,2);
const row=els['orders-list'].children[0];await row.children[2].event('click');assert.equal(els['order-dialog'].open,true);assert.equal(els['print-order'].hidden,false);assert.match(allText(els['order-content']),/pay_test/);await els['print-order'].event('click');assert.equal(printed,1);await els['copy-reference'].event('click');assert.equal(copied,'order1');await els['close-order'].event('click');assert.equal(els['order-dialog'].open,false);
await els['orders-list'].children[1].children[2].event('click');assert.equal(els['print-order'].hidden,true);
console.log('PASS: mocked dashboard UI skeleton, tabs, paid-only invitation gallery, hosting days, load more, receipt dialog, print and copy, pending order details.');
})().catch(e=>{console.error(e);process.exit(1);});
