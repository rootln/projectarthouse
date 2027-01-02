(() => {
'use strict';
const $=id=>document.getElementById(id), auth=$('auth'), profile=$('profile'), message=$('message');
let challenge=null,email='',customer=null,cooldown=0,timer;
function say(text,error=false){message.textContent=text;message.classList.toggle('error',error);message.hidden=!text;}
async function api(path,data){const r=await fetch('/api/auth/'+path,{method:data===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',headers:data===undefined?{'Accept':'application/json'}:{'Content-Type':'application/json','Accept':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)})});let value;try{value=await r.json();}catch{throw Error('Service unavailable. Please try again.');}if(!r.ok)throw Error(value.error||'Please try again.');return value;}
function busy(form,flag){for(const b of form.querySelectorAll('button,input:not([readonly])'))b.disabled=flag;}
function tick(){const b=$('resend'),left=Math.max(0,Math.ceil((cooldown-Date.now())/1000));b.disabled=left>0;b.textContent=left?'Resend in '+left+'s':'Resend code';if(!left)clearInterval(timer);}
function showCode(){ $('email-form').hidden=true;$('code-form').hidden=false;$('sent-to').textContent=email;$('code').value='';$('code').focus();cooldown=Date.now()+60000;clearInterval(timer);timer=setInterval(tick,1000);tick();}
function showEmail(){challenge=null;clearInterval(timer);$('email-form').hidden=false;$('code-form').hidden=true;$('email').focus();say('');}
async function load(){
  $('loading').hidden=false;$('retry').hidden=true;auth.hidden=true;profile.hidden=true;
  try{
    const d=await api('me');customer=d.customer;
    if(customer){profile.hidden=false;$('welcome').textContent=customer.name?'Hello, '+customer.name.split(/\s+/)[0]+'.':'Welcome.';$('profile-email').value=customer.email;$('name').value=customer.name;$('whatsapp').value=customer.whatsapp;$('profile-intro').textContent=customer.profile_complete?'Manage your contact details.':'Complete your profile for future orders and invitation delivery.';}
    else{auth.hidden=false;$('google').hidden=!d.methods.google;$('separator').hidden=!(d.methods.google&&d.methods.email);$('email-form').hidden=!d.methods.email;$('code-form').hidden=true;if(!d.methods.google&&!d.methods.email)say('Sign-in is temporarily unavailable.',true);}
    const code=new URLSearchParams(location.search).get('login');
    if(code){const errors={cancelled:'Google sign-in was cancelled.',expired:'Your sign-in attempt expired. Please try again.',failed:'Google sign-in could not be completed. Please try again.',unavailable:'Google sign-in is temporarily unavailable.',rate:'Too many attempts. Please try later.',email:'Please sign in using an email verification code for this Google account.'};say(errors[code]||'Sign-in could not be completed.',true);history.replaceState(null,'',location.pathname);}
  }catch(e){say(e.message,true);$('retry').hidden=false;}
  finally{$('loading').hidden=true;}
}
$('email-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;email=$('email').value.trim();busy(form,true);say('');try{const d=await api('otp/start',{email});challenge=d.challenge_id;showCode();}catch(err){say(err.message,true);}finally{busy(form,false);}});
$('code-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;const code=$('code').value;busy(form,true);say('');try{await api('otp/verify',{email,challenge_id:challenge,code});location.replace('/account/');}catch(err){say(err.message,true);}finally{busy(form,false);tick();}});
$('resend').addEventListener('click',async()=>{const b=$('resend');b.disabled=true;say('');try{const d=await api('otp/start',{email});challenge=d.challenge_id;showCode();say('A new code has been sent.');}catch(err){say(err.message,true);cooldown=Date.now()+15000;clearInterval(timer);timer=setInterval(tick,1000);tick();}});
$('change-email').addEventListener('click',showEmail);
$('profile-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;const data={name:$('name').value,whatsapp:$('whatsapp').value};busy(form,true);say('');try{const d=await api('profile',data);customer=d.customer;$('welcome').textContent='Hello, '+customer.name.split(/\s+/)[0]+'.';$('whatsapp').value=customer.whatsapp;$('profile-intro').textContent='Manage your contact details.';say('Profile saved.');}catch(err){say(err.message,true);}finally{busy(form,false);}});
$('logout').addEventListener('click',async()=>{const b=$('logout');b.disabled=true;try{await api('logout',{});location.replace('/account/');}catch(e){say(e.message,true);b.disabled=false;}});
$('retry').addEventListener('click',()=>{say('');load();});
load();
})();