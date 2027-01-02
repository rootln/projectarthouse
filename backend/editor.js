import {getCustomer} from './auth.js';
import {defaults,validate,renderBirthday,renderWedding,birthdayScript} from './invitation-render.js';
const json=(d,status=200)=>Response.json(d,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer'}});
const fail=(error,status=400)=>json({error},status);
const idOk=s=>typeof s==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(s);
const joins=`FROM order_items i JOIN orders o ON o.id=i.order_id JOIN checkout_requests c ON c.order_id=o.id JOIN order_item_hosting h ON h.order_item_id=i.id JOIN templates t ON t.id=i.template_id LEFT JOIN invitations v ON v.order_item_id=i.id`;
const select=`SELECT i.id AS item, i.title_snapshot AS title,t.preview_path,i.template_id,i.template_version,h.base_days+h.extra_days AS days,v.id,v.slug,v.status,v.draft_json,v.published_json,v.published_at,v.expires_at,CASE WHEN v.expires_at IS NOT NULL AND datetime(v.expires_at)<=CURRENT_TIMESTAMP THEN 1 ELSE 0 END AS expired `;
const paid="o.status='paid' AND c.mode='test'";
const owned=(env,customer,item)=>env.DB.prepare(select+joins+' WHERE '+paid+' AND o.customer_id=? AND i.id=?').bind(customer,item).first();
const pub=(env,slug)=>env.DB.prepare(select+joins+' WHERE '+paid+" AND v.namespace='invites' AND v.slug=? AND v.status='published' AND datetime(v.expires_at)>CURRENT_TIMESTAMP").bind(slug).first();
const kindOf=r=>r.template_version===1&&['wedding-01','birthday-01'].includes(r.template_id)?r.template_id.split('-')[0]:null;
const draft=r=>JSON.parse(r.draft_json);
const data=r=>({item:r.item,title:r.title,kind:kindOf(r),days:r.days,revision:draft(r).revision,values:draft(r).values,photo:draft(r).photo||null,status:r.expired?'expired':r.status,expires_at:r.expires_at,link:r.slug&&r.status==='published'&&!r.expired?'/invites/test/'+r.slug+'/':null,dirty:r.status==='published'&&r.draft_json!==r.published_json});
const privatePhoto=(item,id)=>'/api/editor/photo?item='+encodeURIComponent(item)+'&id='+encodeURIComponent(id);
const photoQuery=(env,r,id)=>env.DB.prepare("SELECT object_key,mime_type FROM media WHERE id=? AND invitation_id=? AND status='ready'").bind(id,r.id).first();
const htmlHeaders={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self'; frame-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; object-src 'none'"};
async function asset(env,request,path){const res=await env.ASSETS.fetch(new Request(new URL(path,request.url),{method:'GET'}));if(!res.ok)throw Error('Template asset unavailable');return res.text();}
async function render(env,req,r,d,publicView=false){
 const kind=kindOf(r);if(!kind||!d?.values)return fail('Invitation unavailable.',404);
 const v=validate(kind,d.values);let photo=null;
 if(d.photo&&await photoQuery(env,r,d.photo))photo=publicView?'/invites/test/'+r.slug+'/photo/'+d.photo:privatePhoto(r.item,d.photo);
 const source=await asset(env,req,'/templates/'+kind+'-01/');
 const html=kind==='wedding'?renderWedding(source,v,photo):renderBirthday(source,v,photo);
 return new Response(html,{headers:htmlHeaders});
}
async function readPhoto(env,r,id){
 if(!idOk(id))return fail('Photo unavailable.',404);const m=await photoQuery(env,r,id);if(!m)return fail('Photo unavailable.',404);
 const obj=await env.MEDIA.get(m.object_key);if(!obj)return fail('Photo unavailable.',404);
 return new Response(obj.body,{headers:{'Content-Type':m.mime_type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex','Content-Security-Policy':"default-src 'none'; sandbox"}});
}
async function upload(req,env,r){
 const max=5*1024*1024, type=req.headers.get('Content-Type'),len=req.headers.has('Content-Length')?Number(req.headers.get('Content-Length')):null;
 if(!['image/jpeg','image/png','image/webp'].includes(type)||(len!==null&&(!Number.isFinite(len)||len<12||len>max))||!req.body)return fail('Choose a JPEG, PNG or WebP photo under 5 MB.');
 const reader=req.body.getReader(),chunks=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();return fail('Photo is too large.');}chunks.push(value);}
 let bytes=new Uint8Array(size),off=0;for(const c of chunks){bytes.set(c,off);off+=c.length;}
 if(bytes.length<12)return fail('Photo file is too short.');
 const ascii=(a,b)=>String.fromCharCode(...bytes.slice(a,b));
 if(!(type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255||type==='image/png'&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)||type==='image/webp'&&ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP'))return fail('Photo file format does not match.');
 const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM media WHERE invitation_id=?").bind(r.id).first();if(count.n>=20)return fail('Photo upload limit reached for this test invitation.',429);
 const id=crypto.randomUUID(),key='test-invitations/'+r.id+'/'+id;
 await env.MEDIA.put(key,bytes,{httpMetadata:{contentType:type}});
 try{await env.DB.prepare("INSERT INTO media(id,invitation_id,object_key,mime_type,size_bytes,status) VALUES(?,?,?,?,?,'ready')").bind(id,r.id,key,type,bytes.length).run();}catch(e){await env.MEDIA.delete(key);throw e;}
 return json({id});
}
export async function handleEditor(req,env){
 const u=new URL(req.url),p=u.pathname;
 if(!env.APP_ORIGIN||u.origin!==env.APP_ORIGIN)return fail('This invitation is unavailable on this address.',503);
 try{
  if(p.startsWith('/invites/test/')){
   if(req.method!=='GET')return fail('Method not allowed.',405);
   const m=/^\/invites\/test\/([a-z0-9-]{3,80})\/(?:photo\/([a-zA-Z0-9-]+))?$/.exec(p);if(!m)return fail('Invitation not found.',404);
   const r=await pub(env,m[1]);if(!r)return fail('This invitation is not published or has expired.',404);
   const d=JSON.parse(r.published_json);if(m[2])return d.photo===m[2]?readPhoto(env,r,m[2]):fail('Photo unavailable.',404);
   return await render(env,req,r,d,true);
  }
  if(p==='/api/editor/birthday-script'&&req.method==='GET')return new Response(birthdayScript(await asset(env,req,'/templates/birthday-01/script.js')),{headers:{'Content-Type':'application/javascript','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  const c=await getCustomer(env,req);if(!c)return fail('Please sign in.',401);
  const isGet=req.method==='GET';if(!isGet&&(req.method!=='POST'||req.headers.get('Origin')!==u.origin))return fail('Request not allowed.',403);
  const item=u.searchParams.get('item');if(!idOk(item))return fail('Invalid invitation.');
  let r=await owned(env,c.id,item);if(!r||!kindOf(r))return fail('Invitation is unavailable or payment is not confirmed.',404);
  const kind=kindOf(r);
  if(p==='/api/editor/open'&&!isGet){
   if(!r.id){const d=JSON.stringify({revision:crypto.randomUUID(),values:defaults[kind],photo:null});await env.DB.prepare("INSERT OR IGNORE INTO invitations(id,order_item_id,namespace,draft_json) VALUES(?,?,'invites',?)").bind(crypto.randomUUID(),item,d).run();r=await owned(env,c.id,item);}
   return json(data(r));
  }
  if(!r.id)return fail('Open this invitation first.',404);
  if(p==='/api/editor/preview'&&isGet)return await render(env,req,r,draft(r));
  if(p==='/api/editor/photo'&&isGet)return await readPhoto(env,r,u.searchParams.get('id'));
  if(isGet)return fail('Method not allowed.',405);
  if(r.expired)return fail('Hosting has expired. This test invitation cannot be republished.',409);
  if(p==='/api/editor/upload')return await upload(req,env,r);
  if(p==='/api/editor/unpublish'){
   await env.DB.prepare("UPDATE invitations SET status='unpublished',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='published'").bind(r.id).run();
   return json(data(await owned(env,c.id,item)));
  }
  if(!['/api/editor/save','/api/editor/publish'].includes(p))return fail('Not found.',404);
  const raw=await req.text();if(raw.length>16000)return fail('Invitation details are too long.');
  let input;try{input=JSON.parse(raw);}catch{return fail('Invalid request.');}
  if(!input||input.revision!==draft(r).revision)return fail('This invitation changed in another tab. Reload before editing.',409);
  if(p.endsWith('/save')){
   let values;try{values=validate(kind,input.values);}catch(e){return fail(e.message);}
   const photo=input.photo??null;if(photo&&(!idOk(photo)||!await photoQuery(env,r,photo)))return fail('Photo does not belong to this invitation.');
   const newDraft=JSON.stringify({revision:crypto.randomUUID(),values,photo});
   const q=await env.DB.prepare("UPDATE invitations SET draft_json=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND draft_json=?").bind(newDraft,r.id,r.draft_json).run();
   if(!q.meta.changes)return fail('Invitation changed in another tab. Reload.',409);
  }else{
   if(input.confirm!==true)return fail('Please confirm publication.');
   // Read the saved snapshot, not arbitrary client publication data. Never extend hosting on republish.
   const slug='test-'+crypto.randomUUID().replace(/-/g,'');
   const q=await env.DB.prepare(`UPDATE invitations SET status='published',slug=COALESCE(slug,?),published_json=draft_json,published_at=COALESCE(published_at,CURRENT_TIMESTAMP),expires_at=COALESCE(expires_at,datetime('now','+'||?||' days')),updated_at=CURRENT_TIMESTAMP WHERE id=? AND draft_json=? AND (expires_at IS NULL OR datetime(expires_at)>CURRENT_TIMESTAMP) AND EXISTS(SELECT 1 FROM order_items i JOIN orders o ON o.id=i.order_id JOIN checkout_requests c ON c.order_id=o.id WHERE i.id=invitations.order_item_id AND o.status='paid' AND c.mode='test')`).bind(slug,r.days,r.id,r.draft_json).run();
   if(!q.meta.changes)return fail('Could not publish. Refresh and check payment or hosting.',409);
  }
  return json(data(await owned(env,c.id,item)));
 }catch{return fail('Invitation service temporarily unavailable. Please try again.',503);}
}
