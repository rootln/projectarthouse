(() => {
  'use strict';
  if(new URLSearchParams(location.search).get('catalogue-preview')!=='hover')return;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  document.documentElement.classList.add('catalogue-hover');
  // The hover film is a real, non-interactive invitation in its own frame.
  // Native media is forcibly muted; the birthday sound engine is disabled at source.
  function mute(media){if(media instanceof HTMLMediaElement){media.defaultMuted=true;media.muted=true;media.volume=0;}}
  document.querySelectorAll('audio,video').forEach(mute);
  document.addEventListener('play',e=>mute(e.target),true);
  document.addEventListener('volumechange',e=>{if(e.target instanceof HTMLMediaElement&&(!e.target.muted||e.target.volume!==0))mute(e.target);},true);
  for(const id of ['sound','btn-sound']){const el=document.getElementById(id);if(el)el.style.setProperty('display','none','important');}
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const click=id=>document.getElementById(id)?.click();
  async function wedding(){
    // Wait for the original invitation's art and opening scene to be ready.
    for(let i=0;i<60&&!document.body.classList.contains('ready');i++)await wait(100);
    await wait(300);click('unseal');
    await wait(4200);
    if(document.body.classList.contains('opened'))document.getElementById('invite')?.scrollIntoView({behavior:'smooth',block:'start'});
    await wait(4100);
    document.getElementById('union')?.scrollIntoView({behavior:'smooth',block:'start'});
  }
  async function birthday(){
    await wait(750);click('btn-begin');await wait(1250);click('gift-btn');await wait(2700);
    const next=document.querySelector('#gift [data-go="next"]');if(next&&!next.disabled)next.click();
  }
  if(document.getElementById('unseal'))wedding();else if(document.getElementById('btn-begin'))birthday();
})();
