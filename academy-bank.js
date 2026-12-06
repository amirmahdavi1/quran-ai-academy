(()=>{'use strict';const $=id=>document.getElementById(id),engine=AcademyLearning.create(localStorage);let cards=[],questions=[],current=null,session=[],generation=0;
let deadline=0, ticker, pendingLoad;
const clockFormat=new Intl.NumberFormat('fa-IR',{minimumIntegerDigits:2,useGrouping:false});

function stopTimer(){
  clearInterval(ticker);
  deadline=0;
}
function updateTimer(){
  const seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000));
  $('timer').textContent=clockFormat.format(Math.floor(seconds/60))+':'+clockFormat.format(seconds%60);
  if(!seconds){
    stopTimer();
    for(const input of $('quiz').querySelectorAll('input')) input.disabled=true;
    grade();
  }
}
document.addEventListener('visibilitychange',()=>{if(deadline)updateTimer()});
const clean=x=>x?.textContent.trim()||'';function readArray(src,name){let m=new RegExp('(?:\\bconst\\s+|,\\s*)'+name+'\\s*=\\s*\\[').exec(src);if(!m)return null;let start=m.index+m[0].length-1,depth=0,quote='',esc=false;for(let i=start;i<src.length;i++){let c=src[i];if(quote){if(esc)esc=false;else if(c==='\\')esc=true;else if(c===quote)quote='';continue}if(c==='"'||c==="'"){quote=c;continue}if(c==='[')depth++;if(c===']'&&!--depth){let raw=src.slice(start,i+1);try{return JSON.parse(raw)}catch(e){if(name!=='cards'&&name!=='qs')return null;return JSON.parse(raw.replace(/'((?:\\.|[^'\\])*)'/g,(_,t)=>JSON.stringify(t.replace(/\\'/g,"'"))))}}}return null}

function majmaMarkdown(raw,path,subject){const cards=[],bank=[],f={v:path};function addMarkdown(f,raw){f.body=raw;f.title=raw.split('\n')[0].replace(/^#\s*/,'');let sections=raw.split(/^##\s+/m);let cs=sections.find(x=>/^فلش/.test(x))||'';cs.split('\n').slice(1).forEach((l,i)=>{l=l.replace(/^\s*(?:[-*]\s*|[۰-۹0-9]+[.)،]?\s*)/,'');let m=l.match(/^(.+?[؟?])\s*(?:[—–:-]\s*)?(.+)$/);if(m)cards.push({id:f.v+':'+i,v:f.v,q:m[1],a:m[2]})});let ts=sections.find(x=>/^(?:بانک تست|آزمون|تست)/.test(x))||'';ts.split('\n').slice(1).forEach(l=>{let m=l.match(/^\s*[۰-۹0-9]+[.)،]?\s*(.*?)\s+الف[):.]?\s*(.*?)\s*[؛;]?\s+ب[):.]?\s*(.*?)\s*[؛;]?\s+ج[):.]?\s*(.*?)\s*[؛;]?\s+د[):.]?\s*(.*?)\s*[.،؛;]\s*(?:پاسخ\s*[:：]?\s*)?(الف|ب|ج|د)(?:\s*[؛;:.—–-]\s*(.*))?$/);if(m){let o=m.slice(2,6).map(x=>x.trim().replace(/[؛;]$/,''));let k=['الف','ب','ج','د'].indexOf(m[6]);if(o.every(Boolean)&&new Set(o).size===4)bank.push({v:f.v,q:m[1],o,k,e:m[7]||'کلید ثبت‌شده در منبع'})}})}
addMarkdown(f,raw);return {cards:cards.map(c=>({id:c.id,subject,front:c.q,back:c.a})),questions:bank.map((q,i)=>({id:path+':q'+i,subject,prompt:q.q,key:String(q.k),opts:q.o.map((text,i)=>({text,value:String(i)})),explanation:q.e}))}}
function majmaArrays(d,path,subject){const src=[...d.scripts].map(x=>x.textContent).join('\n');try{const a=readArray(src,'d')||readArray(src,'data')||readArray(src,'cards')||readArray(src,'items'),q=readArray(src,'qs');if(!a||!q)return null;return {cards:a.filter(x=>Array.isArray(x)&&typeof x[0]==='string'&&typeof x[1]==='string').map(([front,back,e],i)=>({id:path+':c'+i,subject,front,back:back+(e?' — '+e:'')})),questions:q.filter(x=>Array.isArray(x)&&Array.isArray(x[1])&&Number.isInteger(x[2])&&x[2]>=0&&x[2]<x[1].length).map(([prompt,o,k,explanation],i)=>({id:path+':q'+i,subject,prompt,key:String(k),opts:o.map((text,i)=>({text,value:String(i)})),explanation}))}}catch{return null}}
function itqanQuizKey(doc,path){
  const version=Number(path.match(/^itqan-v(\d+)\.html$/)?.[1]);
  // Versions 392–414 store the key in their own grading scripts.
  if(version>=392&&version<=403){
    const keys=readArray([...doc.scripts].map(script=>script.textContent).join('\n'),'keys')||[];
    return index=>Number.isInteger(keys[index])?String(keys[index]):undefined;
  }
  if(version===404||version===405)return index=>String(index%4);
  if(version>=406&&version<=414)return ()=> '0';
  return ()=>undefined;
}

function parseFieldsets(doc,path,subject){
  const legacyKey=itqanQuizKey(doc,path);
  const legacyMajma=/^majma-albayan-v(?:539|54\d|550)\.html$/.test(path);
  const majmaKeys=legacyMajma ? readArray([...doc.scripts].map(script=>script.textContent).join('\n'),'key')||[] : [];
  const selector=legacyMajma?'#quiz fieldset':/^itqan-v(?:39[2-9]|40[0-9]|41[0-4])\.html$/.test(path)
    ?'fieldset':'fieldset[data-key],fieldset[data-correct],fieldset[data-answer]';
  return [...doc.querySelectorAll(selector)].flatMap((field,i)=>{
    const legacyIndex=Number(field.querySelector('input[type=radio]')?.name.match(/^q(\d+)$/)?.[1]);
    const key=field.dataset.key??field.dataset.correct??field.dataset.answer??
      (Number.isInteger(majmaKeys[i])?String(majmaKeys[i]):undefined)??
      (Number.isInteger(legacyIndex)?legacyKey(legacyIndex):undefined);
    const opts=[...field.querySelectorAll('label')].flatMap(label=>{
      const input=label.querySelector('input[type=radio]');
      const text=clean(label);
      return input&&text?[{value:input.value,text}]:[];
    });
    const prompt=clean(field.querySelector('legend'));
    if(!prompt||opts.length<2||opts.filter(option=>option.value===key).length!==1)return [];
    const feedback=field.querySelector('details,.feedback')?.cloneNode(true);
    feedback?.querySelector('summary')?.remove();
    return [{id:path+':q'+i,subject,prompt,key,opts,explanation:clean(feedback)}];
  });
}

function shuffle(rows){
  const items=[...rows];
  for(let i=items.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [items[i],items[j]]=[items[j],items[i]];
  }
  return items;
}

function parse(html,path,subject){if(path.startsWith('docs/itqan/')){
  const id=path.split('/').at(-1).replace(/\.md$/,'');
  const data=window.parseItqanPackage(html,id);
  return {
    cards:data.cards.map(card=>({...card,subject})),
    questions:data.questions.map(question=>({
      id:question.id,subject,prompt:question.front,key:String(question.key),
      opts:question.options.map((text,i)=>({text,value:String(i)})),explanation:question.explanation,
    })),
  };
}
if(path.endsWith('.md'))return majmaMarkdown(html,path,subject);const d=new DOMParser().parseFromString(html,'text/html');if(/^majma-v\d+\.html$/.test(path)){const result=majmaArrays(d,path,subject);if(result)return result}const cards=[...d.querySelectorAll('details')].filter(x=>!x.closest('fieldset,form')&&x.querySelector('summary')).map((x,i)=>{const front=clean(x.querySelector('summary'));const y=x.cloneNode(true);y.querySelector('summary').remove();return {id:path+':c'+i,front,back:clean(y),subject}}).filter(x=>x.front&&x.back&&!/پاسخ تشریحی/.test(x.front));if(path==='quran-history-ramyar-v508.html'){
  const questions=[...d.querySelectorAll('fieldset')].flatMap(x=>{
    const explanation=clean(x.querySelector('details p'));
    const option=explanation.match(/گزینه\s*([۱-۴1-4])/);
    const opts=[...x.querySelectorAll('label')].map(l=>({value:l.querySelector('input')?.value,text:clean(l)}));
    if(!option||opts.length!==4||!x.querySelector('input')?.name)return [];
    const key=String((option[1].charCodeAt(0)&15)-1);
    return [{id:x.querySelector('input').name,subject,prompt:clean(x.querySelector('legend')),key,opts,explanation}];
  });
  return {cards,questions};
}
return {cards,questions:parseFieldsets(d,path,subject)};}
function weakness(){const ids=new Map(),sources=new Map(),cut=Date.now()-30*86400000;for(const a of engine.state().attempts){if(a.subject!==$('subject').value||a.at<cut)continue;for(const m of a.missed||[]){const k=m.source+'|'+m.id;ids.set(k,(ids.get(k)||0)+1);sources.set(m.source,(sources.get(m.source)||0)+1)}}return {ids,sources};}
function chooseQuestions(){const mode=$('quiz-mode').value,w=weakness(),key=q=>q.source+'|'+q.id;if(mode==='missed')return shuffle(questions.filter(q=>w.ids.has(key(q)))).slice(0,20);if(mode==='adaptive'){const ranked=shuffle(questions).sort((a,b)=>(w.ids.get(key(b))||0)*5+(w.sources.get(b.source)||0)-(w.ids.get(key(a))||0)*5-(w.sources.get(a.source)||0));const priority=ranked.filter(q=>w.sources.has(q.source)).slice(0,12);return [...priority,...shuffle(questions.filter(q=>!priority.includes(q))).slice(0,20-priority.length)];}return shuffle(questions).slice(0,20);}
$('card-mode').onchange=next;
function next(){const saved={...engine.importedItqanCards(),...engine.state().cards},now=Date.now();const w=weakness(),pool=$('card-mode').value==='weak'?cards.filter(c=>w.sources.has(c.source)):cards;const due=pool.filter(c=>saved[c.subject+':'+c.id]?.due<=now),fresh=pool.filter(c=>!saved[c.subject+':'+c.id]);current=due[0]||fresh[0];$('review-schedule').textContent=due.length+' کارت موعددار · '+fresh.length+' کارت جدید · '+(pool.length-due.length-fresh.length)+' کارت برای آینده';$('front').textContent=current?.front||'مرور موعددار یا کارت جدید موجود نیست';$('back').textContent=current?.back||'';$('back').hidden=true;$('card-source').hidden=true;$('reveal').disabled=!current;$('good').disabled=$('again').disabled=true}async function load(){const token=++generation,subject=$('subject').value;
pendingLoad?.abort();
const controller=new AbortController();
pendingLoad=controller;
stopTimer();
$('timer').hidden=true;
$('analysis').replaceChildren();
$('duration').disabled=false;
cards=[];questions=[];session=[];current=null;$('front').textContent='در حال بارگذاری';$('back').hidden=true;$('card-source').hidden=true;$('reveal').disabled=$('good').disabled=$('again').disabled=true;$('quiz').replaceChildren();$('grade').disabled=true;$('start').disabled=true;$('status').textContent='در حال بارگذاری';let failures=0;const sources=AcademyBankSources.filter(x=>x.subject===subject&&(!$('source').value||x.path===$('source').value));for(let i=0;i<sources.length;i+=4){const results=await Promise.all(sources.slice(i,i+4).map(async s=>{try{const r=await fetch(s.path,{signal:controller.signal});if(!r.ok)throw Error(r.status);const html=await r.text();if(!html.trim())throw Error('Empty source');const parsed=parse(html,s.path,s.subject);if(!parsed.cards.length&&!parsed.questions.length)throw Error('No supported learning items');for(const item of [...parsed.cards,...parsed.questions])item.source=s.path;return parsed}catch{return null}}));if(token!==generation)return;for(const r of results){if(!r){failures++;continue}cards.push(...r.cards);questions.push(...r.questions)}if(!current&&cards.length)next()}$('status').textContent=cards.length+' کارت، '+questions.length+' تست؛ '+failures+' فایل ناموفق';$('start').disabled=!questions.length;next()}$('reveal').onclick=()=>{if(current){$('back').hidden=false;$('card-source').href=current.source;$('card-source').hidden=false;$('good').disabled=$('again').disabled=false}};for(const [id,known] of [['good',true],['again',false]])$(id).onclick=()=>{try{if(current){engine.review(current.subject,current.id,known);next()}}catch(e){$('status').textContent=e.message}};$('start').onclick=()=>{
  if(session.length)return;
  const selected=chooseQuestions();if(!selected.length){$('status').textContent='برای این حالت سؤال قابل مرور موجود نیست.';return;}
  $('quiz-mode').disabled=true;
  $('start').disabled=true;
  $('duration').disabled=true;
  $('subject').disabled=$('source').disabled=true;
  $('analysis').replaceChildren();
  session=selected;$('quiz').replaceChildren();session.forEach((q,i)=>{const f=document.createElement('fieldset'),l=document.createElement('legend');l.textContent=q.prompt;f.append(l);shuffle(q.opts).forEach(o=>{const label=document.createElement('label'),r=document.createElement('input');r.type='radio';r.name='q'+i;r.value=o.value;label.append(r,document.createTextNode(o.text));f.append(label)});$('quiz').append(f)});$('grade').disabled=!session.length;
  $('timer').hidden=false;
  deadline=Date.now()+Number($('duration').value)*60000;
  ticker=setInterval(updateTimer,250);
  updateTimer();
};
function grade(){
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
    const missed=results.filter(({question,value})=>value!==question.key)
      .map(({question,value})=>({id:question.id,source:question.source,blank:value===undefined}));
    attempt=engine.attempt(session[0].subject,correct,wrong,blank,missed);
  }catch{
    $('status').textContent='ثبت ناموفق بود. دوباره تصحیح و ثبت نمره را بزنید.';
    return;
  }

  stopTimer();
  const weak=new Map();
  for(const {question,fieldset,value} of results){
    for(const input of fieldset.querySelectorAll('input'))input.disabled=true;
    const answer=question.opts.find(option=>option.value===question.key);
    const feedback=document.createElement('p');
    feedback.textContent=(value===question.key?'درست · ':value===undefined?'بی‌پاسخ · ':'نادرست · ')+'پاسخ: '+answer.text+(question.explanation?' — '+question.explanation:'');
    const source=document.createElement('a');
    source.href=question.source;
    source.textContent='منبع سؤال ←';
    fieldset.append(feedback,source);
    if(value!==question.key) weak.set(question.source,(weak.get(question.source)||0)+1);
  }
  $('status').textContent='درصد: '+attempt.percent.toFixed(1);
  const analysis=$('analysis');
  const summary=document.createElement('p');
  summary.textContent='درست: '+correct+' · نادرست: '+wrong+' · بی‌پاسخ: '+blank;
  analysis.append(summary);
  if(weak.size){
    const heading=document.createElement('h3');
    heading.textContent='منابع پیشنهادی برای مرور';
    const list=document.createElement('ul');
    for(const [path,count] of [...weak].sort((a,b)=>b[1]-a[1])){
      const item=document.createElement('li'),source=document.createElement('a');
      source.href=path;
      const example=results.find(result=>result.question.source===path&&result.value!==result.question.key);
      source.textContent=count+' سؤال نیازمند مرور · '+example.question.prompt;
      item.append(source);
      list.append(item);
    }
    analysis.append(heading,list);
  }
  session=[];
  $('quiz-mode').disabled=false;
  next();
  $('grade').disabled=true;
  $('subject').disabled=$('source').disabled=false;
  $('duration').disabled=false;
  $('start').disabled=false;
  $('timer').hidden=true;
}
$('grade').onclick=grade;
const subjectSelect=$('subject');
const requestedSubject=new URLSearchParams(location.search).get('subject');
if ([...subjectSelect.options].some(option=>option.value===requestedSubject)) {
  subjectSelect.value=requestedSubject;
}
const sourceSelect=$('source');
function setSources(catalog){
  const titles=new Map(catalog.map(item=>[item.path,item.book+' · '+item.title]));
  const paths=AcademyBankSources.filter(item=>item.subject===subjectSelect.value);
  sourceSelect.replaceChildren(new Option('همهٔ منابع این درس',''),
    ...paths.map(item=>new Option(titles.get(item.path)||item.path,item.path)));
}
const catalogReady=fetch('study-catalog.json').then(response=>response.ok?response.json():[]).catch(()=>[]);
let catalog=[];
setSources(catalog);
catalogReady.then(items=>{
  catalog=items;
  const selected=sourceSelect.value;
  setSources(catalog);
  sourceSelect.value=selected;
});
const requestedSource=new URLSearchParams(location.search).get('source');
if([...sourceSelect.options].some(option=>option.value===requestedSource))sourceSelect.value=requestedSource;
subjectSelect.onchange=()=>{
  setSources(catalog);
  load();
};
sourceSelect.onchange=load;
load();
})();