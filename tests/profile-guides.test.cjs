const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const G=require('../dist/profile-guides.js'),T=require('../dist/themes.js'),A=require('../dist/audio-workshop.js')
test('four distinct visual introductions and four matching navigation prompts',()=>{
 const ids=['Explorer','Planner','Maker','Storyteller'],all=G.all()
 for(let i=0;i<4;i++){
  const intro=G.video(i,'intro'),nav=G.video(i,'navigation')
  assert.ok(intro.includes(ids[i]));assert.ok(nav.includes(ids[i]));assert.match(intro,/VIDEO 1/);assert.match(nav,/VIDEO 2/)
  assert.match(nav,/Today, Library, Schedule and Progress/)
  assert.match(nav,/real mobile layout/)
  assert.ok(nav.includes(G.get(i).steps[0][2]))
  assert.ok(fs.statSync(path.join(__dirname,'../dist',T.resolve({type:i}).picture)).size>0)
 }
 assert.equal((all.match(/VIDEO [12] —/g)||[]).length,8)
 assert.notEqual(G.video(0),G.video(1))
})
test('the teaching preference changes the audio dialogue, not just appearance',()=>{
 const base={session:{title:'Business profits',focus:'profit and costs'},materials:[{id:'a',title:'Business',body:'Profit is money left after paying all business expenses. A price should cover costs and allow profit.'}],minutes:3}
 const map=['Follow one question','Here is our plan','Imagine doing the task','Keep the opening situation']
 for(let i=0;i<4;i++)assert.ok(A.build({...base,profile:{type:i,visualTheme:'original'}}).script.includes(map[i]))
})
test.skip('eight real videos, optional subtitle tracks, poster frames and raised art are bundled',()=>{
 const dir=path.join(__dirname,'../dist'),manifest=fs.readFileSync(path.join(dir,'studio-videos.js'),'utf8')
 const ids=['explorer','planner','maker','storyteller']
 for(const id of ids){
  const raised=fs.readFileSync(path.join(dir,id+'-raised.webp'));assert.ok(raised.includes(Buffer.from('ALPH'))||raised.includes(Buffer.from('VP8L')),id+' transparent WebP')
  for(const k of ['intro','navigation']){
   const base=id+'-'+k;assert.ok(manifest.includes(base));assert.ok(fs.statSync(path.join(dir,base+'.mp4')).size>100000)
   assert.match(fs.readFileSync(path.join(dir,base+'.vtt'),'utf8'),/^WEBVTT/)
   assert.ok(fs.statSync(path.join(dir,base+'-poster.jpg')).size>1000)
  }
 }
})
test('learner guides render both finished videos and steps, without production prompts or prompt controls',()=>{
 const vm=require('node:vm'),src=fs.readFileSync(path.join(__dirname,'../dist/profile-guide-ui.js'),'utf8')
 for(let i=0;i<4;i++){
  let html='',title=''
  const data={profile:{type:i}},actions={}
  vm.runInNewContext(src,{data,actions,DayleafGuides:G,DayleafThemes:T,DayleafVideoAssets:['explorer','planner','maker','storyteller'].flatMap(id=>[id+'-intro',id+'-navigation']),esc:String,I:()=>'',show:(t,h)=>{title=t;html=h},foot:(...x)=>x.join(' '),button:(id,label)=>id+' '+label})
  actions.profileStudioGuide()
  assert.match(title,/studio guide/)
  assert.equal((html.match(/<video /g)||[]).length,2)
  assert.match(html,/Find your way around/)
  assert.doesNotMatch(html,/Make an introduction video|[Vv]ideo prompt|Copy introduction prompt|Download both prompts|Download all eight prompts/)
  assert.equal(typeof actions.copyIntroVideo,'undefined')
 }
})
