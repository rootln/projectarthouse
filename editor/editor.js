const $=id=>document.getElementById(id);
const item=new URLSearchParams(location.search).get('item');
const groups={
 wedding:[['Couple',[['bride','Bride’s first name'],['brideSurname','Bride’s surname'],['groom','Groom’s first name'],['groomSurname','Groom’s surname']]],['Family',[]],['Venue',[['date','Wedding date','date'],['preDate','Pre-wedding date','date'],['city','City'],['venue','Venue name'],['address','Venue address','textarea'],['mapsLink','Google Maps link (optional)','url','Paste the share link from Google Maps.'],['ceremonyVenue','Separate ceremony venue (optional)'],['ceremonyAddress','Separate ceremony address (optional)','textarea'],['ceremonyMapsLink','Ceremony Google Maps link (optional)','url']]],['Rituals',[]],['Photos',[]],['Finish',[['phone','WhatsApp number (optional)','tel','Include your country code.'],['family','Family sign-off']]]],
 birthday:[['Names',[['recipient','Birthday person’s name'],['sender','Your name'],['greeting','Letter greeting']]],['Letter',[['message','Your personal letter','textarea','Separate paragraphs with a blank line.'],['lastLine','Last line'],['closing','Sign-off']]],['Memories',[]],['Song',[]],['Finish',[['phone','WhatsApp number (optional)','tel','Include country code, e.g. +919876543210.']]]]
};
const examples={bride:'Anaya',brideSurname:'Kapoor',groom:'Arjun',groomSurname:'Mehta',brideFather:'Rajveer Singh Kapoor',brideMother:'Simran Kaur',groomFather:'Vikram Kumar Mehta',groomMother:'Meera Mehta',brideGrandfather:'e.g. Grandfather’s full name',brideGrandmother:'e.g. Grandmother’s full name',groomGrandfather:'e.g. Grandfather’s full name',groomGrandmother:'e.g. Grandmother’s full name',city:'Jaipur, Rajasthan',venue:'The Grand Pavilion',address:'Example venue, Jaipur, Rajasthan',ceremonyVenue:'Sample Gurudwara',ceremonyAddress:'Example ceremony venue, Jaipur, Rajasthan',mapsLink:'https://maps.app.goo.gl/…',ceremonyMapsLink:'https://maps.app.goo.gl/…',recipient:'Maya',sender:'Rohan',greeting:'My dearest Maya,',phone:'+919876543210',family:'The Kapoor and Mehta families'};
const optional=new Set(['phone','mapsLink','ceremonyMapsLink','ceremonyVenue','ceremonyAddress','brideMother','brideFather','groomMother','groomFather','brideGrandmother','brideGrandfather','groomGrandmother','groomGrandfather']);
let model,values,media={},grand={},step=0,device='mobile',timer,savePromise,change=0,saved=0,busy=false,uploading=false,previewLoaded=false;
const endpoint=(path,extra='')=>'/api/editor/'+path+'?item='+encodeURIComponent(item||'')+extra;
async function api(path,body,opts={},extra=''){
 const res=await fetch(endpoint(path,extra),{method:'POST',credentials:'same-origin',headers:body instanceof Blob?{'Content-Type':body.type}:{'Content-Type':'application/json'},body:body instanceof Blob?body:JSON.stringify(body||{}),...opts});
 let data;try{data=await res.json();}catch{throw Error('The invitation service is not available.');}
 if(!res.ok)throw Error(data.error||'Something went wrong.');return data;
}
function status(text,state=''){const el=$('save-status');el.textContent=text;el.dataset.state=state;}
function controls(){const locked=busy||uploading||model?.status==='expired';$('publish').disabled=locked;$('save').disabled=locked;$('unpublish').disabled=locked;for(const input of document.querySelectorAll('#fields input,#fields select,#fields textarea,#fields button,#media-slots input,#media-slots button'))input.disabled=locked;}
function update(){
 $('days').textContent=model.days+' days hosting';$('expiry').textContent=model.expires_at?'Expires '+new Date(model.expires_at.replace(' ','T')+'Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):'Starts when you publish';
 $('bottom-status').textContent=model.status==='expired'?'Hosting expired':model.link?(model.dirty||change!==saved?'Unpublished edits':(model.test_mode?'Your test invitation is live':'Your invitation is live')):'Your invitation is a draft';
 $('bottom-note').textContent=model.status==='expired'?'This invitation cannot be republished.':model.link?'Updates will not extend hosting.':'Your '+model.days+' days begin at first publication.';
 $('publish').innerHTML=model.link?'Publish updates <span>↗</span>':(model.test_mode?'Publish test invitation <span>↗</span>':'Publish invitation <span>↗</span>');
 $('share').hidden=!model.link;
 $('editor-mode').textContent=model.test_mode?'Test mode':'Paid invitation';
 $('share-mode').textContent=model.test_mode?'PUBLISHED TEST INVITATION':'PUBLISHED INVITATION';
 $('confirm-publish').textContent=model.test_mode?'Publish test invitation':'Publish invitation';
 if(model.link){const url=new URL(model.link,location.origin).href;$('open-link').href=url;$('whatsapp').href='https://wa.me/?text='+encodeURIComponent((model.test_mode?'Here is my test invitation: ':'You’re invited! ')+url);$('share-description').textContent=model.dirty?'Your last published version remains live. Publish edits when ready.':'Anyone with the link can open this invitation. '+$('expiry').textContent+'.';}
 controls();
}
function field([key,label,type='text',hint],i){
 const wrap=document.createElement('div');wrap.className='field';wrap.style.setProperty('--i',i);
 const lab=document.createElement('label');lab.htmlFor='field-'+key;lab.textContent=label;
 const input=document.createElement(type==='textarea'?'textarea':'input');if(type!=='textarea')input.type=type;input.id=lab.htmlFor;input.name=key;input.value=values[key]||'';input.required=!optional.has(key);input.placeholder=examples[key]||'';input.maxLength=key==='message'?2500:key.endsWith('Link')?1500:['address','ceremonyAddress','family'].includes(key)?240:100;if(type==='tel')input.inputMode='tel';
 if(input.value===examples[key])input.classList.add('example-value');
 input.addEventListener('input',()=>{input.classList.remove('example-value');values[key]=input.value;changed();});
 wrap.append(lab,input);if(hint){const small=document.createElement('small');small.textContent=hint;wrap.append(small);}return wrap;
}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function familyFields(){
 const root=$('fields');
 for(const side of ['bride','groom']){
  const box=el('section','family-group');box.append(el('h3','family-heading',side==='bride'?'Bride’s family':'Groom’s family'));
  box.append(field([side+'Mother','Mother’s name (optional)'],0),field([side+'Father','Father’s name (optional)'],1));
  const row=el('label','grand-toggle'),check=el('input');check.type='checkbox';check.checked=!!grand[side];row.append(check,el('span','','Add grandparents'));box.append(row);
  const extra=el('div','grand-fields');extra.hidden=!grand[side];extra.append(field([side+'Grandmother','Grandmother’s name'],2),field([side+'Grandfather','Grandfather’s name'],3));box.append(extra);
  check.onchange=()=>{grand[side]=check.checked;extra.hidden=!check.checked;if(!check.checked){values[side+'Grandmother']='';values[side+'Grandfather']='';for(const input of extra.querySelectorAll('input'))input.value='';changed();}};
  root.append(box);
 }
}
function ritualFields(){
 const root=$('fields');root.append(el('p','section-hint','Choose the ceremonies you want to include. Grey options are available to add; selected rituals will appear in the invitation. Choose either celebration date for each ritual.'));
 const grid=el('div','ritual-options');
 for(const opt of model.ritualOptions){
  const selected=values.rituals.find(r=>r.id===opt.id),card=el('div','ritual-card'+(selected?' selected':'')),label=el('label','ritual-choice'),check=el('input');check.type='checkbox';check.checked=!!selected;
  label.append(check,el('span','',opt.title));card.append(label);
  check.onchange=()=>{if(check.checked)values.rituals.push({id:opt.id,day:opt.day,time:opt.time,title:opt.id.startsWith('custom')?'Your ritual':opt.title});else values.rituals=values.rituals.filter(r=>r.id!==opt.id);changed();renderStep();};
  if(selected){
   const options=el('div','ritual-details');
   if(opt.id.startsWith('custom')){const title=el('input');title.type='text';title.placeholder='e.g. Chooda ceremony';title.setAttribute('aria-label','Custom ritual name');title.value=selected.title;title.maxLength=70;title.oninput=()=>{selected.title=title.value;changed();};options.append(title);}
   const day=el('select');day.setAttribute('aria-label',opt.title+' day');for(const [value,text] of [['pre','Pre-wedding day'],['wedding','Wedding day']]){const o=el('option','',text);o.value=value;day.append(o);}day.value=selected.day;day.onchange=()=>{selected.day=day.value;changed();};
   const time=el('input');time.type='time';time.value=selected.time;time.setAttribute('aria-label',opt.title+' time');time.oninput=()=>{selected.time=time.value;changed();};options.append(day,time);card.append(options);
  }grid.append(card);
 }root.append(grid);
}
function renderStep(){
 const opts=groups[model.kind],section=opts[step][0];$('tabs').replaceChildren(...opts.map(([label],i)=>{const b=el('button','',label);b.type='button';b.setAttribute('aria-pressed',i===step);b.addEventListener('click',()=>{if(uploading||busy)return;step=i;renderStep();});return b;}));
 $('fields').replaceChildren();if(section==='Family')familyFields();else if(section==='Rituals')ritualFields();else $('fields').append(...opts[step][1].map(field));
 $('previous').hidden=step===0;$('next').textContent=step===opts.length-1?'View preview →':'Continue →';
 $('upload-panel').hidden=!['Photos','Memories','Song'].includes(section);if(!$('upload-panel').hidden)renderMedia(section);controls();
}
const photoAccept='image/jpeg,image/png,image/webp',videoAccept=photoAccept+',video/mp4,video/webm',audioAccept='audio/mpeg,audio/mp4,audio/wav,audio/ogg,.mp3,.m4a,.wav,.ogg';
function fileType(file){const aliases={'audio/x-m4a':'audio/mp4','audio/x-wav':'audio/wav','audio/mp3':'audio/mpeg','audio/m4a':'audio/mp4'};return aliases[file.type]||file.type||({mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav',ogg:'audio/ogg',mp4:'video/mp4',webm:'video/webm',jpeg:'image/jpeg',jpg:'image/jpeg',png:'image/png',webp:'image/webp'}[file.name.split('.').pop().toLowerCase()]);}
async function uploadFiles(pairs){
 if(uploading||busy)return;uploading=true;controls();let added=0,errors=[];
 for(const [slot,file] of pairs){
  const type=fileType(file),allowed=slot==='song'?type?.startsWith('audio/'):slot.startsWith('memory')?type?.startsWith('image/')||type?.startsWith('video/'):type?.startsWith('image/');
  const max=type?.startsWith('video/')?20:type?.startsWith('audio/')?10:5;
  if(!allowed||file.size>max*1024*1024){errors.push(file.name+': wrong format or over '+max+' MB');continue;}
  $('photo-status').textContent='Uploading '+(added+1)+' of '+pairs.length+'…';
  try{const res=await api('upload',file.slice(0,file.size,type),{},'&slot='+encodeURIComponent(slot));media[slot]={id:res.id,type:res.type};added++;}catch(e){errors.push(e.message);}
 }
 if(added){changed();await saveDraft();}
 uploading=false;renderStep();$('photo-status').textContent=(added?added+' file'+(added===1?'':'s')+' added. ':'')+errors.join(' ');controls();
}
function mediaCard(slot,label,accept){
 const card=el('div','media-card'),title=el('strong','',label),ref=media[slot];card.append(title);
 const preview=el('div','media-thumb');
 if(ref){const type=ref.type||'image/jpeg',node=el(type.startsWith('video/')?'video':type.startsWith('audio/')?'audio':'img');node.src=endpoint('photo','&id='+encodeURIComponent(ref.id));if(node.tagName==='IMG')node.alt=label;else{node.controls=true;node.preload='metadata';if(node.tagName==='VIDEO'){node.muted=true;node.playsInline=true;}}preview.append(node);}
 else preview.append(el('span','media-plus',slot==='song'?'♫':'+'),el('span','media-empty',slot==='song'?'Optional audio file':'Optional'));
 card.append(preview);
 const actions=el('div','media-card-actions'),input=el('input');input.type='file';input.accept=accept;input.id='file-'+slot;input.hidden=true;input.onchange=()=>{const f=input.files?.[0];if(f)uploadFiles([[slot,f]]);};
 const choose=el('label','btn secondary',ref?'Replace':'Choose file');choose.htmlFor=input.id;actions.append(choose,input);
 if(ref){const remove=el('button','text-button','Remove');remove.type='button';remove.onclick=()=>{delete media[slot];changed();renderStep();$('photo-status').textContent='Removed from draft.';};actions.append(remove);}
 card.append(actions);return card;
}
function renderMedia(section){
 const slots=$('media-slots');slots.replaceChildren();$('photo-status').textContent='';
 if(section==='Photos'){
  $('media-title').textContent='Bride & groom photos';$('media-copy').textContent='Upload one portrait of each person. JPEG, PNG or WebP up to 5 MB each.';
  slots.append(mediaCard('bride','Bride’s photo',photoAccept),mediaCard('groom','Groom’s photo',photoAccept));if(media.legacy)slots.append(mediaCard('legacy','Previous couple photo',photoAccept));
 }else if(section==='Memories'){
  $('media-title').textContent='Five favourite memories';$('media-copy').textContent='Add up to 5 photos or short videos. The Polaroid gallery adapts to the number you upload. Photos 5 MB; MP4/WebM videos 20 MB each.';
  const remaining=[1,2,3,4,5].map(n=>'memory'+n).filter(k=>!media[k]);if(remaining.length){const bulk=el('input');bulk.id='bulk-media';bulk.type='file';bulk.multiple=true;bulk.accept=videoAccept;bulk.hidden=true;bulk.onchange=()=>uploadFiles([...bulk.files].slice(0,remaining.length).map((f,i)=>[remaining[i],f]));const label=el('label','btn secondary bulk-button','Add multiple memories');label.htmlFor=bulk.id;slots.append(label,bulk);}
  for(let n=1;n<=5;n++)slots.append(mediaCard('memory'+n,'Memory '+n,videoAccept));
 }else{
  $('media-title').textContent='A soundtrack for their day';$('media-copy').textContent='Happy Birthday plays by default when the invitation opens through a tap. Replace it with an audio file you own or have permission to use (MP3, M4A, WAV, OGG, up to 10 MB).';
  slots.append(el('div','default-song',media.song?'Custom song selected':'♫  Default: Happy Birthday music box'),mediaCard('song','Your song',audioAccept));
 }
}
$('fields').addEventListener('submit',e=>e.preventDefault());
function changed(){change++;status('Unsaved changes','saving');clearTimeout(timer);timer=setTimeout(()=>saveDraft(),950);update();}
function size(){
 const area=$('preview-area'),shell=$('device-shell'),iframe=$('preview');if(!area.clientWidth)return;
 const w=device==='mobile'?390:1120,h=device==='mobile'?693.333:710,border=device==='mobile'?14:10;
 const available=Math.max(150,area.clientWidth-42-border),height=Math.max(220,area.clientHeight-42-border);const scale=Math.min(available/w,height/h,device==='mobile'?1:1);
 shell.style.width=(w*scale+border)+'px';shell.style.height=(h*scale+border)+'px';iframe.style.width=w+'px';iframe.style.height=h+'px';iframe.style.transform='scale('+scale+')';
}
function showPreview(reload=false){if(!model)return;$('preview-skeleton').hidden=false;$('preview').classList.add('waiting');$('preview').src=endpoint('preview','&revision='+encodeURIComponent(model.revision)+(reload?'&restart='+Date.now():''));}
$('preview').addEventListener('load',()=>{$('preview-skeleton').hidden=true;$('preview').classList.remove('waiting');previewLoaded=true;});
async function saveDraft(force=false){
 clearTimeout(timer);if(model?.status==='expired')return false;
 if(savePromise){await savePromise;if(change===saved)return true;return saveDraft(force);}
 if(change===saved){if(force)status('Saved');return true;}
 const version=change,snapshot=structuredClone(values),files=structuredClone(media),revision=model.revision;status('Saving…','saving');
 savePromise=(async()=>{try{const result=await api('save',{revision,values:snapshot,media:files});model=result;saved=version;if(change===saved){status('Saved');showPreview();}else status('Unsaved changes','saving');update();return true;}catch(e){status(e.message,'error');return false;}})();
 const ok=await savePromise;savePromise=null;if(ok&&change!==saved)timer=setTimeout(()=>saveDraft(),350);return ok;
}
function chooseDevice(d){device=d;$('device-shell').classList.toggle('mobile-device',d==='mobile');$('device-shell').classList.toggle('desktop-device',d==='desktop');$('mobile').setAttribute('aria-pressed',d==='mobile');$('desktop').setAttribute('aria-pressed',d==='desktop');$('device-label').textContent=d==='mobile'?'Mobile • 9:16':'Desktop';size();}
function mobileView(show){$('shell').classList.toggle('show-preview',show);$('mobile-edit').setAttribute('aria-pressed',!show);$('mobile-preview').setAttribute('aria-pressed',show);if(show){size();if(!previewLoaded&&!$('preview').src)showPreview();}}
$('mobile-edit').onclick=()=>mobileView(false);$('mobile-preview').onclick=()=>mobileView(true);
$('mobile').onclick=()=>chooseDevice('mobile');$('desktop').onclick=()=>chooseDevice('desktop');$('restart').onclick=()=>showPreview(true);
new ResizeObserver(size).observe($('preview-area'));
$('previous').onclick=()=>{if(!uploading&&!busy&&step>0){step--;renderStep();}};
$('next').onclick=async()=>{if(uploading||busy||!(await saveDraft(true)))return;if(step<groups[model.kind].length-1){step++;renderStep();}else{mobileView(true);$('preview-area').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest'});}};
$('save').onclick=()=>saveDraft(true);
$('publish').onclick=async()=>{busy=true;controls();const ok=await saveDraft(true);busy=false;controls();if(!ok||change!==saved)return;$('confirm-title').textContent=model.link?'Publish your updates?':'Ready to share?';$('confirm-text').textContent=model.expires_at?'Your original expiry date stays the same. The latest saved version will replace the published invitation.':'Your '+model.days+(model.test_mode?' days of test hosting':' days of hosting')+' begin when you publish. Your invitation will be accessible to anyone with the link.';$('ack').checked=false;$('confirm-publish').disabled=true;$('confirm-error').textContent='';$('confirm').showModal();};
$('ack').onchange=()=>{$('confirm-publish').disabled=!$('ack').checked;};
$('cancel').onclick=$('close-confirm').onclick=()=>$('confirm').close();
$('confirm-publish').onclick=async()=>{if(!$('ack').checked||busy)return;busy=true;controls();$('confirm-publish').disabled=true;try{model=await api('publish',{revision:model.revision,confirm:true});$('confirm').close();update();$('share').scrollIntoView({behavior:'smooth',block:'nearest'});}catch(e){$('confirm-error').textContent=e.message;}finally{busy=false;controls();$('confirm-publish').disabled=!$('ack').checked;}};
$('copy').onclick=async()=>{if(!model.link)return;try{await navigator.clipboard.writeText(new URL(model.link,location.origin).href);$('copy-status').textContent='Link copied.';}catch{$('copy-status').textContent='Open the invitation and copy the address.';}};
$('unpublish').onclick=async()=>{if(!confirm('Unpublish this invitation? The shared link will stop working. Your hosting expiry will not change.'))return;busy=true;controls();try{model=await api('unpublish');update();}catch(e){$('copy-status').textContent=e.message;}finally{busy=false;controls();}};
window.addEventListener('beforeunload',e=>{if(change!==saved||uploading){e.preventDefault();e.returnValue='';}});
async function init(){try{if(!item)throw Error('Choose an invitation from your dashboard.');model=await api('open');values=structuredClone(model.values);media=structuredClone(model.media||{});grand={bride:!!(values.brideGrandmother||values.brideGrandfather),groom:!!(values.groomGrandmother||values.groomGrandfather)};$('title').textContent=model.title;$('subtitle').textContent='Make it yours, one little detail at a time.';$('initial').hidden=true;$('studio').hidden=false;$('bottom').hidden=false;renderStep();update();size();showPreview();}catch(e){$('initial').hidden=true;$('error').hidden=false;$('error-message').textContent=e.message;}}
init();

