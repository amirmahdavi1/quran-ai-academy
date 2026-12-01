"use strict";
function parsePackage(raw,id){
 const norm=s=>s.replace(/[۰-۹]/g,c=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))).replace(/[٠-٩]/g,c=>String("٠١٢٣٤٥٦٧٨٩".indexOf(c)));
 const strip=s=>s.replace(/^\s*(?:[-*]\s+|[۰-۹٠-٩0-9]+[.)]?\s+)/,"").trim();
 const sections=[];let sec={title:"منبع و محدوده",lines:[]};sections.push(sec);let title=id;
 for(const l of raw.split(/\r?\n/)){if(/^# /.test(l)){title=l.slice(2).trim();continue}if(/^## /.test(l)){sec={title:l.slice(3).trim(),lines:[]};sections.push(sec)}else sec.lines.push(l)}
 const cards=[],questions=[],warnings=[];const labels=["الف","ب","ج","د"];const keys={};
 const flash=sections.filter(s=>/فلش[‌\s-]*کارت/.test(s.title));
 const tests=sections.filter(s=>/بانک تست|آزمون تألیفی|بانک آزمون/.test(s.title));
 for(const s of flash){for(const l of s.lines){if(!l.trim())continue;let a,b;if(l.trim().startsWith("|")){const p=l.trim().split("|").slice(1,-1).map(x=>x.trim());if(p.length!==2||/^[\s:-]+$/.test(p[0])||/^(پرسش|روی کارت)$/.test(p[0]))continue;[a,b]=p}else{const t=strip(l),i=t.search(/[؟?]/);if(i<0){warnings.push("فلش‌کارت خوانده نشد: "+l.slice(0,80));continue}a=t.slice(0,i+1);b=t.slice(i+1).trim()}if(a&&b)cards.push({id:id+":c"+(cards.length+1),pkg:id,front:a,back:b});else warnings.push("فلش‌کارت ناقص: "+l.slice(0,80))}}
 for(const s of tests){let keyMode=false;for(const l of s.lines){if(/^\s*\*?\*?(?:پاسخ تشریحی کوتاه|کلید تشریحی|پاسخنامه|پاسخ‌نامه)/.test(l))keyMode=true;if(!keyMode)continue;const t=norm(l);const re=/(?:^|\s)(\d+)\s+(الف|ب|ج|د)[،؛.]\s*/g;const m=[...t.matchAll(re)];for(let i=0;i<m.length;i++){const x=m[i];keys[Number(x[1])]={key:labels.indexOf(x[2]),explanation:t.slice(x.index+x[0].length,m[i+1]?.index??t.length).trim()}}}}
 for(const s of tests){for(const l of s.lines){const t=l.trim();if(!/^[۰-۹٠-٩0-9]+\.\s/.test(t))continue;const number=Number(norm(t.match(/^[۰-۹٠-٩0-9]+/)[0]));let body=strip(t);const inline=[...body.matchAll(/\.\s*(?:پاسخ\s*)?(الف|ب|ج|د)(?=\s*[؛،.:()]|\s|$)/g)].pop();let answer=keys[number];if(inline){answer={key:labels.indexOf(inline[1]),explanation:body.slice(inline.index+inline[0].length).replace(/^[\s؛،.:]+/,"").trim()};body=body.slice(0,inline.index).trim()}const opts=[];let cursor=0,start=-1,valid=true;for(const lab of labels){const r=new RegExp("(?:^|\\s)"+lab+"\\)?\\s+","g");r.lastIndex=cursor;const m=r.exec(body);if(!m){valid=false;break}if(start<0)start=m.index;else opts.push(body.slice(cursor,m.index).trim());cursor=r.lastIndex}if(valid)opts.push(body.slice(cursor).trim());if(!valid||opts.length!==4||opts.some(x=>!x)||!answer||answer.key<0){warnings.push("تست "+number+" نیازمند خواندن از متن اصلی");continue}questions.push({id:id+":q"+number,pkg:id,front:body.slice(0,start).trim(),options:opts,key:answer.key,explanation:answer.explanation,back:opts[answer.key]+(answer.explanation?" — "+answer.explanation:"")})}}
 const levels=[/^(?:سطح\s+)?پایه/,/^(?:سطح\s+)?متوسط/,/^(?:سطح\s+)?پیشرفته/].map(rx=>sections.filter(s=>rx.test(s.title)));
 if(levels.some(l=>!l.length))warnings.push("یک سطح درس با عنوان استاندارد پیدا نشد؛ متن کامل در دسترس است.");
 if(!cards.length||!questions.length)warnings.push("بخش تعاملی ناقص است؛ متن منبع را ببینید.");
 return {id,title,raw,sections,levels,cards,questions,warnings};
}
window.parseItqanPackage=parsePackage;
