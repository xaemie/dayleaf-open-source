const test=require('node:test'),assert=require('node:assert/strict'),A=require('../dist/audio-workshop.js')
const materials=[{id:'m',title:'Design and business notes',body:'Contrast means a visible difference between text and its background. Strong contrast helps readers find the headline on a poster. Profit means the amount left after all costs are paid. A receipt confirms payment for a completed order.'}]
test('study kit keeps the same exact focused source evidence, separates imagined examples and never makes up video',()=>{
 const g=A.studyGuide({session:{title:'Contrast',focus:'Contrast'},materials,profile:{studyGoal:{intention:'Apply it at work'},interests:'PRIVATE SENTINEL'}})
 assert.equal(g.evidence.length,2);assert.ok(g.evidence.every(e=>e.sourceId==='m'))
 assert.ok(g.questions.some(q=>q.question==='What does Contrast mean?'))
 assert.match(g.goalAction,/Pick one work decision/)
 const text=A.studyGuideText(g)
 assert.match(text,/exact excerpts/);assert.match(text,/imagined practice situations/);assert.match(text,/Reference: Design and business notes/);assert.doesNotMatch(text,/Profit means|receipt confirms|PRIVATE SENTINEL/)
 const video=A.studyGuideText(g,true);assert.match(video,/NOT A GENERATED VIDEO/);assert.match(video,/Scene 1/);assert.match(video,/Source: Design and business notes/);assert.doesNotMatch(video,/Profit means|receipt confirms|PRIVATE SENTINEL/)
 const absent=A.studyGuide({session:{title:'Volcanoes',focus:'Volcanoes'},materials})
 assert.equal(absent.hasEvidence,false);assert.equal(absent.scenes.length,0);assert.match(absent.warning,/No readable passage matched/)
})
test('measured cues and chapters are exact, continuous and bounded by the actual WAV runtime; estimate uses PCM byte size',()=>{
 const segments=[{speaker:'A',text:'First claim.',boundary:'sentence'},{speaker:'B',text:'A question.',boundary:'speaker'},{speaker:'A',text:'Pause and think.',boundary:'recall'}]
 const cues=[A.audioCue(segments[0],0,24e3*40),A.audioCue(segments[1],24e3*40,24e3*40),A.audioCue(segments[2],24e3*80,24e3*10)]
 assert.deepEqual(cues.map(c=>[c.start,c.end]),[[0,40],[40,80],[80,90]])
 assert.deepEqual(A.chapters(cues,90).map(c=>[c.start,c.end]),[[0,80],[80,90]])
 assert.equal(A.validCues([{...cues[0],start:1},...cues.slice(1)],90).length,0)
 assert.equal(A.validCues(cues,89).length,0);assert.equal(A.validCues(cues.slice(0,2),90).length,0)
 assert.equal(A.estimatedWavBytes(30),86400044)
})
test('allow-listed learning intention adds an actionable audio exercise without inventing background details',()=>{
 for(const mode of ['podcast','solo','debate']){
  const a=A.build({session:{title:'Contrast',focus:'Contrast'},materials,minutes:8,mode,profile:{studyGoal:{intention:'Apply it at work'},interests:'PRIVATE SENTINEL'}})
  assert.match(a.script,/Pick one work decision you need to make/)
  assert.doesNotMatch(a.script,/PRIVATE SENTINEL|Profit means/)
 }
 assert.equal(A.goalTeachingAction({studyGoal:{intention:'INJECT PRIVATE TEXT'}}),'')
})
