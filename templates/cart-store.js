(() => {
  'use strict';
  const KEY='arthouse.catalogue.cart.v2',LEGACY='arthouse.catalogue.cart.v1';
  function parse(raw){const entries=JSON.parse(raw||'[]');const m=new Map();if(Array.isArray(entries))for(const x of entries.slice(0,100)){const id=typeof x==='string'?x:x?.id;if(typeof id==='string'&&/^[-a-z0-9]{3,80}$/.test(id))m.set(id,typeof x==='object'&&x?.extended===true);}return m;}
  function read(){try{return parse(localStorage.getItem(KEY)??localStorage.getItem(LEGACY));}catch{return new Map();}}
  function save(cart){try{localStorage.setItem(KEY,JSON.stringify([...cart].map(([id,extended])=>({id,extended:extended===true}))));return true;}catch{return false;}}
  function offer(value){return value&&value.currency==='INR'&&Number.isSafeInteger(value.price_paise)&&value.price_paise>0&&Number.isSafeInteger(value.days)&&value.days>0?value:null;}
  function eligible(p,add){return !!add&&Number.isSafeInteger(p.hosting_days)&&p.hosting_days>0;}
  function totals(p,extended,add){const use=extended===true&&eligible(p,add);return {price:p.price_paise+(use?add.price_paise:0),days:Number.isSafeInteger(p.hosting_days)?p.hosting_days+(use?add.days:0):null};}
  window.ArthouseCart=Object.freeze({KEY,LEGACY,read,save,offer,eligible,totals});
})();
