/* Quran AI Academy: existing Hojjati question-bank adapter. */
window.QAAHojjati = {
 async load() {
  const packs=Array.from({length:46},(_,i)=>String(i+1).padStart(3,'0'));
  const rows=[], errors=[]; let cursor=0;
  const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
  async function worker(){
   while(cursor<packs.length){
    const n=packs[cursor++], file='hojjati-history-hqt-'+n+'.html';
    try{
     const res=await fetch(file); if(!res.ok)throw Error('HTTP '+res.status);
     const doc=new DOMParser().parseFromString(await res.text(),'text/html');
     let count=0;
     doc.querySelectorAll('fieldset[data-answer]').forEach((f,i)=>{
      const opts=[...f.querySelectorAll('input[type=radio]')];
      const c=opts.findIndex(x=>x.value===f.dataset.answer);
      const q=clean(f.querySelector('legend')?.textContent).replace(/^\d+\.\s*/,'');
      const a=opts.map(x=>clean(x.closest('label')?.textContent));
      const detail=f.querySelector('details')?.cloneNode(true);detail?.querySelector('summary')?.remove();
      const e=clean(detail?.textContent);
      if(q&&a.length===4&&a.every(Boolean)&&c>=0&&e){rows.push({id:'hqt-'+n+'-q'+(i+1),s:'historyq',q,a,c,e:e+' | حجتی HQT-'+n});count++;}
     });
     if(!count)throw Error('No valid questions');
    }catch(e){errors.push({file,error:String(e)});}
   }
  }
  await Promise.all(Array.from({length:4},worker));
  rows.sort((a,b)=>a.id.localeCompare(b.id,undefined,{numeric:true}));
  return {rows,errors};
 }
};
