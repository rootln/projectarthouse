import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../worker.js';
const primary='https://projectarthouse.nirajkumarsahu138.workers.dev';
const secondary='https://www.projectarthouse.com';
const db=new DatabaseSync(':memory:');
for(const file of ['0001_initial.sql','0003_auth.sql'])db.exec(readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));
class Statement{constructor(sql,args=[]){this.sql=sql;this.args=args;}bind(...args){return new Statement(this.sql,args);}async first(){return db.prepare(this.sql).get(...this.args)??null;}async run(){return db.prepare(this.sql).run(...this.args);}}
const env={DB:{prepare:s=>new Statement(s)},APP_ORIGIN:primary,APP_SECONDARY_ORIGIN:secondary,AUTH_SECRET:'a'.repeat(64),GOOGLE_CLIENT_ID:'fake-client',GOOGLE_CLIENT_SECRET:'fake-secret'};
const call=(origin,path,options)=>worker.fetch(new Request(origin+path,options),env,{});
test('both approved origins retain account and dashboard access boundaries',async()=>{
 for(const origin of [primary,secondary]){
  const res=await call(origin,'/api/auth/me');
  assert.equal(res.status,200);assert.equal((await res.json()).customer,null);
  assert.equal((await call(origin,'/api/dashboard')).status,401);
  const oauth=await call(origin,'/api/auth/google/start');
  assert.equal(oauth.status,303);
  assert.equal(new URL(oauth.headers.get('location')).searchParams.get('redirect_uri'),origin+'/api/auth/google/callback');
  assert.ok(!oauth.headers.get('set-cookie').includes('Domain='));
 }
 assert.equal(env.APP_ORIGIN,primary);
});
test('unconfigured origin and cross-origin write are refused',async()=>{
 assert.equal((await call('https://untrusted.example','/api/auth/me')).status,503);
 assert.equal((await call(secondary,'/api/auth/logout',{method:'POST',headers:{Origin:primary,'Content-Type':'application/json'},body:'{}'})).status,403);
 assert.equal((await call(primary,'/api/auth/logout',{method:'POST',headers:{Origin:secondary,'Content-Type':'application/json'},body:'{}'})).status,403);
 assert.equal((await call(secondary,'/api/auth/logout',{method:'POST',headers:{Origin:secondary,'Content-Type':'application/json'},body:'{}'})).status,200);
});
