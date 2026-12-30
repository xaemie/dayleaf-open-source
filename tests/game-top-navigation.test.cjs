const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const read=f=>fs.readFileSync(require.resolve('../dist/'+f),'utf8');
const Dayleaf=require('../dist/core.js'),Planner=require('../dist/calendar.js'),Shelf=require('../dist/storage.js'),Materials=require('../dist/materials.js'),Themes=require('../dist/themes.js');
function ui(){
 const state=Shelf.empty();state.profile={type:1,answers:[1,1,1],zone:'Africa/Lagos'};
 const main={dataset:{},removeAttribute(){},focus(){}},bar={},nodes={},items=[];
 Object.defineProperty(bar,'innerHTML',{set(v){this.html=v;items.length=0;for(const m of v.matchAll(/<button [^>]*data-act="([^"]+)" class="btn navlink(?: learn-now)?"([^>]*)>/g)){const n={dataset:{act:m[1]},current:m[2].includes('aria-current="page"'),setAttribute(){this.current=true},removeAttribute(){this.current=false}};items.push(n)}},get(){return this.html}});
 const el={querySelector:s=>s==='#main'?main:s==='#bar'?bar:s==='#modal'?{open:false,close(){}}:(nodes[s]||={dataset:{}}),querySelectorAll:()=>items,documentElement:{dataset:{},classList:{toggle(){}}}};
 const env={Dayleaf,Planner,Shelf,Materials,state,document:el,navigator:{onLine:true},localStorage:{setItem(){},removeItem(){}},DayleafGames:{render(top){main.innerHTML=top+'<section>Game room</section>'},openLesson(){main.roomLesson=true}},scrollTo(){},URL};
 const ctx=vm.createContext(env);ctx.window=ctx;
 vm.runInContext(read('themes.js')+'\nDayleafThemes.apply=()=>{}',ctx); // apply is immutable in some builds; supply known theme mock below
 vm.runInContext(read('art.js')+'\n'+read('app.js')+'\n'+read('review.js'),ctx);
 vm.runInContext("data=state; DayleafThemes.apply=()=>{}; render()",ctx);
 return {ctx,main,bar,items,active:()=>items.filter(x=>x.current).map(x=>x.dataset.act)};
}
test('Play & Learn top route is active for game and lesson entry; Progress resets to Overview and keeps practice/map',async()=>{
 const u=ui();
 assert.deepEqual(u.items.map(x=>x.dataset.act),['today','library','schedule','progress','playLearn','learnNow']);
 assert.deepEqual(u.active(),['today']);assert.equal((u.main.innerHTML.match(/data-act="playLearn"/g)||[]).length,0);
 vm.runInContext('actions.playLearn()',u.ctx);assert.deepEqual(u.active(),['playLearn']);assert.match(u.main.innerHTML,/Game room/);assert.doesNotMatch(u.main.innerHTML,/Progress views/);
 vm.runInContext('actions.reviewGames({dataset:{id:"lesson",day:"2026-12-30"}})',u.ctx);assert.deepEqual(u.active(),['playLearn']);assert.equal(u.main.roomLesson,true);
 vm.runInContext('actions.progress()',u.ctx);assert.deepEqual(u.active(),['progress']);assert.match(u.main.innerHTML,/data-review-view="overview"/);assert.doesNotMatch(u.main.innerHTML,/data-view="games"/);
 await vm.runInContext('actions.reviewTab({dataset:{view:"practice"}})',u.ctx);assert.deepEqual(u.active(),['progress']);
 await vm.runInContext('actions.reviewTab({dataset:{view:"map"}})',u.ctx);assert.deepEqual(u.active(),['progress']);
});
test('small header gives all five destinations comfortable grid cells without hiding the games label',()=>{
 const css=read('worlds-layout.css');assert.match(css,/grid-template-columns:repeat\(6,minmax\(0,1fr\)\)/);assert.match(css,/\.navlink:nth-child\(n\+4\)\{grid-column:span 3\}/);assert.match(css,/\.navlink\[data-act="playLearn"\]/);
});
test('game room, active game and completed round each have a real h1 with the same focus class',()=>{
 const games=read('games.js'),css=read('games.css');
 assert.equal((games.match(/<h1 class="dl-game-heading"/g)||[]).length,3);
 assert.match(css,/\.dl-game-hero \.dl-game-heading/);
 assert.match(css,/\.dl-game-top \.dl-game-heading/);
});
