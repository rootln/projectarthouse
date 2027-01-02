import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {handleEditor} from '../editor.js';
import {defaults,renderWedding,renderBirthday,birthdayScript,validate} from '../invitation-render.js';
const db=new DatabaseSync(':memory:'); db.exec('PRAGMA foreign_keys=ON');
for(const f of ['0001_initial.sql','0003_auth.sql','0004_checkout.sql'])db.exec(readFileSync(new URL('../migrations/'+f,import.meta.url),'utf8'));
class S{constructor(sql,args=[]){this.sql=sql;this.args=args;}bind(...args){return new S(this.sql,args);}async first(){return db.prepare(this.sql).get(...this.args)??null;}async run(){return{meta:db.prepare(this.sql).run(...this.args)};}}
const storage=new Map();const env={DB:{prepare:s=>new S(s)},APP_ORIGIN:'https://example.test',MEDIA:{async put(k,b){storage.set(k,b)},async delete(k){storage.delete(k)},async get(k){return storage.has(k)?{body:storage.get(k)}:null}},ASSETS:{async fetch(req){const p=new URL(req.url).pathname;if(p==='/templates/wedding-01/')return new Response('<html><head></head><body><p>Anaya and Arjun</p><script>window.WEDDING = {\n"venue":{},"events":[]\n};</script></body></html>');if(p==='/templates/birthday-01/')return new Response('<html><head><title>Birthday</title></head><body><span>Hey Princess,</span></body></html>');return new Response('not found',{status:404})}}};
function customer(n){const token=Buffer.alloc(32,n).toString('base64url'),id='c'+n;db.prepare('INSERT INTO customers(id,email,display_name,email_verified_at) VALUES(?,?,?,CURRENT_TIMESTAMP)').run(id,id+'@example.test',id);db.prepare("INSERT INTO sessions(token_hash,customer_id,expires_at) VALUES(?,?,datetime('now','+1 day'))").run(createHash('sha256').update(token).digest('hex'),id);return '__Host-arthouse_session='+token;}
const a=customer(1),b=customer(2);
for(const [id,category] of [['wedding-01','wedding'],['birthday-01','birthday']]){db.prepare("INSERT INTO templates(id,slug,title,category,price_paise,status,preview_path) VALUES(?,?,?,?,49900,'active',?)").run(id,id,id,category,'/templates/'+id+'/');db.prepare("INSERT INTO template_versions(template_id,version,renderer_key,manifest_json) VALUES(?,1,?,'{\"hosting_days\":30}')").run(id,category);}
function order(id,c,kind,status){db.prepare("INSERT INTO orders(id,customer_id,total_paise,currency,status) VALUES(?,?,62800,'INR',?)").run(id,c,status);db.prepare("INSERT INTO checkout_requests(customer_id,request_id,order_id,cart_json) VALUES(?,?,?,'[]')").run(c,'req-'+id,id);db.prepare("INSERT INTO order_items(id,order_id,template_id,template_version,title_snapshot,unit_price_paise) VALUES(?,?,?,1,'Invitation',49900)").run('item-'+id,id,kind);db.prepare("INSERT INTO order_item_hosting(order_item_id,base_days,extra_days,addon_price_paise) VALUES(?,30,20,12900)").run('item-'+id);}
order('a','c1','wedding-01','paid');order('b','c2','birthday-01','paid');order('p','c1','wedding-01','pending');
const req=(path,{cookie=a,item='item-a',body={},method='POST',origin=env.APP_ORIGIN}={})=>handleEditor(new Request(env.APP_ORIGIN+path+(path.startsWith('/api/editor/')?'?item='+item:''),{method,headers:{Cookie:cookie,Origin:origin,'Content-Type':'application/json'},...(method==='POST'?{body:JSON.stringify(body)}:{})}),env);
const open=()=>req('/api/editor/open');
assert.equal((await req('/api/editor/open',{cookie:''})).status,401);assert.equal((await req('/api/editor/open',{cookie:b})).status,404);assert.equal((await req('/api/editor/open',{item:'item-p'})).status,404);assert.equal((await req('/api/editor/open',{origin:'https://evil.test'})).status,403);
let r=await open();assert.equal(r.status,200);let d=await r.json();assert.equal(d.days,50);assert.equal(d.status,'draft');assert.equal(d.expires_at,null);assert.equal((await (await open()).json()).revision,d.revision);
assert.equal((await req('/api/editor/preview',{cookie:b,method:'GET'})).status,404);
const v={...d.values,bride:'Asha <script>alert(1)</script>',groom:'Dev'};
r=await req('/api/editor/save',{body:{revision:d.revision,values:v}});assert.equal(r.status,200);const old=d.revision;d=await r.json();assert.notEqual(d.revision,old);assert.equal((await req('/api/editor/save',{body:{revision:old,values:v}})).status,409);
r=await req('/api/editor/preview',{method:'GET'});assert.equal(r.status,200);assert.ok((await r.text()).includes('Asha &lt;script&gt;'));
const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aDXkAAAAASUVORK5CYII=','base64');
const up=await handleEditor(new Request(env.APP_ORIGIN+'/api/editor/upload?item=item-a',{method:'POST',headers:{Cookie:a,Origin:env.APP_ORIGIN,'Content-Type':'image/png'},body:image}),env);
assert.equal(up.status,200);const imageId=(await up.json()).id;
const pr=await handleEditor(new Request(env.APP_ORIGIN+'/api/editor/photo?item=item-a&id='+imageId,{headers:{Cookie:b}}),env);assert.equal(pr.status,404);
const ownPhoto=await handleEditor(new Request(env.APP_ORIGIN+'/api/editor/photo?item=item-a&id='+imageId,{headers:{Cookie:a}}),env);assert.equal(ownPhoto.status,200);
r=await req('/api/editor/save',{body:{revision:d.revision,values:v,photo:imageId}});d=await r.json();assert.equal(d.photo,imageId);
assert.equal((await req('/api/editor/publish',{body:{revision:d.revision}})).status,400);
r=await req('/api/editor/publish',{body:{revision:d.revision,confirm:true}});assert.equal(r.status,200);d=await r.json();assert.ok(d.link);assert.ok(d.expires_at);const link=d.link,expiry=d.expires_at;assert.equal((await req(link,{cookie:'',method:'GET'})).status,200);assert.equal((await req(link+'photo/'+imageId,{cookie:'',method:'GET'})).status,200);
r=await req('/api/editor/save',{body:{revision:d.revision,values:{...v,bride:'Changed'}}});d=await r.json();assert.equal(d.dirty,true);assert.ok(!(await (await req(link,{method:'GET',cookie:''})).text()).includes('Changed'));
r=await req('/api/editor/publish',{body:{revision:d.revision,confirm:true}});d=await r.json();assert.equal(d.link,link);assert.equal(d.expires_at,expiry);
await req('/api/editor/unpublish');assert.equal((await req(link,{method:'GET',cookie:''})).status,404);
r=await req('/api/editor/publish',{body:{revision:d.revision,confirm:true}});d=await r.json();assert.equal(d.expires_at,expiry);
db.prepare("UPDATE invitations SET expires_at=datetime('now','-1 day') WHERE order_item_id='item-a'").run();assert.equal((await req(link,{method:'GET',cookie:''})).status,404);assert.equal((await req('/api/editor/publish',{body:{revision:d.revision,confirm:true}})).status,409);
assert.throws(()=>validate('wedding',{...defaults.wedding,date:'2027-02-30'}));assert.throws(()=>validate('birthday',{...defaults.birthday,phone:'hello'}));
const fixture='<html><head></head><body><p>Anaya and Arjun</p><script>window.WEDDING = {\n"venue":{},"events":[]\n};</script></body></html>';
assert.ok(renderWedding(fixture,v).includes('&lt;script&gt;'));
assert.ok(renderBirthday('<html><head></head><body><span>Hey Princess,</span></body></html>',{...defaults.birthday,recipient:'</script><img src=x>'}).includes('\\u003c/script>'));
assert.ok(birthdayScript("const CATALOGUE_HOVER = false;\n(() => {\n  'use strict';").includes('const CATALOGUE_HOVER = true;'));
console.log('PASS editor ownership, payment gates, protected preview, validation, revision conflict, explicit publication, snapshot isolation, stable expiry, unpublish/republish, expiry denial, escaping.');
