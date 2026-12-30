/* Optional end-to-end encrypted, progress-only sync. No external provider or source-file upload. */
const SyncProgress=(()=>{
  const path='./api/dayleaf-sync', MAX=800000, MAX_RECORDS=6000
  const secretPattern=/^[A-Za-z0-9_-]{43}$/, idPattern=/^[A-Za-z0-9-]{1,85}$/, datePattern=/^\d{4}-\d{2}-\d{2}$/
  const clone=v=>structuredClone(v)
  const canon=value=>Array.isArray(value)?'['+value.map(canon).join(',')+']':value!==null&&typeof value==='object'?'{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canon(value[k])).join(',')+'}':JSON.stringify(value)
  const equal=(a,b)=>canon(a)===canon(b)
  const validDate=v=>typeof v==='string'&&datePattern.test(v)&&(()=>{try{return new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v}catch{return false}})()
  const uuid=v=>typeof v==='string'&&/^[0-9a-f-]{36}$/.test(v)
  const n=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max
  const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>keys.includes(k))
  const keys={
    position:['seconds','speed','passage','page'],
    card:['due','step','lastCorrect','lastConfidence','lastAttempt'],
    attempt:['cardId','day','correct','confidence','minutes','graded'],
    activity:['day','minutes']
  }
  function select(obj,allowed){const x={};for(const k of allowed)if(obj&&Object.hasOwn(obj,k)&&obj[k]!==undefined)x[k]=obj[k];return x}
  function parts(key){
    if(typeof key!=='string'||key.length>160)return []
    const a=key.split('/')
    if(a[0]==='done'&&a.length===3&&uuid(a[1])&&validDate(a[2]))return a
    if(a[0]==='position'&&a.length===3&&['materials','outputs'].includes(a[1])&&uuid(a[2]))return a
    if(['card','attempt','activity'].includes(a[0])&&a.length===2&&idPattern.test(a[1]))return a
    return []
  }
  function validValue(key,v){
    const [type]=parts(key)
    if(!type)return false
    if(v===null)return true // tombstone
    if(type==='done')return v===true
    if(!exact(v,keys[type]))return false
    if(type==='position')return Object.keys(v).length>0&&Object.entries(v).every(([k,x])=>k==='speed'?n(x,.25,4):n(x,0,k==='seconds'?31536000:1000000)&&(k==='seconds'||Number.isInteger(x)))
    if(type==='card')return validDate(v.due)&&Number.isInteger(v.step)&&n(v.step,0,3)&&(!('lastCorrect'in v)||typeof v.lastCorrect==='boolean')&&(!('lastConfidence'in v)||['low','medium','high'].includes(v.lastConfidence))&&(!('lastAttempt'in v)||validDate(v.lastAttempt))
    if(type==='attempt')return typeof v.cardId==='string'&&idPattern.test(v.cardId)&&validDate(v.day)&&typeof v.correct==='boolean'&&['low','medium','high'].includes(v.confidence)&&n(v.minutes,0,240)&&(!('graded'in v)||typeof v.graded==='boolean')
    if(type==='activity')return validDate(v.day)&&n(v.minutes,0,240)
    return false
  }
  function blank(){return {version:1,entries:{}}}
  function validate(doc){
    if(!doc||doc.version!==1||!exact(doc,['version','entries'])||!doc.entries||Array.isArray(doc.entries)||typeof doc.entries!=='object'||Object.keys(doc.entries).length>MAX_RECORDS)throw Error('This encrypted progress file is invalid or too large.')
    for(const [key,rec] of Object.entries(doc.entries)){
      if(!exact(rec,['clock','device','value'])||!Number.isSafeInteger(rec.clock)||rec.clock<1||!uuid(rec.device)||!validValue(key,rec.value))throw Error('Invalid encrypted progress record.')
    }
    if(new TextEncoder().encode(canon(doc)).byteLength>MAX)throw Error('Sync mailbox is full. Export a backup and start a new pair.')
    return doc
  }
  const maxClock=doc=>Object.values(doc.entries).reduce((m,r)=>Math.max(m,r.clock),0)
  function merge(a,b){
    validate(a);validate(b);const result=clone(a);let conflicts=0
    for(const [key,r]of Object.entries(b.entries)){
      const local=result.entries[key]
      if(local&&!equal(local.value,r.value)&&local.device!==r.device)conflicts++
      if(!local||r.clock>local.clock||(r.clock===local.clock&&(r.device>local.device||(r.device===local.device&&canon(r.value)>canon(local.value)))))result.entries[key]=clone(r)
    }
    validate(result);return {doc:result,conflicts}
  }
  function project(d){
    const x={}
    const put=(k,v)=>{if(validValue(k,v))x[k]=v}
    for(const key of d.done||[])put('done/'+key,true)
    for(const kind of ['materials','outputs'])for(const item of d[kind]||[]){
      put('position/'+kind+'/'+item.id,select(item.resume,keys.position))
    }
    for(const c of d.review?.cards||[])put('card/'+c.id,select(c,keys.card))
    for(const a of d.review?.attempts||[])put('attempt/'+a.id,select(a,keys.attempt))
    for(const a of d.review?.activities||[])put('activity/'+a.id,select(a,keys.activity))
    return x
  }
  function capture(doc,previous,current,device,first=false){
    validate(doc);let clock=maxClock(doc);const result=clone(doc)
    if(!uuid(device))throw Error('Invalid device identity.')
    for(const key of new Set([...Object.keys(previous||{}),...Object.keys(current)])){
      const has=Object.hasOwn(current,key),had=Object.hasOwn(previous||{},key)
      // New devices accept already synced records, including tombstones.
      if(first&&Object.hasOwn(doc.entries,key))continue
      if(!had&&!has||had&&has&&equal(previous[key],current[key]))continue
      const value=has?clone(current[key]):null
      if(result.entries[key]&&equal(result.entries[key].value,value))continue
      result.entries[key]={clock:++clock,device,value}
    }
    return validate(result)
  }
  function apply(d,doc){
    validate(doc);const result=clone(d)
    const cards=new Map((result.review?.cards||[]).map(c=>[c.id,c]))
    const sessions=new Set((result.sessions||[]).map(s=>s.id))
    const done=new Set(result.done||[])
    let pending=0
    for(const [key,rec]of Object.entries(doc.entries)){
      const [type,id,extra]=parts(key),v=rec.value
      if(type==='done'){
        const k=id+'/'+extra
        if(v===null)done.delete(k)
        else if(sessions.has(id))done.add(k)
        else pending++
      }
      if(type==='position'){
        const item=(result[id]||[]).find(x=>x.id===extra)
        if(!item){if(v!==null)pending++;continue}
        if(item.resume||v!==null){
          const next={...(item.resume||{})};for(const k of keys.position)delete next[k]
          if(v!==null)Object.assign(next,v)
          if(Object.keys(next).length)item.resume=next;else delete item.resume
        }
      }
      if(type==='card'){
        const item=cards.get(id)
        if(!item){if(v!==null)pending++;continue}
        // A deleted scheduling record resets only progress, not private card content.
        if(v===null){delete item.lastCorrect;delete item.lastConfidence;delete item.lastAttempt;item.step=0;item.due=item.created||item.due}
        else{for(const k of keys.card)delete item[k];Object.assign(item,v)}
      }
      if(type==='attempt'){
        const old=result.review?.attempts?.find(a=>a.id===id)
        if(v===null){if(old)result.review.attempts=result.review.attempts.filter(a=>a.id!==id);continue}
        const card=cards.get(v.cardId)
        if(!card){pending++;continue}
        if(old){Object.assign(old,v);continue}
        result.review.attempts.push({id,...v,sourceId:card.sourceId,sourceTitle:card.sourceTitle,concept:card.concept,quote:card.quote,location:card.location,kind:card.type,graded:typeof v.graded==='boolean'?v.graded:card.type!=='exercise',response:''})
      }
      if(type==='activity'){
        result.review=result.review||{cards:[],attempts:[],activities:[]}
        const old=result.review.activities.find(a=>a.id===id)
        if(v===null){result.review.activities=result.review.activities.filter(a=>a.id!==id);continue}
        if(old)Object.assign(old,v)
        else result.review.activities.push({id,...v,title:'Learning activity (synced)',outcome:''})
      }
    }
    result.done=[...done]
    if(result.review?.attempts)result.review.attempts.sort((a,b)=>{
      const ar=doc.entries['attempt/'+a.id],br=doc.entries['attempt/'+b.id]
      return a.day.localeCompare(b.day)||(ar?.clock||0)-(br?.clock||0)||String(ar?.device||'').localeCompare(String(br?.device||''))||a.id.localeCompare(b.id)
    })
    return {result,pending}
  }
  const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_')}
  const unb64=text=>Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-text.length%4)%4)),c=>c.charCodeAt(0))
  function secure(){if(!globalThis.crypto?.subtle)throw Error('Encrypted sync needs HTTPS or a secure localhost connection.')}
  const code=()=>{secure();return b64(crypto.getRandomValues(new Uint8Array(32)))}
  async function credentials(secret){
    secure()
    if(typeof secret!=='string'||!secretPattern.test(secret)||b64(unb64(secret))!==secret)throw Error('Enter the complete pairing code.')
    const enc=new TextEncoder(),hash=label=>crypto.subtle.digest('SHA-256',enc.encode('dayleaf-sync-1:'+label+':'+secret))
    return {auth:b64(new Uint8Array(await hash('mailbox'))),key:await crypto.subtle.importKey('raw',await hash('encrypt'),{name:'AES-GCM'},false,['encrypt','decrypt'])}
  }
  const additionalData=new TextEncoder().encode('Dayleaf private sync v1')
  async function seal(doc,key){
    validate(doc);const iv=crypto.getRandomValues(new Uint8Array(12)), plaintext=new TextEncoder().encode(canon(doc))
    return {iv:b64(iv),ciphertext:b64(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,plaintext)))}
  }
  async function open(box,key){
    try{
      if(!exact(box,['iv','ciphertext'])||typeof box.iv!=='string'||box.iv.length!==16||typeof box.ciphertext!=='string'||box.ciphertext.length>1100000)throw Error('invalid')
      const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(box.iv),additionalData},key,unb64(box.ciphertext))
      return validate(JSON.parse(new TextDecoder().decode(plain)))
    }catch{throw Error('Could not unlock encrypted progress. Check the pairing code or restore a backup.')}
  }
  async function request(auth,{base=path,method='GET',body,fetcher=globalThis.fetch}={}){
    const headers={Accept:'application/json'}
    if(auth)headers.Authorization='Bearer '+auth
    if(body)headers['Content-Type']='application/json'
    let r
    try{r=await fetcher(base,{method,headers,body:body?JSON.stringify(body):undefined,cache:'no-store',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(15000)})}
    catch{throw Error('Sync service not reachable. Your progress stays on this device.')}
    let payload
    try{payload=await r.json()}catch{throw Error('This copy of Dayleaf does not have the optional sync server. Backups still work.')}
    if(r.status===409)return {conflict:true}
    if(r.status===410)throw Error('This sync pair was retired. Disconnect it and create a new pair.')
    if(!r.ok)throw Error('Sync service is unavailable or access was denied. Your local progress is safe.')
    return payload
  }
  async function exchange({secret,device,meta,read,saveMeta,applyLocal,base=path,fetcher=globalThis.fetch}){
    const {auth,key}=await credentials(secret)
    let state=meta||{doc:blank(),shadow:{},first:true}
    for(let tries=0;tries<4;tries++){
      const remote=await request(auth,{base,fetcher})
      if(!Number.isSafeInteger(remote.revision)||remote.revision<0)throw Error('Invalid sync server response.')
      const theirs=remote.sealed?await open(remote.sealed,key):blank()
      const snapshot=read(), current=project(snapshot)
      // Preserve changes made while away. For first use, remote records take priority.
      const initial=state.first?merge(state.doc,theirs).doc:state.doc
      const mine=capture(initial,state.shadow,current,device,!!state.first)
      const merged=merge(mine,theirs)
      const pending={doc:merged.doc,shadow:current,first:false,lastSync:state.lastSync}
      // Before network write, persist unsent changes locally, if storage allows.
      await saveMeta(pending);state=pending
      if(!equal(merged.doc,theirs)){
        const reply=await request(auth,{base,fetcher,method:'PUT',body:{revision:remote.revision,sealed:await seal(merged.doc,key)}})
        if(reply.conflict)continue
        if(!Number.isSafeInteger(reply.revision))throw Error('Invalid sync confirmation.')
      }
      // Do not overwrite an edit made while fetching. The next sync will capture it.
      if(read().revision!==snapshot.revision)continue
      const outcome=apply(snapshot,merged.doc)
      await applyLocal(outcome.result,snapshot.revision)
      const after={doc:merged.doc,shadow:project(outcome.result),first:false,lastSync:new Date().toISOString(),pending:outcome.pending,conflicts:merged.conflicts}
      await saveMeta(after)
      return after
    }
    throw Error('Progress changed during sync. Your local changes will be retried.')
  }
  return {blank,validate,merge,project,capture,apply,credentials,seal,open,request,exchange,code,equal,path}
})()
if(typeof module!=='undefined')module.exports=SyncProgress
