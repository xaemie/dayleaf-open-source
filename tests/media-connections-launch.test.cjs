const test=require('node:test'),assert=require('node:assert/strict'),M=require('../dist/materials.js'),E=require('../dist/extractors.js'),zlib=require('node:zlib')
test('Subtitle import keeps exact time windows; strips presentation markup without executing it',()=>{
 const input='WEBVTT\n\nNOTE this block\n00:00:01.000 --> 00:00:02.000\nIgnore this note\n\n00:00:05.500 --> 00:00:07.000\n<b>Project</b> owners &amp; deadlines\n\n00:01:00.000 --> 00:01:03.000\nThe next example.';
 const t=M.transcript(input,'vtt');assert.equal(t.timed,true);assert.equal(t.passages.length,2);assert.equal(t.passages[0].start,5.5);assert.equal(t.passages[0].end,7);assert.equal(t.passages[0].text,'Project owners & deadlines');assert.equal(t.passages[1].start,60)
 assert.equal(M.timestamp('01:02:03,009'),3723.009);assert.equal(M.timestamp('00:59:59.002'),3599.002);assert.equal(M.timestamp('00:70:00'),null);assert.equal(M.timestamp('-1'),null)
 assert.throws(()=>M.transcript('bad --> time','srt'),/No readable subtitle/)
});
test('Transcript text can be attached separately; replacement preserves original and visual observations',()=>{
 let rec={title:'Lecture',file:true,filename:'lecture.mp4',body:'Own notes',bytes:1024,mediaInfo:{duration:120},passages:[]}
 rec=M.addVisualNote(rec,5,'A chart shows a green arrow.','Sales grew.');const visual=rec.passages[0]
 rec=M.attachTranscript(rec,'First words spoken','txt','old.txt');assert.equal(rec.transcriptInfo.timed,false)
 rec=M.attachTranscript(rec,'1\n00:00:02,000 --> 00:00:09,000\nCorrected speech','srt','new.srt')
 assert.equal(rec.file,true);assert.equal(rec.filename,'lecture.mp4');assert.deepEqual(rec.passages[0],visual);assert.equal(rec.passages[1].text,'Corrected speech');assert.equal(rec.transcriptInfo.timed,true);assert.equal(rec.passages[1].kind,'transcript');assert.equal(M.search([rec],{query:'corrected'})[0].hit.start,2)
 assert.throws(()=>M.addVisualNote(rec,200,'Outside duration'),/inside this video/)
});
test('Standalone subtitle extraction preserves speech timestamps',async()=>{
 const r=await M.extract(new File(['1\n00:00:10,000 --> 00:00:13,000\nA real source.'],'lecture.srt',{type:'text/plain'}))
 assert.equal(r.passages[0].start,10);assert.equal(r.passages[0].kind,'transcript')
});
test('Adjacent short captions are grouped while preserving exact range and readable text',()=>{
 const r=M.transcript('1\n00:00:05,000 --> 00:00:07,000\nOne statement\n\n2\n00:00:07,500 --> 00:00:10,000\ncontinues here.\n\n3\n00:01:00,000 --> 00:01:02,000\nDifferent example.','srt')
 assert.equal(r.passages.length,2);assert.equal(r.passages[0].start,5);assert.equal(r.passages[0].end,10);assert.equal(r.passages[0].text,'One statement continues here.')
});
test('Audio/video detection accepts recognised file suffixes but never invents content',async()=>{
 assert.equal(M.mediaKind({name:'speech.wav',type:''}),'audio');assert.equal(M.mediaKind({name:'lesson.mp4',type:''}),'video')
 const r=await M.extract(new File(['not media'],'lesson.mp4',{type:'video/mp4'}));assert.equal(r.status,'manual');assert.equal(r.passages.length,0);assert.match(r.message,/Attach a transcript/)
});
test('Local speech adapter builds VTT only from real recogniser word results',()=>{
 const vtt=E.speechVtt([{result:[{start:0.23,end:.54,word:'project'},{start:.55,end:1.2,word:'owners'}],text:'project owners'}]);const r=M.transcript(vtt,'vtt')
 assert.equal(r.passages[0].start,.23);assert.equal(r.passages[0].end,1.2);assert.equal(r.passages[0].text,'project owners')
 assert.throws(()=>E.speechVtt([{text:'words with no times'}]),/No timed speech/)
 const m=M.attachTranscript({passages:[]},vtt,'vtt','Local model transcript','local speech model')
 assert.match(m.passages[0].location,/Local speech transcript/);assert.equal(m.passages[0].origin,'local speech model')
});
test('Model validation distinguishes gzip archives and rejects unsupported data',async()=>{
 const f=new Blob([zlib.gzipSync(Buffer.alloc(2048,3))]);assert.equal(await E.validateSpeechModel(f),2048)
 await assert.rejects(E.validateSpeechModel(new Blob(['not a model'])),/gzip-compressed/)
 const c=new AbortController();c.abort();await assert.rejects(E.validateSpeechModel(f,{signal:c.signal}),/cancelled/)
});
test('Speech worker events finish, fail and cancel without leaving listeners running',async()=>{
 const t=new EventTarget();const p=E.eventResult(t,['result'],{action:()=>t.dispatchEvent(new CustomEvent('result',{detail:{ok:true}}))});assert.deepEqual(await p,{ok:true})
 const c=new AbortController();const q=E.eventResult(t,['result'],{signal:c.signal});c.abort();await assert.rejects(q,/cancelled/)
 await assert.rejects(E.eventResult(t,['result'],{action:()=>t.dispatchEvent(new Event('error'))}),/speech engine failed/)
});
test('Local connections conservatively distinguish same claims, negated claims, opposing terms and numeric differences',()=>{
 const left='Project owners must check deadlines before launch.'
 assert.equal(M.comparison(left,left).relation,'agreement')
 assert.equal(M.comparison(left,'Project owners must not check deadlines before launch.').relation,'difference')
 assert.equal(M.comparison('Increase the baking temperature for these cookies.','Decrease the baking temperature for these cookies.').relation,'difference')
 assert.equal(M.comparison('A company should budget $50 for each training session and reserve time for review.','A company should budget $70 for each training session and reserve time for review.').relation,'difference')
 assert.equal(M.comparison('Customer orders follow capacity.','Customer orders exceed capacity.').relation,'related')
 assert.equal(M.comparison('Ancient clay pots were painted.','Railway delivery plans need attention.'),null)
});
test('Connection suggestions link original evidence and explanation/example complementary relation',()=>{
 const a={id:'a',passages:[{location:'Book one, page 15',text:'A project plan helps the project team check deadlines.'}]},b={id:'b',passages:[{location:'Book two, page 24',text:'For example, the project team checks deadlines and updates its project plan every day.'}]}
 const [c]=M.connections([a,b]);assert.equal(c.relation,'complementary');assert.equal(c.id,'a/b');assert.equal(c.p.location,'Book one, page 15');assert.equal(c.r.location,'Book two, page 24');assert.equal(c.p.text,c.quoteA);assert.equal(c.r.text,c.quoteB);assert.equal(c.pIndex,0);assert.equal(c.rIndex,0)
});
test('Timed media evidence, corrections and original file survive backup and reject malformed metadata',async()=>{
 global.Dayleaf=require('../dist/core.js');global.Planner=require('../dist/calendar.js');const S=require('../dist/storage.js'),D=Dayleaf
 const state=S.empty(),id=D.id(),other=D.id(),blob=new Blob(['clip'],{type:'video/mp4'})
 let m={kind:'video',id,title:'Video',filename:'clip.mp4',mime:'video/mp4',body:'',focus:'',file:true,bytes:blob.size,mediaInfo:{kind:'video',duration:20,width:640,height:480},passages:[]}
 m=M.attachTranscript(m,'1\n00:00:01,000 --> 00:00:02,000\nA real transcript.','srt','words.srt');m=M.addVisualNote(m,4,'A chart.')
 state.materials=[m,{kind:'note',id:other,title:'Note',body:'Review the chart.',focus:''}];state.connectionLabels={[id+'/'+other]:'related'};state.connectionNotes={[id+'/'+other]:'My note'}
 const backup=await S.backup(state,()=>blob),restored=await S.readBackup(backup);assert.deepEqual(restored.state,state);assert.equal(restored.files[0][1].size,4)
 for(const broken of [s=>s.materials[0].mediaInfo.width=-1,s=>s.materials[0].passages[0].end=-1,s=>s.materials[0].transcriptInfo.passages=999,s=>s.connectionLabels[id+'/'+other]='made up']){
  const bad=structuredClone(state);broken(bad);assert.throws(()=>S.validate(bad),/valid Dayleaf/)
 }
});
