const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const Review=require('../dist/review.js'),P=require('../dist/calendar.js'),DayleafThemes=require('../dist/themes.js'),day='2026-12-30';
const safe=x=>String(x??'').replace(/[<>&"]/g,k=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'})[k]);
const button=(act,text,i,cls,a)=>'<button data-act="'+act+'" '+(a||'')+'>'+text+'</button>';
function ui(data,file){const state={data,main:{innerHTML:''},actions:{},Review,P,DayleafThemes,document:{querySelector:()=>null},D:{timeLabel:s=>s},today:()=>day,esc:safe,button,I:()=>'',plural:(n,w)=>n+' '+w+(n===1?'':'s'),$:()=>({}),attrs:()=>'',nextDate:()=>day,tab:'progress',update:async cb=>cb(data)};const ctx=vm.createContext(state);vm.runInContext(fs.readFileSync(require.resolve('../dist/'+file),'utf8'),ctx);return {ctx,...state}}
test('gallery practice landing offers a labeled sample on an empty shelf and never writes sample scores',async()=>{
 const data={profile:{type:0},materials:[],sessions:[],done:[]},u=ui(data,'practice-studio.js'),before=JSON.stringify(data);
 vm.runInContext('PracticeStudio.showLanding();PracticeStudio.render("")',u.ctx);
 assert.match(u.main.innerHTML,/gallery-practice-landing/);assert.match(u.main.innerHTML,/Example only · personal progress is not saved/);
 assert.match(u.main.innerHTML,/data-act="new".*Create/);
 await u.actions.psOpenLanding({dataset:{id:'practice-sample'}})
 assert.match(u.main.innerHTML,/Question 1 of 4/);
 assert.match(u.main.innerHTML,/All practice sets/);
 assert.equal(JSON.stringify(data),before);
 u.actions.psShowLanding();assert.match(u.main.innerHTML,/gallery-practice-landing/)
});
test('gallery practice lists real saved lesson titles and due counts, direct lesson action opens actual source-backed question',async()=>{
 const m={id:'m',title:'Original note',body:'A bakery can make six cakes on Friday.'},s={id:'s',title:'Real lesson',sourceIds:['m'],focus:'bakery',date:day,until:day,days:[],minutes:20},data={profile:{type:0},materials:[m],sessions:[s],done:[]};Review.refreshLesson(data,s,day);
 const u=ui(data,'practice-studio.js');vm.runInContext('PracticeStudio.showLanding();PracticeStudio.render("")',u.ctx);
 assert.match(u.main.innerHTML,/Real lesson/);assert.match(u.main.innerHTML,/data-id="s"/);assert.doesNotMatch(u.main.innerHTML,/Example only/);
 await u.actions.psOpenLanding({dataset:{id:'s'}});assert.match(u.main.innerHTML,/data-phase="question"/);assert.match(u.main.innerHTML,/Real lesson/);
});
test('gallery game room uses direct sample shortcut without changing personal progress',()=>{
 const data={profile:{type:0},materials:[{id:'m',title:'Learning',body:'A bakery can bake six cakes.'}],sessions:[{id:'s',title:'Real lesson',sourceIds:['m'],date:day,until:day,days:[]}],done:[]},u=ui(data,'games.js');
 vm.runInContext('DayleafGames.render("")',u.ctx);assert.match(u.main.innerHTML,/gallery-sample-game/);assert.match(u.main.innerHTML,/data-act="dlGameSample"/);const before=JSON.stringify(data);
 u.actions.dlGameSample();assert.match(u.main.innerHTML,/personal progress is not changed/);assert.match(u.main.innerHTML,/All 15 games/);assert.equal(JSON.stringify(data),before)
});
