import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash,createHmac} from 'node:crypto';
import assert from 'node:assert/strict';
import worker from '../worker.js';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
for(const f of ['0001_initial.sql','0003_auth.sql','0004_checkout.sql'])db.exec(readFileSync(new URL('../migrations/'+f,import.meta.url),'utf8'));
class S{constructor(sql,args=[]){this.sql=sql;this.args=args;}bind(...args){return new S(this.sql,args);}async first(){return db.prepare(this.sql).get(...this.args)??null;}async run(){return db.prepare(this.sql).run(...this.args);}async all(){return {results:db.prepare(this.sql).all(...this.args)};}}
const env={DB:{prepare:s=>new S(s),batch:async ss=>{db.exec('BEGIN');try{let r=[];for(const s of ss)r.push(await s.run());db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}}},APP_ORIGIN:'https://example.test',RAZORPAY_KEY_ID:'rzp_test_example',RAZORPAY_KEY_SECRET:'fake-key',RAZORPAY_WEBHOOK_SECRET:'a'.repeat(64)};
function customer(id){const token=Buffer.alloc(32,id).toString('base64url');db.prepare('INSERT INTO customers(id,email,display_name,email_verified_at) VALUES(?,?,?,CURRENT_TIMESTAMP)').run('customer'+id,'example'+id+'@example.test','Customer '+id);db.prepare('INSERT INTO customer_profiles(customer_id,whatsapp) VALUES(?,?)').run('customer'+id,'+919876543210');db.prepare("INSERT INTO sessions(token_hash,customer_id,expires_at) VALUES(?,?,datetime('now','+1 day'))").run(createHash('sha256').update(token).digest('hex'),'customer'+id);return '__Host-arthouse_session='+token;}
const c1=customer(1),c2=customer(2);
db.prepare("INSERT INTO templates(id,slug,title,category,price_paise,status) VALUES('wedding-01','wedding-01','Wedding','wedding',49900,'active')").run();
db.prepare("INSERT INTO template_versions(template_id,version,renderer_key,manifest_json) VALUES('wedding-01',1,'wedding','{\"hosting_days\":30}')").run();
let orders=0,payment;
globalThis.fetch=async(url,opt)=>{assert.equal(opt.headers.Authorization,'Basic '+btoa(env.RAZORPAY_KEY_ID+':'+env.RAZORPAY_KEY_SECRET));if(url.endsWith('/orders')){orders++;const d=JSON.parse(opt.body);return Response.json({...d,id:'order_'+orders});}if(url.endsWith('/payments/'+payment?.id))return Response.json(payment);throw Error('unexpected gateway call');};
const req=(path,data,cookie=c1,origin=env.APP_ORIGIN)=>worker.fetch(new Request(env.APP_ORIGIN+path,{method:data===undefined?'GET':'POST',headers:{Cookie:cookie,...(data===undefined?{}:{'Content-Type':'application/json',Origin:origin})},...(data===undefined?{}:{body:JSON.stringify(data)})}),env);
const api=(path,data,cookie,origin)=>req('/api/checkout/'+path,data,cookie,origin);
const mac=(secret,text)=>createHmac('sha256',secret).update(text).digest('hex');
async function webhook(event,id,signature){const raw=JSON.stringify(event);return worker.fetch(new Request(env.APP_ORIGIN+'/api/payments/webhook',{method:'POST',headers:{'Content-Type':'application/json','X-Razorpay-Event-Id':id,'X-Razorpay-Signature':signature??mac(env.RAZORPAY_WEBHOOK_SECRET,raw)},body:raw}),env);}
const items=[{id:'wedding-01',addon_id:'hosting-20',price_paise:1}];
let r=await api('quote',{items},'');assert.equal(r.status,401);assert.equal((await api('quote',{items},c1,'https://evil.test')).status,403);
r=await api('quote',{items});assert.equal(r.status,200);let q=await r.json();assert.equal(q.total_paise,62800);assert.equal(q.items[0].total_days,50);
assert.equal((await api('quote',{items:[{id:'wedding-01',addon_id:'fake'}]})).status,400);
assert.equal((await api('quote',{items:[items[0],items[0]]})).status,400);
const data={items,expected_total_paise:62800,request_id:crypto.randomUUID()};
assert.equal((await api('create',{...data,expected_total_paise:1})).status,409);assert.equal(orders,0);
r=await api('create',data);assert.equal(r.status,200);const order=await r.json();assert.equal(order.status,'pending');assert.equal(order.total_paise,62800);assert.equal(order.provider_order_id,'order_1');
assert.equal((await(await api('create',data)).json()).order_id,order.order_id);assert.equal(orders,1);
assert.equal((await api('status?order_id='+order.order_id,undefined,c2)).status,404);
const verification={order_id:order.order_id,razorpay_order_id:order.provider_order_id,razorpay_payment_id:'pay_1',razorpay_signature:mac(env.RAZORPAY_KEY_SECRET,'order_1|pay_1')};
assert.equal((await api('verify',{...verification,razorpay_signature:'incorrect'})).status,400);
assert.equal((await api('verify',verification,c2)).status,404);
payment={id:'pay_1',order_id:'order_1',amount:1,currency:'INR',status:'captured',captured:true};assert.equal((await api('verify',verification)).status,409);
payment={...payment,amount:62800,status:'authorized',captured:false};assert.equal((await(await api('verify',verification)).json()).status,'pending');
payment={...payment,status:'captured',captured:true};const event={event:'payment.captured',payload:{payment:{entity:payment}}};
assert.equal((await webhook(event,'evt1','bad')).status,401);assert.equal((await webhook(event,'evt1')).status,200);assert.equal((await webhook(event,'evt1')).status,200);
assert.equal((await(await api('status?order_id='+order.order_id)).json()).status,'paid');assert.equal(db.prepare('SELECT count(*) AS n FROM payment_events').get().n,1);
assert.equal((await(await api('verify',verification)).json()).status,'paid');
assert.equal((await webhook({event:'payment.failed',payload:{payment:{entity:{...payment,status:'failed',captured:false}}}},'evt2')).status,200);
assert.equal(db.prepare('SELECT status FROM payments WHERE provider_payment_id=?').get('pay_1').status,'captured');
assert.equal(db.prepare('SELECT extra_days FROM order_item_hosting').get().extra_days,20);
env.RAZORPAY_KEY_ID='rzp_live_example';assert.equal((await api('quote',{items})).status,503);
console.log('PASS: signed-in checkout, CSRF, trusted prices, hosting snapshot, cart validation, idempotent create, ownership checks, signature and amount validation, authorized vs captured, webhook replay, monotonic payment state and live-key rejection.');


// Existing test purchases survive migration. Live and test keys/IDs stay isolated.
db.exec(readFileSync(new URL('../migrations/0006_live_checkout.sql',import.meta.url),'utf8'));
assert.equal(db.prepare('SELECT mode FROM checkout_requests').get().mode,'test');
env.RAZORPAY_KEY_ID='rzp_test_example';
env.APP_ORIGIN='https://www.projectarthouse.com';
env.CHECKOUT_MODE='live';
env.RAZORPAY_LIVE_KEY_ID='rzp_live_example';
env.RAZORPAY_LIVE_KEY_SECRET='fake-live-key';
env.RAZORPAY_LIVE_WEBHOOK_SECRET='b'.repeat(64);
env.CHECKOUT_LIVE_PILOT_EMAIL='example1@example.test';
assert.equal((await api('quote',{items},c2)).status,403);
assert.equal((await api('create',data)).status,409); // missing live confirmation
const liveQuote=await(await api('quote',{items})).json();assert.equal(liveQuote.mode,'live');assert.equal(liveQuote.test_mode,false);
globalThis.fetch=async(url,opt)=>{
 assert.equal(opt.headers.Authorization,'Basic '+btoa(env.RAZORPAY_LIVE_KEY_ID+':'+env.RAZORPAY_LIVE_KEY_SECRET));
 if(url.endsWith('/orders')){const d=JSON.parse(opt.body);return Response.json({...d,id:'order_live1'});}
 if(url.endsWith('/payments/pay_live1'))return Response.json(payment);
 throw Error('Unexpected gateway');
};
const live=await(await api('create',{...data,expected_mode:'live'})).json();
assert.equal(live.mode,'live');assert.notEqual(live.order_id,order.order_id);
assert.equal(db.prepare("SELECT count(*) AS n FROM checkout_requests WHERE mode='test'").get().n,1);
assert.equal((await(await api('status?order_id='+order.order_id)).json()).test_mode,true);
payment={id:'pay_live1',order_id:'order_live1',amount:62800,currency:'INR',status:'captured',captured:true};
const liveEvent={event:'payment.captured',payload:{payment:{entity:payment}}};
async function liveHook(event,id,secret=env.RAZORPAY_LIVE_WEBHOOK_SECRET){
 const raw=JSON.stringify(event);return worker.fetch(new Request(env.APP_ORIGIN+'/api/payments/live-webhook',{method:'POST',headers:{'X-Razorpay-Event-Id':id,'X-Razorpay-Signature':mac(secret,raw)},body:raw}),env);
}
assert.equal((await liveHook(liveEvent,'evt1',env.RAZORPAY_WEBHOOK_SECRET)).status,401);
assert.equal((await webhook(liveEvent,'wrong-mode')).status,200);
assert.equal((await(await api('status?order_id='+live.order_id)).json()).status,'pending');
assert.equal((await liveHook(liveEvent,'evt1')).status,200);
assert.equal((await liveHook(liveEvent,'evt1')).status,200);
assert.equal((await(await api('status?order_id='+live.order_id)).json()).status,'paid');
env.CHECKOUT_MODE='test'; // switching off new live charges does not break old live webhooks.
payment={...payment,amount_refunded:62800,status:'refunded'};
assert.equal((await liveHook({event:'refund.processed',payload:{refund:{entity:{payment_id:'pay_live1'}}}},'refund1')).status,200);
assert.equal((await(await api('status?order_id='+live.order_id)).json()).status,'refunded');
assert.equal((await(await api('status?order_id='+order.order_id)).json()).status,'paid');
console.log('PASS migration, independent credentials, pilot allowlist, explicit live confirmation, old test order preservation, signed live webhooks, replay, cross-mode isolation, refund reconciliation after disabling live checkout.');
