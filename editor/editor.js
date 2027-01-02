const $=id=>document.getElementById(id);
const item=new URLSearchParams(location.search).get('item');
const groups={
 wedding:[['Couple',[['bride','Bride’s first name'],['brideSurname','Bride’s surname'],['groom','Groom’s first name'],['groomSurname','Groom’s surname'],['brideParents','Bride’s parents'],['groomParents','Groom’s parents'],['family','Family sign-off']]],['Venue',[['date','Wedding date','date'],['preDate','Pre-wedding date','date'],['city','City'],['venue','Venue name'],['address','Venue address','textarea'],['ceremonyVenue','Ceremony venue'],['ceremonyAddress','Ceremony address','textarea']]],['Events',[['sagan','Sagan','time'],['haldi','Haldi','time'],['sangeet','Sangeet','time'],['anand','Anand Karaj','time'],['phere','Vivah','time'],['doli','Bidai','time']]],['Finishing',[['phone','WhatsApp number (optional)','tel','Include country code, e.g. +919876543210.']]]],
 birthday:[['Names',[['recipient','Birthday person’s name'],['sender','Your name'],['greeting','Letter greeting']]],['Letter',[['message','Your personal letter','textarea','Separate paragraphs with a blank line.'],['lastLine','Last line'],['closing','Sign-off']]],['Finishing',[['phone','WhatsApp number (optional)','tel','Include country code, e.g. +919876543210.']]]]
};
let model,values,photo,step=0,device='mobile',timer,savePromise,change=0,saved=0,busy=false,uploading=false,previewLoaded=false;
const endpoint=(path,extra='')=>'/api/editor/'+path+'?item='+encodeURIComponent(item||'')+extra;
async function api(path,body,opts={}){
 const res=await fetch(endpoint(path),{method:'POST',credentials:'same-origin',headers:body instanceof Blob?{'Content-Type':body.type}:{'Content-Type':'application/json'},body:body instanceof Blob?body:JSON.stringify(body||{}),...opts});
 let data;try{data=await res.json();}catch{throw Error('The invitation service is not available.');}
 if(!res.ok)throw Error(data.error||'Something went wrong.');return data;
}
function status(text,state=''){const el=$('save-status');el.textContent=text;el.dataset.state=state;}
function controls(){const locked=busy||uploading||model?.status==='expired';$('publish').disabled=locked;$('save').disabled=locked;$('unpublish').disabled=locked;$('photo-file').disabled=locked;$('remove-photo').disabled=locked;for(const input of $('fields').elements)input.disabled=locked;}
function update(){
 $('days').textContent=model.days+' days hosting';$('expiry').textContent=model.expires_at?'Expires '+new Date(model.expires_at.replace(' ','T')+'Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):'Starts when you publish';
 $('bottom-status').textContent=model.status==='expired'?'Hosting expired':model.link?(model.dirty||change!==saved?'Unpublished edits':'Your test invitation is live'):'Your invitation is a draft';
 $('bottom-note').textContent=model.status==='expired'?'This test invitation cannot be republished.':model.link?'Updates will not extend hosting.':'Your '+model.days+' days begin at first publication.';
 $('publish').innerHTML=model.link?'Publish updates <span>↗</span>':'Publish test invitation <span>↗</span>';
 $('share').hidden=!model.link;
 if(model.link){const url=new URL(model.link,location.origin).href;$('open-link').href=url;$('whatsapp').href='https://wa.me/?text='+encodeURIComponent('Here is my test invitation: '+url);$('share-description').textContent=model.dirty?'Your last published version remains live. Publish edits when ready.':'Anyone with the link can open this test invitation. '+$('expiry').textContent+'.';}
 controls();
}
function field([key,label,type='text',hint],i){
 const wrap=document.createElement('div');wrap.className='field';wrap.style.setProperty('--i',i);
 const lab=document.createElement('label');lab.htmlFor='field-'+key;lab.textContent=label;
 const input=document.createElement(type==='textarea'?'textarea':'input');if(type!=='textarea')input.type=type;input.id=lab.htmlFor;input.name=key;input.value=values[key];input.required=key!=='phone';input.maxLength=key==='message'?2500:['address','ceremonyAddress','family','brideParents','groomParents'].includes(key)?240:100;if(type==='tel')input.inputMode='tel';
 input.addEventListener('input',()=>{values[key]=input.value;changed();});
 wrap.append(lab,input);if(hint){const small=document.createElement('small');small.textContent=hint;wrap.append(small);}return wrap;
}
function renderStep(){
 const opts=groups[model.kind];$('tabs').replaceChildren(...opts.map(([label],i)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-pressed',i===step);b.addEventListener('click',()=>{step=i;renderStep();});return b;}));
 $('fields').replaceChildren(...opts[step][1].map(field));$('fields').addEventListener('submit',e=>e.preventDefault(),{once:true});
 $('previous').hidden=step===0;$('next').textContent=step===opts.length-1?'View preview →':'Continue →';$('upload-panel').hidden=step!==opts.length-1;renderPhoto();controls();
}
function renderPhoto(){const img=$('photo-thumb');img.hidden=!photo;$('remove-photo').hidden=!photo;if(photo)img.src=endpoint('photo','&id='+encodeURIComponent(photo));else img.removeAttribute('src');}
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
 const version=change,snapshot={...values},image=photo,revision=model.revision;status('Saving…','saving');
 savePromise=(async()=>{try{const result=await api('save',{revision,values:snapshot,photo:image});model=result;saved=version;if(change===saved){status('Saved');showPreview();}else status('Unsaved changes','saving');update();return true;}catch(e){status(e.message,'error');return false;}})();
 const ok=await savePromise;savePromise=null;if(ok&&change!==saved)timer=setTimeout(()=>saveDraft(),350);return ok;
}
function chooseDevice(d){device=d;$('device-shell').classList.toggle('mobile-device',d==='mobile');$('device-shell').classList.toggle('desktop-device',d==='desktop');$('mobile').setAttribute('aria-pressed',d==='mobile');$('desktop').setAttribute('aria-pressed',d==='desktop');$('device-label').textContent=d==='mobile'?'Mobile • 9:16':'Desktop';size();}
function mobileView(show){$('shell').classList.toggle('show-preview',show);$('mobile-edit').setAttribute('aria-pressed',!show);$('mobile-preview').setAttribute('aria-pressed',show);if(show){size();if(!previewLoaded&&!$('preview').src)showPreview();}}
$('mobile-edit').onclick=()=>mobileView(false);$('mobile-preview').onclick=()=>mobileView(true);
$('mobile').onclick=()=>chooseDevice('mobile');$('desktop').onclick=()=>chooseDevice('desktop');$('restart').onclick=()=>showPreview(true);
new ResizeObserver(size).observe($('preview-area'));
$('previous').onclick=()=>{if(step>0){step--;renderStep();}};
$('next').onclick=async()=>{if(!(await saveDraft(true)))return;if(step<groups[model.kind].length-1){step++;renderStep();}else{mobileView(true);$('preview-area').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest'});}};
$('save').onclick=()=>saveDraft(true);
$('photo-file').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;if(file.size>5*1024*1024){$('photo-status').textContent='Choose a photo smaller than 5 MB.';return;}uploading=true;controls();$('photo-status').textContent='Uploading your photo…';try{const r=await api('upload',file);photo=r.id;renderPhoto();changed();$('photo-status').textContent='Photo added.';await saveDraft();}catch(err){$('photo-status').textContent=err.message;}finally{uploading=false;controls();e.target.value='';}};
$('remove-photo').onclick=()=>{photo=null;renderPhoto();changed();$('photo-status').textContent='Photo removed from draft.';};
$('publish').onclick=async()=>{busy=true;controls();const ok=await saveDraft(true);busy=false;controls();if(!ok||change!==saved)return;$('confirm-title').textContent=model.link?'Publish your updates?':'Ready to share?';$('confirm-text').textContent=model.expires_at?'Your original expiry date stays the same. The latest saved version will replace the published invitation.':'Your '+model.days+' days of test hosting begin when you publish. Your invitation will be accessible to anyone with the link.';$('ack').checked=false;$('confirm-publish').disabled=true;$('confirm-error').textContent='';$('confirm').showModal();};
$('ack').onchange=()=>{$('confirm-publish').disabled=!$('ack').checked;};
$('cancel').onclick=$('close-confirm').onclick=()=>$('confirm').close();
$('confirm-publish').onclick=async()=>{if(!$('ack').checked||busy)return;busy=true;controls();$('confirm-publish').disabled=true;try{model=await api('publish',{revision:model.revision,confirm:true});$('confirm').close();update();$('share').scrollIntoView({behavior:'smooth',block:'nearest'});}catch(e){$('confirm-error').textContent=e.message;}finally{busy=false;controls();$('confirm-publish').disabled=!$('ack').checked;}};
$('copy').onclick=async()=>{if(!model.link)return;try{await navigator.clipboard.writeText(new URL(model.link,location.origin).href);$('copy-status').textContent='Link copied.';}catch{$('copy-status').textContent='Open the invitation and copy the address.';}};
$('unpublish').onclick=async()=>{if(!confirm('Unpublish this invitation? The shared link will stop working. Your hosting expiry will not change.'))return;busy=true;controls();try{model=await api('unpublish');update();}catch(e){$('copy-status').textContent=e.message;}finally{busy=false;controls();}};
window.addEventListener('beforeunload',e=>{if(change!==saved||uploading){e.preventDefault();e.returnValue='';}});
async function init(){try{if(!item)throw Error('Choose an invitation from your dashboard.');model=await api('open');values={...model.values};photo=model.photo;$('title').textContent=model.title;$('subtitle').textContent='Make it yours, one little detail at a time.';$('initial').hidden=true;$('studio').hidden=false;$('bottom').hidden=false;renderStep();update();size();showPreview();}catch(e){$('initial').hidden=true;$('error').hidden=false;$('error-message').textContent=e.message;}}
init();
