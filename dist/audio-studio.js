// Browser-local audio workshop. Nothing is sent to NotebookLM.
let audioWorkshop=null,audioVoiceWorker=null,voiceSetupJob=null,deviceSpeech=null,activeEarlyStream=null
function disposeEarlyStream(){activeEarlyStream?.dispose();activeEarlyStream=null}
let warmVoiceEngine=null,warmVoiceTimer=null,voiceRenderSerial=0
function warmVoiceLifetime(memory=typeof navigator!=='undefined'?Number(navigator.deviceMemory):0){
  return memory>0&&memory<=2?0:memory>=8?90000:memory>=4?30000:15000
}
function releaseWarmVoice(){
  if(warmVoiceTimer!==null){clearTimeout(warmVoiceTimer);warmVoiceTimer=null}
  if(warmVoiceEngine){warmVoiceEngine.worker.terminate();warmVoiceEngine=null}
}
function keepWarmVoice(worker,file){
  releaseWarmVoice()
  const lifetime=warmVoiceLifetime()
  if(!lifetime||!modal.open){worker.terminate();return false}
  warmVoiceEngine={worker,file}
  worker.onmessage=null;worker.onerror=()=>releaseWarmVoice()
  warmVoiceTimer=setTimeout(releaseWarmVoice,lifetime)
  return true
}
function takeWarmVoice(file){
  if(!warmVoiceEngine||warmVoiceEngine.file!==file){releaseWarmVoice();return null}
  const worker=warmVoiceEngine.worker
  if(warmVoiceTimer!==null)clearTimeout(warmVoiceTimer)
  warmVoiceTimer=null;warmVoiceEngine=null;return worker
}
// Device memory is a coarse hint, not a measurement of currently free RAM.
// This marker comes from the running JavaScript, not cached HTML.
const AUDIO_RELEASE='0.11.23'
async function voiceReleaseInfo(fetcher=fetch,now=Date.now()){
  try{
    const response=await fetcher('./release.json?checked='+now,{cache:'no-store',credentials:'same-origin',signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(8000):undefined})
    if(!response.ok)throw Error('Release unavailable')
    const {release}=await response.json()
    if(!/^\d+\.\d+\.\d+$/.test(release))throw Error('Bad release marker')
    return {loaded:AUDIO_RELEASE,latest:release,current:release===AUDIO_RELEASE}
  }catch{return {loaded:AUDIO_RELEASE,latest:null,current:null}}
}
async function audioCheckRelease(){
  const el=$('#audio-build-status'),btn=$('[data-act=audioCheckRelease]')
  if(!el)return
  if(btn)btn.disabled=true
  el.textContent='Audio version '+AUDIO_RELEASE+' · Checking for updates…'
  const info=await voiceReleaseInfo()
  if(!el.isConnected)return
  el.textContent='Audio version '+info.loaded+' · '+(info.current?'Latest version confirmed.':info.latest?'A different version ('+info.latest+') is ready. Download any edited script and recorded part, then close and reopen Day Leaf.':'Could not check online. This is the version currently open.')
  if(btn)btn.disabled=false
}
function voiceDeviceMemory(){return typeof navigator==='undefined'?0:Number(navigator.deviceMemory)||0}
function voiceChunkLimit(memory=voiceDeviceMemory()){return memory>=8?250:150}
function voiceStallBudget(stage,next,observedMsPerChar=0,first=false,memory=voiceDeviceMemory(),forceSingle=false){
  const limited=!memory||memory<=4,chars=Math.max(1,next?.text?.length||1)
  // ONNX emits no reliable intermediate inference progress. Use generous
  // bounded foreground time, plus observed speed once a part actually finishes.
  if(stage!=='render')return limited||forceSingle?480000:300000
  const base=(limited||forceSingle?180000:120000)+(chars*500)+(first?90000:0)
  return Math.min(900000,Math.max(base,Math.ceil(observedMsPerChar*chars*3+30000)))
}
// Estimate only from finished speech inference, never from download/startup or a fake percent.
function voiceTimeLeft(segments,completed,msPerChar){
  if(!completed||!Number.isFinite(msPerChar)||msPerChar<=0)return ''
  const remaining=segments.slice(completed).reduce((n,x)=>n+x.text.length,0)
  const seconds=remaining*msPerChar/1000
  if(seconds<60)return seconds>0?'Roughly under a minute left':''
  if(seconds>86400*7)return 'At this speed, recording could take more than a week'
  if(seconds>=3600){const hours=Math.max(1,Math.round(seconds/3600));return 'Roughly '+hours+' hour'+(hours===1?'':'s')+' left at this speed'}
  const minutes=Math.max(1,Math.round(seconds/60));return 'Roughly '+minutes+' minute'+(minutes===1?'':'s')+' left at this speed'
}
function audioCheckpointKey(segments,w){
  return JSON.stringify([segments,w.ambient||null])
}
function audioRecordingSettings(w){return {plan:{...w.plan},mode:w.mode,script:w.script,voiceA:w.voiceA,voiceB:w.voiceB,speed:w.speed,ambient:w.ambient,customAmbient:w.customAmbient,scopeKey:w.scopeKey,evidence:w.evidence,teaching:w.teaching,warning:w.warning}}
function audioCheckpointMatches(cp,segments,w){return cp?.key===audioCheckpointKey(segments,w)&&cp?.custom===w.customAmbient?.samples}
function audioShowCheckpoint(w){
  const panel=$('#audio-checkpoint'),text=$('#audio-checkpoint-detail'),cp=w.renderCheckpoint
  if(!panel||!text)return
  panel.hidden=!cp?.samples
  if(cp?.samples){
    const seconds=Math.max(1,Math.round(cp.samples/24000)),eta=voiceTimeLeft(cp.allSegments||[],cp.cues.length,cp.observedMsPerChar)
    text.textContent='Kept '+audioPlayerClock(seconds)+' of audio. '+(eta?eta+'. ':'')+'Continue with the same words and settings. Download the recording before closing this lesson.'
    const restore=$('[data-act=audioRestoreCheckpoint]');if(restore)restore.hidden=!cp.settings
    const create=$('#modal button[type=submit]');if(create?.lastChild?.nodeType===3)create.lastChild.textContent='Continue audio'
  }
}
function audioLessonIdentity(s,day,materials){
  const signature=text=>{text=String(text||'');let hash=2166136261;for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);return [text.length,hash>>>0]}
  return JSON.stringify([s?.id,day,s?.title,s?.focus,s?.minutes,(materials||[]).map(m=>[m?.id,m?.title,signature(m?.body),(m?.passages||[]).map(p=>[p?.location,signature(p?.text)])])])
}
function audioWorkshopOpen(){
  if(audioVoiceWorker||voiceSetupJob)return
  if(!modal.classList?.contains?.('audio-studio-dialog'))releaseWarmVoice()
  const {s,day,materials,format}=current
  const identity=audioLessonIdentity(s,day,materials)
  // The last lesson's editing and completed PCM remain available within
  // this open page. Do not retain several large recordings in RAM or reuse
  // an old draft when the lesson or selected source contents have changed.
  if(audioWorkshop?.identity===identity){
    audioWorkshopEditor()
    return
  }
  const profile=data.profile||demoProfile
  const adapt=Learner.adaptationFor(data,s,day)
  const goalMinutes=Math.max(1,Math.min(30,adapt?.minutes||s.minutes||5))
  const plan={session:s,materials,profile,minutes:goalMinutes,adaptation:adapt}
  let mode='debate';try{const preferred=localStorage.getItem('dayleaf-audio-mode');if(DayleafAudio.validMode(preferred))mode=preferred}catch{}
  plan.mode=mode;const generated=DayleafAudio.build(plan)
  audioWorkshop={identity,s,day,format,plan,mode,script:generated.script,evidence:generated.evidence,warning:generated.warning,teaching:generated,planTarget:goalMinutes,scopeKey:'original',originalMaterials:materials,draftsByMode:{},voiceA:'af_heart',voiceB:'af_bella',speed:1,blob:null,runtime:0}
  audioWorkshopEditor()
}
// A single, theme-aware listening studio; recordings and materials stay private.
const audioStudioModes=[
  {id:'podcast',title:'Podcast',detail:'Two hosts explain',icon:'audio'},
  {id:'debate',title:'Debate',detail:'Two points of view',icon:'person'},
  {id:'solo',title:'Solo',detail:'One voice guides you',icon:'headphones'}
]
function audioStudioTheme(w){
  const t=typeof DayleafThemes!=='undefined'?DayleafThemes.resolve(w?.plan?.profile||{}):null
  return {name:t?.name||'Day Leaf',art:'green/audio.png',id:t?.id||'original'}
}
function audioStudioHeader(w,ready=false){
  const t=audioStudioTheme(w)
  return '<section class="as-hero gallery-audio-intro" data-studio-theme="'+esc(t.id)+'"><div class="as-hero-copy"><p class="as-eyebrow">'+I(ready?'check':'headphones',17)+' '+(ready?'Your recording is ready':'Your lesson')+'</p><h3>'+esc(w.teaching?.overview?'Ideas for: '+(w.teaching.requested||w.s.title)+' · Source overview':w.plan?.sourceOnly?'Source recap: '+w.plan.session.title:w.plan?.session?.title||w.s.title)+'</h3><p>'+(ready?'Your lesson is ready to play.':'Choose a listening style and make a recording from your selected sources.')+'</p><span class="as-privacy">'+I('lock',15)+' On this device · '+esc(t.name)+'</span></div>'+(ready?'<figure class="as-art glossy-learning-art"><img src="green/audio.png" alt="" draggable="false"></figure>':'<div class="gallery-audio-profile-mark" aria-hidden="true"><img src="'+esc(t.art)+'" alt="" width="88" height="88" draggable="false"></div>')+'</section>'
}
function audioStudioDisclosure(icon,title,description,body,classes=''){
  return '<details class="as-option '+classes+'"><summary><span class="as-option-icon">'+I(icon,20)+'</span><span class="as-option-title"><strong>'+title+'</strong><small>'+description+'</small></span><span class="as-chevron" aria-hidden="true">'+I('down',19)+'</span></summary><div class="as-option-body">'+body+'</div></details>'
}
// Generated, alpha-transparent microphone illustrations. Real mode buttons
// remain the only interactions and the original labels supply their names.
function audioModeArt(mode){
  const path={podcast:'studio-podcast',debate:'studio-debate',solo:'studio-solo'}[mode]||'studio-solo'
  return '<img class="as-mode-art" aria-hidden="true" src="artwork/'+path+'.webp" alt="" width="320" height="320" decoding="async" draggable="false">'
}
function audioStudioCard(w,m){
  const selected=w.mode===m.id
  return button('audioMode','<span class="as-mode-check" aria-hidden="true">'+I('check',17)+'</span><span class="as-mode-content"><strong>'+esc(m.title)+'</strong><small>'+esc(m.detail)+'</small></span>','','as-mode'+(selected?' selected':''),'data-mode="'+m.id+'" aria-pressed="'+selected+'"')
}
function audioStudioDialog(state){
  modal.classList?.add('audio-studio-dialog')
  if(state==='result')modal.classList?.add('audio-studio-result')
}
function audioStudioStatus(message){const el=$('#voice-readiness-summary');if(el)el.textContent=message}
function audioStudioProgress(text,value=null,active=true){
  const status=$('#audio-progress'),bar=$('#audio-main-meter'),cancel=$('[data-act=cancelAudioRender]')
  if(status){status.textContent=text;status.hidden=!text}
  if(bar){bar.hidden=!active;if(Number.isFinite(value))bar.value=Math.max(0,Math.min(100,value));else bar.removeAttribute('value')}
  if(cancel){cancel.hidden=!active;cancel.disabled=!active;cancel.textContent=voiceSetupJob?'Cancel voice download':'Stop and keep recording'}
}
// Keep edited drafts separately by listening mode AND requested length.
function audioTargetChoices(w){
  const planned=w.planTarget||w.plan.minutes
  const choices=new Map([[5,'Quick review'],[15,'In-depth lesson'],[30,'Deep dive']]);choices.set(planned,'Plan time');return [...choices].sort((a,b)=>a[0]-b[0]).map(([minutes,label])=>({minutes,label}))
}
function audioDraftKey(mode,minutes,scope='original'){return scope+'|'+mode+':'+minutes}
function rememberAudioDraft(w){
  stopDeviceVoice()
  const fd=new FormData($('#form'));w.voiceA=fd.get('voiceA')||w.voiceA;w.voiceB=fd.get('voiceB')||w.voiceB;w.speed=Number(fd.get('speed'))||1;ambientRead(w)
  const picked=fd.get('voiceModel');if(picked?.size)w.manualVoiceFile=picked
  if(typeof fd.has==='function')w.rememberVoiceChoice=fd.has('rememberVoice')
  w.draftsByMode||={};w.draftsByMode[audioDraftKey(w.mode,w.plan.minutes,w.scopeKey)]={script:$('#audio-script')?.value??w.script,warning:w.warning,evidence:w.evidence,teaching:w.teaching}
}
function restoreAudioDraft(w,mode,minutes){
  rememberAudioDraft(w);w.mode=mode;w.plan.mode=mode;w.plan.minutes=minutes
  const saved=w.draftsByMode[audioDraftKey(mode,minutes,w.scopeKey)]
  if(saved)Object.assign(w,saved)
  else{const g=DayleafAudio.build(w.plan);w.script=g.script;w.warning=g.warning;w.evidence=g.evidence;w.teaching=g}
  audioWorkshopEditor()
}
function audioTranscriptMarkup(script,cues,runtime,mode){
  const sections=DayleafAudio.chapters(cues,runtime)
  if(!sections.length)return '<p class="hint">Plain transcript · timing is not available.</p><p class="reading">'+esc(script||'')+'</p>'
  return '<p class="hint">Follow along or choose a measured time to jump to that part of the recording.</p>'+button('audioFollowCue','Follow playback','headphones','text')+'<div class="audio-chapter-list">'+sections.map((c,i)=>'<details class="audio-chapter"><summary><span>'+esc(audioPlayerClock(c.start))+'</span><strong>'+esc(c.label)+'</strong></summary><div class="audio-chapter-text">'+button('audioSeekCue','Jump to '+esc(audioPlayerClock(c.start)),'headphones','outline','data-seconds="'+c.start+'"')+c.cues.map(v=>'<div class="glossy-timed-cue" data-start="'+v.start+'" data-end="'+v.end+'">'+button('audioSeekCue',esc(audioPlayerClock(v.start)),'','text','data-seconds="'+v.start+'" aria-label="Seek to '+esc(audioPlayerClock(v.start))+'"')+'<p>'+(mode==='solo'?'':'<b>Host '+v.speaker+':</b> ')+esc(v.text)+'</p></div>').join('')+'</div></details>').join('')+'</div><details><summary>Read the full script</summary><p class="reading">'+esc(script||'')+'</p></details>'
}
function audioSourceTraceMarkup(refs){
  if(!Array.isArray(refs)||!refs.length)return ''
  return '<details class="session-disclosure"><summary>Sources used for this draft</summary><p class="hint">These passages were selected when the lesson was drafted. If you changed the script, check it against these passages.</p>'+refs.slice(0,85).filter(e=>e&&typeof e.text==='string').map(e=>'<article class="as-source"><strong>'+esc(e.title||'Study material')+'</strong><small>'+esc(e.location||'Passage')+(e.applicationOnly?' · Borrowed idea':'')+'</small><p>'+esc(e.text.slice(0,600))+'</p></article>').join('')+'</details>'
}
// Recovery is an explicit choice of a real readable source, a new focus or
// supplied script. Never silently turn an unrelated source into the original lesson.
function audioRecovery(){
  const w=audioWorkshop;if(!w||audioVoiceWorker||voiceSetupJob)return
  if($('#audio-script'))rememberAudioDraft(w)
  const materials=w.originalMaterials||w.plan.materials
  const rows=materials.filter(Boolean).map(m=>({m,preview:DayleafAudio.extractEvidence([m],'',1)[0]}))
  const available=rows.filter(x=>x.preview),missing=rows.filter(x=>!x.preview)
  show('Choose what to record',`<div class="as-shell">
    <div><h3>Let’s get your audio ready.</h3><p>${esc(w.evidence.length?'No words are ready to record yet. Choose a topic, a source recap or your own words.':w.warning||'Add readable study material or your own words first.')}</p></div>
    ${available.length?'<section class="as-create"><h3>Try one of your selected materials</h3><p>Choose a source recap or try a simpler topic. A recap uses only that material and is saved under its own title, not as a match for the original lesson topic.</p>'+available.map(({m,preview})=>'<article class="as-source"><strong>'+esc(m.title)+'</strong><small>'+esc(preview.location)+'</small><p>'+esc(preview.text)+'</p>'+button('audioSourceRecap','Make audio from this material','headphones','outline','data-id="'+esc(m.id)+'"')+'</article>').join('')+'</section>':''}
    ${available.length?'<label>Try a simpler topic<input id="audio-recovery-focus" name="focus" maxlength="160" placeholder="e.g. Workflows"></label>'+submit('Find matching notes and draft audio','search'):''}
    ${missing.length?'<details class="session-disclosure"><summary>Material that needs readable text ('+missing.length+')</summary><p>Audio or video needs a transcript. A scanned or unreadable document needs readable notes or text.</p>'+missing.map(({m})=>'<div class="row"><strong>'+esc(m.title)+'</strong>'+button('source','Open material to add notes or transcript','book','outline','data-id="'+esc(m.id)+'"')+(m.file&&/\.(pdf|docx|epub|odt|pptx|txt|md|csv|srt|vtt|png|jpe?g|webp)$/i.test(m.filename||m.title)?button('audioReadFile','Try reading file text','book','outline','data-id="'+esc(m.id)+'"'):'')+'</div>').join('')+'</details>':''}
    <div class="as-keep-actions">${button('audioMoreMaterial','Add study material','plus',available.length?'outline':'primary')}${button('audioPasteWords','Paste or write my own words','edit','outline')}${button('audioRecoveryBack','Back to audio','left','text')}</div>
  </div>`,fd=>{
    const focus=String(fd.get('focus')||'').trim().slice(0,160)
    if(!focus)throw Error('Enter a topic or choose one of your selected materials.')
    const plan={...w.plan,session:{...w.s,title:focus,focus},materials,sourceOnly:false}
    const g=DayleafAudio.build(plan)
    if(!g.script||g.overview)throw Error('Try another topic or choose a source recap below.')
    applyAudioRecovery(w,plan,'focus:'+focus,g)
  },true)
  audioStudioDialog('editor')
  const scope=$('.january-source-details'),options=$('.as-options');if(scope&&options)options.append(scope);const fileEstimate=$('#as-file-estimate');if(fileEstimate&&scope)scope.append(fileEstimate)
}
function applyAudioRecovery(w,plan,key,generated=null){
  w.plan=plan;w.scopeKey=key
  const cached=w.draftsByMode?.[audioDraftKey(w.mode,w.plan.minutes,key)]
  if(cached?.script.trim())Object.assign(w,cached)
  else{const g=generated||DayleafAudio.build(plan);w.script=g.script;w.warning=g.warning;w.evidence=g.evidence;w.teaching=g}
  audioWorkshopEditor()
}
function audioPasteWords(){
  const w=audioWorkshop;if(!w)return
  audioWorkshopEditor()
  const outer=$('.as-customise'),inner=$('.audio-transcript'),script=$('#audio-script')
  if(outer?.tagName==='DETAILS')outer.open=true;if(inner)inner.open=true
  script?.focus?.({preventScroll:false})
}
function audioOpenVoiceHelp(){
  const outer=$('.as-customise'),inner=$('.as-voice-options')
  if(outer?.tagName==='DETAILS')outer.open=true;if(inner)inner.open=true
  const target=$('#voice-model-status');target?.scrollIntoView?.({block:'nearest'})
}
function audioWorkshopEditor(){
  stopDeviceVoice();disposeEarlyStream()
  const w=audioWorkshop
  if(!w)return
  const oldPlayer=$('#audio-partial-player');if(oldPlayer?.src?.startsWith('blob:'))URL.revokeObjectURL(oldPlayer.src)
  const voiceOptions=selected=>Object.entries(DayleafAudio.voices).map(([v,label])=>'<option value="'+esc(v)+'" '+(selected===v?'selected':'')+'>'+esc(label)+'</option>').join('')
  const voiceSetupMarkup='<section class="as-voice-panel"><div class="as-voice-state" id="voice-model-status" role="status" aria-live="polite">Use an English voice installed on your device.</div><p>Natural-voice WAV recording is not bundled in the public edition. You can play your script with device speech or download it.</p></section>'
  const settings=audioStudioDisclosure('headphones','Voices and speed','Choose who speaks and how fast.',
    '<div class="fields"><label>'+(w.mode==='solo'?'Presenter':'Host A')+'<select name="voiceA">'+voiceOptions(w.voiceA)+'</select></label><label '+(w.mode==='solo'?'hidden':'')+'>Host B<select name="voiceB">'+voiceOptions(w.voiceB)+'</select></label>'+
    field('speed','How fast they speak',w.speed,'type="number" min="0.8" max="1.2" step="0.05" required')+
    '<label>Study target<input value="'+esc(w.plan.minutes+' minutes')+'" readonly></label></div>','audio-settings')
  const scriptTools=audioStudioDisclosure('note','Review script','What is being said? Read or change the words before recording.',
    '<label>Lesson script<textarea name="script" id="audio-script" rows="13" maxlength="35000" placeholder="Write your complete lesson here…">'+esc(w.script)+'</textarea></label>'+
    hint('Use Host A and Host B for a debate or podcast, or ordinary paragraphs for a solo lesson.')+
    foot(button('audioWritingBrief','Copy writing instructions','copy'),button('audioScriptDownload','Download lesson script','download','outline'),button('audioResetDraft','Reset my script','edit','text')),'audio-transcript')
  const usedRefs=new Set(w.evidence.map(e=>e.sourceId)).size
  const totalRefs=(w.originalMaterials||w.plan.materials).filter(Boolean).length
  const directRefs=new Set(w.evidence.filter(e=>!e.applicationOnly).map(e=>e.sourceId)).size
  const referenceControl=!w.plan.sourceOnly&&totalRefs>0?'<p class="as-guidance"><strong>'+usedRefs+' of '+totalRefs+' selected references used.</strong> '+(w.plan.includeRelated?'Extra borrowed ideas are marked separately.':'Directly matching passages come first.')+'</p>'+(!w.teaching?.overview&&(usedRefs<totalRefs||w.plan.includeRelated)?button('audioRelatedReferences',w.plan.includeRelated?'Stick to matching references':'Borrow ideas from more references','book','outline','aria-pressed="'+!!w.plan.includeRelated+'"'):''):''
  const evidenceTools=w.evidence.length?audioStudioDisclosure('book','What we used ('+w.evidence.length+')','Read the parts of your notes used in the lesson.',
    w.evidence.map(e=>'<article class="as-source"><strong>'+esc(e.title)+'</strong><small>'+esc(e.location)+(e.applicationOnly?' · Borrowed idea':'')+'</small><p>'+esc(e.text)+'</p></article>').join('')+
    (w.teaching?.examples?.length?'<h3>How this lesson teaches you</h3><p>'+esc({foundation:'Step-by-step foundations',challenge:'A challenging worked example',standard:'A practical explanation'}[w.teaching.style]||'Practical learning')+'</p>'+w.teaching.examples.map(e=>'<p>'+esc(e.label)+' · '+esc(e.action)+'</p>').join('')+(w.teaching.links||[]).map(l=>'<p><strong>'+esc(l.a.title)+' + '+esc(l.b.title)+'</strong><br>'+esc(l.reason)+'</p>').join(''):'') ):''
  const writerTools=location.hostname==='127.0.0.1'?audioStudioDisclosure('edit','Write with AI (optional)','Use an AI model already installed on this device.',
    '<p>This sends only the selected lesson brief to the local writing service on this device. It needs additional memory and storage. Check any draft against your sources.</p><div id="writer-status" role="status" aria-live="polite"></div><label>Installed writing model<select id="writer-model"><option value="">Check for a model</option></select></label>'+
    foot(button('audioWriterCheck','Check my AI','check','outline'),button('audioWriterGenerate','Let AI write','edit','outline'))):''
  const estimate=w.script?DayleafAudio.estimate(w.script,w.speed):0
  const studioTheme=audioStudioTheme(w)
  const heading=w.teaching?.overview?'Ideas for: '+(w.teaching.requested||w.s.title)+' · Source overview':w.plan?.sourceOnly?'Source recap: '+w.plan.session.title:w.plan?.session?.title||w.s.title
  show('Audio studio',
    '<div class="as-shell january-audio-studio glossy-audio-studio"><header class="january-audio-title"><p class="kicker">Audio studio · '+esc(w.plan.minutes)+' minutes</p><h3>How should it <i>sound?</i></h3><p>'+esc(heading)+'</p></header><figure class="glossy-audio-art glossy-learning-art" aria-hidden="true"><span class="glossy-sprite glossy-mic"><img src="green/glass.png" alt="" draggable="false"></span></figure>'+
    '<div class="as-workspace"><section class="as-format-panel" aria-labelledby="as-format-label"><div class="as-section-heading"><div><h3 id="as-format-label" class="as-sr-only">Listening format</h3></div></div><div class="as-mode-grid" role="group" aria-labelledby="as-format-label">'+audioStudioModes .map(m=>audioStudioCard(w,m)).join('')+'</div><p class="glossy-audio-mode-detail">'+esc(audioStudioModes.find(m=>m.id===w.mode)?.detail||'Your audio lesson')+'</p><div class="january-audio-shortcuts"><button type="button" class="btn text" id="january-review-script">'+I('note',18)+' Review script</button><button type="button" class="btn text" id="january-voice-options">'+I('headphones',18)+' Audio settings</button></div></section>'+
    '<section class="as-create" aria-labelledby="as-create-title"><div class="as-create-top"><h3 id="as-create-title">Target length</h3><details class="january-target"><summary>'+w.plan.minutes+' min</summary><div class="as-target-choice" role="group" aria-label="Audio study target">'+audioTargetChoices(w).map(t=>button('audioTarget',esc(t.label)+' · '+t.minutes+' min','','chip '+(w.plan.minutes===t.minutes?'active':''),'data-minutes="'+t.minutes+'" aria-pressed="'+(w.plan.minutes===t.minutes)+'"')).join('')+'</div></details></div><div class="as-time"><div class="as-time-value"><span>Estimated length</span><strong id="as-estimate-number">'+(estimate?'About '+estimate+' minute'+(estimate===1?'':'s'):'—')+'</strong><small id="glossy-audio-draft-size" class="glossy-audio-draft-size"></small></div></div><p class="as-duration-line as-sr-only" id="audio-length"></p>'+
    '<details class="january-source-details"><summary>Source and topic details</summary><div class="gallery-audio-profile-mark" aria-hidden="true"><img src="'+esc(studioTheme.art)+'" alt="" width="88" height="88"></div>'+referenceControl+(w.teaching?.overview?'<p class="as-guidance"><strong>Ready to explore your materials.</strong> This audio borrows ideas from the selected sources for your goal: '+esc(w.teaching.requested||w.s.title)+(/[?!.]$/.test(w.teaching.requested||w.s.title)?'':'.')+' You’ll hear what the source says and imagined ways to use it separately.</p>'+button('audioAdjustTopic','Choose another topic or material','edit','text'): '')+(w.scopeKey&&w.scopeKey!=='original'&&w.scopeKey!=='related'?'<p class="as-guidance">Audio topic: '+esc(w.plan.session.title)+(w.plan.sourceOnly?' · Source recap':' · Your chosen topic')+'</p>'+button('audioOriginalScope','Return to original lesson topic','left','text'):'')+'</details><p id="as-file-estimate" class="as-file-estimate" role="status"> '+(estimate?'Estimated WAV size: '+esc(bytes(DayleafAudio.estimatedWavBytes(estimate))):'')+'</p><p id="as-duration-note" class="as-guidance">'+esc(w.warning||'The exact length will appear after the recording is made.')+'</p><p class="as-render-time" id="as-render-time" hidden>Long recordings need more time. Keep Day Leaf open while recording. On slower devices, natural voices may take much longer than the lesson itself.</p>'+
    '<div class="as-create-actions">'+submit(!w.script.trim()?'Choose what to play':'Listen to lesson','headphones')+'</div>'+
    '<div class="as-status"><span class="as-status-dot" aria-hidden="true"></span><span id="voice-readiness-summary" role="status" aria-live="polite">Device listening available</span></div>'+
    '<div class="glossy-audio-device"><div><strong>Need to listen now?</strong><small>Use a basic device voice. No recording; no download needed.</small></div><div class="glossy-audio-device-actions">'+button('audioDeviceListen','Listen now','headphones','text')+button('audioDevicePause','Pause','','text','hidden')+button('audioDeviceStop','Stop','','text','hidden')+'</div><p id="device-voice-status" role="status" aria-live="polite" class="hint"></p></div><progress id="audio-main-meter" max="100" hidden aria-label="Audio creation progress"></progress><div id="audio-progress" role="status" aria-live="polite" class="as-live" hidden></div><section id="audio-checkpoint" class="as-guidance" hidden><p id="audio-checkpoint-detail"></p>'+button('audioRestoreCheckpoint','Restore recording settings','left','text')+button('audioDownloadPartial','Download recorded part (WAV)','download','outline')+button('audioPlayPartial','Play recorded part','headphones','text')+'<audio id="audio-partial-player" controls hidden aria-label="Recorded part player"></audio>'+button('audioPartialListen','Listen now (device voice)','headphones','text')+'</section></section></div>'+
    '<details class="as-customise quiet-options gallery-audio-options glossy-audio-settings" aria-label="Optional audio settings"><summary class="gallery-audio-option-title">Audio settings <small>Voices, background sound and sources</small></summary><div class="as-options">'+scriptTools+settings+ambientMarkup(w)+audioStudioDisclosure('download','Device voice','Use a voice installed on your device.',voiceSetupMarkup,'as-voice-options')+evidenceTools+writerTools+button('audioMoreMaterial','Add material','plus','text')+'</div></details>'+
    '<div class="as-footer">'+button('audioBackLesson','Back to my lesson','left','text')+button('audioGoNotebook','Use NotebookLM instead','','text')+'<span>'+I('lock',15)+' Your material stays on your device.</span></div><div class="as-footer as-build"><span id="audio-build-status" role="status">Audio version '+AUDIO_RELEASE+'</span>'+button('audioCheckRelease','Check for updates','','text')+'</div></div>',async fd=>{if(!String(fd.get('script')||'').trim())return audioRecovery();return listenWithDevice()},true)
  audioStudioDialog('editor')
  const scope=$('.january-source-details'),options=$('.as-options');if(scope&&options)options.append(scope);const fileEstimate=$('#as-file-estimate');if(fileEstimate&&scope)scope.append(fileEstimate)
  const script=$('#audio-script'),len=$('#audio-length')
  const openOption=selector=>{const target=$(selector);if(target){const parent=$('.as-customise');if(parent?.tagName==='DETAILS')parent.open=true;target.open=true;target.scrollIntoView?.({block:'nearest'});target.querySelector('summary')?.focus()}}
  const reviewShortcut=$('#january-review-script'),voiceShortcut=$('#january-voice-options');if(reviewShortcut)reviewShortcut.onclick=()=>openOption('.audio-transcript');if(voiceShortcut)voiceShortcut.onclick=()=>openOption('.audio-settings')
  function changed(){
    w.script=script.value;const speed=$('[name=speed]'),minutes=DayleafAudio.estimate(script.value,Number(speed?.value)||w.speed)
    len.textContent=minutes?'Study target: '+w.plan.minutes+' min · Estimate: '+minutes+' min':'No lesson to record yet.'
    const big=$('#as-estimate-number'),guidance=$('#as-duration-note');if(big)big.textContent=minutes?'About '+minutes+' minute'+(minutes===1?'':'s'):'—'
    const draftSize=$('#glossy-audio-draft-size');if(draftSize)draftSize.textContent=(script.value.trim()?script.value.trim().split(/\s+/).length+' words':'No words ready')+' · '+usedRefs+' source'+(usedRefs===1?'':'s')+' used'
    const size=$('#as-file-estimate');if(size)size.textContent='Natural-voice WAV recording not bundled. Download your script instead.'
    if(guidance)guidance.textContent=!minutes?((w.warning||'Add notes or write your own words to make a recording.')+' Choose what to record below for next steps.'):!w.evidence.length?'This is your own transcript. There is no matching source passage to support it. Check the words before recording.':(totalRefs&& !w.plan.sourceOnly?directRefs+' of '+totalRefs+' selected sources have directly matching passages. '+(usedRefs>directRefs?'Other sources provide borrowed ideas. ':''):'')+(minutes<w.plan.minutes?'Add material for a longer recording, or create this one now.':'The exact length appears when the recording is finished.')
    const renderTime=$('#as-render-time');if(renderTime)renderTime.hidden=true
    const more=$('[data-act=audioMoreMaterial]');if(more)more.hidden=false
    const create=$('#modal button[type=submit]');if(create){
      if(!audioVoiceWorker&&!voiceSetupJob)create.disabled=false
      const label=!script.value.trim()?'Choose what to play':'Listen to lesson'
      const last=create.lastChild;if(last?.nodeType===3)last.textContent=label
      else if(last?.nodeType===1&&last.tagName==='SPAN')last.textContent=label
    }
  }
  script.oninput=changed;const speed=$('[name=speed]');if(speed)speed.oninput=()=>{w.speed=Number(speed.value)||w.speed;changed()}
  for(const name of ['voiceA','voiceB']){const select=$('[name='+name+']');if(select)select.onchange=()=>{w[name]=select.value||w[name]}}
  changed()
  const stop=$('[data-act=cancelAudioRender]');if(stop){stop.disabled=true;stop.hidden=true}
  const file=$('[name=voiceModel]');if(file)file.onchange=()=>{w.manualVoiceFile=file.files?.[0]||null;const label=$('#as-manual-file');if(label)label.textContent=w.manualVoiceFile?'Selected: '+w.manualVoiceFile.name:'';if(w.manualVoiceFile)audioStudioStatus('Voice file selected · it will be checked before creating audio.');else voiceStatus()}
  ambientBind(w)
  audioShowCheckpoint(w)
  voiceStatus()
  audioCheckRelease()
}
async function startAudioRecording(w,fd,preview=false){
      throw Error('Natural-voice WAV recording is not bundled in this public edition. Use device listening.');
      w.script=String(fd.get('script')||'');w.voiceA=fd.get('voiceA');w.voiceB=fd.get('voiceB');w.speed=Number(fd.get('speed'))
      if(!w.script.trim()){audioRecovery();return}
      const chunks=DayleafAudio.segments(w.script,w.voiceA,w.voiceB,w.speed,w.mode,voiceChunkLimit())
      ambientRead(w);if(w.ambientLoading||ambientJob)throw Error('Wait for your background sound to finish first.')
      if(w.renderCheckpoint?.samples&&!w.renderCheckpoint.downloaded&&!audioCheckpointMatches(w.renderCheckpoint,chunks,w)){audioShowCheckpoint(w);throw Error('Your earlier recording is kept. Restore its settings or download it before starting a different recording.')}
      const picked=fd.get('voiceModel');if(picked?.size)w.manualVoiceFile=picked
      const selected=picked?.size?picked:w.manualVoiceFile
      const fromHandle=!(selected?.size)&&w.modelHandle?await VoiceModel.fileFromHandle(w.modelHandle,true):null
      stopDeviceVoice();let f=selected?.size?selected:fromHandle||warmVoiceEngine?.file||VoiceModel.temporaryFile()||await VoiceModel.get()||await VoiceModel.localFile()
      if(!f?.size){if(voiceSetupJob)throw Error('Wait for natural voice setup to finish.');f=await autoVoiceSetup();if(!f?.size)return}
      if(audioWorkshop!==w||!modal.open)return
      if(voiceSetupJob)throw Error('Wait for voice setup to finish.');stopDeviceVoice();w.keepVoice=fd.has('rememberVoice');w.selectedVoice=!!selected?.size;w.usedHandle=!!fromHandle;w.usedLocal=!selected?.size&&!fromHandle&&w.localVoiceReady
      try{await audioWorkshopRender(w,f,chunks,preview)}catch(e){if(!/cancelled/i.test(e?.message||''))audioOpenVoiceHelp();throw e}
}
async function audioWorkshopRender(w,file,segments,preview=false){
  if(audioVoiceWorker)throw Error('Another recording is being rendered.')
  if(!window.Worker)throw Error('This browser does not support local natural voice rendering.')
  const existing=w.renderCheckpoint;const same=audioCheckpointMatches(existing,segments,w)
  if(preview&&same&&existing.samples){audioShowCheckpoint(w);return}
  if(existing?.samples&&!same&&!existing.downloaded)throw Error('Download the existing recorded part first, or restore its words and settings to continue.')
  const allSegments=segments;const targetCount=preview?1:segments.length
  const controls=$$('#modal button, #form input, #form select, #form textarea').filter(x=>x.dataset.act!=='cancelAudioRender'),previous=controls.map(x=>x.disabled)
  controls.forEach(x=>x.disabled=true);const stop=$('[data-act=cancelAudioRender]');audioStudioProgress('Warming up the voices…',null,true)
  const block=e=>e.preventDefault();modal.addEventListener('cancel',block)
  const key=audioCheckpointKey(segments,w),custom=w.customAmbient?.samples,recordingSettings=audioRecordingSettings(w)
  const old=w.renderCheckpoint
  const valid=old&&old.key===key&&old.custom===custom&&old.cues.length<segments.length
  // A retry resumes from the last complete PCM transfer, not the last progress event.
  const pieces=valid?[...old.pieces]:[],cues=valid?[...old.cues]:[]
  let samples=valid?old.samples:0,observedMsPerChar=valid?old.observedMsPerChar||0:0
  disposeEarlyStream()
  const renderStarted=Date.now(),totalText=segments.reduce((n,p)=>n+p.text.length,0)
  const percent=()=>Math.floor(segments.slice(0,cues.length).reduce((n,p)=>n+p.text.length,0)/Math.max(1,totalText)*100)
  const oldPlayer=$('#audio-partial-player');if(oldPlayer?.src?.startsWith('blob:')){oldPlayer.pause();URL.revokeObjectURL(oldPlayer.src);oldPlayer.removeAttribute('src');oldPlayer.hidden=true}
  w.renderCheckpoint=null;audioShowCheckpoint(w)
  let worker,retained=false,cacheHits=0,generated=0,stream=null,streamComplete=false
  w.streamTiming={firstChunkMs:null,firstListenMs:null,recordedMs:null,stages:{}}
  // Let the verified WAV writer remain the sole durable source. Early listening
  // is optional and only offered on fresh renders on capable devices.
  if(!preview&&!valid&&globalThis.DayleafStream&&(globalThis.AudioContext||globalThis.webkitAudioContext)){
    const panel=document.createElement('section');panel.className='as-guidance';panel.setAttribute('aria-label','Early listening')
    const status=document.createElement('p');status.setAttribute('role','status')
    const play=document.createElement('button');play.type='button';play.className='outline';play.textContent='Listen as it records';play.disabled=true
    const finished=document.createElement('button');finished.type='button';finished.className='text';finished.textContent='Open finished recording';finished.hidden=true
    panel.append(status,play,finished);$('#audio-progress')?.after(panel)
    function updateStream(s){
      if(!panel.isConnected)return
      const msg=s.ended?'You heard the full recording.':s.paused?'Listening paused. Recording continues.':s.buffering?'Waiting for more recorded audio.':s.started?'Listening while recording continues · '+audioPlayerClock(s.played)+' listened':s.ready?'Enough audio is ready to begin listening.':s.generated?'Recording a safe buffer. This device may be too slow for continuous early listening.':'Preparing early listening. You can stop and use the device voice if this takes too long.'
      if(status.textContent!==msg)status.textContent=msg
      play.disabled=s.ended||(!s.started&&!s.ready);play.textContent=s.started?(s.paused?'Resume listening':'Pause listening'):'Listen as it records'
    }
    const unavailable=()=>{stream?.dispose();if(activeEarlyStream===stream)activeEarlyStream=null;stream=null;panel.remove();if(streamComplete)audioWorkshopResult(w)}
    stream=activeEarlyStream=new DayleafStream.Playback(totalText,updateStream,{onError:unavailable})
    play.onclick=async()=>{try{if(stream?.started)await stream.toggle();else if(await stream?.start())w.streamTiming.firstListenMs=Date.now()-renderStarted}catch{unavailable()}}
    finished.onclick=()=>{disposeEarlyStream();audioWorkshopResult(w)}
    stream.panel=panel;stream.openFinished=finished;stream.unavailable=unavailable
    stream.emit()
  }
  const makeWorker=()=>new Worker(new URL('./vendor/kokoro/dayleaf-voice-worker.mjs?v=0.11.23',location.href),{type:'module'})
  const attempt=(reuse,forceSingle)=>new Promise((resolve,reject)=>{
    const jobId=++voiceRenderSerial,started=Date.now(),offset=cues.length
    let settled=false,timer=null,stage='start',progress=0,waiting=0,lastTick=started,lastChunkAt=started
    let wasHidden=typeof document!=='undefined'&&document.hidden
    const tick=()=>{
      const now=Date.now(),hidden=typeof document!=='undefined'&&document.hidden
      // Do not count time hidden, or a suspended browser timer's long gap,
      // as evidence that the native inference engine really stalled.
      if(!hidden&&!wasHidden)waiting+=Math.max(0,Math.min(10000,now-lastTick))
      lastTick=now;wasHidden=hidden
    }
    const activity=()=>{waiting=0;lastTick=Date.now();wasHidden=typeof document!=='undefined'&&document.hidden}
    const visibility=()=>{tick();if(!wasHidden){activity();lastChunkAt=Date.now()}}
    if(typeof document!=='undefined')document.addEventListener?.('visibilitychange',visibility)
    const finish=e=>{
      if(settled)return;settled=true;if(timer!==null)clearTimeout(timer)
      if(typeof document!=='undefined')document.removeEventListener?.('visibilitychange',visibility)
      if(e)reject(e);else resolve()
    }
    const stageText=()=>{
      const elapsed=Math.floor((Date.now()-started)/1000)
      if(stage==='render'){
        const prefix=cues.length?'Making your audio · '+percent()+'% of speech text processed':'Creating the first spoken part'
        const eta=voiceTimeLeft(allSegments,cues.length,observedMsPerChar)
        return (preview?'Testing the first spoken part':prefix)+' · '+elapsed+'s elapsed'+(eta?' · '+eta+'. You can stop and keep the recording.':waiting>=60000?' · Slow device; still waiting for the voice engine.':'')
      }
      return (stage==='verify'?'Checking natural voices':stage==='load'?'Preparing natural voices':stage==='warm'?'Natural voices already ready':'Starting the voice engine')+' · '+elapsed+'s elapsed'+(waiting>=60000?' · This may take a few minutes.':'')
    }
    const paint=()=>audioStudioProgress(stageText(),cues.length?percent():null,true)
    const heartbeat=()=>{
      if(settled)return
      tick()
      const next=segments[cues.length],limit=voiceStallBudget(stage,next,observedMsPerChar,cues.length===offset,voiceDeviceMemory(),forceSingle)
      if(waiting>=limit){
        const error=Error('The voice engine has not responded for several minutes. Your script is kept. '+(samples?'Your recorded part is kept in this lesson. Start the recording again to continue or download the recorded part.':'Keep this tab visible and try again, or use the device voice to listen now.'))
        error.retryWatchdog=true;finish(error);return
      }
      paint();timer=setTimeout(heartbeat,5000)
    }
    audioVoiceWorker={worker,finish}
    worker.onmessage=({data:m})=>{
      if(settled||m?.jobId!==jobId)return
      if(m?.type==='progress'){
        const nextStage=m.stage||stage,nextProgress=Number.isFinite(m.progress)?m.progress:0
        if(nextStage!==stage||nextProgress>progress){activity();if(nextStage==='render'&&stage!=='render')lastChunkAt=Date.now()}
        if(["verify","load","warm","render"].includes(nextStage)&&w.streamTiming.stages[nextStage]===undefined)w.streamTiming.stages[nextStage]=Date.now()-renderStarted
        stage=nextStage;progress=nextProgress;paint()
      }else if(m?.type==='chunk'&&m.buffer instanceof ArrayBuffer){
        if(!Number.isSafeInteger(m.samples)||m.samples<1||m.buffer.byteLength!==m.samples*2||samples+m.samples>24000*90*60){finish(Error('This recording is too large or incomplete. Try a shorter lesson.'));return}
        const cue=DayleafAudio.audioCue(segments[cues.length],samples,m.samples)
        if(!cue){finish(Error('The recording is incomplete. Try generating again.'));return}
        if(!wasHidden&&!(typeof document!=='undefined'&&document.hidden)){
          const spent=Math.max(0,Date.now()-lastChunkAt),perChar=spent/Math.max(1,segments[cues.length]?.text?.length||1)
          if(Number.isFinite(perChar))observedMsPerChar=observedMsPerChar?observedMsPerChar*.65+perChar*.35:perChar
        }
        if(w.streamTiming.firstChunkMs===null)w.streamTiming.firstChunkMs=Date.now()-renderStarted
        if(stream&&!stream.closed){
          try {
            // Bound the additional PCM queue to 10 minutes of speech.
            if(stream.generated-stream.played+m.samples/24000>600)stream.unavailable()
            else stream.add(m.buffer,m.samples,segments[cues.length].text.length,Math.max(0,Date.now()-lastChunkAt)/1000)
          }catch{stream?.unavailable()}
        }
        cues.push(cue);pieces.push(new Blob([m.buffer],{type:'application/octet-stream'}));samples+=m.samples;activity();lastChunkAt=Date.now();paint()
      }else if(m?.type==='done'){
        if(cues.length!==targetCount){finish(Error('Not every requested part was recorded. Please try again.'));return}
        w.renderThreads=m.threads||1;cacheHits+=Number(m.cacheHits)||0;generated+=Number.isFinite(m.generated)?m.generated:segments.length-offset
        w.renderCacheHits=cacheHits;w.renderGenerated=generated;finish()
      }else if(m?.type==='failure'){const e=Error(m.message);e.retrySingle=m.retrySingle===true;finish(e)}
    }
    worker.onerror=e=>{
      const error=Error('The natural voice engine could not continue. Check your browser and available memory. '+String(e.message||'').slice(0,120))
      error.retrySingle=!forceSingle&&globalThis.crossOriginIsolated===true&&typeof SharedArrayBuffer==='function'&&typeof navigator!=='undefined'&&Number(navigator.hardwareConcurrency)>=4&&voiceDeviceMemory()>=8
      finish(error)
    }
    timer=setTimeout(heartbeat,5000)
    try{worker.postMessage({type:'render',jobId,reuse,forceSingle,...(reuse?{}:{model:file}),segments:segments.slice(offset,targetCount),completeRecording:!preview||targetCount===allSegments.length,ambience:w.ambient,customAmbience:custom})}catch(e){finish(e)}
  })
  try{
    worker=takeWarmVoice(file);const reused=!!worker
    if(!worker)worker=makeWorker()
    try{await attempt(reused,false)}
    catch(e){
      // Once, replace a stuck or incompatible engine. Preserve complete parts
      // and start at the next unsent segment, even if a long lesson was underway.
      if(cues.length===targetCount||(!e.retryWatchdog&&!e.retrySingle))throw e
      worker.terminate();worker=makeWorker()
      audioStudioProgress(samples?'Restarting the voice engine with the recorded parts kept…':e.retryWatchdog?'The voice engine took too long. Retrying once…':'Using the compatible voice engine…',null,true)
      await attempt(false,true)
    }
    if(!samples||cues.length!==targetCount)throw Error('No complete requested recording was produced.')
    if(preview&&targetCount<segments.length){
      w.renderCheckpoint={key,custom,samples,cues:[...cues],pieces:[...pieces],total:segments.length,allSegments,observedMsPerChar,settings:recordingSettings}
      audioShowCheckpoint(w);retained=keepWarmVoice(worker,file);return
    }
    audioStudioProgress('Putting your audio together…',100,true)
    w.runtime=samples/24000
    w.audioCues=DayleafAudio.validCues(cues,w.runtime)
    w.blob=new Blob([DayleafAudio.wavHeader(samples),...pieces],{type:'audio/wav'});w.renderSeconds=Math.max(0,(Date.now()-renderStarted)/1000)
    pieces.length=0
    w.voiceStored=await VoiceModel.has()||w.usedLocal
    if(w.keepVoice&&w.usedHandle&&w.modelHandle){w.voiceStored=await VoiceModel.rememberHandle(w.modelHandle);w.voiceSaveError=w.voiceStored?'':'The browser could not remember the file reference.'}
    if(w.keepVoice&&w.selectedVoice){if(w.savedManualVoiceFile===file&&w.voiceStored){w.voiceSaveError=''}else{w.voiceStored=await VoiceModel.rememberVerified(file);if(w.voiceStored)w.savedManualVoiceFile=file;w.voiceSaveError=w.voiceStored?'':VoiceModel.error()}}
    if(!w.voiceStored&&VoiceModel.temporaryFile())w.voiceSaveError='Your browser did not have enough storage to keep the voice engine. You can use it until you close this tab.'
    retained=keepWarmVoice(worker,file)
    if(w.streamTiming)w.streamTiming.recordedMs=Date.now()-renderStarted
    if(stream?.started&&!stream.closed){
      try{stream.finish();streamComplete=true;stream.openFinished.hidden=false;w.streamTiming.stalls=stream.stalls}
      catch{disposeEarlyStream();audioWorkshopResult(w)}
    }else{disposeEarlyStream();audioWorkshopResult(w)}
  }catch(error){
    disposeEarlyStream();stream?.panel?.remove()
    if(samples&&pieces.length&&cues.length<=segments.length){
      w.renderCheckpoint={key,custom,samples,cues:[...cues],pieces:[...pieces],total:segments.length,allSegments,observedMsPerChar,settings:recordingSettings}
      audioShowCheckpoint(w)
      if(!/recorded part/i.test(error.message||''))error=Error((error.message||'Audio could not finish.')+' Your recorded part is kept in this lesson. Download it or make the audio again with the same words and settings.')
    }
    throw error
  }finally{
    if(!retained)worker?.terminate()
    pieces.length=0;audioVoiceWorker=null;controls.forEach((x,i)=>x.disabled=previous[i]);if(streamComplete){controls.forEach(x=>x.disabled=true);stream.openFinished.disabled=false}if(stop?.isConnected){stop.disabled=true;stop.hidden=true;audioStudioProgress('',null,false)}modal.removeEventListener('cancel',block)
  }
}
function audioPlayerClock(seconds,round=false){
  const valid=Number.isFinite(seconds)&&seconds>=0,secs=valid?round&&seconds>0?Math.max(1,Math.round(seconds)):Math.floor(seconds):0
  return Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0')
}
const audioPlayIcon=paused=>'<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'+(paused?'<path d="M8 4.8v14.4a.9.9 0 0 0 1.4.8l11-7.2a1 1 0 0 0 0-1.6l-11-7.2a.9.9 0 0 0-1.4.8Z"/>':'<rect x="7" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>')+'</svg>'
// The custom controls drive exactly one native audio element. If binding cannot
// complete, its built-in controls remain available.
function bindAudioStudioPlayer(media,w){
  const ui=$('#as-player-ui'),play=$('#as-player-play'),seek=$('#as-player-seek'),elapsed=$('#as-player-elapsed'),total=$('#as-player-total'),speed=$('#as-player-rate'),back=$('#as-player-back'),forward=$('#as-player-forward'),standard=$('#as-standard-controls'),status=$('#as-player-status')
  if(!media?.addEventListener||[ui,play,seek,elapsed,total,speed,back,forward,standard,status].some(x=>!x))return false
  const duration=()=>Number.isFinite(media.duration)&&media.duration>0?media.duration:Number.isFinite(w.runtime)&&w.runtime>0?w.runtime:0
  const paint=()=>{
    const length=duration(),position=Math.max(0,Math.min(length,Number(media.currentTime)||0))
    seek.max=String(length||1);seek.value=String(position);seek.disabled=!length
    elapsed.textContent=audioPlayerClock(position);total.textContent=audioPlayerClock(length,true)
    seek.setAttribute('aria-valuetext',audioPlayerClock(position)+' of '+audioPlayerClock(length,true))
    play.innerHTML=audioPlayIcon(media.paused||media.ended)
    play.setAttribute('aria-label',media.paused||media.ended?'Play audio':'Pause audio')
    play.setAttribute('aria-pressed',String(!media.paused&&!media.ended))
    play.title=media.paused||media.ended?'Play audio':'Pause audio'
    ui.classList.toggle('is-playing',!media.paused&&!media.ended)
    back.disabled=!length;forward.disabled=!length;
    if(typeof $$==='function')for(const line of $$('.glossy-timed-cue')){const start=Number(line.dataset.start),end=Number(line.dataset.end),active=position>=start&&position<end;line.classList.toggle('is-current',active);if(active)line.setAttribute('aria-current','true');else line.removeAttribute('aria-current')}
  }
  play.onclick=async()=>{if(media.paused||media.ended){try{if(media.ended)media.currentTime=0;await media.play();status.textContent=''}catch{status.textContent='Playback could not start. Try again or use standard controls.'}}else media.pause();paint()}
  seek.oninput=()=>{try{media.currentTime=Math.max(0,Math.min(duration(),Number(seek.value)||0));paint()}catch{status.textContent='Wait for the audio to load before seeking.'}}
  const skip=seconds=>{try{media.currentTime=Math.max(0,Math.min(duration(),media.currentTime+seconds));paint()}catch{status.textContent='Wait for the audio to load before seeking.'}}
  back.onclick=()=>skip(-10);forward.onclick=()=>skip(10)
  speed.onchange=()=>{const rate=Number(speed.value);if([.75,1,1.25,1.5,2].includes(rate))media.playbackRate=rate}
  const volume=$('#as-player-volume');if(volume){volume.value=String(media.volume);volume.oninput=()=>{const value=Number(volume.value);if(Number.isFinite(value))media.volume=Math.max(0,Math.min(1,value))};media.addEventListener('volumechange',()=>volume.value=String(media.volume))}
  standard.onclick=()=>{const native=!media.controls;media.controls=native;media.hidden=!native;ui.hidden=native;standard.textContent=native?'Use Day Leaf player':'Use basic player';paint()}
  for(const event of ['loadedmetadata','durationchange','timeupdate','play','pause','ended'])media.addEventListener(event,paint)
  media.addEventListener('ratechange',()=>{speed.value=String(media.playbackRate)})
  media.addEventListener('error',()=>{status.textContent='This browser could not play the recording. Download the audio to try another player.'})
  speed.value=String(media.playbackRate||1);media.controls=false;media.hidden=true;ui.hidden=false;standard.hidden=false
  paint()
  return true
}
function audioStudioPlayerMarkup(runtime,mediaId='local-lesson-audio',label='Your Day Leaf recording'){
  return '<audio id="'+esc(mediaId)+'" controls preload="metadata" aria-label="'+esc(label)+'"></audio>'+
    '<div id="as-player-ui" class="as-player-ui" role="group" aria-label="Audio playback" hidden><div class="as-seek"><input id="as-player-seek" type="range" min="0" max="1" value="0" step="0.05" aria-label="Seek recording"><div class="as-clock"><span id="as-player-elapsed">0:00</span><span id="as-player-total">'+audioPlayerClock(runtime,true)+'</span></div></div>'+
    '<div class="as-transport"><button type="button" id="as-player-back" class="as-skip" aria-label="Back ten seconds" title="Back ten seconds">↶ <span>10</span></button><button type="button" id="as-player-play" class="as-play" aria-label="Play audio" aria-pressed="false">'+audioPlayIcon(true)+'</button><button type="button" id="as-player-forward" class="as-skip" aria-label="Forward ten seconds" title="Forward ten seconds"><span>10</span> ↷</button></div>'+
    '<label class="as-player-speed">Playback speed <select id="as-player-rate" aria-label="Playback speed"><option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></label><label class="as-player-volume">Volume <input id="as-player-volume" type="range" min="0" max="1" step="0.05" value="1" aria-label="Playback volume"></label></div>'+
    '<button type="button" class="btn text as-player-standard" id="as-standard-controls" hidden>Use basic player</button><p class="as-live" id="as-player-status" role="status" aria-live="polite"></p>'
}
function audioWorkshopResult(w){
  const runtime=Lessons.runtime(w.runtime)
  const background=(w.ambient?.volume>0&&(w.ambient?.layers?.length||w.customAmbient))?'<p class="as-play-note">'+I('audio',15)+' '+esc([...(w.ambient.layers||[]).map(id=>DayleafAmbience.names[id]),w.customAmbient?.name].filter(Boolean).join(' + '))+' · '+w.ambient.volume+'% background</p>':''
  const engineNote=w.voiceStored?'Natural voices are saved on this device.':w.voiceSaveError?'Your audio is ready. This browser may need voice setup again: '+w.voiceSaveError:''
  show('Your Day Leaf audio is ready','<div class="as-shell glossy-listen">'+audioStudioHeader(w,true)+
    '<section class="as-player-card" aria-label="Your completed recording"><div class="as-player-heading"><span class="as-record-emblem">'+I('headphones',33)+'</span><div><span class="as-eyebrow">'+esc(DayleafAudio.modeLabel(w.mode))+'</span><h3>Listen to your lesson.</h3><p>'+esc(runtime)+' · '+esc(bytes(w.blob.size))+' · One continuous recording</p></div></div>'+
    audioStudioPlayerMarkup(w.runtime)+background+(Number.isFinite(w.renderSeconds)?'<p class="as-play-note">Recording processed in '+esc(Lessons.runtime(Math.max(0.1,w.renderSeconds)))+' on this device'+(w.renderCacheHits?' · Reused '+w.renderCacheHits+' identical speech '+(w.renderCacheHits===1?'part':'parts'):'')+' (voice download time not included).</p>':'')+'</section>'+
    '<div class="as-keep"><div><h3>Keep this recording</h3><p>Save it with your lesson or download the WAV to listen offline.</p></div><div class="as-keep-actions">'+(w.s.demo?'':button('audioSaveResult','Save my audio','check','primary'))+button('audioDownloadWav','Download audio (WAV)','download',w.s.demo?'primary':'outline')+'</div></div>'+
    '<div class="as-options">'+audioStudioDisclosure('note','Read along','Read the words spoken in this audio.',audioTranscriptMarkup(w.script,w.audioCues,w.runtime,w.mode))+'</div>'+audioSourceTraceMarkup(w.evidence)+
    (engineNote?'<p class="as-engine-note">'+esc(engineNote)+'</p>':'')+
    '<div class="as-result-next"><div><h3>Let’s see what stuck</h3><p>Save or download this recording before opening practice.</p></div>'+button('audioPracticeLesson',w.s.demo?'Try sample questions':'Try practice questions','book','outline')+'</div>'+
    '<div class="as-footer">'+button('audioEditAgain','Change my audio','left','text')+(VoiceModel.temporaryFile()?button('voiceSaveCopy','Save voice file','download','text'):'')+'</div></div>',null,true)
  audioStudioDialog('result')
  const media=$('#local-lesson-audio');viewerURL=URL.createObjectURL(w.blob);media.src=viewerURL;bindAudioStudioPlayer(media,w)
}
async function voiceStatus(){
 audioStudioStatus('Device listening available. Recording engine not bundled.');return;
 const el=$('#voice-model-status'),remove=$('[data-act=voiceRemoveSaved]'),w=audioWorkshop,setup=$('[data-act=voiceAutoSetup]'),save=$('[data-act=voiceSaveCopy]')
 if(!el||!w||voiceSetupJob)return
 const [stored,handle,local]=await Promise.all([VoiceModel.has(),VoiceModel.getHandle(),VoiceModel.localStatus()])
 if(!el.isConnected||audioWorkshop!==w||voiceSetupJob)return
 w.modelHandle=w.modelHandle||handle;w.localVoiceReady=local
 const temporary=!!VoiceModel.temporaryFile(),ready=stored||local||temporary
 el.textContent=stored||local?'Natural voices are ready. Generate audio whenever you like.':temporary?'Natural voices are ready in this tab. Your browser could not keep a permanent copy.':w.modelHandle?'Your existing voice file is remembered. Generate audio to use it.':'Set up once to create natural audio. The download is 92 MB and you can cancel at any time.'
 audioStudioStatus(w.manualVoiceFile?'Voice file selected · checked before recording.':stored||local?'Natural voices ready':temporary?'Natural voices ready in this tab only':w.modelHandle?'Saved voice file ready to check':'First recording · free 92 MB voice setup if needed')
 if(setup){setup.hidden=ready;setup.disabled=false}
 if(save)save.hidden=!temporary
 if(remove)remove.hidden=!(stored||temporary||w.modelHandle)
}
async function autoVoiceSetup(){
 throw Error('Natural voice setup is not bundled in this public edition.');
 if(voiceSetupJob)return
 const w=audioWorkshop,status=$('#voice-model-status'),bar=$('#voice-download-progress'),btn=$('[data-act=voiceAutoSetup]'),cancel=$('[data-act=voiceCancelSetup]')
 if(!w||!status||!btn||!cancel||!bar)return
 const controller=new AbortController(),job={controller};voiceSetupJob=job
 const create=$('#modal button[type=submit]'),previous=create?.disabled
 if(create)create.disabled=true
 audioStudioStatus('Setting up natural voices…');audioStudioProgress('Starting the free 92 MB download…',0,true)
 btn.disabled=true;cancel.hidden=false;bar.hidden=false;bar.value=0;status.textContent='Starting the 92 MB download…'
 let failure=''
 try{
   const result=await VoiceModel.setup({signal:controller.signal,onProgress:p=>{
     if(!status.isConnected)return
     if(p.stage==='download'){const n=Math.floor(p.received/p.total*100);bar.value=n;status.textContent='Downloading natural voices… '+n+'% ('+(p.received/1e6).toFixed(1)+' MB of 92.4 MB)';audioStudioProgress(status.textContent,n,true)}
     else{bar.value=100;status.textContent=p.stage==='verify'?'Checking the downloaded voice engine…':'Saving the verified engine on this device…';audioStudioProgress(status.textContent,null,true)}
   }})
   if(status.isConnected){status.textContent=result.persisted?'Natural voices are ready. Your engine is saved on this device.':'Natural voices are ready in this tab. Storage is limited; save the engine file if you want to keep a copy.';audioStudioStatus(result.persisted?'Natural voices ready':'Natural voices ready in this tab only');audioStudioProgress('Natural voices ready.',100,false);toast(result.persisted?'Natural voices ready.':'Voice engine ready for this tab.')}
   return result.file
 }catch(e){
   failure=e.name==='AbortError'?'Download cancelled. Your lesson is kept.':'Could not set up natural voices. '+(e.message||'Try again when connected to the internet.')+' Basic playback is available in Device voice if your device has a local English voice.'
   if(status.isConnected){status.textContent=failure;audioStudioStatus('Voice setup still needed');audioStudioProgress(failure,null,false);audioOpenVoiceHelp()}
 }finally{
   voiceSetupJob=null
   if(create?.isConnected)create.disabled=!!previous
   if(btn.isConnected){btn.disabled=false;cancel.hidden=true;bar.hidden=true;if(VoiceModel.temporaryFile()){btn.hidden=true;const save=$('[data-act=voiceSaveCopy]'),remove=$('[data-act=voiceRemoveSaved]');if(save)save.hidden=false;if(remove)remove.hidden=false}else if(await VoiceModel.has()||await VoiceModel.localStatus()){btn.hidden=true;const remove=$('[data-act=voiceRemoveSaved]');if(remove)remove.hidden=false}}
 }
}
function stopDeviceVoice(){
 if(!deviceSpeech)return
 const old=deviceSpeech;deviceSpeech=null;clearTimeout(old.timer);try{window.speechSynthesis.cancel()}catch{}
 const stop=$('[data-act=audioDeviceStop]'),start=$('[data-act=audioDeviceListen]'),pause=$('[data-act=audioDevicePause]'),status=$('#device-voice-status')
 if(stop)stop.hidden=true;if(pause)pause.hidden=true;if(start)start.disabled=false
 if(status)status.textContent='Playback stopped. Your script is kept.'
}
function toggleDevicePause(){
 const job=deviceSpeech
 if(!job)return
 const pause=$('[data-act=audioDevicePause]'),status=$('#device-voice-status')
 if(job.paused){
   job.paused=false
   try{window.speechSynthesis.resume()}catch{}
   if(pause)pause.textContent='Pause'
   if(job.waiting)job.next?.()
   else if(status)status.textContent=job.message||'Listening to your lesson.'
 }else{
   job.paused=true
   clearTimeout(job.timer)
   try{window.speechSynthesis.pause()}catch{}
   if(pause)pause.textContent='Resume'
   if(status)status.textContent='Listening paused. Continue when you are ready.'
 }
}
async function listenWithDevice(){
 const w=audioWorkshop,status=$('#device-voice-status'),startBtn=$('[data-act=audioDeviceListen]'),stop=$('[data-act=audioDeviceStop]'),pause=$('[data-act=audioDevicePause]')
 if(!w||!status||!startBtn||!stop||audioVoiceWorker||voiceSetupJob)return
 if(!window.speechSynthesis||typeof window.SpeechSynthesisUtterance!=='function'){status.textContent='This browser has no installed speech player. Read or download the script instead.';return}
 stopDeviceVoice()
 const synth=window.speechSynthesis
 let voices=synth.getVoices().filter(v=>v.localService&&/^en(?:-|$)/i.test(v.lang))
 if(!voices.length){await new Promise(resolve=>{const done=()=>{clearTimeout(timer);synth.removeEventListener('voiceschanged',done);resolve()},timer=setTimeout(done,1200);synth.addEventListener('voiceschanged',done,{once:true})});voices=synth.getVoices().filter(v=>v.localService&&/^en(?:-|$)/i.test(v.lang))}
 if(!status.isConnected)return
 if(!voices.length){status.textContent='No installed English voice was found. You can install one in your device settings, or read the script.';return}
 const fd=new FormData($('#form'));w.script=String(fd.get('script')||'');w.voiceA=fd.get('voiceA');w.voiceB=fd.get('voiceB');w.speed=Number(fd.get('speed'))
 if(!w.script.trim()){status.textContent='Add readable notes or write your own words before listening.';return}
 const chunks=DayleafAudio.segments(w.script,w.voiceA,w.voiceB,w.speed,w.mode,voiceChunkLimit()),job={index:0,timer:null,paused:false,waiting:true,spokenChars:0};if(!chunks.length){status.textContent='There are no words to play yet.';return}deviceSpeech=job;startBtn.disabled=true;stop.hidden=false;if(pause){pause.hidden=false;pause.textContent='Pause'}
 const totalChars=chunks.reduce((n,x)=>n+x.text.length,0)
 function next(){
   if(deviceSpeech!==job||!status.isConnected){if(deviceSpeech===job)stopDeviceVoice();return}
    if(job.paused)return
   if(job.index>=chunks.length){deviceSpeech=null;startBtn.disabled=false;stop.hidden=true;if(pause)pause.hidden=true;status.textContent='Listening complete.';return}
   job.waiting=false
   const part=chunks[job.index],u=new window.SpeechSynthesisUtterance(part.text)
   u.voice=w.mode==='solo'?voices[0]:part.speaker==='B'?(voices[1]||voices[0]):voices[0];u.lang=u.voice.lang;u.rate=part.speed
   job.message=(w.mode==='solo'?'Playing your solo lesson.':voices.length>=2?(w.mode==='podcast'?'Playing your podcast.':'Playing your discussion.'):'Playing with your one installed device voice.')+' '+Math.floor(job.spokenChars/Math.max(1,totalChars)*100)+'% of text spoken.'
   status.textContent=job.message
   u.onend=()=>{if(deviceSpeech!==job)return;job.spokenChars+=part.text.length;job.index++;job.waiting=true;if(!job.paused)job.timer=setTimeout(next,Math.max(0,Math.min(4000,part.pause*1000)))}
   u.onerror=()=>{if(deviceSpeech!==job)return;deviceSpeech=null;startBtn.disabled=false;stop.hidden=true;if(pause)pause.hidden=true;status.textContent='The installed voice could not play this script. Try natural voices or read the lesson.'}
   // Some implementations throw synchronously instead of raising onerror.
   try{synth.speak(u)}catch{u.onerror()}
 }
 job.next=next;next()
}
Object.assign(actions,{
  audioMode:b=>{
    const w=audioWorkshop;if(!w||voiceSetupJob||audioVoiceWorker||w.ambientLoading||(typeof ambientJob!=='undefined'&&ambientJob))return
    const mode=b.dataset.mode;if(!DayleafAudio.validMode(mode)||mode===w.mode)return
    try{localStorage.setItem('dayleaf-audio-mode',mode)}catch{}
    restoreAudioDraft(w,mode,w.plan.minutes)
    modal.querySelector?.('[data-mode="'+mode+'"]')?.focus({preventScroll:true})
  },
  audioRecoveryBack:()=>audioWorkshopEditor(),
  audioAdjustTopic:()=>audioRecovery(),
  audioRelatedReferences:()=>{
    const w=audioWorkshop;if(!w||audioVoiceWorker||voiceSetupJob||w.plan.sourceOnly)return
    rememberAudioDraft(w)
    const includeRelated=!w.plan.includeRelated
    const base=w.scopeKey==='related'?'original':(w.scopeKey||'original').replace(/\|related$/,'');applyAudioRecovery(w,{...w.plan,includeRelated},includeRelated?(base==='original'?'related':base+'|related'):(base==='related'?'original':base))
  },
  audioReadFile:async b=>{
    const w=audioWorkshop,m=w?.originalMaterials?.find(x=>x.id===b.dataset.id)
    if(!w||!m?.file||b.disabled)return
    const label=b.textContent;b.disabled=true;b.textContent='Reading your file…'
    try{
      const blob=await S.file(m.id)
      if(!blob)throw Error('This file is not saved on this device. Add the file or paste the words.')
      const f=new File([blob],m.filename||m.title,{type:blob.type||m.mime||''})
      const r=await Materials.extract(f,{recognise:true})
      if(audioWorkshop!==w||!modal.open)return
      if(!r.passages?.length)throw Error('Try adding your own notes or a transcript for this material.')
      // Keep original content intact; add recovered passages to material.
      const recovered={...m,passages:[...(m.passages||[]),...r.passages.filter(p=>!(m.passages||[]).some(q=>q.text===p.text))],extraction:r.status,extractionMessage:r.message}
      await update(d=>{const x=d.materials.find(v=>v.id===m.id);if(x){x.passages=[...(x.passages||[]),...r.passages.filter(p=>!(x.passages||[]).some(q=>q.text===p.text))];x.extraction=r.status;x.extractionMessage=r.message}})
      w.originalMaterials=w.originalMaterials.map(x=>x.id===m.id?recovered:x)
      const plan={...w.plan,session:w.s,materials:w.originalMaterials,sourceOnly:false}
      applyAudioRecovery(w,plan,'original')
      toast('Text recovered. Review the words against your original file.')
    }catch(e){fail(e)}finally{b.disabled=false;b.textContent=label}
  },
  audioPasteWords,
  audioSourceRecap:b=>{
    const w=audioWorkshop;if(!w||audioVoiceWorker||voiceSetupJob)return
    const m=(w.originalMaterials||w.plan.materials).find(v=>v?.id===b.dataset.id)
    if(!m||!DayleafAudio.extractEvidence([m],'',1).length)return fail(Error('This material has no readable passage yet.'))
    const plan={...w.plan,session:{...w.s,title:m.title||'Selected material',focus:''},materials:[m],sourceOnly:true}
    applyAudioRecovery(w,plan,'source:'+m.id)
  },
  audioOriginalScope:()=>{
    const w=audioWorkshop;if(!w||audioVoiceWorker||voiceSetupJob)return
    rememberAudioDraft(w)
    applyAudioRecovery(w,{...w.plan,session:w.s,materials:w.originalMaterials||w.plan.materials,sourceOnly:false},'original')
  },
  audioTarget:b=>{
    const w=audioWorkshop;if(!w||voiceSetupJob||audioVoiceWorker||w.ambientLoading||(typeof ambientJob!=='undefined'&&ambientJob))return
    const minutes=Number(b.dataset.minutes);if(minutes===w.plan.minutes||!audioTargetChoices(w).some(t=>t.minutes===minutes))return
    restoreAudioDraft(w,w.mode,minutes)
    modal.querySelector?.('[data-minutes="'+minutes+'"]')?.focus({preventScroll:true})
  },
  audioFollowCue:()=>{const line=$('.glossy-timed-cue.is-current');if(!line)return;const section=line.closest('details');if(section)section.open=true;line.scrollIntoView({block:'center',behavior:'instant'})},
  audioSeekCue:b=>{
    const media=$('#local-lesson-audio')||$('#saved-lesson-audio'),seconds=Number(b.dataset.seconds)
    if(!media||!Number.isFinite(media.duration)||!Number.isFinite(seconds)||seconds<0||seconds>=media.duration)return
    if(typeof savedAudioListener!=='undefined'&&savedAudioListener?.media===media)savedAudioListener.started=true
    media.currentTime=seconds
  },
  audioBackLesson:()=>{if(audioWorkshop&&$('#audio-script'))rememberAudioDraft(audioWorkshop);releaseWarmVoice();return actions.resume?.()},
  audioGoNotebook:()=>{if(audioVoiceWorker||voiceSetupJob||audioWorkshop?.ambientLoading||(typeof ambientJob!=='undefined'&&ambientJob))return;if(audioWorkshop&&$('#audio-script'))rememberAudioDraft(audioWorkshop);releaseWarmVoice();actions.resume?.();const route=$('.manual-route');if(route){route.open=true;route.scrollIntoView?.({block:'start'})}},
  audioMoreMaterial:()=>{
    const w=audioWorkshop;if(!w||audioVoiceWorker||voiceSetupJob)return
    releaseWarmVoice()
    if(w.s.demo){actions.useSample?.({dataset:{id:w.s.id,day:w.day}});return}
    actions.edit?.({dataset:{id:w.s.id,day:w.day}})
  },
  audioPracticeLesson:()=>{
    const w=audioWorkshop;if(!w)return
    releaseWarmVoice()
    $('#local-lesson-audio')?.pause()
    return actions.reviewSession?.({dataset:{id:w.s.id,day:w.day}})
  },
  audioCheckRelease,
  voiceAutoSetup:autoVoiceSetup,
  voiceCancelSetup:()=>voiceSetupJob?.controller.abort(),
  voiceSaveCopy:()=>{const file=VoiceModel.temporaryFile();if(file)download(file,'Dayleaf-Natural-Voice-Model.onnx')},
  audioDeviceListen:listenWithDevice,
  audioDeviceStop:stopDeviceVoice,
  audioDevicePause:toggleDevicePause,
  voiceRemoveSaved:async()=>{releaseWarmVoice();await VoiceModel.remove();audioWorkshop.modelHandle=null;audioWorkshop.manualVoiceFile=null;audioWorkshop.savedManualVoiceFile=null;const input=$('[name=voiceModel]');if(input)input.value='';const label=$('#as-manual-file');if(label)label.textContent='';await voiceStatus()},
  voiceChooseHandle:async()=>{
    try{
      const [handle]=await window.showOpenFilePicker({multiple:false,types:[{description:'Day Leaf voice model',accept:{'application/octet-stream':['.onnx']}}]})
      if(!handle)return
      const file=await VoiceModel.fileFromHandle(handle)
      if(!file)throw Error('Choose the verified 92 MB English voice engine.')
      audioWorkshop.modelHandle=handle
      $('#voice-model-status').textContent='Voice model file chosen. Generate now to verify it and remember the file reference, without saving another 92 MB copy.';audioStudioStatus('Existing voice file chosen · checked before recording.')
    }catch(e){if(e.name!=='AbortError')fail(e)}
  },
  audioWorkshop:audioWorkshopOpen,
  audioWriterCheck:async()=>{
    const status=$('#writer-status'),select=$('#writer-model')
    if(!status||!select)return
    status.textContent='Checking the local writing service…'
    try{const res=await fetch('./api/local-writer/status',{cache:'no-store'});if(!res.ok)throw Error('Local writer unavailable')
      const r=await res.json();select.innerHTML='<option value="">Choose a model</option>'+r.models.map(m=>'<option value="'+esc(m)+'">'+esc(m)+'</option>').join('')
      if(r.models.length===1)select.value=r.models[0]
      status.textContent=r.ready?'Local writer ready. Choose a model and write a lesson.':(r.message||'No supported model installed. Use the built-in lesson or install Ollama and a supported model.')
    }catch{status.textContent='The optional writer is unavailable in this preview. Your source-based lesson still works.'}
  },
  audioWriterGenerate:async()=>{
    const w=audioWorkshop,status=$('#writer-status'),select=$('#writer-model')
    if(!w||!status||!select||!select.value)return fail(Error('Check the local writer and choose an installed model.'))
    if(!w.evidence.length)return fail(Error('Add readable source material before using the local writer.'))
    const model=select.value,brief=DayleafAudio.writingBrief(w.plan).slice(0,12000)
    const btn=$('[data-act=audioWriterGenerate]');btn.disabled=true
    status.textContent='Writing a lesson locally. This may take a few minutes…'
    try{
      const res=await fetch('./api/local-writer/draft',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,brief,mode:w.mode})})
      const r=await res.json();if(!res.ok)throw Error(r.error||'Writing failed')
      if(audioWorkshop!==w||!status.isConnected)return
      const parsed=DayleafAudio.parseScript(r.script);w.script=w.mode==='solo'?parsed.map(t=>t.text).join('\n\n'):r.script
      const script=$('#audio-script');script.value=w.script;script.dispatchEvent(new Event('input'))
      status.textContent='A local AI draft is ready. Read it and check all facts against the source passages before generating audio.'
    }catch(e){if(status.isConnected)status.textContent=e.message+' Your original draft is kept.'}
    finally{btn.disabled=false}
  },
  audioWritingBrief:()=>copy(DayleafAudio.writingBrief(audioWorkshop.plan)),
  audioPreviewNatural:async()=>{const w=audioWorkshop;if(audioVoiceWorker||voiceSetupJob||!w)return;try{await startAudioRecording(w,new FormData($('#form')),true)}catch(e){fail(e)}},
  audioDeviceQuick:()=>listenWithDevice(),
  audioPlayPartial:()=>{const cp=audioWorkshop?.renderCheckpoint,player=$('#audio-partial-player');if(!cp?.samples||!player)return;if(player.src?.startsWith('blob:'))URL.revokeObjectURL(player.src);player.src=URL.createObjectURL(new Blob([DayleafAudio.wavHeader(cp.samples),...cp.pieces],{type:'audio/wav'}));player.hidden=false;player.play().catch(()=>{const status=$('#audio-checkpoint-detail');if(status)status.textContent='The recorded part is ready. Press play on the audio player or download it.'})},
  audioScriptDownload:()=>download(new Blob([audioWorkshop.script],{type:'text/plain;charset=utf-8'}),'DayLeaf-dialogue.txt'),
  audioResetDraft:()=>{const g=DayleafAudio.build(audioWorkshop.plan);audioWorkshop.script=g.script;audioWorkshop.warning=g.warning;audioWorkshop.evidence=g.evidence;audioWorkshop.teaching=g;audioWorkshopEditor()},
  cancelAudioRender:()=>{disposeEarlyStream();releaseWarmVoice();if(voiceSetupJob)voiceSetupJob.controller.abort();if(audioVoiceWorker){audioVoiceWorker.worker.terminate();audioVoiceWorker.finish(Error('Rendering cancelled. Your script is kept.'))}},
  audioEditAgain:audioWorkshopEditor,
  audioRestoreCheckpoint:()=>{const w=audioWorkshop,cp=w?.renderCheckpoint;if(!cp?.settings||audioVoiceWorker||voiceSetupJob)return;rememberAudioDraft(w);Object.assign(w,cp.settings);audioWorkshopEditor();toast('Recording settings restored. Continue audio when ready.')},
  audioDownloadPartial:()=>{const w=audioWorkshop,cp=w?.renderCheckpoint;if(cp?.samples){download(new Blob([DayleafAudio.wavHeader(cp.samples),...cp.pieces],{type:'audio/wav'}),'DayLeaf-'+w.day+'-'+(cp.settings?.mode||w.mode)+'-partial.wav');cp.downloaded=true}},
  audioPartialListen:()=>listenWithDevice(),
  audioDownloadWav:()=>download(audioWorkshop.blob,'DayLeaf-'+audioWorkshop.day+'-'+audioWorkshop.mode+'.wav'),
  audioSaveResult:async()=>{
    const w=audioWorkshop;if(!w?.blob||w.s.demo)return
    releaseWarmVoice()
    const o={id:D.id(),session:w.s.id,day:w.day,format:'audio',title:((w.teaching?.overview?'Ideas for '+(w.teaching.requested||w.s.title)+' · '+DayleafAudio.modeLabel(w.mode):(w.plan.sourceOnly?'Source recap: ':w.scopeKey&&w.scopeKey!=='original'&&w.scopeKey!=='related'?'Audio topic: ':'')+(w.plan.session?.title||w.s.title)+' · '+DayleafAudio.modeLabel(w.mode))).slice(0,160),link:'',file:true,filename:'DayLeaf-'+w.day+'-'+w.mode+'.wav',mime:'audio/wav',bytes:w.blob.size,runtimeSeconds:w.runtime,audioRenderSeconds:Number.isFinite(w.renderSeconds)?w.renderSeconds:undefined,audioScript:w.script,audioEngine:'Kokoro local English',audioMode:w.mode,audioScope:w.teaching?.overview?'cross-topic-application':w.teaching?.related?.length?'topic-and-borrowed-references':w.plan.sourceOnly?'source-recap':w.evidence.length?'lesson-topic':'own-words',audioCues:DayleafAudio.validCues(w.audioCues,w.runtime),audioSources:(w.evidence||[]).slice(0,85).map(e=>({sourceId:e.sourceId,title:e.title,location:e.location,text:e.text,applicationOnly:!!e.applicationOnly})),ambientSound:w.ambient?.layers?.map(id=>DayleafAmbience.names[id]).join(' + ')||'',customAmbientName:w.customAmbient?.name||''}
    await update(d=>{d.outputs.unshift(o);d.lessonJobs||={};const k=Lessons.key(o.session,o.day,'audio');d.lessonJobs[k]=Lessons.job('audio',d.lessonJobs[k]||{},true)},[[o.id,w.blob]])
    w.identity=null;studio(session(o.session),o.day,'audio');toast('Your Day Leaf recording is saved')
  }
})

if(typeof document!=='undefined')document.addEventListener?.('visibilitychange',()=>{if(document.hidden)releaseWarmVoice()})
modal.addEventListener('close',()=>{disposeEarlyStream();releaseWarmVoice();if(audioVoiceWorker){audioVoiceWorker.worker.terminate();audioVoiceWorker.finish(Error('Rendering cancelled. Your script is kept.'))}stopDeviceVoice();$('#local-lesson-audio')?.pause();if(voiceSetupJob)voiceSetupJob.controller.abort()})
