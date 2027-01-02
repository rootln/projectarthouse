(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const catalogue = $('catalogue'), notice = $('notice'), results = $('results'), cartDialog = $('cart');
  let hoverFrame=null, hoverArt=null, hoverTimer;
  const format = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2,minimumFractionDigits:0});
  const money = paise => format.format(paise / 100);
  const labels = {'wedding':'Wedding','birthday':'Birthday','engagement':'Engagement','anniversary':'Anniversary','baby-shower':'Baby shower','housewarming':'Housewarming','other':'Other'};
  const KEY = 'arthouse.catalogue.cart.v1';
  function readCart(){
    try { const val = JSON.parse(localStorage.getItem(KEY)||'[]'); return new Set(Array.isArray(val) ? val.filter(x=>typeof x==='string').slice(0,100):[]); }
    catch { return new Set(); }
  }
  const cart = readCart();
  let products = [], category='all', loaded=false, toastTimer;
  function node(tag, cls, text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el;}
  function safePath(value){
    if(typeof value!=='string'||!value.startsWith('/templates/')||value.startsWith('//'))return null;
    try{const u=new URL(value,location.origin);return u.origin===location.origin && u.pathname.startsWith('/templates/')?u.pathname+u.search:null;}catch{return null;}
  }
  function save(){try{localStorage.setItem(KEY,JSON.stringify([...cart]));}catch{}}
  function say(message){const t=$('toast');t.textContent=message;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,2600);}
  function duration(p){return Number.isInteger(p.hosting_days)&&p.hosting_days>0 ? p.hosting_days+' days hosting' : 'Hosting details pending';}
  function addProduct(p){if(cart.has(p.id))return false;cart.add(p.id);save();render();renderCart();say('Added to cart');return true;}
  function previewURL(p){return '/templates/preview/?id='+encodeURIComponent(p.id);}
  function previewLink(p,cls,text){const a=node('a',cls,text);a.href=previewURL(p);a.target='_blank';a.rel='noopener';return a;}
  const canHover=window.matchMedia('(hover: hover) and (pointer: fine)');
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  function stopHover(art){
    if(art&&art!==hoverArt)return;
    clearTimeout(hoverTimer);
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
      const host=node('span','hover-player'),frame=node('iframe');
      host.setAttribute('aria-hidden','true');frame.title='Silent animated sample';frame.tabIndex=-1;
      frame.setAttribute('sandbox','allow-scripts allow-same-origin');
      frame.setAttribute('allow',"autoplay 'none'; microphone 'none'; camera 'none'");
      frame.addEventListener('load',()=>{if(hoverArt===art&&host.isConnected)host.classList.add('ready');});
      frame.src=url.pathname+url.search;host.append(frame);art.append(host);hoverFrame=host;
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
    if(preview){const label=node('span','hover-label');label.append(node('span','hover-copy','Hover to play · silent'),node('span','touch-label','Interactive preview'));art.append(label,node('span','preview-chip','Open ↗'));}
    const info=node('div','product-info'), title=node('h3','product-title',p.title);
    info.append(node('p','category',labels[p.category]||'Other'),title,node('p','product-description',p.summary||''));
    const price=node('div','price-row');price.append(node('span','price',money(p.price_paise)),node('span','duration',duration(p)));info.append(price);
    const actions=node('div','actions');
    if(preview)actions.append(previewLink(p,'secondary','Live preview ↗'));
    const add=node('button','primary',cart.has(p.id)?'In cart ✓':'Add to cart');add.type='button';
    add.addEventListener('click',()=>{if(!addProduct(p))openCart();});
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
    $('cart-count').textContent=loaded?selected.length:cart.size;$('cart-count').setAttribute('aria-label',(loaded?selected.length:cart.size)+' items');
    const items=$('cart-items');items.replaceChildren();
    if(!loaded){items.append(node('p','cart-empty','Waiting for the collection to load.'));$('subtotal').textContent='—';return;}
    if(!selected.length)items.append(node('p','cart-empty','Your cart is empty. Find an invitation you love.'));
    for(const p of selected){const item=node('div','cart-item'), details=node('div'), remove=node('button','remove','Remove');remove.type='button';remove.setAttribute('aria-label','Remove '+p.title);details.append(node('strong','',p.title),node('p','',duration(p)),remove);item.append(details,node('strong','',money(p.price_paise)));remove.addEventListener('click',()=>{cart.delete(p.id);save();renderCart();render();});items.append(item);}
    $('subtotal').textContent=money(selected.reduce((a,p)=>a+p.price_paise,0));
  }
  function openCart(){stopHover();renderCart();if(!cartDialog.open)cartDialog.showModal();}
  $('open-cart').addEventListener('click',openCart);$('close-cart').addEventListener('click',()=>cartDialog.close());
  cartDialog.addEventListener('click',e=>{if(e.target===cartDialog){const rect=cartDialog.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)cartDialog.close();}});
  $('search').addEventListener('input',()=>{if(loaded)render();});
  document.querySelectorAll('.filter').forEach(btn=>btn.addEventListener('click',()=>{category=btn.dataset.category;document.querySelectorAll('.filter').forEach(b=>{b.classList.toggle('selected',b===btn);b.setAttribute('aria-pressed',String(b===btn));});if(loaded)render();}));
  async function load(){
    loaded=false;catalogue.setAttribute('aria-busy','true');notice.hidden=true;results.textContent='Loading collection…';catalogue.replaceChildren();
    try{const res=await fetch('/api/templates',{headers:{Accept:'application/json'},cache:'no-store'});if(!res.ok)throw Error('catalogue');const data=await res.json();if(!Array.isArray(data.templates))throw Error('catalogue');products=data.templates.filter(p=>p&&typeof p.id==='string'&&typeof p.title==='string'&&Number.isSafeInteger(p.price_paise)&&p.price_paise>0&&p.currency==='INR'&&safePath(p.preview_path));loaded=true;for(const id of [...cart])if(!products.some(p=>p.id===id))cart.delete(id);save();render();renderCart();}
    catch{results.textContent='Collection unavailable';showNotice('The collection could not be loaded. Please try again.',true);renderCart();}
    finally{catalogue.setAttribute('aria-busy','false');}
  }
  window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){cart.clear();for(const id of readCart())cart.add(id);if(loaded)render();renderCart();}});
  renderCart();load().then(()=>{if(new URLSearchParams(location.search).get('cart')==='1')openCart();});
})();
