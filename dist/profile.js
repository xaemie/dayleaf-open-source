'use strict'
let quizDraft,quizAnswers=[],quizStep=0
const characterChoices=[['female','Female character'],['male','Male character'],['neutral','No character']]
const savedCharacter=p=>characterChoices.some(([id])=>p?.character===id)?p.character:'female'
function characterField(p){
  return '<label>My learning character (optional)<select name="character">'+characterChoices.map(([id,label])=>'<option value="'+id+'" '+(savedCharacter(p)===id?'selected':'')+'>'+label+'</option>').join('')+'</select></label><p class="hint">Choose the illustration you prefer. You can change it any time. This choice stays in Dayleaf and is not used to shape your lessons.</p>'
}

const profileDefaults=(answers,skipped=false)=>({name:'',path:D.paths[0],level:D.levels[0],language:'English',tone:D.styles[0],zone:deviceZone,age:D.ageBands[0],stage:D.stages[0],region:'',occupation:'',bestTime:'Varies',studyMinutes:20,restHours:'',interests:'',accessibility:'',context:'',shareBackground:false,visualTheme:'auto',...data.profile,answers:[...answers],quizSkipped:skipped,type:skipped?0:D.personality(answers)})
function setProfileDialog(kind){
  if(typeof modal!=='undefined')modal.classList?.add('profile-refined',kind)
}
function quiz(answers=[]) {
  quizAnswers=[...answers];quizStep=0
  DayleafThemes.apply(data.profile||{type:0},false)
  quizQuestion()
}
// Keep the question a native radio group. Selecting an answer never advances
// the quiz, so keyboard, screen reader and touch users can change their minds.
const quizLabels=[
  ['What draws you in?','Choose how you’d like a lesson to start.',['A question','Let me explore.'],['A plan','Give me steps.'],['A demonstration','Show me how.'],['A story','Give me an example.']],
  ['When you get stuck, what helps?','Choose what helps you understand.',['Connect the ideas','See how things fit together.'],['Break it into steps','Give me one step at a time.'],['Try it myself','Let me have a go.'],['Hear an experience','Explain it with a real situation.']],
  ['How would you share a lesson?','Choose the way that feels most natural.',['Explore a new question','Let’s discover more.'],['Write a simple guide','Give someone a plan.'],['Show someone how','Make it practical.'],['Tell a story','Make it memorable.']]
]
// Three-question optional study-style quiz. Native radio groups preserve selection.
function quizQuestion(){
  const i=quizStep,[question,intro,...choices]=quizLabels[i]
  const icons=['search','schedule','edit','audio']
  show(question,`<div class="january-quiz glossy-setup">
    <header class="glossy-setup-bar"><img src="day-leaf-wordmark.webp" width="1086" height="362" alt="DayLeaf">${button('glossyBackToStyles','Back to styles','','text')}</header>
    <div class="glossy-setup-split">
    <div class="glossy-setup-copy"><div class="january-quiz-meta eyebrow" role="progressbar" aria-label="Learning quiz progress" aria-valuemin="0" aria-valuemax="3" aria-valuenow="${i+1}">Help me choose / Question ${i+1} of ${D.questions.length}</div>
    <fieldset><legend id="january-quiz-question" tabindex="-1">${esc(question)}</legend><p class="january-quiz-intro">${esc(intro)}</p>
      <div class="january-quiz-choices">${choices.map(([label,description],j)=>`<label class="choice january-quiz-choice"><input type="radio" name="q${i}" value="${j}" ${quizAnswers[i]===j?'checked':''} required>${I(icons[j],23)}<span class="january-quiz-copy"><strong>${esc(label)}</strong><small>${esc(description)}</small></span><span class="january-quiz-check" aria-hidden="true">${I('check',18)}</span></label>`).join('')}</div></fieldset>
    <div class="january-quiz-navigation">${i?button('quizBack','Back','','text'):''}<button class="btn primary january-quiz-next" type="submit">${i===D.questions.length-1?'Meet my learning style':'Next question'}</button>${button('quizSkip','Skip for now','','text')}</div>
    </div>${glossyArt('ask')}</div></div>`,fd=>{
      const selected=fd.get('q'+i)
      if(selected===null||!String(selected).trim()||!Number.isInteger(Number(selected))||!D.types[Number(selected)])throw Error('Choose one answer.')
      quizAnswers[i]=Number(selected)
      if(i<D.questions.length-1){quizStep=i+1;return quizQuestion()}
      quizDraft=profileDefaults(quizAnswers)
      quizResult(quizDraft)
    },true)
  setProfileDialog('january-quiz-dialog')
  modal.classList.add('glossy-full-dialog')
  const form=$('#form'),next=$('.january-quiz-next')
  if(form&&next){
    const refresh=()=>{const choice=form.querySelector('input[type=radio]:checked');next.disabled=!choice;if(choice)quizAnswers[i]=Number(choice.value)}
    form.addEventListener('change',refresh)
    refresh()
  }
  $('#january-quiz-question')?.focus({preventScroll:true})
}
// The short setup flow is independent of the optional quiz. It never changes
// the user's library, lesson records or existing accessibility choices.
let glossySetupDraft=null
const styleShorts=['I like to follow my questions.','I work best with a clear plan.','I learn by trying things.','Stories help me remember.']
function glossySetupShell(step,title,copy,content,image){
  return '<div class="glossy-setup"><header class="glossy-setup-bar"><img src="day-leaf-wordmark.webp" width="1086" height="362" alt="DayLeaf"><div class="glossy-step" aria-label="Step '+step+' of 3">'+step+' of 3 '+[1,2,3].map(n=>'<span class="'+(n<=step?'on':'')+'"></span>').join('')+'</div></header><div class="glossy-setup-split"><div class="glossy-setup-copy">'+title+'<p class="glossy-setup-lead">'+copy+'</p>'+content+'</div>'+glossyArt(image)+'</div></div>'
}
function glossySetupStyle(){
  glossySetupDraft ||= {...profileDefaults([],true),type:null}
  const icons=['search','schedule','edit','audio']
  show('How do you learn?',glossySetupShell(1,'<div class="eyebrow">Your study style</div><h2>How do you <em>learn?</em></h2>','Pick one to start. You can change it later.',
    '<fieldset class="glossy-radio-group"><legend class="schedule-sr">Choose a learning style</legend>'+D.types.map((t,i)=>'<label class="choice glossy-pick"><input type="radio" name="style" value="'+i+'" '+(glossySetupDraft.type===i?'checked':'')+' required>'+I(icons[i],23)+'<span><strong>'+esc(t.name)+'</strong><small>'+styleShorts[i]+'</small></span></label>').join('')+'</fieldset>'+foot(submit('Continue'),button('glossyHelpChoose','Help me choose','','text'),button('close','Back','','text')),'read'),fd=>{
    const value=fd.get('style'),type=Number(value)
    if(value===null||!D.types[type])throw Error('Choose one learning style.')
    glossySetupDraft={...glossySetupDraft,type,quizSkipped:true,answers:[]}
    glossySetupInterests()
  },true)
  setProfileDialog('glossy-full-dialog')
}
function glossySetupInterests(){
  const pref=glossySetupDraft||profileDefaults([],true)
  const interests=Learner.interestParts(pref.interests)
  const choices=[...new Set(['Graphic design','Writing','Project management','Marketing','Business','Photography','Web design','Languages',...Learner.interestOptions])]
  show('What would you like to learn?',glossySetupShell(2,'<div class="eyebrow">Your interests</div><h2>What would you like to <em>learn?</em></h2>','Pick any topics you enjoy or add your own.',
    '<fieldset class="glossy-interest-chips"><legend class="schedule-sr">Interests</legend>'+choices.map(t=>'<label class="choice"><input type="checkbox" name="interests" value="'+esc(t)+'" '+(interests.selected.includes(t)||String(pref.interests||'').split(',').map(v=>v.trim()).includes(t)?'checked':'')+'>'+esc(t)+'</label>').join('')+'</fieldset><details class="glossy-interest-other"><summary>+ Add your own topic</summary>'+field('other','Your topic',interests.other,'maxlength="500"')+'</details>'+foot(submit('Continue'),button('glossySkipInterests','Skip for now','','text'),button('glossyBackFromInterests','Back','','text')),'ask'),fd=>{
    glossySetupDraft={...pref,interests:[...new Set([...fd.getAll('interests'),...String(fd.get('other')||'').split(',').map(x=>x.trim()).filter(Boolean)])].join(', ')}
    glossySetupTime()
  },true)
  setProfileDialog('glossy-full-dialog')
}
function glossySetupTime(){
  const pref=glossySetupDraft||profileDefaults([],true)
  const plan=glossySetupDraft?._setupPlan||data.planPrefs||{}
  const first=String(plan.times||'07:00').split(',')[0]
  show('Make time for learning',glossySetupShell(3,'<div class="eyebrow">Your routine</div><h2>Make time<br>for <em>learning.</em></h2>','Start small. You can adjust your plan any time.',
    '<div class="glossy-time-fields">'+field('minutes','Time each day (minutes)',plan.dailyMinutes||pref.studyMinutes||20,'type="number" min="5" max="240" required')+'<fieldset class="glossy-days"><legend>Study days</legend>'+[1,2,3,4,5,6,0].map(d=>'<label><input type="checkbox" name="days" value="'+d+'" '+((plan.days||[1,2,3,4,5]).includes(d)?'checked':'')+'>'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d]+'</label>').join('')+'</fieldset>'+field('first','First lesson',first,'type="time" required')+field('name','Your first name (optional)',pref.name,'maxlength="48"')+characterField(pref)+'</div>'+foot(submit('Save my plan','check'),button('glossyBackFromTime','Back','','text')),'calendar'),async fd=>{
    const minutes=Number(fd.get('minutes')),days=fd.getAll('days').map(Number),time=fd.get('first')
    if(!Number.isInteger(minutes)||minutes<5||minutes>240||!days.length||!/^\d{2}:\d{2}$/.test(time))throw Error('Choose your daily time, a valid lesson time and at least one study day.')
    const name=String(fd.get('name')||'').trim(),{_setupPlan,...rest}=pref
    await saveLearnerProfile({...rest,name,character:savedCharacter({character:fd.get('character')||rest.character}),studyMinutes:minutes},null,{days,dailyMinutes:minutes,times:time})
    glossySetupDraft=null
  },true)
  setProfileDialog('glossy-full-dialog')
}
Object.assign(actions,{glossyStart:()=>{glossySetupDraft=null;glossySetupStyle()},
  glossyHelpChoose:()=>{const chosen=$('[name=style]:checked');if(chosen)glossySetupDraft.type=Number(chosen.value);quiz()},
  glossyBackToStyles:()=>data.profile?studyStyleGallery():glossySetupStyle(),
  glossyBackFromInterests:()=>{const form=$('#form');if(form){const fd=new FormData(form);glossySetupDraft.interests=[...fd.getAll('interests'),String(fd.get('other')||'').trim()].filter(Boolean).join(', ')}glossySetupStyle()},
  glossySkipInterests:()=>glossySetupTime(),glossyBackFromTime:()=>{const fd=new FormData($('#form'));glossySetupDraft._setupPlan={days:fd.getAll('days').map(Number),dailyMinutes:Number(fd.get('minutes')),times:fd.get('first')};glossySetupDraft.name=fd.get('name');glossySetupDraft.character=savedCharacter({character:fd.get('character')});glossySetupInterests()}
})
function quizResult(p){
  quizDraft=p;DayleafThemes.apply(p,false)
  show('Your learning profile',glossyStyleIntro(p,true),async()=>{
    if(data.profile)return saveLearnerProfile(p)
    glossySetupDraft=p;glossySetupInterests()
  },true)
  setProfileDialog('quick-result-dialog')
  modal.classList.add('glossy-full-dialog')
}
function glossyStyleIntro(p,result=false){
  const source=data.materials?.find(m=>String(m.body||'').trim())||data.materials?.[0]
  const audio=data.outputs?.find(o=>o.format==='audio'&&o.file)
  const style=D.types[p.type]?.name||'Explorer'
  const contents=[
    ['Start with<br>a <em>question.</em>',source?'What can '+esc(source.title)+' teach you? Look for an answer in your sources.':'Bring a question to a book or note and explore the ideas.','ask',source?button('askFromSource','Explore my sources','search','primary','data-id="'+esc(source.id)+'"'):button('add','Add a source','plus','primary')],
    ['One step<br>at a <em>time.</em>',source?'Begin with a small step from '+esc(source.title)+'. See where it fits in your plan.':'Choose a small lesson that fits your day.','study',button('schedule','Open my plan','schedule','primary')],
    ['Try it for<br><em>yourself.</em>',source?'Choose one idea from '+esc(source.title)+' and try it in practice.':'Add a source and try one useful idea from it.','paint',source?button('reviewGenerate','Try the exercise','edit','primary'):button('add','Add a source','plus','primary')],
    ['Listen to<br>the <em>story.</em>',audio?'Pick up your saved recording: '+esc(audio.title||'Your lesson')+'.':'Turn your material into a story and listen at your own pace.','audio',audio?button('output','Play the story','audio','primary','data-id="'+esc(audio.id)+'"'):button('learnNow','Make a lesson','audio','primary')]
  ][p.type]||[]
  const [heading,lead,art,action]=contents
  return '<div class="glossy-setup glossy-profile-intro"><header class="glossy-setup-bar"><img src="day-leaf-wordmark.webp" width="1086" height="362" alt="DayLeaf">'+button(result?'glossyBackToStyles':'studyStyleGallery','Back to styles','','text')+'</header><div class="glossy-setup-split"><div class="glossy-setup-copy"><div class="eyebrow">'+esc(style)+' / Study style</div><h2>'+heading+'</h2><p class="glossy-setup-lead">'+lead+'</p>'+foot(result?submit('That’s me!','check'):action,button(result?'quizAgain':'retake','Change style','','text'))+(result?foot(button('entryFineTuneLater','Tweak my style','','text')):'')+'</div>'+glossyArt(art)+'</div></div>'
}
function profileStudioPreview(p){
  const t=DayleafThemes.resolve({type:p.type,visualTheme:p.visualTheme})
  return '<section class="profile-dashboard-preview" aria-label="Example of your learning studio"><div class="profile-preview-top"><span class="kicker">Your studio preview</span><small>Example only</small></div>'+
    '<div class="profile-preview-example"><div><strong>Today</strong><h3>'+esc(t.setupTitle||t.title)+'</h3><p>'+esc(t.setupCopy||t.description)+'</p></div>'+
    '</div>'+
    '<div class="profile-preview-action"><span>Next action in your studio</span><strong>'+esc(t.action)+'</strong></div></section>'
}
async function saveLearnerProfile(p,deviceSettings=null,planSettings=null){
  const profile={...p,character:savedCharacter(p),visualTheme:DayleafThemes.profilePreference(p.type,p.visualTheme)}
  if(!profile.language?.trim())throw Error('Choose a language.')
  if(profile.zone!==zone())data.sessions.forEach(s=>P.check(s,profile.zone))
  await update(d=>{d.profile=profile;if(deviceSettings)d.settings={...(d.settings||{}),...deviceSettings};if(planSettings)d.planPrefs={...(d.planPrefs||{}),...planSettings}})
  selectedDay=today()
  const next=afterProfile
  afterProfile=null
  hide()
  if(next)return next()
  toast('Profile saved. Your studio is ready.')
}
Object.assign(actions,{
  quizSkip:async()=>{
    if(data.profile){hide();return}
    // A skipped quiz is an explicit default, not three invented answers.
    glossySetupDraft={...profileDefaults([],true),type:glossySetupDraft?.type??0};glossySetupInterests()
  },
  quizBack:()=>{const i=quizStep,selected=$('[name=q'+i+']:checked');if(selected)quizAnswers[i]=Number(selected.value);quizStep=Math.max(0,i-1);quizQuestion()},
  entryFineTuneLater:()=>profileDetails(quizDraft,true),
  profileEditBack:()=>{if(data.profile)profile();else if(quizDraft)quizResult(quizDraft);else quiz()},
  quizResultBack:()=>quizResult(quizDraft)
})
function themeArtwork(t){return '<div class="theme-art raised-theme-art glossy-art" aria-hidden="true"><img class="theme-raised-cutout" src="'+esc(t.cutout||'green/walk.png')+'" decoding="async" alt=""></div>'}
function typeCard(type,visualTheme='auto') {
  const t=DayleafThemes.resolve({type,visualTheme})
  return '<div class="typecard theme-result profile-style-card glossy-profile-card"><div class="profile-card-title"><div class="kicker">Your learning style</div><h3>The '+esc(D.types[type].name)+'</h3></div>'+themeArtwork(t)+'<div class="profile-card-description"><p>'+esc(D.types[type].short)+'</p></div></div>'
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
  show('Learning preferences',accountPage('Learning preferences',D.types[p.type].name,'Give your lessons enough detail for your level. Update your preferences whenever you like.',`<div id="result" class="gallery-preferences-preview">${typeCard(p.type,p.visualTheme)}</div>
    
    <div class="profile-basic"><div class="fields">
    <input type="hidden" name="visualTheme" id="visual-theme" value="${esc(p.visualTheme)}">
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
    <div class="profile-form-actions">${foot(submit('Save preferences','check'))}</div>`,{section:'How to explain a lesson',art:DayleafThemes.resolve(p).cutout||'raised-hero-leaf.webp',back:fromResult?'quizResultBack':'studyStyleGallery',backLabel:fromResult?'Your learning profile':'My study style'}),async fd=>{
    const profile={...p,...Object.fromEntries(fd),interests:Learner.interestValue(fd.getAll('interestChoice'),fd.get('interestOther')),shareBackground:fd.has('shareBackground'),studyMinutes:Number(fd.get('studyMinutes')),answers:p.answers,type:p.type}
    delete profile.interestChoice;delete profile.interestOther;delete profile.profileTextSize;delete profile.profileReduceMotion
    for(const k of ['language','name','context'])profile[k]=profile[k].trim()
    const textSize=fd.get('profileTextSize');if(!['Normal','Large','Extra large'].includes(textSize))throw Error('Choose a text size.');
    await saveLearnerProfile(profile,{textSize,reduceMotion:fd.has('profileReduceMotion')})
  },true)
  setProfileDialog('profile-edit-dialog')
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
// The gallery's account pages share their page-sized, quiet visual hierarchy.
function accountRow(action,title,description,icon='note'){
  return '<button type="button" class="gallery-account-row" data-act="'+esc(action)+'"><span class="gallery-account-icon">'+I(icon,22)+'</span><span class="gallery-account-copy"><strong>'+esc(title)+'</strong><small>'+esc(description)+'</small></span><span class="gallery-account-arrow">'+I('right',16)+'</span></button>'
}
function accountPage(title,eyebrow,description,content,{section='',art='green/walk.png',back='profile',backLabel='My account',actionsHtml=''}={}){
  const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  // Old account art paths are decorative only. Keep the user-provided transparent illustration.
  const image=art?.startsWith('green/')?art:'green/walk.png'
  return '<div class="gallery-account glossy-account"><div class="glossy-account-header"><button type="button" data-act="today" class="logo" aria-label="DayLeaf home"><img src="day-leaf-wordmark.webp" alt="" width="1086" height="362"></button>'+button(back,e(backLabel),'left','text')+'</div><div class="gallery-account-body"><section class="gallery-account-intro"><div class="kicker">'+e(eyebrow)+'</div><h2 class="gallery-account-title">'+e(title)+'</h2><p>'+e(description)+'</p><section class="gallery-account-content">'+(section?'<h3 class="gallery-account-section">'+e(section)+'</h3>':'')+content+actionsHtml+'</section></section>'+(art?'<figure class="glossy-art gallery-account-artwrap"><img class="gallery-account-art" src="'+e(image)+'" alt="" decoding="async"></figure>':'')+'</div></div>'
}
function profile(){
  const p=data.profile
  DayleafThemes.apply(p,false)
  const t=DayleafThemes.resolve(p),weekly=typeof Learner!=='undefined'?Learner.studyGoalSummary(data,today()):null
  const title=p.name?.trim()||'My account'
  show(title,accountPage(title,'My account','Choose how you learn and manage your saved work.',
    '<div class="gallery-account-rows profile-hub-grid">'+
    accountRow('studyStyleGallery','My study style',D.types[p.type]?.name||'Explorer','person')+
    accountRow('editProfile','Learning preferences','Interests, language and weekly goal','edit')+accountRow('characterGallery','My learning character',characterChoices.find(([id])=>id===savedCharacter(p))[1],'person')+accountRow('profileSupportGallery','Goals and study support','Weekly goal and feedback','progress')+
    accountRow('device','Device and accessibility','Reading, motion, sound and reminders','menu')+
    accountRow('installGallery','Install Dayleaf','Add the app to this device','download')+
    accountRow('data','My data and backups','Backups and device storage','lock')+
    accountRow('help','Help','Studio guides and video tours','help')+'</div>',
    {art:'green/walk.png',back:'today',backLabel:'Today'}),null,true)
  setProfileDialog('profile-hub-dialog')
}
function studyStyleGallery(){
  if(!data.profile)return quiz()
  const p=data.profile,t=DayleafThemes.resolve(p),summary=[['Name',p.name||'Learner'],['Main purpose',p.path],['Level',p.level],['Language',p.language],['Tone',p.tone],['Time zone',p.zone],['Age group',p.age],['Setting',p.stage],['Interests',p.interests],['Accessibility preferences',p.accessibility],['Examples',p.context]]
  const descriptions=['Connect ideas','Take clear steps','Learn by doing','Learn through stories']
  const styleCards=D.types.map((style,i)=>{
    const theme=DayleafThemes.resolve({type:i})
    return '<div class="gallery-style-card'+(i===p.type?' is-current':'')+'">'+
      (theme.cutout?'<img data-personality="'+esc(theme.id)+'" src="'+esc(theme.cutout)+'?v=0.11.23" alt="" decoding="async" draggable="false">':'')+
      '<div><h3>'+esc(style.name)+'</h3><p>'+descriptions[i]+'</p></div><span class="gallery-style-status" aria-label="'+(i===p.type?'Your current study style':'Other study style')+'">'+(i===p.type?I('check',16):'')+'</span></div>'
  }).join('')
  show('My study style','<div class="gallery-account gallery-style-screen">'+
    '<div class="gallery-account-back">'+button('profile','My account','left','text')+'</div><div class="kicker">Your learning style</div>'+
    '<h2 class="gallery-account-title">My study style</h2><p>'+(p.quizSkipped?'You skipped the short quiz. Take it whenever you like.':'Your style changes how lessons are explained. It is not a test of your ability.')+'</p>'+
    '<div class="gallery-style-grid">'+styleCards+'</div><div class="gallery-style-actions">'+button('glossyCurrentStyle','Open my style','person','primary')+
    button('appearanceGallery','Appearance','picture','text')+button('retake',p.quizSkipped?'Take the quiz':'Retake the learning quiz','check','text')+'</div>'+
    '<div class="gallery-account-rows">'+accountRow('editProfile','Learning preferences','Language, level, tone and interests','edit')+
    accountRow('deepAssessment','Explore my preferences','Seven optional questions','search')+'</div>'+
    '<details class="profile-hub-card profile-option"><summary><strong>My current preferences</strong><small>See the details saved for your profile</small></summary><dl>'+summary.filter(([,v])=>v&&v!=='Prefer to skip').map(([label,v])=>'<div><dt>'+label+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'+
    (p.deepAnswers?'<h3>Your two strongest preferences</h3>'+Learner.assessment(p.deepAnswers).map(x=>'<p><strong>'+x.name+'</strong> · '+x.score+' choices. '+esc(x.reasons.join('; ')||'Also available as a teaching approach.')+'</p>').join(''):'')+'</details></div>',null,true)
  setProfileDialog('profile-style-gallery-dialog')
}
function characterOptions(p){
  const art={female:'study',male:'guy-study',neutral:'notebook'}
  return '<fieldset class="character-options"><legend>Choose an illustration</legend>'+characterChoices.map(([id])=>'<label class="character-choice"><img src="green/'+art[id]+'.png" data-choice-art alt=""><span>'+(id==='neutral'?'Objects only':cap(id))+'</span><input type="radio" name="character" value="'+id+'" '+(savedCharacter(p)===id?'checked':'')+' required></label>').join('')+'</fieldset>'
}
function characterGallery(){
  if(!data.profile)return glossySetupStyle()
  const p=data.profile
  show('My learning character',accountPage('My learning character','Make Dayleaf yours','This changes the pictures across Dayleaf. Your study style stays the same.',characterOptions(p)+foot(submit('Save my character','check')),{art:'green/walk.png',back:'profile',backLabel:'My account'}),async fd=>{
    const character=fd.get('character')
    if(!characterChoices.some(([id])=>id===character))throw Error('Choose one character.')
    await update(d=>{d.profile.character=character})
    profile();toast('Your character is saved.')
  },true)
  setProfileDialog('profile-appearance-dialog')
}
function appearanceGallery(){
  if(!data.profile)return glossySetupStyle()
  show('Appearance',accountPage('Appearance','Your study style','All styles share the same glossy emerald and warm white colours. Choose your illustrations, text size and motion.',
    foot(button('characterGallery','My learning character','person','primary'),button('device','Accessibility and reading settings','menu','text')), {art:'green/read.png',back:'studyStyleGallery',backLabel:'My study style'}),null,true)
  setProfileDialog('profile-appearance-dialog')
}
Object.assign(actions,{glossyCurrentStyle:()=>{show('Your learning style',glossyStyleIntro(data.profile),null,true);setProfileDialog('glossy-full-dialog')}})
function profileSupportGallery(){
  const p=data.profile;if(!p)return quiz()
  const t=DayleafThemes.resolve(p),weekly=Learner.studyGoalSummary(data,today())
  show('Goals and study support',accountPage('Goals and study support','Your pace','Make a goal that fits your life. Learn at a pace that makes sense today.',
    (weekly.active?goalSummaryCard(weekly,false):'')+
    '<div class="gallery-account-rows">'+
    accountRow('studyGoals','Weekly goal','Choose practical weekly targets','schedule')+
    accountRow('learnerCheckIn','How am I doing?','Choose your energy and time today','checkin')+
    accountRow('learnerQuiz','Check your starting knowledge','Find where to begin','check')+
    accountRow('learnerAutomation','Study automation','Choose what Dayleaf may change','catchup')+
    accountRow('profileNextStep','What should I do next?','Find one useful next step','sparkle')+'</div>',
    {section:'Weekly targets',art:t.cutout||'raised-hero-leaf.webp'}),null,true)
  setProfileDialog('profile-support-gallery-dialog')
}
Object.assign(actions,{studyStyleGallery,appearanceGallery,profileSupportGallery,characterGallery})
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
  show('My weekly goal',accountPage('Weekly goal','Your targets','Set a goal that fits your week. Planned minutes count when you mark a lesson complete.',(summary.active?goalSummaryCard(summary,false):hint('A small goal is enough. Choose what fits your life. You can use Dayleaf without a goal.'))+
    '<div class="fields">'+field('goalSessions','Lessons to finish each week',has?goal.sessionsPerWeek:3,'type="number" min="0" max="35" required')+
    field('goalMinutes','Planned study minutes each week',has?goal.minutesPerWeek:60,'type="number" min="0" max="2400" required')+'</div>'+
    hint('Enter 0 for a target you do not want to use. You can change targets without losing study history.')+
    select('goalIntention','What would you like to get out of learning?',Learner.goalIntentions,goal.intention)+
    hint('Your choice can guide lessons. The goal is not a test of your ability.')+
    foot(submit('Save my weekly goal','check')),{section:'Weekly targets',art:DayleafThemes.resolve(data.profile).cutout||'raised-hero-leaf.webp',back:'profileSupportGallery',backLabel:'Goals and study support'}),async fd=>{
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
  const guideTitle=data.profile?'Your '+D.types[data.profile.type].name+' studio':'Find my learning style'
  show('Help',accountPage('Help','Studio guides','Open a short guide or look up a specific task. Start each video when you are ready.',
    '<div class="gallery-account-rows">'+accountRow(data.profile?'profileStudioGuide':'profile',guideTitle,'Introduction with captions','video')+
    accountRow(data.profile?'profileStudioGuide':'profile','Finding your way','A short tour of the main pages','help')+
    accountRow('library','Reading a book','Open a book from your library','library')+
    accountRow('audioHelpGallery','Creating audio','Voices, transcripts and downloads','audio')+
    accountRow('data','Restoring a backup','Find your saved data','lock')+'</div>'+
    '<details class="profile-option gallery-note-detail"><summary><strong>How Dayleaf works</strong><small>Materials, plans and your private data</small></summary>'+
    '<div class="instructions"><h3>Build a library</h3><p>Save books, notes, audio, videos or web links. Add a focus to tell Dayleaf which part matters.</p><h3>Plan a lesson</h3><p>Choose a topic, relevant materials and study times.</p><h3>Create your lesson</h3><p>Open a session and choose Create audio in Dayleaf. You can also copy its prompt to NotebookLM and then attach the result.</p><h3>Add it to your calendar</h3><p>Use Schedule to download an iCalendar file or open a date in Google Calendar. Downloaded calendar events are separate copies.</p></div>'+note('Your library stays in this browser. Anyone using this browser profile can see it. Keep a backup before changing devices or clearing site data.')+'</details>',
    {section:'Get help',art:'green/ask.png'}),null,true)
  setProfileDialog('profile-help-dialog')
}
function audioHelpGallery(){
  show('Creating audio',accountPage('Creating audio','Audio and voices','Turn a saved lesson into an audio lesson on this device.',
    '<div class="instructions"><p>Open any saved lesson or choose Learn now. Select Create audio in Dayleaf and choose a voice and format. Device speech or the optional voice model can read your lesson.</p><p>Use the player to listen. Download recordings from the player when a recording has been created. NotebookLM is an optional external service.</p></div>'+
    foot(button('learnNow','Learn now','audio','primary')),
    {art:'green/audio.png',back:'help',backLabel:'Help'}),null,true)
  setProfileDialog('profile-help-dialog')
}
Object.assign(actions,{audioHelpGallery})
function backupPreparedLabel(){
  try{const value=localStorage.getItem('dayleaf-backup-prepared-at'),time=Date.parse(value||'');if(Number.isFinite(time))return 'Last backup prepared '+new Date(time).toLocaleString()+'. Keep the downloaded file safe.'}catch{}
  return 'No recent backup recorded on this device.'
}
async function manageData(){
  const total=[...data.materials,...data.outputs].reduce((sum,m)=>sum+(m.bytes||0),0)
  show('Your data',accountPage('My data','On this device','Your library and recordings are kept in this browser. Save a backup before changing devices.',`<section class="profile-device-summary"><div class="profile-device-icon">${I('lock',25)}</div><div><h3>Saved on this device</h3><p>${plural(data.materials.length,'material')} · ${plural(data.sessions.length,'plan')} · ${plural(data.outputs.length,'lesson')} · ${esc(bytes(total))}</p><p>${esc(backupPreparedLabel())}</p></div></section>
    <details class="profile-option" ${!data.profile?'open':''}><summary><strong>Restore by replacing this library</strong><small>Review what the chosen backup contains first.</small></summary>
    ${hint('This replaces current data in this browser. Back up first if you want to keep it.')}
    <label>Dayleaf backup<input type="file" name="backup" accept=".dayleaf"></label>${foot(submit('Review backup'))}</details>
    ${data.profile&&typeof Offline!=='undefined'?accountRow('mergeBackup','Combine backups','Compare copies before merging','copy'):''}
    ${data.profile?accountRow('syncGallery','Sync progress','Optional encrypted connection','catchup'):''}
    <details class="profile-option"><summary><strong>Manage storage</strong><small>Check saved files and local storage</small></summary><p>Find missing files before making a backup. Dayleaf checks their presence and size without opening their contents.</p><div id="profile-file-health" role="status" aria-live="polite"></div>${foot(button('profileAuditFiles','Check my files','check'),button('installGallery','Check offline access','download'))}</details>
    <details class="profile-option"><summary><strong>Clear local data</strong><small>Remove your profile, notes, files and plans from this browser.</small></summary>${foot(button('erase','Clear all data','trash','danger'))}</details>
    ${hint('Keep your private profile, files, notes, plans and saved lessons in one backup. The backup file is not encrypted.')}${foot(button('backup','Back up now','download','primary'))}`,{section:'Data and recovery',art:'green/privacy.png',back:data.profile?'profile':'close',backLabel:data.profile?'My account':'Start'}),async fd=>{
    const chosen=fd.get('backup');if(!chosen?.size)throw Error('Choose a backup file.')
    const {state,files}=await S.readBackup(chosen)
    const counts=[['Materials','materials'],['Lesson plans','sessions'],['Saved lessons','outputs']]
    const overview=counts.map(([label,key])=>'<div class="gallery-restore-row"><strong>'+label+'</strong><span>'+state[key].length+' in backup</span><small>'+data[key].length+' currently on this device</small></div>').join('')
    show('Restore backup',accountPage('Restore backup','Review before restoring','Check the selected file. Save a copy of your current library before replacing anything.',
      overview+note('Restoring this backup replaces all current Dayleaf data here. Save a private copy if you want to keep both.')+
      foot(button('backup','Save current library first','download','text'),submit('Replace and restore','check')),
      {section:'Selected backup',art:'green/notebook.png',back:'data',backLabel:'My data'}),async()=>{
      await update(d=>Object.assign(d,{askChats:[],askLocalModel:{enabled:false,model:""}},state,{revision:d.revision}),files,[],true)
      goto('today')
      toast('Library restored')
    },true)
    setProfileDialog('profile-data-dialog')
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
  show('Tell us how that lesson went',accountPage('How did that feel?',s.title||'Your lesson','Your answer helps shape the next lesson.',hint(l.automation?.adapt?'Your feedback can shape upcoming related lessons automatically. Review the direction or make a manual change here.':'Dayleaf suggests a change; it only applies after you accept it.')+
    '<fieldset class="glossy-radio-group glossy-lesson-feedback"><legend class="schedule-sr">How did you find it?</legend>'+[['Too easy','Try something harder.'],['Just right','Keep this pace.'],['Confusing','Show me another example.'],['Try another format','Explain it differently.']].map(([value,label])=>'<label class="choice glossy-pick"><input type="radio" name="feedback" value="'+esc(value)+'" '+(value==='Just right'?'checked':'')+' required>'+I('check',21)+'<span><strong>'+esc(value==='Confusing'?'A little hard':value)+'</strong><small>'+esc(label)+'</small></span></label>').join('')+'</fieldset>'+
    (previous?note('Current suggestion: '+esc(previous.direction))+foot(button('learnerUndo','Undo last change','','text',attrs(s,day))):auto?note('Automatic suggestion: '+esc(auto.direction)+' '+esc(auto.reason))+foot(button('learnerAutoPause','Undo Dayleaf’s change','','text',attrs(s,day))):l.automation?.adapt&&l.autoOverrides?.[s.id+'/'+day]?note('Automatic changes are paused for this date.')+foot(button('learnerAutoResume','Use Dayleaf’s change again','','text',attrs(s,day))):'')+
    foot(submit('See my next lesson'),button('close','Skip for now','','text')),{art:'green/grow.png',back:'close',backLabel:'Lesson'}),async fd=>{
      const feedback=fd.get('feedback'),suggestion=Learner.suggestion({feedback,quiz:(l.quizzes||[]).filter(q=>q.session===s.id),missed,minutes:check.minutes||s.minutes,energy:check.energy});
      show('Your next lesson',note(esc(suggestion.reason))+hint('Suggested length: '+suggestion.minutes+' minutes. This does not automatically edit the calendar.')+
        '<label>Teaching direction<textarea name="direction" rows="4" maxlength="500" required>'+esc(suggestion.direction)+'</textarea></label>'+
        field('minutes','Preferred length',suggestion.minutes,'type="number" min="5" max="240" required')+
        foot(l.automation?.adapt?button('learnerAutoFeedback','Use this feedback next time','','outline',attrs(s,day)+' data-feedback="'+esc(feedback)+'"'):button('close','Keep it as it is'),submit('Try this change')),async v=>{
          await update(d=>{const l=learnerState(d);l.feedback.push({session:s.id,day,feedback,at:new Date().toISOString()});l.adaptations[s.id]={direction:String(v.get('direction')).trim(),minutes:Number(v.get('minutes')),reason:suggestion.reason,previous:previous?{...previous,previous:null}:null}});
          hide();toast('Teaching preference saved. You can undo it from lesson feedback.')
        })
    },true)
  setProfileDialog('profile-feedback-dialog')
}

function learnerAutomation(){
  if(!data.profile)return requireProfile(learnerAutomation);
  const l=data.learner||{},a=l.automation||{},on=k=>a[k]?'checked':'';
  show('Study automation',accountPage('Study automation','Your choices','Choose which adjustments Dayleaf can suggest while the app is open. Locked times stay in place.',
    note('Choose what Dayleaf may change. You can turn these off at any time. Your saved files, custom prompts and locked study sessions stay unchanged.')+
    '<label class="choice"><input name="adapt" type="checkbox" '+on('adapt')+'> Adapt upcoming lessons to my feedback and recall</label>'+
    hint('Uses your feedback, starting quiz, practice answers and daily check-in to choose a teaching direction and a manageable lesson length. You can override any suggestion. The calendar time stays the same.')+
    '<label class="choice"><input name="catchUp" type="checkbox" '+on('catchUp')+'> Automatically find time for recently missed lessons</label>'+
    hint('While Dayleaf is open, it checks the last seven days and looks ahead seven days. It keeps your rest days, daily limit, exam date and other planned sessions. Lessons with saved work or previous moves are left alone.')+
    '<label class="choice"><input name="shorten" type="checkbox" '+on('shorten')+'> Allow shorter catch-up sessions if full length will not fit</label>'+
    hint('Without permission to check an external calendar, only your Dayleaf schedule can be checked. You can undo a move from Schedule › What changed? No events are sent automatically.')+
    foot(button('reviewSchedule','See moved lessons','schedule','text'),submit('Save study help','check')),{section:'Planning and lessons',art:'raised-hero-leaf.webp',back:'profileSupportGallery',backLabel:'Goals and study support'}),async fd=>{
      const automation={adapt:fd.has('adapt'),catchUp:fd.has('catchUp'),shorten:fd.has('shorten')};
      await update(d=>Object.assign(learnerState(d),{automation}));
      hide();toast('Study automation saved.');
      await runLearnerAutomation({force:true});
    },true)
  setProfileDialog('profile-automation-dialog')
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
