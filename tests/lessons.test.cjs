const {test}=require('node:test'),assert=require('node:assert/strict'),L=require('../dist/lessons.js'),D=require('../dist/core.js')
const profile={type:1,language:'English',level:'Some knowledge',tone:D.styles[0]}
const s={...D.sampleSession(0,'2026-12-29'),title:'Why habits stick',focus:'describe one cue'}
const materials=Array.from({length:6},(_,i)=>({id:String(i),title:'Source '+(i+1),body:i===5?'':'An introductory paragraph\n\nHabits stick with a cue and repeated practice.',filename:'source'+i+'.pdf',file:true}))
test('all formats have distinct full/short prompts and a real provider guide',()=>{
 const a=Object.keys(D.formats).map(f=>D.prompt(profile,s,materials,f,1,{question:'Why habits stick?',includePassages:true}))
 assert.equal(new Set(a).size,5)
 for(const f of Object.keys(D.formats)){assert.ok(L.provider[f].url.startsWith('https://support.google.com/'));assert.ok(D.compactPrompt(profile,s,materials,f,0,L.defaults).length<=500)}
 for(const p of a){assert.match(p,/Source 6/);assert.match(p,/Paragraph 2/);assert.match(p,/recall question/);assert.match(p,/Why habits stick\?/)}
})
test('evidence opt-in and unavailable source remains unavailable',()=>{
 assert.doesNotMatch(D.prompt(profile,s,materials,'audio',0,{}),/repeated practice/)
 const p=L.packet(materials,'Habits stick')
 assert.match(p,/Paragraph 2/);assert.match(p,/Original file: source5.pdf/);assert.match(p,/Original content not available/)
 assert.equal(L.passages(materials,'habits')[5].text,'')
})
test('audio, visual and language preferences are respected',()=>{
 const a=D.prompt(profile,s,materials,'audio',0,{audioMode:'Debate',pace:'Slow',language:'French',pronunciation:'cue'})
 assert.match(a,/debate/);assert.match(a,/slow pace/);assert.match(a,/French/);assert.match(a,/cue/)
 const g=D.prompt(profile,s,materials,'graphic',0,{visualType:'Labelled diagram',colour:'Monochrome high contrast',orientation:'Landscape',textSize:'Extra large'})
 assert.match(g,/labelled diagram/);assert.match(g,/landscape/);assert.match(g,/high contrast/);assert.match(g,/extra large/)
})
test('manual generation tracking prevents duplicate attempt count and requires output',()=>{
 let j=L.transition('audio',{},'Generating in NotebookLM')
 assert.equal(j.attempts,1);j=L.transition('audio',j,'Generating in NotebookLM');assert.equal(j.attempts,1)
 j=L.transition('audio',j,'Needs action');assert.equal(j.attempts,1)
 j=L.transition('audio',j,'Generating in NotebookLM');assert.equal(j.attempts,2)
 assert.throws(()=>L.transition('audio',j,'File ready'));assert.equal(L.job('audio',j,true).status,'File ready')
 assert.equal(L.runtime(2345),'39 min 05 sec');assert.equal(L.runtime(null),'Runtime not measured')
})

test('saved fractional WAV runtime is displayed without changing the stored duration',()=>{
 const output={runtimeSeconds:9.19}
 assert.equal(L.runtime(output.runtimeSeconds),'0 min 09 sec')
 assert.equal(output.runtimeSeconds,9.19)
 assert.equal(L.runtime(59.8),'1 min 00 sec')
 assert.equal(L.runtime(0.12),'Less than 1 sec')
 for(const invalid of [0,-1,null,NaN,Infinity,'9.19'])assert.equal(L.runtime(invalid),'Runtime not measured')
})
