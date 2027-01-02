import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import worker from '../worker.js';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
for(const f of ['0001_initial.sql','0003_auth.sql','0004_checkout.sql'])db.exec(readFileSync(new URL('../migrations/'+f,import.meta.url),'utf8'));
class S{constructor(sql,args=[]){this.sql=sql;this.args=args;}bind(...args){return new S(this.sql,args);}async first(){return db.prepare(this.sql).get(...this.args)??null;}async all(){return {results:db.prepare(this.sql).all(...this.args)};}}
const env={DB:{prepare:s=>new S(s)},APP_ORIGIN:'https://example.test'};
function customer(id){const token=Buffer.alloc(32,id).toString('base64url');const name='customer'+id;db.prepare('INSERT INTO customers(id,email,display_name,email_verified_at) VALUES(?,?,?,CURRENT_TIMESTAMP)').run(name,name+'@example.test','Customer '+id);db.prepare("INSERT INTO sessions(token_hash,customer_id,expires_at) VALUES(?,?,datetime('now','+1 day'))").run(createHash('sha256').update(token).digest('hex'),name);return '__Host-arthouse_session='+token;}
const c1=customer(1),c2=customer(2),c3=customer(3);
db.prepare("INSERT INTO templates(id,slug,title,category,price_paise,status,thumbnail_path) VALUES('wedding-01','wedding-01','Wedding','wedding',49900,'active','/templates/wedding-01/cover.webp')").run();
db.prepare("INSERT INTO template_versions(template_id,version,renderer_key,manifest_json) VALUES('wedding-01',1,'wedding','{\"hosting_days\":30}')").run();
function order(id,customer,status,test=true){
 db.prepare("INSERT INTO orders(id,customer_id,total_paise,currency,status,paid_at,created_at) VALUES(?,?,62800,'INR',?,CASE WHEN ?='paid' THEN CURRENT_TIMESTAMP END,?)").run(id,customer,status,status,'2027-01-02 12:00:00');
 if(test)db.prepare("INSERT INTO checkout_requests(customer_id,request_id,order_id,cart_json) VALUES(?,?,?,'[]')").run(customer,'request-'+id,id);
 db.prepare("INSERT INTO order_items(id,order_id,template_id,template_version,title_snapshot,unit_price_paise) VALUES(?,?,'wedding-01',1,'Wedding snapshot',49900)").run('item-'+id,id);
 db.prepare("INSERT INTO order_item_hosting(order_item_id,base_days,extra_days,addon_id,addon_price_paise) VALUES(?,30,20,'hosting-20',12900)").run('item-'+id);
 if(status==='paid')db.prepare("INSERT INTO payments(id,order_id,provider_payment_id,amount_paise,currency,status) VALUES(?,?,?,62800,'INR','captured')").run('p-'+id,id,'pay_'+id);
}
for(let i=0;i<23;i++)order('a'+String(i).padStart(2,'0'),'customer1',i===0?'paid':'pending');
order('b01','customer2','paid');order('legacy','customer1','paid',false);
db.prepare("INSERT INTO invitations(id,order_item_id,namespace,status,draft_json) VALUES('draft-a','item-a00','invites','draft','{\"private\":\"secret draft content\"}')").run();
const req=(cookie='',suffix='',method='GET',domain=env.APP_ORIGIN)=>worker.fetch(new Request(domain+'/api/dashboard'+suffix,{method,headers:{Cookie:cookie}}),env);
assert.equal((await req()).status,401);assert.equal((await req(c1,'','POST')).status,405);assert.equal((await req(c1,'','GET','https://evil.test')).status,503);assert.equal((await req(c1,'?offset=-1')).status,400);
let r=await req(c1);assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');let data=await r.json();assert.equal(data.customer.email,'customer1@example.test');assert.equal(data.summary.order_count,23);assert.equal(data.summary.paid_orders,1);assert.equal(data.summary.invitation_count,1);assert.equal(data.orders.length,20);assert.equal(data.next_offset,20);assert.ok(data.orders.every(o=>o.id.startsWith('a')&&o.mode==='test'));
r=await req(c1,'?offset=20&customer_id=customer2');data=await r.json();assert.equal(data.orders.length,3);assert.equal(data.next_offset,null);const paid=data.orders.find(o=>o.id==='a00');assert.equal(paid.payment_reference,'pay_a00');assert.equal(paid.items[0].title,'Wedding snapshot');assert.equal(paid.items[0].base_days+paid.items[0].extra_days,50);assert.equal(paid.items[0].invitation_status,'draft');assert.equal(paid.items[0].addon_price_paise,12900);assert.ok(!JSON.stringify(data).includes('secret draft content'));
data=await(await req(c2)).json();assert.equal(data.orders.length,1);assert.equal(data.orders[0].id,'b01');
data=await(await req(c3)).json();assert.equal(data.summary.invitation_count,0);assert.deepEqual(data.orders,[]);
console.log('PASS: private dashboard, method/origin checks, customer isolation, test-only orders, pagination, older paid purchases, empty account, hosting snapshots, test receipt metadata and no private draft content.');
