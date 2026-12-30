const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const R=require('../dist/review.js'),Studio=require('../dist/practice-studio.js'),P=require('../dist/calendar.js')
const day='2026-12-30',sentence='A brief defines what we are making, the audience and the due date.'
const material={id:'m',title:'Project brief',body:sentence}
const session={id:'s',title:'Project brief',focus:'brief',sourceIds:['m'],date:'2026-12-28',until:day,days:[1,2,3],time:'09:00',minutes:20}
test('exact reported malformed question is replaced by complete grammatical questions and evidence',()=>{
 const d={materials:[material],sessions:[session],done:[]};R.refreshLesson(d,session,day)
 const cards=R.activeCards(d),direct=cards.filter(c=>c.question==='What does a brief define?')
 assert.equal(direct.length,2)
 assert.ok(direct.every(c=>c.quote===sentence&&c.answer==='what we are making, the audience and the due date'))
 assert.ok(cards.some(c=>c.question==='A client wants a flyer for first-year students. What is missing from the brief?'&&c.answer.startsWith('The due date.')&&c.grading==='self'))
 assert.ok(cards.every(c=>!c.question.includes('defines what we mean')))
 assert.ok(Studio.choose(d,'s','all',day)[0].question.includes('flyer'))
})
test('thin or unsupported note becomes a self-check rather than a manufactured answer',()=>{
 const text='The blue folder, a scratched handle and four labels from yesterday.'
 const cards=R.generate([{id:'thin',title:'Short note',body:text}],day,'s')
 assert.ok(cards.length>0)
 assert.ok(cards.every(c=>c.type==='exercise'&&c.grading==='self'&&c.quote===text&&c.answer===text))
})
test('question wording upgrade retains exact old attempts and prevents malformed question from returning',()=>{
 const d={materials:[material],sessions:[session],done:[]};const fresh=R.generate([material],day,'s')
 const old={...fresh[1],id:'old',generation:3,question:'What does brief defines what we mean in this lesson?',answer:'the audience and the due date'};delete old.wordingVersion
 R.ensure(d).cards.push(old);const attempt={id:'old-attempt',cardId:'old',sourceId:'m',concept:'Brief',day,correct:false,confidence:'low',graded:true};R.ensure(d).attempts.push(attempt)
 assert.ok(R.needsLessonRefresh(d,session,day));R.refreshLesson(d,session,day)
 assert.equal(old.status,'archived');assert.deepEqual(R.state(d).attempts,[attempt])
 assert.ok(!R.activeCards(d).some(c=>c.id==='old'))
 assert.ok(R.activeCards(d).some(c=>c.question==='What does a brief define?'))
})
test('recurring lesson occurrence, planned and finished totals, self-check and recall stay distinct',()=>{
 const d={materials:[material],sessions:[session],done:['s/2026-12-28']};R.refreshLesson(d,session,day)
 const c=R.activeCards(d).find(x=>x.type==='flashcard')
 const result=R.record(d,c.id,'','high',day,{selfCheck:true,selfCorrect:true,sessionDay:'2026-12-29',minutes:4})
 assert.equal(result.attempt.sessionId,'s');assert.equal(result.attempt.sessionDay,'2026-12-29');assert.equal(result.card.lastSessionDay,'2026-12-29')
 const report=R.dashboard(d,day,7);assert.equal(report.planned,3);assert.equal(report.completed,1);assert.equal(report.scheduledMinutes,60);assert.equal(report.minutesRecorded,4);assert.equal(report.selfChecked,1);assert.equal(report.graded,0)
 const map=R.mapTopics(d,day);assert.equal(map.remembered.length,0);assert.ok(map.learning.some(x=>x.status==='Self-checked only'))
})
test('compact browser studio contains one practice method control, real lesson date and inline report',()=>{
 const data={materials:[material],sessions:[session],done:[],profile:{type:0}},main={innerHTML:''},actions={},elements={'#ps-lesson':{},'#ps-mode':{},'#ps-occurrence':{}},ctx=vm.createContext({data,main,actions,document:{},Review:R,DayleafThemes:require('../dist/themes.js'),P,D:{timeLabel:s=>s},today:()=>day,esc:String,button:(act,text,i,cls,a)=>'<button data-action="'+act+'" '+(a||'')+'>'+text+'</button>',I:()=>'',plural:(n,w)=>n+' '+w+(n===1?'':'s'),$:(key)=>elements[key]||null,attrs:(s,date)=>'data-day="'+date+'"',nextDate:()=>day,tab:'progress'})
 R.refreshLesson(data,session,day)
 vm.runInContext(fs.readFileSync(require.resolve('../dist/practice-studio.js'),'utf8')+'\nPracticeStudio.openLesson("s",null,"2026-12-29");PracticeStudio.render("")',ctx)
 assert.match(main.innerHTML,/id="ps-mode"/);assert.doesNotMatch(main.innerHTML,/class="ps-methods"/)
 assert.match(main.innerHTML,/value="2026-12-29" selected/);assert.match(main.innerHTML,/Report question/)
 actions.psFlag();assert.match(main.innerHTML,/id="ps-reason"/);assert.match(main.innerHTML,/Hide this question/)
})
