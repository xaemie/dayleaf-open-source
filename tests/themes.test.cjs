const test=require('node:test');const assert=require('node:assert/strict');const T=require('../dist/themes.js'),D=require('../dist/core.js')
test('each quiz personality receives its own automatic appearance',()=>{
 const expected=['explorer','planner','maker','storyteller']
 for(let i=0;i<4;i++){const type=D.personality([i,i,i]);const t=T.resolve({type})
 assert.equal(t.id,expected[i]);assert.ok(t.action&&t.title&&t.description);assert.equal(T.choices(type)[0].id,'auto')}
 assert.equal(new Set(expected.map((id,type)=>T.resolve({type,visualTheme:id}).name)).size,4)
 assert.equal(T.resolve(null).id,'original')
})
test('appearance is restricted to the current profile, invalid backup values fall back',()=>{
 const p={type:1,visualTheme:'storyteller'}
 assert.equal(T.resolve(p).id,'planner');assert.equal(T.resolve(p).worldId,'jade-dominoes');assert.equal(p.type,1)
 assert.equal(T.resolve({type:1,visualTheme:'<script>'}).id,'planner')
 assert.equal(T.resolve({type:99}).id,'original');assert.equal(T.resolve({type:0,visualTheme:'original'}).id,'explorer')
})
test('theme accent and dark surface combinations have readable contrast',()=>{
 function luminance(hex){const a=hex.slice(1).match(/../g).map(n=>parseInt(n,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return a[0]*.2126+a[1]*.7152+a[2]*.0722}
 for(const t of T.themes){const [dark,,accent]=t.colors;assert.ok((luminance(accent)+.05)/(luminance(dark)+.05)>7,t.id)}
})
test('one licensed font is packaged and used in headings, controls and progress',()=>{
 const fs=require('node:fs'),path=require('node:path')
 const p=path.join(__dirname,'../dist'),css=fs.readFileSync(path.join(p,'style.css'),'utf8'),review=fs.readFileSync(path.join(p,'review.css'),'utf8')
 assert.match(css,/font-family:"Glacial Indifference"/)
 assert.match(css,/h1,h2,h3,\.typecard h3,\.review-stats strong,button,input,textarea,select,dialog\{font-family:var\(--sans\)/)
 assert.doesNotMatch(review,/font-family:Georgia/)
 for(const n of ['GlacialIndifference-Regular.woff2','GlacialIndifference-Bold.woff2','OFL.md'])assert.ok(fs.statSync(path.join(p,'vendor/fonts',n)).size>0)
})
test('exactly fifteen design worlds belong to the correct five learning groups',()=>{
 const expected={explorer:['emerald-glass','light-prism','obsidian-observatory'],planner:['jade-dominoes','magnetic-desk','secret-drawer'],maker:['ink-garden','leaf-leather','paper-theatre'],storyteller:['living-book','silk-current','emerald-stitch'],original:['pearl-garden','botanical-porcelain','pressed-nature']}
 assert.equal(T.worlds.length,15)
 assert.equal(new Set(T.worlds.map(w=>w.id)).size,15)
 for(const [index,[base,ids]] of Object.entries(Object.entries(expected))){
   const type=Number(index)===4?null:Number(index)
   assert.deepEqual(T.worlds.filter(w=>w.base===base).map(w=>w.id),ids)
   assert.equal(T.resolve({type,visualTheme:base}).worldId,ids[0])
   assert.equal(T.choicePreference(base,type),ids[0])
   for(const id of ids){
     const p={type,visualTheme:id},result=T.resolve(p)
     assert.equal(result.worldId,id);assert.equal(result.id,base)
     assert.equal(p.type,type);assert.ok(result.world.texture);assert.ok(result.world.name)
   }
 }
 for(let type=0;type<4;type++){
   assert.equal(T.resolve({type,visualTheme:'auto'}).worldId,Object.values(expected)[type][0])
   assert.equal(T.choices(type).length,4);assert.deepEqual(T.choices(type).slice(1).map(x=>x.id),Object.values(expected)[type])
   assert.equal(T.choices(type)[0].id,'auto')
 }
 assert.equal(T.resolve(null).worldId,'pearl-garden');assert.deepEqual(T.choices(null).slice(1).map(x=>x.id),expected.original)
 assert.equal(T.resolve({type:2,visualTheme:'<script>'}).worldId,'ink-garden')
})
test('world display and startup hint are separate from persisted learning choice',()=>{
 const fs=require('node:fs'),vm=require('node:vm')
 const hints=new Map(),dataset={},ctx={document:{documentElement:{dataset}},localStorage:{setItem:(k,v)=>hints.set(k,v),removeItem:k=>hints.delete(k)}}
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(require.resolve('../dist/themes.js'),'utf8'),ctx)
 vm.runInContext("DayleafThemes.apply({type:1,visualTheme:'secret-drawer'},true)",ctx)
 assert.equal(dataset.learningTheme,'planner');assert.equal(dataset.designWorld,'secret-drawer')
 assert.equal(hints.get('dayleaf-world'),'secret-drawer')
 vm.runInContext("DayleafThemes.apply({type:1,visualTheme:'auto'},false)",ctx)
 assert.equal(dataset.learningTheme,'planner');assert.equal(dataset.designWorld,'jade-dominoes')
 assert.equal(hints.get('dayleaf-world'),'secret-drawer','preview never writes a saved hint')
 vm.runInContext('DayleafThemes.apply(null,true)',ctx)
 assert.equal(dataset.designWorld,'pearl-garden');assert.equal(hints.size,0)
})
test('startup uses a verified matching world hint and rejects inappropriate legacy hints',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),src=fs.readFileSync(require.resolve('../dist/entry.js'),'utf8')
 function load(hints){
   const dataset={},classes=[]
   vm.runInNewContext(src,{window:{},document:{documentElement:{dataset,classList:{add:v=>classes.push(v)}},addEventListener(){}},localStorage:{getItem:k=>hints[k]||null},setTimeout:()=>0,clearTimeout(){}})
   return {dataset,classes}
 }
 let r=load({'dayleaf-world':'emerald-stitch'})
 assert.equal(r.dataset.designWorld,'pearl-garden');assert.deepEqual(r.classes,[])
 r=load({'dayleaf-has-profile':'1','dayleaf-learning-group':'planner','dayleaf-theme':'planner','dayleaf-world':'secret-drawer'})
 assert.equal(r.dataset.designWorld,'secret-drawer');assert.equal(r.dataset.learningTheme,'planner')
 r=load({'dayleaf-has-profile':'1','dayleaf-learning-group':'planner','dayleaf-theme':'planner','dayleaf-world':'silk-current'})
 assert.equal(r.dataset.designWorld,'jade-dominoes')
 r=load({'dayleaf-has-profile':'1','dayleaf-theme':'<script>','dayleaf-world':'<script>'})
 assert.equal(r.dataset.designWorld,'pearl-garden')
 r=load({'dayleaf-has-profile':'1','dayleaf-theme':'planner','dayleaf-world':'secret-drawer'})
 assert.equal(r.dataset.designWorld,'pearl-garden','older cross-profile hints use neutral startup until reading actual data')
})
