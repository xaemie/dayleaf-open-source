// Local reminders. Only runs with the app open, with explicit opt-in.
// Service-worker notifications may remain visible afterwards, but the service
// worker is not an alarm clock. Google/ICS calendar alerts handle app-closed reminders.
const StudyReminders=(()=>{
  const P=typeof module!=='undefined'?require('./calendar.js'):Planner
  const C=typeof module!=='undefined'?require('./calendar-live.js'):CalendarLive
  const defaults=()=>({inApp:false,system:false})
  const keyFor=(s,day,start)=>s.id+'/'+day+'/'+start
  function active(sessions,done,prefs,zone,records={},now=Date.now()){
    if(C.isQuiet(now,zone,prefs.quietStart,prefs.quietEnd))return []
    if(![5,10,15,30].includes(Number(prefs.reminder)))return []
    const list=[],dates=[P.plus(P.today(zone,now),-1),P.today(zone,now),P.plus(P.today(zone,now),1)]
    for(const s of sessions){
      for(const day of dates){
        if(!P.occurs(s,day)||done.includes(s.id+'/'+day))continue
        const start=P.instant(day,s.time,zone)
        if(start===null)continue
        const end=start+s.minutes*60000,due=C.reminderAt(start,prefs.reminder,zone,prefs)
        if(due===null||now<due||now>=end)continue
        const key=keyFor(s,day,start),state=records[key]||{}
        if(state.dismissed)continue
        const wake=state.snoozedUntil||due
        // No flood after returning from a long offline absence. Already shown
        // in-app alerts remain until session ends or the learner dismisses them.
        if(now<wake||(!state.seenAt&&now>wake+10*60000))continue
        list.push({key,s,day,start,end,due,wake,state,systemDue:state.systemWake!==wake})
      }
    }
    return list.sort((a,b)=>a.start-b.start)
  }
  function upcoming(sessions,done,prefs,zone,records={},now=Date.now()){
    if(![5,10,15,30].includes(Number(prefs.reminder)))return null
    const dueNow=active(sessions,done,prefs,zone,records,now)[0]
    if(dueNow)return dueNow
    let next=null
    for(const s of sessions)for(const day of P.dates(s)){
      if(done.includes(s.id+'/'+day))continue
      const start=P.instant(day,s.time,zone)
      if(start===null||start+s.minutes*60000<=now)continue
      const due=C.reminderAt(start,prefs.reminder,zone,prefs)
      if(due===null)continue
      const key=keyFor(s,day,start),state=records[key]||{}
      if(state.dismissed)continue
      const wake=state.snoozedUntil||due
      if(wake<now||wake>=start+s.minutes*60000||C.isQuiet(wake,zone,prefs.quietStart,prefs.quietEnd))continue
      if(!next||wake<next.wake)next={key,s,day,start,due,wake,state}
    }
    return next
  }
  function snooze(row,records,prefs,zone,now=Date.now(),minutes=5){
    if(![5,10,15].includes(minutes))throw Error('Choose a 5, 10 or 15 minute snooze.')
    const snoozedUntil=now+minutes*60000
    if(snoozedUntil>=row.end||C.isQuiet(snoozedUntil,zone,prefs.quietStart,prefs.quietEnd))throw Error('There is no safe later alert before this session ends.')
    return {...records,[row.key]:{...records[row.key],snoozedUntil,seenAt:0}}
  }
  function dismiss(row,records){return {...records,[row.key]:{...records[row.key],dismissed:true}}}
  function prune(records,now=Date.now()){
    return Object.fromEntries(Object.entries(records).filter(([key])=>Number(key.split('/').at(-1))>=now-2*86400000).slice(-500))
  }
  return {defaults,keyFor,active,upcoming,snooze,dismiss,prune}
})()
if(typeof module!=='undefined')module.exports=StudyReminders

if(typeof document!=='undefined'){
  const DLReminders=(()=>{
    const R=StudyReminders,storageKey='dayleaf-device-reminders-v1',stateKey='dayleaf-reminder-log-v1'
    let ticking=false,displayed=[]
    function config(){
      try{return {...R.defaults(),...(JSON.parse(localStorage.getItem(storageKey)||'null')||{})}}catch{return R.defaults()}
    }
    function log(){try{return JSON.parse(localStorage.getItem(stateKey)||'{}')||{}}catch{return {}}}
    function putLog(records){localStorage.setItem(stateKey,JSON.stringify(R.prune(records)))}
    function putConfig(c){localStorage.setItem(storageKey,JSON.stringify(c))}
    function permission(){return typeof Notification==='undefined'?'unsupported':Notification.permission}
    function dialog(){
      const prefs=studyPrefs(),c=config(),perm=permission()
      const enabled=Number(prefs.reminder)>0&&(c.inApp||(c.system&&perm==='granted'))
      const next=enabled?R.upcoming(data.sessions,data.done,prefs,zone(),log()):null
      const nextTime=next?P.wall(next.wake,zone()):null
      const summary=next?'<div class="schedule-reminder-summary"><span class="kicker">Next local reminder</span><h3>'+esc(next.s.title)+'</h3><strong>'+shortDate(nextTime.slice(0,10))+' · '+D.timeLabel(nextTime.slice(11,16))+'</strong><p class="hint">'+esc(zone().replaceAll('_',' '))+' · While Dayleaf is open</p></div>':
        '<div class="schedule-reminder-summary"><span class="kicker">Local reminders</span><h3>'+(enabled?'No upcoming alerts':'Reminders are off')+'</h3><p class="hint">'+(enabled?'No upcoming alert matches your current plan and rest hours.':'Choose a notice time and turn on reminders below. Your lessons remain on your plan.')+'</p></div>'
      show('Remind me','<div class="gallery-planning-layout gallery-reminder-layout"><aside class="gallery-planning-lead"><span class="kicker">Notification settings</span><h3>Reminders</h3><span class="glossy-sprite glossy-cal glossy-learning-art" aria-hidden="true"><img src="green/glass.png" alt="" decoding="async"></span><p>Choose when Dayleaf can remind you. In-app reminders work while Dayleaf is open.</p></aside><div class="gallery-planning-controls">'+summary+hint('Reminders are optional. Set when you want an alert and keep rest hours quiet.')+
        select('reminder','Minutes before a session',['0','5','10','15','30'],String(prefs.reminder))+hint('0 switches reminders off. No alerts during your quiet hours.')+
        '<label class="check"><input type="checkbox" name="inApp" '+(c.inApp?'checked':'')+'> Show reminders inside Dayleaf while it is open</label>'+
        '<label class="check"><input type="checkbox" name="system" '+(c.system?'checked':'')+' '+(perm==='granted'?'':'disabled')+'> Show private device notifications while Dayleaf is open</label>'+
        note(perm==='granted'?'Device notification permission is available.':perm==='denied'?'Device notifications are not allowed. In-app reminders and your plan still work. Change this in browser settings if you want alerts.':perm==='unsupported'?'This browser does not support system notifications. In-app reminders still work.':'Permission lets Dayleaf show a private study reminder while this app is open. No lesson text is sent.')+
        (perm==='default'?foot(button('reminderPermission','Allow device alerts','lock')):'')+
        '<details class="schedule-form-options"><summary>Study and rest hours</summary>'+
        field('dailyMinutes','Daily study limit',prefs.dailyMinutes,'type=number min=5 max=240 required')+
        '<div class="week">'+[1,2,3,4,5,6,0].map(d=>'<label class="choice"><input type="checkbox" name="days" value="'+d+'" '+(prefs.days.includes(d)?'checked':'')+'>'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d]+'</label>').join('')+'</div>'+
        '<div class="fields">'+field('quietStart','Rest / quiet starts',prefs.quietStart,'type=time required')+field('quietEnd','Rest / quiet ends',prefs.quietEnd,'type=time required')+'</div></details>'+
        note('For alerts while Dayleaf is closed, use a calendar app. Save or import events there and enable its reminders. Dayleaf does not send emails or texts.')+
        foot(button('calendarLive','Google Calendar'),data.sessions.length?button('export','Download calendar','download','text'):'',button('close','Cancel'),submit('Save reminders'))+'</div></div>',async fd=>{
          const days=fd.getAll('days').map(Number);if(!days.length)throw Error('Choose at least one study day.')
          const n=Number(fd.get('reminder'))
          if(![0,5,10,15,30].includes(n))throw Error('Choose a valid notice time.')
          await update(d=>{d.planPrefs={...d.planPrefs,days,reminder:n,dailyMinutes:Number(fd.get('dailyMinutes')),quietStart:fd.get('quietStart'),quietEnd:fd.get('quietEnd')}})
          putConfig({inApp:fd.has('inApp'),system:fd.has('system')&&permission()==='granted'})
          hide();toast('Study reminder preferences saved');tick()
        },true)
    }
    // A separate click requests permission; saving preferences is still needed.
    async function requestPermission(){
      if(typeof Notification==='undefined')return toast('Device notifications are unavailable.')
      const form=$('#form')
      // Preserve unsaved preferences when the browser prompt returns.
      const result=await Notification.requestPermission()
      if(!modal.open||form!==$('#form'))return
      if(result==='granted'){
        const box=form.querySelector('[name=system]');box.disabled=false;box.checked=true
        const b=form.querySelector('[data-act=reminderPermission]');if(b){b.disabled=true;b.textContent='Permission granted'}
        toast('Permission granted. Save your preferences to turn on device reminders.')
      }else toast('Device notifications were not allowed. In-app reminders still work.')
    }
    function showBanner(rows){
      let banner=document.getElementById('dayleaf-study-alerts')
      if(!rows.length){banner?.remove();displayed=[];return}
      const ids=rows.map(r=>r.key)
      if(banner&&JSON.stringify(ids)===JSON.stringify(displayed))return
      displayed=ids
      if(!banner){
        banner=document.createElement('section');banner.id='dayleaf-study-alerts';banner.className='wrap'
        banner.setAttribute('aria-label','Study reminders');banner.setAttribute('aria-live','polite')
        main.before(banner)
      }
      banner.innerHTML='<details class="study-reminder-fold"><summary><strong>'+plural(rows.length,'study reminder')+'</strong><span>'+esc(rows[0].s.title)+'</span></summary>'+rows.slice(0,3).map(r=>'<div class="notice"><div class="section-title"><div><strong>'+esc(r.s.title)+'</strong><br><small>'+D.timeLabel(r.s.time)+' · '+r.s.minutes+' min · Study reminder</small></div></div>'+
        foot(button('reminderOpen','Open lesson','book','primary','data-key="'+esc(r.key)+'"'),button('reminderSnooze','Five more minutes','clock','outline','data-key="'+esc(r.key)+'"'),button('reminderDismiss','Dismiss','','text','data-key="'+esc(r.key)+'"'))+'</div>').join('')+'</details>'
    }
    async function systemNotify(row,records){
      // Store the occurrence identity before notifying so tab reloads do not
      // repeatedly send the same alert. Web Locks coordinate supporting tabs.
      if(!row.systemDue||permission()!=='granted')return
      const fresh=log(),state=fresh[row.key]||{}
      if(state.systemWake===row.wake||state.dismissed)return
      putLog({...records,...fresh,[row.key]:{...state,seenAt:state.seenAt||Date.now(),systemWake:row.wake}})
      const opts={body:'You have study time planned. Open Dayleaf to begin, snooze or dismiss it.',tag:'dayleaf:'+row.key,icon:'./icon-192.png',silent:false,data:{session:row.s.id,day:row.day}}
      try{
        const registration=await navigator.serviceWorker?.getRegistration?.()
        if(registration?.active&&typeof registration.showNotification==='function')await registration.showNotification('Dayleaf study reminder',opts)
        else {
          const notification=new Notification('Dayleaf study reminder',opts)
          notification.onclick=()=>{window.focus();notification.close();if(P.isDate(row.day)&&session(row.s.id))studio(session(row.s.id),row.day)}
        }
      }catch(e){console.warn('Could not show optional Dayleaf device notification:',e.message)}
    }
    async function poll(){
      if(!data)return
      const c=config()
      if(!c.inApp&&!c.system){showBanner([]);return}
      let records=R.prune(log())
      const rows=R.active(data.sessions,data.done,studyPrefs(),zone(),records)
      if(c.inApp)showBanner(rows)
      else showBanner([])
      if(!rows.length)return
      const now=Date.now()
      for(const row of rows){
        if(!records[row.key]?.seenAt)records[row.key]={...records[row.key],seenAt:now}
      }
      putLog(records)
      if(c.system&&permission()==='granted')for(const row of rows.slice(0,3))await systemNotify(row,records)
    }
    async function tick(){
      if(ticking||typeof data==='undefined'||!data)return
      ticking=true
      try{
        if(navigator.locks?.request)await navigator.locks.request('dayleaf-study-reminders',{ifAvailable:true},lock=>lock?poll():undefined)
        else await poll()
      }catch(e){console.warn('Dayleaf reminders unavailable:',e.message)}
      finally{ticking=false}
    }
    function act(key,action){
      const row=R.active(data.sessions,data.done,studyPrefs(),zone(),log()).find(r=>r.key===key)
      if(!row){tick();return toast('This reminder is no longer due.')}
      let records=log()
      records=action==='snooze'?R.snooze(row,records,studyPrefs(),zone()):R.dismiss(row,records)
      putLog(records);tick()
      if(action==='open')studio(row.s,row.day)
    }
    Object.assign(actions,{studyReminders:dialog,reminderPermission:requestPermission,reminderOpen:b=>act(b.dataset.key,'open'),reminderSnooze:b=>act(b.dataset.key,'snooze'),reminderDismiss:b=>act(b.dataset.key,'dismiss')})
    setInterval(tick,15000);window.addEventListener('load',tick);document.addEventListener('visibilitychange',tick);window.addEventListener('storage',e=>{if([storageKey,stateKey].includes(e.key))tick()})
    return {tick}
  })()
}
