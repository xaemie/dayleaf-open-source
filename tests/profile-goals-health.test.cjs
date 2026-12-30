const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const D=require('../dist/core.js'),P=require('../dist/calendar.js'),L=require('../dist/learner.js')
global.Dayleaf=D;global.Planner=P
const S=require('../dist/storage.js')
test('weekly goals use real marked-done sessions, never future or demo items, and distinguish planned minutes',()=>{
 const state=S.empty(),day='2026-12-30'
 state.profile={type:0,studyGoal:{sessionsPerWeek:2,minutesPerWeek:40,intention:'Apply it at work'}}
 const lesson=(id,date,minutes,demo=false)=>({...D.sampleSession(0,date),id,date,minutes,days:[],demo})
 state.sessions=[lesson('a','2026-12-28',20),lesson('b','2026-12-29',25),lesson('c','2026-12-31',40),lesson('d','2026-12-30',50,true),lesson('e','2026-12-27',10)]
 state.done=['a/2026-12-28','a/2026-12-28','b/2026-12-29','c/2026-12-31','d/2026-12-30','e/2026-12-27']
 const r=L.studyGoalSummary(state,day)
 assert.equal(r.start,'2026-12-28');assert.equal(r.end,'2027-01-03')
 assert.equal(r.completedSessions,2);assert.equal(r.completedPlannedMinutes,45)
 assert.equal(r.plannedSessions,3);assert.equal(r.plannedMinutes,85);assert.equal(r.met,true)
 assert.match(L.goalDirection(state.profile),/work decision/)
 state.profile.studyGoal.sessionsPerWeek=3
 assert.equal(L.studyGoalSummary(state,day).met,false)
})
test('goals are opt-in, invalid values are ignored, and intention-only avoids fake target completion',()=>{
 const state=S.empty()
 assert.deepEqual(L.studyGoal(null),{sessionsPerWeek:0,minutesPerWeek:0,intention:'No preference'})
 assert.equal(L.studyGoalSummary(state,'2026-12-30').active,false)
 state.profile={studyGoal:{sessionsPerWeek:-7,minutesPerWeek:99999,intention:'unverified'}}
 const r=L.studyGoalSummary(state,'2026-12-30')
 assert.equal(r.active,false);assert.equal(r.met,false);assert.equal(L.goalDirection(state.profile),'')
 state.profile.studyGoal={sessionsPerWeek:0,minutesPerWeek:0,intention:'Make something useful'}
 assert.match(L.goalDirection(state.profile),/realistic task/)
 assert.equal(L.studyGoalSummary(state,'2026-12-30').met,false)
})
test('file health checks sizes and actual local availability, not file contents or links',async()=>{
 const state=S.empty()
 state.materials=[{id:'a',title:'A',file:true,bytes:3},{id:'b',title:'B',file:true,bytes:12},{id:'note',title:'note',body:'test'},{id:'c',title:'C',file:true,bytes:1}]
 state.outputs=[{id:'d',title:'D',file:true,bytes:2},{id:'link',link:'https://example.test'}]
 const calls=[],progress=[]
 const result=await L.libraryHealth(state,async id=>{calls.push(id);if(id==='a')return {size:3};if(id==='b')return {size:4};if(id==='d')throw Error('storage failure')},(n,total)=>progress.push([n,total]))
 assert.deepEqual(calls,['a','b','c','d']);assert.equal(result.checked,4);assert.equal(result.good,1);assert.equal(result.totalBytes,3);assert.equal(result.complete,false)
 assert.deepEqual(result.issues.map(x=>x.reason),['File size does not match the saved record','File missing','Could not read file from this browser'])
 assert.deepEqual(progress.at(-1),[4,4])
 assert.equal((await L.libraryHealth(S.empty(),()=>{throw Error('should not read')})).complete,true)
})
test('weekly goal editor stores only validated targets, and device preferences remain separate from prompt context',async()=>{
 let view={},state=S.empty()
 state.profile={type:1,language:'English'}
 const actions={},ctx={D,P,S,Learner:L,data:state,actions,today:()=> '2026-12-30',show:(title,html,submit)=>view={title,html,submit},hint:x=>x,field:(name,label,v)=>label+' '+name+' '+v,select:(name,label,list,v)=>label+' '+name+' '+v,button:(id,label)=>id+' '+label,foot:(...x)=>x.join(' '),submit:x=>x,esc:String,modal:{classList:{add(){}}},update:async fn=>fn(state),toast:()=>{},DayleafThemes:{apply(){},resolve:()=>({id:'planner',world:{name:'Jade Dominoes',texture:'Jade'},worldId:'jade-dominoes',icon:'leaf'})},I:()=>''}
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(require.resolve('../dist/profile.js'),'utf8'),ctx)
 actions.studyGoals()
 assert.match(view.html,/Lessons to finish each week/)
 assert.match(view.html,/Planned study minutes each week/)
 assert.match(view.html,/Enter 0/)
 await assert.rejects(view.submit({get:()=>null}),/valid weekly target/)
 await view.submit({get:k=>({goalSessions:'3',goalMinutes:'75',goalIntention:'Prepare for a test'})[k]})
 assert.equal(state.profile.studyGoal.sessionsPerWeek,3);assert.equal(state.profile.studyGoal.minutesPerWeek,75)
 assert.equal(L.promptContext({...state.profile,shareBackground:false,accessibility:'Private',settings:{textSize:'Large'}}),'')
 const src=fs.readFileSync(require.resolve('../dist/profile.js'),'utf8')
 assert.match(src,/delete profile.profileTextSize;delete profile.profileReduceMotion/)
 assert.match(src,/d.settings=\{\.\.\.\(d.settings\|\|\{\}\),\.\.\.deviceSettings\}/)
})
