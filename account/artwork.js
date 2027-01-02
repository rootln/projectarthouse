(() => {
  'use strict';
  const images = [
    ['invitation-unknown.webp','44%'],
    ['renaissance-tea-party.webp','38%'],
    ['digital-whimsy.webp','38%'],
    ['palace-garden.webp','56%'],
    ['regal-peacock.webp','48%'],
    ['love-letter.webp','45%']
  ];
  const layers=[document.getElementById('artwork-a'),document.getElementById('artwork-b')];
  const button=document.getElementById('next-artwork');
  let current=-1, active=1, loading=false, failures=new Set();
  let last=-1;
  try{last=Number(sessionStorage.getItem('arthouse-artwork')??-1);}catch{}
  function pick(exclude){const pool=images.map((_,i)=>i).filter(i=>i!==exclude&&!failures.has(i));return pool.length?pool[Math.floor(Math.random()*pool.length)]:-1;}
  async function show(){
    if(loading)return;
    const next=pick(current<0?last:current);if(next<0)return;
    loading=true;button.disabled=true;
    const target=layers[1-active], [file,focal]=images[next];
    target.style.objectPosition='50% '+focal;
    target.src='/account/artwork/'+file;
    try{await target.decode();}catch{
      failures.add(next);loading=false;button.disabled=false;return show();
    }
    target.classList.add('is-visible');layers[active].classList.remove('is-visible');
    active=1-active;current=next;
    try{sessionStorage.setItem('arthouse-artwork',String(current));}catch{}
    loading=false;button.disabled=false;
  }
  button.addEventListener('click',show);
  show();
})();
