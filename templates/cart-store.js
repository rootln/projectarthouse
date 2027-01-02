(() => {
  'use strict';
  const KEY='arthouse.catalogue.cart.v3',LEGACY='arthouse.catalogue.cart.v2',OLDEST='arthouse.catalogue.cart.v1';
  const valid=id=>typeof id==='string'&&/^[-a-z0-9]{3,80}$/.test(id);
  function parse(raw){const entries=JSON.parse(raw||'[]');const m=new Map();if(Array.isArray(entries))for(const x of entries.slice(0,100)){const id=typeof x==='string'?x:x?.id;if(valid(id))m.set(id,valid(x?.addon_id)?x.addon_id:(x?.extended===true?'hosting-15':null));}return m;}
  function read(){try{return parse(localStorage.getItem(KEY)??localStorage.getItem(LEGACY)??localStorage.getItem(OLDEST));}catch{return new Map();}}
  function save(cart){try{localStorage.setItem(KEY,JSON.stringify([...cart].map(([id,addon])=>({id,addon_id:valid(addon)?addon:null}))));return true;}catch{return false;}}
  function offers(value,legacy){const source=Array.isArray(value)?value:(legacy?[{...legacy,id:'hosting-15'}]:[]);const seen=new Set();return source.filter(x=>x&&valid(x.id)&&x.currency==='INR'&&Number.isSafeInteger(x.price_paise)&&x.price_paise>0&&Number.isSafeInteger(x.days)&&x.days>0&&!seen.has(x.id)&&seen.add(x.id)).sort((a,b)=>a.days-b.days);}
  function eligible(p,add){return Array.isArray(add)&&add.length>0&&Number.isSafeInteger(p.hosting_days)&&p.hosting_days>0;}
  function selected(p,id,add){return eligible(p,add)?add.find(x=>x.id===id)||null:null;}
  function totals(p,id,add){const a=selected(p,id,add);return {price:p.price_paise+(a?.price_paise||0),days:Number.isSafeInteger(p.hosting_days)?p.hosting_days+(a?.days||0):null,addon:a};}
  function matches(key){return key===KEY||key===LEGACY||key===OLDEST||key===null;}
  window.ArthouseCart=Object.freeze({KEY,LEGACY,OLDEST,read,save,offers,eligible,selected,totals,matches});
})();
