(() => {
'use strict';
const $=id=>document.getElementById(id), auth=$('auth'), profile=$('profile'), message=$('message'), dial=window.ArthouseDialCodes;
let challenge=null,email='',customer=null,cooldown=0,timer,loading=false;
function say(text,error=false){message.textContent=text;message.classList.toggle('error',error);message.hidden=!text;}
async function api(path,data){const r=await fetch('/api/auth/'+path,{method:data===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:data===undefined?{'Accept':'application/json'}:{'Content-Type':'application/json','Accept':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)})});let value;try{value=await r.json();}catch{throw Error('Service unavailable. Please try again.');}if(!r.ok)throw Error(value.error||'Please try again.');return value;}
function busy(form,flag){form.setAttribute('aria-busy',String(flag));for(const b of form.querySelectorAll('button,input:not([readonly]),select'))b.disabled=flag;const submit=form.querySelector('button[type="submit"]');if(submit){if(flag){submit.dataset.original=submit.innerHTML;submit.textContent=submit.dataset.busy||'Please wait…';}else if(submit.dataset.original){submit.innerHTML=submit.dataset.original;delete submit.dataset.original;}}}
function skeleton(){auth.hidden=true;profile.hidden=true;$('retry').hidden=true;$('loading').hidden=false;document.querySelector('.panel').setAttribute('aria-busy','true');}
function endSkeleton(){$('loading').hidden=true;document.querySelector('.panel').setAttribute('aria-busy','false');}
function tick(){const b=$('resend'),left=Math.max(0,Math.ceil((cooldown-Date.now())/1000));b.disabled=left>0;b.textContent=left?'Resend in '+left+'s':'Resend code';if(!left)clearInterval(timer);}
function showCode(){ $('email-form').hidden=true;$('code-form').hidden=false;$('sent-to').textContent=email;$('code').value='';$('code').focus();cooldown=Date.now()+60000;clearInterval(timer);timer=setInterval(tick,1000);tick();}
function showEmail(){challenge=null;clearInterval(timer);$('email-form').hidden=false;$('code-form').hidden=true;$('email').focus();say('');}
function populateCountries(){
  const select=$('country-code');
  const india=dial.entries.find(x=>x.id==='IN');
  for(const item of [india,...dial.entries.filter(x=>x!==india),...dial.shared]){
    const option=document.createElement('option');option.value=item.id;option.textContent=item.flag+' '+item.prefix+' · '+item.label;select.append(option);
  }
  select.value='IN';
}
function setDetail(id,value){const el=$(id);el.textContent=value||'Not provided';el.classList.toggle('empty',!value);}
function formattedPhone(value){const parts=dial.split(value);return parts?parts.prefix+' '+parts.national:value;}
function initials(value){return (value||'').trim().split(/\s+/).filter(Boolean).slice(0,2).map(x=>Array.from(x)[0]).join('').toUpperCase()||'A';}
function renderProfile(){
  profile.hidden=false;
  if(!customer.profile_complete){editProfile(true);return;}
  const next=$('profile-next');next.href='/dashboard/';next.firstChild.textContent='My invitations ';
  try{if(sessionStorage.getItem('arthouse.return-checkout')==='1'){next.href='/checkout/';next.firstChild.textContent='Continue to checkout ';}}catch{}
  $('profile-form').hidden=true;$('profile-view').hidden=false;
  $('welcome').textContent=customer.name?'Hello, '+customer.name.split(/\s+/)[0]+'.':'Welcome.';
  $('avatar').textContent=initials(customer.name);
  $('profile-intro').textContent='Manage the contact details for your invitations.';
  setDetail('view-name',customer.name);setDetail('view-email',customer.email);setDetail('view-whatsapp',formattedPhone(customer.whatsapp));
  $('incomplete-note').hidden=customer.profile_complete;
  $('edit-profile').lastChild.textContent=customer.profile_complete?' Edit profile':' Complete profile';
}
function editProfile(required=false){
  required=required===true||!customer.profile_complete;profile.hidden=false;
  say('');$('profile-view').hidden=true;$('profile-form').hidden=false;
  $('profile-form-title').textContent=required?'Complete your profile':'Edit profile';$('cancel-edit').hidden=required;$('onboarding-logout').hidden=!required;$('required-profile-note').hidden=!required;$('profile-save').textContent=required?'Save and continue':'Save changes';
  $('edit-email').textContent=customer.email;$('name').value=customer.name;
  const parts=dial.split(customer.whatsapp);
  $('country-code').value=parts?.region||'IN';$('whatsapp').value=parts?.national||'';
  $('whatsapp').setCustomValidity('');$('name').focus();
  if(customer.whatsapp&&!parts)say('Your saved phone number has an unrecognized country code. Please select the correct country code and re-enter the number.',true);
}
function cancelProfile(){say('');renderProfile();$('edit-profile').focus();}
async function load(){
  if(loading)return;loading=true;skeleton();
  try{
    const d=await api('me');customer=d.customer;
    if(customer){
      try{if(customer.profile_complete&&sessionStorage.getItem('arthouse.return-checkout')==='1'){sessionStorage.removeItem('arthouse.return-checkout');sessionStorage.removeItem('arthouse.return-dashboard');location.replace('/checkout/');return;}}catch{}
      try{if(customer.profile_complete&&sessionStorage.getItem('arthouse.return-dashboard')==='1'&&sessionStorage.getItem('arthouse.return-checkout')!=='1'){sessionStorage.removeItem('arthouse.return-dashboard');location.replace('/dashboard/');return;}}catch{}
      renderProfile();
    }
    else{auth.hidden=false;$('google').hidden=!d.methods.google;$('separator').hidden=!(d.methods.google&&d.methods.email);$('email-form').hidden=!d.methods.email;$('code-form').hidden=true;if(!d.methods.google&&!d.methods.email)say('Sign-in is temporarily unavailable.',true);}
    const code=new URLSearchParams(location.search).get('login');
    if(code){const errors={cancelled:'Google sign-in was cancelled.',expired:'Your sign-in attempt expired. Please try again.',failed:'Google sign-in could not be completed. Please try again.',unavailable:'Google sign-in is temporarily unavailable.',rate:'Too many attempts. Please try later.',email:'Please sign in using an email verification code for this Google account.'};say(errors[code]||'Sign-in could not be completed.',true);history.replaceState(null,'',location.pathname);}
  }catch(e){say(e.message,true);$('retry').hidden=false;}
  finally{endSkeleton();loading=false;}
}
populateCountries();
$('email-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;email=$('email').value.trim();busy(form,true);say('');try{const d=await api('otp/start',{email});challenge=d.challenge_id;showCode();}catch(err){say(err.message,true);}finally{busy(form,false);}});
$('code-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;const code=$('code').value;busy(form,true);say('');try{await api('otp/verify',{email,challenge_id:challenge,code});skeleton();location.replace('/account/');}catch(err){say(err.message,true);}finally{busy(form,false);tick();}});
$('resend').addEventListener('click',async()=>{const b=$('resend');b.disabled=true;say('');try{const d=await api('otp/start',{email});challenge=d.challenge_id;showCode();say('A new code has been sent.');}catch(err){say(err.message,true);cooldown=Date.now()+15000;clearInterval(timer);timer=setInterval(tick,1000);tick();}});
$('change-email').addEventListener('click',showEmail);
$('edit-profile').addEventListener('click',editProfile);$('cancel-edit').addEventListener('click',cancelProfile);
$('whatsapp').addEventListener('input',()=>{const el=$('whatsapp');el.setCustomValidity('');if(el.value.trim().startsWith('+')){const parts=dial.split(el.value);if(parts){$('country-code').value=parts.region;el.value=parts.national;}}});
$('country-code').addEventListener('change',()=>$('whatsapp').setCustomValidity(''));
$('profile-form').addEventListener('submit',async e=>{
  e.preventDefault();const form=e.currentTarget,phone=$('whatsapp'),whatsapp=dial.combine($('country-code').value,phone.value);
  if(!whatsapp){phone.setCustomValidity('Enter a valid phone number without the country code (8–15 digits including the code).');phone.reportValidity();return;}
  const data={name:$('name').value,whatsapp};busy(form,true);say('');
  try{const d=await api('profile',data);customer=d.customer;if(customer.profile_complete){try{if(sessionStorage.getItem('arthouse.return-checkout')==='1'){sessionStorage.removeItem('arthouse.return-checkout');sessionStorage.removeItem('arthouse.return-dashboard');location.replace('/checkout/');return;}if(sessionStorage.getItem('arthouse.return-dashboard')==='1'){sessionStorage.removeItem('arthouse.return-dashboard');location.replace('/dashboard/');return;}}catch{}}renderProfile();say('Profile saved.');$('edit-profile').focus();}
  catch(err){say(err.message,true);}finally{busy(form,false);}
});
$('logout').addEventListener('click',async()=>{const b=$('logout');b.disabled=true;try{await api('logout',{});skeleton();location.replace('/account/');}catch(e){say(e.message,true);b.disabled=false;}});
$('onboarding-logout').addEventListener('click',async()=>{try{await api('logout',{});skeleton();location.replace('/account/');}catch(e){say(e.message,true);}});
$('google').addEventListener('click',e=>{if(e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){say('');skeleton();}});
window.addEventListener('pageshow',e=>{if(e.persisted){say('');load();}});
$('retry').addEventListener('click',()=>{say('');load();});
load();
})();