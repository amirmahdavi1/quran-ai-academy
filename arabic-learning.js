function arabicScore(right,wrong,total){return total?Math.round(1000*(right-wrong/3)/total)/10:null}
function arabicDerive(events,now){
 const cards=Object.create(null), attempts=[],reviews=[];
 const ordered=events.filter(e=>e&&Number.isFinite(e.at)&&e.at<=now).sort((a,b)=>a.at-b.at||String(a.uid||"").localeCompare(String(b.uid||"")));
 for(const e of ordered){
  if(e.type==="quiz"&&Number.isInteger(e.total)&&e.total>0&&[e.right,e.wrong,e.blank].every(x=>Number.isInteger(x)&&x>=0)&&e.right+e.wrong+e.blank===e.total){
   attempts.push(e);
   for(const id of new Set(Array.isArray(e.missed)?e.missed:[])){if(typeof id==="string"&&id.startsWith(e.pkg+":")){const prev=cards[id]||{ratings:0};cards[id]={...prev,level:0,due:e.at,last:e.at,missed:true}}}
  }else if(e.type==="review"&&typeof e.card==="string"&&e.card.startsWith(e.pkg+":")&&typeof e.good==="boolean"){
   const prev=cards[e.card]||{level:0,ratings:0};const level=e.good?Math.min(5,(prev.level||0)+1):0;cards[e.card]={level,ratings:(prev.ratings||0)+1,last:e.at,due:e.at+(e.good?[0,1,3,7,14,30][level]*86400000:600000),missed:!e.good};reviews.push(e);
  }
 }
 return {cards,attempts,reviews,due:Object.keys(cards).filter(id=>cards[id].due<=now).length};
}
function arabicPeriod(state,now,days){
 const d=new Date(now);d.setHours(0,0,0,0);d.setDate(d.getDate()-(days-1));const start=d.getTime();
 const a=state.attempts.filter(e=>e.at>=start&&e.at<=now),r=state.reviews.filter(e=>e.at>=start&&e.at<=now);
 const sum=a.reduce((s,e)=>({right:s.right+e.right,wrong:s.wrong+e.wrong,blank:s.blank+e.blank,total:s.total+e.total}),{right:0,wrong:0,blank:0,total:0});
 return {...sum,score:arabicScore(sum.right,sum.wrong,sum.total),attempts:a.length,reviews:r.length,known:r.filter(x=>x.good).length}
}
function arabicQueue(catalog,state,now,pkg,mode){
 const rows=catalog.filter(c=>(!pkg||c.pkg===pkg)&&(c.kind==="card"||state.cards[c.id]));
 const due=rows.filter(c=>state.cards[c.id]&&state.cards[c.id].due<=now).sort((a,b)=>state.cards[a.id].due-state.cards[b.id].due||a.id.localeCompare(b.id));
 const fresh=rows.filter(c=>!state.cards[c.id]&&c.kind==="card");
 return mode==="due"?due:mode==="new"?fresh:due.concat(fresh)
}

(function(){
"use strict";
const tag=document.currentScript;if(!tag)return;
const mode=tag.dataset.arabicMode, pkg=tag.dataset.package;
const PREFIX="quran-arabic-event-v1:", READ="quran-academy-arabic-hub-read-v1";
const ALL=[...Array.from({length:6},(_,i)=>"SARF-"+String(i+1).padStart(3,"0")),...Array.from({length:12},(_,i)=>"COMP-"+String(i+1).padStart(3,"0")),...Array.from({length:3},(_,i)=>"AR-"+String(i+1).padStart(3,"0")),"VOC-001"];
const catalog=Array.isArray(window.ArabicCatalog)?window.ArabicCatalog:[];
let storageOK=true, memory=[];
const fa=n=>Number(n).toLocaleString("fa-IR");
const pct=n=>n===null?"—":fa(n)+"٪";
const node=(name,txt)=>{const x=document.createElement(name);if(txt!==undefined)x.textContent=txt;return x};
const clear=x=>{while(x.firstChild)x.removeChild(x.firstChild)};
const decode=s=>{const x=document.createElement("textarea");x.innerHTML=s;return x.value};
function readEvents(){
 const rows=new Map(memory.map(x=>[x.uid,x]));
 try{for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(!key||!key.startsWith(PREFIX))continue;try{const e=JSON.parse(localStorage.getItem(key));if(e&&e.uid&&ALL.includes(e.pkg))rows.set(e.uid,e)}catch(err){}}}catch(err){storageOK=false}
 return [...rows.values()]
}
function snapshot(){return arabicDerive(readEvents(),Date.now())}
function append(e){
 e={...e,at:Date.now(),uid:Date.now()+"-"+(window.crypto&&typeof window.crypto.randomUUID==="function"?window.crypto.randomUUID():Math.random().toString(36).slice(2))};memory.push(e);
 try{localStorage.setItem(PREFIX+e.uid,JSON.stringify(e))}catch(err){storageOK=false}
 document.dispatchEvent(new Event("arabic-learning-update"));return storageOK
}
function readMarks(){try{const a=JSON.parse(localStorage.getItem(READ)||"[]");return Array.isArray(a)?new Set(a.filter(x=>ALL.includes(x))):new Set()}catch(e){storageOK=false;return new Set()}}
function rating(card,good){return append({type:"review",pkg:card.split(":")[0],card,good})}
function button(text,fn){const b=node("button",text);b.type="button";b.addEventListener("click",fn);return b}
function warning(){return storageOK?"داده‌ها محلی و مربوط به همین مرورگر هستند؛ همگام‌سازی حساب فعال نیست.":"ذخیره محلی در دسترس نیست؛ داده‌های همین صفحه ممکن است بعد از خروج از بین بروند."}
function listen(fn){window.addEventListener("storage",e=>{if(e.key===null||e.key===READ||e.key.startsWith(PREFIX))fn()});window.addEventListener("focus",fn);document.addEventListener("arabic-learning-update",fn)}
function lesson(){
 const mapping=(tag.dataset.reviewMap||"").split(",");
 const form=document.querySelector("form:has(fieldset[data-key])")||document.getElementById("test")||document.getElementById("quiz");
 const details=[...document.querySelectorAll("details")].filter(d=>d.querySelector("summary")?.textContent.trim().startsWith("فلش‌کارت:"));
 const top=node("p");const home=node("a","پیشخوان عربی و مرور هوشمند");home.href="arabic-hub.html#learning";top.append(home);document.body.insertBefore(top,document.body.firstChild);
 const statuses=[];details.forEach((d,i)=>{
  const id=pkg+":c"+(i+1),row=node("div"),status=node("small");row.style.cssText="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0";
  row.append(button("بلدم",()=>rating(id,true)),button("نیاز به مرور",()=>rating(id,false)),status);d.append(row);statuses.push([id,status])
 });
 const msg=node("p");msg.setAttribute("aria-live","polite");
 if(form){form.after(msg);let last=0;form.addEventListener("submit",()=>{
  const fields=[...form.querySelectorAll("fieldset[data-key]")];if(fields.length!==mapping.length||!fields.length){msg.textContent="ثبت مرکزی انجام نشد: ساختار آزمون نامعتبر است.";return}
  const now=Date.now();if(now-last<800)return;last=now;
  let right=0,wrong=0,blank=0;const missed=[];fields.forEach((f,i)=>{const checked=f.querySelector("input[type=radio]:checked");if(!checked){blank++;missed.push(mapping[i])}else if(checked.value===f.dataset.key)right++;else{wrong++;missed.push(mapping[i])}});
  const saved=append({type:"quiz",pkg,right,wrong,blank,total:fields.length,missed:[...new Set(missed)]});
  msg.textContent=(saved?"نتیجه در پیشخوان عربی ثبت شد: ":"نتیجه فقط در حافظه این صفحه است: ")+pct(arabicScore(right,wrong,fields.length))+" | غلط و نزده وارد صف مرور شدند.";
 })}
 function refresh(){const s=snapshot();statuses.forEach(([id,x])=>{const v=s.cards[id];x.textContent=!v?"کارت جدید":v.due<=Date.now()?"آماده مرور":"مرور بعد: "+new Date(v.due).toLocaleString("fa-IR")});top.title=warning()}
 refresh();listen(refresh)
}
function summary(){
 const root=document.getElementById("arabicLearningSummary");if(!root)return;
 function render(){const s=snapshot(),w=arabicPeriod(s,Date.now(),7);root.textContent="عربی: "+fa(readMarks().size)+" از ۲۲ بسته مطالعه‌شده | "+fa(new Set(s.attempts.map(e=>e.pkg)).size)+" بسته آزمون‌داده | "+fa(s.due)+" مرور سررسیدشده | درصد تجمیعی ۷ روز: "+pct(w.score);root.title=warning()}
 render();listen(render)
}
function hub(){
 const root=document.getElementById("learning");if(!root)return;
 if(catalog.length!==512){root.append(node("p","فهرست کارت‌ها کامل بارگیری نشد؛ برای مرور، صفحه را دوباره باز کنید."));return}
 const stats=node("p"),storageNote=node("p"),periods=node("div"),tableWrap=node("div"),reviewTitle=node("h3","مرور هوشمند"),filters=node("div"),selector=node("select"),modeSelect=node("select"),queueInfo=node("p"),front=node("h3"),back=node("p"),answerControls=node("div"),historyTitle=node("h3","عملکرد به تفکیک بسته");
 stats.setAttribute("aria-live","polite");storageNote.className="small";queueInfo.className="small";filters.className="toolbar";
 const option=(label,value)=>{const o=node("option",label);o.value=value;return o};
 selector.setAttribute("aria-label","فیلتر بسته");selector.append(option("همه بسته‌ها",""));ALL.forEach(x=>selector.append(option(x,x)));
 modeSelect.setAttribute("aria-label","نوع مرور");modeSelect.append(option("اول سررسید، سپس جدید","all"),option("فقط سررسید","due"),option("فقط کارت جدید","new"));
 filters.append(selector,modeSelect);root.append(stats,storageNote,periods,reviewTitle,filters,queueInfo,front,back,answerControls,historyTitle,tableWrap);
 let current=null,flipped=false;const reveal=button("نمایش پاسخ",()=>{flipped=true;drawCard()});
 const good=button("بلدم",()=>rate(true)),again=button("نیاز به مرور",()=>rate(false)),skip=button("کارت بعدی",()=>{const q=getQueue();if(!q.length){current=null}else{const i=q.findIndex(x=>x.id===current?.id);current=q[(i+1)%q.length]}flipped=false;drawCard()});answerControls.className="toolbar";answerControls.append(reveal,good,again,skip);
 function getQueue(){return arabicQueue(catalog,snapshot(),Date.now(),selector.value,modeSelect.value)}
 function drawCard(){
  const q=getQueue();if(!current||!q.some(x=>x.id===current.id)){current=q[0]||null;flipped=false}
  queueInfo.textContent=fa(q.length)+" مورد قابل مرور در انتخاب فعلی"+(current?" | "+current.pkg+(current.kind==="quiz"?" · رفع اشکال آزمون":" · فلش‌کارت"):"");
  front.textContent=current?decode(current.front):"در این صف موردی برای مرور باقی نمانده است.";
  back.textContent=current&&flipped?decode(current.back):"";back.hidden=!flipped||!current;
  reveal.hidden=!current||flipped;good.hidden=again.hidden=!current||!flipped;skip.hidden=q.length<2;
 }
 function rate(known){if(!current||!flipped)return;const id=current.id;current=null;flipped=false;rating(id,known);render()}
 function cell(tr,v,header=false){tr.append(node(header?"th":"td",v))}
 function render(){
  const now=Date.now(),s=snapshot(),marked=readMarks(),touched=catalog.filter(c=>c.kind==="card"&&s.cards[c.id]?.ratings>0).length;
  stats.textContent="مطالعه: "+fa(marked.size)+" از ۲۲ | آزمون: "+fa(s.attempts.length)+" نوبت | کارت ارزیابی‌شده: "+fa(touched)+" از ۴۸۸ | سررسید: "+fa(s.due);
  storageNote.textContent=warning();clear(periods);const t=node("table");t.style.cssText="border-collapse:collapse;width:100%";const hr=node("tr");["بازه","آزمون","درصد تجمیعی","مرور","صحیح / غلط / نزده"].forEach(x=>cell(hr,x,true));t.append(hr);
  for(const [label,days] of [["امروز",1],["۷ روز",7],["۳۰ روز",30]]){const p=arabicPeriod(s,now,days),tr=node("tr");[label,fa(p.attempts),pct(p.score),fa(p.reviews),[p.right,p.wrong,p.blank].map(fa).join(" / ")].forEach(x=>cell(tr,x));t.append(tr)}periods.append(t);
  clear(tableWrap);tableWrap.style.overflowX="auto";const t2=node("table");t2.style.cssText="border-collapse:collapse;width:100%;white-space:nowrap";const trh=node("tr");["بسته","مطالعه","آزمون","آخرین درصد","کارت مرورشده","سررسید"].forEach(x=>cell(trh,x,true));t2.append(trh);
  for(const p of ALL){const a=s.attempts.filter(x=>x.pkg===p),last=a[a.length-1],cards=catalog.filter(c=>c.pkg===p&&c.kind==="card"),done=cards.filter(c=>s.cards[c.id]?.ratings>0).length,due=Object.keys(s.cards).filter(id=>id.startsWith(p+":")&&s.cards[id].due<=now).length,tr=node("tr");[p,marked.has(p)?"✓":"—",fa(a.length),last?pct(arabicScore(last.right,last.wrong,last.total)):"—",fa(done)+"/"+fa(cards.length),fa(due)].forEach(x=>cell(tr,x));t2.append(tr)}tableWrap.append(t2);
  [t,t2].forEach(table=>table.querySelectorAll("td,th").forEach(c=>{c.style.cssText="padding:7px;border-bottom:1px solid #dce4db;text-align:right"}));drawCard()
 }
 selector.onchange=modeSelect.onchange=()=>{current=null;flipped=false;drawCard()};
 document.getElementById("mark")?.addEventListener("click",()=>setTimeout(render,0));render();listen(render);
 setInterval(()=>{if(!document.hidden)render()},60000)
}
if(mode==="lesson")lesson();else if(mode==="home")summary();else if(mode==="hub")hub();
})();
