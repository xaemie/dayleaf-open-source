const {test}=require('node:test')
const assert=require('node:assert/strict')
global.Dayleaf=require('../dist/core.js')
global.Planner=require('../dist/calendar.js')
const D=Dayleaf, S=require('../dist/storage.js')
const sample=()=>{
  const state=S.empty(),data=new Map()
  state.profile={name:'Test',type:1,answers:[1,1,1],zone:'Africa/Lagos',context:'',age:D.ageBands[0],stage:D.stages[0],path:D.paths[1],level:D.levels[0],language:'English',tone:D.styles[0]}
  for(const [kind,mime] of [['book','application/pdf'],['audio','audio/mpeg'],['video','video/mp4']]){
    const item={id:D.id(),kind,title:'Sample '+kind,filename:'file',mime,body:'',focus:'',bytes:5,file:true}
    data.set(item.id,new Blob([Uint8Array.of(1,2,3,4,state.materials.length)],{type:mime}))
    state.materials.push(item)
  }
  const note={id:D.id(),kind:'note',title:'École',body:'日本語 · 📚',focus:'p.1'}
  state.materials.push(note)
  const s={...D.sampleSession(0,'2027-01-02'),demo:false,id:D.id(),sourceIds:state.materials.map(m=>m.id)}
  state.sessions.push(s)
  state.done.push(s.id+'/'+s.date)
  state.outputs.push({id:D.id(),format:'graphic',title:'Saved result',day:s.date,session:s.id,link:'https://example.org/lesson'})
  return {state,data}
}
test('Backups preserve multilingual text, plans, lessons and exact file bytes',async()=>{
  const {state,data}=sample()
  const b=await S.backup(state,id=>data.get(id))
  const r=await S.readBackup(b)
  assert.deepEqual(r.state,state)
  assert.equal(r.files.length,3)
  for(const [id,blob] of r.files){
    assert.equal(blob.type,data.get(id).type)
    assert.deepEqual(await blob.arrayBuffer(),await data.get(id).arrayBuffer())
  }
})
test('Refuse truncated backups, missing assets and dangling session pointers',async()=>{
  const {state,data}=sample()
  const b=await S.backup(state,id=>data.get(id))
  await assert.rejects(S.readBackup(b.slice(0,-1)))
  await assert.rejects(S.backup(state,()=>null))
  state.sessions[0].sourceIds=[D.id()]
  const bad=await S.backup(state,id=>data.get(id))
  await assert.rejects(S.readBackup(bad))
})
test('Reject unsafe imports and link protocols',async()=>{
  const {state,data}=sample()
  for(const item of ['javascript:alert(1)','file:///home/user','data:text/html,test','https://user:pass@example.net','blob:null/test','not a URL']){
    assert.equal(S.safeLink(item),'')
    state.outputs[0].link=item
    await assert.rejects(S.readBackup(await S.backup(state,id=>data.get(id))))
  }
  assert.equal(S.safeLink('https://example.org/test'), 'https://example.org/test')
})
test('A fresh empty backup restores before user onboarding',async()=>{
  assert.deepEqual((await S.readBackup(await S.backup(S.empty()))).state,S.empty())
})
