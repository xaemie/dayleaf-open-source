// The document and any large blobs change in the same IndexedDB transaction.
const Shelf=(()=>{
  let db
  const empty=()=>({version:1,revision:0,profile:null,materials:[],sessions:[],outputs:[],done:[]})
  const request=req=>new Promise((resolve,reject)=>{
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
  async function open(){
    const req=indexedDB.open('dayleaf-study',1)
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('data')
      req.result.createObjectStore('files')
    }
    db=await request(req)
    db.onversionchange=()=>db.close()
    return (await request(db.transaction('data').objectStore('data').get('shelf'))) || empty()
  }
  const file=id=>request(db.transaction('files').objectStore('files').get(id))
  function save(next,files=[],remove=[],reset=false){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['data','files'],'readwrite')
      const data=tx.objectStore('data'), media=tx.objectStore('files')
      let problem
      const req=data.get('shelf')
      req.onsuccess=()=>{
        if((req.result?.revision||0)!==next.revision){
          problem=Error('Another tab changed your library. Reload this tab first.')
          tx.abort()
          return
        }
        next.revision++
        if(reset) media.clear()
        for(const id of remove)media.delete(id)
        for(const [id,blob] of files)media.put(blob,id)
        data.put(next,'shelf')
      }
      tx.oncomplete=()=>resolve(next)
      tx.onabort=()=>reject(problem || Error('Could not save. Check available browser storage and try again.'))
    })
  }
  function safeLink(url){
    try{
      const u=new URL(url)
      return ['http:','https:'].includes(u.protocol) && !u.username && !u.password && url.length<=2048 && !/[\u0000-\u001f]/.test(url) ? u.href:''
    }catch{return ''}
  }
  const guid=s=>typeof s==='string'&&/^[0-9a-f-]{36}$/.test(s)
  function validate(state) {
    const D=Dayleaf,P=Planner
    const ok=test=>{if(!test)throw Error('This is not a valid Dayleaf backup.')}
    const plain=x=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype
    // Extra v0.2 fields are additive, but untrusted backup data must remain inert.
    function safeTree(x,depth=0){
      ok(depth<45)
      if(x==null||typeof x==='boolean')return
      if(typeof x==='string'){ok(x.length<=2000000);return}
      if(typeof x==='number'){ok(Number.isFinite(x));return}
      if(Array.isArray(x)){ok(x.length<=100000);x.forEach(v=>safeTree(v,depth+1));return}
      ok(plain(x));for(const [k,v] of Object.entries(x)){ok(!['__proto__','constructor','prototype'].includes(k)&&k.length<=300);safeTree(v,depth+1)}
    }
    safeTree(state)
    const str=(s,n)=>typeof s==='string'&&s.length<=n
    const choice=(obj,key)=>typeof key==='string'&&Object.hasOwn(obj,key)
    ok(state?.version===1 && ['materials','sessions','done','outputs'].every(key=>Array.isArray(state[key])))
    const p=state.profile
    if(p) {
      ok(p.quizSkipped===undefined||typeof p.quizSkipped==='boolean')
      ok(Array.isArray(p.answers)&&(p.quizSkipped===true?p.answers.length===0:D.personality(p.answers)>=0)&&Number.isInteger(p.type)&&D.types[p.type])
      ok(str(p.language,42)&&str(p.context,80)&&str(p.zone,90)&&/^[A-Za-z_0-9+/-]+$/.test(p.zone)&&str(p.name,48))
      ok(D.paths.includes(p.path)&&D.levels.includes(p.level)&&D.ageBands.includes(p.age)&&D.stages.includes(p.stage)&&D.styles.includes(p.tone))
      P.today(p.zone)
    } else ok(state.sessions.length===0)
    const ids=new Set()
    for (const rec of [...state.sessions,...state.materials,...state.outputs]) {
      ok(guid(rec.id)&&!ids.has(rec.id)&&str(rec.title,280)&&rec.title.trim().length>0)
      ids.add(rec.id)
      ok(!rec.demo && (!rec.link||str(rec.link,2048)&&safeLink(rec.link)))
      if(rec.file)ok(str(rec.mime,160)&&str(rec.filename,300)&&Number.isSafeInteger(rec.bytes)&&rec.bytes>=0)
    }
    for(const m of state.materials) ok(choice(D.kinds,m.kind)&&str(m.body,2000000)&&str(m.focus,96)&&(m.body||m.file||m.link))
    for(const m of state.materials){
      if(m.tags!==undefined)ok(Array.isArray(m.tags)&&m.tags.length<=200&&m.tags.every(t=>str(t,200)))
      if(m.passages!==undefined){ok(Array.isArray(m.passages)&&m.passages.length<=500&&m.passages.every(p=>plain(p)&&str(p.text,16000)&&str(p.location,300)))
        for(const p of m.passages){
          if(p.kind!==undefined)ok(['transcript','visual'].includes(p.kind))
          if(p.origin!==undefined)ok(['imported','local speech model'].includes(p.origin))
          if(p.start!==undefined)ok(typeof p.start==='number'&&p.start>=0&&p.start<=86400)
          if(p.end!==undefined)ok(typeof p.end==='number'&&p.start!==undefined&&p.end>p.start&&p.end<=86400)
          if(p.kind==='visual')ok(p.start!==undefined)
        }
      }
      if(m.mediaInfo!==undefined){const v=m.mediaInfo;ok(plain(v)&&['audio','video'].includes(v.kind)&&(v.duration===null||typeof v.duration==='number'&&v.duration>0)&&Number.isInteger(v.width)&&v.width>=0&&v.width<=65536&&Number.isInteger(v.height)&&v.height>=0&&v.height<=65536)}
      if(m.transcriptInfo!==undefined){const t=m.transcriptInfo;ok(plain(t)&&str(t.filename,300)&&typeof t.timed==='boolean'&&Number.isInteger(t.passages)&&t.passages>=1&&t.passages<=500&&str(t.updatedAt,100)&&(t.origin===undefined||['imported','local speech model'].includes(t.origin)))}
      for(const key of ['author','subject','folder','collection','difficulty','fingerprint','extraction','extractionMessage','importedAt'])if(m[key]!==undefined)ok(str(m[key],500))
    }
    for(const item of [...state.materials,...state.outputs])if(item.resume!==undefined)ok(plain(item.resume))
    if(state.learner!==undefined){const l=state.learner;ok(plain(l)&&plain(l.checkins)&&Array.isArray(l.quizzes)&&Array.isArray(l.feedback)&&plain(l.adaptations))}
    if(state.review!==undefined){const r=state.review;ok(plain(r)&&Array.isArray(r.cards)&&Array.isArray(r.attempts)&&Array.isArray(r.activities))
      for(const c of r.cards){ok(plain(c)&&str(c.id,80)&&str(c.question,12000)&&str(c.answer,12000)&&str(c.concept,300)&&P.isDate(c.due)&&['flashcard','short-answer','multiple-choice','exercise'].includes(c.type)&&Array.isArray(c.options)&&c.options.every(v=>str(v,12000)))}
      for(const a of [...r.attempts,...r.activities])ok(plain(a)&&P.isDate(a.day))
    }
    for(const k of ['planPrefs','lessonPrefs','lessonJobs','settings','connectionNotes'])if(state[k]!==undefined)ok(plain(state[k]))
    for(const k of ['planChanges','localCalendarPreview','dismissedConnections'])if(state[k]!==undefined)ok(Array.isArray(state[k]))
    if(state.connectionLabels!==undefined){ok(plain(state.connectionLabels));for(const [k,v] of Object.entries(state.connectionLabels)){const parts=k.split('/');ok(parts.length===2&&parts.every(guid)&&['agreement','difference','complementary','related'].includes(v))}}
    // Chat history is private backup content; a restored file cannot grant permission
    // for text to be sent to the receiving device's optional loopback model.
    if(state.askLocalModel!==undefined){const c=state.askLocalModel;ok(plain(c)&&typeof c.enabled==='boolean'&&str(c.model,100)&&(!c.model||/^[-a-zA-Z0-9_.:/]+$/.test(c.model)))}
    if(state.askChats!==undefined){const c=state.askChats;ok(Array.isArray(c)&&c.length<=100);const chatIds=new Set()
      for(const chat of c){ok(plain(chat)&&guid(chat.id)&&!chatIds.has(chat.id)&&str(chat.title,90)&&Array.isArray(chat.sourceIds)&&chat.sourceIds.every(guid)&&Array.isArray(chat.messages)&&chat.messages.length<=101);chatIds.add(chat.id)
        for(const m of chat.messages){ok(plain(m)&&['user','assistant'].includes(m.role)&&str(m.text,2000000)&&Array.isArray(m.sourceIds)&&m.sourceIds.every(guid));if(m.refs!==undefined)ok(Array.isArray(m.refs)&&m.refs.every(r=>plain(r)&&guid(r.id)&&str(r.title,280)&&str(r.location,300)&&str(r.text,16000)&&Number.isInteger(r.index)&&r.index>=0))}
      }
    }
    const materials=new Set(state.materials.map(m=>m.id))
    for(const s of state.sessions){
      ok(D.paths.includes(s.path)&&choice(D.goals,s.goal)&&str(s.focus,180)&&Array.isArray(s.formats)&&s.formats.length>0&&s.formats.every(f=>choice(D.formats,f)))
      ok(Array.isArray(s.sourceIds)&&s.sourceIds.length>0&&s.sourceIds.every(id=>materials.has(id)))
      if(s.excludedDates!==undefined)ok(Array.isArray(s.excludedDates)&&s.excludedDates.every(P.isDate))
      P.check(s,p.zone)
    }
    for(const o of state.outputs) ok(choice(D.formats,o.format)&&P.isDate(o.day)&&state.sessions.some(s=>s.id===o.session)&&(o.file||o.link))
    for(const d of state.done) ok(str(d,48)&&guid(d.slice(0,36))&&P.isDate(d.slice(37)))
  }
  const assets=state=>[...state.materials,...state.outputs].filter(m=>m.file)
  async function backup(state,getFile=file){
    const header=new TextEncoder().encode(JSON.stringify(state))
    if(header.length>128*1024*1024) throw Error('Too much note text for a single backup. Save long notes as text files first.')
    const size=new DataView(new ArrayBuffer(4))
    size.setUint32(0,header.length)
    const parts=['DAYLEAF1',size,header]
    for(const item of assets(state)) {
      const blob=await getFile(item.id)
      if(!blob || blob.size!==item.bytes) throw Error('Missing file. Reload this page and try again.')
      parts.push(blob)
    }
    return new Blob(parts,{type:'application/octet-stream'})
  }
  async function readBackup(blob){
    if(await blob.slice(0,8).text()!=='DAYLEAF1')throw Error('Choose a Dayleaf backup.')
    const len=new DataView(await blob.slice(8,12).arrayBuffer()).getUint32(0)
    if(len>128*1024*1024||len>blob.size-12)throw Error('Invalid or oversized backup header.')
    let pos=12+len
    const state=JSON.parse(await blob.slice(12,pos).text())
    validate(state)
    if(state.askLocalModel)state.askLocalModel.enabled=false
    const files=assets(state).map(item=>{
      const data=blob.slice(pos,pos+item.bytes,item.mime)
      pos+=item.bytes
      return [item.id,data]
    })
    if(pos!==blob.size)throw Error('The backup is incomplete.')
    return {state,files}
  }
  return {empty,open,file,save,safeLink,backup,readBackup,validate}
})()
if(typeof module!=='undefined')module.exports=Shelf
