// Google Calendar is optional. No request is made until the learner authorizes it.
// Separate calendar, narrowly scoped grant, private titles by default, no attendees.
// Access tokens live only in this tab's memory. No server, refresh token, or API key.
const CalendarLive = (()=>{
  const P=typeof module!=='undefined'?require('./calendar.js'):Planner
  const API='https://www.googleapis.com/calendar/v3'
  const SCOPES=['https://www.googleapis.com/auth/calendar.app.created','https://www.googleapis.com/auth/calendar.freebusy']
  const dateMs=s=>typeof s==='string'?Date.parse(s):NaN
  const guid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s)
  const keyOK=k=>typeof k==='string'&&guid(k.split('/')[0])&&P.isDate(k.split('/')[1])&&k.split('/').length===2
  const validCalendarId=id=>typeof id==='string'&&id.length<=1024&&id!=='primary'&&!/[\x00-\x1f\x7f]/.test(id)&&id.trim()===id&&id.length>2
  const ownerDescription=owner=>'Dayleaf private study calendar · '+owner
  const eventId=(owner,key)=>{
    if(!guid(owner)||!keyOK(key))throw Error('Invalid Dayleaf calendar identity.')
    return 'd1'+owner.replaceAll('-','')+key.replace(/[-/]/g,'')
  }
  const owned=(r,owner)=>r?.extendedProperties?.private?.dayleafOwner===owner&&keyOK(r.extendedProperties.private.dayleafKey)&&r.id===eventId(owner,r.extendedProperties.private.dayleafKey)
  const bounds=(now,horizon=90)=>({from:now,to:now+Math.max(1,Math.min(90,horizon))*86400000})
  const within=(start,b)=>Number.isFinite(start)&&start>=b.from&&start<b.to
  const isTime=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t)
  const isQuiet=(ms,zone,qs='22:00',qe='06:00')=>{
    const t=P.wall(ms,zone).slice(11,16)
    if(!isTime(qs)||!isTime(qe))return false
    return qs>qe?t>=qs||t<qe:qs<qe&&t>=qs&&t<qe
  }
  function reminderAt(start,minutes,zone,prefs={}){
    if(![5,10,15,30].includes(Number(minutes)))return null
    const due=start-Number(minutes)*60000
    return !isQuiet(due,zone,prefs.quietStart,prefs.quietEnd)?due:null
  }
  async function digest(text) {
    const c=globalThis.crypto||(typeof require==='function'?require('node:crypto').webcrypto:null)
    return Array.from(new Uint8Array(await c.subtle.digest('SHA-256',new TextEncoder().encode(text))),x=>x.toString(16).padStart(2,'0')).join('')
  }
  // Fingerprint the exact fields controlled by Dayleaf, normalizing Google's ISO formatting.
  // Metadata must match the stable id and calendar marker. Fingerprints flag outside edits,
  // not authorization; the Google scope and If-Match preconditions enforce the latter.
  function canonical(r){
    return JSON.stringify({
      summary:r.summary||'',description:r.description||'',
      start:dateMs(r.start?.dateTime)||null,end:dateMs(r.end?.dateTime)||null,
      startZone:r.start?.timeZone||'',endZone:r.end?.timeZone||'',
      reminderDefault:r.reminders?.useDefault!==false,
      reminders:(r.reminders?.overrides||[]).map(x=>[x.method,Number(x.minutes)]).sort(),
      visibility:r.visibility||'default',transparency:r.transparency||'opaque',
      location:r.location||'',recurrence:r.recurrence||[],attendees:r.attendees||[],
      conference:!!r.conferenceData,status:r.status||'confirmed'
    })
  }
  const hasExtra=r=>!!(r.attendees?.length||r.attendeesOmitted||r.recurrence?.length||r.recurringEventId||r.conferenceData||r.attachments?.length||r.eventType&&r.eventType!=='default'||r.colorId||r.source||r.locked||r.privateCopy||Object.keys(r.extendedProperties?.shared||{}).length||Object.keys(r.extendedProperties?.private||{}).some(k=>!['dayleafOwner','dayleafKey','dayleafFingerprint'].includes(k)))
  async function desiredEvents(sessions,zone,owner,{now=Date.now(),horizon=90,shareTitle=false,prefs={}}={}){
    const b=bounds(now,horizon),output=[]
    for(const s of sessions){
      for(const day of P.check(s,zone)){
        const start=P.instant(day,s.time,zone)
        if(!within(start,b))continue
        const key=s.id+'/'+day,end=start+s.minutes*60000
        const trigger=reminderAt(start,prefs.reminder,zone,prefs)
        const body={id:eventId(owner,key),summary:shareTitle?s.title.slice(0,220)+' · Dayleaf':'Study time · Dayleaf',
          description:'Open Dayleaf on the device where you made your study plan.',
          start:{dateTime:new Date(start).toISOString(),timeZone:zone},
          end:{dateTime:new Date(end).toISOString(),timeZone:zone},
          visibility:'private',transparency:'opaque',status:'confirmed',
          reminders:{useDefault:false,overrides:trigger===null?[]:[{method:'popup',minutes:Number(prefs.reminder)}]},
          extendedProperties:{private:{dayleafOwner:owner,dayleafKey:key}}}
        body.extendedProperties.private.dayleafFingerprint=await digest(canonical(body))
        output.push({key,title:s.title,start,end,body})
      }
    }
    if(output.length>500)throw Error('Too many sessions for one sync. Shorten the plan or sync a shorter period.')
    return output.sort((a,b)=>a.start-b.start)
  }
  function overlaps(a,b){return a.start<b.end&&b.start<a.end}
  function intervalsFromFreebusy(result,ids){
    const all=[]
    for(const id of ids){
      const r=result?.calendars?.[id]
      if(!r||r.errors?.length||!Array.isArray(r.busy))throw Error('Google could not check every selected calendar. No events were sent.')
      for(const e of r.busy){
        const start=dateMs(e.start),end=dateMs(e.end)
        if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw Error('Google returned incomplete availability.')
        all.push({start,end})
      }
    }
    return all
  }
  // Calendar state never implicitly overwrites local learning plans.
  // For a changed event require its own last-sync fingerprint and ETag.
  async function compare(desired,remote,owner,{now=Date.now(),horizon=90,busy=[],seen=[]}={}){
    const b=bounds(now,horizon),byId=new Map(),rows=[],present=new Set(desired.map(d=>d.body.id)),known=new Set(seen)
    for(const item of remote){
      if(!item?.id||byId.has(item.id))throw Error('Google returned an incomplete or repeated event. Try again.')
      byId.set(item.id,item)
    }
    for(const d of desired){
      const r=byId.get(d.body.id)
      let action,reason=''
      if(r?.status==='cancelled'||(!r&&known.has(d.body.id))){action='conflict';reason='This calendar event was removed. Dayleaf will not recreate it automatically.'}
      else if(r&&(!owned(r,owner)||hasExtra(r))){action='conflict';reason='This event does not belong to Dayleaf, or has extra details or guests.'}
      else if(r&&canonical(r)===canonical(d.body))action='unchanged'
      else if(r){
        const oldHash=await digest(canonical(r))
        if(!r.etag||r.extendedProperties.private.dayleafFingerprint!==oldHash){action='conflict';reason='Changed in Google Calendar. Review the calendar before editing it in Dayleaf.'}
        else action='update'
      }else action='create'
      rows.push({...d,remote:r,action,reason})
    }
    for(const r of remote){
      if(present.has(r.id)||r.status==='cancelled'||!owned(r,owner)||!within(dateMs(r.start?.dateTime),b))continue
      const unchanged=!hasExtra(r)&&r.etag&&r.extendedProperties.private.dayleafFingerprint===await digest(canonical(r))
      rows.push({key:r.extendedProperties.private.dayleafKey,title:r.summary||'Study time',start:dateMs(r.start?.dateTime),end:dateMs(r.end?.dateTime),remote:r,action:unchanged?'delete':'conflict',reason:unchanged?'No longer in your Dayleaf plan.':'Changed outside Dayleaf. It will not be removed.'})
    }
    // Don't overlap another local planned session, a busy primary/additional
    // calendar, or a foreign/changed event on the secondary Dayleaf calendar.
    // A proposed deletion is still busy: skipping the optional deletion must
    // not create a clash. Moving a recurring occurrence uses a separate key.
    const uncertainRepeating=remote.some(r=>r.status!=='cancelled'&&r.transparency!=='transparent'&&r.recurrence?.length)
    const remoteBusy=remote.filter(r=>r.status!=='cancelled'&&r.transparency!=='transparent').map(r=>{
      const allDay=!!r.start?.date
      const start=dateMs(r.start?.dateTime||r.start?.date)-(allDay?15*3600000:0),end=dateMs(r.end?.dateTime||r.end?.date)+(allDay?15*3600000:0)
      return {id:r.id,start,end}
    }).filter(r=>Number.isFinite(r.start)&&Number.isFinite(r.end))
    for(const row of rows){
      if(!['create','update'].includes(row.action))continue
      const local=desired.some(d=>d.key!==row.key&&overlaps(d,row))
      const outside=busy.some(x=>overlaps(row,x))||remoteBusy.some(x=>x.id!==row.body.id&&overlaps(row,x))
      if(local||outside||uncertainRepeating){row.action='conflict';row.reason=local?'Two Dayleaf sessions overlap.':uncertainRepeating?'The dedicated calendar contains a manually repeating event. Move that event to another calendar before syncing.':'A calendar is busy at this time. Choose another study time.'}
    }
    // If a prior update becomes a conflict, its old interval is still busy.
    for(const row of rows){
      if(!['create','update'].includes(row.action))continue
      if(rows.some(r=>r!==row&&r.action==='conflict'&&r.remote&&r.remote.status!=='cancelled'&&overlaps(row,{start:dateMs(r.remote.start?.dateTime),end:dateMs(r.remote.end?.dateTime)}))){
        row.action='conflict';row.reason='Another calendar event could not be moved safely.'
      }
    }
    return rows
  }
  class CalendarError extends Error {
    constructor(message,status){super(message);this.status=status}
  }
  function client(token,fetcher=fetch){
    if(typeof token!=='string'||token.length<1)throw Error('Authorize Google Calendar first.')
    const request=async(path,method='GET',body,etag)=>{
      const headers={Authorization:'Bearer '+token}
      if(body)headers['Content-Type']='application/json'
      if(etag)headers['If-Match']=etag
      let response
      try{response=await fetcher(API+path,{method,headers,body:body?JSON.stringify(body):undefined,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'})}
      catch{throw new CalendarError('Google Calendar could not be reached. Keep your local plan and check again.',0)}
      if(!response.ok){
        const messages={401:'Your Google permission expired. Reconnect before trying again.',403:'Google did not grant the required calendar access, or this account differs. No further changes were sent.',404:'The Dayleaf calendar or event is no longer available.',409:'The event already exists or changed. Preview again to avoid a duplicate.',410:'This event was removed from Google Calendar.',412:'Google Calendar changed during sync. Preview again so no edits are lost.',429:'Google Calendar is temporarily limiting requests. Try later.'}
        throw new CalendarError(messages[response.status]||'Google Calendar returned an error. Try again later.',response.status)
      }
      return response.status===204?null:response.json()
    }
    const calendarPath=id=>{if(!validCalendarId(id))throw Error('Invalid dedicated calendar ID.');return '/calendars/'+encodeURIComponent(id)}
    const basicFields='accessRole,items(id,etag,status,start,end,transparency,recurrence),nextPageToken'
    const ownedFields='accessRole,items(id,etag,status,summary,description,start,end,reminders,visibility,transparency,extendedProperties,location,recurrence,recurringEventId,attendees(self),attendeesOmitted,conferenceData,attachments(fileId),eventType,colorId,source,locked,privateCopy),nextPageToken'
    async function list(id,b,owner){
      if(!guid(owner))throw Error('Invalid Dayleaf calendar identity.')
      async function scan(fields,ownedOnly){
        const all=[],tokens=new Set()
        let page
        // Whole dedicated calendar: detect events moved to other dates too.
        for(let n=0;n<30;n++){
          const params=new URLSearchParams({maxResults:'250',showDeleted:'true',fields})
          if(ownedOnly)params.set('privateExtendedProperty','dayleafOwner='+owner)
          if(page)params.set('pageToken',page)
          const result=await request(calendarPath(id)+'/events?'+params)
          if(result.accessRole!=='owner'||result.items!==undefined&&!Array.isArray(result.items))throw Error('Google Calendar did not return a complete owner event list.')
          all.push(...(result.items||[]))
          if(!result.nextPageToken)return all
          if(tokens.has(result.nextPageToken))throw Error('Google Calendar returned a repeated page.')
          tokens.add(result.nextPageToken);page=result.nextPageToken
        }
        throw Error('Too many calendar events for a safe preview.')
      }
      // For unrelated entries, fetch times only. Detailed fields are fetched
      // only for this app's own marked events, never private foreign titles.
      const [basic,marked]=await Promise.all([scan(basicFields,false),scan(ownedFields,true)])
      const map=new Map(basic.map(r=>[r.id,r]))
      if(map.size!==basic.length)throw Error('Google Calendar returned repeated events.')
      for(const r of marked){
        if(!owned(r,owner)&&r.status!=='cancelled')continue
        if(!map.has(r.id)||map.get(r.id).etag!==r.etag)throw Error('Calendar changed while reading it. Preview again.')
        if(r.status!=='cancelled')map.set(r.id,r)
      }
      return [...map.values()]
    }
    async function verify(id,owner){
      const r=await request(calendarPath(id)+'?fields=id,description')
      if(r.id!==id||r.description!==ownerDescription(owner))throw Error('This is not the dedicated Dayleaf calendar. Reconnect to the correct calendar.')
      return r
    }
    async function createCalendar(owner,zone){
      if(!guid(owner))throw Error('Invalid Dayleaf calendar identity.')
      const r=await request('/calendars','POST',{summary:'Dayleaf study time',description:ownerDescription(owner),timeZone:zone})
      if(!validCalendarId(r?.id))throw Error('Google may have created a calendar but did not return its ID. Check Google Calendar before retrying.')
      return r.id
    }
    async function busy(ids,b){
      const result=await request('/freeBusy','POST',{timeMin:new Date(b.from).toISOString(),timeMax:new Date(b.to).toISOString(),items:ids.map(id=>({id}))})
      return intervalsFromFreebusy(result,ids)
    }
    async function mutate(id,row,owner){
      const path=calendarPath(id)+'/events'
      if(row.action==='create'){
        if(!owned(row.body,owner)||hasExtra(row.body))throw Error('Refusing to create an event without its Dayleaf identity.')
        const saved=await request(path+'?sendUpdates=none','POST',row.body)
        if(saved?.id!==row.body.id||!owned(saved,owner)||canonical(saved)!==canonical(row.body))throw new CalendarError('Google returned an unexpected event confirmation. The event may be saved; preview again before retrying.',0)
        return saved
      }
      if(!['update','delete'].includes(row.action)||!owned(row.remote,owner)||hasExtra(row.remote)||!row.remote.etag||row.remote.extendedProperties.private.dayleafFingerprint!==await digest(canonical(row.remote)))throw Error('This event cannot safely be changed.')
      const target=path+'/'+encodeURIComponent(row.remote.id)+'?sendUpdates=none'
      if(row.action==='delete')return request(target,'DELETE',null,row.remote.etag)
      if(!owned(row.body,owner)||row.body.id!==row.remote.id||hasExtra(row.body))throw Error('Invalid Dayleaf change.')
      const body={...row.body};delete body.id
      const saved=await request(target,'PATCH',body,row.remote.etag)
      if(saved?.id!==row.body.id||!owned(saved,owner)||canonical(saved)!==canonical(row.body))throw new CalendarError('Google returned an unexpected update confirmation. The event may be saved; preview again.',0)
      return saved
    }
    return {verify,list,createCalendar,busy,mutate}
  }
  async function preview(api,cfg,sessions,zone,prefs,now=Date.now()){
    const horizon=cfg.horizon||90,b=bounds(now,horizon)
    await api.verify(cfg.calendarId,cfg.owner)
    const desired=await desiredEvents(sessions,zone,cfg.owner,{now,horizon,shareTitle:!!cfg.shareTitle,prefs})
    const ids=['primary',...(cfg.extraCalendars||[]).filter(id=>id!==cfg.calendarId&&id!=='primary')]
    const [remote,busy]=await Promise.all([api.list(cfg.calendarId,b,cfg.owner),api.busy([...new Set(ids)],b)])
    return {rows:await compare(desired,remote,cfg.owner,{now,horizon,busy,seen:cfg.seen||[]}),busy,now}
  }
  const signature=rows=>JSON.stringify(rows.map(r=>[r.key,r.action,r.body&&canonical(r.body),r.remote?.etag||'',r.reason||'']).sort((a,b)=>a[0].localeCompare(b[0])))
  async function apply(api,cfg,previewed,fresh,{remove=false,onWrite=()=>{}}={}){
    if(signature(previewed.rows)!==signature(fresh.rows))throw Error('The plan or calendars changed since the preview. Review the newest result before sending.')
    const counts={create:0,update:0,delete:0}
    for(const row of fresh.rows){
      if(!['create','update'].includes(row.action)&&!(remove&&row.action==='delete'))continue
      try{
        await api.mutate(cfg.calendarId,row,cfg.owner);counts[row.action]++
        await onWrite(row)
      }catch(e){
        const reason=e.message||'Unknown error'
        throw new CalendarError(counts.create+' new, '+counts.update+' updated, '+counts.delete+' removed before sync stopped. '+reason+' Preview again before retrying.',e.status)
      }
    }
    return counts
  }
  return {API,SCOPES,ownerDescription,eventId,owned,bounds,isQuiet,reminderAt,digest,canonical,desiredEvents,intervalsFromFreebusy,compare,client,preview,apply,signature,validCalendarId,CalendarError}
})()
if(typeof module!=='undefined')module.exports=CalendarLive

// First-run Google consent is explicit and setup is optional; all normal local
// Dayleaf features continue working if the app has no configured Google client.
const DayleafCalendarUI=(()=>{
  if(typeof document==='undefined')return {}
  const C=CalendarLive, STORAGE='dayleaf-calendar-connection-v1'
  const initial=()=>({clientId:'',owner:'',calendarId:'',createPending:false,shareTitle:false,extraCalendars:[],seen:[],horizon:90})
  function get(){
    try{
      const r=JSON.parse(localStorage.getItem(STORAGE)||'null')||{}
      if(r.owner&&!/^[a-f0-9-]{36}$/.test(r.owner))return initial()
      if(r.calendarId&&!C.validCalendarId(r.calendarId))return initial()
      return {...initial(),...r}
    }catch{return initial()}
  }
  function put(c){localStorage.setItem(STORAGE,JSON.stringify(c));return c}
  let grant=null,scriptLoading=null,working=false,latestBusy=null,busyTimestamp=0
  const connected=()=>!!grant&&grant.expires>Date.now()+10000
  const summary=()=>connected()?(get().calendarId?'Google authorized · Preview before syncing':'Google authorized · Calendar setup needed'):(get().calendarId?'Calendar linked · Reconnect to sync':get().clientId?'Google setup saved · Not connected':'Google not connected')
  const busyIntervals=()=>connected()&&Date.now()-busyTimestamp<5*60000?structuredClone(latestBusy):null
  function requireClient(){
    if(!connected())throw Error('Connect Google Calendar first. Your learning plan is still saved here.')
    return C.client(grant.token)
  }
  function updateSetup(){
    if(working)return toast('Calendar is working. Wait for it to finish.')
    const c=get()
    const bound=!!c.calendarId||c.createPending
    const gisReady=!!window.google?.accounts?.oauth2
    show('Sync with Google', '<div class="gallery-planning-layout gallery-calendar-layout"><aside class="gallery-planning-lead"><span class="kicker">Google Calendar</span><h3>Calendar sync</h3><span class="glossy-sprite glossy-cal glossy-learning-art" aria-hidden="true"><img src="green/glass.png" alt="" decoding="async"></span><p>Review the dates and account before making any changes. Keep a calendar file if you prefer.</p></aside><div class="gallery-planning-controls"><div class="schedule-reminder-summary"><span class="kicker">Connection status</span><h3>'+esc(summary())+'</h3><p class="hint">Your local plan remains available. Nothing is sent until you review and approve the changes.</p></div>'+
      hint('Optional Google connection checks busy times and copies your study sessions to a dedicated private calendar.')+
      hint('Google receives only the study dates, times, length and any chosen title. Source files, lesson text, notes and progress are never sent. The calendar is private by default; no invitations or emails are sent.')+
      (!c.clientId?note('Setup needed: add a Google OAuth web client ID. Enable the Calendar API and register this app’s exact origin in Google Cloud. No secret is needed here.'):
      note(connected()?'Authorized in this tab. Google consent is temporary.':'Not authorized. Connect again after this tab closes or permission expires.'))+
      field('clientId','Google OAuth web client ID',c.clientId, 'maxlength="300" placeholder="…apps.googleusercontent.com" '+(bound?'readonly':''))+
      field('extra','Additional calendar IDs to check (optional)',(c.extraCalendars||[]).join(', '),'maxlength="4000" placeholder="Separate calendar IDs with commas"')+
      select('horizon','Upcoming days to copy',['7','30','90'],String(c.horizon||90))+
      '<label class="check"><input name="shareTitle" type="checkbox" '+(c.shareTitle?'checked':'')+'> Include study titles in Google Calendar (optional)</label>'+
      hint('The primary calendar is checked for busy times, not event names. Manual edits and guests in Google Calendar are protected. Calendar events outside the selected upcoming period stay unchanged.')+
      (c.calendarId?note('A dedicated Dayleaf calendar is linked.'):c.createPending?note('A previous create request has uncertain status. Recover its existing calendar ID first to prevent duplicates.'):hint('A separate study calendar can be created after consent.'))+
      foot(button('close','Close'),submit('Save my setup'))+
      (c.clientId?foot(!connected()?button(gisReady?'calendarAuthorize':'calendarLoadGoogle',gisReady?'Allow Google Calendar':'Get ready to sign in','lock','primary'):button('calendarDisconnect','Disconnect this tab','lock'),
        connected()?button('calendarRevoke','Remove Google access','','text'):'',
        connected()&&c.calendarId?button('calendarReview','Check changes first','schedule','primary'):'',
        connected()&&!c.calendarId&&!c.createPending?button('calendarCreate','Make a Dayleaf calendar','plus','primary'):'',
        connected()&&c.createPending&&!c.calendarId?button('calendarRecover','Find my calendar','schedule','primary'):''):'')+
      foot(data.sessions.length?button('export','Download calendar','download','text'):'',button('calendarSyncPreview','Try without Google'),external('https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid','Google setup guide'))+'</div></div>',
      async fd=>{
        const clientId=String(fd.get('clientId')||'').trim()
        if(!/^[0-9]+-[a-z0-9_-]+\.apps\.googleusercontent\.com$/i.test(clientId))throw Error('Enter a valid Google OAuth web client ID, not a password or secret.')
        if(bound&&clientId!==c.clientId)throw Error('The linked calendar belongs to the original Google app.')
        const extra=String(fd.get('extra')||'').split(',').map(x=>x.trim()).filter(Boolean)
        if(extra.length>10||extra.some(x=>x!=='primary'&&!C.validCalendarId(x)))throw Error('Enter up to ten valid calendar IDs.')
        if(clientId!==c.clientId)grant=null
        put({...c,clientId,owner:c.owner||crypto.randomUUID(),extraCalendars:[...new Set(extra)],shareTitle:fd.has('shareTitle'),horizon:Number(fd.get('horizon'))||90})
        latestBusy=null;updateSetup();toast('Google setup saved on this device')
      },true)
  }
  async function loadGoogle(){
    if(!get().clientId)throw Error('Save a web client ID first.')
    if(window.google?.accounts?.oauth2){updateSetup();return}
    if(!scriptLoading)scriptLoading=new Promise((resolve,reject)=>{
      const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=resolve;s.onerror=()=>reject(Error('Google sign-in could not load. Check your connection or use calendar export.'));document.head.append(s)
    }).finally(()=>{scriptLoading=null})
    await scriptLoading
    if(!window.google?.accounts?.oauth2)throw Error('Google sign-in is not available on this browser.')
    updateSetup()
  }
  function authorize(){
    const c=get(),g=window.google?.accounts?.oauth2
    if(!c.clientId||!g)throw Error('Prepare Google sign-in first.')
    grant=null;latestBusy=null
    const oauth=g.initTokenClient({client_id:c.clientId,scope:C.SCOPES.join(' '),include_granted_scopes:false,
      callback:response=>{
        if(response.error||!response.access_token||!g.hasGrantedAllScopes(response,...C.SCOPES)){grant=null;fail(Error('Google did not grant both required scopes. Your local calendar still works.'));return}
        grant={token:response.access_token,expires:Date.now()+Math.min(3600,Number(response.expires_in)||0)*1000}
        if(modal.open)updateSetup()
        else toast('Google Calendar authorized')
      },
      error_callback:()=>fail(Error('Google authorization was cancelled or unavailable. No events were sent.'))
    })
    oauth.requestAccessToken({prompt:'select_account'})
  }
  function disconnect(){
    grant=null;latestBusy=null;busyTimestamp=0;updateSetup();toast('Google access token cleared. Calendar events remain.')
  }
  function revoke(){
    if(!connected())return disconnect()
    const token=grant.token
    confirmChange('Revoke Google permission?', 'This asks Google to withdraw the Dayleaf authorization. It does not remove your calendar or your study plans.', 'Revoke permission', ()=>new Promise((resolve,reject)=>{
      window.google.accounts.oauth2.revoke(token,response=>{
        if(response?.successful){disconnect();toast('Google permission revoked');resolve()}
        else{grant=null;latestBusy=null;reject(Error('Google did not confirm revocation. The local token was cleared. Check your Google account permissions.'))}
      })
    }),updateSetup)
  }
  function create(){
    if(working)return
    const c=get()
    if(c.calendarId||c.createPending)throw Error('A calendar is already linked or awaiting recovery.')
    const app=requireClient()
    confirmChange('Create your Dayleaf calendar?','Google will create one private secondary calendar named Dayleaf study time. It does not change your primary calendar. No study events are sent yet.','Create calendar',async()=>{
      if(working)return
      if(get().calendarId||get().createPending)throw Error('A previous calendar exists. Recover it first.')
      working=true;put({...c,createPending:true})
      try{
        const calendarId=await app.createCalendar(c.owner,zone())
        put({...c,calendarId,createPending:false})
        await app.verify(calendarId,c.owner)
        toast('Dedicated Google calendar created')
      }finally{working=false;updateSetup()}
    },updateSetup)
  }
  function recover(){
    const c=get(),app=requireClient()
    if(!c.createPending||c.calendarId)throw Error('There is no pending creation.')
    show('Recover the Dayleaf calendar',hint('Look for “Dayleaf study time” in Google Calendar Settings, then copy the Calendar ID under Integrate calendar. Dayleaf checks its original private identity before accepting it. If no calendar exists, confirm that in Google Calendar before clearing the pending setup.')+
      field('calendarId','Existing private Dayleaf calendar ID','','required maxlength="1024"')+
      foot(button('calendarLive','Back'),button('calendarClearPending','No calendar found'),submit('Check calendar ID')),
      async fd=>{
        if(working)return;working=true
        try{const id=String(fd.get('calendarId')).trim();await app.verify(id,c.owner);put({...c,calendarId:id,createPending:false})}
        finally{working=false}
        updateSetup()
      },true)
  }
  function clearPending(){
    const c=get()
    if(!c.createPending||c.calendarId)throw Error('No pending calendar.')
    confirmChange('Clear pending calendar setup?', 'Only continue if you have checked Google Calendar and confirmed that no calendar was created. Otherwise recover its ID first to avoid a second calendar.', 'Clear pending setup', ()=>{put({...c,createPending:false});updateSetup()},recover)
  }
  function describe(r){return r.action==='delete'?'Remove outdated event':r.action==='conflict'?'Needs your attention':r.action==='create'?'Create event':r.action==='update'?'Update event':'Already matches'}
  async function review(){
    if(working)return
    const c=get(),api=requireClient(),revision=data.revision
    if(!c.calendarId)throw Error('Create or recover the dedicated calendar first.')
    working=true
    try{
      const p=await C.preview(api,c,data.sessions,zone(),studyPrefs())
      latestBusy=p.busy;busyTimestamp=Date.now()
      const n=act=>p.rows.filter(r=>r.action===act).length
      show('Review Google Calendar changes',note('Live availability and the dedicated Dayleaf calendar were checked. Nothing has been written yet.')+
        note(n('create')+' new · '+n('update')+' updates · '+n('unchanged')+' already match · '+n('delete')+' outdated · '+n('conflict')+' need attention')+
        hint('Conflicts are skipped. Dayleaf will not overwrite edits made in Google Calendar or delete other events. The next '+c.horizon+' days are included.')+
        p.rows.map(r=>'<div class="agenda"><span><strong>'+esc(r.title)+'</strong><small>'+esc(P.wall(r.start,zone()).replace('T',' ').slice(0,16))+' · '+describe(r)+'</small>'+(r.reason?hint(esc(r.reason)):'')+'</span></div>').join('')+
        (n('delete')?'<label class="check"><input type="checkbox" name="remove"> Also remove these '+n('delete')+' outdated events from the dedicated Dayleaf calendar</label>':'')+
        foot(button('calendarLive','Back'),n('create')+n('update')+n('delete')?submit('Send to Google Calendar','check'):button('close','Done')),
        async fd=>{
          if(working)return
          if(data.revision!==revision||JSON.stringify(get())!==JSON.stringify(c))throw Error('The plan or sync setup changed. Open a new preview.')
          working=true
          try{
            const fresh=await C.preview(requireClient(),c,data.sessions,zone(),studyPrefs())
            if(data.revision!==revision)throw Error('Your study plan changed during the preview. Try again.')
            const result=await C.apply(api,c,p,fresh,{remove:fd.has('remove'),onWrite:row=>{
              if(row.body?.id){const current=get();put({...current,seen:[...new Set([...current.seen,row.body.id])].slice(-7500)})}
            }})
            // Remember existing owned IDs as well, so a future manual delete is not silently undone.
            const current=get();put({...current,seen:[...new Set([...current.seen,...fresh.rows.filter(r=>r.remote&&C.owned(r.remote,c.owner)).map(r=>r.remote.id)])].slice(-7500)})
            const msg=result.create+' new, '+result.update+' updated, '+result.delete+' removed. Conflicts were left alone.'
            show('Google Calendar sync finished',note(esc(msg))+foot(button('calendarLive','Calendar settings'),button('close','Done','check','primary')))
          }finally{working=false}
        },true)
    }finally{working=false}
  }
  Object.assign(actions,{calendarLive:updateSetup,calendarLoadGoogle:loadGoogle,calendarAuthorize:authorize,calendarDisconnect:disconnect,calendarRevoke:revoke,calendarCreate:create,calendarRecover:recover,calendarClearPending:clearPending,calendarReview:review})
  return {busyIntervals,summary}
})()
