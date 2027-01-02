// Stable identifiers are independent of the display names chosen by customers.
export const ritualOptions=[
 ['sagan','Sagan / Shagun','pre','10:00','sagan'],
 ['engagement','Engagement / Roka','pre','11:00',''],
 ['mehendi','Mehendi','pre','12:00',''],
 ['haldi','Haldi','pre','14:00','haldi'],
 ['sangeet','Sangeet','pre','17:30','sangeet'],
 ['milni','Milni','wedding','08:30',''],
 ['anand','Anand Karaj','wedding','09:30','anand'],
 ['baraat','Baraat','wedding','11:00',''],
 ['jaimala','Jaimala / Varmala','wedding','12:00',''],
 ['phere','Vivah / Saat Phere','wedding','14:00','phere'],
 ['doli','Bidai / Doli','wedding','18:00','doli'],
 ['reception','Reception','wedding','19:00',''],
 ['custom1','Custom ritual','wedding','15:00',''],
 ['custom2','Another custom ritual','wedding','16:00','']
].map(([id,title,day,time,art])=>({id,title,day,time,art}));
export const legacyIds=['sagan','haldi','sangeet','anand','phere','doli'];
export const defaultRituals=()=>ritualOptions.filter(r=>legacyIds.includes(r.id)).map(({id,day,time,title})=>({id,day,time,title}));
export const weddingTitle='Sikh + Hindu Wedding';
