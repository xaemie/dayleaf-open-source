'use strict'
let current
const notebook='https://notebooklm.google.com/'
const demoProfile={type:2,level:D.levels[0],language:'English',tone:D.styles[0]}
function studio(s,day,format) {
  const profile=data.profile||demoProfile
  const all=P.dates(s)
  const index=Math.max(0,all.indexOf(day))+(s.days.length?0:s.sequence||0)
  const output=data.outputs.filter(o=>o.session===s.id&&o.day===day)
  const materials=s.sourceIds.map(material)
  const adapt=typeof Learner.adaptationFor==='function'?Learner.adaptationFor(data,s,day):data.learner?.adaptations?.[s.id]
  const anySaved=s.formats.some(v=>{const old=data.lessonPrefs?.[Lessons.key(s.id,day,v)];return !!(old?.full||old?.short)})
  if(!format)format=adapt?.format&&s.formats.includes(adapt.format)&&!anySaved&&!output.length?adapt.format:s.formats[0]
  const f=D.formats[format]
  const k=Lessons.key(s.id,day,format), saved=data.lessonPrefs?.[k]||{}, prefs=Lessons.preferences(saved.settings), provider=Lessons.provider[format]
  const quizzes=(data.learner?.quizzes||[]).filter(q=>q.session===s.id), last=quizzes.at(-1)
  const recentDone=(data.done||[]).filter(v=>v.startsWith(s.id+'/')&&v.slice(37)<day).length
  const plan={...s,minutes:adapt?.minutes||s.minutes,adaptiveDirection:adapt?.direction||'',previousResults:last?.total?'Previous source recall: '+last.score+' of '+last.total+'. Revisit missed concepts, then teach one new idea.':recentDone?'The learner has completed '+recentDone+' earlier sessions in this plan. Link to prior ideas briefly and teach something new unless review is due.':''}
  const prompt=saved.full||D.prompt(profile,plan,materials,format,index,prefs)
  const job=Lessons.job(format,data.lessonJobs?.[k],output.some(o=>o.format===format))
  const automation=NotebookJobs.onOpen(job)
  const tag=attrs(s,day)
  const short=saved.short||D.compactPrompt(profile,plan,materials,format,index,prefs)
  const tips=[]
  if(materials.some(m=>m.kind==='video'))tips.push('For a video, add a supported YouTube link or its transcript. Include descriptions of important visuals.')
  if(materials.some(m=>m.kind==='audio'))tips.push('Use a clear speech recording or its transcript.')
  if(materials.some(m=>m.kind==='book'&&m.file))tips.push('If your edition cannot be imported, use a permitted excerpt or your own notes.')
  if(format==='graphic')tips.push('Some styles require an eligible adult account. If infographics are unavailable, ask for a labelled outline in notebook chat.')
  current={s,day,format,materials,k,prefs}
  resumeLesson=()=>studio(session(s.id)||s,day,format)
  const newest=output.find(o=>o.format===format),otherOutput=output.filter(o=>o.id!==newest?.id)
  const outputAction=o=>button('output',o.file&&o.format==='audio'?(o.resume?.finished||o.runtimeSeconds>0&&o.resume?.seconds>=o.runtimeSeconds-.15?'Play again':o.resume?.seconds>0?'Keep listening':'Let’s listen'):'Open lesson',o.format==='audio'?'headphones':'book','primary','data-id="'+esc(o.id)+'"')
  const local= format==='audio'
  const manualPrimary=!newest&&!local
  const materialArt=({book:'books',audio:'audio',video:'video',link:'link'})[materials[0]?.kind]||'notes'
  show(s.title,`<div class="session-room gallery-lesson-room">
    <div class="row session-summary">${I(D.period(s.time),19)}${shortDate(day)} · ${D.timeLabel(s.time)} · Study time: ${s.minutes} min ${s.days.length?'<span class="sample">Session '+(index+1)+' of '+all.length+'</span>':''}</div>
    ${s.demo?note('Sample session · This preview uses an example learning profile. Set up your profile to make it yours.') : ''}
    <section class="session-room-intro gallery-lesson-intro"><div><span class="session-kicker">Your lesson</span>${s.focus&&s.focus!==s.title?'<h3>'+esc(s.focus)+'</h3>':''}<p>${esc(s.goal||'Learn from your selected materials.')}</p><div class="gallery-lesson-source"><img class="glossy-learning-image" src="green/study.png" alt="" draggable="false" width="320" height="320"><div><span class="session-kicker">In your library</span><strong>${esc(materials[0]?.title||'Study material')}</strong><small>${materials.length} ${materials.length===1?'source':'sources'}</small></div></div></div></section>
    ${newest?`<section class="session-room-ready"><span class="session-kicker">Ready to use</span><h3>${esc(newest.title)}</h3><p>${esc(D.formats[newest.format].name)}${['audio','video'].includes(newest.format)?' · '+esc(Lessons.runtime(newest.runtimeSeconds)):''}${newest.resume?.finished?' · Played to end':newest.resume?.seconds>0?' · Saved place '+Math.floor(newest.resume.seconds/60)+':'+String(Math.floor(newest.resume.seconds%60)).padStart(2,'0'):''}</p>${outputAction(newest)}</section>`:''}
    ${otherOutput.length?'<details class="session-disclosure session-other-output"><summary>Other saved lessons ('+otherOutput.length+')</summary>'+otherOutput.map(o=>outputRow(o)+(['audio','video'].includes(o.format)?hint(Lessons.runtime(o.runtimeSeconds)):'')).join('')+'</details>':''}
    <section class="session-study-kit"><div><span class="session-kicker">Study your way</span><h3>Study notes</h3><p>Read the main ideas and try an example.</p></div><div class="study-kit-actions">${button('lessonStudyGuide','Open study notes','book','outline')}${button('lessonVideoPlan','Plan a video','picture','outline')}</div></section>
    <section class="session-route-card">
      <span class="session-kicker">Lesson format</span><div class="segmented formats">${s.formats.map(v=>button('format',D.formats[v].label,D.formats[v].icon,'chip '+(v===format?'active':''),'data-format="'+v+'"')).join('')}</div>
      ${local?'<div class="session-local"><div><h3>Make audio in Dayleaf</h3><p>Choose a podcast, a debate or one voice. The length depends on the text in your sources.</p></div>'+button('audioWorkshop',newest?'Make another audio':'Make my audio','headphones',newest?'outline':'primary')+'</div>':''}
    </section>
    <details class="session-disclosure manual-route" ${local?'':'open'}><summary>Use NotebookLM <small>You make it in NotebookLM</small></summary><div class="glossy-notebook-export"><div class="glossy-notebook-heading"><span class="kicker">Lesson studio · Export</span><h3>Open in <i>NotebookLM.</i></h3><p>Copy the prompt and add the files you choose in NotebookLM.</p></div><figure class="glossy-notebook-art glossy-learning-art"><img src="green/notebook.png" alt="" width="320" height="320" draggable="false"></figure>
        <p>Make a ${esc(f.name)} in your own NotebookLM account. Day Leaf prepares a prompt; you choose which files and text to share there.</p>
        <div class="notice"><strong>${esc(job.status)}</strong> · ${automation?esc(automation.label):'Manual route'}.</div>
        <details class="session-disclosure gallery-manual-step" open><summary>1. Review your sources</summary>${materials.map(sourceRow).join('')}
        ${materials.some(m=>m.body)?button('packet','Download all notes together','download','outline'):''}
        ${button('sourcePack','Download study materials','download','outline')}</details>
        <details class="session-disclosure gallery-manual-step"><summary>2. Review prompt <small>Read or edit your instructions</small></summary>
        <label class="check"><input id="compact" type="checkbox">Short version</label>
        <label class="prompt-label">${f.name} · ${esc(s.path)} · ${esc(s.goal)}<textarea id="prompt" rows="6" spellcheck="false">${esc(prompt)}</textarea></label>
        <div class="row">${smallBtn('savePrompt','Download instructions','download')}${s.demo?'':button('keepPrompt','Save my changes','check')+(saved.full||saved.short?button('refreshPrompt','Reset instructions','edit','text'):'')}</div></details>
        <div class="row gallery-prompt-action">${button('copy','Copy instructions','copy',manualPrimary?'primary':'outline')}${external(s.link||notebook,s.link?'Open saved link':'Open NotebookLM','text')}</div>
        <p><strong>3. Create in NotebookLM</strong> · Choose ${esc(f.name)} in Studio. ${format==='mindmap'?'If there is no custom prompt box, prepare the outline in notebook chat.':'Paste the prompt and generate.'}</p>
        <p><strong>4. Bring your lesson back</strong> · Check the result and its actual length. ${s.demo?'Personalise this session to save a result.':'Save the finished file or link below.'}</p>
        ${s.demo?'':button('attach','Add my finished lesson','plus','outline')}
        <details class="session-disclosure"><summary>What do I share?</summary>${hint('Nothing is sent automatically on this manual route. Open NotebookLM and decide what to share. The optional business audio feature requires your approval of each exact request.')}${hint(esc(provider.note))}${external(provider.url,'Official guide','text')}${tips.length?hint(tips.join(' ')):''}</details>
      </div></details>
    ${s.demo?'':`<div class="session-next"><div><h3>Ready to practise?</h3><p>Try questions from the material in this lesson.</p></div>${button('reviewSession','Try practice questions','check','outline',tag)}</div>
      <details class="session-disclosure"><summary>More lesson options</summary>
      <div class="row">${button('edit','Change plan','edit','outline',tag)}${button('lessonPreferences','How I want this lesson','edit')}${button('generationStatus','Check lesson progress','clock')}${button('notebookQueue','Lesson history','book')}${smallBtn('more','Session options','more',tag)}${button('learnerQuiz','Try a warm-up quiz','book','outline',tag)}${button('learnerFeedback','How was my lesson?','edit','outline',tag)}${button('export','Calendar','schedule','text',tag)}${button('attach','Add my finished lesson','plus','outline')}</div>
      ${adapt?hint(esc(adapt.automatic?'Automatic teaching change: ':'Accepted teaching change: ')+esc(adapt.direction)+' · Suggested '+esc(adapt.minutes)+' minutes. Calendar time unchanged.'+(adapt.reason?' '+esc(adapt.reason):'')+(saved.full||saved.short?' Your saved prompt edits have been kept. Refresh the prompt if you want to use this new direction.':''))+(adapt.automatic?button('learnerAutoPause','Undo lesson change','','text',attrs(s,day)):'')+(adapt.format&&s.formats.includes(adapt.format)&&adapt.format!==format?button('format','Try suggested '+D.formats[adapt.format].label,'','outline','data-format="'+esc(adapt.format)+'"'):''):''}
      </details>`}
    ${s.demo?foot(button('close','Close'),button('useSample','Make it mine','sparkle','outline',tag)):
      foot(button('mark',done(s,day)?'Undo done':'Lesson done','check','text',tag))}
    </div>`,null,true)
  let fullCopy=prompt,shortCopy=short
  current.edits=()=>({full:$('#compact').checked?fullCopy:$('#prompt').value,short:$('#compact').checked?$('#prompt').value:shortCopy})
  $('#compact').onchange=e=>{
    const area=$('#prompt')
    if(e.target.checked){fullCopy=area.value;area.value=shortCopy}
    else{shortCopy=area.value;area.value=fullCopy}
  }
}
// Private source-based study notes and a video storyboard: no external model or
// automatic source transfer. The user can inspect and download the exact excerpts.
let activeStudyGuide=null
function lessonStudyGuide(video=false){
  const {s,day,materials,format}=current,profile=data.profile||demoProfile
  const adapt=Learner.adaptationFor(data,s,day)
  const guide=DayleafAudio.studyGuide({session:s,materials,profile,adaptation:adapt})
  activeStudyGuide={guide,video,s,day,format}
  const tag=attrs(s,day)
  const openSource=e=>button('source','Open original material','book','text','data-id="'+esc(e.sourceId)+'"')
  show(video?'Plan a video':'Your study notes',`<div class="lesson-kit-dialog">
    <div class="session-room-intro"><div><span class="session-kicker">${video?'Video outline · not a video file':'From your own sources'}</span><h3>${esc(guide.title)}</h3><p>${esc(guide.theme)}</p></div></div>
    ${!guide.hasEvidence?note(esc(guide.warning))+(s.demo?button('useSample','Make it mine','sparkle','primary',tag):button('edit','Add study material','plus','primary',tag)):
      video?`<p class="hint">Day Leaf prepares a storyboard and caption text. Use these in your own video editor or NotebookLM. There is no video generation or automatic upload here.</p>
      <ol class="lesson-scenes">${guide.scenes.map(v=>'<li><span class="session-kicker">Scene '+v.number+'</span><h3>What to show</h3><p>'+esc(v.visual)+'</p><h3>Narration / caption</h3><p class="reading">'+esc(v.caption)+'</p><p class="hint">'+esc(v.title)+' · '+esc(v.location)+'</p>'+openSource(v)+'</li>').join('')}</ol>
      ${foot(button('studyGuideDownload','Download video plan','download','primary'),button('studyGuideCopy','Copy video plan','copy','outline'),external(notebook,'Open NotebookLM','outline'))}`:
      `<p class="hint">Exact passages are selected for your lesson. The examples below are imagined practice, not extra facts from your sources.</p>
      <details class="session-disclosure study-kit-points" open><summary>Key ideas (${guide.evidence.length})</summary>${guide.evidence.map(e=>'<article class="lesson-kit-point"><p class="reading">'+esc(e.text)+'</p><p class="hint">'+esc(e.title)+' · '+esc(e.location)+'</p>'+openSource(e)+'</article>').join('')}</details>
      ${guide.examples.length?'<details class="session-disclosure study-kit-examples"><summary>Try an imagined example</summary>'+guide.examples.map(x=>'<article class="lesson-kit-point"><p>'+esc(x.situation)+'</p><strong>'+esc(x.question)+'</strong><details><summary>See how to work it out</summary><p>'+esc(x.answer)+'</p></details></article>').join('')+'</details>':''}
      ${guide.goalAction?'<div class="session-next"><div><h3>Your next step</h3><p>'+esc(guide.goalAction)+'</p></div></div>':''}
      <details class="session-disclosure study-kit-recall"><summary>Check yourself (${guide.questions.length})</summary>${guide.questions.map(q=>'<article class="lesson-kit-point"><strong>'+esc(q.question)+'</strong><details><summary>Check the source answer</summary><p class="reading">'+esc(q.answer)+'</p><p class="hint">'+esc(q.title)+' · '+esc(q.location)+'</p></details></article>').join('')}</details>
      ${foot(button('studyGuideDownload','Download study notes','download','primary'),button('studyGuideCopy','Copy study notes','copy','outline'),button('lessonVideoPlan','Plan a video','picture','outline'))}`}
    ${foot(button('studyGuideBack','Back to my lesson','left','text'),s.demo?'':button('reviewSession','Try practice questions','check','outline',tag))}
  </div>`,null,true)
}
function addOutput(){
  const {s,day,format}=current
  show('Save a finished lesson',hint(esc(s.title)+' · '+P.pretty(day))+
    `<label>Format<select name="format">${s.formats.map(v=>`<option value="${v}" ${format===v?'selected':''}>${D.formats[v].name}</option>`).join('')}</select></label>
      ${field('title','Lesson name',s.title,'required maxlength="160"')}
      <label>Finished file<input type="file" name="file" accept="audio/*,video/*,image/png,image/jpeg,image/webp,.pdf,.pptx"></label>
      ${field('link','Or add a lesson link','','type="url" maxlength="2048" placeholder="https://…"')}
      <label class="check"><input type="checkbox" name="always">Use this link for all dates in this plan</label>
      ${hint('Files are saved in this browser. Calendar exports can include a plan link if you choose.')}
      ${foot(button('resume','Back'),submit('Save lesson','check'))}`,async fd=>{
    const f=fd.get('file'),link=fd.get('link')?S.safeLink(fd.get('link')):''
    if(fd.get('link')&&!link)throw Error('Use a full http or https link.')
    if(!f?.size&&!link)throw Error('Add a file or a link.')
    if(fd.has('always')&&!link)throw Error('Enter a link for this plan.')
    const o={id:D.id(),session:s.id,day,format:fd.get('format'),title:fd.get('title').trim(),link}
    if(!o.title)throw Error('Enter a lesson name.')
    if(f?.size){Object.assign(o,fileMeta(f));const n=await Lessons.duration(f);if(n!==null)o.runtimeSeconds=n}
    await update(d=>{
      d.outputs.unshift(o)
      d.lessonJobs ||= {}; d.lessonJobs[Lessons.key(s.id,day,o.format)]=Lessons.job(o.format,d.lessonJobs[Lessons.key(s.id,day,o.format)]||{},true)
      if(fd.has('always'))d.sessions.find(x=>x.id===s.id).link=link
    },f?.size?[[o.id,f]]:[])
    studio(session(s.id),day,o.format)
    toast('Lesson saved in your library')
  })
}
function sessionMenu(b){
  const {id,day}=b.dataset, tag=attrs({id},day)
  if(id.startsWith('sample')) return show('Sample session',`<div class="menu">
    ${button('session','Try this lesson','sparkle','outline',tag)}
    ${button('useSample','Make it mine','edit','outline',tag)}
    ${button('samples','Try the full day','today')}
    ${button('new','Plan my own lesson','plus')}</div>`)
  const s=session(id)
  show(s.title,`<div class="menu">
    ${button('edit','Change plan','edit','outline',tag)}
    ${button('duplicate','Copy to another time','copy','outline',tag)}
    ${button('moveSession','Move or skip lesson','clock','outline',tag)}
    ${button('toggleLock',s.locked?'Unlock plan':'Lock plan','lock','outline',tag)}
    ${button('export','Add to calendar','schedule','outline',tag)}
    ${button('mark',done(s,day)?'Mark as not done':'Lesson done','check','outline',tag)}
    ${button('removePlan','Delete plan','trash','danger',tag)}</div>`)
}
function exportCalendar(b){
  const {id,ids,day,mode}=b.dataset
  const plans=id?[session(id)]:ids?ids.split(',').map(session):mode==='today'?forDay(today()):data.sessions
  if(!plans.length)throw Error('Make a plan first.')
  const chooseDay=s=>day||nextDate(s)
  const description=s=>s.days.length?P.pretty(P.dates(s)[0])+' – '+P.pretty(P.dates(s).at(-1))+' · '+plural(P.dates(s).length,'date'):P.pretty(s.date)
  const list=plans.map(s=>`<label class="material-option"><input type="checkbox" name="plan" value="${s.id}" ${ids||id||mode==='today'||P.dates(s).at(-1)>=today()?'checked':''}>
    <span>${esc(s.title)} · ${D.timeLabel(s.time)}<small>${description(s)} · ${formatList(s)}</small></span></label>`).join('')
  const linked=plans.some(s=>s.link||data.outputs.some(o=>o.session===s.id&&P.occurs(s,o.day)&&o.link))
  show('Download or open calendar',`<div class="row session-summary">${I('clock',18)}${esc(zone().replaceAll('_',' '))}</div>
    <div class="material-options">${list}</div>
    ${plans.some(s=>s.days.length)?hint('The calendar file includes all dates for a repeating plan. Google Calendar opens one date at a time.'):''}
    ${linked?'<label class="check"><input type="checkbox" name="includeLink">Include saved links in events</label>':''}
    ${hint('Events include the title, purpose, goal, formats and a link back to Dayleaf when hosted. Your files, prompts and profile stay here.')}
    <div class="guide"><h3>Open a single Google Calendar event</h3>
    ${hint('Choose one plan above to open its next date. Review the event and click Save in Google Calendar. This makes a separate event, not a live connection.')}
    <div id="google"></div></div>
    <div class="guide"><h3>Full plan · Calendar file</h3>
    ${hint('Open the .ics file in Apple Calendar or Outlook. For Google Calendar on a computer, go to Settings, then Import & export. Import once to avoid duplicates.')}
    <label>Reminder for the calendar file<select name="reminder">${[0,5,10,15,30].map(n=>`<option value="${n}" ${n===(data.planPrefs?.reminder??0)?'selected':''}>${n?n+' minutes before':'None'}</option>`).join('')}</select></label></div>
    <label class="check"><input type="checkbox" name="privateTitle">Use a private title (Study session)</label>
    ${hint('A calendar app can show reminders while Dayleaf is closed, depending on its settings.')}
    ${note('Imported calendar copies do not update automatically. Use the optional Google Calendar connection on Schedule for reviewed updates to its dedicated study calendar.')}
    ${foot(button('close','Done'),submit('Download calendar file','download'))}`,fd=>{
    const chosen=fd.getAll('plan').map(session)
    const opts={base:location.href,includeLink:fd.has('includeLink'),outputs:data.outputs,reminder:Number(fd.get('reminder')),privateTitle:fd.has('privateTitle'),quietStart:studyPrefs().quietStart,quietEnd:studyPrefs().quietEnd}
    const text=P.ics(chosen,zone(),opts)
    download(new Blob([text],{type:'text/calendar;charset=utf-8'}),'Dayleaf-'+today()+'.ics')
    toast('Open or import the calendar file to finish.')
  })
  function googleLink(){
    const fd=new FormData($('#form')),chosen=fd.getAll('plan').map(session)
    const s=chosen[0]
    if(chosen.length!==1){$('#google').textContent='Select just one plan for Google Calendar.';return}
    const d=chooseDay(s)
    $('#google').innerHTML=external(P.google(s,d,zone(),{base:location.href,outputs:data.outputs,includeLink:fd.has('includeLink'),privateTitle:fd.has('privateTitle')}),'Open '+shortDate(d)+' in Google Calendar')
  }
  $('#form').onchange=googleLink
  googleLink()
}
function lessonPreferences(){
  const {s,day,format,k,prefs}=current
  const p=prefs
  show('How I want this lesson',hint('Keep these preferences for this lesson and format. NotebookLM availability varies by account.')+
    field('language','Teaching language (optional)',p.language,'maxlength="100"')+
    field('tone','Teaching tone (optional)',p.tone,'maxlength="100"')+
    field('question','One learning question',p.question||s.focus,'maxlength="180"')+
    (format==='audio'?select('audioMode','Teaching approach',Lessons.audioModes,p.audioMode)+select('pace','Pace',Lessons.paces,p.pace)+field('pronunciation','Pronunciation requests',p.pronunciation,'maxlength="100"'):
      (format==='graphic'?select('visualType','Visual approach',Lessons.visualTypes.slice(0,2),p.visualType):'')+
      select('colour','Colours',Lessons.colours,p.colour)+field('customColour','Custom colours',p.customColour,'maxlength="100"')+select('orientation','Orientation',Lessons.orientations,p.orientation)+select('style','Visual style',Lessons.styles,p.style)+select('textSize','Text size',Lessons.sizes,p.textSize)+select('detail','Detail',Lessons.details,p.detail))+
    '<label class="check"><input name="includePassages" type="checkbox" '+(p.includePassages?'checked':'')+'>Include selected written extracts in prompt (review before sharing)</label>'+
    hint('Saving preferences refreshes the full and short prompt. Download any custom edits first if you want to keep them.')+foot(button('resume','Back'),submit('Save my settings')),async fd=>{
      const settings=Lessons.preferences({...Object.fromEntries(fd),includePassages:fd.has('includePassages')})
      await update(d=>{d.lessonPrefs||={};d.lessonPrefs[k]={...d.lessonPrefs[k],settings}})
      studio(session(s.id),day,format)
    })
}
const activeNotebookRequests=new Set()
function generationStatus(){
  const {s,day,format,k}=current
  const has=data.outputs.some(o=>o.session===s.id&&o.day===day&&o.format===format)
  const state=Lessons.job(format,data.lessonJobs?.[k],has)
  const auto=NotebookJobs.onOpen(state)
  if($('#prompt')&&current.edits)current.providerPrompt=current.edits().full
  const local=NotebookJobs.localPage()
  const pending=activeNotebookRequests.has(k)
  show('Check lesson progress',
    hint('Your requests and finished files stay with this lesson. Nothing is sent just by opening this screen.')+
    note('Current: '+esc(state.status)+' · '+state.attempts+' recorded start(s).')+
    (auto?'<div class="guide"><h3>Business audio request</h3>'+hint(esc(pending?'Submitting approved request…':auto.label))+
      hint(esc(auto.message||'Check Notebook Studio if you are unsure about the result.'))+
      (auto.providerStatus?hint('Provider status: '+esc(auto.providerStatus)):'')+
      (auto.url?external(auto.url,'Open business notebook'):'')+
      (!has&&!pending?button('resetNotebookJob','Check NotebookLM before trying again','edit','text'):'')+'</div>':'')+
    (has?hint('A finished result is saved in this lesson.'):select('status','Record status manually',['Prompt ready','Generating in NotebookLM','Needs action'],state.status))+
    '<div class="guide"><h3>Optional business audio generation</h3>'+
    hint('Requires an existing Google Cloud business NotebookLM licence, approved account and source IDs. Charges or usage limits may apply. This feature never creates accounts or makes payments.')+
    hint('Google documents a request to create audio but no public API to poll or download that result. Collect the finished file in Notebook Studio. Personal NotebookLM and the four visual formats keep the normal manual route.')+
    external(NotebookJobs.businessGuide,'Official API guide','text')+
    (local&&format==='audio'&&!has&&!pending&&(!auto||auto.state==='blocked')?button('businessNotebook','Set up one audio request','sparkle','outline'):hint(local?'Business initiation is only offered for a new audio request.':'Automatic audio initiation requires the optional local Dayleaf server. Use the normal manual route or download the app.'))+
    '</div>'+
    hint('The lesson queue keeps a record of starts, interruptions and saved results. Changing a local status never submits or deletes anything.')+
    foot(button('resume','Back'),button('notebookQueue','Lesson history','book','outline'),has?button('resume','Done'):submit('Save progress')),async fd=>{
      if(pending)throw Error('Wait for the current submission to finish.')
      await update(d=>{d.lessonJobs||={};d.lessonJobs[k]=Lessons.transition(format,d.lessonJobs[k],fd.get('status'),has)})
      studio(session(s.id),day,format)
    })
}
function notebookQueue(){
  const rows=NotebookJobs.entries(data.lessonJobs).filter(j=>session(j.session))
  const active=current?.s
  const saved=active?data.outputs.filter(o=>o.session===active.id):data.outputs
  show('Lesson history',`<div class="gallery-lesson-history"><p class="hint">Open a saved lesson or check a request. NotebookLM activity is recorded on this device, not a live Google feed.</p>
    <section class="gallery-history-saved"><span class="session-kicker">Saved on this device</span>${saved?.length?saved.map(o=>'<div class="gallery-history-entry">'+outputRow(o)+(['audio','video'].includes(o.format)?hint(Lessons.runtime(o.runtimeSeconds)):'')+'</div>').join(''):note('No saved lessons yet.')}</section>
    <details class="session-disclosure" ${rows.length?'':'open'}><summary>NotebookLM activity (${rows.length})</summary>
    ${rows.length?rows.map(j=>'<div class="guide"><div class="row spread"><strong>'+esc(session(j.session).title)+'</strong><span>'+esc(D.formats[j.format].label)+'</span></div>'+
       hint(P.pretty(j.day)+' · '+esc(j.status)+(j.automation?' · '+esc(j.automation.label):''))+
       button('openNotebookJob','Open lesson','book','outline',attrs({id:j.session},j.day)+' data-format="'+esc(j.format)+'"')+'</div>').join(''):note('No recorded requests yet. Open a lesson and visit Check lesson progress to start.')}</details>
    ${foot(button('resume','Back to lesson'),active&&!active.demo?button('attach','Attach a finished lesson','plus','primary'):'')}</div>`,null,true)
}
async function businessNotebook(){
  const lesson=current
  const c=await NotebookJobs.capability()
  if(!modal.open||current!==lesson)return
  const {s,day,format,k}=lesson
  if(format!=='audio'||s.demo||activeNotebookRequests.has(k))return
  if(!c.enabled)return show('Business audio is not connected',
    note('Dayleaf is still ready to use with your personal NotebookLM account.')+
    hint('To enable the business API you need a licensed Google Cloud account and the optional local server. Follow the setup guide in the downloaded repository. No service is enabled automatically.')+
    external(NotebookJobs.businessGuide,'Official Google setup and API guide')+foot(button('generationStatus','Back')))
  const prompt=lesson.providerPrompt||data.lessonPrefs?.[k]?.full||D.prompt(data.profile||demoProfile,s,lesson.materials,format,0,lesson.prefs)
  show('Approve one business audio request',
    note('Business project '+esc(c.project)+' · '+esc(c.region))+
    hint('First prepare a business notebook with your selected sources. Enter that notebook ID and the exact source IDs you want the hosts to use. This app does not upload source files or use every source by default.')+
    field('notebook','Existing empty-audio notebook ID','','required maxlength="128"')+
    '<label>Selected source IDs (one per line)<textarea name="sourceIds" required rows="4" spellcheck="false" maxlength="40000"></textarea></label>'+
    field('language','Language code','en','required maxlength="48"')+
    '<label>Review the exact teaching prompt sent to Google<textarea name="focus" rows="9" required maxlength="50000">'+esc(prompt)+'</textarea></label>'+
    hint('Remove personal details you prefer not to share. Google receives only the teaching text above, the chosen source IDs and request options. It uses the files already in your business notebook. Exact duration and tone are requests, not guaranteed.')+
    '<label class="check"><input type="checkbox" name="confirmNotebook" required>I checked the selected notebook and it has no existing audio overview.</label>'+
    '<label class="check"><input type="checkbox" name="consent" required>I approve this one request to Google, including the reviewed text, source references and any charges under my existing business plan.</label>'+
    hint('One request at a time. Dayleaf never replaces an existing overview or retries a request after an uncertain response.')+
    foot(button('generationStatus','Back'),submit('Send this audio request','sparkle')),async fd=>{
      if(!fd.has('confirmNotebook')||!fd.has('consent'))throw Error('Check both confirmations first.')
      if(activeNotebookRequests.has(k))throw Error('A request for this lesson is already running.')
      const req=NotebookJobs.request({project:c.project,region:c.region,notebook:fd.get('notebook'),sourceIds:fd.get('sourceIds'),language:fd.get('language'),focus:fd.get('focus'),jobId:D.id(),consent:true})
      activeNotebookRequests.add(k)
      try{
        await update(d=>{
          if(d.outputs.some(o=>o.session===s.id&&o.day===day&&o.format===format))throw Error('An audio lesson is already saved.')
          d.lessonJobs||={};d.lessonJobs[k]=NotebookJobs.starting(d.lessonJobs[k]||{},req)
        })
        if(modal.open&&current===lesson)generationStatus()
        const result=await NotebookJobs.submit(req)
        await update(d=>{
          const old=d.lessonJobs?.[k]
          if(old?.automation?.jobId===req.jobId)d.lessonJobs[k]=NotebookJobs.response(old,result)
        })
      }finally{activeNotebookRequests.delete(k)}
      if(modal.open&&current===lesson)generationStatus()
      else toast('Business audio request status updated in the lesson queue.')
    },true)
}
function resetNotebookJob(){
  const {k}=current
  if(activeNotebookRequests.has(k))throw Error('The request is still running.')
  show('Check before another request',note('Open your business notebook first. Dayleaf cannot check whether a prior request succeeded, and it never deletes an existing overview.')+
    '<label class="check"><input name="checked" type="checkbox" required>I verified that preparing another request will not duplicate an existing lesson. Clear the local request record only.</label>'+
    foot(button('generationStatus','Back'),submit('Clear saved request')),async fd=>{
      await update(d=>{d.lessonJobs[k]=NotebookJobs.clearAfterCheck(d.lessonJobs[k],fd.has('checked'))})
      generationStatus()
    })
}
async function keepPrompt(){
  const {s,day,format,k,prefs,edits}=current
  const texts=edits()
  await update(d=>{d.lessonPrefs||={};d.lessonPrefs[k]={settings:prefs,full:texts.full.slice(0,50000),short:texts.short.slice(0,500)}})
  toast('Prompt edits saved privately')
}
Object.assign(actions,{
  lessonStudyGuide:()=>lessonStudyGuide(false),lessonVideoPlan:()=>lessonStudyGuide(true),
  studyGuideCopy:()=>{if(activeStudyGuide?.guide.hasEvidence)return copy(DayleafAudio.studyGuideText(activeStudyGuide.guide,activeStudyGuide.video))},
  studyGuideDownload:()=>{if(activeStudyGuide?.guide.hasEvidence)return download(new Blob([DayleafAudio.studyGuideText(activeStudyGuide.guide,activeStudyGuide.video)],{type:'text/plain;charset=utf-8'}),'Dayleaf-'+(activeStudyGuide.video?'video-plan':'study-notes')+'-'+activeStudyGuide.day+'.txt')},
  studyGuideBack:()=>{if(activeStudyGuide){const {s,day,format}=activeStudyGuide;return studio(session(s.id)||s,day,format)}},
  refreshPrompt:()=>{const {s,day,format,k}=current;confirmChange('Refresh this saved prompt?','Replace your saved prompt edits with the latest learning preferences and sources. You can download your current prompt first.','Refresh prompt',async()=>{await update(d=>{const settings=d.lessonPrefs?.[k]?.settings;d.lessonPrefs||={};d.lessonPrefs[k]={settings:settings||{}}});studio(session(s.id),day,format)},()=>studio(session(s.id),day,format))},
  session:b=>{
    const {id,day}=b.dataset
    studio(id.startsWith('sample')?D.sampleSession(Number(id.at(-1)),day):session(id),day)
  },
  resume:()=>resumeLesson(),format:b=>studio(current.s,current.day,b.dataset.format),
  packet:()=>download(new Blob([D.notePacket(current.materials)],{type:'text/plain;charset=utf-8'}),'Dayleaf-notes-'+current.day+'.txt'),
  copy:()=>copy($('#prompt').value),savePrompt:()=>download(new Blob([$('#prompt').value],{type:'text/plain'}),'Dayleaf-'+current.format+'-'+current.day+'.txt'),
  attach:addOutput,more:sessionMenu,export:exportCalendar,lessonPreferences,generationStatus,keepPrompt,notebookQueue,businessNotebook,resetNotebookJob,
  openNotebookJob:b=>studio(session(b.dataset.id),b.dataset.day,b.dataset.format),
  sourcePack:()=>download(new Blob([Lessons.packet(current.materials,current.prefs.question||current.s.focus||current.s.title)],{type:'text/plain;charset=utf-8'}),'Dayleaf-source-pack-'+current.day+'.txt'),
  mark:async b=>{
    const {id,day}=b.dataset,key=id+'/'+day
    const wasDone=done(session(id),day)
    await update(d=>{d.done=wasDone?d.done.filter(v=>v!==key):[...d.done,key]})
    hide()
    toast(wasDone?'Session marked incomplete':'Session complete')
  }
})
function route(){
  const path=location.hash.match(/^#session\/([a-f0-9-]{36})(?:\/(\d{4}-\d\d-\d\d))?$/)
  if(!path)return
  const s=session(path[1])
  if(!s)return show('Session unavailable',hint('This session is stored in the browser that created it. Use that browser or restore its Dayleaf backup here.')+foot(button('data','Restore backup'),button('close','Close')))
  const date=P.isDate(path[2])&&P.occurs(s,path[2])?path[2]:nextDate(s)
  selectedDay=date
  tab='schedule'
  render()
  studio(s,date)
}
document.addEventListener('click',async event=>{
  const b=event.target.closest('[data-act]')
  for(const menu of document.querySelectorAll('.layout-menu[open]'))if(!menu.contains(event.target)||b)menu.open=false
  if(!b||saving)return
  const action=actions[b.dataset.act]
  if(!modal.open)resumeLesson=null
  try{if(action)await action(b)}catch(e){fail(e)}
})
document.addEventListener('keydown',event=>{if(event.key==='Escape'){const menu=document.activeElement?.closest?.('.layout-menu[open]');if(menu){menu.open=false;menu.querySelector('summary')?.focus();event.preventDefault()}}})
modal.addEventListener('close',()=>{if(!modal.open){release();resumeLesson=null;afterProfile=null;afterMaterial=null;backAction=null}})
modal.addEventListener('cancel',e=>{if(saving)e.preventDefault()})
window.addEventListener('hashchange',route)
async function init(){
  try{
    data=await S.open()
    selectedDay=today()
    render()
    if(data.profile)route()
    window.DayleafBoot?.complete()
    if(typeof runLearnerAutomation==='function')void runLearnerAutomation()
    let previous=today()
    function tick(){
      if(today()!==previous){previous=today();if(tab==='today'||tab==='schedule')render()}
      if(typeof runLearnerAutomation==='function')void runLearnerAutomation()
    }
    setInterval(tick,45000)
    document.addEventListener('visibilitychange',tick)
  }catch(e){
    console.error(e)
    window.DayleafBoot?.complete()
    main.removeAttribute('aria-busy')
    main.innerHTML='<section class="boot-recovery" role="alert"><h1>Day Leaf could not open.</h1><p>Check that browser storage is allowed for Day Leaf. Your saved work has not been cleared.</p><a class="btn outline" href="./">Try again</a></section>'
  }
}
init()
