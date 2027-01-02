(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const id=new URLSearchParams(location.search).get('id');
  const store=window.ArthouseCart,ui=window.ArthouseCartUI;
  const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2,minimumFractionDigits:0}).format(n/100);
  let product=null,addon=[],timer,previewTimer;
  function refresh(){
    const cart=store.read();$('preview-count').textContent=cart.size;$('preview-cart').setAttribute('aria-label','View cart, '+cart.size+' items');
    if(!product)return;
    const total=store.totals(product,cart.get(product.id),addon);
    $('price').textContent=money(total.price);
    $('details').textContent=(total.days?total.days+' days hosting':'Hosting details pending')+(cart.has(product.id)?' · In your cart':(store.eligible(product,addon)?' · Add-ons available':' · Interactive preview'));
    $('add').disabled=false;$('add').textContent=cart.has(product.id)?'View cart':'Add to cart';
  }
  function notify(text){$('feedback').textContent=text;$('feedback').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('feedback').hidden=true,3500);}
  function sizePhone(){const shell=$('frame-shell');if($('stage').dataset.mode==='mobile')shell.style.setProperty('--device-scale',String(Math.min(shell.clientWidth/360,shell.clientHeight/640)));}
  function mode(value){$('stage').dataset.mode=value;$('desktop').setAttribute('aria-pressed',String(value==='desktop'));$('mobile').setAttribute('aria-pressed',String(value==='mobile'));sizePhone();}
  if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(sizePhone);observer.observe($('frame-shell'));}else window.addEventListener('resize',sizePhone);
  if(window.matchMedia('(max-width: 620px)').matches)mode('mobile');
  $('desktop').addEventListener('click',()=>mode('desktop'));$('mobile').addEventListener('click',()=>mode('mobile'));
  $('add').addEventListener('click',()=>{
    if(!product)return;const current=store.read();if(current.has(product.id)){location.href='/templates/?cart=1';return;}
    ui.openPicker(product,addon,null,chosen=>{
      const cart=store.read();if(cart.has(product.id)){refresh();return;}
      cart.set(product.id,chosen);
      if(store.save(cart)){ui.fly($('frame-shell'),$('preview-cart'),product,()=>{notify('Added to your cart');refresh();});}else notify('Your browser could not save the cart. Please allow local storage and try again.');
    });
  });
  window.addEventListener('storage',e=>{if(store.matches(e.key))refresh();});
  function fail(){ $('loading').replaceChildren(document.createTextNode('This template is currently unavailable. Return to the collection to try another design.'));$('details').textContent='Template unavailable';$('add').disabled=true;}
  async function load(){
    try{
      if(!id||!/^[-a-z0-9]{3,80}$/.test(id))throw Error('id');
      const response=await fetch('/api/templates',{headers:{Accept:'application/json'},cache:'no-store'});if(!response.ok)throw Error('api');
      const data=await response.json();const {templates}=data;addon=store.offers(data.hosting_addons,data.hosting_addon);if(!Array.isArray(templates))throw Error('catalogue');
      const p=templates.find(x=>x.id===id);if(!p||!Number.isSafeInteger(p.price_paise)||p.price_paise<=0||p.currency!=='INR')throw Error('template');
      const url=new URL(p.preview_path,location.origin);if(url.origin!==location.origin||!url.pathname.startsWith('/templates/')||url.pathname.startsWith('/templates/preview/')||url.pathname==='/templates/')throw Error('url');
      url.searchParams.delete('catalogue-preview');
      product=p;$('stage').dataset.category=p.category;$('name').textContent=p.title;$('loading').dataset.category=p.category;document.title=p.title+' | Live preview';
      const frame=document.createElement('iframe');frame.title='Live preview of '+p.title;frame.setAttribute('allow','autoplay; fullscreen');frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads');frame.addEventListener('load',()=>{clearTimeout(previewTimer);$('loading').hidden=true;},{once:true});frame.src=url.pathname+url.search;$('frame-shell').append(frame);previewTimer=setTimeout(()=>{const link=document.createElement('a');link.href=url.pathname+url.search;link.target='_blank';link.rel='noopener';link.textContent='Open the invitation directly ↗';$('loading').classList.add('failed');$('loading').replaceChildren(document.createTextNode('This preview is taking longer than expected.'),link);},15000);refresh();sizePhone();
    }catch{fail();}
  }
  refresh();load();
})();
