'use strict'
let quizDraft,quizAnswers=[],quizStep=0
const profileDefaults=answers=>({name:'',path:D.paths[0],level:D.levels[0],language:'English',tone:D.styles[0],zone:deviceZone,age:D.ageBands[0],stage:D.stages[0],region:'',occupation:'',bestTime:'Varies',studyMinutes:20,restHours:'',interests:'',accessibility:'',context:'',shareBackground:false,visualTheme:'auto',...data.profile,answers:[...answers],type:D.personality(answers)})
function setProfileDialog(kind){
  if(typeof modal!=='undefined')modal.classList?.add('profile-refined',kind)
}
function quiz(answers=data.profile?.answers||[]) {
  quizAnswers=[...answers];quizStep=0
  DayleafThemes.apply(data.profile,false)
  quizQuestion()
}
function quizQuestion(){
  const [question,...choices]=D.questions[quizStep],i=quizStep
  const symbols=['search','schedule','edit','book']
  show('How do you like to learn?',`<div class="quick-quiz tactile-journal"><div class="quick-quiz-meta"><span>Your learning style</span><strong>Question ${i+1} of 3</strong></div>
    <div class="quick-quiz-steps" role="progressbar" aria-label="Learning quiz progress" aria-valuemin="0" aria-valuemax="3" aria-valuenow="${i+1}">${D.questions.map((_,j)=>'<span class="'+(j<=i?'active':'')+'"></span>').join('')}</div>
    <fieldset><legend>${esc(question)}</legend><div class="choices quick-quiz-choices">${choices.map((v,j)=>`<label class="choice quiz-tile"><input type="radio" name="q${i}" value="${j}" ${quizAnswers[i]===j?'checked':''} required><span class="quiz-tile-symbol" aria-hidden="true">${I(symbols[j],25)}</span><span class="quiz-tile-copy">${esc(v)}</span></label>`).join('')}</div></fieldset>
    ${hint('Choose what feels most like you. There is no right or wrong answer.')}</div>`+
    '<div class="quiz-navigation">'+foot(i?button('quizBack','Back','','text'):button('close','Not now','','text'),submit(i===D.questions.length-1?'Meet my learning style':'Next','check'))+'</div>',fd=>{
      const selected=fd.get('q'+i)
      if(selected===null||!String(selected).trim()||!Number.isInteger(Number(selected))||!D.types[Number(selected)])throw Error('Choose one answer.')
      quizAnswers[i]=Number(selected)
      if(i<D.questions.length-1){quizStep=i+1;return quizQuestion()}
      quizDraft=profileDefaults(quizAnswers)
      quizResult(quizDraft)
    })
  setProfileDialog('quick-quiz-dialog')
}
function quizResult(p){
  quizDraft=p;DayleafThemes.apply(p,false)
  show('Your learning profile',typeCard(p.type,p.visualTheme)+profileStudioPreview(p)+
    '<div class="profile-result-copy"><h3>Ready to learn?</h3><p>Dayleaf will use your chosen style when making lessons. Change your style, language or appearance whenever you like.</p></div>'+
    '<div class="profile-result-actions">'+foot(submit('That’s me!','check'),button('entryFineTuneLater','Tweak my style','','outline'))+
    hint('You can choose another look for this learning style later. Seven optional questions are available there.')+'</div>'+
    foot(button('quizAgain','Try my answers again','','text')),async()=>saveLearnerProfile(p))
  setProfileDialog('quick-result-dialog')
}
function profileStudioPreview(p){
  const t=DayleafThemes.resolve({type:p.type,visualTheme:p.visualTheme})
  return '<section class="profile-dashboard-preview" aria-label="Example of your learning studio"><div class="profile-preview-top"><span class="kicker">Your studio preview</span><small>Example only</small></div>'+
    '<div class="profile-preview-example"><div><strong>Today</strong><h3>'+esc(t.setupTitle||t.title)+'</h3><p>'+esc(t.setupCopy||t.description)+'</p></div>'+
    (t.cutout?'<img src="'+esc(t.cutout)+'" alt="" width="90" height="82" decoding="async">':'')+'</div>'+
    '<div class="profile-preview-action"><span>Next action in your studio</span><strong>'+esc(t.action)+'</strong></div></section>'
}
async function saveLearnerProfile(p,deviceSettings=null){
  const profile={...p,visualTheme:DayleafThemes.profilePreference(p.type,p.visualTheme)}
  if(!profile.language?.trim())throw Error('Choose a language.')
  if(profile.zone!==zone())data.sessions.forEach(s=>P.check(s,profile.zone))
  await update(d=>{d.profile=profile;if(deviceSettings)d.settings={...(d.settings||{}),...deviceSettings}})
  selectedDay=today()
  const next=afterProfile
  afterProfile=null
  hide()
  if(next)return next()
  toast('Profile saved. Your studio is ready.')
}
Object.assign(actions,{
  quizBack:()=>{const i=quizStep,selected=$('[name=q'+i+']:checked');if(selected)quizAnswers[i]=Number(selected.value);quizStep=Math.max(0,i-1);quizQuestion()},
  entryFineTuneLater:()=>profileDetails(quizDraft,true),
  profileEditBack:()=>{if(data.profile)profile();else if(quizDraft)quizResult(quizDraft);else quiz()},
  quizResultBack:()=>quizResult(quizDraft)
})
function themeArtwork(t){return t.cutout?'<div class="theme-art raised-theme-art" aria-hidden="true"><img class="theme-raised-cutout" src="'+esc(t.cutout)+'" decoding="async" alt=""></div>':'<div class="theme-art" aria-hidden="true"><div class="theme-emblem">'+I(t.icon,58)+'</div><img class="theme-leaf-back" src="raised-leaf.webp" alt=""><img class="theme-leaf-front" src="raised-leaf.webp" alt=""></div>'}
function typeCard(type,visualTheme='auto') {
  const t=DayleafThemes.resolve({type,visualTheme})
  const descriptions=['You like to ask questions, connect ideas and use what you learn in real life.','You like clear steps and a goal you can check.','You like to see an example and then try it yourself.','You remember ideas through people, stories and everyday situations.']
  return `<div class="typecard theme-result profile-style-card" data-theme="${t.id}" data-world="${t.worldId}"><div class="profile-card-title"><div class="kicker">Your learning style</div><h3>The ${D.types[type].name}</h3></div>${themeArtwork(t)}<div class="profile-card-description"><p>${esc(descriptions[type]||D.types[type].short)}</p><div class="theme-result-label"><strong>${esc(t.world.name)}</strong><span>${esc(t.world.texture)} · Appearance</span></div></div></div>`
}
function worldOptions(type,value){
  const selected=DayleafThemes.choicePreference(value,type),choices=DayleafThemes.choices(type)
  const option=t=>'<option value="'+esc(t.id)+'" '+(selected===t.id?'selected':'')+'>'+esc(t.label)+'</option>'
  const groups=[...new Set(choices.map(t=>t.group).filter(Boolean))]
  return option(choices[0])+groups.map(group=>'<optgroup label="'+esc(group)+'">'+choices.filter(t=>t.group===group).map(option).join('')+'</optgroup>').join('')
}
function profileDetails(p,fromResult=false) {
  p={...p,visualTheme:DayleafThemes.profilePreference(p.type,p.visualTheme)}
  DayleafThemes.apply(p,false)
  const zones=[...new Set([p.zone||deviceZone,deviceZone,'UTC',...(Intl.supportedValuesOf?.('timeZone')||[])])]
  const basics=[
    field('name','First name (optional)',p.name,'maxlength="48" placeholder="For display only"'),
    field('language','Lesson language',p.language||'English','required maxlength="42"'),
    field('studyMinutes','Minutes you usually have to study',p.studyMinutes||20,'type="number" min="5" max="240" required')
  ].join('')
  const studyControls=[
    select('path','Why are you learning?',D.paths,p.path),
    select('level','Learning level',D.levels,p.level),
    select('tone','How lessons should sound',D.styles,p.tone),
    select('bestTime','When is it easiest to focus?',['Morning','Afternoon','Evening','Varies'],p.bestTime||'Varies'),
    field('restHours','Rest time (optional; for planning)',p.restHours,'maxlength="100" placeholder="e.g. after 9 pm"'),
    select('zone','Time zone',zones,p.zone||deviceZone)
  ].join('')
  const backgroundControls=[
    select('age','Age group (optional)',D.ageBands,p.age),
    select('stage','Study or work setting (optional)',D.stages,p.stage),
    field('region','Country or region (optional; local examples)',p.region,'maxlength="160"'),
    field('occupation','Occupation (optional; useful work examples)',p.occupation,'maxlength="160"')
  ].join('')
  const interests=Learner.interestParts(p.interests)
  const interestControls=`<fieldset class="profile-interests"><legend>What are you interested in? (optional)</legend>
    ${hint('Choose as many as you like. Day Leaf can use these topics to make examples feel more relevant to you.')}
    <div class="interest-grid">${Learner.interestOptions.map(x=>`<label class="choice interest-chip"><input type="checkbox" name="interestChoice" value="${esc(x)}" ${interests.selected.includes(x)?'checked':''}>${esc(x)}</label>`).join('')}</div>
    ${field('interestOther','Other interests (optional)',interests.other,'maxlength="500" placeholder="e.g. photography, baking, project management"')}
  </fieldset>`
  const accessibilityControls=`<div class="accessibility-preferences"><div class="fields">${select('profileTextSize','Text size in Dayleaf',['Normal','Large','Extra large'],data.settings?.textSize||'Normal')}</div><label class="choice"><input type="checkbox" name="profileReduceMotion" ${data.settings?.reduceMotion?'checked':''}> Reduce moving effects in Dayleaf</label><p class="hint">These two settings affect this device. They do not send information outside Dayleaf.</p><label>Accessibility preferences (optional)<input name="accessibility" value="${esc(p.accessibility||'')}" maxlength="160" aria-describedby="accessibility-help" placeholder="e.g. bigger text, captions, slower speech"></label>
    <p class="hint" id="accessibility-help">Tell Dayleaf what makes learning easier for you. For example, larger text, captions, slower speech or simpler words. The text you enter here is only included in generated prompts if you allow it below. Captions depend on the lesson format.</p></div>`
  show('Your learning profile',`<div id="result">${typeCard(p.type,p.visualTheme)}</div>
    ${hint('Choose a look from your learning style. Retake the quiz if you want to find your learning style again.')}
    <div class="profile-basic"><div class="fields">
    <label>Design world<select name="visualTheme" id="visual-theme">${worldOptions(p.type,p.visualTheme)}</select><small class="hint">Choose one of the three looks for your learning style.</small></label>
    ${basics}</div></div>
    <div class="profile-control-groups">
      <details class="profile-option"><summary><strong>Study preferences</strong><small>Purpose, level, tone and time zone</small></summary><div class="fields">${studyControls}</div>
      ${data.sessions.length?note('Changing the time zone keeps the same clock times in Dayleaf. Update any events you already added to a calendar.') : ''}</details>
      <details class="profile-option"><summary><strong>Interests and examples</strong><small>Optional details for useful examples</small></summary>
      <div class="fields">${backgroundControls}</div>
      ${interestControls}
      ${field('context','Examples I relate to (optional)',p.context,'maxlength="80" placeholder="e.g. life in Lagos, fashion or football"')}
      ${hint('Your first name and exact age group stay out of prompts. Study setting, examples and broad age context can shape lessons. Use Prefer to skip or clear a field to remove it.')}</details>
      <details class="profile-option"><summary><strong>Accessibility</strong><small>Captions, simpler words and other learning needs</small></summary>${accessibilityControls}</details>
      <details class="profile-option"><summary><strong>What is shared</strong><small>Choose what can go into lesson prompts</small></summary>
      <label class="choice"><input type="checkbox" name="shareBackground" ${p.shareBackground?'checked':''}> Allow my optional region, occupation, interests and accessibility preferences to be included in prompts</label>
      <div class="notice"><strong>Background shared in generated prompts</strong><p id="background-preview"></p></div></details>
    </div>
    <div class="profile-form-actions">${foot(button(fromResult?'quizResultBack':'profileEditBack','Back','','text'),submit('Save my style','check'))}</div>`,async fd=>{
    const profile={...p,...Object.fromEntries(fd),interests:Learner.interestValue(fd.getAll('interestChoice'),fd.get('interestOther')),shareBackground:fd.has('shareBackground'),studyMinutes:Number(fd.get('studyMinutes')),answers:p.answers,type:p.type}
    delete profile.interestChoice;delete profile.interestOther;delete profile.profileTextSize;delete profile.profileReduceMotion
    for(const k of ['language','name','context'])profile[k]=profile[k].trim()
    const textSize=fd.get('profileTextSize');if(!['Normal','Large','Extra large'].includes(textSize))throw Error('Choose a text size.');
    await saveLearnerProfile(profile,{textSize,reduceMotion:fd.has('profileReduceMotion')})
  },true)
  setProfileDialog('profile-edit-dialog')
  const refreshTheme=()=>{
    const type=p.type,selected=DayleafThemes.choicePreference($('#visual-theme').value,type)
    $('#visual-theme').innerHTML=worldOptions(type,selected)
    const newProfile={type,visualTheme:selected};DayleafThemes.apply(newProfile,false)
    $('#result').innerHTML=typeCard(type,selected)
  }
  $('#visual-theme').onchange=refreshTheme
  quizDraft=p
  const preview=()=>{
    const fd=new FormData($('#form')),v=Object.fromEntries(fd);
    const shared=Learner.promptContext({...v,interests:Learner.interestValue(fd.getAll('interestChoice'),fd.get('interestOther')),shareBackground:fd.has('shareBackground')});
    $('#background-preview').textContent=[
      v.age==='Under 18'?'Examples for a young learner':v.age&&v.age!=='Prefer to skip'?'Examples for an adult learner':'',
      v.stage&&v.stage!=='Prefer to skip'?'Study setting: '+v.stage:'',
      v.context?'Examples related to: '+v.context:'',
      shared
    ].filter(Boolean).join(' · ')||'No optional background information is shared.';
  }
  $('#form').addEventListener('input',preview)
  preview()
}
function profile(){
  const p=data.profile
  DayleafThemes.apply(p,false)
  const summary=[['Name',p.name||'Learner'],['Main purpose',p.path],['Level',p.level],['Language',p.language],['Tone',p.tone],['Time zone',p.zone],['Age group',p.age],['Setting',p.stage],['Interests',p.interests],['Accessibility preferences',p.accessibility],['Examples',p.context],['Design world',DayleafThemes.resolve(p).world.name]]
  const section=(title,desc,...actionsList)=>'<details class="profile-hub-card profile-option"><summary><strong>'+title+'</strong><small>'+desc+'</small></summary>'+foot(...actionsList)+'</details>'
  const weekly=typeof Learner!=='undefined'?Learner.studyGoalSummary(data,today()):null
  show('My profile & settings',typeCard(p.type,p.visualTheme)+hint('Change your learning style any time. It is not a test of your ability.')+
    (weekly?.active?goalSummaryCard(weekly):'')+
    '<div class="profile-hub-primary">'+button('editProfile','Make it mine','edit','primary')+'</div><div class="profile-hub-grid">'+
    section('Learning preferences','Try the quiz again or explore your preferences.',button('retake','Try the quiz again','','text'),button('deepAssessment','Ask me more','','text'))+
    section('Learning support','Find your starting point and keep lessons manageable.',button('learnerQuiz','What do I know?'),button('learnerCheckIn','How’s my day going?'),button('learnerAutomation','Automatic study help'),button('studyGoals','My weekly goal','schedule'),button('profileNextStep','What should I do next?','sparkle'))+
    section('Device & data','Your materials are saved here. Set text size, motion and storage or make a private backup.',button('device','My device settings','lock'),button('data','My files & backups','download'))+
    section('Reminders & help','Set alerts or learn how to use this studio.',button('studyReminders','Reminders','clock'),button('help','Show me around','help'))+
    '</div><details class="profile-option"><summary><strong>My current preferences</strong><small>See the details saved for your profile</small></summary><dl>'+summary.filter(([,v])=>v&&v!=='Prefer to skip').map(([label,v])=>'<div><dt>'+label+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'+
    (p.deepAnswers?'<h3>Your two strongest preferences</h3>'+Learner.assessment(p.deepAnswers).map(x=>'<p><strong>'+x.name+'</strong> · '+x.score+' choices. '+esc(x.reasons.join('; ')||'Also available as a teaching approach.')+'</p>').join(''):'')+'</details>'+
    foot(button('close','Back to my studio','','text')),null,true)
  setProfileDialog('profile-hub-dialog')
}
function goalSummaryCard(summary,showEdit=true){
  const {goal,completedSessions,completedPlannedMinutes,met}=summary
  return '<section class="profile-goal-card"><div><span class="kicker">This week</span><h3>'+esc(met?'You reached your goal!':'One step at a time')+'</h3>'+
    (goal.sessionsPerWeek?'<label>Lessons marked done <strong>'+completedSessions+' / '+goal.sessionsPerWeek+'</strong><progress max="'+goal.sessionsPerWeek+'" value="'+Math.min(completedSessions,goal.sessionsPerWeek)+'"></progress></label>':'')+
    (goal.minutesPerWeek?'<label>Planned minutes marked done <strong>'+completedPlannedMinutes+' / '+goal.minutesPerWeek+'</strong><progress max="'+goal.minutesPerWeek+'" value="'+Math.min(completedPlannedMinutes,goal.minutesPerWeek)+'"></progress></label>':'')+
    '<p class="hint">Minutes are the planned time for completed lessons, not time measured by a clock.</p></div>'+(showEdit?button('studyGoals','Edit my goal','edit','text'):'')+'</section>'
}
function studyGoals(){
  if(!data.profile)return requireProfile(studyGoals)
  const goal=Learner.studyGoal(data.profile),summary=Learner.studyGoalSummary(data,today()),has=!!data.profile.studyGoal
  show('My weekly goal',(summary.active?goalSummaryCard(summary,false):hint('A small goal is enough. Choose what fits your life. You can use Dayleaf without a goal.'))+
    '<div class="fields">'+field('goalSessions','Lessons to finish each week',has?goal.sessionsPerWeek:3,'type="number" min="0" max="35" required')+
    field('goalMinutes','Planned study minutes each week',has?goal.minutesPerWeek:60,'type="number" min="0" max="2400" required')+'</div>'+
    hint('Enter 0 for a target you do not want to use. You can change targets without losing study history.')+
    select('goalIntention','What would you like to get out of learning?',Learner.goalIntentions,goal.intention)+
    hint('Your choice can guide lessons. The goal is not a test of your ability.')+
    foot(button('profile','Back'),submit('Save my weekly goal','check')),async fd=>{
      const sessionsRaw=fd.get('goalSessions'),minutesRaw=fd.get('goalMinutes'),sessionsPerWeek=Number(sessionsRaw),minutesPerWeek=Number(minutesRaw),intention=fd.get('goalIntention')
      if(sessionsRaw===null||minutesRaw===null||!String(sessionsRaw).trim()||!String(minutesRaw).trim()||!Number.isInteger(sessionsPerWeek)||sessionsPerWeek<0||sessionsPerWeek>35||!Number.isInteger(minutesPerWeek)||minutesPerWeek<0||minutesPerWeek>2400||!Learner.goalIntentions.includes(intention))throw Error('Choose a valid weekly target and learning purpose.')
      await update(d=>{d.profile.studyGoal={sessionsPerWeek,minutesPerWeek,intention}})
      profile();toast('Your weekly goal is saved.')
    })
  setProfileDialog('profile-goal-dialog')
}
function profileNextStep(){
  const count=data.materials.length,plans=data.sessions.length
  const step=!count?{title:'Start with one thing you want to learn',text:'Add a book, note or file you already have. Dayleaf uses your own material to make lessons.',act:'add',label:'Add my first material',icon:'plus'}:!plans?{title:'Make one small lesson',text:'Pick a material and a time that suits your day. You can change it later.',act:'new',label:'Plan my first lesson',icon:'schedule'}:{title:'Pick up where you left off',text:'Today shows your next lesson and what you can do now.',act:'today',label:'Open Today',icon:'book'}
  show('Let’s get learning','<div class="profile-hub-card"><h3>'+step.title+'</h3><p>'+step.text+'</p></div>'+foot(button('profile','Back'),button(step.act,step.label,step.icon,'primary')))
  setProfileDialog('profile-help-dialog')
}
function help(){
  show('Using Dayleaf',`<div class="profile-hub-card"><h3>Your studio guide</h3><p>Watch the short introduction and navigation guide whenever you need them.</p>${foot(data.profile?button('profileStudioGuide','Show me around','help','primary'):button('profile','Find my learning style','sparkle','primary'))}</div>
    <div class="instructions">
    <h3>1. Build a library</h3><p>Save your books, notes, audio, videos or web links. Add a short focus like “Chapter 4, examples on page 72” to tell NotebookLM which part matters.</p>
    <h3>2. Plan a lesson</h3><p>Answer three questions about how you learn. Choose a topic, the relevant materials and one or more study times.</p>
    <h3>3. Create your lesson</h3><p>Open a session and choose Create audio in Dayleaf to make a recording on your device. You can also copy the prompt to NotebookLM for other lesson formats, then attach the result to your session.</p>
    <h3>4. Add it to your calendar</h3><p>Use Schedule to download an iCalendar file or open a single date in Google Calendar. Downloaded calendar events are separate copies.</p>
    </div>${note('Your library stays in this browser. Anyone using this browser profile can see it. Keep a backup before changing devices or clearing site data.')}${foot(button('data','My files & backups','lock'),button('close','Got it!','','primary'))}`)
  setProfileDialog('profile-help-dialog')
}
function backupPreparedLabel(){
  try{const value=localStorage.getItem('dayleaf-backup-prepared-at'),time=Date.parse(value||'');if(Number.isFinite(time))return 'Last backup prepared '+new Date(time).toLocaleString()+'. Keep the downloaded file safe.'}catch{}
  return 'No recent backup recorded on this device.'
}
async function manageData(){
  const total=[...data.materials,...data.outputs].reduce((sum,m)=>sum+(m.bytes||0),0)
  show('Your data',`<section class="profile-device-summary"><div class="profile-device-icon">${I('lock',25)}</div><div><h3>Saved on this device</h3><p>${plural(data.materials.length,'material')} · ${plural(data.sessions.length,'plan')} · ${plural(data.outputs.length,'lesson')} · ${esc(bytes(total))}</p><p>${esc(backupPreparedLabel())}</p></div></section>
    <section class="profile-hub-card"><h3>Check my saved files</h3><p>Find missing files before making a backup. Dayleaf checks their presence and size without opening their contents.</p><div id="profile-file-health" role="status" aria-live="polite"></div>${foot(button('profileAuditFiles','Check my files','check'))}</section>
    <section class="profile-hub-card"><h3>Back up your library</h3><p>Keep your private profile, files, notes, plans and saved lessons in one backup. It is not encrypted.</p>${foot(button('backup','Back up now','download','primary'))}</section>
    ${data.profile&&typeof Offline!=='undefined'?'<section class="profile-hub-card"><h3>Move to another device</h3><p>Keep both copies by reviewing and merging differences. Alternatively, restore a chosen copy.</p>'+foot(button('mergeBackup','Combine backups','upload'))+'</section>':''}
    <details class="profile-option" ${!data.profile?'open':''}><summary><strong>Restore by replacing this library</strong><small>Review what the chosen backup contains first.</small></summary>
    ${hint('This replaces current data in this browser. Back up first if you want to keep it.')}
    <label>Dayleaf backup<input type="file" name="backup" accept=".dayleaf"></label>
    ${foot(submit('Review backup'))}</details>
    <details class="profile-option"><summary><strong>Clear local data</strong><small>Remove your profile, notes, files and plans from this browser.</small></summary>${foot(button('erase','Clear all data','trash','danger'))}</details>
    ${foot(button('close','Back','','text'))}`,async fd=>{
    const chosen=fd.get('backup');if(!chosen?.size)throw Error('Choose a backup file.')
    const {state,files}=await S.readBackup(chosen)
    confirmChange('Replace your library?',`Restore ${plural(state.materials.length,'material')}, ${plural(state.sessions.length,'plan')} and ${plural(state.outputs.length,'lesson')}? This replaces all current Dayleaf data here.`,'Replace and restore',async()=>{
      await update(d=>Object.assign(d,state,{revision:d.revision}),files,[],true)
      goto('today')
      toast('Library restored')
    },manageData)
  })
  setProfileDialog('profile-data-dialog')
}

Object.assign(actions,{
  studyGoals,profileNextStep,
  profileAuditFiles:async b=>{
    const status=$('#profile-file-health');if(!status||typeof Learner==='undefined')return
    if(b)b.disabled=true;const revision=data.revision
    try{
      const report=await Learner.libraryHealth(data,id=>S.file(id),(checked,total)=>{if(status.isConnected)status.textContent='Checked '+checked+' of '+total+' files.'})
      if(!status.isConnected)return
      if(revision!==data.revision){status.textContent='Your library changed during the check. Run it again.';return}
      status.innerHTML='<p><strong>'+report.good+' of '+report.checked+' saved files verified by size.</strong></p>'+(report.complete?'<p class="hint">'+(report.checked?'No missing or size-mismatched files found. This is not a content review.':'No imported files to check. Your notes and plans are still included in backups.')+'</p>':'<p class="hint">These items need attention before a complete backup is possible:</p><ul>'+report.issues.map(x=>'<li>'+esc(x.title)+' — '+esc(x.reason)+'</li>').join('')+'</ul>'+button('library','Open Library','book','text'))
    }finally{if(b?.isConnected)b.disabled=false}
  },
  editProfile:()=>profileDetails(data.profile),retake:()=>quiz(),quizAgain:()=>quiz(quizDraft.answers),
  backup:async()=>{download(await S.backup(data),'Dayleaf-'+today()+'.dayleaf');try{localStorage.setItem('dayleaf-backup-prepared-at',new Date().toISOString())}catch{};toast('Backup prepared. Keep the downloaded file private.')},
  erase:()=>confirmChange('Clear all Dayleaf data?','This removes your files, profile and plans in this browser. Imported calendar events and external notebooks will remain.','Clear all data',async()=>{
    await update(d=>{delete d.learner;Object.assign(d,S.empty(),{revision:d.revision})},[],[],true)
    goto('today')
    toast('Local data cleared')
  },manageData)
})

function learnerState(d){return d.learner ||= {checkins:{},quizzes:[],feedback:[],adaptations:{}}}
function deeperAssessment(){
  const p=data.profile;
  if(!p)return quiz();
  show('Explore your learning preferences',hint('Optional: seven questions about the teaching approaches that help you. This is not an ability test.')+
    Learner.questions.map(([q,...answers],i)=>'<fieldset><legend>'+esc(q)+'</legend><div class="choices">'+answers.map((a,j)=>'<label class="choice"><input type="radio" name="deep'+i+'" value="'+j+'" '+(p.deepAnswers?.[i]===j?'checked':'')+' required>'+esc(a)+'</label>').join('')+'</div></fieldset>').join('')+foot(button('profile','Skip'),submit('Show my learning styles')),async fd=>{
      const answers=Learner.questions.map((_,i)=>{const v=fd.get('deep'+i);if(v===null||!String(v).trim()||!Number.isInteger(Number(v)))throw Error('Choose one answer for each question.');return Number(v)}),top=Learner.assessment(answers);
      show('Your strongest preferences',top.map(x=>'<h3>'+x.name+'</h3><p>'+esc(x.reasons.join('; ')||'An alternative teaching approach.')+'</p><p>'+x.score+' of 7 choices</p>').join('')+select('type','Choose your main preference',Learner.names,top[0].name)+foot(button('deepAssessment','Try again'),submit('Save my choices')),async values=>{
        await update(d=>{d.profile.deepAnswers=answers;d.profile.type=Learner.names.indexOf(values.get('type'));d.profile.visualTheme=DayleafThemes.profilePreference(d.profile.type,d.profile.visualTheme)})
        profile()
      });
    },true)
}
function learnerCheckIn(){
  if(!data.profile)return requireProfile(learnerCheckIn);
  const p=data.profile,prior=data.learner?.checkins?.[today()]||{},r=typeof Review!=='undefined'?Review.dashboard(data,today(),7):null;
  const story=r?Review.progressStory(r,DayleafThemes.resolve({type:p.type}).id):null;
  const mood=[['focused','Ready to focus','sparkle','Keep the time you choose.'],['busy','A lot going on','clock','A short step can still count.'],['tired','Need a slower day','leaf','Make room for rest.']];
  show('How am I doing?',(story?'<section class="checkin-story"><div><span class="kicker">Last 7 days</span><h3>'+esc(story.title)+'</h3><p>'+esc(story.wins.length?story.wins.join(' · '):'No study activity recorded yet. Start when you feel ready.')+'</p></div>'+button('progressOverview','See my progress','progress','text')+'</section>':'')+
    '<h3>How does today feel?</h3>'+hint('Choose what feels true today. It helps Dayleaf suggest a lesson that fits your energy.')+
    '<fieldset class="checkin-moods"><legend class="schedule-sr">Choose your energy</legend>'+mood.map(([value,label,icon,copy])=>'<label class="checkin-mood"><input type="radio" name="energy" value="'+value+'" '+((prior.energy||'focused')===value?'checked':'')+' required><span class="checkin-mood-icon" aria-hidden="true">'+I(icon,26)+'</span><span><strong>'+label+'</strong><small>'+copy+'</small></span></label>').join('')+'</fieldset>'+
    field('minutes','Minutes available today',prior.minutes||p.studyMinutes||20,'type="number" min="5" max="240" required')+
    '<p id="checkin-suggestion" class="checkin-suggestion" role="status" aria-live="polite"></p>'+
    foot(button('close','Not now'),submit('Save how I feel')),async fd=>{
      const energy=fd.get('energy'),minutes=Number(fd.get('minutes'));
      if(!mood.some(m=>m[0]===energy)||!Number.isInteger(minutes)||minutes<5||minutes>240)throw Error('Choose a feeling and 5–240 minutes.');
      const suggested=Learner.shortSession(minutes,energy);
      await update(d=>{const l=learnerState(d);l.checkins[today()]={energy,minutes,suggestedMinutes:suggested}});
      show('Your day, your pace','<section class="checkin-story checkin-saved"><div><span class="kicker">Your suggested lesson</span><h3>'+suggested+' minutes</h3><p>'+esc(energy==='tired'?'A small lesson is enough for today. Rest counts too.':energy==='busy'?'One manageable step can fit a busy day.':'Make the most of the time you have.')+'</p></div></section>'+note('Your plan remains unchanged until you edit it.')+foot(button('progressOverview','See my progress','progress','text'),button('today','Find a lesson','book','primary'),button('close','Done','','text')))
    });
  const form=$('#form'),target=$('#checkin-suggestion');
  if(form&&target){
    const preview=()=>{const fd=new FormData(form),minutes=Number(fd.get('minutes'));target.textContent=Number.isInteger(minutes)&&minutes>=5&&minutes<=240?'Suggested lesson: '+Learner.shortSession(minutes,fd.get('energy'))+' minutes. Your calendar stays the same.':'Choose 5–240 minutes.'};
    form.addEventListener('input',preview);preview();
  }
}

function learnerQuiz(b){
  if(!data.profile)return requireProfile(()=>learnerQuiz(b));
  const s=session(b?.dataset?.id),day=b?.dataset?.day||today();
  const materials=s?s.sourceIds.map(material).filter(Boolean):data.materials;
  show('Check your starting knowledge',hint('Choose sources for a short recall check. A reading-based quiz is only a starting point.')+
    materials.map(m=>'<label class="choice"><input type="checkbox" name="material" value="'+esc(m.id)+'" checked>'+esc(m.title)+'</label>').join('')+
    select('level','Or choose your own level',D.levels,data.profile.level)+
    foot(button('learnerNew','I’m new to this'),button('learnerOwn','Pick my own level'),submit('Let’s quiz')),async fd=>{
      const chosen=materials.filter(m=>fd.getAll('material').includes(m.id)),qs=Learner.sourceQuestions(chosen);
      if(!qs.length)return show('Add readable source text',hint('There is not enough readable text to make a grounded question. Add notes or choose your own starting level.')+select('level','Starting level',D.levels,data.profile.level)+foot(button('learnerNew','I’m new to this'),button('learnerOwn','Pick my own level')))
      show('Recall what you know',hint('Complete the missing word or type “I don’t know”.')+qs.map((q,i)=>'<fieldset><legend>'+esc(q.question)+'</legend>'+hint('Source: '+esc(q.source)+' · '+esc(q.location))+field('answer'+i,'Your answer','','maxlength="160"')+'</fieldset>').join('')+foot(submit('How did I do?')),async answers=>{
        const result=Learner.mark(qs,qs.map((_,i)=>answers.get('answer'+i)));
        await update(d=>learnerState(d).quizzes.push({...result,session:s?.id||null,day,at:new Date().toISOString()}));
        show('Your starting point',note(result.score+' of '+result.total+' words recalled. Suggested level: '+result.level+'. This is a small recall check, not a full assessment.')+
          result.results.map(r=>'<h3>'+esc(r.correct?'Correct':'Review this answer')+'</h3><p><strong>'+esc(r.answer)+'</strong> completes the original phrase.</p><p>'+esc(r.passage)+'</p><p>'+esc(r.source)+' · '+esc(r.location)+'</p>').join('')+
          hint('Start with '+esc(result.results.find(r=>!r.correct)?.location||result.results[0].location)+' in '+esc(result.results.find(r=>!r.correct)?.source||result.results[0].source)+'.')+
          select('level','Use this level or adjust it',D.levels,result.level)+foot(button('learnerOwn','Save my level'),button('close','Done','','primary')))
      },true)
    },true)
}
function learnerFeedback(b){
  const s=session(b?.dataset?.id),day=b?.dataset?.day||today();
  if(!s)return toast('Choose a session first.');
  const l=data.learner||{},check=l.checkins?.[day]||{},previous=l.adaptations?.[s.id],auto=Learner.adaptationFor(data,s,day);
  const missed=P.dates(s).filter(d=>d<today()&&!done(s,d)).length;
  show('Tell us how that lesson went',hint(l.automation?.adapt?'Your feedback can shape upcoming related lessons automatically. Review the direction or make a manual change here.':'Dayleaf suggests a change; it only applies after you accept it.')+
    select('feedback','How did you find it?',['Too easy','Just right','Confusing','Try another format'],'Just right')+
    (previous?note('Current suggestion: '+esc(previous.direction))+foot(button('learnerUndo','Undo last change','','text',attrs(s,day))):auto?note('Automatic suggestion: '+esc(auto.direction)+' '+esc(auto.reason))+foot(button('learnerAutoPause','Undo Dayleaf’s change','','text',attrs(s,day))):l.automation?.adapt&&l.autoOverrides?.[s.id+'/'+day]?note('Automatic changes are paused for this date.')+foot(button('learnerAutoResume','Use Dayleaf’s change again','','text',attrs(s,day))):'')+
    foot(button('close','Skip'),submit('What should I try?')),async fd=>{
      const feedback=fd.get('feedback'),suggestion=Learner.suggestion({feedback,quiz:(l.quizzes||[]).filter(q=>q.session===s.id),missed,minutes:check.minutes||s.minutes,energy:check.energy});
      show('Your next lesson',note(esc(suggestion.reason))+hint('Suggested length: '+suggestion.minutes+' minutes. This does not automatically edit the calendar.')+
        '<label>Teaching direction<textarea name="direction" rows="4" maxlength="500" required>'+esc(suggestion.direction)+'</textarea></label>'+
        field('minutes','Preferred length',suggestion.minutes,'type="number" min="5" max="240" required')+
        foot(l.automation?.adapt?button('learnerAutoFeedback','Use this feedback next time','','outline',attrs(s,day)+' data-feedback="'+esc(feedback)+'"'):button('close','Keep it as it is'),submit('Try this change')),async v=>{
          await update(d=>{const l=learnerState(d);l.feedback.push({session:s.id,day,feedback,at:new Date().toISOString()});l.adaptations[s.id]={direction:String(v.get('direction')).trim(),minutes:Number(v.get('minutes')),reason:suggestion.reason,previous:previous?{...previous,previous:null}:null}});
          hide();toast('Teaching preference saved. You can undo it from lesson feedback.')
        })
    })
}

function learnerAutomation(){
  if(!data.profile)return requireProfile(learnerAutomation);
  const l=data.learner||{},a=l.automation||{},on=k=>a[k]?'checked':'';
  show('Study automation',
    note('Choose what Dayleaf may change. You can turn these off at any time. Your saved files, custom prompts and locked study sessions stay unchanged.')+
    '<label class="choice"><input name="adapt" type="checkbox" '+on('adapt')+'> Adapt upcoming lessons to my feedback and recall</label>'+
    hint('Uses your feedback, starting quiz, practice answers and daily check-in to choose a teaching direction and a manageable lesson length. You can override any suggestion. The calendar time stays the same.')+
    '<label class="choice"><input name="catchUp" type="checkbox" '+on('catchUp')+'> Automatically find time for recently missed lessons</label>'+
    hint('While Dayleaf is open, it checks the last seven days and looks ahead seven days. It keeps your rest days, daily limit, exam date and other planned sessions. Lessons with saved work or previous moves are left alone.')+
    '<label class="choice"><input name="shorten" type="checkbox" '+on('shorten')+'> Allow shorter catch-up sessions if full length will not fit</label>'+
    hint('Without permission to check an external calendar, only your Dayleaf schedule can be checked. You can undo a move from Schedule › What changed? No events are sent automatically.')+
    foot(button('close','Cancel'),button('reviewSchedule','See moved lessons','schedule'),submit('Save study help','check')),async fd=>{
      const automation={adapt:fd.has('adapt'),catchUp:fd.has('catchUp'),shorten:fd.has('shorten')};
      await update(d=>Object.assign(learnerState(d),{automation}));
      hide();toast('Study automation saved.');
      await runLearnerAutomation({force:true});
    },true)
}
let learnerAutomationRunning=false, lastAutoCheck=0;
async function runLearnerAutomation({force=false}={}){
  if(learnerAutomationRunning||saving||modal.open||!data?.learner?.automation?.catchUp||(document.hidden&&!force))return;
  if(!force&&Date.now()-lastAutoCheck<30_000)return;
  lastAutoCheck=Date.now();
  learnerAutomationRunning=true;
  try{
    const externalBusy=typeof DayleafCalendarUI!=='undefined'&&typeof DayleafCalendarUI.busyIntervals==='function'?DayleafCalendarUI.busyIntervals():null;
    const result=PlanRules.autoCatchUp(data,{now:Date.now(),zone:zone(),id:D.id,busy:Array.isArray(externalBusy)?externalBusy:[]});
    if(!result.changes.length)return;
    await update(d=>{d.sessions=result.sessions;d.planChanges=[...(d.planChanges||[]),...result.changes].slice(-40)});
    toast(result.changes.length+' missed '+(result.changes.length===1?'lesson moved':'lessons moved')+'. Open What changed? in Schedule.');
  }catch(e){console.warn('Study automation did not change your plan:',e.message)}
  finally{learnerAutomationRunning=false}
}
function learnerAutoPause(b){
  const s=session(b.dataset.id),day=b.dataset.day;
  if(!s||!P.isDate(day))return;
  confirmChange('Undo this automatic lesson change?',esc(s.title)+' will use its original teaching direction for this date. Automatic changes remain on for other sessions.','Use original lesson',async()=>{
    await update(d=>{const l=learnerState(d);l.autoOverrides||={};l.autoOverrides[s.id+'/'+day]=true});
    if(typeof studio==='function')studio(session(s.id),day);else hide();
    toast('Automatic change paused for this lesson.');
  },()=>learnerFeedback(b));
}
Object.assign(actions,{
  deepAssessment:deeperAssessment,learnerCheckIn,learnerQuiz,learnerFeedback,learnerAutomation,learnerAutoPause,
  learnerAutoResume:async b=>{const s=session(b.dataset.id),day=b.dataset.day;if(!s||!P.isDate(day))return;await update(d=>{const l=learnerState(d);if(l.autoOverrides)delete l.autoOverrides[s.id+'/'+day]});if(typeof studio==='function')studio(session(s.id),day);else hide();toast('Automatic change restored for this lesson.');},
  learnerAutoFeedback:async b=>{const s=session(b.dataset.id),day=b.dataset.day,feedback=b.dataset.feedback;if(!s||!P.isDate(day)||!['Too easy','Just right','Confusing','Try another format'].includes(feedback))return;await update(d=>learnerState(d).feedback.push({session:s.id,day,feedback,at:new Date().toISOString()}));hide();toast('Feedback saved for future related lessons.');},
  learnerNew:async()=>{await update(d=>{d.profile.level='New to this'});hide();toast('Starting level saved.')},
  learnerOwn:async()=>{const value=$('[name=level]')?.value;if(!D.levels.includes(value))return;await update(d=>{d.profile.level=value});hide();toast('Starting level saved.')},
  learnerUndo:async b=>{await update(d=>{const l=learnerState(d),prior=l.adaptations[b.dataset.id]?.previous;if(prior)l.adaptations[b.dataset.id]=prior;else delete l.adaptations[b.dataset.id]});hide();toast('Last teaching change undone.')}
})
