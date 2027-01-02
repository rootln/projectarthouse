(()=>{
'use strict';
const $=id=>document.getElementById(id);
const money=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
const dateFmt=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'});
const price=n=>Number.isSafeInteger(n)?money.format(n/100):'Unavailable';
const parseDate=v=>new Date(typeof v==='string'&&/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(v)?v.replace(' ','T')+'Z':v||'');
const date=v=>{const d=parseDate(v);return Number.isNaN(d.getTime())?'':dateFmt.format(d);};
const make=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;};
const FALLBACK='/account/artwork/love-letter.webp';
const categories={wedding:'Wedding',birthday:'Birthday',engagement:'Engagement',anniversary:'Anniversary','baby-shower':'Baby shower',housewarming:'Housewarming',other:'Invitation'};
let orders=new Map(),summary={},nextOffset=null,loading=false,customer=null,selected=null,tab='invitations';
function action(label,fn,cls='secondary'){const b=make('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;}
function link(label,href,cls='secondary'){const a=make('a',cls,label);a.href=href;return a;}
function safeThumb(path){try{if(typeof path!=='string'||!path.startsWith('/templates/'))return null;const u=new URL(path,location.origin);return u.origin===location.origin&&u.pathname.startsWith('/templates/')?u.pathname+u.search:null;}catch{return null;}}
function status(label,kind){return make('span','status status-'+kind,label);}
function orderStatus(o){if(o.status==='paid'&&o.payment_status==='partially_refunded')return ['Partially refunded','pending'];if(o.status==='paid')return [o.mode==='test'?'Paid (test)':'Paid','paid'];if(o.status==='refunded')return ['Refunded','refunded'];if(o.status==='cancelled')return ['Cancelled','cancelled'];if(o.payment_status==='authorized')return ['Awaiting capture','pending'];if(o.payment_status==='failed')return ['Payment failed','failed'];return ['Payment pending','pending'];}
function inviteStatus(i){if(i.invitation_status==='published'){const t=parseDate(i.expires_at);if(i.expires_at&&!Number.isNaN(t.getTime())&&t.getTime()<=Date.now())return ['Expired','expired'];return ['Published','published'];}if(i.invitation_status==='expired')return ['Expired','expired'];if(i.invitation_status==='unpublished')return ['Unpublished','neutral'];return [i.invitation_status==='draft'?'Draft':'Not published','draft'];}
function hosting(i){return Number.isInteger(i.base_days)&&Number.isInteger(i.extra_days)?i.base_days+i.extra_days:null;}
function thumb(i){
 const wrap=make('div','card-art'),img=make('img');img.alt='';img.loading='lazy';img.decoding='async';
 const fallback=i.category==='wedding'?'/account/artwork/palace-garden.webp':i.category==='birthday'?'/account/artwork/renaissance-tea-party.webp':FALLBACK;
 img.addEventListener('load',()=>img.classList.add('loaded'));
 img.addEventListener('error',()=>{if(!img.dataset.fallback){img.dataset.fallback='1';img.src=fallback;}else img.remove();});
 img.src=safeThumb(i.thumbnail_path)||fallback;if(img.complete&&img.naturalWidth)img.classList.add('loaded');
 const badge=status(...inviteStatus(i));badge.classList.add('card-status');wrap.append(img,badge);return wrap;
}
function invitation(i,o,index){
 const card=make('article','card invite-card');card.style.setProperty('--delay',Math.min(index,5)*55+'ms');
 const content=make('div','card-body'),heading=make('div');heading.append(make('p','occasion',(categories[i.category]||'Invitation')+(o.mode==='test'?' · Test':'')),make('h3','',i.title));content.append(heading);
 const h=make('div','hosting'),days=hosting(i);h.append(make('span','','Hosting included'),make('strong','',days===null?'Not recorded':days+' days'));content.append(h);
 const expiry=date(i.expires_at);content.append(make('p','card-meta',expiry?'Expires '+expiry:date(o.paid_at)?'Purchased '+date(o.paid_at)+(i.extra_days?' · +'+i.extra_days+' extra days':''):(o.mode==='test'?'Test purchase':'Purchase')));
 const actions=make('div','card-actions');if(i.template_status==='active'){const a=link('Preview design ↗','/templates/preview/?id='+encodeURIComponent(i.template_id));a.target='_blank';a.rel='noopener';actions.append(a);}if(['wedding-01','birthday-01'].includes(i.template_id)&&i.template_version===1&&days!==null)actions.append(link('Edit invitation →','/editor/?item='+encodeURIComponent(i.id),'primary'));if(typeof i.invitation_link==='string'&&/^\/invites\/(test|live)\/[a-z0-9-]+\/$/.test(i.invitation_link)){const a=link('Open invitation ↗',i.invitation_link);a.target='_blank';a.rel='noopener';actions.append(a);}actions.append(action('View order',()=>showOrder(o),'secondary'));content.append(actions);card.append(thumb(i),content);return card;
}
function orderCard(o,index){
 const row=make('article','order-row');row.style.setProperty('--delay',Math.min(index,5)*45+'ms');const detail=make('div'),title=o.items.map(i=>i.title).join(', ')||'Invitation order';
 detail.append(make('h3','',title),make('p','',[date(o.created_at),o.items.length+' '+(o.items.length===1?'invitation':'invitations'),(o.mode==='test'?'Test order':'Live order')].filter(Boolean).join(' · ')));
 const amount=make('div','order-price',price(o.total_paise));amount.append(status(...orderStatus(o)));
 row.append(detail,amount,action('Order details',()=>showOrder(o)));return row;
}
function setMessage(s){$('inline-message').textContent=s;$('inline-message').hidden=!s;}
function showOrder(o){
 selected=o;const c=$('order-content');c.replaceChildren();$('receipt-title').textContent=o.status==='paid'?(o.mode==='test'?'Test payment receipt':'Payment receipt'):'Order details';$('print-note').textContent=o.mode==='test'?'Test mode. Not a tax invoice. No real payment was collected.':'Payment confirmation. Not a tax invoice.';
 const meta=make('div','receipt-meta');
 for(const [label,value] of [['Order ID',o.id],['Placed',date(o.created_at)],['Paid',date(o.paid_at)],['Payment reference',o.payment_reference]])if(value){const line=make('div');line.append(make('strong','',label+': '),document.createTextNode(value));meta.append(line);}
 meta.append(status(...orderStatus(o)));c.append(meta);
 for(const i of o.items){
  const row=make('div','receipt-item'),description=make('div');description.append(make('h3','',i.title),make('p','',price(i.unit_price_paise)+' base price'+(i.addon_price_paise?' + '+price(i.addon_price_paise)+' hosting':'') ));
  const days=hosting(i);if(days!==null)description.append(make('p','',days+' days hosting'+(i.extra_days?' (+'+i.extra_days+' days)':'')));
  row.append(description,make('strong','',price(i.unit_price_paise+(i.addon_price_paise??0))));c.append(row);
 }
 const total=make('div','receipt-total');total.append(make('span','','Order total'),make('strong','',price(o.total_paise)));c.append(total);
 $('print-order').hidden=o.status!=='paid';$('dialog-message').hidden=true;$('order-dialog').showModal();$('close-order').focus();
}
function syncEmpty(){
 $('invitation-count').textContent=String(summary.invitation_count??0);$('order-count').textContent=String(summary.order_count??0);
 const paidLoaded=[...orders.values()].some(o=>o.status==='paid'&&o.items.length);
 $('invitation-note').hidden=!paidLoaded;
 $('invitation-empty').hidden=paidLoaded||Number(summary.invitation_count)>0;
 $('orders-empty').hidden=orders.size>0;
 $('more-area').hidden=nextOffset===null;$('load-more').textContent=tab==='invitations'&&!paidLoaded&&Number(summary.invitation_count)>0?'Load older purchases ↓':'Load older orders ↓';
 if(tab==='invitations'&&!paidLoaded&&Number(summary.invitation_count)>0&&nextOffset!==null)setMessage('Your paid invitations are in an older order. Load older purchases to view them.');
 else setMessage('');
}
function selectTab(name,focus=false,write=true){
 tab=name==='orders'?'orders':'invitations';for(const n of ['invitations','orders']){const active=n===tab,b=$('tab-'+n);b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;$('panel-'+n).hidden=!active;if(active&&focus)b.focus();}
 if(write)history.replaceState(null,'',location.pathname+location.search+'#'+tab);syncEmpty();
}
function dynamicAppend(newOrders){
 let n=0;for(const o of newOrders){if(orders.has(o.id))continue;orders.set(o.id,o);$('orders-list').append(orderCard(o,n));if(o.status==='paid')for(const i of o.items)$('gallery').append(invitation(i,o,n));n++;}
}
async function fetchPage(offset){const r=await fetch('/api/dashboard?offset='+offset,{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});let data;try{data=await r.json();}catch{throw Error('Your account could not be loaded.');}if(!r.ok){const e=Error(data.error||'Your account could not be loaded.');e.status=r.status;throw e;}if(!Array.isArray(data.orders)||!data.summary)throw Error('Your account could not be loaded.');return data;}
function error(e){
 $('loading').hidden=true;$('dashboard').hidden=true;$('error-state').hidden=false;const signedOut=e.status===401;$('error-title').textContent=signedOut?'Your invitations await.':'We couldn’t load your account.';$('error-copy').textContent=signedOut?'Sign in to view your invitations and orders.':e.message;$('retry').hidden=signedOut;$('sign-in').hidden=!signedOut;
}
async function load(more=false){
 if(loading)return;loading=true;$('main').setAttribute('aria-busy','true');$('refresh').disabled=true;$('load-more').disabled=true;setMessage('');
 if(more){$('more-skeleton').hidden=false;}else{$('loading').hidden=false;$('dashboard').hidden=true;$('error-state').hidden=true;}
 try{
  const data=await fetchPage(more?nextOffset:0);
  if(!more){orders=new Map();$('orders-list').replaceChildren();$('gallery').replaceChildren();}
  customer=data.customer;$('dashboard-mode').textContent=data.test_mode?'Test checkout':'Customer account';summary=data.summary;nextOffset=data.next_offset;
  $('greeting').textContent=customer?.name?'Hello, '+customer.name.trim().split(/\s+/)[0]+'.':'Your invitations.';
  const initial=(customer?.name||customer?.email||'A').trim().charAt(0).toUpperCase();document.querySelector('.profile-icon').textContent=initial||'A';
  dynamicAppend(data.orders);$('dashboard').hidden=false;$('loading').hidden=true;syncEmpty();
 }catch(e){if(more&&e.status!==401)setMessage(e.message);else error(e);}
 finally{loading=false;$('main').setAttribute('aria-busy','false');$('refresh').disabled=false;$('load-more').disabled=false;$('more-skeleton').hidden=true;}
}
$('sign-in').addEventListener('click',()=>{try{sessionStorage.removeItem('arthouse.return-checkout');sessionStorage.setItem('arthouse.return-dashboard','1');}catch{}});
$('retry').addEventListener('click',()=>load());$('refresh').addEventListener('click',()=>load());$('load-more').addEventListener('click',()=>{if(nextOffset!==null)load(true);});
for(const n of ['invitations','orders']){$('tab-'+n).addEventListener('click',()=>selectTab(n));$('tab-'+n).addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();selectTab(e.key==='Home'?'invitations':e.key==='End'?'orders':n==='invitations'?'orders':'invitations',true);}});}
$('close-order').addEventListener('click',()=>$('order-dialog').close());$('order-dialog').addEventListener('click',e=>{if(e.target===$('order-dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}});
$('print-order').addEventListener('click',()=>{if(selected?.status==='paid')window.print();});
$('copy-reference').addEventListener('click',async()=>{if(!selected)return;const m=$('dialog-message');try{await navigator.clipboard.writeText(selected.id);m.textContent='Order ID copied.';}catch{m.textContent='Copy this order ID: '+selected.id;}m.hidden=false;});
window.addEventListener('pageshow',e=>{if(e.persisted){if($('order-dialog').open)$('order-dialog').close();load();}});window.addEventListener('hashchange',()=>selectTab(location.hash==='#orders'?'orders':'invitations',false,false));
selectTab(location.hash==='#orders'?'orders':'invitations',false,false);load();
})();

