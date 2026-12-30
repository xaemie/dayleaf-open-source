const {test}=require('node:test'),assert=require('node:assert/strict'),R=require('../dist/planning.js'),P=require('../dist/calendar.js')
const zone='Africa/Lagos';let seq=0;const id=()=>String(++seq)
const config={start:'2027-01-04',end:'2027-01-24',days:[1,2,3,4,5],dailyMinutes:20,times:['07:00'],topics:[{id:'a',title:'Algebra',weight:2},{id:'b',title:'Reading'}],zone,exam:true,id}
test('exam planning fits fifteen weekday sessions and exactly 300 minutes with review and mock',()=>{
 const p=R.plan(config);assert.equal(p.minutes,300);assert.equal(p.records.length,15);assert.ok(p.records.every(s=>config.days.includes(P.weekDay(s.date))));assert.ok(p.records.some(s=>s.goal==='Review'));assert.ok(p.records.at(-1).title.startsWith('Mock practice'));assert.equal(p.warnings.length,0)
})
test('multiple times share a daily budget and flag clashes instead of adding work',()=>{
 const p=R.plan({...config,times:['07:00','13:00'],dailyMinutes:21});assert.equal(p.minutes,315);assert.equal(p.records.length,30);assert.equal(R.total(p.records,config.start),21)
 const blocked=R.plan({...config,existing:[p.records[0]]});assert.equal(blocked.records.length,14);assert.ok(blocked.warnings.length)
})
test('move a missed recurrence, respect rest and conflict, exclude only its date',()=>{
 const s={...R.plan(config).records[0],date:'2027-01-04',until:'2027-01-08',days:[1,2,3,4,5]}
 const moved=R.reschedule([s],s,'2027-01-04',{date:'2027-01-05',time:'13:00',minutes:10,zone,limit:30,id})
 assert.deepEqual(P.dates(moved.changed),['2027-01-05','2027-01-06','2027-01-07','2027-01-08'])
 assert.equal(moved.added.minutes,10);assert.equal(R.total([moved.changed,moved.added],'2027-01-05'),30)
 assert.throws(()=>R.reschedule([s],s,'2027-01-04',{date:'2027-01-05',time:'07:00',minutes:10,zone,limit:30,id}))
 assert.throws(()=>R.reschedule([s],s,'2027-01-04',{date:'2027-01-09',time:'13:00',minutes:10,zone,limit:30,id}))
 assert.throws(()=>R.reschedule([s],{...s,locked:true},'2027-01-04',{skip:true}))
 const ics=P.ics([moved.changed,moved.added],zone).replace(/\r\n /g,'');assert.match(ics,/EXDATE;TZID=Africa\/Lagos:20270104T070000/);assert.match(ics,/COUNT=5/)
})
test('sync simulation uses stable occurrence keys; repeated preview unchanged; unrelated untouched',()=>{
 const plan=R.plan(config).records
 const prior=R.syncPreview(plan,zone).concat({key:'unrelated',title:'Other event',start:0,minutes:10})
 const changed=plan.map((s,i)=>i===2?{...s,time:'08:00'}:s)
 const first=R.syncPreview(changed,zone,prior);assert.equal(first.filter(x=>x.action==='update').length,1);assert.equal(first.filter(x=>x.action==='create').length,0)
 assert.equal(R.syncPreview(changed,zone,first).filter(x=>x.action!=='unchanged').length,0)
})
test('private calendar label does not leak lesson names or material link',()=>{
 const s=R.plan(config).records[0],ics=P.ics([s],zone,{privateTitle:true,reminder:10});assert.match(ics,/SUMMARY:Study time/);assert.doesNotMatch(ics,/Algebra|Reading|https:\/\/notebooklm/);assert.match(ics,/TRIGGER:-PT10M/)
})
test('clean skip of one-time session keeps original and excludes export',()=>{
 const s=R.plan(config).records[0];const {changed}=R.reschedule([s],s,s.date,{skip:true});assert.deepEqual(P.check(changed,zone),[]);assert.throws(()=>P.ics([changed],zone))
})
test('a skipped date is cancelled in a simulation while unrelated keys stay untouched',()=>{
 const s={...R.plan(config).records[0],days:[1,2,3,4,5],until:'2027-01-08'}
 const prior=R.syncPreview([s],zone).concat({key:'other/2027-01-06',start:0,minutes:5})
 const {changed}=R.reschedule([s],s,'2027-01-06',{skip:true})
 const rows=R.syncPreview([changed],zone,prior);assert.equal(rows.filter(x=>x.action==='cancel').length,1);assert.ok(rows.find(x=>x.action==='cancel').key.endsWith('/2027-01-06'));assert.ok(!rows.some(x=>x.key.startsWith('other/')))
})
