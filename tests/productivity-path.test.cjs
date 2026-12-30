const {test}=require('node:test'),assert=require('node:assert/strict'),R=require('../dist/planning.js'),P=require('../dist/calendar.js'),D=require('../dist/core.js');
const day='2027-01-05',zone='Africa/Lagos',now=P.instant(day,'13:30',zone);
const make=(id,date=day,extra={})=>({...D.sampleSession(0,date),demo:false,id,sourceIds:['m'],time:'07:00',minutes:20,...extra});
const state=sessions=>({profile:{zone,studyMinutes:30},sessions,done:[],outputs:[],learner:{checkins:{}},planPrefs:{days:[1,2,3,4,5],dailyMinutes:30,quietStart:'22:00',quietEnd:'06:00'}});
test('Today resumes newest actual unfinished playback, never completed or excluded occurrences',()=>{
 const yesterday=P.plus(day,-1),s=state([make('a'),make('older',yesterday),make('finished',yesterday),make('excluded',yesterday,{excludedDates:[yesterday]})]);
 const o=(id,session,date,extra={})=>({id,session,day:date,file:true,format:'audio',runtimeSeconds:100,resume:{seconds:30,updatedAt:date+'T10:00:00Z'},...extra});
 s.outputs=[o('old','older',yesterday),o('played','finished',yesterday,{resume:{finished:true,seconds:50,updatedAt:day+'T12:00:00Z'}}),o('removed','excluded',yesterday)];
 const path=R.dayPath(s,day,{now,zone});assert.equal(path.next.s.id,'older');assert.equal(path.next.output.id,'old');
 s.done.push('older/'+yesterday);assert.equal(R.dayPath(s,day,{now,zone}).next.s.id,'a');
});
test('daily target counts only finished planned minutes, respects check-in and chooses current quick lesson first',()=>{
 const s=state([make('old'),make('quick',day,{startedAt:new Date(now).toISOString(),time:'13:30',minutes:10})]);
 s.learner.checkins[day]={suggestedMinutes:15};s.done=['old/'+day];
 const x=R.dayPath(s,day,{now,zone});assert.equal(x.goal,15);assert.equal(x.plannedMinutes,30);assert.equal(x.finishedMinutes,20);assert.equal(x.remaining,0);assert.equal(x.next.s.id,'quick');
 s.learner.automation={catchUp:true,shorten:true};assert.ok(!R.autoCatchUp(s,{now:now+3600000,zone}).changes.some(c=>c.before.id==='quick'));
});
test('manual plan workload warnings identify recurring rest, quiet and over-budget dates without modifying plans',()=>{
 const e=make('existing',day,{time:'12:00',minutes:20}),s=make('new',day,{days:[2,6],until:'2027-01-09',time:'21:50',minutes:25});
 const w=R.workloadWarnings([s],[e],state([]).planPrefs,zone);
 assert.deepEqual(w.quiet,[day,'2027-01-09']);assert.deepEqual(w.rest,['2027-01-09']);assert.deepEqual(w.over,[{day,minutes:45}]);assert.equal(s.time,'21:50');
});
test('manual move suggests full-length safe slot before shortened one and avoids external busy and rest',()=>{
 const old=make('old','2027-01-04'),existing=make('a',day,{time:'09:00',minutes:20}),s=state([old,existing]);
 const busy=[{start:P.instant('2027-01-06','06:00',zone),end:P.instant('2027-01-06','22:00',zone)}];
 const result=R.suggestMove(s,old,old.date,{now,zone,busy});assert.equal(result.date,'2027-01-07');assert.equal(result.minutes,20);assert.equal(result.shorter,false);
 assert.equal(s.sessions.length,2);assert.equal(R.suggestMove(s,{...old,locked:true},old.date,{now,zone}),null);
});
test('Today renders the actual resumed lesson, a single primary action, daily and optional weekly targets',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),Shelf=require('../dist/storage.js'),Materials=require('../dist/materials.js');
 const actual=state([make('current'),make('resume',P.plus(day,-1)),make('finished',day,{time:'10:00',minutes:10})]);
 actual.profile.type=1;actual.profile.answers=[1,1,1];actual.materials=[];actual.done=['finished/'+day];
 actual.outputs=[{id:'saved',session:'resume',day:P.plus(day,-1),file:true,format:'audio',runtimeSeconds:100,resume:{seconds:34}}];
 const root={},ctx=vm.createContext({Dayleaf:D,Planner:{...P,today:()=>day},Shelf,Materials,PlanRules:R,Learner:{studyGoalSummary:()=>({active:true,goal:{sessionsPerWeek:4,minutesPerWeek:100},completedSessions:1,completedPlannedMinutes:10,met:false})},state:actual,document:{querySelector:s=>s==='#main'?root:{}}});
 for(const f of ['themes.js','art.js','app.js','profile.js'])vm.runInContext(fs.readFileSync(require.resolve('../dist/'+f),'utf8'),ctx);
 vm.runInContext('data=state; overview()',ctx);
 assert.match(root.innerHTML,/Continue at 0:34/);assert.match(root.innerHTML,/data-id="saved"/);assert.match(root.innerHTML,/data-id="current"/);
 assert.match(root.innerHTML,/10 of 30 planned minutes finished/);assert.match(root.innerHTML,/1 \/ 4 finished lessons/);assert.match(root.innerHTML,/10 \/ 100 planned minutes finished/);
 const hero=root.innerHTML.slice(0,root.innerHTML.indexOf('</section>'));assert.equal((hero.match(/class="btn primary\b/g)||[]).length,1);
});

test('a deliberately moved Start Now session is not falsely marked as already started on its replacement date',()=>{
 const original=make('a',day,{startedAt:new Date(now).toISOString()}),out=R.reschedule([original],original,day,{date:'2027-01-06',time:'09:00',minutes:20,zone});
 assert.ok(out.changed.startedAt);assert.equal(out.added.startedAt,undefined);
});
