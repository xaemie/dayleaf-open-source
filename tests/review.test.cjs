const test=require('node:test'),assert=require('node:assert/strict')
const Review=require('../dist/review.js')
const materials=[
{id:'m1',title:'Cake shop notes',subject:'Planning',body:'Estimate oven capacity before accepting additional orders to protect delivery deadlines.\n\nA payment receipt confirms money received for the agreed order.\n\nA bakery can make 6 cakes on Friday.'},
{id:'m2',title:'Client planning',subject:'Planning',body:'Allocate responsibility to a named owner so the team knows who handles each task.'}
]
const shelf=()=>({materials:structuredClone(materials),sessions:[{id:'s1',sourceIds:['m1'],title:'Cake capacity',minutes:20}],done:['s1/2026-12-29']})
const day='2026-12-29'
test('Questions have traceable original evidence and all four formats',()=>{
 const arr=Review.generate(materials,day,'s1')
 assert.deepEqual(new Set(arr.map(x=>x.type)),new Set(['flashcard','multiple-choice','short-answer','exercise']))
 for(const c of arr){
  assert.ok(materials.find(m=>m.id===c.sourceId).body.includes(c.quote))
  assert.ok(c.location)
  if(c.type==='multiple-choice')assert.ok(c.options.includes(c.answer))
 }
 assert.deepEqual(Review.generate([{id:'empty',title:'Unread book',body:''}],day),[])
})
test('Existing state upgrade additive and practice generation idempotent',()=>{
 const d=shelf(),a=Review.generate(materials,day)
 assert.equal(Review.add(d,a),a.length)
 assert.equal(Review.add(d,a),0)
 assert.deepEqual(d.done,['s1/2026-12-29'])
 assert.equal(Review.due(d,day).length,a.length)
})
test('Incorrect recall links to evidence and schedules tomorrow',()=>{
 const d=shelf(),a=Review.generate(materials,day);Review.add(d,a)
 const c=a.find(x=>x.type==='flashcard')
 const r=Review.record(d,c.id,'wrong','high',day)
 assert.equal(r.attempt.correct,false);assert.equal(r.card.due,'2026-12-30')
 assert.equal(r.attempt.quote,c.quote)
 assert.ok(Review.reason(r.card).includes('needs more practice'))
 const rep=Review.report(d,day)
 assert.equal(rep.completed,1);assert.equal(rep.correct,0);assert.equal(rep.weak[0].cardId,c.id)
 assert.equal(rep.minutesPlanned,20)
})
test('Confident correct answers space at 1,3,7,14 days; low confidence resets',()=>{
 const d=shelf(),a=Review.generate(materials,day);Review.add(d,a)
 const c=a.find(x=>x.type==='flashcard');let time=day
 for(const interval of [1,3,7,14]){
  const r=Review.record(d,c.id,c.answer,'high',time)
  assert.equal(r.interval,interval);assert.equal(r.card.due,Review.plus(time,interval));time=r.card.due
 }
 const r=Review.record(d,c.id,c.answer,'low',time)
 assert.equal(r.interval,1);assert.equal(r.card.step,0)
})
test('Practice confidence and reported questions prevent misleading mastery',()=>{
 const d=shelf(),a=Review.generate(materials,day);Review.add(d,a)
 const c=a.find(x=>x.type==='exercise');Review.record(d,c.id,'I applied it','high',day,{selfCorrect:true,minutes:4})
 const rep=Review.report(d,day);assert.equal(rep.exercises,1);assert.equal(rep.graded,0);assert.equal(rep.correct,0);assert.equal(rep.minutesRecorded,4)
 c.status='faulty';assert.ok(!Review.due(d,day).some(x=>x.id===c.id));assert.throws(()=>Review.record(d,c.id,'x','high',day))
})
test('Progress periods and map connect material, lesson, concepts and saved actions',()=>{
 const d=shelf();Review.add(d,Review.generate(materials,day));Review.ensure(d).activities.push({day:'2026-12-05',minutes:5,title:'Tested a plan',outcome:'Saved time'})
 assert.equal(Review.report(d,day,7).actions.length,0);assert.equal(Review.report(d,day,30).actions.length,1)
 const map=Review.map(d);assert.equal(map[0].subject,'Planning');assert.equal(map[0].nodes[0].lessons[0].id,'s1');assert.ok(map[0].nodes[0].cards.length)
})

test('Progress dashboard honestly handles an empty library and a 30-day period',()=>{
 const r=Review.dashboard({materials:[],sessions:[],done:[]},day,30)
 assert.equal(r.history.length,30);assert.equal(r.history.at(-1).day,day)
 assert.equal(r.activeDays,0);assert.equal(r.completed,0);assert.equal(r.concepts.length,0)
 assert.equal(r.events.length,0);assert.equal(r.minutesRecorded,0)
 assert.ok(r.history.every(d=>d.completed===0&&d.practice===0&&d.actions===0))
})
test('Progress counts distinct recent ideas without counting self checks as recall or plans as real time',()=>{
 const d=shelf(),a=Review.generate(materials,day);Review.add(d,a)
 const c=a.find(x=>x.type==='flashcard'),e=a.find(x=>x.type==='exercise')
 Review.record(d,c.id,c.answer,'high','2026-12-28',{minutes:2})
 Review.record(d,c.id,c.answer,'low',day,{minutes:3})
 Review.record(d,e.id,'I applied it','high',day,{selfCorrect:true,minutes:4})
 Review.ensure(d).activities.push({day:'2026-12-05',minutes:5,title:'Tested a plan',outcome:'Saved time'})
 const r=Review.dashboard(d,day,7)
 assert.equal(r.concepts.length,1);assert.equal(r.confident.length,0);assert.equal(r.improving.length,1)
 assert.equal(r.minutesPlanned,20);assert.equal(r.minutesRecorded,9);assert.equal(r.activeDays,2)
 assert.deepEqual(r.history.at(-1),{day,completed:1,practice:2,actions:0})
 assert.equal(r.events.length,4);assert.equal(r.actions.length,0)
 const longer=Review.dashboard(d,day,30)
 assert.equal(longer.minutesRecorded,14);assert.equal(longer.activeDays,3);assert.equal(longer.actions.length,1)
})
test('Progress view, period control, practice, and map render through the registered app actions',()=>{
 const fs=require('node:fs'),vm=require('node:vm')
 const main={innerHTML:''},period={},actions={},document={documentElement:{dataset:{learningTheme:'explorer'}}}
 const data={materials:[],sessions:[],done:[]},window={},P=require('../dist/calendar.js')
 const c=vm.createContext({document,window,data,actions,main,P,today:()=>day,
  $:()=>period,esc:s=>String(s??'').replace(/[<>&]/g,k=>({'<':'&lt;','>':'&gt;','&':'&amp;'})[k]),
  plural:(n,w)=>n+' '+w+(n===1?'':'s'),I:()=>'',hint:s=>'<p>'+s+'</p>',
  button:(a,t,i,cls,attr)=>'<button data-act="'+a+'" class="'+cls+'" '+(attr||'')+'>'+t+'</button>'})
 vm.runInContext(fs.readFileSync(require.resolve('../dist/review.js'),'utf8'),c)
 window.progressView()
 assert.match(main.innerHTML,/Not measured/)
 assert.match(main.innerHTML,/No activity recorded/)
 assert.match(main.innerHTML,/artwork\/explorer-gallery.webp/)
 period.onchange({target:{value:'30'}})
 assert.match(main.innerHTML,/0<em> \/ 30/)
 actions.reviewTab({dataset:{view:'practice'}})
 assert.match(main.innerHTML,/No practice questions yet/)
 actions.reviewTab({dataset:{view:'map'}})
 assert.match(main.innerHTML,/Your map starts with one material/)
 actions.reviewMapMode({dataset:{mode:'list'}})
 assert.match(main.innerHTML,/aria-pressed="true">List/)
 document.documentElement.dataset.learningTheme='maker'
 actions.reviewTab({dataset:{view:'overview'}})
 assert.match(main.innerHTML,/maker-raised.webp/)
 assert.match(main.innerHTML,/See what you put into practice/)
 assert.ok(main.innerHTML.indexOf('Real-life wins')<main.innerHTML.indexOf('What you remember'))
})

test('Practice sets prioritize due questions and never include paused questions',()=>{
 const d=shelf(),cards=Review.generate(materials,day);Review.add(d,cards);
 cards[0].status='faulty';cards[1].due=Review.plus(day,4);
 const set=Review.practiceSet(d,day,'all',5);
 assert.equal(set.length,5);
 assert.ok(set.every(c=>c.status==='active'&&c.due<=day))
 assert.ok(Review.practiceSet(d,day,'exercise').every(c=>c.type==='exercise'))
 assert.equal(Review.practiceSet(d,day,'nonexistent').length,0)
})
test('Practice landing is actionable when no cards exist and offers four formats without leaking the answers',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),P=require('../dist/calendar.js');
 const main={innerHTML:''},actions={},window={},document={documentElement:{dataset:{learningTheme:'planner'}}},data=shelf();
 const c=vm.createContext({document,window,data,actions,main,P,today:()=>day,$:()=>({}),
 esc:s=>String(s??''),plural:(n,w)=>n+' '+w+(n===1?'':'s'),I:()=>'',hint:s=>s,button:(a,t,i,cls,attr)=>'<button data-act="'+a+'" '+(attr||'')+'>'+t+'</button>'})
 vm.runInContext(fs.readFileSync(require.resolve('../dist/review.js'),'utf8'),c)
 actions.reviewTab({dataset:{view:'practice'}})
 assert.match(main.innerHTML,/Make my first questions/)
 assert.match(main.innerHTML,/artwork\/planner-gallery.webp/)
 for(const f of Object.values(Review.formats))assert.match(main.innerHTML,new RegExp(f.label))
 const cards=Review.generate(materials,day);Review.add(data,cards)
 actions.reviewTab({dataset:{view:'practice'}})
 assert.match(main.innerHTML,/Start today’s practice/)
 assert.match(main.innerHTML,/Ready to review/)
 assert.ok(!main.innerHTML.includes(cards[0].question))
})
test('A practice set does not pull future questions into a due session',()=>{
 const d=shelf(),cards=Review.generate(materials,day);Review.add(d,cards);
 for(const c of cards)c.due=Review.plus(day,4);
 cards[0].due=day;
 assert.deepEqual(Review.practiceSet(d,day).map(c=>c.id),[cards[0].id]);
 cards[0].due=Review.plus(day,3);
 assert.equal(Review.practiceSet(d,day).length,5);
})
