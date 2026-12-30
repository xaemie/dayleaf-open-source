const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Dayleaf=require('../dist/core.js'),Planner=require('../dist/calendar.js'),Shelf=require('../dist/storage.js'),Materials=require('../dist/materials.js');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8'),day='2026-12-29';
function page(state){
  const root={},bar={};
  const context=vm.createContext({Dayleaf,Planner:{...Planner,today:()=>day},Shelf,Materials,state,navigator:{onLine:true},localStorage:{setItem(){},removeItem(){}},document:{querySelector:selector=>selector==='#main'?root:selector==='#bar'?bar:{},documentElement:{classList:{toggle(){}},style:{setProperty(){}}}}});
  for(const f of ['themes.js','art.js','app.js','profile.js'])vm.runInContext(read(f),context);
  vm.runInContext('data=state; overview()',context);
  return root.innerHTML;
}
test('Today has one primary lesson action and collapses management actions in native More disclosure',()=>{
  const s=Shelf.empty();s.profile={type:1,answers:[1,1,1]};
  s.sessions.push({...Dayleaf.sampleSession(0,day),demo:false,id:'one'},{...Dayleaf.sampleSession(1,day),demo:false,id:'two'});
  const html=page(s),hero=html.slice(0,html.indexOf('</section>'));
  assert.equal((hero.match(/class="btn primary\b/g)||[]).length,1);
  const menu=hero.match(/<details class="layout-menu hero-menu">([\s\S]*?)<\/details>/)?.[1];assert.ok(menu);
  assert.deepEqual([...menu.matchAll(/data-act="([^"]+)"/g)].map(m=>m[1]),['new','learnerCheckIn','installApp']);
  assert.match(hero,/data-act="moveSession"/);assert.doesNotMatch(html,/data-act="more"/);
  assert.match(html,/data-id="two"/);
});
test('an actual mobile-friendly disclosure stylesheet preserves native collapse and one-column layouts',()=>{
  const css=read('worlds-layout.css');
  assert.match(css,/\.layout-menu:not\(\[open\]\)>\.layout-menu-body\{display:none\}/);
  assert.match(css,/\.layout-menu>summary:focus-visible/);
  assert.match(css,/@media\(max-width:760px\)/);
  assert.match(css,/\.returning-below\{grid-template-columns:1fr\}/);
  assert.match(css,/\.schedule-refined\{grid-template-columns:1fr\}/);
});

test('Today More stays relevant for empty, material-ready and locked plans',()=>{
  const s=Shelf.empty();s.profile={type:0,answers:[0,0,0]};
  const actions=()=>[...page(s).match(/<details class="layout-menu hero-menu">([\s\S]*?)<\/details>/)[1].matchAll(/data-act="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(actions(),['learnerCheckIn','installApp']);
  s.materials.push({id:'a',title:'Study note',kind:'note',body:'A note for study.'});
  assert.deepEqual(actions(),['learnerCheckIn','installApp']);
  s.sessions.push({...Dayleaf.sampleSession(0,day),demo:false,id:'locked',locked:true});
  assert.deepEqual(actions(),['new','learnerCheckIn','installApp']);
});
