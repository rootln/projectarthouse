import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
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
assert.ok(birthdayScript("const CATALOGUE_HOVER = false;\n(() => {\n  'use strict';").includes('const CATALOGUE_HOVER = false;'));
console.log('PASS editor ownership, payment gates, protected preview, validation, revision conflict, explicit publication, snapshot isolation, stable expiry, unpublish/republish, expiry denial, escaping.');
const oldWedding={...defaults.wedding};delete oldWedding.rituals;delete oldWedding.brideFather;delete oldWedding.brideMother;oldWedding.brideParents='Old Father & Old Mother';oldWedding.anand='11:45';
const migrated=validate('wedding',oldWedding);assert.equal(migrated.brideFather,'Old Father');assert.equal(migrated.brideMother,'Old Mother');assert.equal(migrated.rituals.find(x=>x.id==='anand').time,'11:45');
assert.throws(()=>validate('wedding',{...defaults.wedding,mapsLink:'https://evil.test/maps/abc'}));assert.equal(validate('wedding',{...defaults.wedding,mapsLink:'https://maps.app.goo.gl/abc'}).mapsLink,'https://maps.app.goo.gl/abc');
const selected=validate('wedding',{...defaults.wedding,rituals:[{id:'custom1',title:'Chooda',day:'pre',time:'10:15'}]});assert.equal(selected.rituals.length,1);assert.equal(selected.rituals[0].title,'Chooda');assert.throws(()=>validate('wedding',{...defaults.wedding,rituals:[{id:'custom1',title:'A',day:'pre',time:'bad'}]}));
let bd=await (await req('/api/editor/open',{cookie:b,item:'item-b'})).json();assert.equal(bd.kind,'birthday');
const mp4=new Uint8Array([0,0,0,16,102,116,121,112,105,115,111,109,0,0,0,0]);
const mp3=new Uint8Array([73,68,51,4,0,0,0,0,0,6,0,0,0,0,0,0]);
const uploadAs=(slot,type,bytes,cookie=b,item='item-b')=>handleEditor(new Request(env.APP_ORIGIN+'/api/editor/upload?item='+item+'&slot='+slot,{method:'POST',headers:{Cookie:cookie,Origin:env.APP_ORIGIN,'Content-Type':type},body:bytes}),env);
let response=await uploadAs('memory1','video/mp4',mp4);assert.equal(response.status,200);let video=(await response.json()).id;
response=await uploadAs('song','audio/mpeg',mp3);assert.equal(response.status,200);let song=(await response.json()).id;
assert.equal((await uploadAs('song','image/png',image)).status,400);assert.equal((await uploadAs('memory1','audio/mpeg',mp3)).status,400);assert.equal((await uploadAs('memory2','video/mp4',image)).status,400);
response=await req('/api/editor/save',{cookie:b,item:'item-b',body:{revision:bd.revision,values:bd.values,media:{memory1:{id:video},song:{id:song},memory2:{id:imageId}}}});assert.equal(response.status,400);
response=await req('/api/editor/save',{cookie:b,item:'item-b',body:{revision:bd.revision,values:bd.values,media:{memory1:{id:video},song:{id:song}}}});assert.equal(response.status,200);bd=await response.json();assert.equal(bd.media.memory1.type,'video/mp4');assert.equal(bd.media.song.type,'audio/mpeg');
response=await req('/api/editor/publish',{cookie:b,item:'item-b',body:{revision:bd.revision,confirm:true}});bd=await response.json();assert.ok(bd.link);
response=await handleEditor(new Request(env.APP_ORIGIN+bd.link+'photo/'+video,{headers:{Range:'bytes=0-7'}}),env);assert.equal(response.status,206);assert.equal(response.headers.get('Content-Range'),'bytes 0-7/16');assert.equal((await handleEditor(new Request(env.APP_ORIGIN+bd.link+'photo/'+imageId),env)).status,404);
response=await req('/api/editor/save',{cookie:b,item:'item-b',body:{revision:bd.revision,values:bd.values,media:{song:{id:song}}}});bd=await response.json();assert.equal((await req(bd.link+'photo/'+video,{method:'GET',cookie:''})).status,200);
response=await req('/api/editor/publish',{cookie:b,item:'item-b',body:{revision:bd.revision,confirm:true}});bd=await response.json();assert.equal((await req(bd.link+'photo/'+video,{method:'GET',cookie:''})).status,404);
console.log('PASS legacy parent and ritual migration, maps safety, custom rituals, photo/video/song slot restrictions, cross-customer denial, range headers and published media snapshot isolation.');

// Exercise the generated JavaScript, not just the rendered markup. String.replace
// interprets $$ as a single dollar in replacement strings, breaking the selector
// helper and preventing the envelope handler later in the script from binding.
const gateFixture='<html><head></head><body><script>window.WEDDING = {\n"venue":{},"events":[]\n};\n'+
 "const events=window.WEDDING.events; const mountDay=group=>mountedDays.push(group.querySelector('time').dateTime); const $=()=>({}); const $$=()=>groups; $$('.dayBlock').forEach(mountDay); unseal.onclick=()=>{opened.value=true};</script></body></html>";
function exerciseGate(values,expected){
 const html=renderWedding(gateFixture,values);
 const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 const groups=[values.preDate,values.date].map(date=>({querySelector:()=>({dateTime:date}),style:{},hidden:false}));
 const ctx={window:{},groups,mountedDays:[],unseal:{},opened:{value:false}};
 runInNewContext(script,ctx);
 assert.deepEqual(ctx.mountedDays,expected);
 assert.equal(typeof ctx.unseal.onclick,'function');
 ctx.unseal.onclick();assert.equal(ctx.opened.value,true);
 assert.equal(groups.filter(g=>!g.hidden).length,expected.length);
}
exerciseGate(defaults.wedding,[defaults.wedding.preDate,defaults.wedding.date]);
exerciseGate({...defaults.wedding,rituals:[]},[]);
exerciseGate({...defaults.wedding,preDate:defaults.wedding.date},[defaults.wedding.date]);
exerciseGate({...defaults.wedding,rituals:[{id:'custom1',title:'Chooda',day:'pre',time:'10:15'}]},[defaults.wedding.preDate]);
console.log('PASS rendered ritual selector executes and envelope click handler binds with default, empty, custom and same-date rituals.');


// Live invitation links are only available through their own namespace and carry no test watermark.
db.exec(readFileSync(new URL('../migrations/0006_live_checkout.sql',import.meta.url),'utf8'));
order('live','c1','wedding-01','paid');
db.prepare("UPDATE checkout_requests SET mode='live' WHERE order_id='live'").run();
let ld=await(await req('/api/editor/open',{item:'item-live'})).json();assert.equal(ld.test_mode,false);
ld=await(await req('/api/editor/publish',{item:'item-live',body:{revision:ld.revision,confirm:true}})).json();
assert.match(ld.link,/^\/invites\/live\/live-/);
const lr=await req(ld.link,{cookie:'',method:'GET'});assert.equal(lr.status,200);assert.ok(!(await lr.text()).includes('TEST INVITATION'));
assert.equal((await req(ld.link.replace('/invites/live/','/invites/test/'),{cookie:'',method:'GET'})).status,404);
db.prepare("UPDATE orders SET status='refunded' WHERE id='live'").run();
assert.equal((await req(ld.link,{cookie:'',method:'GET'})).status,404);
console.log('PASS live publication namespace, watermark removal, wrong-mode blocking and full-refund access revocation.');
