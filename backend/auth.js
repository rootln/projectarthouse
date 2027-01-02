// Customer authentication. Secrets are runtime bindings only.
const enc = new TextEncoder();
const SESSION = '__Host-arthouse_session', OAUTH = '__Host-arthouse_oauth';
const SESSION_AGE = 30 * 86400, OTP_AGE = 600;
const now = () => Math.floor(Date.now()/1000);
const bytes = n => crypto.getRandomValues(new Uint8Array(n));
const hex = b => Array.from(new Uint8Array(b), x=>x.toString(16).padStart(2,'0')).join('');
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')), c=>c.charCodeAt(0));
const random = () => b64(bytes(32));
const sha = async s => hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
const hkey = env => crypto.subtle.importKey('raw',enc.encode(env.AUTH_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
const mac = async (env,s) => hex(await crypto.subtle.sign('HMAC',await hkey(env),enc.encode(s)));
const eq = (a,b) => { if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0; };
const emailOf = v => typeof v==='string' && v.trim().length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? v.trim().toLowerCase() : null;
const nameOf = v => typeof v==='string' ? v.trim().slice(0,100) : '';
const cookie = (name,value,age) => name+'='+value+'; Path=/; Max-Age='+age+'; HttpOnly; Secure; SameSite=Lax';
const getCookie = (req,name) => (req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||'';
const headers = () => new Headers({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer'});
function json(data,status=200,cookies=[]){const h=headers();for(const c of cookies)h.append('Set-Cookie',c);return Response.json(data,{status,headers:h});}
function redirect(path,cookies=[]){const h=headers();h.set('Location',path);for(const c of cookies)h.append('Set-Cookie',c);return new Response(null,{status:303,headers:h});}
const fail = (msg,status=400) => json({error:msg},status);
const googleFail = code => redirect('/account/?login='+code,[cookie(OAUTH,'',0)]);
const authReady = env => typeof env.AUTH_SECRET==='string' && /^[a-f0-9]{64}$/i.test(env.AUTH_SECRET);
const googleReady = env => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
const emailReady = env => !!(env.RESEND_API_KEY && env.EMAIL_FROM);
async function body(req){
  if(!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||''))throw new Error('bad body');
  if(Number(req.headers.get('Content-Length')||0)>4096)throw new Error('bad body');
  const reader=req.body?.getReader();if(!reader)throw new Error('bad body');
  const chunks=[];let size=0;while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();throw new Error('bad body');}chunks.push(value);}
  const all=new Uint8Array(size);let pos=0;for(const c of chunks){all.set(c,pos);pos+=c.byteLength;}
  const obj=JSON.parse(new TextDecoder().decode(all));if(!obj||typeof obj!=='object'||Array.isArray(obj))throw new Error('bad body');return obj;
}
async function limit(env,kind,subject,seconds,max){
  const t=now(),slot=Math.floor(t/seconds), key=await mac(env,'rate:'+kind+':'+subject+':'+slot);
  const row=await env.DB.prepare('INSERT INTO auth_rate_limits(bucket,hits,expires_at) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 WHERE hits<? RETURNING hits').bind(key,(slot+1)*seconds,max).first();
  return !!row;
}
async function prune(env){
  const t=now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM auth_rate_limits WHERE expires_at<?').bind(t-3600),
    env.DB.prepare('DELETE FROM auth_otp WHERE expires_at<?').bind(t-3600),
    env.DB.prepare("DELETE FROM sessions WHERE datetime(expires_at)<datetime('now','-1 day') OR (revoked_at IS NOT NULL AND datetime(revoked_at)<datetime('now','-1 day'))")
  ]);
}
function code6(){let n;do{n=crypto.getRandomValues(new Uint32Array(1))[0];}while(n>=4294000000);return String(n%1000000).padStart(6,'0');}
async function customerForEmail(env,email,name=''){
  return env.DB.prepare("INSERT INTO customers(id,email,display_name,email_verified_at) VALUES(?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(email) DO UPDATE SET email_verified_at=COALESCE(customers.email_verified_at,CURRENT_TIMESTAMP),display_name=COALESCE(NULLIF(customers.display_name,''),excluded.display_name) RETURNING id").bind(crypto.randomUUID(),email,name||null).first();
}
export async function getCustomer(env,req){
  const token=getCookie(req,SESSION);
  if(!/^[A-Za-z0-9_-]{43}$/.test(token))return null;
  return env.DB.prepare("SELECT c.id,c.email,c.display_name,p.whatsapp FROM sessions s JOIN customers c ON c.id=s.customer_id LEFT JOIN customer_profiles p ON p.customer_id=c.id WHERE s.token_hash=? AND s.revoked_at IS NULL AND datetime(s.expires_at)>datetime('now')").bind(await sha(token)).first();
}
function profile(c){return c?{id:c.id,email:c.email,name:c.display_name||'',whatsapp:c.whatsapp||'',profile_complete:!!(c.display_name&&c.whatsapp)}:null;}
async function session(env,req,id){
  const token=random(), old=getCookie(req,SESSION);
  const statements=[env.DB.prepare('INSERT INTO sessions(token_hash,customer_id,expires_at) VALUES(?,?,?)').bind(await sha(token),id,new Date((now()+SESSION_AGE)*1000).toISOString())];
  if(/^[A-Za-z0-9_-]{43}$/.test(old))statements.push(env.DB.prepare('UPDATE sessions SET revoked_at=CURRENT_TIMESTAMP WHERE token_hash=? AND revoked_at IS NULL').bind(await sha(old)));
  await env.DB.batch(statements);return cookie(SESSION,token,SESSION_AGE);
}
async function otpStart(env,req,data){
  if(!emailReady(env))return fail('Email login is temporarily unavailable.',503);
  const email=emailOf(data.email);if(!email)return fail('Enter a valid email address.');
  const ip=req.headers.get('CF-Connecting-IP')||'unknown';
  if(!await limit(env,'send-ip',ip,900,8)||!await limit(env,'send-email-minute',email,60,1)||!await limit(env,'send-email',email,900,3)||!await limit(env,'send-total','all',86400,75))return fail('Too many requests. Please try again later or use Google.',429);
  const id=random(),code=code6(),exp=now()+OTP_AGE,digest=await mac(env,'otp:'+id+':'+email+':'+code);
  await env.DB.prepare('INSERT INTO auth_otp(email,challenge_id,code_mac,expires_at,attempts,consumed_at) VALUES(?,?,?,?,0,NULL) ON CONFLICT(email) DO UPDATE SET challenge_id=excluded.challenge_id,code_mac=excluded.code_mac,expires_at=excluded.expires_at,attempts=0,consumed_at=NULL').bind(email,id,digest,exp).run();
  let sent=false;
  try{
    const res=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:env.EMAIL_FROM,to:[email],subject:'Your Project Arthouse verification code',text:'Your verification code is '+code+'. It expires in 10 minutes. If you did not request this code, ignore this message. Do not share this code.',html:'<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:28px;color:#26382d"><h2>Project Arthouse</h2><p>Use the following code to sign in.</p><p style="font-size:32px;letter-spacing:6px;font-weight:bold">'+code+'</p><p>Expires in 10 minutes. Do not share this code. If you did not request it, ignore this email.</p></div>'})});
    sent=res.ok;
  }catch{}
  if(!sent){await env.DB.prepare('DELETE FROM auth_otp WHERE email=? AND challenge_id=?').bind(email,id).run();return fail('Could not send a code. Try again later or use Google.',503);}
  return json({challenge_id:id,expires_in:OTP_AGE});
}
async function otpVerify(env,req,data){
  const email=emailOf(data.email),id=data.challenge_id,code=data.code;
  if(!email||typeof id!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(id)||typeof code!=='string'||!/^\d{6}$/.test(code))return fail('Enter the six-digit verification code.');
  const ip=req.headers.get('CF-Connecting-IP')||'unknown';
  if(!await limit(env,'verify-ip',ip,900,40)||!await limit(env,'verify-email',email,900,15))return fail('Too many attempts. Try again later.',429);
  const digest=await mac(env,'otp:'+id+':'+email+':'+code);
  // Every submitted code consumes an attempt atomically. A valid code can be used only once.
  const row=await env.DB.prepare('UPDATE auth_otp SET attempts=attempts+1,consumed_at=CASE WHEN code_mac=? THEN ? ELSE consumed_at END WHERE email=? AND challenge_id=? AND expires_at>? AND attempts<5 AND consumed_at IS NULL RETURNING consumed_at').bind(digest,now(),email,id,now()).first();
  if(!row?.consumed_at)return fail('Invalid or expired code. Request a new code if needed.',401);
  const customer=await customerForEmail(env,email);
  return json({ok:true},200,[await session(env,req,customer.id)]);
}
async function googleStart(env,req){
  if(!googleReady(env))return googleFail('unavailable');
  const ip=req.headers.get('CF-Connecting-IP')||'unknown';
  if(!await limit(env,'google-ip',ip,900,30))return googleFail('rate');
  const verifier=random(),state=random(),nonce=random();
  const payload=b64(enc.encode(JSON.stringify({verifier,state,nonce,expires:now()+600})));
  const signed=payload+'.'+await mac(env,'oauth:'+payload);
  const challenge=b64(await crypto.subtle.digest('SHA-256',enc.encode(verifier)));
  const u=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  u.search=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:env.APP_ORIGIN+'/api/auth/google/callback',response_type:'code',scope:'openid email profile',state,nonce,code_challenge:challenge,code_challenge_method:'S256',prompt:'select_account'}).toString();
  return redirect(u.toString(),[cookie(OAUTH,signed,600)]);
}
async function claimsFromGoogle(env,token,nonce){
  if(typeof token!=='string'||token.length>16000)throw new Error('token');
  const [a,b,c,...extra]=token.split('.');if(!a||!b||!c||extra.length)throw new Error('token');
  const parse=s=>JSON.parse(new TextDecoder().decode(unb64(s)));
  const h=parse(a),p=parse(b);
  if(h.alg!=='RS256'||typeof h.kid!=='string')throw new Error('algorithm');
  const response=await fetch('https://www.googleapis.com/oauth2/v3/certs');if(!response.ok)throw new Error('keys');
  const {keys}=await response.json(),jwk=keys?.find(x=>x.kid===h.kid&&x.kty==='RSA');
  if(!jwk)throw new Error('key');
  const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,unb64(c),enc.encode(a+'.'+b)))throw new Error('signature');
  if(!['https://accounts.google.com','accounts.google.com'].includes(p.iss)||p.aud!==env.GOOGLE_CLIENT_ID||(p.azp&&p.azp!==env.GOOGLE_CLIENT_ID)||typeof p.exp!=='number'||p.exp<=now()||typeof p.iat!=='number'||p.iat>now()+60||p.nonce!==nonce||typeof p.sub!=='string'||!p.sub||p.email_verified!==true||!emailOf(p.email))throw new Error('claims');
  return p;
}
async function googleCallback(env,req,url){
  if(!googleReady(env))return googleFail('unavailable');
  try{
    if(url.searchParams.has('error'))return googleFail('cancelled');
    const [payload,signature,...extra]=getCookie(req,OAUTH).split('.');
    if(!payload||!signature||extra.length||!eq(signature,await mac(env,'oauth:'+payload)))return googleFail('expired');
    const state=JSON.parse(new TextDecoder().decode(unb64(payload)));
    if(state.expires<=now()||!eq(state.state,url.searchParams.get('state'))||!url.searchParams.get('code'))return googleFail('expired');
    const result=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code:url.searchParams.get('code'),client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:env.APP_ORIGIN+'/api/auth/google/callback',grant_type:'authorization_code',code_verifier:state.verifier})});
    if(!result.ok)return googleFail('failed');
    const {id_token}=await result.json(),p=await claimsFromGoogle(env,id_token,state.nonce);
    let identity=await env.DB.prepare('SELECT customer_id FROM google_identities WHERE subject=?').bind(p.sub).first();
    if(!identity){
      const email=emailOf(p.email);
      // Google is authoritative for Gmail and Workspace addresses; other addresses must use our OTP.
      if(!email.endsWith('@gmail.com')&&!(typeof p.hd==='string'&&p.hd))return googleFail('email');
      const person=await customerForEmail(env,email,nameOf(p.name));
      await env.DB.prepare('INSERT OR IGNORE INTO google_identities(subject,customer_id) VALUES(?,?)').bind(p.sub,person.id).run();
      identity=await env.DB.prepare('SELECT customer_id FROM google_identities WHERE subject=?').bind(p.sub).first();
      if(!identity)return googleFail('email');
    }
    return redirect('/account/',[cookie(OAUTH,'',0),await session(env,req,identity.customer_id)]);
  }catch{return googleFail('failed');}
}
export async function handleAuth(req,env,ctx){
  const url=new URL(req.url),path=url.pathname,method=req.method;
  if(!authReady(env)||!env.APP_ORIGIN||url.origin!==env.APP_ORIGIN)return fail('Authentication is not available on this address.',503);
  try{
    if(path==='/api/auth/google/start'&&method==='GET')return await googleStart(env,req);
    if(path==='/api/auth/google/callback'&&method==='GET')return await googleCallback(env,req,url);
    if(path==='/api/auth/me'&&method==='GET')return json({customer:profile(await getCustomer(env,req)),methods:{google:googleReady(env),email:emailReady(env)}});
    if(method!=='POST')return fail('Method not allowed.',405);
    if(req.headers.get('Origin')!==env.APP_ORIGIN)return fail('Request not allowed.',403);
    let data;try{data=await body(req);}catch{return fail('Invalid request.',400);}
    if(path==='/api/auth/otp/start'){
      const response=await otpStart(env,req,data);
      if(response.ok&&ctx&&typeof ctx.waitUntil==='function')ctx.waitUntil(prune(env).catch(()=>{}));
      return response;
    }
    if(path==='/api/auth/otp/verify')return await otpVerify(env,req,data);
    if(path==='/api/auth/logout'){
      const token=getCookie(req,SESSION);
      if(/^[A-Za-z0-9_-]{43}$/.test(token))await env.DB.prepare('UPDATE sessions SET revoked_at=CURRENT_TIMESTAMP WHERE token_hash=? AND revoked_at IS NULL').bind(await sha(token)).run();
      return json({ok:true},200,[cookie(SESSION,'',0)]);
    }
    if(path==='/api/auth/profile'){
      const c=await getCustomer(env,req);if(!c)return fail('Please sign in.',401);
      const name=nameOf(data.name),phone=typeof data.whatsapp==='string'?data.whatsapp.replace(/[\s()-]/g,''):'';
      if(!name||!/^\+[1-9]\d{7,14}$/.test(phone))return fail('Enter your name and WhatsApp number with country code.');
      await env.DB.batch([env.DB.prepare('UPDATE customers SET display_name=? WHERE id=?').bind(name,c.id),env.DB.prepare('INSERT INTO customer_profiles(customer_id,whatsapp) VALUES(?,?) ON CONFLICT(customer_id) DO UPDATE SET whatsapp=excluded.whatsapp,updated_at=CURRENT_TIMESTAMP').bind(c.id,phone)]);
      return json({customer:profile(await getCustomer(env,req))});
    }
    return fail('Not found.',404);
  }catch{return fail('Authentication is temporarily unavailable. Please try again.',503);}
}
