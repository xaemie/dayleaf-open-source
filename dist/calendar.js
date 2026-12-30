// All user-facing dates are civil dates in the chosen IANA time zone.
// UTC arithmetic here advances day labels independently of the host time zone.
const Planner = (() => {
  const cache = new Map()
  const D = 86400000
  const dayNames = ['SU','MO','TU','WE','TH','FR','SA']
  function formatter(zone) {
    if (!cache.has(zone)) cache.set(zone, new Intl.DateTimeFormat('en-CA',{
      timeZone:zone, year:'numeric',month:'2-digit',day:'2-digit',
      hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
    }))
    return cache.get(zone)
  }
  function wall(ms,zone){
    const x = {}
    for(const p of formatter(zone).formatToParts(ms)) x[p.type]=p.value
    return x.year+'-'+x.month+'-'+x.day+'T'+x.hour+':'+x.minute+':'+x.second
  }
  const today = (zone,now=Date.now())=>wall(now,zone).slice(0,10)
  const stamp = date=> Date.parse(date+'T00:00:00Z')
  const isDate = date=>/^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(stamp(date)) && date===new Date(stamp(date)).toISOString().slice(0,10)
  const plus = (date,n)=>new Date(stamp(date)+n*D).toISOString().slice(0,10)
  const weekDay = date=>new Date(stamp(date)).getUTCDay()
  const dateLabel=(date,opts={weekday:'long',month:'long',day:'numeric',year:'numeric'})=> new Date(stamp(date)).toLocaleDateString('en-US',{timeZone:'UTC',...opts})
  const pretty = date=>dateLabel(date,{month:'short',day:'numeric',year:'numeric'})
  const offset = (ms,z)=>Date.parse(wall(ms,z)+'Z')-Math.floor(ms/1000)*1000
  const compact = s=>s.replace(/[-:]/g,'')
  const utc = ms=>compact(new Date(ms).toISOString().slice(0,19))+'Z'
  function instant(date,time,zone){
    const wanted = date+'T'+time+':00', raw = Date.parse(wanted+'Z')
    // For an autumn overlap choose the earlier instant. A missing hour is invalid.
    const guesses = [...new Set([raw-offset(raw-D,zone),raw-offset(raw+D,zone)])].sort((a,b)=>a-b)
    return guesses.find(ms=>wall(ms,zone)===wanted) ?? null
  }
  function baseOccurs(s,date) {
    return !s.days.length ? date===s.date : date>=s.date && date<=s.until && s.days.includes(weekDay(date))
  }
  function occurs(s,date){return baseOccurs(s,date) && !(s.excludedDates||[]).includes(date)}
  function dates(s,includeExcluded=false) {
    if(!isDate(s.date) || !isDate(s.until) || s.until<s.date || (stamp(s.until)-stamp(s.date))>366*D)
      throw Error('Choose a valid date range of up to one year.')
    const days=[]
    for(let d=s.date;d<=s.until;d=plus(d,1)) if((includeExcluded?baseOccurs:occurs)(s,d)) days.push(d)
    return days
  }
  function check(s,zone){
    if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.time) || !Number.isInteger(s.minutes) || s.minutes<1 || s.minutes>240) throw Error('Choose a time and a length between 1 and 240 minutes.')
    if(!Array.isArray(s.days)||!s.days.every(d=>Number.isInteger(d)&&d>=0&&d<=6))throw Error('Pick valid weekdays.')
    if(s.excludedDates!==undefined && (!Array.isArray(s.excludedDates)||!s.excludedDates.every(d=>isDate(d)&&baseOccurs(s,d))))throw Error("Invalid omitted session dates.")
    const all=dates(s,true)
    if(!all.length) throw Error('Choose a weekday that falls within your dates.')
    for(const date of all) if(instant(date,s.time,zone)===null) throw Error('The clock skips '+s.time+' on '+date+'. Choose a different time.')
    return dates(s)
  }
  function conflict(records, drafts,zone){
    const intervals=[]
    for(const s of [...records,...drafts]){
      for(const date of dates(s)){
        const start=instant(date,s.time,zone)
        if(start!==null) intervals.push({s,start,end:start+s.minutes*60000,date})
      }
    }
    intervals.sort((a,b)=>a.start-b.start)
    let active=[]
    for(const item of intervals) {
      active=active.filter(a=>a.end>item.start)
      const other=active.find(a=>drafts.includes(a.s)||drafts.includes(item.s))
      if(other) return [other,item]
      active.push(item)
    }
    return null
  }
  const esc = s=>String(s).replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,c=>'\\'+c)
  function fold(line){
    // RFC 5545 counts bytes, including the continuation space.
    const encoder=new TextEncoder()
    let n=0, out=''
    for(const char of line) {
      const size=encoder.encode(char).length
      if(n+size>75){out+='\r\n ';n=1}
      n+=size
      out+=char
    }
    return out
  }
  function zoneOffset(ms){
    const minutes=Math.abs(ms)/60000
    return (ms<0?'-':'+')+String(Math.floor(minutes/60)).padStart(2,'0')+String(minutes%60).padStart(2,'0')
  }
  function timezone(zone,first,last){
    if(!/^[A-Za-z0-9_+\-/]+$/.test(zone)) throw Error('Unknown time zone.')
    // Describe each offset change for the finite life of the exported series.
    let prev=stamp(first)-370*D, old=offset(prev,zone)
    const transitions=[]
    for(let to=prev+7*D;to<=stamp(last)+375*D;to+=7*D){
      const next=offset(to,zone)
      if(old!==next) {
        let a=prev,b=to
        while(b-a>1000){
          const mid=a+Math.floor((b-a)/2000)*1000
          if(offset(mid,zone)===old) a=mid
          else b=mid
        }
        transitions.push({ms:b,from:old,to:next,kind:next>old?'DAYLIGHT':'STANDARD'})
      }
      old=next
      prev=to
    }
    const start=stamp(first)-371*D, initial=offset(start,zone)
    transitions.unshift({ms:start,from:initial,to:initial,kind:transitions[0]?.kind==='STANDARD'?'DAYLIGHT':'STANDARD'})
    const result=['BEGIN:VTIMEZONE','TZID:'+zone]
    for(const t of transitions)result.push('BEGIN:'+t.kind,'DTSTART:'+utc(t.ms+t.from).slice(0,-1),'TZOFFSETFROM:'+zoneOffset(t.from),'TZOFFSETTO:'+zoneOffset(t.to),'END:'+t.kind)
    result.push('END:VTIMEZONE')
    return result
  }
  function details(s,opts,date) {
    const jump=opts.base && /^https?:\/\//.test(opts.base)?opts.base.split(/[?#]/)[0]+'#session/'+s.id+(date?'/'+date:''):''
    const dated=date && opts.includeLink ? (opts.outputs||[]).filter(o=>o.session===s.id&&o.day===date&&o.link).map(o=>o.link) : []
    const links=[...new Set([...dated,s.link].filter(Boolean))]
    const text=[s.path+' · '+s.goal,s.formats.map(f=>({audio:'Audio Overview',graphic:'Infographic',video:'Video Overview',mindmap:'Mind Map',slides:'Slide Deck'})[f]).join(' + '),
      jump?'Open in Dayleaf (same browser)\n'+jump:'Open Dayleaf on the device where you created this plan.',
      opts.includeLink && links.length ? 'Lesson\n'+links.join('\n') : 'NotebookLM\nhttps://notebooklm.google.com/']
    return opts.privateTitle?{summary:'Study time',description:jump?'Open Dayleaf\n'+jump:'Open Dayleaf on your device.'}:{summary:s.title+' · Dayleaf',description:text.join('\n\n')}
  }
  function alarmAllowed(departure,minutes,zone,opts={}) {
    if(![5,10,15,30].includes(Number(minutes)))return false
    // Imported alerts are best-effort: respect the learner's quiet hours by
    // omitting alarms whose trigger is in that period.
    const start=opts.quietStart,end=opts.quietEnd
    if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(start||'')||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end||''))return true
    const time=wall(departure-Number(minutes)*60000,zone).slice(11,16)
    return !(start>end?time>=start||time<end:start<end&&time>=start&&time<end)
  }
  function ics(records,zone,opts={}) {
    if(!records.length)throw Error('Select at least one session.')
    const rows=records.map(s=>({s,dates:check(s,zone)})).filter(row=>row.dates.length)
    if(!rows.length)throw Error("There are no remaining dates to export.")
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Dayleaf//Study Planner 1.0//EN','CALSCALE:GREGORIAN']
    if(rows.some(row=>row.s.days.length)){
      const sorted=rows.flatMap(r=>r.dates).sort()
      lines.push(...timezone(zone,sorted[0],sorted.at(-1)))
    }
    for(const {s,dates:dd} of rows){
      // Override just the dates with their own saved lesson links.
      const exceptions=s.days.length && opts.includeLink
        ? dd.filter(d=>(opts.outputs||[]).some(o=>o.session===s.id&&o.day===d&&o.link&&o.link!==s.link)) : []
      for(const exception of [null,...exceptions]){
        const day=exception||dates(s,true)[0]
        const info=details(s,opts,s.days.length?exception:day)
        lines.push('BEGIN:VEVENT','UID:'+esc(s.id)+'@dayleaf.local','DTSTAMP:'+utc(opts.now??Date.now()),'SEQUENCE:'+(Number(s.sequence)||0))
        if(s.days.length){
          const when=';TZID='+zone+':'+compact(day+'T'+s.time)+'00'
          lines.push('DTSTART'+when)
          lines.push(exception?'RECURRENCE-ID'+when:'RRULE:FREQ=WEEKLY;WKST=MO;BYDAY='+s.days.map(d=>dayNames[d]).join(',')+';COUNT='+dates(s,true).length)
          if(!exception&&s.excludedDates?.length)lines.push('EXDATE;TZID='+zone+':'+s.excludedDates.map(d=>compact(d+'T'+s.time)+'00').join(','))
        }else lines.push('DTSTART:'+utc(instant(day,s.time,zone)))
        lines.push('DURATION:PT'+s.minutes+'M','CLASS:PRIVATE','SUMMARY:'+esc(info.summary),'DESCRIPTION:'+esc(info.description))
        if(opts.reminder && (exception?[exception]:dd).every(date=>alarmAllowed(instant(date,s.time,zone),opts.reminder,zone,opts))) lines.push('BEGIN:VALARM','TRIGGER:-PT'+Number(opts.reminder)+'M','ACTION:DISPLAY','DESCRIPTION:Dayleaf study session','END:VALARM')
        lines.push('END:VEVENT')
      }
    }
    lines.push('END:VCALENDAR')
    return lines.map(fold).join('\r\n')+'\r\n'
  }
  function google(s,day,zone,opts={}) {
    const start=instant(day,s.time,zone)
    if(start===null||!occurs(s,day))throw Error('Choose a scheduled day.')
    const info=details(s,opts,day)
    const q=new URLSearchParams({action:'TEMPLATE',text:info.summary,dates:utc(start)+'/'+utc(start+s.minutes*60000),stz:zone,etz:zone,details:info.description})
    return 'https://calendar.google.com/calendar/r/eventedit?'+q
  }
  return {today,wall,isDate,pretty,weekDay,plus,stamp,dateLabel,instant,check,occurs,dates,conflict,ics,google,alarmAllowed}
})()
if(typeof module!=='undefined')module.exports=Planner
