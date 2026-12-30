const {test}=require('node:test'),assert=require('node:assert/strict'),R=require('../dist/planning.js'),P=require('../dist/calendar.js'),L=require('../dist/learner.js')
const zone='Africa/Lagos',now=P.instant('2027-01-05','20:00',zone)
const make=(id,date,rest={})=>({id,title:'Planning lesson',date,until:date,days:[],time:'07:00',minutes:20,sourceIds:['source-a'],planGroup:'group-a',formats:['audio','graphic'],sequence:0,locked:false,...rest})
const initial=(sessions,options={})=>({profile:{zone,studyMinutes:40},sessions,done:[],outputs:[],planPrefs:{days:[1,2,3,4,5],dailyMinutes:40,quietStart:'22:00',quietEnd:'06:00',times:'07:00, 13:00'},learner:{checkins:{},quizzes:[],feedback:[],adaptations:{},automation:{adapt:true,catchUp:true,shorten:false}},...options})
const opts=(extra={})=>({now,zone,id:()=>crypto.randomUUID(),...extra})
test('catch-up is opt-in, skips locked lessons, preserves original date and does not duplicate on another run',()=>{
 const old=make('old','2027-01-04',{days:[1,3,5],until:'2027-01-08'}),locked=make('locked','2027-01-04',{locked:true,time:'13:00'}),state=initial([old,locked])
 const disabled=structuredClone(state);disabled.learner.automation.catchUp=false;assert.equal(R.autoCatchUp(disabled,opts()).changes.length,0)
 const updated=R.autoCatchUp(state,opts())
 assert.equal(updated.changes.length,1);assert.equal(state.sessions.length,2)
 const {before,after,addedSnapshot,automatic}=updated.changes[0]
 assert.equal(before.id,'old');assert.equal(automatic,true)
 assert.deepEqual(P.dates(after),['2027-01-06','2027-01-08'])
 assert.equal(addedSnapshot.date,'2027-01-06');assert.equal(addedSnapshot.time,'13:00');assert.equal(addedSnapshot.minutes,20)
 assert.equal(R.total(updated.sessions,'2027-01-06'),40)
 assert.equal(R.autoCatchUp({...state,sessions:updated.sessions},opts()).changes.length,0)
})
test('catch-up respects current busy intervals, rest days, daily limits and exam dates',()=>{
 const old=make('old','2027-01-04'),next=make('next','2027-01-06',{minutes:30}),state=initial([old,next])
 state.planPrefs.examDate='2027-01-08';state.planPrefs.quietStart='18:00';state.planPrefs.quietEnd='08:00'
 const busy=[{start:P.instant('2027-01-07','08:00',zone),end:P.instant('2027-01-07','18:00',zone)}]
 const blocked=R.autoCatchUp(state,opts({busy}));assert.equal(blocked.changes.length,0);assert.equal(blocked.waiting.length,1)
 const allowed=R.autoCatchUp(state,opts());assert.equal(allowed.changes.length,1)
 const target=allowed.changes[0].addedSnapshot;assert.equal(target.date,'2027-01-07');assert.ok(target.time>='08:00'&&target.time<'18:00')
 const weekend=initial([old]);weekend.planPrefs.days=[6];assert.equal(P.weekDay(R.autoCatchUp(weekend,opts()).changes[0].addedSnapshot.date),6)
})
test('shorter catch-up needs explicit permission and respects the current check-in',()=>{
 const old=make('old','2027-01-04'),state=initial([old])
 state.planPrefs.dailyMinutes=12;state.planPrefs.examDate='2027-01-07'
 assert.equal(R.autoCatchUp(state,opts()).changes.length,0)
 state.learner.automation.shorten=true;state.learner.checkins['2027-01-06']={energy:'busy',minutes:8,suggestedMinutes:8}
 const result=R.autoCatchUp(state,opts());assert.equal(result.changes[0].addedSnapshot.minutes,8)
})
test('never auto-move lessons with saved results, custom prompts, jobs, previous moves or completed work',()=>{
 const state=initial(['saved','prompt','job','moved','done','old'].map(id=>make(id,id==='old'?'2026-12-01':'2027-01-04',id==='moved'?{movedFrom:{id:'previous',day:'2027-01-01'}}:{})))
 state.outputs=[{session:'saved',day:'2027-01-04'}];state.lessonPrefs={'prompt/2027-01-04/audio':{full:'my edits'}};state.lessonJobs={'job/2027-01-04/audio':{status:'Generating'}};state.done=['done/2027-01-04']
 assert.equal(R.autoCatchUp(state,opts()).changes.length,0)
})
test('undo automatic move restores original date and prevents immediate automatic repeat',()=>{
 const old=make('old','2027-01-04'),state=initial([old]),r=R.autoCatchUp(state,opts())
 state.sessions=r.sessions;state.planChanges=r.changes
 R.undoMove(state,r.changes[0],zone)
 assert.equal(state.sessions.length,1);assert.ok(P.occurs(state.sessions[0],old.date));assert.equal(state.planChanges.length,0)
 assert.deepEqual(state.learner.autoMoveExcluded,['old/2027-01-04']);assert.equal(R.autoCatchUp(state,opts()).changes.length,0)
})
test('undo retains a replacement if the learner has edited it or saved practice work',()=>{
 const old=make('old','2027-01-04'),state=initial([old]),r=R.autoCatchUp(state,opts())
 state.sessions=structuredClone(r.sessions);state.planChanges=r.changes
 state.sessions.at(-1).title='My revised title';assert.throws(()=>R.undoMove(state,r.changes[0],zone),/edited/)
 state.sessions=structuredClone(r.sessions);state.lessonPrefs={[state.sessions.at(-1).id+'/2027-01-06/audio']:{full:'Custom'}}
 assert.throws(()=>R.undoMove(state,r.changes[0],zone),/saved work/)
})
test('automatic learning follows related feedback and evidence but not unrelated subjects',()=>{
 const old=make('old','2027-01-04'),next=make('next','2027-01-06'),other=make('other','2027-01-06',{sourceIds:['source-b'],planGroup:'group-b'}),state=initial([old,next,other])
 state.done=['old/2027-01-04'];state.learner.feedback=[{session:'old',day:'2027-01-04',feedback:'Confusing'}]
 state.review={attempts:[{graded:true,sourceId:'source-a',day:'2027-01-04',concept:'budget',correct:false,confidence:'low'},{graded:true,sourceId:'source-b',day:'2027-01-04',concept:'unrelated',correct:true,confidence:'high'}]}
 const result=L.adaptationFor(state,next,next.date,{now});assert.equal(result.automatic,true);assert.match(result.direction,/worked example/);assert.match(result.reason,/concept needs more practice/)
 assert.equal(L.adaptationFor(state,other,other.date,{now}),null)
 assert.equal(L.adaptationFor(state,{...next,locked:true},next.date,{now}),null)
 state.learner.automation.adapt=false;assert.equal(L.adaptationFor(state,next,next.date,{now}),null)
})
test('automatic teaching protects completed lessons and user override, applies reasonable duration and a different selected format',()=>{
 const old=make('old','2027-01-04'),next=make('next','2027-01-06'),state=initial([old,next])
 state.done=['old/2027-01-04'];state.learner.feedback=[{session:'old',day:'2027-01-04',feedback:'Try another format'}];state.learner.checkins[next.date]={minutes:8,energy:'tired',suggestedMinutes:8}
 const r=L.adaptationFor(state,next,next.date,{now});assert.equal(r.minutes,8);assert.equal(r.format,'graphic')
 state.learner.autoOverrides={'next/2027-01-06':true};assert.equal(L.adaptationFor(state,next,next.date,{now}),null)
 state.learner.adaptations.next={direction:'My own instruction',minutes:45};const manual=L.adaptationFor(state,next,next.date,{now});assert.equal(manual.direction,'My own instruction');assert.equal(manual.minutes,20);assert.equal(manual.automatic,false)
 delete state.learner.adaptations.next;delete state.learner.autoOverrides;state.done.push('next/2027-01-06');assert.equal(L.adaptationFor(state,next,next.date,{now}),null)
})
test('Study automation dialog saves opt-in and runs catch-up through the same UI callback',async()=>{
 const vm=require('node:vm'),fs=require('node:fs'),state=initial([make('old','2027-01-04')])
 state.learner.automation={adapt:false,catchUp:false,shorten:false}
 let dialog,notices=[]
 const modal={open:false}
 const FakeDate=class extends Date{static now(){return now}}
 const ctx={data:state,actions:{},PlanRules:R,Planner:P,P,Learner:L,D:{id:()=>crypto.randomUUID()},Date:FakeDate,
  console,modal,document:{hidden:false},saving:false,zone:()=>zone,today:()=>P.today(zone,now),
  button:(...a)=>a[1],foot:(...a)=>a.join(' '),note:x=>x,hint:x=>x,submit:x=>x,
  show:(title,html,callback)=>{modal.open=true;dialog={title,html,callback}},hide:()=>{modal.open=false},
  update:async fn=>fn(state),toast:x=>notices.push(x)}
 vm.createContext(ctx)
 vm.runInContext(fs.readFileSync(require.resolve('../dist/profile.js'),'utf8'),ctx)
 ctx.actions.learnerAutomation()
 assert.equal(dialog.title,'Study automation');assert.match(dialog.html,/Adapt upcoming lessons/);assert.match(dialog.html,/Automatically find time/);assert.match(dialog.html,/Without permission to check an external calendar/)
 await dialog.callback({has:name=>['adapt','catchUp'].includes(name)})
 assert.equal(state.learner.automation.catchUp,true);assert.equal(state.learner.automation.adapt,true)
 assert.equal(state.sessions.length,2);assert.equal(state.planChanges.length,1);assert.ok(notices.some(n=>/missed lesson moved/.test(n)))
 await ctx.runLearnerAutomation({force:true});assert.equal(state.sessions.length,2)
})
test('full and brief generated prompts include automatic teaching direction and correct available minutes',()=>{
 const D=require('../dist/core.js'),profile={type:1,zone,language:'English',tone:D.styles[0],level:D.levels[0],age:D.ageBands[0],stage:D.stages[0]}
 const s={...make('next','2027-01-06'),title:'A long title '.repeat(15),goal:'Understand',path:'School',focus:'A very long focus '.repeat(10),minutes:20}
 const state=initial([s]);state.learner.checkins[s.date]={minutes:8,energy:'tired',suggestedMinutes:8}
 const result=L.adaptationFor(state,s,s.date,{now}),adjusted={...s,minutes:result.minutes,adaptiveDirection:result.direction}
 const materials=[{id:'source-a',title:'Planning notes'}]
 const full=D.prompt(profile,adjusted,materials,'audio'),brief=D.compactPrompt(profile,adjusted,materials,'audio')
 assert.match(full,/8 minutes/);assert.match(full,/Focus on one key idea/);assert.match(brief,/8 min/);assert.match(brief,/Adapt: Focus on one key idea/);assert.match(brief,/Use the selected sources\. End with a question and answer\./);assert.ok(brief.length<=500)
})
