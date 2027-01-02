(() => {
  'use strict';
  const store=window.ArthouseCart;
  const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n/100);
  const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
  let picker=null;
  function openPicker(p,offers,chosen,confirm,editing=false){
    if(picker?.open)return;
    let selected=store.selected(p,chosen,offers)?.id||null;
    const dlg=node('dialog','hosting-picker');picker=dlg;dlg.setAttribute('aria-labelledby','hosting-picker-title');
    const head=node('div','picker-head'),title=node('h2','',editing?'Change hosting':'Customize your order');title.id='hosting-picker-title';
    const close=node('button','picker-close','×');close.type='button';close.setAttribute('aria-label','Close');close.addEventListener('click',()=>dlg.close());
    head.append(title,close);
    const body=node('div','picker-body');
    body.append(node('p','picker-product',p.title),node('h3','','Hosting add-ons'),node('p','picker-caption','Choose one optional extension, or keep your standard hosting.'));
    const options=node('div','picker-options');options.setAttribute('role','radiogroup');options.setAttribute('aria-label','Hosting add-ons');
    const footer=node('div','picker-footer'),total=node('div','picker-total'),amount=node('strong','',''),days=node('span','','');
    total.append(days,amount);const apply=node('button','picker-apply','');apply.type='button';footer.append(total,apply);
    function update(){const t=store.totals(p,selected,offers);days.textContent=t.days?t.days+' days total hosting':'Total';amount.textContent=money(t.price);apply.textContent=(editing?'Save add-on':'Add to cart')+' · '+money(t.price);}
    function row(id,label,detail,price){const lab=node('label','picker-option'),input=node('input');input.type='radio';input.name='hosting-choice';input.value=id||'';input.checked=selected===id;const copy=node('span','picker-option-copy');copy.append(node('strong','',label),node('small','',detail));lab.append(input,copy,node('strong','picker-price',price));input.addEventListener('change',()=>{if(input.checked){selected=id;update();}});options.append(lab);}
    row(null,'Standard hosting',p.hosting_days?p.hosting_days+' days included':'Base invitation','Included');
    if(store.eligible(p,offers))for(const a of offers)row(a.id,'+'+a.days+' days hosting',(p.hosting_days+a.days)+' days total','+'+money(a.price_paise));
    body.append(options);dlg.append(head,body,footer);document.body.append(dlg);
    dlg.addEventListener('close',()=>{dlg.remove();if(picker===dlg)picker=null;});
    apply.addEventListener('click',()=>{dlg.close();confirm(selected);});
    update();dlg.showModal();
  }
  function bump(target){if(!target||reduced())return;target.classList.remove('cart-bump');void target.offsetWidth;target.classList.add('cart-bump');setTimeout(()=>target.classList.remove('cart-bump'),600);}
  function fly(source,target,p,done){
    if(!source||!target||reduced()||typeof Element==='undefined'||!Element.prototype.animate){done();bump(target);return;}
    const a=source.getBoundingClientRect(),b=target.getBoundingClientRect();
    if(!a.width||!a.height||!b.width){done();bump(target);return;}
    const chip=node('div','cart-fly');const url=p.thumbnail_path;
    if(typeof url==='string'&&url.startsWith('/templates/')&&!url.startsWith('//')){const img=node('img');img.src=url;img.alt='';chip.append(img);}else{chip.append(node('span','',p.category==='birthday'?'♡':p.title));}
    const width=Math.min(160,Math.max(65,a.width*.5)),height=Math.min(120,Math.max(58,width*.75)),x=a.left+a.width/2-width/2,y=a.top+a.height/2-height/2;
    Object.assign(chip.style,{left:x+'px',top:y+'px',width:width+'px',height:height+'px'});document.body.append(chip);
    const dx=b.left+b.width/2-x-width/2,dy=b.top+b.height/2-y-height/2;
    let finished=false;const finish=()=>{if(finished)return;finished=true;chip.remove();done();bump(target);};
    try{const anim=chip.animate([{transform:'translate(0,0) scale(1)',opacity:1},{transform:'translate('+dx*.32+'px,'+(dy*.22-28)+'px) scale(.84)',opacity:1,offset:.30},{transform:'translate('+dx+'px,'+dy+'px) scale(.12)',opacity:0}],{duration:620,easing:'cubic-bezier(.3,.75,.25,1)',fill:'both'});anim.addEventListener('finish',finish,{once:true});anim.addEventListener('cancel',finish,{once:true});setTimeout(finish,750);}catch{finish();}
  }
  window.ArthouseCartUI=Object.freeze({openPicker,fly});
})();
