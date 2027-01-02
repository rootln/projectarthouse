import {ritualOptions,legacyIds,defaultRituals} from './rituals.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const js=s=>JSON.stringify(s).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
const fmt=(d,weekday=false)=>new Intl.DateTimeFormat('en-GB',weekday?{weekday:'long',timeZone:'UTC'}:{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
const timeLabel=t=>{const [h,m]=t.split(':').map(Number);return (h%12||12)+':'+String(m).padStart(2,'0')+' '+(h<12?'AM':'PM')};
const replace=(s,m)=>s.replace(new RegExp(Object.keys(m).sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')).join('|'),'g'),k=>m[k]);
export const templateKind=p=>p==='/templates/wedding-01/'||p==='/templates/wedding-01/index.html'?'wedding':p==='/templates/birthday-01/'||p==='/templates/birthday-01/index.html'?'birthday':null;
export const defaults={
 wedding:{bride:'Anaya',brideSurname:'Kapoor',groom:'Arjun',groomSurname:'Mehta',brideFather:'Rajveer Singh Kapoor',brideMother:'Simran Kaur',groomFather:'Vikram Kumar Mehta',groomMother:'Meera Mehta',brideGrandfather:'',brideGrandmother:'',groomGrandfather:'',groomGrandmother:'',family:'The Kapoor and Mehta families',date:'2027-02-22',preDate:'2027-02-19',city:'Jaipur, Rajasthan',venue:'The Grand Pavilion',address:'Example venue, Jaipur, Rajasthan',ceremonyVenue:'Sample Gurudwara',ceremonyAddress:'Example ceremony venue, Jaipur, Rajasthan',mapsLink:'',ceremonyMapsLink:'',phone:'',rituals:defaultRituals()},
 birthday:{recipient:'Maya',sender:'Rohan',greeting:'My dearest Maya,',message:'Happy birthday! I made this little world just for you. May your year be full of beautiful memories, laughter and everything you dream of.\n\nThank you for making the everyday feel magical.',lastLine:'Thank you for being you.',closing:'With love,',phone:''}
};
const optional=new Set(['phone','mapsLink','ceremonyMapsLink','brideFather','brideMother','groomFather','groomMother','brideGrandfather','brideGrandmother','groomGrandfather','groomGrandmother','ceremonyVenue','ceremonyAddress']);
export function mapLink(value){
 if(!value)return '';
 let u;try{u=new URL(value);}catch{throw Error('Enter a valid HTTPS Google Maps link.');}
 const host=u.hostname.toLowerCase();
 if(u.protocol!=='https:'||u.username||u.password||u.port||!((['google.com','www.google.com','maps.google.com','google.co.in','www.google.co.in','maps.google.co.in'].includes(host)&&(u.pathname.startsWith('/maps')||host.startsWith('maps.')))||(host==='maps.app.goo.gl'&&u.pathname.length>1)||(host==='goo.gl'&&u.pathname.startsWith('/maps/'))))throw Error('Use a Google Maps share link (https://maps.app.goo.gl/… or google.com/maps/…).');
 return u.href;
}
export function normalize(kind,input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid invitation details.');
 if(kind!=='wedding')return {...defaults.birthday,...input};
 const out={...defaults.wedding,...input};
 for(const side of ['bride','groom']){
  if(typeof input[side+'Parents']==='string'&&input[side+'Father']===undefined&&input[side+'Mother']===undefined){
   const parts=input[side+'Parents'].split(/\s*&\s*/);out[side+'Father']=parts[0]||'';out[side+'Mother']=parts.slice(1).join(' & ');
  }
 }
 if(input.rituals===undefined)out.rituals=defaultRituals().map(r=>({...r,time:typeof input[r.id]==='string'?input[r.id]:r.time}));
 return out;
}
export function validate(kind,input){
 input=normalize(kind,input);const out={};
 for(const k of Object.keys(defaults[kind])){
  if(k==='rituals')continue;
  if(typeof input[k]!=='string')throw Error('Please complete all fields.');
  const v=input[k].trim(),max=k==='message'?2500:k.endsWith('Link')?1500:['address','ceremonyAddress','family'].includes(k)?240:100;
  if(v.length>max||(!v&&!optional.has(k))||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v))throw Error('Please check the '+k+' field.');
  if(k==='phone'&&v&&!/^\+?[1-9]\d{7,14}$/.test(v))throw Error('Use a full WhatsApp number with country code, or leave it blank.');
  if(['date','preDate'].includes(k)&&(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v||v<'2025-01-01'||v>'2100-12-31'))throw Error('Select a valid date.');
  out[k]=k.endsWith('Link')?mapLink(v):v;
 }
 if(kind==='wedding'){
  if(out.preDate>out.date)throw Error('Celebrations must not be after the wedding.');
  if(!Array.isArray(input.rituals)||input.rituals.length>ritualOptions.length)throw Error('Choose valid rituals.');
  const seen=new Set();out.rituals=input.rituals.map(r=>{
   const opt=ritualOptions.find(o=>o.id===r?.id);
   if(!opt||seen.has(r.id)||!['pre','wedding'].includes(r.day)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)||typeof r.title!=='string'||!r.title.trim()||r.title.length>70||/[\x00-\x1f]/.test(r.title))throw Error('Check the ritual name, day and time.');
   seen.add(r.id);return {id:r.id,day:r.day,time:r.time,title:r.id.startsWith('custom')?r.title.trim():opt.title};
  });
 }
 return out;
}
const banner='<style>.arthouse-test{position:fixed;z-index:999999;top:8px;left:8px;border-radius:30px;background:#222d25e8;color:white;font:600 10px/1.4 system-ui;padding:5px 9px;pointer-events:none}.arthouse-test-photo{display:block;width:min(88%,310px);max-height:340px;object-fit:cover;border-radius:16px;margin:20px auto;box-shadow:0 12px 30px #0002}</style>';
const galleryStyle='<style>.arthouse-memories{margin:26px auto 20px;width:min(100%,650px);padding:12px 12px 25px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:17px;align-items:start}.arthouse-memories[data-count="1"]{grid-template-columns:minmax(0,280px);justify-content:center}.arthouse-memories[data-count="3"] figure:last-child,.arthouse-memories[data-count="5"] figure:last-child{grid-column:1/-1;justify-self:center;width:calc(50% - 9px)}.arthouse-polaroid{margin:0;padding:9px 9px 27px;background:#fffdf7;box-shadow:0 10px 24px #84234c25;border:1px solid #f0e6d9;border-radius:4px;transform:rotate(-2.5deg);transition:transform .5s cubic-bezier(.22,1,.36,1),box-shadow .5s;animation:memory-appear .8s backwards;animation-delay:calc(var(--i)*.09s)}.arthouse-polaroid:nth-child(even){transform:rotate(2.5deg)}.arthouse-polaroid:hover,.arthouse-polaroid:focus-within{transform:rotate(0) scale(1.03);z-index:1;box-shadow:0 14px 28px #84234c35}.arthouse-polaroid img,.arthouse-polaroid video{display:block;width:100%;aspect-ratio:4/5;object-fit:cover;background:#eed5de}.arthouse-portrait-grid{display:flex;justify-content:center;flex-wrap:wrap;gap:14px;margin:20px auto;max-width:650px}.arthouse-portrait-grid figure{width:min(42%,220px);margin:0;border:1px solid #deb058;padding:7px;background:#fff9e8;border-radius:90px 90px 12px 12px;box-shadow:0 10px 24px #65102e28}.arthouse-portrait-grid img{width:100%;aspect-ratio:3/4;display:block;object-fit:cover;border-radius:85px 85px 8px 8px}.arthouse-portrait-grid figcaption{padding:8px 3px;color:#681a30;font-size:14px;text-align:center}.arthouse-grandparents{font-size:.85em;margin:7px 0;color:inherit}.arthouse-generic-art{display:grid;place-items:center;font-size:clamp(48px,10vw,84px);color:#b88b3c}.arthouse-polaroid video{cursor:pointer}@keyframes memory-appear{from{opacity:0;scale:.86;translate:0 16px}to{opacity:1;scale:1;translate:0 0}}@media(prefers-reduced-motion:reduce){.arthouse-polaroid{animation:none;transition:none;transform:none}}</style>';
const gallery=media=>{
 const slots=Object.entries(media).filter(([key])=>/^memory[1-5]$/.test(key)).sort(([a],[b])=>a.localeCompare(b)).map(([,m])=>m);
 if(!slots.length)return '';
 return '<div class="arthouse-memories" data-count="'+slots.length+'" aria-label="Our favourite memories">'+slots.map((m,i)=>'<figure class="arthouse-polaroid" style="--i:'+i+'">'+(m.type.startsWith('video/')?'<video src="'+esc(m.url)+'" controls playsinline preload="metadata" muted aria-label="Birthday memory '+(i+1)+'"></video>':'<img src="'+esc(m.url)+'" loading="lazy" decoding="async" alt="Birthday memory '+(i+1)+'">')+'</figure>').join('')+'</div>';
};
export function renderBirthday(html,v,media={},testMode=true){
 if(typeof media==='string')media={memory1:{url:media,type:'image/jpeg'}};
 const config={herName:v.recipient,fromName:v.sender,musicFile:media.song?.url||'',replyWhatsApp:v.phone.replace(/\D/g,''),letter:{greeting:v.greeting,paragraphs:v.message.split(/\n\s*\n/),lastLine:v.lastLine,closing:v.closing,signature:v.sender}};
 return html.replace('</head>',()=>banner+galleryStyle+'<script>window.__ARTHOUSE_CONFIG='+js(config)+'</script></head>')
 .replace('href="style.css?v=5"','href="/templates/birthday-01/style.css?v=5"')
 .replace('src="script.js?v=6"','src="/api/editor/birthday-script?v=2"')
 .replace('<span>Hey Princess,</span>',()=>'<span>Hey '+esc(v.recipient)+',</span>')
 .replace('<span>My Favourite Person!</span>',()=>'<span>Happy birthday, '+esc(v.recipient)+'!</span>')
 .replace('My dearest Maya,',()=>esc(v.greeting))
 .replace(/<title>[^<]*<\/title>/,()=>'<title>Happy birthday, '+esc(v.recipient)+' | Project Arthouse</title>')
 .replace(/(<body[^>]*>)/,testMode?'$1<span class="arthouse-test">TEST INVITATION</span>':'$1')
 .replace(/(<p class="f-sign"[^>]*>[^<]*<\/p>)/,(_,p)=>p+gallery(media));
}
export function birthdayScript(source){
 const marker="\n(() => {\n  'use strict';";
 if(!source.includes(marker)||!source.includes('const CATALOGUE_HOVER ='))throw Error('Unsupported birthday template.');
 // Retain the existing user-provided birthday music-box arrangement. Playback starts only after interaction.
 return source.replace(/const CATALOGUE_HOVER = [^;]+;/,'const CATALOGUE_HOVER = false;').replace(marker,'\nObject.assign(CONFIG, window.__ARTHOUSE_CONFIG || {});'+marker);
}
export function renderWedding(html,v,media={},testMode=true){
 v=validate("wedding",v);if(typeof media==="string")media={legacy:{url:media,type:"image/jpeg"}};
 const marker=/window\.WEDDING\s*=\s*(\{[\s\S]*?\n\});/;
 const match=marker.exec(html);if(!match)throw Error('Unsupported wedding template.');
 const conf=JSON.parse(match[1]),map=a=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(a);
 const names={'Anaya':v.bride,'Arjun':v.groom};
 const selected=v.rituals,original=conf.events;
 const mins=t=>{const [h,m]=t.split(':').map(Number);return h*60+m};
 const weddingEvents=selected.filter(r=>r.day==='wedding').sort((a,b)=>a.time.localeCompare(b.time));
 conf.whatsapp=v.phone.replace(/\D/g,'');conf.weddingStart=v.date+'T'+(weddingEvents[0]?.time||'09:30')+':00+05:30';
 conf.venue={...conf.venue,city:v.city,name:v.venue,address:v.address,map:v.mapsLink||map(v.address)};
 conf.events=selected.map(r=>{
  const e=original.find(e=>e.id===r.id),opt=ritualOptions.find(o=>o.id===r.id);
  const n=Math.min(1439,mins(r.time)+Math.max(1,e?mins(e.end)-mins(e.start):60));
  const day=r.day==='pre'?v.preDate:v.date;
  return {id:r.id,art:opt.art,title:r.title,day,native:e?.native||'',start:r.time,end:String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'),time:timeLabel(r.time),blurb:e?replace(e.blurb,names):'Join us as we celebrate '+r.title+' with '+v.bride+' and '+v.groom+'.',venue:r.id==='anand'?(v.ceremonyVenue||v.venue):v.venue,address:r.id==='anand'?(v.ceremonyAddress||v.address):v.address,map:r.id==='anand'?(v.ceremonyMapsLink||(v.ceremonyAddress?map(v.ceremonyAddress):conf.venue.map)):conf.venue.map};
 }).sort((a,b)=>a.day.localeCompare(b.day)||a.start.localeCompare(b.start));
 const parentText=side=>[v[side+'Mother'],v[side+'Father']].filter(Boolean).map(esc).join(' &amp; ');
 const grandText=side=>[v[side+'Grandmother'],v[side+'Grandfather']].filter(Boolean).map(esc).join(' &amp; ');
 const portraits=['bride','groom'].filter(key=>media[key]).map(key=>'<figure><img src="'+esc(media[key].url)+'" alt="'+esc(v[key])+'"><figcaption>'+esc(v[key])+'</figcaption></figure>').join('');
 let before=html.slice(0,match.index);
 // Only edit markup and known static literals; do not alter embedded art or script data.
 const bodyStart=before.indexOf('<body');let head=before.slice(0,bodyStart),body=before.slice(bodyStart);
 head=head.replace(/<title>[^<]*<\/title>/,()=>'<title>'+esc(v.bride)+' &amp; '+esc(v.groom)+' | Wedding invitation</title>').replace(/<meta (?:name|property)="(?:description|og:title|og:description)"[^>]*>/g,'');
 head=head.replace('</head>',()=>banner+galleryStyle+'<style>#union,#portraits,.commutes,#mapHost,.family-frame,#sound,.music,[href="#union"]{display:none!important}'+(!v.phone?'#letter{display:none!important}':'')+'</style></head>');
 const stop=body.indexOf('<script type="text/plain" class="paint"');let markup=stop<0?body:body.slice(0,stop),tail=stop<0?'':body.slice(stop);
 markup=markup.replace(/<p class="parents">[\s\S]*?<\/p>/,()=>'<p class="parents">__BRIDE_PARENTS__</p>').replace(/(<figcaption>Arjun[\s\S]*?<\/figcaption>)<p class="parents">[\s\S]*?<\/p>/,(_,t)=>t+'<p class="parents">__GROOM_PARENTS__</p>');
 markup=markup.replace(/<p>Rajveer Singh Kapoor<br>Simran Kaur<br>Riya Kapoor<\/p>/,()=>'<p>__FAMILY__</p>')
 .replace(/<p class="signature">[^<]*<\/p>/,()=>'<p class="signature">With love, __FAMILY__</p>')
 .replace(/Join the Kapoor family in Jaipur\./,()=> 'Join us in __CITY__.')
 .replace(/<h2 id="venue-title">[\s\S]*?<\/h2>/,'<h2 id="venue-title">__VENUE__</h2>')
 .replace(/<strong>The Grand<\/strong>/,'<strong>__VENUE__</strong>')
 .replace(/<p class="intro" id="address">[\s\S]*?<\/p>/,'<p class="intro" id="address">__ADDRESS__</p>')
 .replace('Friday</span><h3 id="preDate">','__PRE_WEEKDAY__</span><h3 id="preDate">')
 .replace('Monday</span><h3 id="weddingDate">','__WED_WEEKDAY__</span><h3 id="weddingDate">')
 .replace('H<span>A</span>','__INITIAL_B__<span>__INITIAL_G__</span>')
 .replace('Open clubhouse in Maps','Open venue in Maps').replace('<a href="#union">Wedding film</a>','');
 markup=replace(markup,{'Anaya':esc(v.bride),'Arjun':esc(v.groom),'Kapoor':esc(v.brideSurname),'Mehta':esc(v.groomSurname),'22 February 2027':esc(fmt(v.date)),'19 February 2027':esc(fmt(v.preDate)),'2027-02-22':v.date,'2027-02-19':v.preDate,'Jaipur, Rajasthan':esc(v.city),'The Grand Pavilion':esc(v.venue),'__BRIDE_PARENTS__':parentText('bride')+(grandText('bride')?'<span class="arthouse-grandparents"><br>Grandparents: '+grandText('bride')+'</span>':''),'__GROOM_PARENTS__':parentText('groom')+(grandText('groom')?'<span class="arthouse-grandparents"><br>Grandparents: '+grandText('groom')+'</span>':''),'__FAMILY__':esc(v.family),'__CITY__':esc(v.city),'__VENUE__':esc(v.venue),'__ADDRESS__':esc(v.address),'__PRE_WEEKDAY__':fmt(v.preDate,true),'__WED_WEEKDAY__':fmt(v.date,true),'__INITIAL_B__':esc(Array.from(v.bride)[0]),'__INITIAL_G__':esc(Array.from(v.groom)[0])});
 markup=markup.replace(/(<body[^>]*>)/,testMode?'$1<span class="arthouse-test">TEST INVITATION</span>':'$1');
 if(portraits||media.legacy)markup=markup.replace(/(<p class="signature">[\s\S]*?<\/p>)/,(_,p)=>(portraits?'<div class="arthouse-portrait-grid">'+portraits+'</div>':'')+(media.legacy?'<img class="arthouse-test-photo" alt="Couple photo" src="'+esc(media.legacy.url)+'">':'')+p);
 let after=html.slice(match.index+match[0].length)
 .replace('await readyArt;','if(!rects[id]){node.classList.add("arthouse-generic-art");node.textContent="✦";return;} await readyArt;')
 .replace('illustrate(painting,e.id);','illustrate(painting,e.art||e.id);')
 .replace("e.native||'ਸ਼ਗਨ'","e.native||''")
 .replace("(day.endsWith('19')?'19 Feb':'22 Feb')","new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(day+'T00:00:00Z'))")
 .replace("e.id==='doli'?'After Vivah':e.time","e.time")
 // A callback preserves the literal $$ selector helper; string replacements collapse $$ to $.
 .replace("$$('.dayBlock').forEach(mountDay);",()=>"{const mounted=new Set(); for(const group of $$('.dayBlock')){const day=group.querySelector('time').dateTime;if(mounted.has(day)||!events.some(e=>e.day===day)){group.hidden=true;group.style.display='none';continue;}mounted.add(day);mountDay(group);}}")
 .replace("const host=$('#mapHost'),linkOut=$('#map');","const host=$('#mapHost'),linkOut=$('#map'); linkOut.href=venue.map; $('#directVenue').href=venue.map; return;")
 .replace(/Anaya Kapoor & Arjun Mehta/g,'the couple').replace(/Anaya and Arjun/g,'the couple').replace(/Anaya & Arjun/g,'the couple').replace(/Anaya-Arjun/g,'Wedding').replace(/anaya-arjun/g,'arthouse-wedding');
 const result=head+markup+tail+'window.WEDDING = '+js(conf)+';'+after;
 // No previous clients' portrait, film or family media are loaded by personalisation.
 return result.replace(/(?:\/invites\/harsha-weds-aditya\/)?assets\/(?:couple-v13|dance|family)\.webp/g,'/account/artwork/palace-garden.webp').replace(/(?:\/invites\/harsha-weds-aditya\/)?assets\/(?:couple-v13|dance)\.mp4/g,'data:video/mp4,');
}

