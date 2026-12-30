const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const R=require('../dist/review.js'),D=require('../dist/core.js'),L=require('../dist/learner.js'),P=require('../dist/calendar.js'),day='2026-12-29';
test('celebrations require real records and differ by profile; next steps reflect actual resources',()=>{
 const blank=R.dashboard({materials:[],sessions:[],done:[]},day);
 const empty=R.progressStory(blank,'explorer');assert.equal(empty.hadActivity,false);assert.deepEqual(empty.wins,[]);assert.equal(empty.next.action,'add');assert.match(empty.description,/No activity recorded/);
 const s={...D.sampleSession(0,day),demo:false,id:'one'};
 const state={materials:[],sessions:[s],done:['one/'+day]};
 const completed=R.dashboard(state,day),story=R.progressStory(completed,'planner');
 assert.deepEqual(story.wins,['1 lesson finished']);assert.equal(story.hadActivity,true);assert.notEqual(story.title,R.progressStory(completed,'storyteller').title);
 const due=R.progressStory({...completed,due:[{id:'evidence'}]},'maker');assert.equal(due.next.action,'reviewOpen');assert.equal(due.next.id,'evidence');
});
test('How am I doing entry saves only the actual chosen energy and minutes, gives progress access and honest suggestion',async()=>{
 const state={profile:{type:0,studyMinutes:20},materials:[],sessions:[],done:[]};let shown,actions={};
 const ctx=vm.createContext({data:state,actions,Review:R,Learner:L,DayleafThemes:require('../dist/themes.js'),P,D,I:()=>'',today:()=>day,esc:String,$:()=>null,toast(){},hint:t=>t,note:t=>t,button:(a,t)=>a+':'+t,submit:t=>t,foot:(...t)=>t.join(' '),field:(n,l,v)=>n+' '+l+' '+v,show:(title,html,callback)=>shown={title,html,callback},update:async fn=>fn(state)});
 vm.runInContext(fs.readFileSync(require.resolve('../dist/profile.js'),'utf8'),ctx);
 ctx.actions.learnerCheckIn();assert.equal(shown.title,'How am I doing?');assert.match(shown.html,/progressOverview:See my progress/);assert.match(shown.html,/name="energy"/);assert.match(shown.html,/Need a slower day/);assert.match(shown.html,/No study activity recorded/);
 await shown.callback({get:n=>n==='energy'?'tired':'20'});assert.equal(state.learner.checkins[day].energy,'tired');assert.equal(state.learner.checkins[day].suggestedMinutes,10);assert.match(shown.html,/10 minutes/);assert.match(shown.html,/Your plan remains unchanged/);
});
