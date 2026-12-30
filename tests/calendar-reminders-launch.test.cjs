const test=require('node:test'),assert=require('node:assert/strict')
const C=require('../dist/calendar-live.js'),R=require('../dist/reminders.js'),P=require('../dist/calendar.js')
const owner='00000000-0000-4000-8000-000000000001'
const id='00000000-0000-4000-8000-000000000002'
const other='00000000-0000-4000-8000-000000000003'
const zone='Africa/Lagos',now=Date.parse('2027-01-01T00:00:00Z')
const date='2027-01-04',s={id,title:'Private topic',date,until:'2027-01-06',days:[1,2,3],time:'07:00',minutes:20}
const prefs={reminder:15,quietStart:'22:00',quietEnd:'06:00'}
const cfg={calendarId:'test@group.calendar.google.com',owner,horizon:90}
const remoteOf=(d,etag='"1"')=>({...structuredClone(d.body),etag,status:'confirmed'})
const mk=()=>C.desiredEvents([s],zone,owner,{now,prefs})
test('Calendar writes private, deterministic, separate occurrence IDs, no private notes or guests',async()=>{
 const d=await mk(),second=await mk()
 assert.equal(d.length,3);assert.deepEqual(d,second)
 for(const x of d){assert.match(x.body.id,/^[a-v0-9]{5,1024}$/);assert.equal(x.body.summary,'Study time · Dayleaf');assert.equal(x.body.visibility,'private');assert.equal(x.body.attendees,undefined);assert.equal(x.body.reminders.overrides[0].minutes,15);assert.ok(C.owned(x.body,owner));assert.ok(!JSON.stringify(x.body).includes(s.title))}
 assert.equal(new Set(d.map(x=>x.body.id)).size,3)
 assert.equal(d[0].body.start.dateTime,'2027-01-04T06:00:00.000Z')
})
test('Calendar honors time zone and excludes quiet-hour alerts',async()=>{
 const d=await C.desiredEvents([{...s,time:'06:05'}],zone,owner,{now,prefs,shareTitle:true})
 assert.deepEqual(d[0].body.reminders,{useDefault:false,overrides:[]});assert.equal(d[0].body.summary,s.title+' · Dayleaf')
})
test('Sync create then repeated preview is unchanged and one changed date is updated, not duplicated',async()=>{
 const d=await mk(),initial=await C.compare(d,[],owner,{now})
 assert.ok(initial.every(r=>r.action==='create'))
 const remote=d.map(x=>remoteOf(x))
 const same=await C.compare(d,remote,owner,{now});assert.ok(same.every(r=>r.action==='unchanged'))
 // A single occurrence edited to a new time keeps its stable ID.
 const altered=await C.desiredEvents([{...s,excludedDates:['2027-01-05']}, {...s,date:'2027-01-05',until:'2027-01-05',days:[],time:'08:30'}],zone,owner,{now,prefs})
 const edit=await C.compare(altered,remote,owner,{now})
 assert.equal(edit.filter(r=>r.action==='update').length,1);assert.equal(edit.filter(r=>r.action==='unchanged').length,2)
 const removed=await C.desiredEvents([{...s,excludedDates:['2027-01-05']}],zone,owner,{now,prefs})
 const del=await C.compare(removed,remote,owner,{now})
 assert.equal(del.filter(r=>r.action==='delete').length,1);assert.equal(del.filter(r=>r.action==='unchanged').length,2)
})
test('Calendar never changes external edits, guests, foreign or manually deleted events',async()=>{
 const d=await mk(),r=d.map(x=>remoteOf(x));r[0].summary='Manually changed';r[1].attendees=[{}]
 const result=await C.compare(d,r,owner,{now})
 assert.equal(result[0].action,'conflict');assert.equal(result[1].action,'conflict');assert.equal(result[2].action,'unchanged')
 const foreign={...r[0],id:'manual-event',extendedProperties:{private:{dayleafOwner:owner,dayleafKey:d[0].key}}}
 const old=await C.compare([],[...r,foreign],owner,{now})
 assert.equal(old.filter(x=>x.action==='delete').length,1);assert.equal(old.filter(x=>x.action==='conflict').length,2);assert.equal(old.some(x=>x.remote===foreign),false)
 const omitted=await C.compare([d[0]],[],owner,{now,seen:[d[0].body.id]})
 assert.equal(omitted[0].action,'conflict')
})
test('Conflicting events and local overlaps are not sent; unavailable freebusy fails closed',async()=>{
 const d=await mk(),b={start:d[0].start+60000,end:d[0].end+60000}
 const result=await C.compare(d,[],owner,{now,busy:[b]})
 assert.equal(result[0].action,'conflict');assert.equal(result[1].action,'create')
 const dup=await C.desiredEvents([s,{...s,id:other}],zone,owner,{now,prefs})
 assert.ok((await C.compare(dup,[],owner,{now})).every(r=>r.action==='conflict'))
 assert.throws(()=>C.intervalsFromFreebusy({calendars:{primary:{errors:[{reason:'notFound'}]}}},['primary']),/could not check/)
 assert.throws(()=>C.intervalsFromFreebusy({calendars:{primary:{busy:[{start:'bad',end:'bad'}]}}},['primary']),/incomplete/)
 const foreign={id:'notmine',summary:'Tuesday',start:{dateTime:new Date(d[0].start).toISOString()},end:{dateTime:new Date(d[0].end).toISOString()},status:'confirmed'}
 assert.equal((await C.compare(d,[foreign],owner,{now}))[0].action,'conflict')
})
test('Google HTTP client calls real standard endpoint, puts token in header, checks calendar marker, paginates and protects ETags',async()=>{
 const d=await mk(),requests=[]
 const api=C.client('test-token',async(url,opts)=>{
   requests.push({url,opts})
   assert.ok(url.startsWith('https://www.googleapis.com/calendar/v3'))
   assert.equal(opts.headers.Authorization,'Bearer test-token');assert.ok(!url.includes('test-token'));assert.equal(opts.credentials,'omit')
   if(url.endsWith('?fields=id,description'))return Response.json({id:cfg.calendarId,description:C.ownerDescription(owner)})
   if(url.includes('/events?maxResults')&&!url.includes('pageToken'))return Response.json({accessRole:'owner',items:[remoteOf(d[0])],nextPageToken:'second'})
   if(url.includes('pageToken='))return Response.json({accessRole:'owner',items:[remoteOf(d[1])]})
   if(opts.method==='PATCH'||opts.method==='DELETE')return new Response(null,{status:412})
   if(opts.method==='POST')return Response.json({id:'new'})
   return Response.json({calendar:{}})
 })
 await api.verify(cfg.calendarId,owner)
 await assert.rejects(api.verify(cfg.calendarId,other),/not the dedicated/)
 assert.equal((await api.list(cfg.calendarId,null,owner)).length,2)
 const row={...d[0],remote:remoteOf(d[0]),action:'update'}
 await assert.rejects(api.mutate(cfg.calendarId,row,owner),/changed during sync/)
 assert.equal(requests.at(-1).opts.headers['If-Match'],'"1"')
 await assert.rejects(api.mutate('primary',row,owner),/Invalid dedicated/)
 await assert.rejects(api.mutate(cfg.calendarId,{...row,remote:{...row.remote,attendees:[{}]}},owner),/safely/)
 assert.equal(await api.createCalendar(owner,zone),'new')
})
test('Re-preview before writing, deletion requires explicit choice, failed API write stops batch',async()=>{
 const d=await mk(),p={rows:await C.compare(d,[],owner,{now})}
 const calls=[],api={mutate:async(_id,row)=>{calls.push(row.action)}}
 await assert.rejects(C.apply(api,cfg,p,{rows:p.rows.slice(1)}),/changed since/);assert.equal(calls.length,0)
 const out=await C.apply(api,cfg,p,p);assert.deepEqual(out,{create:3,update:0,delete:0})
 const rem={rows:await C.compare([],d.map(x=>remoteOf(x)),owner,{now})}
 await C.apply(api,cfg,rem,rem);assert.equal(calls.length,3)
 await C.apply(api,cfg,rem,rem,{remove:true});assert.equal(calls.length,6)
 let n=0
 await assert.rejects(C.apply({mutate:async()=>{if(++n===2)throw Error('Offline')}},cfg,p,p),/1 new, 0 updated, 0 removed/);assert.equal(n,2)
})
test('Unavailable provider does not mutate; direct Google preview makes only verification/list/freebusy reads',async()=>{
 const d=await mk(),calls=[]
 const api={verify:async()=>calls.push('verify'),list:async()=>{calls.push('list');return []},busy:async(ids)=>{calls.push('freebusy');assert.deepEqual(ids,['primary']);return []},mutate:async()=>{throw Error('unexpected write')}}
 const result=await C.preview(api,cfg,[s],zone,prefs,now)
 assert.equal(result.rows.length,d.length);assert.deepEqual(calls,['verify','list','freebusy'])
 await assert.rejects(C.preview({...api,busy:async()=>{throw Error('permission denied')}},cfg,[s],zone,prefs,now),/permission denied/)
})
test('Reminders stay private, respect quiet time, skip complete, avoid flooding after missed alerts',()=>{
 const start=P.instant(date,s.time,zone),active=t=>R.active([s],[],prefs,zone,{},t)
 assert.equal(active(start-16*60000).length,0);assert.equal(active(start-15*60000).length,1)
 assert.equal(R.active([s],[id+'/'+date],prefs,zone,{},start-15*60000).length,0)
 assert.equal(active(start+5*60000).length,0)
 const quiet={...s,time:'06:05'};assert.equal(R.active([quiet],[],prefs,zone,{},P.instant(date,quiet.time,zone)-15*60000).length,0)
 assert.equal(R.active([s],[],{...prefs,reminder:0},zone,{},start).length,0)
})
test('A shown reminder stays available once, supports snooze/dismiss and ignores changed time',()=>{
 const start=P.instant(date,s.time,zone),due=start-15*60000
 const first=R.active([s],[],prefs,zone,{},due)[0],rec={[first.key]:{seenAt:due,systemWake:due}}
 const shown=R.active([s],[],prefs,zone,rec,due+60000)[0]
 assert.equal(shown.systemDue,false)
 const snoozed=R.snooze(shown,rec,prefs,zone,due+60000,5)
 assert.equal(R.active([s],[],prefs,zone,snoozed,due+5*60000).length,0)
 const dueAgain=R.active([s],[],prefs,zone,snoozed,due+6*60000)[0];assert.equal(dueAgain.systemDue,true)
 const dismissed=R.dismiss(dueAgain,snoozed);assert.equal(R.active([s],[],prefs,zone,dismissed,due+7*60000).length,0)
 const changed={...s,time:'08:00'};assert.equal(R.active([changed],[],prefs,zone,dismissed,P.instant(date,changed.time,zone)-15*60000).length,1)
 assert.throws(()=>R.snooze(first,rec,prefs,zone,first.end-1000,5),/no safe later/)
})
test('Calendar file suppresses a recurrence alarm if it would fall into quiet hours',()=>{
 const opts={reminder:15,quietStart:'22:00',quietEnd:'06:00'}
 const event={...s,path:'School',goal:'Understand',formats:['audio'],time:'06:05'}
 assert.ok(!P.ics([event],zone,opts).includes('BEGIN:VALARM'))
 assert.ok(P.ics([{...event,time:'07:00'}],zone,opts).includes('BEGIN:VALARM'))
})
test('Google creation checks the exact confirmation and never treats an unexpected response as success',async()=>{
 const d=(await mk())[0],row={...d,action:'create'}
 const success=C.client('fake',async()=>Response.json(remoteOf(d)))
 assert.equal((await success.mutate(cfg.calendarId,row,owner)).id,d.body.id)
 const uncertain=C.client('fake',async()=>Response.json({id:'wrong-id'}))
 await assert.rejects(uncertain.mutate(cfg.calendarId,row,owner),/unexpected event confirmation/)
 const modified={...remoteOf(d),colorId:'3'}
 assert.equal((await C.compare([], [modified],owner,{now}))[0].action,'conflict')
})
test('Calendar preview handles a valid empty event list and refuses non-owner calendar permissions',async()=>{
 const good=C.client('fake',async()=>Response.json({accessRole:'owner'}))
 assert.deepEqual(await good.list(cfg.calendarId,null,owner),[])
 const bad=C.client('fake',async()=>Response.json({accessRole:'reader',items:[]}))
 await assert.rejects(bad.list(cfg.calendarId,null,owner),/owner event list/)
})
