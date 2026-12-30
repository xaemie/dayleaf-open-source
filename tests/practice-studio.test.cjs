const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const Review=require('../dist/review.js'),Studio=require('../dist/practice-studio.js'),P=require('../dist/calendar.js')
const DAY='2026-12-29';
const m={id:'m',title:'Bakery notes',body:'A bakery can make 6 cakes on Friday. If a held order expires without payment, the bakery can offer that place to someone else. A payment receipt confirms money received for the agreed order.'}
test('questions teach decisions, quantity and meaning rather than random blanks',()=>{
 const q=Review.generate([m],DAY,'lesson-1');
 assert.ok(q.some(c=>c.question==='What should happen if a held order expires without payment?'&&c.answer.includes('offer that place')))
 assert.ok(q.some(c=>c.question==='How many cakes can a bakery make on Friday?'&&c.answer==='6'))
 assert.ok(q.some(c=>c.question==='What does a payment receipt confirm?'&&c.answer.includes('money received')))
 assert.ok(q.every(c=>c.sessionId==='lesson-1'&&m.body.includes(c.quote)&&!Review.legacyQuestion(c)))
 assert.ok(q.every(c=>!c.question.includes('_____')))
})
test('same source in separate lessons has separate question records; archived legacy is excluded',()=>{
 const d={materials:[m],sessions:[{id:'lesson-1',sourceIds:['m']},{id:'lesson-2',sourceIds:['m']}]};
 const a=Review.generate([m],DAY,'lesson-1'),b=Review.generate([m],DAY,'lesson-2')
 assert.ok(!a.some(c=>b.some(x=>x.id===c.id)))
 Review.add(d,a);Review.add(d,b)
 Review.ensure(d).cards.push({...a[0],id:'old',generation:undefined,question:'Recall the missing word from this source: _____ cakes',status:'active'})
 assert.ok(Studio.lessonCards(d,'lesson-1').every(c=>c.sessionId==='lesson-1'&&c.id!=='old'))
 assert.ok(Studio.choose(d,'lesson-2','all',DAY).every(c=>c.sessionId==='lesson-2'))
})
test('sample has a complete lesson and valid scenario answers in all four formats, separate from data',()=>{
 const x=Studio.sample();assert.equal(x.notes.length,2);assert.equal(x.cards.length,4)
 assert.equal(x.cards[0].answer,'Wait until noon before promising the last place.')
 assert.equal(x.cards[2].answer,'0');assert.equal(x.cards[3].type,'exercise')
 assert.ok(x.cards.every(c=>c.sessionId===x.lesson.id))
 x.cards.pop();assert.equal(Studio.sample().cards.length,4)
})
test('self-check never counts a revealed answer as an automatically graded result',()=>{
 const d={materials:[m],sessions:[]};const a=Review.generate([m],DAY,'lesson-1')
 Review.add(d,a);const c=a.find(c=>c.type==='flashcard')
 const result=Review.record(d,c.id,'','high',DAY,{selfCheck:true,selfCorrect:true})
 assert.equal(result.attempt.correct,true);assert.equal(result.attempt.graded,false)
 assert.equal(Review.dashboard(d,DAY).graded,0)
})
test('numeric questions require the right quantity and lesson sets prefer different ideas',()=>{
 const d={materials:[m],sessions:[]};Review.add(d,Review.generate([m],DAY,'lesson-1'))
 const chosen=Studio.choose(d,'lesson-1','all',DAY)
 assert.equal(new Set(chosen.map(c=>c.quote)).size,chosen.length)
 assert.ok(Studio.isMatch('6','6'));assert.ok(!Studio.isMatch('7','6'))
})
test('first visitor can see the linked sample lesson and a real question without a dialog or a download',()=>{
 const main={innerHTML:''},actions={},select={},data={profile:{type:0},sessions:[],materials:[],done:[]},c=vm.createContext({main,document:{},actions,data,Review,DayleafThemes:require('../dist/themes.js'),P,today:()=>DAY,esc:String,button:(act,text,i,cls,a)=>'<button '+(a||'')+'>'+text+'</button>',I:()=>'',plural:(n,w)=>n+' '+w+(n===1?'':'s'),$:s=>s==='#ps-lesson'?select:null})
 vm.runInContext(fs.readFileSync(require.resolve('../dist/practice-studio.js'),'utf8')+'\nPracticeStudio.render("")',c)
 assert.match(main.innerHTML,/Example: A full bakery on Friday/)
 assert.match(main.innerHTML,/Quick read before we play/)
 assert.match(main.innerHTML,/At 11 a.m., a new buyer offers to pay/)
 assert.match(main.innerHTML,/Wait until noon before promising the last place/)
 assert.match(main.innerHTML,/No account, file or voice download needed/)
 assert.doesNotMatch(main.innerHTML,/A good answer/)
})
test('condition and numbers are not confused with word definitions',()=>{
 const i=Review.understand('A project is complete when its agreed outcome is delivered.')
 assert.equal(i.question,'When is a project complete?')
 assert.equal(i.answer,'its agreed outcome is delivered')
 assert.ok(!Studio.isMatch('-6','6'))
 assert.ok(!Studio.isMatch('6.1','6'))
 assert.ok(Studio.isMatch('6.0','6'))
})
