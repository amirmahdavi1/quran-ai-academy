(()=>{'use strict';const $=id=>document.getElementById(id),engine=AcademyLearning.create(localStorage);let cards=[],questions=[],current=null,session=[],generation=0;const clean=x=>x?.textContent.trim()||'';function parse(html,path,subject){const d=new DOMParser().parseFromString(html,'text/html');const cards=[...d.querySelectorAll('details')].filter(x=>!x.closest('fieldset,form')&&x.querySelector('summary')).map((x,i)=>{const front=clean(x.querySelector('summary'));const y=x.cloneNode(true);y.querySelector('summary').remove();return {id:path+':c'+i,front,back:clean(y),subject}}).filter(x=>x.front&&x.back&&!/پاسخ تشریحی/.test(x.front));const questions=[...d.querySelectorAll('fieldset[data-key],fieldset[data-correct]')].map((x,i)=>({id:path+':q'+i,subject,prompt:clean(x.querySelector('legend')),key:x.dataset.key??x.dataset.correct,opts:[...x.querySelectorAll('label')].map(l=>({value:l.querySelector('input[type=radio]')?.value,text:clean(l)})).filter(o=>o.value!==undefined),explanation:clean(x.querySelector('details,.feedback'))})).filter(q=>q.prompt&&q.opts.length>=2&&q.opts.filter(o=>o.value===q.key).length===1);return {cards,questions}}function next(){const saved=engine.state().cards,now=Date.now();current=cards.find(c=>saved[c.subject+':'+c.id]?.due<=now)||cards.find(c=>!saved[c.subject+':'+c.id]);$('front').textContent=current?.front||'مرور موعددار یا کارت جدید موجود نیست';$('back').textContent=current?.back||'';$('back').hidden=true;$('reveal').disabled=!current;$('good').disabled=$('again').disabled=true}async function load(){const token=++generation,subject=$('subject').value;cards=[];questions=[];session=[];current=null;$('front').textContent='در حال بارگذاری';$('back').hidden=true;$('reveal').disabled=$('good').disabled=$('again').disabled=true;$('quiz').replaceChildren();$('grade').disabled=true;$('start').disabled=true;$('status').textContent='در حال بارگذاری';let failures=0;const sources=AcademyBankSources.filter(x=>x.subject===subject);for(let i=0;i<sources.length;i+=4){const results=await Promise.all(sources.slice(i,i+4).map(async s=>{try{const r=await fetch(s.path);if(!r.ok)throw Error(r.status);const html=await r.text();if(!html.trim())throw Error('Empty source');const parsed=parse(html,s.path,s.subject);if(!parsed.cards.length&&!parsed.questions.length)throw Error('No supported learning items');return parsed}catch{return null}}));if(token!==generation)return;for(const r of results){if(!r){failures++;continue}cards.push(...r.cards);questions.push(...r.questions)}}$('status').textContent=cards.length+' کارت، '+questions.length+' تست؛ '+failures+' فایل ناموفق';$('start').disabled=!questions.length;next()}$('reveal').onclick=()=>{if(current){$('back').hidden=false;$('good').disabled=$('again').disabled=false}};for(const [id,known] of [['good',true],['again',false]])$(id).onclick=()=>{try{if(current){engine.review(current.subject,current.id,known);next()}}catch(e){$('status').textContent=e.message}};$('start').onclick=()=>{session=questions.slice();for(let i=session.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[session[i],session[j]]=[session[j],session[i]]}session=session.slice(0,20);$('quiz').replaceChildren();session.forEach((q,i)=>{const f=document.createElement('fieldset'),l=document.createElement('legend');l.textContent=q.prompt;f.append(l);q.opts.forEach(o=>{const label=document.createElement('label'),r=document.createElement('input');r.type='radio';r.name='q'+i;r.value=o.value;label.append(r,document.createTextNode(o.text));f.append(label)});$('quiz').append(f)});$('grade').disabled=!session.length};$('grade').onclick=()=>{
  if(!session.length)return;

  const quiz=$('quiz');
  const results=session.map((question,index)=>{
    const fieldset=quiz.children[index];
    const selected=fieldset.querySelector('input:checked');
    return {question,fieldset,value:selected?.value};
  });
  let correct=0,wrong=0,blank=0;
  for(const {question,value} of results){
    if(value===undefined)blank++;
    else if(value===question.key)correct++;
    else wrong++;
  }

  let attempt;
  try{
    attempt=engine.attempt(session[0].subject,correct,wrong,blank);
  }catch{
    $('status').textContent='ثبت ناموفق بود. دوباره تصحیح و ثبت نمره را بزنید.';
    return;
  }

  for(const {question,fieldset} of results){
    for(const input of fieldset.querySelectorAll('input'))input.disabled=true;
    const answer=question.opts.find(option=>option.value===question.key);
    const feedback=document.createElement('p');
    feedback.textContent='پاسخ: '+answer.text+(question.explanation?' — '+question.explanation:'');
    fieldset.append(feedback);
  }
  $('status').textContent='درصد: '+attempt.percent.toFixed(1);
  session=[];
  $('grade').disabled=true;
};
const subjectSelect=$('subject');
const requestedSubject=new URLSearchParams(location.search).get('subject');
if ([...subjectSelect.options].some(option=>option.value===requestedSubject)) {
  subjectSelect.value=requestedSubject;
}
subjectSelect.onchange=load;
load();
})();