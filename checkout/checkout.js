(()=>{
'use strict';
const $=id=>document.getElementById(id),store=window.ArthouseCart,format=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
const money=n=>format.format(n/100);
const KEY='arthouse.test-checkout.v1', RETURN='arthouse.return-checkout';
let quote,items,active=null,busy=false;
function persist(value){try{if(value)sessionStorage.setItem(KEY,JSON.stringify(value));else sessionStorage.removeItem(KEY);}catch{}}
function read(){try{return JSON.parse(sessionStorage.getItem(KEY)||'null');}catch{return null;}}
function message(text){$('message').textContent=text;$('message').hidden=!text;}
function action(title,copy,label,href){$('skeleton').hidden=true;$('review').hidden=true;$('action').hidden=false;$('action-title').textContent=title;$('action-copy').textContent=copy;const link=$('action-link');link.hidden=!label;if(label){link.textContent=label;link.href=href;}}
function returnToCheckout(){try{sessionStorage.setItem(RETURN,'1');}catch{}}
async function api(path,data){
 const r=await fetch('/api/checkout/'+path,{method:data===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:data===undefined?{Accept:'application/json'}:{'Content-Type':'application/json',Accept:'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)})});
 let j;try{j=await r.json();}catch{throw Error('Checkout temporarily unavailable.');}if(!r.ok){const e=Error(j.error||'Checkout temporarily unavailable.');e.status=r.status;throw e;}return j;
}
function paid(order){
 const cart=store.read();for(const i of order.items||[])if(cart.has(i.id)&&cart.get(i.id)===(i.addon_id??null))cart.delete(i.id);store.save(cart);
 persist(null);active=null;message('');action(order.test_mode?'Test payment confirmed':'Payment confirmed',order.test_mode?'Your order '+order.order_id+' is marked paid in test mode. No real money was charged. Open My invitations to personalise and publish it.':'Your payment is confirmed. Open My invitations to personalise and publish your purchased designs.','My invitations','/dashboard/');
}
function pending(order){active=order;persist({...read(),order_id:order.order_id});$('refresh').hidden=false;$('pay').disabled=true;message('Payment is awaiting confirmation. Check its status before starting another payment.');}
async function check(){
 if(!active?.order_id)return;try{const order=await api('status?order_id='+encodeURIComponent(active.order_id));if(order.status==='paid')paid(order);else if(['refunded','cancelled'].includes(order.status)){persist(null);action('Order closed','This order is no longer payable. Return to the cart to start again.','Return to cart','/templates/?cart=1');}else{message('Payment is not yet confirmed. You can check again shortly.');$('refresh').hidden=false;}}catch(e){message(e.message);}
}
function render(){
 $('payment-mode').textContent=quote.test_mode?'Test checkout · No real money':'Secure checkout · Real payment';
 $('payment-note').textContent=quote.test_mode?'Hosting extensions are included in the total. No real payment will be collected in test mode.':'Hosting extensions are included in the total. This is a real payment.';
 $('pay').textContent=quote.test_mode?'Continue to test payment →':'Pay '+money(quote.total_paise)+' securely →';
 $('items').replaceChildren();for(const item of quote.items){const row=document.createElement('div');row.className='item';const detail=document.createElement('div'),title=document.createElement('strong'),desc=document.createElement('p'),price=document.createElement('strong');title.textContent=item.title;desc.textContent=item.total_days+' days hosting'+(item.extra_days?' (+'+item.extra_days+' days · '+money(item.addon_price_paise)+')':'');price.textContent=money(item.total_paise);detail.append(title,desc);row.append(detail,price);$('items').append(row);}
 const c=quote.customer;$('customer').textContent=[c.name,c.email,c.whatsapp].filter(Boolean).join(' · ');$('total').textContent=money(quote.total_paise);$('profile-note').hidden=c.profile_complete;$('pay').disabled=!c.profile_complete;$('skeleton').hidden=true;$('action').hidden=true;$('review').hidden=false;
}
async function load(){
 try{sessionStorage.removeItem(RETURN);}catch{}
 const saved=read();
 items=[...store.read()].map(([id,addon_id])=>({id,addon_id})).sort((a,b)=>a.id.localeCompare(b.id));
 try{
  if(saved?.order_id){try{const o=await api('status?order_id='+encodeURIComponent(saved.order_id));if(o.status==='paid'){paid(o);return;}if(['refunded','cancelled'].includes(o.status)){persist(null);}else if(saved.awaiting){active=o;action('Payment confirmation pending','Check your payment status before trying again.');$('action-link').hidden=true;const button=document.createElement('button');button.className='primary';button.textContent='Check payment status';button.addEventListener('click',check);$('action').append(button);return;}}catch(e){if(e.status===401)throw e;if(e.status===404)persist(null);else throw e;}}
  if(!items.length){action('Your cart is empty','Choose an invitation to get started.','Browse templates','/templates/');return;}
  quote=await api('quote',{items});if(!quote.customer.profile_complete){returnToCheckout();location.replace('/account/');return;}render();
 }catch(e){if(e.status===401){returnToCheckout();action('Sign in to continue','Sign in with Google or an email verification code. Your cart will stay saved.','Sign in','/account/');}else action('Checkout unavailable',e.message,'Return to cart','/templates/?cart=1');}
}
function script(){return new Promise((resolve,reject)=>{if(window.Razorpay)return resolve();const tag=document.createElement('script');tag.src='https://checkout.razorpay.com/v1/checkout.js';tag.onload=()=>window.Razorpay?resolve():reject(Error('Checkout could not load.'));tag.onerror=()=>{tag.remove();reject(Error('Checkout could not load. Please try again.'));};document.head.append(tag);});}
async function pay(){
 if(busy||!quote?.customer.profile_complete)return;busy=true;$('pay').disabled=true;message(quote.test_mode?'Preparing your test payment…':'Preparing your secure payment…');
 try{
  await script();
  const fingerprint=JSON.stringify(items),saved=read(),request_id=saved?.fingerprint===fingerprint&&saved?.total===quote.total_paise&&saved?.mode===quote.mode?saved.request_id:crypto.randomUUID();
  persist({request_id,fingerprint,total:quote.total_paise,mode:quote.mode});
  let o;try{o=await api('create',{items,request_id,expected_total_paise:quote.total_paise,expected_mode:quote.mode});}catch(e){if(e.status===409)persist(null);throw e;}
  if(o.status==='paid'){paid(o);return;}
  active=o;persist({...read(),order_id:o.order_id});
  const checkout=new window.Razorpay({key:o.key_id,amount:o.total_paise,currency:o.currency,order_id:o.provider_order_id,name:'Project Arthouse',description:o.test_mode?'Invitation checkout (test)':'Invitation checkout',prefill:{name:quote.customer.name,email:quote.customer.email,contact:quote.customer.whatsapp},theme:{color:'#F5B23C'},handler:async result=>{
   persist({...read(),awaiting:true});message('Verifying your payment…');
   try{const verified=await api('verify',{order_id:o.order_id,razorpay_order_id:result.razorpay_order_id,razorpay_payment_id:result.razorpay_payment_id,razorpay_signature:result.razorpay_signature});if(verified.status==='paid')paid(verified);else pending(verified);}catch(e){pending(o);message('Payment confirmation is pending. Please check status before retrying.');}
  },modal:{ondismiss:()=>{busy=false;if(!read()?.awaiting){$('pay').disabled=false;message('Checkout closed. Your cart is saved.');}}}});
  checkout.on('payment.failed',()=>{message('Payment was not completed. You may retry within the payment window.');});
  message('');checkout.open();
 }catch(e){message(e.message);busy=false;$('pay').disabled=false;if(e.status===409){try{quote=await api('quote',{items});render();}catch{}}}
}
$('pay').addEventListener('click',pay);$('refresh').addEventListener('click',check);$('edit-details').addEventListener('click',returnToCheckout);load();
})();


