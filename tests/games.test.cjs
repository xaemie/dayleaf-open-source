const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const G=require('../dist/games.js'),R=require('../dist/review.js'),P=require('../dist/calendar.js')
const rnd=()=>.31
const day='2026-12-30',session={id:'s',title:'Profit',focus:'Profit',sourceIds:['m'],date:day,until:day,days:[],minutes:20}
const material={id:'m',title:'Review notes',body:'Profit means money left after expenses. A bakery can make 6 cakes on Friday. An order receipt confirms the agreed amount paid.'}
const set=G.available(G.evidence({},G.sample),rnd)
test('all fifteen games genuinely unlock from the separately labeled sample',()=>{
 assert.equal(G.games.length,15)
 for(const game of G.games)assert.ok(set[game.id].length,game.name)
 assert.equal(G.sample.demo,true)
})
test('real lesson uses only relevant selected passages, no sample substitution or unsupported answers',()=>{
 const data={materials:[material,{id:'other',body:'Profit means an unrelated private phrase.'}],sessions:[session]}
 const es=G.evidence(data,session),s=G.available(es,rnd)
 assert.equal(es.length,1);assert.equal(es[0].text,'Profit means money left after expenses.')
 assert.equal(es[0].sourceId,'m');assert.equal(s.numbers.length,0);assert.equal(s.order.length,0);assert.equal(s.real.length,0);assert.equal(s.time.length,0);assert.equal(s.meaning.length,0)
 assert.ok(s.flip.length&&s.sprint.length)
 assert.ok(Object.values(G.available(G.evidence(data,{...session,focus:'Astronomy'}))).every(x=>!x.length))
})
test('matching and memory pairs compare stable source identifiers and reject same-card or mismatched selections',()=>{
 for(const id of ['meaning','problem']){
  const item=set[id][0]
  for(let i=0;i<item.left.length;i++){const j=item.right.findIndex(c=>c.id===item.left[i].id);assert.ok(G.pairMatch(item,i,j));assert.ok(!G.pairMatch(item,i,(j+1)%item.right.length))}
 }
 const item=set.memory[0];for(let i=0;i<item.tiles.length;i++){
  const j=item.tiles.findIndex((x,k)=>i!==k&&x.pair===item.tiles[i].pair)
  assert.ok(G.memoryMatch(item,i,j));assert.ok(!G.memoryMatch(item,i,i))
 }
})
test('order is based only on explicit first/then/finally and rejects reversed or partial selections',()=>{
 const item=set.order[0],correct=item.list.map(x=>item.items.indexOf(x))
 assert.ok(G.gradeOrder(item,correct));assert.ok(!G.gradeOrder(item,correct.slice(1)));assert.ok(!G.gradeOrder(item,correct.slice().reverse()))
 assert.equal(G.sequence({text:'The baker lists orders, receipts and the price.'}),null)
 assert.deepEqual(item.list,['check the order details','confirm the price','send a receipt'])
})
test('exact grades are evidence-supported; alternative numbers do not match; fill words are in the source',()=>{
 for(const item of [...set.truth,...set.choice,...set.mistake,...set.real,...set.numbers,...set.fill,...set.scramble,...set.sort]){
  assert.ok(G.grade(item,item.answer));assert.ok(!G.grade(item,item.answer+' extra'))
  if(item.options)assert.ok(item.options.includes(item.answer))
  if(item.kind==='entry'||item.kind==='scramble')assert.ok(item.e.text.toLowerCase().includes(item.answer.toLowerCase()))
  if(item.kind==='scramble')assert.equal(item.letters.slice().sort().join(''),[...item.answer].sort().join(''))
 }
 assert.ok(set.flip.every(x=>x.kind==='self'))
})
function ui(initialData={materials:[],sessions:[],done:[],profile:{type:0}}){
 const main={innerHTML:''},actions={},input={},select={},date={},math=Object.create(Math);math.random=rnd
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
 const document={querySelector:key=>key==='#dl-game-answer'?input:key==='#dl-game-lesson'?select:key==='#dl-game-date'?date:null}
 const context=vm.createContext({main,actions,data:initialData,Math:math,document,Review:R,DayleafThemes:require('../dist/themes.js'),P,esc,button:(act,text,i,cls,attrs)=>'<button data-act="'+act+'" class="'+cls+'" '+(attrs||'')+'>'+text+'</button>',attrs:(s,d)=>'data-id="'+s.id+'" data-day="'+d+'"',nextDate:()=>day})
 vm.runInContext(fs.readFileSync(require.resolve('../dist/games.js'),'utf8')+'\nDayleafGames.render("")',context)
 const click=(act,index)=>actions[act]({dataset:{index:String(index)}})
 return {main,actions,select,date,input,click,data:initialData}
}
test('all fifteen game UI rounds complete using real controls, with honest scoring and unchanged personal data',()=>{
 for(const g of G.games){
  const u=ui(),before=JSON.stringify(u.data)
  assert.equal((u.main.innerHTML.match(/data-act="dlGameOpen"/g)||[]).length,15)
  assert.match(u.main.innerHTML,/personal progress is not changed/)
  u.actions.dlGameOpen({dataset:{game:g.id}})
  for(const item of set[g.id].slice(0,5)){
   if(item.kind==='pairs'){
    for(let i=0;i<item.left.length;i++){u.click('dlPairLeft',i);u.click('dlPairRight',item.right.findIndex(x=>x.id===item.left[i].id))}
    continue
   }
   if(item.kind==='memory'){
    const used=new Set();for(let i=0;i<item.tiles.length;i++){if(used.has(i))continue;const j=item.tiles.findIndex((x,k)=>i!==k&&x.pair===item.tiles[i].pair);u.click('dlMemory',i);u.click('dlMemory',j);used.add(i);used.add(j)}
    continue
   }
   if(item.kind==='order'){for(const step of item.list)u.click('dlOrderPick',item.items.indexOf(step));u.actions.dlGameCheck()}
   else if(item.kind==='choice')u.click('dlChoose',item.options.indexOf(item.answer))
   else if(item.kind==='self'){u.actions.dlReveal();assert.match(u.main.innerHTML,/From the lesson/);u.actions.dlSelf({dataset:{correct:'true'}})}
   else {u.input.oninput({target:{value:item.answer}});u.actions.dlGameCheck()}
   assert.match(u.main.innerHTML,/From the lesson/,g.name)
   u.actions.dlGameNext()
  }
  assert.match(u.main.innerHTML,/Round complete!/,g.name);assert.match(u.main.innerHTML,/Your lesson progress and scores stay the same/)
  if(g.id==='flip'){assert.match(u.main.innerHTML,/You checked yourself/);assert.doesNotMatch(u.main.innerHTML,/0 \/ 0/)}
  if(g.id==='time'){assert.match(u.main.innerHTML,/fastest all-right round this visit/)}
  assert.equal(JSON.stringify(u.data),before)
  u.actions.dlGameRetry();assert.doesNotMatch(u.main.innerHTML,/Round complete!/);u.actions.dlGameRoom();assert.match(u.main.innerHTML,/Play & Learn/)
 }
})
test('unmatched lesson disables every unsupported game and offers access to the real lesson',()=>{
 const u=ui({profile:{type:0},sessions:[{...session,focus:'Astronomy'}],materials:[material]})
 u.select.onchange({target:{value:'s'}})
 assert.match(u.main.innerHTML,/0 games ready from this lesson/);assert.equal((u.main.innerHTML.match(/disabled aria-disabled="true"/g)||[]).length,15)
 assert.match(u.main.innerHTML,/data-act="session"/);assert.doesNotMatch(u.main.innerHTML,/personal progress is not changed/)
})
test('a wrong answer, blank answer and mismatched pair do not earn points or fake feedback',()=>{
 const u=ui(),item=set.numbers[0];u.actions.dlGameOpen({dataset:{game:'numbers'}});u.actions.dlGameCheck();assert.match(u.main.innerHTML,/Enter your answer first/)
 u.input.oninput({target:{value:'999'}});u.actions.dlGameCheck();assert.match(u.main.innerHTML,/Look again/)
 u.actions.dlGameRoom();u.actions.dlGameOpen({dataset:{game:'meaning'}});const pair=set.meaning[0],match=pair.right.findIndex(x=>x.id===pair.left[0].id)
 u.click('dlPairRight',match);assert.match(u.main.innerHTML,/Choose a prompt first/)
 u.click('dlPairLeft',0);u.click('dlPairRight',(match+1)%pair.right.length);assert.match(u.main.innerHTML,/Not a match/)
})

test('tappable letter tiles support undo, clear, exact grading and keyboard typing',()=>{
 const u=ui(),item=set.scramble[0];u.actions.dlGameOpen({dataset:{game:'scramble'}})
 const used=new Set();
 for(const letter of item.answer){const i=item.letters.findIndex((x,j)=>x===letter&&!used.has(j));assert.notEqual(i,-1);u.click('dlLetter',i);used.add(i)}
 assert.match(u.main.innerHTML,new RegExp('value="'+item.answer+'"'))
 u.actions.dlUndoLetter();assert.match(u.main.innerHTML,new RegExp('value="'+item.answer.slice(0,-1)+'"'))
 u.actions.dlClearLetters();assert.match(u.main.innerHTML,/id="dl-game-answer".*value=""/)
 used.clear();for(const letter of item.answer){const i=item.letters.findIndex((x,j)=>x===letter&&!used.has(j));u.click('dlLetter',i);used.add(i)}
 u.actions.dlGameCheck();assert.match(u.main.innerHTML,/You nailed it/);assert.match(u.main.innerHTML,/is-right/)
})
test('lesson-first game list exposes real ready filter and correct pair progress',()=>{
 const data={profile:{type:0},sessions:[session],materials:[material],done:[]},u=ui(data)
 assert.match(u.main.innerHTML,/Profit" selected|value="s" selected/)
 assert.doesNotMatch(u.main.innerHTML,/personal progress is not changed/)
 u.actions.dlGameFilter({dataset:{filter:'ready'}});assert.ok((u.main.innerHTML.match(/data-act="dlGameOpen"/g)||[]).length<15);assert.doesNotMatch(u.main.innerHTML,/disabled aria-disabled="true"/)
 u.select.onchange({target:{value:'games-sample'}});assert.match(u.main.innerHTML,/personal progress is not changed/)
 u.actions.dlGameOpen({dataset:{game:'meaning'}})
 assert.match(u.main.innerHTML,/0 of \d+ matched/)
 const pair=set.meaning[0];u.click('dlPairLeft',0);u.click('dlPairRight',pair.right.findIndex(x=>x.id===pair.left[0].id))
 assert.match(u.main.innerHTML,/1 of \d+ matched/)
 assert.match(u.main.innerHTML,/Matched!/)
})


test('game lobby shows just three suggested games and puts the rest behind a native disclosure',()=>{
 const u=ui();const html=u.main.innerHTML;const marker=html.indexOf('class="dl-game-more quiet-options"');assert.ok(marker>0);assert.equal((html.slice(0,marker).match(/data-act="dlGameOpen"/g)||[]).length,3);assert.equal((html.match(/data-act="dlGameOpen"/g)||[]).length,15);assert.match(html,/More games <small>12<\/small>/);
});
test('a completed game can replay just its real missed prompts and keeps lesson progress unchanged',()=>{
 const u=ui(),before=JSON.stringify(u.data),items=set.numbers.slice(0,5)
 u.actions.dlGameOpen({dataset:{game:'numbers'}})
 for(const [i,c] of items.entries()){u.input.oninput({target:{value:i===0?'999':c.answer}});u.actions.dlGameCheck();u.actions.dlGameNext()}
 assert.match(u.main.innerHTML,/1 tricky question/)
 assert.match(u.main.innerHTML,/Try the tricky ones/)
 u.actions.dlGameRetryMissed();assert.match(u.main.innerHTML,/Question 1 of 1/)
 u.input.oninput({target:{value:items[0].answer}});u.actions.dlGameCheck();u.actions.dlGameNext()
 assert.match(u.main.innerHTML,/Round complete!/);assert.doesNotMatch(u.main.innerHTML,/Try the tricky ones/)
 assert.equal(JSON.stringify(u.data),before)
})
