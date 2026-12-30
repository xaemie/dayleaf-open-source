const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),T=require('../dist/tactile-buttons.js')
const read=p=>fs.readFileSync(path.join(__dirname,'../dist',p),'utf8')
test('local button pointer coordinates are bounded and return neutral center',()=>{
 const r={left:10,top:20,width:100,height:50}
 assert.deepEqual(T.position(r,60,45),{'--dl-pointer-x':'50.0%','--dl-pointer-y':'50.0%','--dl-pull-x':'0.00px','--dl-pull-y':'0.00px'})
 assert.deepEqual(T.position(r,1000,-100),{'--dl-pointer-x':'100.0%','--dl-pointer-y':'0.0%','--dl-pull-x':'3.00px','--dl-pull-y':'-1.50px'})
 assert.equal(T.position({...r,width:0},60,45),null)
 assert.equal(T.position(r,NaN,45),null)
})
test('pointer tracking updates once per frame, does not block controls and clears on exit or accessibility preference',()=>{
 const listeners={},windowListeners={},styles=new Map(),root={classList:{contains:()=>false}},mq={matches:false,addEventListener(name,fn){this[name]=fn}},forced={matches:false,addEventListener(name,fn){this[name]=fn}}
 let frameFn=null,id=0
 const doc={documentElement:root,addEventListener:(n,f,o)=>{listeners[n]=[f,o]}}
 const win={matchMedia:s=>s.includes('forced')?forced:mq,requestAnimationFrame:f=>{frameFn=f;return ++id},cancelAnimationFrame:()=>{frameFn=null},addEventListener:(n,f)=>windowListeners[n]=f}
 const el={isConnected:true,contains:()=>false,getBoundingClientRect:()=>({left:0,top:0,width:100,height:50}),style:{setProperty:(k,v)=>styles.set(k,v),removeProperty:k=>styles.delete(k)}}
 const target={closest:()=>el}
 T.bind(doc,win)
 listeners.pointermove[0]({target,clientX:5,clientY:10})
 listeners.pointermove[0]({target,clientX:80,clientY:40})
 assert.equal(id,1);frameFn();assert.equal(styles.get('--dl-pointer-x'),'80.0%')
 assert.equal(listeners.pointermove[1].passive,true)
 listeners.pointerout[0]({relatedTarget:null});assert.equal(styles.size,0)
 listeners.pointerdown[0]({target,clientX:50,clientY:20});assert.equal(id,2);frameFn();assert.equal(styles.size,4)
 mq.matches=true;mq.change();assert.equal(styles.size,0);listeners.pointermove[0]({target,clientX:20,clientY:20});assert.equal(id,2)
})
test('tactile assets use the same release cache and exclude quiet, disabled controls',()=>{
 const html=read('index.html'),sw=read('sw.js'),js=read('tactile-buttons.js')
 for(const file of ['worlds-tactile.css','worlds-tactile-explorer-planner.css','worlds-tactile-maker-storyteller.css','worlds-tactile-original.css','tactile-buttons.js']){
  assert.ok(html.includes(file+'?v=0.8.3'))
  assert.ok(sw.includes("'./"+file+"'"))
 }
 assert.match(js,/not\(\.layout-menu-body \.btn\)/)
 assert.match(js,/prefers-reduced-motion/)
 assert.match(js,/forced-colors/)
})
test('all 15 design worlds retain unique material rules and accessible fallback',()=>{
 const groups=[
 ['worlds-tactile-explorer-planner.css',['emerald-glass','light-prism','obsidian-observatory','jade-dominoes','magnetic-desk','secret-drawer']],
 ['worlds-tactile-maker-storyteller.css',['ink-garden','leaf-leather','paper-theatre','living-book','silk-current','emerald-stitch']],
 ['worlds-tactile-original.css',['pearl-garden','botanical-porcelain','pressed-nature']]
 ]
 for(const [file,worlds] of groups){
  const css=read(file)
  for(const world of worlds)assert.ok(css.includes('data-design-world="'+world+'"'),world)
  assert.match(css,/prefers-reduced-motion/);assert.match(css,/forced-colors/);assert.match(css,/content:\s*none\s*!important/)
 }
 for(const [file] of groups)assert.match(read(file),/background(?:-image)?:\s*var\(/)
})
