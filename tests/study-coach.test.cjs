const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const R=require('../dist/review.js'),S=require('../dist/practice-studio.js'),P=require('../dist/calendar.js')
const day='2026-12-30',yesterday='2026-12-29',m={id:'m',title:'Bakery',body:'A bakery can make 6 cakes on Friday. A bakery receipt confirms the amount paid. If a bakery order expires without payment, another buyer can take the place.'}
const lesson={id:'s',title:'Bakery',focus:'bakery',sourceIds:['m'],date:day,until:day,days:[],minutes:20}
const fresh=()=>{const d={materials:[m],sessions:[lesson],done:[]};R.refreshLesson(d,lesson,day);return d}
test('early and same-day successful retries do not run through spaced review steps',()=>{
 const d=fresh(),c=R.activeCards(d).find(c=>c.type==='short-answer'&&c.grading==='exact')
 assert.ok(c);let r=R.record(d,c.id,c.answer,'high',day)
 assert.equal(r.card.step,1);assert.equal(r.card.due,'2026-12-31');assert.equal(r.early,false)
 for(let i=0;i<5;i++){r=R.record(d,c.id,c.answer,'high',day);assert.equal(r.early,true);assert.equal(r.card.step,1);assert.equal(r.card.due,'2026-12-31')}
 r=R.record(d,c.id,c.answer,'high','2026-12-31');assert.equal(r.card.step,2);assert.equal(r.card.due,'2027-01-03')
 r=R.record(d,c.id,c.answer,'high','2027-01-01');assert.equal(r.card.step,2);assert.equal(r.card.due,'2027-01-03')
 r=R.record(d,c.id,'999','medium','2027-01-01');assert.equal(r.card.step,0);assert.equal(r.card.due,'2027-01-02')
})
test('missed queue contains real active lesson mistakes or uncertainty, not already fixed or paused questions',()=>{
 const d=fresh(),cs=R.activeCards(d).filter(c=>c.type==='short-answer')
 assert.ok(cs.length>=2)
 const wrong=cs[0],uncertain=cs[1];R.record(d,wrong.id,'wrong','high',day);R.record(d,uncertain.id,uncertain.answer,'low',day)
 const ids=R.missed(d,day,lesson.id).map(c=>c.id);assert.ok(ids.includes(wrong.id)&&ids.includes(uncertain.id))
 assert.ok(S.choose(d,lesson.id,'all',day,null,'missed').every(c=>ids.includes(c.id)))
 assert.ok(S.choose(d,lesson.id,'all',day,null,'due').every(c=>c.due<=day))
 assert.equal(R.missed(d,day,'other').length,0)
 R.record(d,wrong.id,wrong.answer,'high',day);assert.ok(!R.missed(d,day).some(c=>c.id===wrong.id))
 uncertain.status='faulty';assert.equal(R.missed(d,day).length,0)
})
test('a prior unsure idea prefers a choice; confident recall prefers writing or applying the same sourced idea',()=>{
 const d=fresh(),cards=R.activeCards(d).filter(c=>c.quote.includes('6 cakes'))
 const quiz=cards.find(c=>c.type==='multiple-choice'),short=cards.find(c=>c.type==='short-answer'),flash=cards.find(c=>c.type==='flashcard')
 assert.ok(quiz&&short&&flash)
 R.record(d,flash.id,'wrong','low',day)
 assert.equal(R.adaptiveCards(d,[short,quiz],day)[0].id,quiz.id)
 // A confident later answer to the same evidence warrants harder practice.
 R.record(d,flash.id,flash.answer,'high','2026-12-31')
 assert.equal(R.adaptiveCards(d,[quiz,short],'2026-12-31')[0].id,short.id)
})
test('daily win and streak count actual actions, distinct source ideas and separate study days only',()=>{
 const d=fresh(),c=R.activeCards(d).find(c=>c.type==='short-answer'&&c.grading==='exact')
 let h=R.learningHabit(d,day);assert.equal(h.streak,0);assert.equal(h.goalReached,false);assert.equal(h.todayIdeas,0);assert.equal(h.retained,0)
 for(let i=0;i<4;i++)R.record(d,c.id,c.answer,'high',day)
 h=R.learningHabit(d,day);assert.equal(h.todayIdeas,1);assert.equal(h.streak,1);assert.equal(h.retained,0)
 R.record(d,c.id,c.answer,'high','2026-12-31');h=R.learningHabit(d,'2026-12-31');assert.equal(h.streak,2);assert.equal(h.retained,1)
 assert.equal(R.learningHabit(d,'2027-01-01').streak,2);assert.equal(R.learningHabit(d,'2027-01-02').streak,0)
 d.done.push('s/2027-01-02');assert.equal(R.learningHabit(d,'2027-01-02').goalReached,true)
 R.record(d,c.id,'wrong','low','2027-01-02');assert.equal(R.learningHabit(d,'2027-01-02').retained,0)
})
test('actual practice summary can replay just the previous missed sample question without personal data changes',async()=>{
 const data={materials:[],sessions:[],done:[],profile:{type:0}},main={innerHTML:''},actions={},lessonSelect={},response={value:''};const ui=vm.createContext({data,main,document:{},actions,Review:R,DayleafThemes:require('../dist/themes.js'),P,D:{timeLabel:s=>s},today:()=>day,esc:String,button:(act,text,i,cls,a)=>'<button data-act="'+act+'" '+(a||'')+'>'+text+'</button>',I:()=>'',plural:(n,w)=>n+' '+w+(n===1?'':'s'),$:(key)=>key==='#ps-lesson'?lessonSelect:key==='#ps-response'?response:null,attrs:()=>'',nextDate:()=>day,tab:'progress'})
 vm.runInContext(fs.readFileSync(require.resolve('../dist/practice-studio.js'),'utf8')+'\nPracticeStudio.render("")',ui)
 const before=JSON.stringify(data),sample=S.sample()
 // The first card is intentionally missed.
 actions.psChoose({dataset:{answer:sample.cards[0].options[0]}});response.value=sample.cards[0].options[0];await actions.psCheck();actions.psNext()
 actions.psReveal();await actions.psSelf({dataset:{correct:'true'}});actions.psNext()
 response.value='0';await actions.psCheck();actions.psNext()
 response.value='Tell the buyer I will check at noon.';await actions.psCheck();await actions.psSelf({dataset:{correct:'true'}});actions.psNext()
 assert.match(main.innerHTML,/Try the tricky ones/);assert.match(main.innerHTML,/Practice complete|Look at you go/)
 actions.psRetryMissed();assert.match(main.innerHTML,/Question 1 of 1/);assert.match(main.innerHTML,/At 11 a.m., a new buyer/)
 assert.equal(JSON.stringify(data),before)
})
