const test=require('node:test')
const assert=require('node:assert/strict')
const http=require('node:http')
const fs=require('node:fs/promises')
const path=require('node:path')
const os=require('node:os')
const S=require('../dist/device-sync.js')
const {createSyncHandler}=require('../scripts/sync-server.cjs')
const SID='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const MID='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const OID='cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222'
const DAY='2026-12-29',DONE=SID+'/'+DAY
function fixture(){
  return {version:1,revision:0,profile:{name:'Private person'},materials:[{id:MID,title:'Secret book',body:'PRIVATE BOOK PASSAGE',resume:{seconds:10,speed:1.25,location:'Personal annotation'}}],outputs:[{id:OID,resume:{seconds:20}}],sessions:[{id:SID,title:'Secret lesson'}],done:[],review:{cards:[{id:'r-first',type:'flashcard',sourceId:MID,sourceTitle:'Secret book',concept:'Private concept',quote:'PRIVATE QUOTE',location:'Page 3',question:'PRIVATE QUESTION',answer:'PRIVATE ANSWER',created:DAY,due:DAY,step:0}],attempts:[],activities:[]}}
}
async function relay(t,enabled=true){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'dayleaf-sync-test-'))
  const route=createSyncHandler(enabled?dir:'')
  const server=http.createServer(async(req,res)=>{if(!await route(req,res))res.writeHead(404).end()})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));await fs.rm(dir,{recursive:true,force:true})})
  return {base:'http://127.0.0.1:'+server.address().port+'/api/dayleaf-sync',dir}
}
function client(secret,device,base,start=fixture()){
  let data=structuredClone(start),meta
  return {edit:fn=>{fn(data);data.revision++},sync:()=>S.exchange({secret,device,meta,base,read:()=>data,saveMeta:async x=>{meta=structuredClone(x)},applyLocal:async(next,rev)=>{assert.equal(data.revision,rev);if(!S.equal(data,next))data={...next,revision:rev+1}}}),get state(){return data},get meta(){return meta}}
}
test('progress allowlist excludes titles, book text, profile, private responses and activity descriptions',()=>{
  const d=fixture();d.done.push(DONE)
  d.review.attempts.push({id:'attempt-1',cardId:'r-first',day:DAY,correct:false,confidence:'low',response:'SECRET RESPONSE',minutes:5,quote:'PRIVATE QUOTE'})
  d.review.activities.push({id:'act-1',day:DAY,minutes:10,title:'SECRET ACTIVITY',outcome:'PRIVATE OUTCOME'})
  const p=S.project(d),text=JSON.stringify(p)
  assert.equal(p['position/materials/'+MID].seconds,10)
  assert.equal(p['done/'+DONE],true)
  for(const word of ['Private person','Secret book','PRIVATE BOOK','Personal annotation','PRIVATE QUESTION','PRIVATE ANSWER','SECRET RESPONSE','PRIVATE QUOTE','SECRET ACTIVITY','PRIVATE OUTCOME'])assert(!text.includes(word))
  assert.equal(p['attempt/attempt-1'].minutes,5)
})
test('two-way deterministic merge uses logical revisions and retains deletion tombstones',()=>{
  const k='done/'+DONE
  const x=S.capture(S.blank(),{},{[k]:true},A)
  const y=S.capture(x,{[k]:true},{},B)
  assert.equal(y.entries[k].value,null)
  assert.equal(S.merge(x,y).doc.entries[k].value,null)
  assert(S.equal(S.merge(x,y).doc,S.merge(y,x).doc))
  assert.equal(S.capture(y,{},{[k]:true},A,true).entries[k].value,null)
  const one=S.capture(S.blank(),{},{['position/materials/'+MID]:{seconds:20}},A),two=S.capture(S.blank(),{},{['position/materials/'+MID]:{seconds:50}},B)
  assert.equal(S.merge(one,two).doc.entries['position/materials/'+MID].value.seconds,50)
  assert.equal(S.merge(two,one).doc.entries['position/materials/'+MID].value.seconds,50)
})
test('unknown materials and cards are retained as pending but no phantom sources are created',()=>{
  const d=fixture(),doc=S.capture(S.blank(),{},S.project({...d,done:[DONE]}),A)
  const other=fixture();other.materials=[];other.outputs=[];other.sessions=[];other.review.cards=[]
  const merged=S.apply(other,doc)
  assert.equal(merged.pending,4)
  assert.deepEqual(merged.result.done,[])
  assert.equal(merged.result.materials.length,0)
  assert.equal(merged.result.review.cards.length,0)
})
test('two independent clients use real HTTP relay for encryption, edit, offline queue, pull, undo and retirement',async t=>{
  const {base,dir}=await relay(t), secret=S.code()
  const first=client(secret,A,base), second=client(secret,B,base)
  first.edit(d=>{d.done.push(DONE);d.materials[0].resume.seconds=42;d.review.cards[0].due='2026-12-30';d.review.cards[0].step=1;d.review.cards[0].lastCorrect=true;d.review.cards[0].lastConfidence='high';d.review.cards[0].lastAttempt=DAY;d.review.attempts.push({id:'attempt-99',cardId:'r-first',day:DAY,correct:true,confidence:'high',minutes:2,response:'PRIVATE RESPONSE'});d.review.activities.push({id:'act-99',day:DAY,minutes:12,title:'private activity',outcome:'private detail'})})
  await first.sync();await second.sync()
  assert.deepEqual(second.state.done,[DONE]);assert.equal(second.state.materials[0].resume.seconds,42);assert.equal(second.state.review.cards[0].due,'2026-12-30');assert.equal(second.state.review.attempts[0].response,'');assert.equal(second.state.review.activities[0].minutes,12);assert.equal(second.state.review.activities[0].title,'Learning activity (synced)')
  const files=await fs.readdir(dir);assert.equal(files.length,1)
  const stored=await fs.readFile(path.join(dir,files[0]),'utf8')
  assert(!stored.includes(DONE));assert(!stored.includes('PRIVATE'));assert(!stored.includes(secret));assert(JSON.parse(stored).sealed.ciphertext)
  // Only local edit until the second client reconnects and explicitly syncs.
  second.edit(d=>{d.done=[];d.materials[0].resume.seconds=80})
  assert.deepEqual(first.state.done,[DONE]);await second.sync();await first.sync()
  assert.equal(first.state.materials[0].resume.seconds,80);assert.deepEqual(first.state.done,[])
  // A new device restored from an older backup cannot resurrect old completion.
  const old=fixture();old.done=[DONE]
  const third=client(secret,'33333333-3333-4333-8333-333333333333',base,old)
  await third.sync();assert.deepEqual(third.state.done,[])
  const {auth}=await S.credentials(secret);await S.request(auth,{base,method:'DELETE'})
  await assert.rejects(first.sync,/retired/);assert.equal(first.state.materials[0].resume.seconds,80)
  const retired=JSON.parse(await fs.readFile(path.join(dir,files[0]),'utf8'))
  assert.equal(retired.retired,true);assert(!retired.sealed)
})
test('pairing codes isolate mailboxes and authenticated encryption detects tampering',async t=>{
  const {base}=await relay(t),s1=S.code(),s2=S.code(),a=await S.credentials(s1),b=await S.credentials(s2)
  const doc=S.capture(S.blank(),{},S.project(fixture()),A), sealed=await S.seal(doc,a.key)
  await assert.rejects(S.open(sealed,b.key),/unlock/)
  const tampered={...sealed,ciphertext:(sealed.ciphertext[0]==='A'?'B':'A')+sealed.ciphertext.slice(1)}
  await assert.rejects(S.open(tampered,a.key),/unlock/)
  assert(S.equal(await S.open(sealed,a.key),doc))
  await S.request(a.auth,{base,method:'PUT',body:{revision:0,sealed}})
  const empty=await S.request(b.auth,{base});assert.deepEqual(empty,{revision:0,sealed:null})
  assert.deepEqual(await S.request(a.auth,{base,method:'PUT',body:{revision:0,sealed}}),{conflict:true})
  assert.equal((await S.request(a.auth,{base})).revision,1)
})
test('actual relay rejects unauthorized, cross-site, invalid and disabled requests',async t=>{
  const {base}=await relay(t),{auth}=await S.credentials(S.code())
  assert.equal((await fetch(base)).status,401)
  assert.equal((await fetch(base,{headers:{Origin:'https://attacker.example',Authorization:'Bearer '+auth}})).status,403)
  assert.equal((await fetch(base,{method:'PUT',headers:{Authorization:'Bearer '+auth},body:'{}'})).status,400)
  const off=await relay(t,false)
  assert.equal((await S.request(null,{base:off.base+'/status'})).enabled,false)
  await assert.rejects(S.request(auth,{base:off.base}),/unavailable/)
})
test('network failure preserves local progress and stores no false sync success',async()=>{
  const d=fixture();d.done=[DONE]
  let applied=false,stored=false
  await assert.rejects(S.exchange({secret:S.code(),device:A,read:()=>d,applyLocal:async()=>{applied=true},saveMeta:async()=>{stored=true},fetcher:async()=>{throw Error('offline')}}),/not reachable/)
  assert.deepEqual(d.done,[DONE]);assert.equal(applied,false);assert.equal(stored,false)
})
test('progress validation rejects untrusted arbitrary fields and prototype-like record keys',()=>{
  assert.throws(()=>S.validate({version:1,entries:JSON.parse('{"__proto__":{"clock":1,"device":"'+A+'","value":true}}')}),/Invalid/)
  assert.throws(()=>S.validate({version:1,entries:{['position/materials/'+MID]:{clock:1,device:A,value:{seconds:20,bookText:'do not upload'}}}}),/Invalid/)
})
test('real relay concurrent writes converge; a network interruption after queuing is retried',async t=>{
  const {base}=await relay(t),secret=S.code()
  const first=client(secret,A,base),second=client(secret,B,base)
  await first.sync();await second.sync()
  first.edit(d=>{d.done=[DONE]})
  second.edit(d=>{d.materials[0].resume.seconds=99})
  await Promise.all([first.sync(),second.sync()])
  await first.sync();await second.sync()
  assert.deepEqual(first.state.done,[DONE]);assert.deepEqual(second.state.done,[DONE])
  assert.equal(first.state.materials[0].resume.seconds,99)
  assert.equal(second.state.materials[0].resume.seconds,99)
  let data=fixture(),queued
  data.materials[0].resume.seconds=111
  const who='33333333-3333-4333-8333-333333333333'
  // A new, distinct pair means the first transfer must attempt a write.
  const ownCode=S.code(),options={secret:ownCode,device:who,base,read:()=>data,saveMeta:async m=>queued=structuredClone(m),applyLocal:async(next)=>{data=next}}
  await assert.rejects(S.exchange({...options,fetcher:async(url,req)=>{
    if(req.method==='PUT')throw Error('connection lost')
    return fetch(url,req)
  }}),/not reachable/)
  assert.equal(data.materials[0].resume.seconds,111)
  assert.equal(queued.doc.entries['position/materials/'+MID].value.seconds,111)
  assert.equal(queued.lastSync,undefined)
  const completed=await S.exchange({...options,meta:queued})
  assert(completed.lastSync)
  assert.equal(data.materials[0].resume.seconds,111)
})
