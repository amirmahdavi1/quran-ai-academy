const assert=require('node:assert/strict');const {create}=require('../academy-learning-engine.js');const m=new Map([['majma-hub-v1','{"scores":[80]}']]);const storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};let now=0;const e=create(storage,()=>now);assert.equal(e.review('quran','a',true).due,86400000);now=86400000;assert.equal(e.report()[0].due,1);assert.equal(e.review('quran','a',true).due,now+3*86400000);assert.ok(Math.abs(e.attempt('hadith',3,3,0).percent-100/3)<1e-10);assert.equal(e.report().find(x=>x.subject==='hadith').attempts,1);assert.throws(()=>e.attempt('hadith',0,0,0));assert.equal(m.get('majma-hub-v1'),'{"scores":[80]}');assert.equal(create(storage,()=>now).state().attempts.length,1);console.log('central engine smoke passed');
m.set('quranAcademy.mizan.hub.v1',JSON.stringify({attempts:[{at:now,r:3,w:0,b:0}],cards:{a:{due:now}}}));assert.equal(e.report().find(x=>x.subject==='tafsir').average,100);assert.equal(e.report().find(x=>x.subject==='tafsir').due,1);assert.deepEqual(e.imported().undatedMajmaScores,[80]);assert.equal(e.report().find(x=>x.subject==='tafsir').attempts,1);console.log('legacy adapters passed');
const retry = e.review('quran', 'a', false);
assert.equal(retry.due, now + 600000);
assert.equal(retry.step, 0);

m.set('majma-hub-v1', JSON.stringify({scores: [80], attempts: [{at: now, correct: 2, wrong: 0, blank: 0}]}));
assert.equal(e.report(1).find(x => x.subject === 'tafsir').attempts, 2);
assert.deepEqual(e.imported().undatedMajmaScores, [80]);
