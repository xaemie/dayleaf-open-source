'use strict'
let draft
function planningShow(title,content,onSubmit,wide=false){
  const stage=['Learn now','New session','Edit plan'].includes(title)?'references':title==='Start learning now'?'immediate':title==='Times and goals'?'timing':'manage';
  const progress=stage==='references'||stage==='immediate'||stage==='timing'?'<div class="plan-step-rail" aria-hidden="true"><span class="complete"></span><span class="'+(stage==='references'?'':'complete')+'"></span></div>':'';
  const galleryCopy={
    'Learn now':['Make a lesson','Pick a topic and one or more sources.'],
    'Start learning now':['How much time do you have?','Pick a length and a format.'],
    'Edit plan':['Plan a lesson','Choose your topic and materials.'],
    'New session':['Make a lesson','Select your sources and give the lesson a name.'],
    'Times and goals':['Time and date','Choose a time. You can repeat this lesson on other days.'],
    'Plan your week':['Your study time','Choose your free times and sources. Review the plan before you save.'],
    'Review your study plan':['Preview your plan','Review the suggested sessions and protect the time you want to keep.'],
    'Move or skip':['Available times','Move this lesson to a free time or skip it. The remaining dates stay where they are.'],
    'Check my change':['Check the new time','Review your change before saving it. Your other lessons stay in place.']
  }[title];
  const image=title==='Start learning now'?'read.png':'study.png';
  const layout=galleryCopy?'<div class="gallery-planning-layout"><div class="gallery-planning-controls"><span class="kicker">'+(stage==='immediate'?'Learn now':'Lesson studio')+'</span><h3 class="glossy-learning-title">'+galleryCopy[0]+'</h3><p class="glossy-learning-description">'+galleryCopy[1]+'</p>'+progress+content+'</div><aside class="gallery-planning-lead glossy-learning-art"><img src="green/'+image+'" alt="" decoding="async" draggable="false"></aside></div>':progress+content;
  return show(title,'<div class="tactile-plan tactile-plan-'+stage+'">'+layout+'</div>',onSubmit,wide);
}
function slot(values={}) {
  const now=P.wall(Date.now(),zone())
  const future=String(Math.min(23,Number(now.slice(11,13))+1)).padStart(2,'0')+':00'
  const day=values.date||today()
  return {date:day,until:P.plus(day,27),days:[],time:day===today()?future:'07:00',path:data.profile.path,
    goal:'Understand',minutes:30,formats:['audio'],focus:'',...values}
}
function newPlan(day,ids=[],editing=null,immediate=false) {
  if(editing?.locked)return toast('Unlock this plan before editing.')
  const base=editing||slot({date:day||today()})
  draft={title:editing?.title||((ids.length===1&&material(ids[0])?.title)||''),link:editing?.link||'',
    ids:editing?.sourceIds||ids,sourceQuery:'',editing,immediate:!editing&&immediate,slots:[{...base}],date:base.date,until:base.days.length?base.until:P.plus(base.date,27),
    repeat:base.days.length>0,days:base.days}
  chooseMaterials()
}
function collectMaterials(){
  const fd=new FormData($('#form'))
  draft.title=String(fd.get('title')||'').trim()
  draft.link=String(fd.get('link')||'').trim()
  draft.ids=[...new Set(fd.getAll('source'))]
  const filter=$('#filterSources');if(filter)draft.sourceQuery=String(filter.value||'')
}
function validateDraftMaterials(){
  if(!draft.title)throw Error('Add a topic.')
  if(!draft.ids.length||!draft.ids.every(id=>data.materials.some(m=>m.id===id)))throw Error('Choose at least one material.')
  if(draft.link&&!S.safeLink(draft.link))throw Error('Use a full http or https link.')
}
function chooseMaterials(){
  const items=data.materials.map(m=>`<label class="material-option"><input type="checkbox" name="source" value="${esc(m.id)}" ${draft.ids.includes(m.id)?'checked':''}>
    ${I(m.kind==='graphic'?'picture':m.kind,18)}<span>${esc(m.title)}<small>${D.kinds[m.kind]}${m.focus?' · '+esc(m.focus):''}</small></span></label>`)
  planningShow(draft.editing?'Edit plan':draft.immediate?'Learn now':'New session',`<div class="kicker">1 of 2 · Topic and materials</div>
    ${field('title','What do you want to learn?',draft.title,'maxlength="90" required placeholder="e.g. How to plan a product launch"')}
    <div class="section-title"><h3>Choose one or more references</h3>${button('addToPlan','Add to library','plus','text')}</div>
    ${items.length?'<input type="search" id="filterSources" value="'+esc(draft.sourceQuery||'')+'" placeholder="Find a reference" aria-label="Find a reference">':''}
    ${items.length?'<div class="row">'+button('selectMatchingReferences','Select all matching','','text')+button('clearReferences','Clear selection','','text')+'</div><p id="plan-source-summary" class="hint" role="status" aria-live="polite">'+plural(draft.ids.length,'material')+' selected.</p><div class="material-options" role="group" aria-label="References for this lesson">'+items.join('')+'</div>':note('Add a file, note or link to build a prompt around it.')}
    ${items.length?hint('Your lesson uses only the references you tick. Searching does not clear your choices.'):''}
    ${field('link','NotebookLM or lesson link (optional)',draft.link,'type="url" placeholder="https://…" maxlength="2048"')}
    ${hint('You can add the link later. Your files stay in this browser until you add them to a notebook yourself.')}
    ${foot(button('close','Cancel'),draft.editing?submit('Pick my times','clock'):draft.immediate?submit('Start now','sparkle'):button('startNowOptions','Start now','sparkle','primary'),draft.editing||draft.immediate?'':'<button type="submit" class="btn outline">'+I('clock',18)+'Schedule for later</button>')}`,()=>{
    collectMaterials()
    validateDraftMaterials()
    if(draft.immediate)return startNowOptions(true)
    timing()
  })
  const filter=$('#filterSources'),form=$('#form');
  if(filter)filter.oninput=()=>refreshPlanSourcePicker();
  if(form?.addEventListener)form.addEventListener('change',event=>{
    if(event.target?.name==='source')refreshPlanSourcePicker(true);
  });
  if(draft.sourceQuery)refreshPlanSourcePicker();
}
function refreshPlanSourcePicker(fillTitle=false){
  const filter=$('#filterSources'),summary=$('#plan-source-summary'),rows=$$('.material-option');
  const raw=String(filter?.value||''),q=raw.trim().toLowerCase();
  draft.sourceQuery=raw;
  rows.forEach(el=>el.hidden=!!q&&!el.textContent.toLowerCase().includes(q));
  const selected=$$('[name=source]:checked');
  if(fillTitle){
    const title=$('[name=title]');
    if(title&&!title.value.trim()&&selected.length===1){const source=material(selected[0].value);if(source)title.value=source.title.slice(0,90)}
  }
  const matches=rows.filter(el=>!el.hidden).length;
  if(summary)summary.textContent=plural(selected.length,'material')+' selected.'+(q?' '+matches+' '+(matches===1?'match':'matches')+'.':'');
}
function selectMatchingReferences(){
  // Only visible matching checkboxes are added. Earlier choices remain selected.
  for(const row of $$('.material-option')){
    if(row.hidden)continue;
    const input=row.querySelector?.('[name=source]');
    if(input&&!input.disabled)input.checked=true;
  }
  refreshPlanSourcePicker(true);
}
function clearReferences(){
  for(const input of $$('[name=source]'))input.checked=false;
  refreshPlanSourcePicker();
}
// A real one-off lesson made from the learner's selections, using their own local time.
function immediateSession(values,now=Date.now()){
  const z=zone(),local=P.wall(now,z),day=local.slice(0,10),time=local.slice(11,16);
  validateDraftMaterials();
  if(draft.title.length>90)throw Error('Keep the topic under 90 characters.');
  const minutes=Number(values.get('minutes')),formats=values.getAll('formats'),goal=values.get('goal'),path=values.get('path');
  if(!Number.isInteger(minutes)||minutes<1||minutes>240)throw Error('Choose between 1 and 240 minutes.');
  if(!formats.length||!formats.every(f=>Object.hasOwn(D.formats,f)))throw Error('Pick at least one lesson format.');
  if(!D.paths.includes(path)||!Object.hasOwn(D.goals,goal))throw Error('Choose a purpose and learning goal.');
  return {id:D.id(),title:draft.title,link:draft.link?S.safeLink(draft.link):'',sourceIds:[...new Set(draft.ids)],date:day,until:day,days:[],time,minutes,
    focus:String(values.get('focus')||'').trim().slice(0,180),goal,path,formats:[...new Set(formats)],sequence:0,locked:false,reason:'Started now',planGroup:null,excludedDates:[],startedAt:new Date(now).toISOString()};
}
function startNowOptions(alreadyCollected=false){
  if(draft.editing)throw Error('Use the existing edit options to change a plan.');
  if(alreadyCollected!==true)collectMaterials();validateDraftMaterials();
  if(draft.title.length>90)throw Error('Keep the topic under 90 characters.');
  const base={...draft.slots[0],...(draft.immediateOptions||{})};
  const length=draft.immediateOptions?.minutes??Math.min(240,Math.max(1,Number(data.learner?.checkins?.[today()]?.suggestedMinutes||data.profile?.studyMinutes||base.minutes)||30));
  planningShow('Start learning now', '<div class="kicker">2 of 2 · '+esc(draft.title)+'</div>'+ 
    '<details class="schedule-form-options"><summary>'+plural(draft.ids.length,'reference')+' selected</summary><ul>'+draft.ids.map(id=>'<li>'+esc(material(id)?.title||'Reference')+'</li>').join('')+'</ul></details>'+ 
    hint('One lesson, starting now in '+esc(zone().replaceAll('_',' '))+'. Your other plans stay unchanged.')+
    '<div class="quick-duration"><span class="label">Lesson length</span><div class="row">'+[5,10,20,30].map(n=>button('quickStudyMinutes',n+' min','','chip'+(n===Number(length)?' active':''),'data-minutes="'+n+'" aria-pressed="'+(n===Number(length))+'"')).join('')+'</div></div>'+
    field('minutes','Minutes',length,'type="number" min="1" max="240" step="1" required')+
    '<div class="label">Lesson format</div><div class="format-picks" role="group" aria-label="Lesson format">'+Object.entries(D.formats).map(([id,f])=>'<label class="choice"><input type="checkbox" name="formats" value="'+id+'" '+(base.formats.includes(id)?'checked':'')+'>'+I(f.icon,17)+f.label+'</label>').join('')+'</div>'+
    '<details class="schedule-form-options" id="start-now-goal" '+(base.moreOpen?'open':'')+'><summary>More options <span>Learning goal</span></summary><div class="fields">'+select('path','Purpose',D.paths,base.path)+select('goal','Learning goal',Object.keys(D.goals),base.goal)+'</div>'+field('focus','What would you like to learn? (optional)',base.focus,'maxlength="180"')+'</details>'+
    hint('The study length is your target. Saved audio or other lesson files may have a different length.')+
    foot(button('startNowBack','Back'),button('close','Cancel','','text'),submit('Start now','sparkle')),async fd=>{
      // If saving succeeded but opening the studio failed, retry the same
      // occurrence rather than adding another copy.
      const prior=draft.startedSessionId&&data.sessions.find(s=>s.id===draft.startedSessionId);
      if(prior){studio(prior,prior.date);return}
      const s=immediateSession(fd);
      if(draft.startedSessionId)s.id=draft.startedSessionId;
      P.check(s,zone());draft.startedSessionId=s.id;
      await update(d=>{if(!d.sessions.some(x=>x.id===s.id))d.sessions.push(s)});
      studio(s,s.date);
      toast('Your lesson is ready to start.');
    });
  const minutesField=$('[name=minutes]');if(minutesField)minutesField.oninput=()=>refreshQuickStudyMinutes();
}
function startNowBack(){
  const fd=new FormData($('#form'));
  draft.immediateOptions={minutes:String(fd.get('minutes')??''),formats:fd.getAll('formats'),path:fd.get('path'),goal:fd.get('goal'),focus:String(fd.get('focus')||''),moreOpen:!!$('#start-now-goal')?.open};
  chooseMaterials();
}
function refreshQuickStudyMinutes(){
  const field=$('[name=minutes]');if(!field)return;
  $$('[data-act=quickStudyMinutes]').forEach(b=>{const active=Number(b.dataset.minutes)===Number(field.value);b.setAttribute('aria-pressed',String(active));b.classList.toggle('active',active)});
}
function quickStudyMinutes(b){
  const n=Number(b.dataset.minutes),field=$('[name=minutes]');if(!field||![5,10,20,30].includes(n))return;field.value=String(n);refreshQuickStudyMinutes();
}
// Schedule-only date navigation. Keep focus on the requested control after a redraw.
function scheduleDate(b){
  const d=b.dataset.day,focus=b.dataset.focus||''
  if(!P.isDate(d))return
  if(focus==='month-day') scheduleMonthOpen=false
  tab='schedule';selectedDay=d;render()
  if(focus==='date')$('#schedule-date')?.focus({preventScroll:true})
  else if(focus==='month-day'&&!$('#schedule-month')?.open){
    const title=$('#schedule-selected-title');title?.setAttribute('tabindex','-1');title?.focus({preventScroll:true})
  }else if(focus){
    const item=focus==='month-day'||focus==='week-day'?$('[data-focus="'+focus+'"][data-day="'+d+'"]'):$('[data-focus="'+focus+'"]')
    item?.focus({preventScroll:true})
  }
}
function slotMarkup(s,i) {
  const name=k=>k+i
  return `<fieldset class="slot schedule-timing-slot">
    <div class="section-title"><h3>${I(D.period(s.time),18)} Session ${i+1}</h3>${draft.slots.length>1?smallBtn('removeSlot','Remove session '+(i+1),'trash','data-i="'+i+'"'):''}</div>
    <div class="fields">
    ${field(name('time'),'Time',s.time,'type="time" required')}
    ${field(name('minutes'),'Length (minutes)',s.minutes,'type="number" min="1" max="240" step="1" required')}</div>
    <div class="label">Lesson format</div>
    <div class="format-picks">${Object.entries(D.formats).map(([id,f])=>`<label class="choice"><input type="checkbox" name="${name('formats')}" value="${id}" ${s.formats.includes(id)?'checked':''}>${I(f.icon,17)}${f.label}</label>`).join('')}</div>
    <details class="schedule-form-options"><summary>More options <span>Purpose and learning goal</span></summary>
    <div class="fields">${select(name('path'),'Purpose',D.paths,s.path)}
    ${select(name('goal'),'Learning goal',Object.keys(D.goals),s.goal)}</div>
    ${field(name('focus'),'By the end I want to… (optional)',s.focus,'maxlength="180" placeholder="e.g. solve a practice question by myself"')}
    </details></fieldset>`
}
function collectSlots(){
  const fd=new FormData($('#form'))
  draft.date=fd.get('date')
  draft.until=fd.get('until')
  draft.repeat=!!fd.get('repeat')
  draft.days=fd.getAll('days').map(Number)
  draft.slots=draft.slots.map((s,i)=>({...s,
    time:fd.get('time'+i),minutes:Number(fd.get('minutes'+i)),goal:fd.get('goal'+i),path:fd.get('path'+i),focus:fd.get('focus'+i).trim(),formats:fd.getAll('formats'+i)
  }))
}
function timing() {
  const days=draft.days.length?draft.days:[1,2,3,4,5,6,0]
  planningShow('Times and goals',`<div class="kicker">2 of 2 · ${esc(draft.title)}</div>
    <div class="fields">${field('date','Start date',draft.date,'type="date" required min="2000-01-01" max="2099-12-31"')}<div><div class="label">Time zone</div><div class="zone">${esc(zone())}</div></div></div>
    ${draft.slots.map(slotMarkup).join('')}
    ${draft.editing?hint('Edits apply to this whole plan. To change just one date, use Move or skip. Saved lessons stay in Library under their original dates.'):button('addSlot','Add a time','plus','outline full')}
    <details class="schedule-form-options" ${draft.repeat?'open':''}><summary>Repeat this plan <span>${draft.repeat?'Repeating':'Once'}</span></summary>
      <label class="check"><input type="checkbox" name="repeat" ${draft.repeat?'checked':''}>Repeat on selected days</label>
      <div id="repeatFields" ${draft.repeat?'':'hidden'}>
        <div class="week">${[1,2,3,4,5,6,0].map(d=>`<label class="choice"><input type="checkbox" name="days" value="${d}" ${days.includes(d)?'checked':''}>${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d]}</label>`).join('')}</div>
        ${field('until','Repeat through (up to one year)',draft.until,'type="date" max="2100-12-31"')}
      </div>
    </details>
    ${hint('Minutes are your study target. Audio or files may be shorter or longer.')}
    ${foot(button('choose','Back'),submit(draft.editing?'Save changes':'Create sessions','check'))}`,saveSessions,true)
  $('[name=repeat]').onchange=e=>$('#repeatFields').hidden=!e.target.checked
  $('[name=date]').onchange=e=>{if(P.isDate(e.target.value))$('[name=until]').value=P.plus(e.target.value,27)}
  $$('[name^=time]').forEach(el=>el.onchange=()=>el.closest('.slot').querySelector('h3 .icon').outerHTML=I(D.period(el.value),18))
}
async function saveSessions(){
  collectSlots()
  if(draft.repeat&&!draft.days.length)throw Error('Select at least one day of the week.')
  if(!draft.date)throw Error('Choose your first date.')
  const edit=draft.editing
  const records=draft.slots.map(s=>({
    id:edit?.id||D.id(),title:draft.title,link:draft.link?S.safeLink(draft.link):'',sourceIds:draft.ids,
    date:draft.date,until:draft.repeat?draft.until:draft.date,days:draft.repeat?draft.days:[],time:s.time,minutes:s.minutes,
    ...(edit?.startedAt&&edit.date===draft.date&&edit.time===s.time&&!draft.repeat?{startedAt:edit.startedAt}:{}),
    focus:s.focus,goal:s.goal,path:s.path,formats:s.formats,sequence:edit?(edit.sequence||0)+1:0,locked:edit?.locked||false,reason:edit?.reason||'',planGroup:edit?.planGroup||null,excludedDates:(edit?.excludedDates||[]).filter(d=>draft.repeat?d>=draft.date&&d<=draft.until&&draft.days.includes(P.weekDay(d)):d===draft.date)
  }))
  for(const s of records) {
    if(!s.formats.length)throw Error('Pick at least one lesson format for every time.')
    P.check(s,zone())
  }
  await checkAndStore(records,edit)
}
async function checkAndStore(records,edit,sources=[],onBack=timing) {
  const old=data.sessions.filter(s=>s.id!==edit?.id)
  const collision=P.conflict(old,records,zone())
  const lastInPast=records.some(s=>P.instant(P.dates(s).at(-1),s.time,zone())<Date.now())
  const warnings=[]
  if(collision) {
    const [a,b]=collision
    warnings.push(`“${esc(a.s.title)}” and “${esc(b.s.title)}” overlap on ${P.pretty(b.date)}.`)
  }
  if(lastInPast)warnings.push('At least one session has no future dates.')
  if(typeof PlanRules!=='undefined'&&PlanRules.workloadWarnings&&(data.planPrefs||data.profile?.studyMinutes)){
    const report=PlanRules.workloadWarnings(records,old,studyPrefs(),zone());
    if(report.over.length){const x=report.over[0];warnings.push(P.pretty(x.day)+' has '+x.minutes+' planned minutes, over your '+report.limit+'-minute daily limit.'+(report.over.length>1?' '+(report.over.length-1)+' more days also exceed it.':''))}
    if(report.quiet.length)warnings.push('Some planned study times overlap your rest hours or run past midnight.');
    if(data.planPrefs?.days&&report.rest.length)warnings.push('Some sessions fall on your chosen rest days.');
  }

  const save=async()=>{
    await update(d=>{
      d.sessions=[...old,...records]
      d.materials=[...sources,...d.materials]
    })
    const date=nextDate(records[0])
    if(!records.some(s=>P.occurs(s,today()))){tab='schedule';selectedDay=date;render()}
    if(edit){toast('Plan updated. Update any calendar copies separately.');return studio(records[0],date)}
    planningShow('Your plan is ready',hint('Open a session to copy your personalised prompt and create the lesson in NotebookLM.')+
      records.map(s=>agendaRow(s,nextDate(s))).join('')+
      foot(button('close','Done'),button('export','Save to calendar','schedule','primary','data-ids="'+records.map(s=>s.id).join(',')+'"')))
  }
  if(warnings.length)return confirmChange('Check these times',warnings.join(' ')+' Save this plan anyway?','Save anyway',save,onBack)
  return save()
}
function sampleDay(indices=[0,1,2]) {
  const day=P.plus(today(),1)
  planningShow(indices.length===1?'Use this lesson':'Try a sample day',hint('This will add the example text and one-time sessions to your library and plan. You can edit them afterwards.')+
    indices.map(i=>agendaRow(D.sampleSession(i,day),day).replace('data-act="session"','disabled')).join('')+
    field('date','Date',day,'type="date" required min="2000-01-01" max="2099-12-31"')+foot(button('close','Cancel'),submit('Add to my plan','plus')),async fd=>{
    const sources=[],records=[]
    for(const i of indices) {
      const m=D.sampleSources()[i]
      const same=data.materials.find(x=>x.title===m.title&&x.body===m.body)
      const id=same?.id||D.id()
      if(!same)sources.push({id,title:m.title,body:m.body,kind:m.kind,focus:'',link:''})
      const s=D.sampleSession(i,fd.get('date'))
      delete s.demo
      records.push({...s,id:D.id(),sequence:0,sourceIds:[id],link:''})
    }
    records.forEach(r=>P.check(r,zone()))
    await checkAndStore(records,null,sources,()=>sampleDay(indices))
  })
  $('[name=date]').onchange=e=>{if(P.isDate(e.target.value))$$('#modal .agenda').forEach((el,k)=>{
    const s=D.sampleSession(indices[k],e.target.value)
    el.querySelector('small').textContent=shortDate(s.date)+' · '+D.timeLabel(s.time)+' · '+s.minutes+' min'
  })}
}
Object.assign(actions,{
  scheduleDate,startNowOptions,startNowBack,quickStudyMinutes,selectMatchingReferences,clearReferences,
  samples:()=>requireProfile(()=>sampleDay()),useSample:b=>requireProfile(()=>sampleDay([Number(b.dataset.id.at(-1))])),
  new:b=>requireProfile(()=>newPlan(b.dataset.day,b.dataset.ids?.split(',')||[])),
  learnNow:()=>requireProfile(()=>newPlan(today(),[],null,true)),
  edit:b=>newPlan(null,[],session(b.dataset.id)),
  duplicate:b=>{const s=session(b.dataset.id);newPlan(P.plus(b.dataset.day,1),s.sourceIds);draft.title=s.title;draft.link=s.link;draft.slots=[{...s}];chooseMaterials()},
  addToPlan:()=>{
    collectMaterials()
    afterMaterial=ids=>{draft.ids.push(...ids);if(!draft.title&&ids.length===1)draft.title=material(ids[0]).title.slice(0,90);chooseMaterials()}
    addMaterial()
  },
  addSlot:()=>{
    collectSlots()
    const prev=draft.slots.at(-1)
    const hour=(Number(prev.time.slice(0,2))+6)%24
    draft.slots.push(slot({time:String(hour).padStart(2,'0')+':00',goal:'Review',path:prev.path}))
    timing()
    $$('.slot').at(-1).scrollIntoView({block:'start'})
  },
  removeSlot:b=>{collectSlots();draft.slots.splice(Number(b.dataset.i),1);timing()},
  choose:()=>{collectSlots();chooseMaterials()},
  removePlan:b=>{
    const id=b.dataset.id
    if(session(id)?.locked)return toast('Unlock this plan before deleting.')
    confirmChange('Delete this plan?','All dates and saved lessons for “'+esc(session(id).title)+'” will be removed here. Your source materials and calendar copies stay in place.','Delete plan',async()=>{
      const remove=data.outputs.filter(o=>o.session===id).map(o=>o.id)
      await update(d=>{
        d.sessions=d.sessions.filter(s=>s.id!==id)
        d.outputs=d.outputs.filter(o=>o.session!==id)
        d.done=d.done.filter(v=>!v.startsWith(id+'/'))
      },[],remove)
      hide()
    },()=>studio(session(id),b.dataset.day))
  }
})

// A practical study week, with a preview before it becomes part of the schedule.
function studyPrefs(){return {days:[1,2,3,4,5],dailyMinutes:data.profile?.studyMinutes||60,quietStart:'22:00',quietEnd:'06:00',reminder:0,...data.planPrefs}}
function cleanStudyTimes(value,fallback='07:00'){
 const raw=Array.isArray(value)?value:String(value||'').split(',')
 const times=[...new Set(raw.map(t=>String(t).trim()).filter(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t)))].slice(0,6)
 return times.length?times:[fallback]
}
function weekTimeMarkup(times){
 const choices=[['07:00','Morning · 7 AM'],['13:00','Afternoon · 1 PM'],['19:00','Evening · 7 PM']]
 return '<div class="schedule-time-presets" aria-label="Quick time choices">'+choices.map(([time,label])=>button('weekPresetTime',label,'',''+(times.includes(time)?'chip active':'chip'),'data-time="'+time+'" aria-pressed="'+times.includes(time)+'"')).join('')+'</div>'+
 '<div class="schedule-time-rows">'+times.map((t,i)=>'<div class="schedule-time-row">'+field('studyTimes','Study time '+(i+1),t,'type="time" required')+(times.length>1?smallBtn('weekRemoveTime','Remove study time '+(i+1),'trash','data-i="'+i+'"'):'')+'</div>').join('')+'</div>'+
 (times.length<6?button('weekAddTime','Add a time','plus','text'):'<p class="hint">Maximum six study times per day.</p>')
}
function weekTimes(){return $$('[name="studyTimes"]').map(x=>x.value)}
function repaintWeekTimes(times,focus=''){
 const panel=$('#week-time-choices')
 if(!panel)return
 panel.innerHTML=weekTimeMarkup(times)
 panel.oninput=e=>{
   if(e.target.name!=='studyTimes')return
   const current=weekTimes()
   panel.querySelectorAll('[data-act="weekPresetTime"]').forEach(b=>{const active=current.includes(b.dataset.time);b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))})
 }
 if(focus==='last')$$('[name="studyTimes"]').at(-1)?.focus()
 else if(focus)panel.querySelector('[data-time="'+focus+'"]')?.focus()
}
function weekPresetTime(b){
 const times=weekTimes(),t=b.dataset.time
 if(times.includes(t)){
   if(times.length===1)return toast('Keep at least one study time.')
   repaintWeekTimes(times.filter(x=>x!==t),t)
 }else{
   if(times.length>=6)return toast('Choose up to six study times.')
   repaintWeekTimes([...times,t],t)
 }
}
function weekAddTime(){
 const times=weekTimes();if(times.length>=6)return
 const next=['07:00','13:00','19:00','09:00','15:00','17:00','11:00','18:00'].find(x=>!times.includes(x))||'12:00'
 repaintWeekTimes([...times,next],'last')
}
function weekRemoveTime(b){
 const times=weekTimes();if(times.length<=1)return
 times.splice(Number(b.dataset.i),1);repaintWeekTimes(times,'last')
}
function weekPlanner(){
 const pref=studyPrefs(),start=today(),sources=data.materials
 if(!sources.length)return planningShow('Plan your week',note('Add a material first so every session has a useful source.')+foot(button('add','Add to library','plus','primary')),null)
 const initialTimes=cleanStudyTimes(pref.times,({Morning:'07:00',Afternoon:'13:00',Evening:'19:00'}[data.profile?.bestTime]||'07:00'))
 planningShow('Plan your week',hint('Choose study days, times and a realistic daily limit. Review the plan before saving.')+
 '<div class="fields">'+field('start','Start date',start,'type="date" required')+field('end','Last study day',P.plus(start,6),'type="date" required')+'</div>'+
 '<h3>Study days</h3><div class="week">'+[1,2,3,4,5,6,0].map(d=>'<label class="choice"><input type="checkbox" name="days" value="'+d+'" '+(pref.days.includes(d)?'checked':'')+'>'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d]+'</label>').join('')+'</div>'+
 field('dailyMinutes','Total minutes per day',pref.dailyMinutes,'type="number" min="5" max="240" required')+
 '<h3>Study times</h3><p class="hint">Tap a suggested time or choose your own. Choose up to six different times.</p><div id="week-time-choices">'+weekTimeMarkup(initialTimes)+'</div>'+
 '<details class="schedule-form-options"><summary>More options <span>Exam and rest hours</span></summary>'+field('examDate','Exam date (optional)','','type="date"')+
 '<div class="fields">'+field('quietStart','Rest starts',pref.quietStart,'type=time required')+field('quietEnd','Rest ends',pref.quietEnd,'type=time required')+'</div></details>'+
 '<h3>Materials and priorities</h3>'+sources.map((m,i)=>'<div class="schedule-topic-choice"><label class="material-option"><input type="checkbox" name="source" value="'+esc(m.id)+'" checked> '+esc(m.title)+'</label><details class="schedule-form-options"><summary>Set priority</summary><div class="fields">'+select('weight'+i,'Importance',['1','2','3'],'1')+select('need'+i,'Need more practice',['1','2','3'],'1')+'</div></details></div>').join('')+
 foot(button('close','Cancel'),submit('See my plan first')),fd=>{
  const examDate=fd.get('examDate');if(examDate&&!P.isDate(examDate))throw Error('Choose a valid exam date.')
  const times=fd.getAll('studyTimes').map(t=>String(t).trim()).sort()
  const last=examDate?[P.plus(examDate,-1),fd.get('end')].sort()[0]:fd.get('end'),picked=fd.getAll('source'),prefs={days:fd.getAll('days').map(Number),dailyMinutes:Number(fd.get('dailyMinutes')),quietStart:fd.get('quietStart'),quietEnd:fd.get('quietEnd'),times:times.join(',')}
  let minutes=prefs.dailyMinutes
  const check=data.learner?.checkins?.[today()];if(fd.get('start')===fd.get('end')&&check)minutes=Math.min(minutes,check.suggestedMinutes||minutes)
  const topics=sources.map((m,i)=>({id:m.id,title:m.title,weight:Number(fd.get('weight'+i)),need:Number(fd.get('need'+i)),sections:Materials.passages(m).slice(0,12).map(p=>{const heading=p.text.match(/^((?:Chapter|Section|Part)\s+[^:\n.]{1,40})[:.]/i);return heading?heading[1]:p.location})})).filter(m=>picked.includes(m.id))
  const result=PlanRules.plan({start:fd.get('start'),end:last,days:prefs.days,times,dailyMinutes:minutes,topics,zone:zone(),path:data.profile.path,exam:!!examDate,existing:data.sessions,quietStart:prefs.quietStart,quietEnd:prefs.quietEnd,id:D.id})
  previewWeek(result,prefs,examDate)
 },true)
 repaintWeekTimes(initialTimes)
 $('[name=examDate]').onchange=e=>{if(P.isDate(e.target.value))$('[name=end]').value=P.plus(e.target.value,-1)}
}
function planDaysSummary(records,existing,limit){
 const dates=[...new Set(records.map(s=>s.date))].sort()
 return dates.map(day=>{
   const next=records.filter(s=>s.date===day),already=existing.filter(s=>P.occurs(s,day))
   const minutes=next.reduce((n,s)=>n+s.minutes,0),existingMinutes=already.reduce((n,s)=>n+s.minutes,0),locked=already.filter(s=>s.locked).length
   return {day,minutes,existingMinutes,locked,over:minutes+existingMinutes>limit}
 })
}
function planDaysMarkup(records,prefs){
 const days=planDaysSummary(records,data.sessions,prefs.dailyMinutes)
 return days.length?days.map(r=>'<div class="schedule-plan-day"><span>'+shortDate(r.day)+'</span><strong>'+r.minutes+' min new</strong><small>'+r.existingMinutes+' min already planned'+(r.locked?' · '+r.locked+' locked':'')+(r.over?' · Over your daily limit':'')+'</small></div>').join(''):'<p class="hint">No sessions selected.</p>'
}
function previewWeek(result,prefs,examDate){
 planningShow('Review your study plan',note('<span id="plan-total">'+result.records.length+' sessions · '+result.minutes+' of '+result.availableMinutes+' available minutes</span>'+(examDate?' · Exam '+esc(examDate):''))+
 '<p class="hint">Rest hours: '+esc(prefs.quietStart)+'–'+esc(prefs.quietEnd)+' · Daily limit: '+prefs.dailyMinutes+' min. Rest days stay empty; locked times are protected.</p>'+
 result.warnings.map(x=>note(esc(x))).join('')+
 '<details class="schedule-form-options" open><summary>Minutes by day</summary><div id="plan-day-totals">'+planDaysMarkup(result.records,prefs)+'</div></details>'+
 (result.records.length?result.records.map((s,i)=>'<section class="plan-edit"><label class="choice"><input type="checkbox" name="include'+i+'" checked>'+esc(s.title)+'</label><p class="hint">'+shortDate(s.date)+' · '+esc(formatList(s))+' · '+esc(s.reason)+' · '+esc(s.focus)+'</p><div class="fields">'+field('time'+i,'Time',s.time,'type="time" required')+field('mins'+i,'Minutes',s.minutes,'type="number" min="1" max="240" required')+'</div><label class="check"><input name="lock'+i+'" type="checkbox"> Lock this session</label></section>').join(''):hint('Change your time or available study days to make room.'))+
 foot(button('weekPlan','Change my plan'),result.records.length?submit('Save my plan'):''),async fd=>{
  const records=result.records.flatMap((s,i)=>fd.has('include'+i)?[{...s,time:fd.get('time'+i),minutes:Number(fd.get('mins'+i)),locked:fd.has('lock'+i)}]:[])
  if(!records.length)throw Error('Keep at least one session.')
  let checked=[...data.sessions]
  for(const s of records){if(!PlanRules.fits(checked,s,zone(),prefs.dailyMinutes, prefs.quietStart,prefs.quietEnd))throw Error('Check '+shortDate(s.date)+' at '+s.time+'. A session clashes with your schedule, rest hours or daily limit.');checked.push(s)}
  await update(d=>{d.sessions.push(...records);d.planPrefs={...d.planPrefs,...prefs,examDate}})
  hide();goto('schedule');selectedDay=records[0].date;render();toast('Your study plan is saved')
 },true)
 $('#form').addEventListener('input',()=>{const f=new FormData($('#form')),items=result.records.flatMap((s,i)=>f.has('include'+i)?[{...s,minutes:Number(f.get('mins'+i))||0}]:[]).filter(s=>s.minutes>0);$('#plan-total').textContent=items.length+' sessions · '+items.reduce((n,s)=>n+s.minutes,0)+' of '+result.availableMinutes+' available minutes';$('#plan-day-totals').innerHTML=planDaysMarkup(items,prefs)})
}
function missedSessions(){
 const missed=PlanRules.missed(data.sessions,data.done,Date.now(),zone())
 planningShow('Catch up gently',hint('Choose one missed session to move, shorten or skip. Your rest days and locked sessions stay protected.')+
 note(data.learner?.automation?.catchUp?'Automatic catch-up is on. Recent missed sessions with a safe local slot can move while Dayleaf is open. Any sessions listed here still need attention.':'Automatic catch-up is off. Turn it on in Study on autopilot if you want Dayleaf to find time for recent missed lessons.')+
 (missed.length?missed.slice(0,30).map(({s,day})=>'<div class="agenda"><span><strong>'+esc(s.title)+'</strong><small>'+shortDate(day)+' · '+s.minutes+' min'+(s.locked?' · Locked':'')+'</small></span>'+button('moveSession','Move or skip','','outline',attrs(s,day))+'</div>').join(''):note('No missed sessions need attention.'))+foot(button('learnerAutomation','Study on autopilot','sparkle'),button('reviewSchedule','What changed?','schedule'),button('close','Done')),null,true)
}
function moveSession(s,day){
 if(!s||!P.occurs(s,day))return toast('This session is no longer planned.')
 if(done(s,day))return toast('This lesson is already finished. Your saved progress stays unchanged.')
 if(s.locked)return planningShow('This plan is locked',note('This protects its time. Unlock the plan in its lesson options first if you need to move it.')+foot(button('close','Done')),null)
 const prefs=studyPrefs(),next=P.plus(today(),1);
 const busy=typeof DayleafCalendarUI!=='undefined'&&typeof DayleafCalendarUI.busyIntervals==='function'?DayleafCalendarUI.busyIntervals():null;
 const suggested=PlanRules.suggestMove?PlanRules.suggestMove(data,s,day,{zone:zone(),busy:Array.isArray(busy)?busy:[]}):null
 const original=shortDate(day)+' · '+D.timeLabel(s.time)+' · '+s.minutes+' min'
 planningShow('Move or skip', '<div class="schedule-change-summary"><span class="kicker">Current session</span><h3>'+esc(s.title)+'</h3><p>'+original+'</p></div>'+
 hint(s.days.length?'This changes only '+shortDate(day)+'. Future repeats stay unchanged. Use Edit all repeats to change the whole series.':'This changes this one session.')+
 (suggested?note('Suggested free time: '+shortDate(suggested.date)+' at '+D.timeLabel(suggested.time)+' · '+suggested.minutes+' min'+(suggested.shorter?' (shortened to fit your day).':'.')+' '+(Array.isArray(busy)?'Includes recently checked calendar conflicts.':'Checks your Dayleaf plan only.')+' Review or change it below.'):hint('No safe study time was found in the next seven days. Choose another date or skip this lesson.'))+
 select('decision','What should happen?',['Move to a new time','Skip this date'],'Move to a new time')+
 '<div id="newSessionTime" class="schedule-change-fields">'+field('date','New date',suggested?.date||next,'type="date" required')+field('time','New time',suggested?.time||s.time,'type="time" required')+
 field('minutes','Minutes (shorter is fine)',suggested?.minutes||Math.min(s.minutes,prefs.dailyMinutes),'type="number" min="1" max="240" required')+'</div>'+
 hint('Maximum '+prefs.dailyMinutes+' minutes per day. Rest hours '+esc(prefs.quietStart)+'–'+esc(prefs.quietEnd)+'.')+
 foot(button('close','Cancel'),s.days.length?button('edit','Edit all repeats','edit','text',attrs(s,day)):'',submit('Check my change')),fd=>{
  const skip=fd.get('decision')==='Skip this date'
  if(!skip&&P.instant(fd.get('date'),fd.get('time'),zone())<Date.now())throw Error('Choose a future time.')
  const change=PlanRules.reschedule(data.sessions,s,day,{date:fd.get('date'),time:fd.get('time'),minutes:Number(fd.get('minutes')),zone:zone(),limit:Math.min(prefs.dailyMinutes,Number(data.learner?.checkins?.[fd.get('date')]?.suggestedMinutes)||prefs.dailyMinutes),days:prefs.days,quietStart:prefs.quietStart,quietEnd:prefs.quietEnd,id:D.id,skip})
  const target=change.added?shortDate(change.added.date)+' · '+D.timeLabel(change.added.time)+' · '+change.added.minutes+' min':'Skip this date'
  backAction=()=>moveSession(s,day)
  planningShow('Check my change','<p><strong>'+esc(s.title)+'</strong></p><div class="schedule-change-compare"><div><span>Before</span><strong>'+original+'</strong></div><div><span>After</span><strong>'+target+'</strong></div></div><p>Other dates and sessions stay unchanged. Calendar copies do not update automatically.</p>'+foot(button('back','Cancel'),submit('Save my change')),async()=>{
   await update(d=>{d.sessions=d.sessions.map(x=>x.id===s.id?change.changed:x);if(change.added)d.sessions.push(change.added);d.planChanges=[...(d.planChanges||[]),{before:s,after:change.changed,addedId:change.added?.id||null,addedSnapshot:change.added||null,day}].slice(-20)})
   planningShow('Your change is saved',note('<strong>'+esc(s.title)+'</strong><br>'+original+' → '+target)+hint('Your plan on this device is updated. Undo now if needed, or update your calendar copy separately.')+foot(button('undoScheduleChange','Undo that change','left','outline'),button('close','Done','check','primary')),null)
  })
 })
 $('[name=decision]').onchange=e=>{
   const skip=e.target.value==='Skip this date',section=$('#newSessionTime')
   section.hidden=skip
   section.querySelectorAll('input').forEach(el=>el.disabled=skip)
 }
}
async function undoScheduleChange(){
 const last=data.planChanges?.at(-1)
 if(!last)return toast('No recent change to undo.')
 await update(d=>PlanRules.undoMove(d,last,zone()))
 hide();toast('Schedule restored. Automatic catch-up will leave the restored date alone.')
}
function reviewSchedule(){
 const changes=data.planChanges||[],last=changes.at(-1)
 planningShow('What changed?',hint('See which lessons moved or were skipped. Undo the latest change if you want. Update any calendar copies separately.')+
 (changes.length?changes.slice(-10).reverse().map(change=>{const added=change.addedId&&session(change.addedId);return note('<strong>'+esc(change.before.title)+'</strong><br>Before: '+shortDate(change.day)+' · '+D.timeLabel(change.before.time)+' · '+change.before.minutes+' min<br>'+(change.automatic?'Automatic move':change.addedId?'Moved manually':'Skipped')+(added?' to '+shortDate(added.date)+' at '+D.timeLabel(added.time)+' ('+added.minutes+' min)':'')+(change.reason?'<br>'+esc(change.reason):'')+(change===last?'<br>Latest change':'') )}).join(''):note('Nothing has moved or been skipped recently.'))+
 foot(button('close','Done'),last?submit('Undo last change'):''),async()=>{if(last)await undoScheduleChange()},true)
}
function studyReminders(){
 const prefs=studyPrefs()
 planningShow('Study reminders',hint('Opt in to calendar alerts. They can work while Dayleaf is closed after you import or save events in a calendar app. Dayleaf itself sends no background emails or device notifications.')+
 select('reminder','Calendar notice (minutes before)',['0','5','10','15','30'],String(prefs.reminder))+hint('0 means no reminder from Dayleaf.')+
 field('dailyMinutes','Daily study limit',prefs.dailyMinutes,'type=number min=5 max=240 required')+
 '<div class="week">'+[1,2,3,4,5,6,0].map(d=>'<label class="choice"><input type="checkbox" name="days" value="'+d+'" '+(prefs.days.includes(d)?'checked':'')+'>'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d]+'</label>').join('')+'</div>'+
 '<div class="fields">'+field('quietStart','Rest / quiet starts',prefs.quietStart,'type=time required')+field('quietEnd','Rest / quiet ends',prefs.quietEnd,'type=time required')+'</div>'+
 note('If your lesson video or audio is still pending, open its source materials or use the short prompt to review. Snooze and dismiss alerts in your calendar app.')+
 foot(button('close','Cancel'),submit('Save my choices')),async fd=>{
 const days=fd.getAll('days').map(Number);if(!days.length)throw Error('Choose at least one study day.')
 await update(d=>{d.planPrefs={...d.planPrefs,days,reminder:Number(fd.get('reminder')),dailyMinutes:Number(fd.get('dailyMinutes')),quietStart:fd.get('quietStart'),quietEnd:fd.get('quietEnd')}})
 hide();toast('Study preferences saved')
 })
}
Object.assign(actions,{
 weekPlan:()=>requireProfile(weekPlanner),weekPresetTime,weekAddTime,weekRemoveTime,missedSessions,reviewSchedule,undoScheduleChange,studyReminders,
 moveSession:b=>moveSession(session(b.dataset.id),b.dataset.day),
 toggleLock:async b=>{const s=session(b.dataset.id);if(!s)return;await update(d=>{const x=d.sessions.find(v=>v.id===s.id);x.locked=!x.locked});hide();toast(s.locked?'Plan unlocked':'Plan locked')},
})

function calendarSyncPreview(){
 const records=data.sessions
 const snapshot=data.localCalendarPreview||[]
 const rows=PlanRules.syncPreview(records,zone(),snapshot)
 const count=a=>rows.filter(x=>x.action===a).length
 planningShow('Calendar sync preview',note('Local simulation only. No calendar account is connected and no events will be sent. Google Calendar links and calendar-file export remain available.')+
 note(count('create')+' new · '+count('update')+' changed · '+count('unchanged')+' unchanged · '+count('cancel')+' omitted dates')+
 hint('Stable lesson and date keys avoid duplicates in this preview. The real calendar needs authorised access before Dayleaf can check availability or update events.')+
 rows.slice(0,30).map(r=>'<div class="agenda"><span><strong>'+esc(r.title)+'</strong><small>'+esc(r.key.split('/').at(-1))+' · '+r.minutes+' min · '+esc(r.action)+'</small></span></div>').join('')+
 foot(button('close','Done'),rows.length?submit('Save test preview'):''),async()=>{await update(d=>{d.localCalendarPreview=rows.filter(r=>r.action!=='cancel')});hide();toast('Local simulation saved')},true)
}
function optionalRoutine(){
 planningShow('Example learning day',hint('Choose your own date, materials and goals. This example uses Lagos time. No calendar event will be created.')+
 field('date','Date',P.plus(today(),1),'type=date required')+
 data.materials.map(m=>'<label class="material-option"><input type=checkbox name="source" value="'+esc(m.id)+'" checked>'+esc(m.title)+'</label>').join('')+
 note('7 AM · 30 minute audio<br>1 PM · practical design or project management lesson + diagram<br>7 PM · a reflective lesson<br>9 PM · optional 5 minute recall')+
 '<label class="check"><input type=checkbox name="recall" checked> Add 9 PM memory exercise</label>'+
 '<label class="check"><input type=checkbox name="weekly" checked> Add Sunday review of next week</label>'+
 foot(button('close','Cancel'),submit('See the example')),fd=>{
 const ids=fd.getAll('source');if(!ids.length)throw Error('Choose a source material first.')
 if(zone()!=='Africa/Lagos')throw Error('This example uses Lagos time. Choose Africa/Lagos in your profile or build your own times in Plan my week.')
 const day=fd.get('date'),all=[['07:00',30,'Morning learning','Understand','audio'],['13:00',30,'Practical learning','Practise a skill','graphic'],['19:00',30,'Reflect and apply','Apply to life','audio']]
 if(fd.has('recall'))all.push(['21:00',5,'Memory exercise','Review','graphic'])
 const rows=all.map(([time,minutes,title,goal,format])=>({id:D.id(),date:day,until:day,days:[],time,minutes,title,goal,formats:[format],sourceIds:ids,path:data.profile.path,focus:'Explain one useful idea and show how to apply it.',link:'',sequence:0,reason:'Example routine; adjust to your own goals.'}))
 if(fd.has('weekly')){let sunday=day;while(P.weekDay(sunday)!==0)sunday=P.plus(sunday,1);rows.push({...rows[0],id:D.id(),date:sunday,until:sunday,title:'Weekly review',goal:'Review',time:'16:00',minutes:20,formats:['graphic'],focus:'Review what you learned and propose next week'})}
 const collision=P.conflict(data.sessions,rows,zone());if(collision)throw Error('This optional routine clashes with a planned session. Choose another date.')
 previewWeek({records:rows,minutes:rows.reduce((n,s)=>n+s.minutes,0),availableMinutes:rows.reduce((n,s)=>n+s.minutes,0),warnings:[]},{...studyPrefs(),dailyMinutes:Math.max(studyPrefs().dailyMinutes,rows.reduce((n,s)=>n+s.minutes,0)),quietStart:'22:00',quietEnd:'06:00'},'')
 },true)
}
Object.assign(actions,{calendarSyncPreview,optionalRoutine:()=>requireProfile(optionalRoutine)})
