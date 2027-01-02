(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const id=new URLSearchParams(location.search).get('id');
  const key='arthouse.catalogue.cart.v1';
  const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2,minimumFractionDigits:0}).format(n/100);
  let product=null,timer;
  function readCart(){try{const raw=JSON.parse(localStorage.getItem(key)||'[]');return new Set(Array.isArray(raw)?raw.filter(x=>typeof x==='string').slice(0,100):[]);}catch{return new Set();}}
  function refresh(){if(!product)return;$('add').disabled=false;$('add').textContent=readCart().has(product.id)?'View cart':'Add to cart';}
  function notify(text){$('feedback').textContent=text;$('feedback').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('feedback').hidden=true,3500);}
  function mode(value){$('stage').dataset.mode=value;$('desktop').setAttribute('aria-pressed',String(value==='desktop'));$('mobile').setAttribute('aria-pressed',String(value==='mobile'));}
  $('desktop').addEventListener('click',()=>mode('desktop'));$('mobile').addEventListener('click',()=>mode('mobile'));
  $('add').addEventListener('click',()=>{if(!product)return;const set=readCart();if(set.has(product.id)){location.href='/templates/?cart=1';return;}try{set.add(product.id);localStorage.setItem(key,JSON.stringify([...set]));notify('Added to your cart');refresh();}catch{notify('Your browser could not save the cart. Please allow local storage and try again.');}});
  window.addEventListener('storage',e=>{if(e.key===key||e.key===null)refresh();});
  function fail(){ $('loading').replaceChildren(document.createTextNode('This template is currently unavailable. Return to the collection to try another design.'));$('details').textContent='Template unavailable';$('add').disabled=true;}
  async function load(){
    try{
      if(!id||!/^[-a-z0-9]{3,80}$/.test(id))throw Error('id');
      const response=await fetch('/api/templates',{headers:{Accept:'application/json'},cache:'no-store'});if(!response.ok)throw Error('api');
      const {templates}=await response.json();if(!Array.isArray(templates))throw Error('catalogue');
      const p=templates.find(x=>x.id===id);if(!p||!Number.isSafeInteger(p.price_paise)||p.price_paise<=0||p.currency!=='INR')throw Error('template');
      const url=new URL(p.preview_path,location.origin);if(url.origin!==location.origin||!url.pathname.startsWith('/templates/')||url.pathname.startsWith('/templates/preview/')||url.pathname==='/templates/')throw Error('url');
      url.searchParams.delete('catalogue-preview');
      product=p;$('name').textContent=p.title;$('price').textContent=money(p.price_paise);$('details').textContent=(Number.isInteger(p.hosting_days)&&p.hosting_days>0?p.hosting_days+' days hosting':'Hosting details pending')+' · Interactive preview';document.title=p.title+' | Live preview';
      const frame=document.createElement('iframe');frame.title='Live preview of '+p.title;frame.setAttribute('allow','autoplay; fullscreen');frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads');frame.addEventListener('load',()=>$('loading').hidden=true,{once:true});frame.src=url.pathname+url.search;$('frame-shell').append(frame);setTimeout(()=>$('loading').hidden=true,12000);refresh();
    }catch{fail();}
  }
  load();
})();
