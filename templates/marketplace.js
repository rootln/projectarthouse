(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const catalogue = $('catalogue'), notice = $('notice'), results = $('results'), cartDialog = $('cart');
  let hoverFrame=null, hoverArt=null, hoverTimer, hoverObserver;
  const format = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2,minimumFractionDigits:0});
  const money = paise => format.format(paise / 100);
  const labels = {'wedding':'Wedding','birthday':'Birthday','engagement':'Engagement','anniversary':'Anniversary','baby-shower':'Baby shower','housewarming':'Housewarming','other':'Other'};
  const store=window.ArthouseCart,ui=window.ArthouseCartUI,cart=store.read();
  let products = [], addon=[], category='all', loaded=false, toastTimer;
  function node(tag, cls, text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el;}
  function safePath(value){
    if(typeof value!=='string'||!value.startsWith('/templates/')||value.startsWith('//'))return null;
    try{const u=new URL(value,location.origin);return u.origin===location.origin && u.pathname.startsWith('/templates/')?u.pathname+u.search:null;}catch{return null;}
  }
  function save(){return store.save(cart);}
  function say(message){const t=$('toast');t.textContent=message;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,2600);}
  function duration(p){return Number.isInteger(p.hosting_days)&&p.hosting_days>0 ? p.hosting_days+' days hosting' : 'Hosting details pending';}
  function addProduct(p,source){if(cart.has(p.id)){openCart();return;}stopHover();ui.openPicker(p,addon,null,chosen=>{if(cart.has(p.id)){openCart();return;}cart.set(p.id,chosen);if(!save()){cart.delete(p.id);say('Could not save your cart. Please allow local storage.');return;}ui.fly(source,$('open-cart'),p,()=>{renderCart();say('Added to cart');});render();});}
  function previewURL(p){return '/templates/preview/?id='+encodeURIComponent(p.id);}
  function previewLink(p,cls,text){const a=node('a',cls,text);a.href=previewURL(p);a.target='_blank';a.rel='noopener';return a;}
  const canHover=window.matchMedia('(hover: hover) and (pointer: fine)');
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  function stopHover(art){
    if(art&&art!==hoverArt)return;
    clearTimeout(hoverTimer);
    if(hoverObserver){hoverObserver.disconnect();hoverObserver=null;}
    if(hoverFrame)hoverFrame.remove();
    if(hoverArt)hoverArt.classList.remove('hovering');
    hoverFrame=null;hoverArt=null;
  }
  function startHover(p,art){
    if(!canHover.matches||reduced.matches||hoverArt===art||document.hidden)return;
    const path=safePath(p.preview_path);if(!path)return;
    stopHover();hoverArt=art;art.classList.add('hovering');
    hoverTimer=setTimeout(()=>{
      if(hoverArt!==art||!art.isConnected)return;
      const url=new URL(path,location.origin);url.searchParams.set('catalogue-preview','hover');
      const host=node('span','hover-player'),phone=node('span','hover-phone'),frame=node('iframe');
      host.setAttribute('aria-hidden','true');frame.title='Silent animated sample';frame.tabIndex=-1;
      frame.setAttribute('sandbox','allow-scripts allow-same-origin');
      frame.setAttribute('allow',"autoplay 'none'; microphone 'none'; camera 'none'");
      frame.addEventListener('load',()=>{if(hoverArt===art&&host.isConnected)host.classList.add('ready');});
      frame.src=url.pathname+url.search;phone.append(frame);host.append(phone);art.append(host);hoverFrame=host;const resize=()=>phone.style.setProperty('--phone-scale',String(Math.min(phone.clientWidth/360,phone.clientHeight/640)));resize();if(typeof ResizeObserver!=='undefined'){hoverObserver=new ResizeObserver(resize);hoverObserver.observe(phone);}
    },100);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopHover();});
  function productCard(p){
    const article=node('article','product'), preview=safePath(p.preview_path);
    const art=preview?previewLink(p,'art '+(labels[p.category]?p.category:'other')+' art-button'):node('div','art');
    if(preview){art.setAttribute('aria-label','Open live preview of '+p.title+' in a new tab');article.addEventListener('pointerenter',()=>startHover(p,art));article.addEventListener('pointerleave',()=>stopHover(art));art.addEventListener('focus',()=>startHover(p,art));art.addEventListener('blur',()=>stopHover(art));}
    const thumb=safePath(p.thumbnail_path);
    if(thumb){const img=node('img');img.src=thumb;img.alt=p.title+' invitation sample';img.loading='lazy';art.append(img);}
    else if(p.category==='birthday'){const design=node('span','birthday-art');design.setAttribute('aria-hidden','true');design.append(node('span','heart','♡'),node('span','card-phrase','A little world made just for you'));art.append(design);}
    else{art.append(node('span','card-phrase',p.title));}
    if(preview){const label=node('span','hover-label');label.append(node('span','hover-copy','Hover to play · Click to open'),node('span','touch-label','Tap to open'));art.append(label);}
    const info=node('div','product-info'), title=node('h3','product-title',p.title);
    info.append(node('p','category',labels[p.category]||'Other'),title,node('p','product-description',p.summary||''));
    const price=node('div','price-row');price.append(node('span','price',money(p.price_paise)),node('span','duration',duration(p)));info.append(price);if(store.eligible(p,addon))info.append(node('p','extension-hint','Optional hosting extensions available'));
    const actions=node('div','actions');
    const add=node('button','primary',cart.has(p.id)?'In cart ✓':'Add to cart');add.type='button';
    add.addEventListener('click',()=>addProduct(p,art));
    actions.append(add);info.append(actions);article.append(art,info);return article;
  }
  function showNotice(message,retry=false){notice.replaceChildren(node('p','',message));if(retry){const btn=node('button','','Try again');btn.type='button';btn.addEventListener('click',load);notice.append(btn);}notice.hidden=false;}
  function render(){
    stopHover();
    const q=$('search').value.trim().toLowerCase();
    const found=products.filter(p=>(category==='all'||p.category===category||(category==='other'&&['other','baby-shower','housewarming'].includes(p.category)))&&[p.title,p.summary,labels[p.category]].join(' ').toLowerCase().includes(q));
    catalogue.replaceChildren(...found.map(productCard));results.textContent=found.length+' '+(found.length===1?'template':'templates');
    notice.hidden=true;if(!found.length)showNotice(products.length?'No matching templates. Try a different occasion or search.':'New invitations are on their way.');
  }
  function renderCart(){
    const selected=products.filter(p=>cart.has(p.id));
    $('checkout').disabled=!loaded||!selected.length;
    $('cart-count').textContent=loaded?selected.length:cart.size;$('open-cart').setAttribute('aria-label','View cart, '+(loaded?selected.length:cart.size)+' items');
    const items=$('cart-items');items.replaceChildren();
    if(!loaded){items.append(node('p','cart-empty','Waiting for the collection to load.'));$('subtotal').textContent='—';return;}
    if(!selected.length)items.append(node('p','cart-empty','Your cart is empty. Find an invitation you love.'));
    for(const p of selected){
      const item=node('div','cart-item'),top=node('div','cart-item-top'),details=node('div'),remove=node('button','remove','Remove');
      const subtotal=store.totals(p,cart.get(p.id),addon);
      remove.type='button';remove.setAttribute('aria-label','Remove '+p.title);
      details.append(node('strong','',p.title),node('p','',subtotal.days?subtotal.days+' days hosting':duration(p)),remove);
      top.append(details,node('strong','cart-item-total',money(subtotal.price)));item.append(top);
      if(store.eligible(p,addon)){
        const change=node('button','cart-addon');change.type='button';
        const text=subtotal.addon?'+'+subtotal.addon.days+' days hosting · '+money(subtotal.addon.price_paise):'Add extra hosting';
        change.append(node('span','',text),node('strong','',subtotal.addon?'Change':'Choose ↗'));
        change.addEventListener('click',()=>ui.openPicker(p,addon,cart.get(p.id),chosen=>{const prev=cart.get(p.id);cart.set(p.id,chosen);if(!save()){cart.set(p.id,prev);say('Could not save your hosting preference.');}renderCart();},true));item.append(change);
      }
      remove.addEventListener('click',()=>{const prev=cart.get(p.id);cart.delete(p.id);if(!save()){cart.set(p.id,prev);say('Could not update your cart.');}renderCart();render();});items.append(item);
    }
    $('subtotal').textContent=money(selected.reduce((a,p)=>a+store.totals(p,cart.get(p.id),addon).price,0));
  }
  function openCart(){stopHover();renderCart();if(!cartDialog.open)cartDialog.showModal();}
  $('checkout').addEventListener('click',()=>{if(loaded&&cart.size)location.assign('/checkout/');});
  $('open-cart').addEventListener('click',openCart);$('close-cart').addEventListener('click',()=>cartDialog.close());
  cartDialog.addEventListener('click',e=>{if(e.target===cartDialog){const rect=cartDialog.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)cartDialog.close();}});
  $('search').addEventListener('input',()=>{if(loaded)render();});
  document.querySelectorAll('.filter').forEach(btn=>btn.addEventListener('click',()=>{category=btn.dataset.category;document.querySelectorAll('.filter').forEach(b=>{b.classList.toggle('selected',b===btn);b.setAttribute('aria-pressed',String(b===btn));});if(loaded)render();}));
  async function load(){
    loaded=false;catalogue.setAttribute('aria-busy','true');notice.hidden=true;results.textContent='Loading collection…';catalogue.replaceChildren($('catalogue-skeleton').content.cloneNode(true));
    try{const res=await fetch('/api/templates',{headers:{Accept:'application/json'},cache:'no-store'});if(!res.ok)throw Error('catalogue');const data=await res.json();if(!Array.isArray(data.templates))throw Error('catalogue');$('cart-payment-note').textContent=!data.checkout_available?'Checkout is currently unavailable.':data.live_pilot?'Live checkout is currently in a private pilot.':data.checkout_mode==='live'?'Secure checkout · Real payment.':'Test mode only. No real payment will be taken.';addon=store.offers(data.hosting_addons,data.hosting_addon);products=data.templates.filter(p=>p&&typeof p.id==='string'&&typeof p.title==='string'&&Number.isSafeInteger(p.price_paise)&&p.price_paise>0&&p.currency==='INR'&&safePath(p.preview_path));loaded=true;for(const id of [...cart.keys()])if(!products.some(p=>p.id===id))cart.delete(id);save();render();renderCart();}
    catch{catalogue.replaceChildren();results.textContent='Collection unavailable';showNotice('The collection could not be loaded. Please try again.',true);renderCart();}
    finally{catalogue.setAttribute('aria-busy','false');}
  }
  window.addEventListener('storage',e=>{if(store.matches(e.key)){cart.clear();for(const [id,extended] of store.read())cart.set(id,extended);if(loaded)render();renderCart();}});
  renderCart();load().then(()=>{if(new URLSearchParams(location.search).get('cart')==='1')openCart();});
})();

