import {getCustomer} from './auth.js';
const ADDONS=Object.freeze([
 {id:'hosting-15',days:15,price_paise:9900,currency:'INR'},
 {id:'hosting-20',days:20,price_paise:12900,currency:'INR'},
 {id:'hosting-30',days:30,price_paise:13900,currency:'INR'}
]);
export const hostingAddons=ADDONS;
const enc=new TextEncoder(), dec=new TextDecoder();
const uuid=()=>crypto.randomUUID();
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const digest=async b=>hex(await crypto.subtle.digest('SHA-256',b));
const mac=async(secret,bytes)=>hex(await crypto.subtle.sign('HMAC',await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']),bytes));
function equals(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0;}
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'}});
class Problem extends Error{constructor(message,status=400){super(message);this.status=status;}}
const bad=(m,s)=>{throw new Problem(m,s);};
const testReady=e=>/^rzp_test_[A-Za-z0-9]+$/.test(e.RAZORPAY_KEY_ID||'')&&!!e.RAZORPAY_KEY_SECRET&&/^[a-f0-9]{64}$/i.test(e.RAZORPAY_WEBHOOK_SECRET||'');
const providerOrder=x=>typeof x==='string'&&/^order_[A-Za-z0-9]+$/.test(x);
const providerPayment=x=>typeof x==='string'&&/^pay_[A-Za-z0-9]+$/.test(x);
const localId=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x);
async function bytes(req,max){
 if(Number(req.headers.get('Content-Length')||0)>max)bad('Request too large.',413);
 const reader=req.body?.getReader();if(!reader)bad('Invalid request.');
 let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();bad('Request too large.',413);}chunks.push(value);}
 const all=new Uint8Array(size);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.byteLength;}return all;
}
function parse(raw){try{const obj=JSON.parse(dec.decode(raw));if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error();return obj;}catch{bad('Invalid request.');}}
async function gateway(env,path,data){
 let r;try{r=await fetch('https://api.razorpay.com/v1/'+path,{method:data?'POST':'GET',headers:{Authorization:'Basic '+btoa(env.RAZORPAY_KEY_ID+':'+env.RAZORPAY_KEY_SECRET),'Content-Type':'application/json'},...(data?{body:JSON.stringify(data)}:{})});}catch{bad('Payment service is temporarily unavailable. Try again.',503);}
 if(!r.ok)bad('Payment service is temporarily unavailable. Try again.',503);
 try{return await r.json();}catch{bad('Payment service is temporarily unavailable.',503);}
}
function canonical(items){
 if(!Array.isArray(items)||items.length<1||items.length>10)bad('Select between 1 and 10 invitations.');
 const seen=new Set();return items.map(x=>{
  if(!x||typeof x.id!=='string'||!/^[-a-z0-9]{3,80}$/.test(x.id)||seen.has(x.id))bad('Invalid cart.');
  seen.add(x.id);const addon=x.addon_id??null;if(addon!==null&&!ADDONS.some(a=>a.id===addon))bad('Invalid hosting add-on.');
  return {id:x.id,addon_id:addon};
 }).sort((a,b)=>a.id.localeCompare(b.id));
}
async function quote(env,items){
 const result=[];
 for(const x of items){
  const t=await env.DB.prepare("SELECT t.id,CASE WHEN t.id='wedding-01' THEN 'Sikh + Hindu Wedding' ELSE t.title END AS title,t.current_version AS version,t.price_paise,t.currency,CAST(json_extract(v.manifest_json,'$.hosting_days') AS INTEGER) AS hosting_days FROM templates t JOIN template_versions v ON v.template_id=t.id AND v.version=t.current_version WHERE t.id=? AND t.status='active'").bind(x.id).first();
  if(!t||t.currency!=='INR'||!Number.isSafeInteger(t.price_paise)||t.price_paise<=0||!Number.isSafeInteger(t.hosting_days)||t.hosting_days<=0)bad('An invitation is no longer available. Review your cart.',409);
  const a=ADDONS.find(a=>a.id===x.addon_id);
  result.push({...t,addon_id:a?.id??null,addon_price_paise:a?.price_paise??0,extra_days:a?.days??0,total_days:t.hosting_days+(a?.days??0),total_paise:t.price_paise+(a?.price_paise??0)});
 }
 const total_paise=result.reduce((sum,t)=>sum+t.total_paise,0);
 if(!Number.isSafeInteger(total_paise)||total_paise>10000000)bad('Invalid checkout total.');
 return {items:result,total_paise,currency:'INR'};
}
async function orderFor(env,customer,id){
 if(!localId(id))bad('Invalid order.');
 const order=await env.DB.prepare('SELECT o.* FROM orders o JOIN checkout_requests c ON c.order_id=o.id WHERE o.id=? AND o.customer_id=?').bind(id,customer.id).first();
 if(!order)bad('Order not found.',404);return order;
}
async function checkoutResponse(env,o){
 const {results}=await env.DB.prepare('SELECT i.template_id AS id,h.addon_id FROM order_items i JOIN order_item_hosting h ON h.order_item_id=i.id WHERE i.order_id=? ORDER BY i.template_id').bind(o.id).all();
 return {order_id:o.id,provider_order_id:o.provider_order_id,status:o.status,total_paise:o.total_paise,currency:o.currency,key_id:env.RAZORPAY_KEY_ID,items:results??[],test_mode:true};
}
async function createOrder(env,c,data){
 const items=canonical(data.items), fingerprint=JSON.stringify(items);
 if(!localId(data.request_id))bad('Invalid checkout request.');
 if(!c.display_name||!c.whatsapp)bad('Complete your profile before paying.',409);
 const previous=await env.DB.prepare('SELECT o.*,r.cart_json FROM checkout_requests r JOIN orders o ON o.id=r.order_id WHERE r.customer_id=? AND r.request_id=?').bind(c.id,data.request_id).first();
 if(previous){
  if(previous.cart_json!==fingerprint||previous.total_paise!==data.expected_total_paise)bad('Cart changed. Start a new checkout.',409);
  if(!previous.provider_order_id)bad('This checkout could not be resumed. Start a new checkout.',409);
  return checkoutResponse(env,previous);
 }
 const q=await quote(env,items);if(data.expected_total_paise!==q.total_paise)bad('Prices changed. Please review the order total.',409);
 // Rate-limit expensive provider order creation per signed-in customer.
 const count=await env.DB.prepare("SELECT count(*) AS n FROM orders WHERE customer_id=? AND datetime(created_at)>datetime('now','-10 minutes')").bind(c.id).first();
 if(count?.n>=10)bad('Too many checkout attempts. Please wait a few minutes.',429);
 const id=uuid(),stmts=[
  env.DB.prepare('INSERT INTO orders(id,customer_id,total_paise,currency) VALUES(?,?,?,?)').bind(id,c.id,q.total_paise,'INR'),
  env.DB.prepare('INSERT INTO checkout_requests(customer_id,request_id,order_id,cart_json) VALUES(?,?,?,?)').bind(c.id,data.request_id,id,fingerprint)
 ];
 for(const t of q.items){const item=uuid();stmts.push(env.DB.prepare('INSERT INTO order_items(id,order_id,template_id,template_version,title_snapshot,unit_price_paise) VALUES(?,?,?,?,?,?)').bind(item,id,t.id,t.version,t.title,t.price_paise),env.DB.prepare('INSERT INTO order_item_hosting(order_item_id,base_days,extra_days,addon_id,addon_price_paise) VALUES(?,?,?,?,?)').bind(item,t.hosting_days,t.extra_days,t.addon_id,t.addon_price_paise));}
 // D1 batch is atomic; a competing request cannot create a second provider order.
 try{await env.DB.batch(stmts);}catch{bad('Checkout already started. Please retry.',409);}
 const remote=await gateway(env,'orders',{amount:q.total_paise,currency:'INR',receipt:id,partial_payment:false});
 if(!providerOrder(remote.id)||remote.amount!==q.total_paise||remote.currency!=='INR'||remote.receipt!==id)bad('Unexpected payment service response.',503);
 await env.DB.prepare('UPDATE orders SET provider_order_id=? WHERE id=? AND provider_order_id IS NULL').bind(remote.id,id).run();
 return checkoutResponse(env,await orderFor(env,c,id));
}
function matchesPayment(order,p){
 return providerPayment(p?.id)&&p.order_id===order.provider_order_id&&p.amount===order.total_paise&&p.currency===order.currency;
}
async function record(env,order,p,event){
 if(!matchesPayment(order,p))bad('Payment does not match the order.',409);
 const state=p.status;if(!['captured','authorized','failed'].includes(state))bad('Payment is not confirmed.',409);
 if(state==='captured'&&p.captured!==true)bad('Payment is not captured.',409);
 const statements=[env.DB.prepare("INSERT INTO payments(id,order_id,provider_payment_id,amount_paise,currency,status,verified_at) VALUES(?,?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(provider_payment_id) DO UPDATE SET status=CASE WHEN payments.status IN ('captured','refunded','partially_refunded') THEN payments.status ELSE excluded.status END,verified_at=CURRENT_TIMESTAMP WHERE payments.order_id=excluded.order_id AND payments.amount_paise=excluded.amount_paise AND payments.currency=excluded.currency").bind(uuid(),order.id,p.id,p.amount,p.currency,state)];
 if(state==='captured')statements.push(env.DB.prepare("UPDATE orders SET status='paid',paid_at=COALESCE(paid_at,CURRENT_TIMESTAMP) WHERE id=? AND status='pending' AND EXISTS(SELECT 1 FROM payments WHERE provider_payment_id=? AND order_id=? AND status='captured')").bind(order.id,p.id,order.id));
 if(event)statements.push(env.DB.prepare('INSERT INTO payment_events(event_id,event_type,payload_sha256,processed_at) VALUES(?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(event_id) DO NOTHING').bind(event.id,event.type,event.hash));
 await env.DB.batch(statements);
}
async function verify(env,c,data){
 const o=await orderFor(env,c,data.order_id);
 if(!providerOrder(o.provider_order_id)||!providerPayment(data.razorpay_payment_id)||data.razorpay_order_id!==o.provider_order_id||!equals(data.razorpay_signature,await mac(env.RAZORPAY_KEY_SECRET,enc.encode(o.provider_order_id+'|'+data.razorpay_payment_id))))bad('Payment signature could not be verified.',400);
 const p=await gateway(env,'payments/'+data.razorpay_payment_id);
 if(p.id!==data.razorpay_payment_id)bad('Payment does not match.');
 await record(env,o,p);
 return checkoutResponse(env,await orderFor(env,c,o.id));
}
async function webhook(req,env){
 const raw=await bytes(req,262144);
 if(!equals(req.headers.get('X-Razorpay-Signature'),await mac(env.RAZORPAY_WEBHOOK_SECRET,raw)))bad('Invalid signature.',401);
 const event=parse(raw),id=req.headers.get('X-Razorpay-Event-Id');
 if(!id||id.length>200)bad('Missing event ID.');
 if(!['payment.captured','payment.failed'].includes(event.event))return reply({ok:true});
 const hash=await digest(raw),previous=await env.DB.prepare('SELECT payload_sha256 FROM payment_events WHERE event_id=?').bind(id).first();
 if(previous){if(previous.payload_sha256!==hash)bad('Event mismatch.',409);return reply({ok:true});}
 const p=event.payload?.payment?.entity;if(!providerOrder(p?.order_id)||!providerPayment(p?.id))bad('Invalid payment event.');
 const o=await env.DB.prepare('SELECT o.* FROM orders o JOIN checkout_requests c ON c.order_id=o.id WHERE o.provider_order_id=?').bind(p.order_id).first();
 if(!o)return reply({ok:true}); // test payments from other integrations do not belong to us
 if(event.event==='payment.captured'&&p.status!=='captured'||event.event==='payment.failed'&&p.status!=='failed')bad('Invalid payment state.');
 await record(env,o,p,{id,type:event.event,hash});return reply({ok:true});
}
export async function handleCheckout(req,env){
 const url=new URL(req.url),path=url.pathname;
 if(!testReady(env)||url.origin!==env.APP_ORIGIN)return reply({error:'Test checkout is not available.'},503);
 try{
  if(path==='/api/payments/webhook'){if(req.method!=='POST')bad('Method not allowed.',405);return await webhook(req,env);}
  const c=await getCustomer(env,req);if(!c)bad('Please sign in to continue.',401);
  if(path==='/api/checkout/status'&&req.method==='GET')return reply(await checkoutResponse(env,await orderFor(env,c,url.searchParams.get('order_id'))));
  if(req.method!=='POST')bad('Method not allowed.',405);
  if(req.headers.get('Origin')!==env.APP_ORIGIN)bad('Request not allowed.',403);
  if(!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))bad('Invalid request.');
  const data=parse(await bytes(req,8192));
  if(path==='/api/checkout/quote')return reply({...await quote(env,canonical(data.items)),customer:{name:c.display_name||'',email:c.email,whatsapp:c.whatsapp||'',profile_complete:!!(c.display_name&&c.whatsapp)},test_mode:true});
  if(path==='/api/checkout/create')return reply(await createOrder(env,c,data));
  if(path==='/api/checkout/verify')return reply(await verify(env,c,data));
  bad('Not found.',404);
 }catch(e){return reply({error:e instanceof Problem?e.message:'Checkout temporarily unavailable. Please try again.'},e instanceof Problem?e.status:503);}
}
