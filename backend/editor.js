import {weddingTitle,ritualOptions} from './rituals.js';
import {getCustomer} from './auth.js';
import {defaults,normalize,validate,renderBirthday,renderWedding,birthdayScript} from './invitation-render.js';
const json=(d,status=200)=>Response.json(d,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer'}});
const fail=(error,status=400)=>json({error},status);
const idOk=s=>typeof s==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(s);
const joins=`FROM order_items i JOIN orders o ON o.id=i.order_id JOIN checkout_requests c ON c.order_id=o.id JOIN order_item_hosting h ON h.order_item_id=i.id JOIN templates t ON t.id=i.template_id LEFT JOIN invitations v ON v.order_item_id=i.id`;
const select=`SELECT i.id AS item, i.title_snapshot AS title,t.preview_path,i.template_id,i.template_version,c.mode,h.base_days+h.extra_days AS days,v.id,v.slug,v.status,v.draft_json,v.published_json,v.published_at,v.expires_at,CASE WHEN v.expires_at IS NOT NULL AND datetime(v.expires_at)<=CURRENT_TIMESTAMP THEN 1 ELSE 0 END AS expired `;
const paid="o.status='paid' AND c.mode IN ('test','live')";
const owned=(env,customer,item)=>env.DB.prepare(select+joins+' WHERE '+paid+' AND o.customer_id=? AND i.id=?').bind(customer,item).first();
const pub=(env,slug,mode)=>env.DB.prepare(select+joins+' WHERE '+paid+" AND v.namespace='invites' AND v.slug=? AND c.mode=? AND v.status='published' AND datetime(v.expires_at)>CURRENT_TIMESTAMP").bind(slug,mode).first();
const kindOf=r=>r.template_version===1&&['wedding-01','birthday-01'].includes(r.template_id)?r.template_id.split('-')[0]:null;
const draft=r=>JSON.parse(r.draft_json);
const slotMap=(kind,d)=>d.media&&typeof d.media==='object'?d.media:d.photo?{[kind==='wedding'?'legacy':'memory1']:{id:d.photo,type:'image/jpeg'}}:{};
const publicPath=r=>'/invites/'+r.mode+'/'+r.slug+'/';
const data=r=>({test_mode:r.mode==='test',item:r.item,title:kindOf(r)==='wedding'?weddingTitle:r.title,kind:kindOf(r),ritualOptions:kindOf(r)==='wedding'?ritualOptions:undefined,days:r.days,revision:draft(r).revision,values:validate(kindOf(r),draft(r).values),media:slotMap(kindOf(r),draft(r)),photo:draft(r).photo||null,status:r.expired?'expired':r.status,expires_at:r.expires_at,link:r.slug&&r.status==='published'&&!r.expired?publicPath(r):null,dirty:r.status==='published'&&r.draft_json!==r.published_json});
const privatePhoto=(item,id)=>'/api/editor/photo?item='+encodeURIComponent(item)+'&id='+encodeURIComponent(id);
const photoQuery=(env,r,id)=>env.DB.prepare("SELECT object_key,mime_type,size_bytes FROM media WHERE id=? AND invitation_id=? AND status='ready'").bind(id,r.id).first();
const htmlHeaders={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self'; frame-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; object-src 'none'"};
async function asset(env,request,path){const res=await env.ASSETS.fetch(new Request(new URL(path,request.url),{method:'GET'}));if(!res.ok)throw Error('Template asset unavailable');return res.text();}
async function render(env,req,r,d,publicView=false){
 const kind=kindOf(r);if(!kind||!d?.values)return fail('Invitation unavailable.',404);
 const v=validate(kind,d.values),media={};
 for(const [slot,ref] of Object.entries(slotMap(kind,d))){const m=await photoQuery(env,r,ref.id);if(m)media[slot]={type:m.mime_type,url:publicView?publicPath(r)+'photo/'+ref.id:privatePhoto(r.item,ref.id)};}
 const source=await asset(env,req,'/templates/'+kind+'-01/');
 const html=kind==='wedding'?renderWedding(source,v,media,r.mode==='test'):renderBirthday(source,v,media,r.mode==='test');
 return new Response(html,{headers:htmlHeaders});
}
const MIME={
 'image/jpeg':5,'image/png':5,'image/webp':5,
 'video/mp4':20,'video/webm':20,
 'audio/mpeg':10,'audio/mp4':10,'audio/wav':10,'audio/ogg':10
};
function accepts(kind,slot,type){
 if(kind==='wedding')return ['bride','groom','legacy'].includes(slot)&&type.startsWith('image/');
 return /^memory[1-5]$/.test(slot)?type.startsWith('image/')||type.startsWith('video/'):slot==='song'&&type.startsWith('audio/');
}
async function checkedMedia(env,r,kind,input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length>6)throw Error('Invalid media selection.');
 const out={};for(const [slot,ref] of Object.entries(input)){
  const id=typeof ref==='string'?ref:ref?.id;
  if(!idOk(id))throw Error('Invalid media selection.');
  const m=await photoQuery(env,r,id);
  if(!m||!accepts(kind,slot,m.mime_type)||!MIME[m.mime_type])throw Error('A selected file is unavailable or has the wrong format.');
  out[slot]={id,type:m.mime_type};
 }return out;
}
async function readPhoto(env,r,id,req){
 if(!idOk(id))return fail('Media unavailable.',404);const m=await photoQuery(env,r,id);if(!m||!MIME[m.mime_type])return fail('Media unavailable.',404);
 const total=m.size_bytes,h=req.headers.get('Range');let range=null;
 if(h){
  const q=/^bytes=(\d*)-(\d*)$/.exec(h);if(!q||(!q[1]&&!q[2]))return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+total}});
  let start=q[1]?Number(q[1]):Math.max(0,total-Number(q[2])),end=q[1]&&q[2]?Math.min(total-1,Number(q[2])):total-1;
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||start>=total)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+total}});
  range={offset:start,length:end-start+1};
 }
 const obj=await env.MEDIA.get(m.object_key,range?{range}:undefined);if(!obj)return fail('Media unavailable.',404);
 const headers={'Content-Type':m.mime_type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex','Content-Security-Policy':"default-src 'none'; sandbox",'Accept-Ranges':'bytes','Content-Length':String(range?.length||total)};
 if(range)headers['Content-Range']='bytes '+range.offset+'-'+(range.offset+range.length-1)+'/'+total;
 return new Response(obj.body,{status:range?206:200,headers});
}
async function upload(req,env,r){
 const type=req.headers.get('Content-Type'),slot=new URL(req.url).searchParams.get('slot')|| (kindOf(r)==='wedding'?'legacy':'memory1'),max=(MIME[type]||0)*1024*1024,len=req.headers.has('Content-Length')?Number(req.headers.get('Content-Length')):null;
 if(!max||!accepts(kindOf(r),slot,type)||(len!==null&&(!Number.isFinite(len)||len<12||len>max))||!req.body)return fail('Choose a supported file within the size limit.');
 const reader=req.body.getReader(),chunks=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();return fail('File is too large.');}chunks.push(value);}
 let bytes=new Uint8Array(size),off=0;for(const c of chunks){bytes.set(c,off);off+=c.length;}
 if(bytes.length<12)return fail('File is too short.');
 const ascii=(a,b)=>String.fromCharCode(...bytes.slice(a,b));
 const valid=type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255||type==='image/png'&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)||type==='image/webp'&&ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP'||(type==='video/mp4'||type==='audio/mp4')&&ascii(4,8)==='ftyp'||type==='video/webm'&&[0x1a,0x45,0xdf,0xa3].every((v,i)=>bytes[i]===v)||type==='audio/mpeg'&&(ascii(0,3)==='ID3'||bytes[0]===255&&(bytes[1]&0xe0)===0xe0)||type==='audio/wav'&&ascii(0,4)==='RIFF'&&ascii(8,12)==='WAVE'||type==='audio/ogg'&&ascii(0,4)==='OggS';
 if(!valid)return fail('The file does not match its selected format.');
 const count=await env.DB.prepare("SELECT COUNT(*) AS n,COALESCE(SUM(size_bytes),0) AS used FROM media WHERE invitation_id=?").bind(r.id).first();if(count.n>=30||count.used+bytes.length>120*1024*1024)return fail('Media upload allowance reached for this invitation.',429);
 const id=crypto.randomUUID(),key=r.mode+'-invitations/'+r.id+'/'+id;
 await env.MEDIA.put(key,bytes,{httpMetadata:{contentType:type}});
 try{await env.DB.prepare("INSERT INTO media(id,invitation_id,object_key,mime_type,size_bytes,status) VALUES(?,?,?,?,?,'ready')").bind(id,r.id,key,type,bytes.length).run();}catch(e){await env.MEDIA.delete(key);throw e;}
 return json({id,type});
}
export async function handleEditor(req,env){
 const u=new URL(req.url),p=u.pathname;
 if(!env.APP_ORIGIN||u.origin!==env.APP_ORIGIN)return fail('This invitation is unavailable on this address.',503);
 try{
  if(p.startsWith('/invites/test/')||p.startsWith('/invites/live/')){
   if(req.method!=='GET')return fail('Method not allowed.',405);
   const m=/^\/invites\/(test|live)\/([a-z0-9-]{3,80})\/(?:photo\/([a-zA-Z0-9-]+))?$/.exec(p);if(!m)return fail('Invitation not found.',404);
   const r=await pub(env,m[2],m[1]);if(!r)return fail('This invitation is not published or has expired.',404);
   const d=JSON.parse(r.published_json);if(m[3])return Object.values(slotMap(kindOf(r),d)).some(ref=>ref.id===m[3])?readPhoto(env,r,m[3],req):fail('Media unavailable.',404);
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
  if(p==='/api/editor/photo'&&isGet)return await readPhoto(env,r,u.searchParams.get('id'),req);
  if(isGet)return fail('Method not allowed.',405);
  if(r.expired)return fail('Hosting has expired. This invitation cannot be republished.',409);
  if(p==='/api/editor/upload')return await upload(req,env,r);
  if(p==='/api/editor/unpublish'){
   await env.DB.prepare("UPDATE invitations SET status='unpublished',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='published'").bind(r.id).run();
   return json(data(await owned(env,c.id,item)));
  }
  if(!['/api/editor/save','/api/editor/publish'].includes(p))return fail('Not found.',404);
  const raw=await req.text();if(raw.length>22000)return fail('Invitation details are too long.');
  let input;try{input=JSON.parse(raw);}catch{return fail('Invalid request.');}
  if(!input||input.revision!==draft(r).revision)return fail('This invitation changed in another tab. Reload before editing.',409);
  if(p.endsWith('/save')){
   let values;try{values=validate(kind,input.values);}catch(e){return fail(e.message);}
   let media;try{media=await checkedMedia(env,r,kind,input.media??(input.photo?{[kind==='wedding'?'legacy':'memory1']:{id:input.photo}}:{}));}catch(e){return fail(e.message);}
   const newDraft=JSON.stringify({revision:crypto.randomUUID(),values,media,photo:media.legacy?.id||media.memory1?.id||null});
   const q=await env.DB.prepare("UPDATE invitations SET draft_json=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND draft_json=?").bind(newDraft,r.id,r.draft_json).run();
   if(!q.meta.changes)return fail('Invitation changed in another tab. Reload.',409);
  }else{
   if(input.confirm!==true)return fail('Please confirm publication.');
   // Read the saved snapshot, not arbitrary client publication data. Never extend hosting on republish.
   const slug=r.mode+'-'+crypto.randomUUID().replace(/-/g,'');
   const q=await env.DB.prepare(`UPDATE invitations SET status='published',slug=COALESCE(slug,?),published_json=draft_json,published_at=COALESCE(published_at,CURRENT_TIMESTAMP),expires_at=COALESCE(expires_at,datetime('now','+'||?||' days')),updated_at=CURRENT_TIMESTAMP WHERE id=? AND draft_json=? AND (expires_at IS NULL OR datetime(expires_at)>CURRENT_TIMESTAMP) AND EXISTS(SELECT 1 FROM order_items i JOIN orders o ON o.id=i.order_id JOIN checkout_requests c ON c.order_id=o.id WHERE i.id=invitations.order_item_id AND o.status='paid' AND c.mode IN ('test','live'))`).bind(slug,r.days,r.id,r.draft_json).run();
   if(!q.meta.changes)return fail('Could not publish. Refresh and check payment or hosting.',409);
  }
  return json(data(await owned(env,c.id,item)));
 }catch{return fail('Invitation service temporarily unavailable. Please try again.',503);}
}

