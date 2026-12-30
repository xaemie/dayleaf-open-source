const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const F=require('../dist/lesson-focus.js'),R=require('../dist/review.js'),PS=require('../dist/practice-studio.js'),A=require('../dist/audio-workshop.js'),P=require('../dist/calendar.js')
const day='2026-12-30'
const contrast=['Contrast means a visible difference between text and its background.','Strong contrast helps readers find the headline on a poster.']
const profit='Profit means the amount left after all costs are paid.'
const receipt='A receipt confirms payment for a completed order.'
const mat={id:'m',title:'Studio notes',body:contrast.join(' ')+'\n\n'+profit+' '+receipt}
const materials=[mat],session=t=>({id:t,title:t,focus:t,sourceIds:['m'],time:'07:00',date:day,minutes:30})
const scope=t=>F.select(materials,session(t))
const quotes=cards=>new Set(cards.map(x=>x.quote))
test('roadmap two-topic regression: select focus before generating practice; no receipt question in either topic',()=>{
 assert.deepEqual(scope('Contrast').evidence.map(x=>x.text),contrast)
 assert.deepEqual(scope('Profit').evidence.map(x=>x.text),[profit])
 const d={materials,sessions:[session('Contrast'),session('Profit')]}
 for(const s of d.sessions)R.refreshLesson(d,s,day)
 const c=PS.choose(d,'Contrast','all',day),p=PS.choose(d,'Profit','all',day)
 assert.equal(c.length,2);assert.equal(p.length,1)
 assert.deepEqual(quotes(c),new Set(contrast));assert.deepEqual(quotes(p),new Set([profit]))
 assert.match(c[0].question,/date on a poster disappears into the background/)
 assert.doesNotMatch(c[0].context,/visible difference between text and its background/)
 assert.equal(PS.lessonCards(d,'Contrast').every(x=>contrast.includes(x.quote)),true)
 assert.equal(PS.lessonCards(d,'Profit').every(x=>x.quote===profit),true)
 assert.ok(c.every(x=>x.sourceId==='m'&&mat.body.includes(x.quote)))
})
test('explicit focus overrides a conflicting broad lesson title; no lexical substring or source-title-only match',()=>{
 assert.deepEqual(F.select(materials,{title:'Business Profit and receipts',focus:'Contrast'}).evidence.map(x=>x.text),contrast)
 assert.equal(F.select([{id:'a',title:'Contrast',body:'Contrastingly, this sentence is not about the study topic.'}],{title:'Contrast'}).evidence.length,0)
 assert.equal(F.select([{id:'a',title:'Profit',body:'A receipt confirms payment for a completed order.'}],{title:'Profit'}).evidence.length,0)
 assert.deepEqual(F.select(materials,{title:'Contrast',focus:'Understand and apply the idea'}).evidence.map(x=>x.text),contrast)
})
test('late timed passage is selected in both audio and practice with exact source location',()=>{
 const entries=Array.from({length:320},(_,i)=>({location:'Page '+i,text:'A geological feature contains many layers of different minerals.'}))
 entries.push({location:'00:05:12–00:05:35',text:contrast[0]})
 const m={id:'v',title:'An imported audio transcript',passages:entries}
 const c=F.select([m],session('Contrast')).evidence
 assert.equal(c.length,1);assert.equal(c[0].location,'00:05:12–00:05:35')
 assert.ok(R.generate([m],day,'s','Contrast').every(x=>x.quote===contrast[0]&&x.location===c[0].location))
 assert.deepEqual(A.extractEvidence([m],session('Contrast')).map(x=>x.location),[c[0].location])
})
test('when no relevant text can be found practice stays empty and audio is an honest selected-material overview',()=>{
 const d={materials,sessions:[session('Volcanoes')]}
 assert.equal(R.refreshLesson(d,d.sessions[0],day).available,0)
 assert.deepEqual(PS.choose(d,'Volcanoes','all',day),[])
 const a=A.build({session:d.sessions[0],materials,minutes:30})
 assert.equal(a.overview,true);assert.ok(a.script);assert.ok(a.evidence.length);assert.match(a.script,/Our learning question is: Volcanoes/)
})
test('v0.5.5 saved questions are archived rather than destroyed, and earlier attempts, outputs and relevant recall dates survive',()=>{
 const d={materials,sessions:[],outputs:[{id:'saved-wav',session:'Contrast',audioMode:'debate'}]}
 const previous=R.generate(materials,day,'Contrast','').map(c=>({...c,generation:2,id:c.id.replace('r3-','r2-')}))
 R.add(d,previous)
 const relevant=previous.find(c=>c.type==='flashcard'&&c.quote===contrast[0])
 const offTopic=previous.find(c=>c.type==='flashcard'&&c.quote===receipt)
 R.record(d,relevant.id,relevant.answer,'high',day,{selfCheck:true,selfCorrect:true})
 R.record(d,offTopic.id,offTopic.answer,'high',day,{selfCheck:true,selfCorrect:true})
 const attempts=structuredClone(d.review.attempts),output=structuredClone(d.outputs)
 d.sessions=[session('Contrast')]
 assert.ok(!R.due(d,day).some(x=>x.id===offTopic.id))
 assert.equal(R.needsLessonRefresh(d,d.sessions[0],day),true)
 const result=R.refreshLesson(d,d.sessions[0],day)
 assert.equal(result.archived,previous.length)
 assert.deepEqual(d.review.attempts,attempts);assert.deepEqual(d.outputs,output)
 assert.equal(d.review.cards.find(c=>c.id===offTopic.id).status,'archived')
 const rebuilt=d.review.cards.find(c=>c.generation===3&&c.type==='flashcard'&&c.quote===contrast[0])
 assert.equal(rebuilt.lastAttempt,relevant.lastAttempt);assert.equal(rebuilt.due,relevant.due)
 assert.equal(R.needsLessonRefresh(d,d.sessions[0],day),false);assert.equal(R.refreshLesson(d,d.sessions[0],day).added,0)
})
test('changing the lesson focus archives out-of-scope cards; restoring the old focus reuses stored cards, preserving past attempts',()=>{
 const s=session('Contrast'),d={materials,sessions:[s]}
 R.refreshLesson(d,s,day);const first=PS.lessonCards(d,s.id)[0]
 R.record(d,first.id,'Darken the date','high',day,{selfCorrect:true,selfCheck:true})
 const prev=d.review.cards.length
 s.focus='Profit'
 assert.equal(PS.lessonCards(d,s.id).length,0)
 R.refreshLesson(d,s,day);assert.deepEqual(quotes(PS.lessonCards(d,s.id)),new Set([profit]))
 s.focus='Contrast';const r=R.refreshLesson(d,s,day)
 assert.equal(r.added,0);assert.equal(d.review.cards.length,prev+3)
 assert.equal(d.review.cards.find(c=>c.id===first.id).status,'active')
 assert.equal(d.review.attempts.length,1)
})
test('a learner-paused question remains paused and never duplicates during refresh',()=>{
 const s=session('Contrast'),d={materials,sessions:[s]};R.refreshLesson(d,s,day)
 let c=d.review.cards.find(x=>x.type==='flashcard');c.status='faulty';c.faultReason='Needs attention'
 assert.equal(R.refreshLesson(d,s,day).added,0)
 assert.equal(d.review.cards.filter(x=>x.id===c.id).length,1);assert.equal(c.status,'faulty')
})
test('same evidence in genuinely different scripts: two voices challenge a design choice while one presenter works through it',()=>{
 const input={session:session('Contrast'),materials,minutes:30}
 const debate=A.build({...input,mode:'debate'}),solo=A.build({...input,mode:'solo'})
 assert.deepEqual(debate.evidence,solo.evidence);assert.deepEqual(debate.evidence.map(x=>x.text),contrast)
 const withoutLabels=debate.script.replace(/^Host [AB]: /gmi,'')
 assert.notEqual(withoutLabels,solo.script)
 assert.match(debate.script,/Host B: I would keep the delicate palette/)
 assert.match(debate.script,/Choose between larger pale text and darker text/)
 assert.match(debate.script,/Which option would you choose/)
 assert.match(solo.script,/Here’s how I would work it out/)
 assert.match(solo.script,/Make the date a much darker shade/)
 assert.doesNotMatch(solo.script,/I would keep the delicate palette|Host [AB]:/)
 for(const generated of [solo,debate]){
  assert.doesNotMatch(generated.script,/Profit means|receipt confirms/)
  assert.match(generated.warning,/30-min target/);assert.match(generated.warning,/Create this shorter lesson/)
  assert.equal(generated.estimatedMinutes,A.estimate(generated.script))
  assert.ok(generated.estimatedMinutes<30)
 }
 assert.deepEqual(new Set(A.segments(debate.script).map(x=>x.speaker)),new Set(['A','B']))
 assert.ok(A.segments(solo.script,'af_heart','af_bella',1,'solo').every(x=>x.voice==='af_heart'))
})
test('local writer brief follows selected format and passes only relevant material to the optional model',()=>{
 const d=A.writingBrief({session:session('Contrast'),materials,mode:'debate'})
 const s=A.writingBrief({session:session('Contrast'),materials,mode:'solo'})
 assert.match(d,/genuinely different practical choices/);assert.match(s,/one presenter’s voice/)
 for(const b of [d,s]){assert.ok(b.includes(contrast[0]));assert.ok(!b.includes(profit));assert.ok(!b.includes(receipt))}
})
test('real practice workspace action first shows a scenario, then reveals only its source after self-check',async()=>{
 const main={innerHTML:''},actions={},select={},response={value:''},data={materials,sessions:[session('Contrast'),session('Profit')],profile:{type:0},done:[]}
 const c=vm.createContext({main,document:{},actions,data,Review:R,DayleafThemes:require('../dist/themes.js'),P,D:{timeLabel:String},nextDate:()=>day,attrs:()=>'',tab:'progress',today:()=>day,esc:String,button:(act,text,i,cls,a)=>'<button '+(a||'')+'>'+text+'</button>',I:()=>'',plural:(n,w)=>n+' '+w+(n===1?'':'s'),$:s=>s==='#ps-lesson'?select:s==='#ps-response'?response:null,update:async fn=>fn(data),toast:()=>{}})
 vm.runInContext(fs.readFileSync(require.resolve('../dist/practice-studio.js'),'utf8')+'\nPracticeStudio.openLesson("Contrast");PracticeStudio.render("")',c)
 await vm.runInContext('PracticeStudio.prepareIfNeeded()',c)
 assert.match(main.innerHTML,/date on a poster disappears/)
 assert.doesNotMatch(main.innerHTML,/visible difference between text and its background|receipt confirms|amount left after all costs/)
 response.value='Make the date darker';await actions.psCheck()
 assert.match(main.innerHTML,/Show the note/)
 assert.match(main.innerHTML,/visible difference between text and its background/)
 await actions.psSelf({dataset:{correct:'true'}})
 assert.equal(data.review.attempts.length,1);assert.equal(data.review.attempts[0].graded,false)
 await select.onchange({target:{value:'Profit'}})
 assert.match(main.innerHTML,/What does profit mean in this lesson/)
 assert.doesNotMatch(main.innerHTML,/date on a poster|receipt confirms/)
})
test('audio studio action uses separate transcripts and makes the shorter duration clear before download',async()=>{
 const actions={},modal={addEventListener(){}},form={},script={value:''},len={textContent:''},submit={disabled:false,lastChild:{nodeType:3,textContent:''}},speed={value:'1'},current={s:session('Contrast'),day,materials,format:'audio'},db={profile:{type:0},outputs:[]},saved=[],storage=new Map()
 let html='',cb
 const c=vm.createContext({actions,modal,current,data:db,bytes:n=>n+' bytes',demoProfile:{},DayleafAudio:A,Learner:{adaptationFor:()=>null},location:{hostname:'site.local'},window:{},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},FormData:class{get(n){return n==='speed'?1:n==='voiceA'?'af_heart':'af_bella'}},esc:String,I:()=>'',button:(act,label,icon,cl,attrs)=>'<button '+(attrs||'')+'>'+label+'</button>',field:()=>'',external:()=>'',foot:(...x)=>x.join(''),hint:t=>'<p>'+t+'</p>',submit:t=>'<button type="submit">'+t+'</button>',ambientMarkup:()=>'',ambientBind:()=>{},ambientRead:()=>{},VoiceModel:{},D:{id:()=> 'saved-podcast'},Lessons:{key:()=> 'saved/lesson',job:()=>({status:'File ready'})},update:async(fn,files)=>{fn(db);saved.push(...files)},Blob,studio:()=>{},session:id=>({id}),toast:()=>{},$:(s)=>s==='#audio-script'?script:s==='#audio-length'?len:s==='#form'?form:s==='[name=speed]'?speed:s==='#modal button[type=submit]'?submit:null,show:(title,markup,callback)=>{html=markup;cb=callback;script.value=markup.match(/<textarea name="script"[^>]*>([\s\S]*?)<\/textarea>/)?.[1]||''}})
 vm.runInContext(fs.readFileSync(require.resolve('../dist/audio-studio.js'),'utf8'),c);actions.audioWorkshop()
 const debate=script.value
 assert.match(debate,/Host B: I would keep the delicate palette/);assert.match(html,/Listen now/);assert.match(html,/data-mode="debate" aria-pressed="true"/);assert.match(html,/data-mode="podcast" aria-pressed="false"/)
 assert.match(len.textContent,/Study target: 30 min/)
 actions.audioMode({dataset:{mode:'solo'}})
 const solo=script.value
 assert.notEqual(solo,debate);assert.doesNotMatch(solo,/Host [AB]:/);assert.match(solo,/worked example|work it out/)
 actions.audioMode({dataset:{mode:'podcast'}})
 const podcast=script.value
 assert.match(html,/data-mode="podcast" aria-pressed="true"/)
 assert.match(html,/data-mode="debate" aria-pressed="false"/)
 assert.match(html,/data-mode="solo" aria-pressed="false"/)
 assert.match(podcast,/Welcome to the Day Leaf podcast/);assert.match(podcast,/Host B: I can picture the improvement/)
 assert.notEqual(podcast,debate);assert.notEqual(podcast,solo)
 actions.audioMode({dataset:{mode:'debate'}});assert.equal(script.value,debate)
 actions.audioMode({dataset:{mode:'podcast'}});actions.audioWorkshop();assert.equal(script.value,podcast)
 vm.runInContext("audioWorkshop.blob=new Blob([new Uint8Array(440)],{type:'audio/wav'});audioWorkshop.runtime=9",c)
 await actions.audioSaveResult()
 assert.equal(db.outputs[0].audioMode,'podcast');assert.equal(db.outputs[0].title,'Contrast · Podcast');assert.match(db.outputs[0].filename,/-podcast\.wav$/)
 assert.equal(saved[0][1].size,440);assert.equal(db.outputs[0].runtimeSeconds,9)
 current.s=session('Volcanoes');actions.audioWorkshop()
 assert.ok(script.value);assert.equal(submit.disabled,false);assert.match(html,/Ideas for:.*Source overview/);assert.match(html,/imagined ways to use it separately/)
 actions.audioAdjustTopic();assert.match(html,/Choose a source recap/)
})

test('compound user focus covers each explicitly named topic and ignores a lone broad word from a phrase',()=>{
 const many=Array.from({length:15},(_,i)=>'Contrast is essential for readable text on poster number '+i+'.')
 const mixed={id:'mixed',title:'Mixed notes',body:[...many,profit,'A poster order receipt confirms payment.'].join(' ')}
 const both=F.select([mixed],{title:'Design contrast and business',focus:'Understand poster contrast and profit'},3)
 assert.ok(both.evidence.some(x=>x.text===profit))
 assert.ok(both.evidence.some(x=>/Contrast is essential/.test(x.text)))
 assert.ok(!both.evidence.some(x=>/receipt/.test(x.text)))
 const one=F.select([mixed],{title:'Poster contrast',focus:'Improve the poster contrast'},5)
 assert.ok(one.evidence.every(x=>/Contrast/.test(x.text)))
})
