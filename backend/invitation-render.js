const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const js=s=>JSON.stringify(s).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
const fmt=(d,weekday=false)=>new Intl.DateTimeFormat('en-GB',weekday?{weekday:'long',timeZone:'UTC'}:{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T00:00:00Z'));
const timeLabel=t=>{const [h,m]=t.split(':').map(Number);return (h%12||12)+':'+String(m).padStart(2,'0')+' '+(h<12?'AM':'PM')};
const replace=(s,m)=>s.replace(new RegExp(Object.keys(m).sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')).join('|'),'g'),k=>m[k]);
export const templateKind=p=>p==='/templates/wedding-01/'||p==='/templates/wedding-01/index.html'?'wedding':p==='/templates/birthday-01/'||p==='/templates/birthday-01/index.html'?'birthday':null;
export const defaults={
 wedding:{bride:'Anaya',brideSurname:'Kapoor',groom:'Arjun',groomSurname:'Mehta',brideParents:'Rajveer Singh Kapoor & Simran Kaur',groomParents:'Vikram Kumar Mehta & Meera Mehta',family:'The Kapoor and Mehta families',date:'2027-02-22',preDate:'2027-02-19',city:'Jaipur, Rajasthan',venue:'The Grand Pavilion',address:'Example venue, Jaipur, Rajasthan',ceremonyVenue:'Sample Gurudwara',ceremonyAddress:'Example ceremony venue, Jaipur, Rajasthan',sagan:'10:00',haldi:'14:00',sangeet:'17:30',anand:'09:30',phere:'14:00',doli:'18:00',phone:''},
 birthday:{recipient:'Maya',sender:'Rohan',greeting:'My dearest Maya,',message:'Happy birthday! I made this little world just for you. May your year be full of beautiful memories, laughter and everything you dream of.\n\nThank you for making the everyday feel magical.',lastLine:'Thank you for being you.',closing:'With love,',phone:''}
};
export function validate(kind,input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid invitation details.');
 const out={};for(const k of Object.keys(defaults[kind])){
  if(typeof input[k]!=='string')throw Error('Please complete all fields.');
  const v=input[k].trim(),max=k==='message'?2500:['address','ceremonyAddress','family','brideParents','groomParents'].includes(k)?240:100;
  if(v.length>max||(!v&&k!=='phone')||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(v))throw Error('Please check the '+k+' field.');
  if(k==='phone'&&v&&!/^\+?[1-9]\d{7,14}$/.test(v))throw Error('Use a full WhatsApp number with country code, or leave it blank.');
  if(['date','preDate'].includes(k)&&(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v||v<'2025-01-01'||v>'2100-12-31'))throw Error('Select a valid date.');
  if(['sagan','haldi','sangeet','anand','phere','doli'].includes(k)&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(v))throw Error('Select a valid time.');
  out[k]=v;
 }if(kind==='wedding'&&out.preDate>out.date)throw Error('Celebrations must not be after the wedding.');
 return out;
}
const banner='<style>.arthouse-test{position:fixed;z-index:999999;top:8px;left:8px;border-radius:30px;background:#222d25e8;color:white;font:600 10px/1.4 system-ui;padding:5px 9px;pointer-events:none}.arthouse-test-photo{display:block;width:min(88%,310px);max-height:340px;object-fit:cover;border-radius:16px;margin:20px auto;box-shadow:0 12px 30px #0002}</style>';
export function renderBirthday(html,v,photo){
 const config={herName:v.recipient,fromName:v.sender,replyWhatsApp:v.phone.replace(/\D/g,''),letter:{greeting:v.greeting,paragraphs:v.message.split(/\n\s*\n/),lastLine:v.lastLine,closing:v.closing,signature:v.sender}};
 return html.replace('</head>',()=>banner+'<style>#btn-sound,#sound-toggle,.sound-toggle{display:none!important}</style><script>window.__ARTHOUSE_CONFIG='+js(config)+'</script></head>')
 .replace('href="style.css?v=5"','href="/templates/birthday-01/style.css?v=5"')
 .replace('src="script.js?v=6"','src="/api/editor/birthday-script"')
 .replace('<span>Hey Princess,</span>',()=>'<span>Hey '+esc(v.recipient)+',</span>')
 .replace('<span>My Favourite Person!</span>',()=>'<span>Happy birthday, '+esc(v.recipient)+'!</span>')
 .replace('My dearest Maya,',()=>esc(v.greeting))
 .replace('Best with your sound on','Test invitation · sound off')
 .replace(/<title>[^<]*<\/title>/,()=>'<title>Happy birthday, '+esc(v.recipient)+' | Project Arthouse</title>')
 .replace('<body', '<body') // keep original scene structure
 .replace(/(<body[^>]*>)/,'$1<span class="arthouse-test">TEST INVITATION</span>')
 .replace(/(<p class="f-sign"[^>]*>[^<]*<\/p>)/,(_,p)=>p+(photo?'<img class="arthouse-test-photo" alt="Personal birthday photo" src="'+esc(photo)+'">':''));
}
export function birthdayScript(source){
 const marker="\n(() => {\n  'use strict';";
 if(!source.includes(marker)||!source.includes('const CATALOGUE_HOVER ='))throw Error('Unsupported birthday template.');
 return source.replace(/const CATALOGUE_HOVER = [^;]+;/,'const CATALOGUE_HOVER = true;').replace(marker,'\nObject.assign(CONFIG, window.__ARTHOUSE_CONFIG || {});'+marker);
}
export function renderWedding(html,v,photo){
 const marker=/window\.WEDDING\s*=\s*(\{[\s\S]*?\n\});/;
 const match=marker.exec(html);if(!match)throw Error('Unsupported wedding template.');
 const conf=JSON.parse(match[1]),map=a=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(a);
 const names={'Anaya':v.bride,'Arjun':v.groom};
 conf.whatsapp=v.phone.replace(/\D/g,'');conf.weddingStart=v.date+'T'+v.anand+':00+05:30';
 conf.venue={...conf.venue,city:v.city,name:v.venue,address:v.address,map:map(v.address)};
 conf.events=conf.events.map((e,i)=>({...e,day:i<3?v.preDate:v.date,start:v[e.id],end:(()=>{const mins=t=>{const [h,m]=t.split(':').map(Number);return h*60+m};const n=Math.min(1439,mins(v[e.id])+Math.max(1,mins(e.end)-mins(e.start)));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');})(),time:timeLabel(v[e.id]),blurb:replace(e.blurb,names),...(e.id==='anand'?{venue:v.ceremonyVenue,address:v.ceremonyAddress,map:map(v.ceremonyAddress)}:{})}));
 let before=html.slice(0,match.index);
 // Only edit markup and known static literals; do not alter embedded art or script data.
 const bodyStart=before.indexOf('<body');let head=before.slice(0,bodyStart),body=before.slice(bodyStart);
 head=head.replace(/<title>[^<]*<\/title>/,()=>'<title>'+esc(v.bride)+' &amp; '+esc(v.groom)+' | Wedding invitation</title>').replace(/<meta (?:name|property)="(?:description|og:title|og:description)"[^>]*>/g,'');
 head=head.replace('</head>',()=>banner+'<style>#union,#portraits,.commutes,#mapHost,.family-frame,#sound,.music,[href="#union"]{display:none!important}'+(!v.phone?'#letter{display:none!important}':'')+'</style></head>');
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
 markup=replace(markup,{'Anaya':esc(v.bride),'Arjun':esc(v.groom),'Kapoor':esc(v.brideSurname),'Mehta':esc(v.groomSurname),'22 February 2027':esc(fmt(v.date)),'19 February 2027':esc(fmt(v.preDate)),'2027-02-22':v.date,'2027-02-19':v.preDate,'Jaipur, Rajasthan':esc(v.city),'The Grand Pavilion':esc(v.venue),'__BRIDE_PARENTS__':esc(v.brideParents),'__GROOM_PARENTS__':esc(v.groomParents),'__FAMILY__':esc(v.family),'__CITY__':esc(v.city),'__VENUE__':esc(v.venue),'__ADDRESS__':esc(v.address),'__PRE_WEEKDAY__':fmt(v.preDate,true),'__WED_WEEKDAY__':fmt(v.date,true),'__INITIAL_B__':esc(Array.from(v.bride)[0]),'__INITIAL_G__':esc(Array.from(v.groom)[0])});
 markup=markup.replace(/(<body[^>]*>)/,'$1<span class="arthouse-test">TEST INVITATION</span>');
 if(photo)markup=markup.replace(/(<p class="signature">[\s\S]*?<\/p>)/,(_,p)=>'<img class="arthouse-test-photo" alt="Personal wedding photo" src="'+esc(photo)+'">'+p);
 let after=html.slice(match.index+match[0].length)
 .replace("const host=$('#mapHost'),linkOut=$('#map');","const host=$('#mapHost'),linkOut=$('#map'); linkOut.href=venue.map; $('#directVenue').href=venue.map; return;")
 .replace(/Anaya Kapoor & Arjun Mehta/g,'the couple').replace(/Anaya and Arjun/g,'the couple').replace(/Anaya & Arjun/g,'the couple').replace(/Anaya-Arjun/g,'Wedding').replace(/anaya-arjun/g,'arthouse-wedding');
 const result=head+markup+tail+'window.WEDDING = '+js(conf)+';'+after;
 // No previous clients' portrait, film or family media are loaded by personalisation.
 return result.replace(/(?:\/invites\/harsha-weds-aditya\/)?assets\/(?:couple-v13|dance|family)\.webp/g,'/account/artwork/palace-garden.webp').replace(/(?:\/invites\/harsha-weds-aditya\/)?assets\/(?:couple-v13|dance)\.mp4/g,'data:video/mp4,');
}
