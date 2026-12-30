// Local study planning. No external account reads/writes.
const PlanRules=(()=>{
 const P=typeof module!=='undefined'?require('./calendar.js'):Planner
 const minute=t=>Number(t.slice(0,2))*60+Number(t.slice(3,5))
 const fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
 const validTime=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t)
 const total=(sessions,day)=>sessions.filter(s=>P.occurs(s,day)).reduce((n,s)=>n+s.minutes,0)
 const dates=(start,end,days)=>{if(!P.isDate(start)||!P.isDate(end)||end<start||P.stamp(end)-P.stamp(start)>366*86400000)throw Error('Choose a valid date range of up to a year.');let a=[];for(let d=start;d<=end;d=P.plus(d,1))if(days.includes(P.weekDay(d)))a.push(d);return a}
 function fits(existing,s,zone,limit,quietStart='22:00',quietEnd='06:00'){
  if(!validTime(s.time)||!validTime(quietStart)||!validTime(quietEnd)||!Number.isInteger(s.minutes)||s.minutes<1||s.minutes>240)return false
  const begin=minute(s.time),end=begin+s.minutes,qs=minute(quietStart),qe=minute(quietEnd)
  if(end>1440 || (qs>qe?(begin<qe||end>qs):qs<qe&&(begin<qe&&end>qs)))return false
  if(total(existing,s.date)+s.minutes>limit)return false
  try{return P.check(s,zone).length>0&&!P.conflict(existing,[s],zone)}catch{return false}
 }
 function plan({start,end,days,times=['07:00'],dailyMinutes,topics,zone,path='School',exam=false,existing=[],quietStart='22:00',quietEnd='06:00',id=()=>crypto.randomUUID()}){
  if(!Array.isArray(days)||!days.length||days.some(d=>!Number.isInteger(d)||d<0||d>6))throw Error('Choose at least one study day.')
  if(!Number.isInteger(dailyMinutes)||dailyMinutes<5||dailyMinutes>240)throw Error('Choose 5–240 minutes available each day.')
  if(!Array.isArray(times)||!times.length||times.length>6||!times.every(validTime)||new Set(times).size!==times.length)throw Error('Choose 1–6 different study times.')
  if(dailyMinutes<times.length*5)throw Error('Allow at least five minutes per session.')
  if(!topics.length||topics.some(t=>!t.title?.trim()||!t.id))throw Error('Choose at least one material.')
  const available=dates(start,end,days),group=id(),records=[],warnings=[],all=[...existing]
  if(!available.length)throw Error('No selected days are available.')
  const eligible=available.flatMap(date=>times.map(time=>({date,time})))
  // Prioritise heavier or less familiar topics. Reserve final quarter for review and mock practice.
  const sorted=[...topics].sort((a,b)=>(Number(b.weight)||1)*(Number(b.need)||1)-(Number(a.weight)||1)*(Number(a.need)||1))
  const weighted=sorted.flatMap(t=>Array(Math.max(1,Math.min(9,Math.round((Number(t.weight)||1)*(Number(t.need)||1))))).fill(t))
  const reviewCount=exam&&eligible.length>2?Math.max(2,Math.ceil(eligible.length*.25)):0
  const learningCount=eligible.length-reviewCount
  if(learningCount<topics.length)warnings.push('Not enough study slots to introduce every topic. Add study time or narrow your goals.')
  const chosen=[...sorted];for(let i=0;chosen.length<learningCount;i++)chosen.push(weighted[i%weighted.length])
  const hits=new Map(),phases=['Understand','Practise a skill','Review','Apply to life']
  const outcomes=['Explain the key idea in plain English and give one example','Work through a new example without copying the answer','Recall the idea before reading the source again','Apply the idea to a realistic decision']
  for(let i=0;i<eligible.length;i++){
    const {date,time}=eligible[i],last=i===eligible.length-1,review=exam&&i>=learningCount
    const t=review?sorted[(i-learningCount)%sorted.length]:chosen[i%chosen.length]
    const occurrence=hits.get(t.id)||0;hits.set(t.id,occurrence+1)
    const sections=Array.isArray(t.sections)?t.sections.filter(Boolean):[],section=sections.length?sections[occurrence%sections.length]:''
    const phase=Math.floor(occurrence/Math.max(sections.length,1))%phases.length
    const catchup=review&&!last&&i===learningCount
    const minutes=Math.floor(dailyMinutes/times.length)+(i%times.length<dailyMinutes%times.length?1:0)
    const label=review?(last?'Mock practice: ':catchup?'Catch-up or review: ':'Review: '):(phase?phases[phase]+': ':'')
    const focus=(section?'Focus on '+section+'. ':'')+(review?(last?'Complete one timed practice question':catchup?'Catch up on unfinished work or recall key concepts':'Recall key concepts before checking notes'):outcomes[phase])
    const s={id:id(),title:(label+t.title+(section?' · '+section:'')).slice(0,180),link:'',sourceIds:[t.id],date,until:date,days:[],time,minutes,path,goal:review?(last?'Prepare for an exam':'Review'):exam?'Prepare for an exam':phases[phase],focus:focus.slice(0,180),formats:[review?'graphic':phase===1?'graphic':'audio'],sequence:occurrence,planGroup:group,locked:false,reason:review?(last?'Final timed check':catchup?'Flexible time for catch-up or recall':'Spaced recall before the exam'):'Study '+(section||'the next topic')+' within your available time.'}
    if(fits(all,s,zone,dailyMinutes,quietStart,quietEnd)){records.push(s);all.push(s)}else warnings.push('No safe slot at '+date+' '+time+'. Move the time or shorten a session.')
  }
  if(exam&&records.length<eligible.length)warnings.push('Your exam plan does not fit all available slots. Reserve another study period or reduce scope.')
  return {records,warnings,minutes:records.reduce((n,s)=>n+s.minutes,0),availableMinutes:available.length*dailyMinutes}
 }
 function missed(sessions,done,now,zone){return sessions.flatMap(s=>P.dates(s).filter(d=>P.instant(d,s.time,zone)+s.minutes*60000<now&&!done.includes(s.id+'/'+d)).map(day=>({s,day}))).sort((a,b)=>(b.day+b.s.time).localeCompare(a.day+a.s.time))}
 function reschedule(sessions,source,day,{date,time,minutes,zone,limit=60,days=[1,2,3,4,5],quietStart='22:00',quietEnd='06:00',id=()=>crypto.randomUUID(),skip=false}){
  if(source.locked)throw Error('Unlock this plan before moving it.')
  if(!P.occurs(source,day))throw Error('This occurrence is no longer planned.')
  const changed={...source,excludedDates:[...new Set([...(source.excludedDates||[]),day])],sequence:(source.sequence||0)+1}
  if(skip)return {changed,added:null}
  if(!P.isDate(date)||!days.includes(P.weekDay(date)))throw Error('Pick a study day, not a rest day.')
  const added={...source,id:id(),date,until:date,days:[],excludedDates:[],time,minutes,sequence:0,locked:false,movedFrom:{id:source.id,day},reason:'Catch up on '+day}
  delete added.startedAt // A new scheduled occurrence has not started yet.
  const old=sessions.map(s=>s.id===source.id?changed:s)
  if(!fits(old,added,zone,limit,quietStart,quietEnd))throw Error('This replacement conflicts with another session, rest hours or your daily limit.')
  return {changed,added}
 }
 // Catch up only on this device, and only when the learner opts in. Keep the
 // original occurrence in the plan as an excluded date so it cannot be duplicated.
 function autoCatchUp(state,{now=Date.now(),zone=state.profile?.zone||'UTC',id=()=>crypto.randomUUID(),busy=[],maxMoves=5}={}){
  const automation=state.learner?.automation||{}
  const prefs={days:[1,2,3,4,5],dailyMinutes:state.profile?.studyMinutes||60,quietStart:'22:00',quietEnd:'06:00',...state.planPrefs}
  const sessions=structuredClone(state.sessions||[]),changes=[],waiting=[],suppressed=new Set(state.learner?.autoMoveExcluded||[])
  if(!automation.catchUp)return {sessions,changes,waiting}
  if(!Array.isArray(prefs.days)||!prefs.days.length||!Number.isInteger(prefs.dailyMinutes)||prefs.dailyMinutes<5||prefs.dailyMinutes>240||!validTime(prefs.quietStart)||!validTime(prefs.quietEnd))return {sessions,changes,waiting}
  const today=P.today(zone,now),recent=P.plus(today,-6),done=new Set(state.done||[])
  const plannedTimes=String(prefs.times||'').split(',').map(t=>t.trim()).filter(validTime)
  const allTimes=Array.from({length:96},(_,n)=>fmt(n*15))
  const missed=[]
  for(const s of sessions){
    if(s.locked||s.movedFrom||s.startedAt||s.demo)continue
    for(const day of P.dates(s)){
      if(day<recent||day>today||done.has(s.id+'/'+day)||suppressed.has(s.id+'/'+day))continue
      const start=P.instant(day,s.time,zone)
      if(start===null||start+s.minutes*60000>=now)continue
      // Preserved lesson results, manually saved prompts and active generation jobs
      // stay attached. The user may move these manually when ready.
      const prefix=s.id+'/'+day+'/'
      if((state.outputs||[]).some(o=>o.session===s.id&&o.day===day)||Object.keys(state.lessonPrefs||{}).some(k=>k.startsWith(prefix))||Object.keys(state.lessonJobs||{}).some(k=>k.startsWith(prefix)))continue
      missed.push({id:s.id,day,time:s.time})
    }
  }
  missed.sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time))
  for(const x of missed){
    if(changes.length>=Math.max(1,Math.min(5,maxMoves)))break
    const source=sessions.find(s=>s.id===x.id)
    if(!source||!P.occurs(source,x.day))continue
    const changed={...source,excludedDates:[...new Set([...(source.excludedDates||[]),x.day])],sequence:(source.sequence||0)+1}
    const remaining=sessions.map(s=>s.id===source.id?changed:s)
    let selected=null
    for(let offset=1;offset<=7&&!selected;offset++){
      const date=P.plus(today,offset)
      if(!prefs.days.includes(P.weekDay(date))||(P.isDate(prefs.examDate)&&date>=prefs.examDate))continue
      const checked=state.learner?.checkins?.[date],limit=Math.min(prefs.dailyMinutes,Number(checked?.suggestedMinutes)||prefs.dailyMinutes)
      const available=limit-total(remaining,date)
      let minutes=source.minutes
      if(minutes>available&&automation.shorten)minutes=Math.min(minutes,Math.floor(available))
      if(minutes<Math.min(5,source.minutes)||minutes>available)continue
      // Use the original hour if available, then preferred hours. Otherwise
      // prefer a nearby slot rather than a surprising early or late hour.
      const choices=[...new Set([source.time,...plannedTimes,...allTimes.slice().sort((a,b)=>Math.abs(minute(a)-minute(source.time))-Math.abs(minute(b)-minute(source.time)))])]
      // Check candidate collisions against actual intervals on this and the
      // previous day (a manually made lesson may cross midnight). Avoid
      // repeatedly expanding an entire year of recurrences for each time.
      const occupied=[...busy.filter(b=>Number.isFinite(b.start)&&Number.isFinite(b.end))]
      for(const other of remaining)for(const day of [P.plus(date,-1),date])if(P.occurs(other,day)){
        const start=P.instant(day,other.time,zone)
        if(start!==null)occupied.push({start,end:start+other.minutes*60000})
      }
      const qs=minute(prefs.quietStart),qe=minute(prefs.quietEnd)
      for(const time of choices){
        const begin=minute(time),end=begin+minutes
        if(end>1440||(qs>qe?(begin<qe||end>qs):qs<qe&&(begin<qe&&end>qs)))continue
        const start=P.instant(date,time,zone)
        if(start===null||start<=now||occupied.some(b=>start<b.end&&start+minutes*60000>b.start))continue
        const actualEnd=P.wall(start+minutes*60000,zone),actualEndDay=actualEnd.slice(0,10),actualEndMinute=minute(actualEnd.slice(11,16))
        // DST can make a lesson end later than its wall-clock duration.
        if(actualEndDay!==date&&actualEnd!==P.plus(date,1)+'T00:00:00')continue
        if(actualEndDay===date&&actualEndMinute>end&&((qs>qe&&actualEndMinute>qs)||(qs<qe&&begin<qe&&actualEndMinute>qs)))continue
        const added={...source,id:'candidate',date,until:date,days:[],excludedDates:[],time,minutes,sequence:0,locked:false,movedFrom:{id:source.id,day:x.day},reason:'Automatic catch-up for '+x.day+(minutes<source.minutes?' · shortened to fit your available time':'')}
        if(!fits(remaining,added,zone,limit,prefs.quietStart,prefs.quietEnd))continue
        selected={...added,id:id()}
        break
      }
    }
    if(!selected){waiting.push({id:source.id,day:x.day,reason:'No free study time in the next seven days.'});continue}
    sessions.splice(sessions.findIndex(s=>s.id===source.id),1,changed);sessions.push(selected)
    changes.push({before:source,after:changed,addedId:selected.id,addedSnapshot:selected,day:x.day,automatic:true,reason:selected.reason})
  }
  return {sessions,changes,waiting}
 }
 // This is used only on the latest move. A replacement with edits, finished
 // work, a saved lesson or a lock must not disappear through Undo.
 function undoMove(state,change,zone){
  if(!change)throw Error('There is no recent change to undo.')
  const original=state.sessions.find(s=>s.id===change.before.id),added=change.addedId&&state.sessions.find(s=>s.id===change.addedId)
  if(!original||JSON.stringify({...original,sequence:0})!==JSON.stringify({...change.after,sequence:0}))throw Error('This plan changed afterwards. Edit it manually.')
  if(change.addedId){
    if(!added||added.locked||change.addedSnapshot&&JSON.stringify(added)!==JSON.stringify(change.addedSnapshot)||(state.outputs||[]).some(o=>o.session===change.addedId)||(state.done||[]).some(d=>d.startsWith(change.addedId+'/'))||[state.lessonPrefs,state.lessonJobs].some(records=>Object.keys(records||{}).some(k=>k.startsWith(change.addedId+'/'))))throw Error('The replacement already has saved work or was edited. Keep it and edit manually.')
  }
  const others=state.sessions.filter(x=>x.id!==change.addedId&&x.id!==change.before.id)
  const restored={...change.before,sequence:(original.sequence||0)+1}
  if(P.conflict(others,[restored],zone))throw Error('Undo would create a clash. Choose another time instead.')
  state.sessions=[...others,restored]
  state.planChanges=(state.planChanges||[]).slice(0,-1)
  if(change.automatic){
    const l=state.learner||={checkins:{},quizzes:[],feedback:[],adaptations:{}}
    l.autoMoveExcluded=[...new Set([...(l.autoMoveExcluded||[]),change.before.id+'/'+change.day])]
  }
  return state
 }
 // Resume only real unfinished work. The target uses planned minutes, not a
 // claim about how long the learner spent studying.
 function dayPath(state,day,{now=Date.now(),zone=state.profile?.zone||'UTC'}={}){
  const sessions=state.sessions||[],done=new Set(state.done||[]),same=sessions.filter(s=>P.occurs(s,day)).sort((a,b)=>a.time.localeCompare(b.time))
  const completed=same.filter(s=>done.has(s.id+'/'+day)),plannedMinutes=same.reduce((n,s)=>n+s.minutes,0),finishedMinutes=completed.reduce((n,s)=>n+s.minutes,0)
  const pref=state.planPrefs||{},check=state.learner?.checkins?.[day],raw=Number(check?.suggestedMinutes||pref.dailyMinutes||state.profile?.studyMinutes||20)
  const goal=Math.min(240,Math.max(1,Number.isFinite(raw)?Math.round(raw):20))
  const resumable=(state.outputs||[]).filter(o=>{
    const session=sessions.find(s=>s.id===o.session)
    return o.id&&o.file&&['audio','video'].includes(o.format)&&session&&o.day<=day&&P.occurs(session,o.day)&&!done.has(o.session+'/'+o.day)&&!o.resume?.finished&&o.resume?.seconds>0&&(!o.runtimeSeconds||o.resume.seconds<o.runtimeSeconds-.15)
  }).sort((a,b)=>String(b.resume?.updatedAt||b.day).localeCompare(String(a.resume?.updatedAt||a.day)))
  const output=resumable[0]
  const started=same.filter(s=>s.startedAt&&!done.has(s.id+'/'+day)).sort((a,b)=>b.startedAt.localeCompare(a.startedAt))[0]
  const next=output?{s:sessions.find(s=>s.id===output.session),day:output.day,output}:started?{s:started,day}:same.find(s=>!done.has(s.id+'/'+day))?{s:same.find(s=>!done.has(s.id+'/'+day)),day}:null
  const recentMissed=missed(sessions,Array.from(done),now,zone).filter(x=>x.day>=P.plus(day,-6)&&x.day<=day&&!x.s.locked&&!(next?.s.id===x.s.id&&next.day===x.day))
  return {next,goal,plannedMinutes,finishedMinutes,finished:completed.length,remaining:Math.max(0,goal-finishedMinutes),recentMissed:recentMissed.length,restDay:Array.isArray(pref.days)&&!pref.days.includes(P.weekDay(day)),checkin:!!check}
 }
 // Manual study planning retains the right to choose. Warnings make workload
 // and rest limits visible rather than silently blocking the learner.
 function workloadWarnings(records,existing,prefs,zone){
  const affected=new Map(),quiet=[],rest=[],over=[]
  const limit=Number(prefs.dailyMinutes)||60,qs=minute(prefs.quietStart||'22:00'),qe=minute(prefs.quietEnd||'06:00')
  for(const s of records)for(const day of P.dates(s)){
    const begin=minute(s.time),end=begin+s.minutes
    affected.set(day,(affected.get(day)||0)+s.minutes)
    if(end>1440||(qs>qe?(begin<qe||end>qs):qs<qe&&(begin<qe&&end>qs)))quiet.push(day)
    if(Array.isArray(prefs.days)&&!prefs.days.includes(P.weekDay(day)))rest.push(day)
  }
  for(const [day,added] of affected){const minutes=total(existing,day)+added;if(minutes>limit)over.push({day,minutes})}
  const distinct=xs=>[...new Set(xs)].sort()
  return {quiet:distinct(quiet),rest:distinct(rest),over:over.sort((a,b)=>a.day.localeCompare(b.day)),limit}
 }
 // Find a non-conflicting suggestion once; no state mutation and no calendar writes.
 function suggestMove(state,source,day,{now=Date.now(),zone=state.profile?.zone||'UTC',busy=[]}={}){
  if(!source||source.locked||!P.occurs(source,day))return null
  const prefs={days:[1,2,3,4,5],dailyMinutes:state.profile?.studyMinutes||60,quietStart:'22:00',quietEnd:'06:00',...state.planPrefs}
  const today=P.today(zone,now),preferred=Array.isArray(prefs.times)?prefs.times:String(prefs.times||'').split(',')
  const slots=[source.time,...preferred.map(t=>String(t).trim()).filter(validTime),...Array.from({length:96},(_,i)=>fmt(i*15)).sort((a,b)=>Math.abs(minute(a)-minute(source.time))-Math.abs(minute(b)-minute(source.time)))]
  const remaining=state.sessions.map(s=>s.id===source.id?{...s,excludedDates:[...new Set([...(s.excludedDates||[]),day])]}:s)
  for(const allowShorter of [false,true])for(let offset=0;offset<=7;offset++){
   const date=P.plus(today,offset)
   if(!prefs.days.includes(P.weekDay(date))||(P.isDate(prefs.examDate)&&date>=prefs.examDate))continue
   const limit=Math.min(prefs.dailyMinutes,Number(state.learner?.checkins?.[date]?.suggestedMinutes)||prefs.dailyMinutes),length=Math.min(source.minutes,limit-total(remaining,date))
   if(length<Math.min(5,source.minutes)||(!allowShorter&&length<source.minutes))continue
   for(const time of [...new Set(slots)]){
    const start=P.instant(date,time,zone)
    if(start===null||start<=now||date===day&&time===source.time||busy.some(b=>start<b.end&&start+length*60000>b.start))continue
    const candidate={...source,id:'suggestion',date,until:date,days:[],excludedDates:[],time,minutes:length}
    if(fits(remaining,candidate,zone,limit,prefs.quietStart,prefs.quietEnd))return {date,time,minutes:length,shorter:length<source.minutes}
   }
  }
  return null
 }
 function syncPreview(records,zone,existing=[]){
  const map=new Map(existing.map(x=>[x.key,x]));const preview=[]
  for(const s of records)for(const day of P.dates(s)){
    const key=s.id+'/'+day,desired={key,dayleafOwned:true,start:P.instant(day,s.time,zone),minutes:s.minutes,title:s.title}
    const prior=map.get(key)
    preview.push({...desired,action:prior&&prior.start===desired.start&&prior.minutes===desired.minutes&&prior.title===desired.title?'unchanged':prior?'update':'create'})
  }
  const owned=new Set(records.map(s=>s.id));const seen=new Set(preview.map(x=>x.key))
  for(const previous of existing)if((previous.dayleafOwned||owned.has(previous.key.split('/')[0]))&&!seen.has(previous.key)&&previous.action!=='cancel')preview.push({...previous,action:'cancel'})
  return preview
 }
 return {plan,total,fits,missed,reschedule,autoCatchUp,undoMove,dayPath,workloadWarnings,suggestMove,syncPreview,validTime,dates,fmt}
})()
if(typeof module!=='undefined')module.exports=PlanRules
