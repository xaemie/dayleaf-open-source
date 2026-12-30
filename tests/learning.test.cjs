const {test}=require('node:test')
const assert=require('node:assert/strict')
const D=require('../dist/core.js')
const profile={type:1,age:'25–34',name:'PrivateFirstName',language:'French',level:'New to this',stage:'College or university',context:'fashion design',tone:D.styles[0]}
const materials=[{title:'Lecture',focus:'first example',body:'PRIVATE CONTENT'},{title:'Book',focus:'Chapter 3'}]
const s=D.sampleSession(0,'2026-12-29')
test('Votes use majority or first answer on a tie, with editable preferences',()=>{
  assert.equal(D.personality([0,3,3]),3)
  assert.equal(D.personality([2,1,0]),2)
  assert.throws(()=>D.personality([2,4,2]))
  assert.throws(()=>D.personality([2]))
})
test('Personal prompts require a profile and selected sources',()=>{
  assert.throws(()=>D.prompt(null,s,materials,'audio'))
  assert.throws(()=>D.prompt(profile,s,[],'video'))
})
test('Full prompts adapt to context and use only source titles and focus cues',()=>{
  const msg=D.prompt(profile,s,materials,'audio')
  for(const word of ['30 minutes','two hosts','French','College or university','Chapter 3','first example','fashion design','numbered steps','after breakfast','morning'])assert.ok(msg.includes(word))
  assert.doesNotMatch(msg,/PrivateFirstName|25–34|PRIVATE CONTENT|calendar|upload|email/i)
  assert.match(D.prompt({...profile,age:'Under 18'},s,materials,'video'),/young learner/)
})
test('The three formats and different study times generate distinct directions',()=>{
  const graphic=D.prompt(profile,{...s,time:'13:00',path:'School',goal:'Prepare for an exam'},materials,'graphic')
  assert.match(graphic,/high contrast/)
  assert.match(graphic,/exam-style/)
  assert.match(graphic,/afternoon/)
  assert.doesNotMatch(graphic,/hosts/)
  const video=D.prompt({...profile,type:3},{...s,time:'19:00'},materials,'video',1)
  assert.match(video,/scene/)
  assert.match(video,/after a night/)
  assert.match(video,/Session 2/)
  assert.match(video,/decision and a consequence/)
  assert.match(video,/memory/)
})
test('Compact option fits 500 characters across long inputs',()=>{
  for(const type of [0,1,2,3])for(const key of Object.keys(D.formats))for(const goal of Object.keys(D.goals)){
    const prompt=D.compactPrompt({...profile,age:'Under 18',type,language:'x'.repeat(42),context:'y'.repeat(80),level:'Some knowledge'},
      {...s,title:'t'.repeat(90),goal,time:'14:00',minutes:240,focus:'z'.repeat(180)},materials,key,2)
    assert.ok(prompt.length<=500,prompt.length)
    assert.ok(prompt.includes(D.formats[key].name))
    assert.ok(prompt.includes(goal))
  }
})
test('A note packet contains only selected written notes',()=>{
  assert.equal(D.notePacket(materials),'Lecture\n\nPRIVATE CONTENT')
  assert.equal(D.notePacket([]),'')
})
test('The sample day is composed of three independent example sources',()=>{
  const sources=D.sampleSources()
  assert.deepEqual(sources.map((m,i)=>D.sampleSession(i,'2027-01-01').sourceIds[0]),sources.map(m=>m.id))
  assert.ok(sources.every(m=>m.demo&&m.body.length>300))
})
