const {test}=require('node:test')
const assert=require('node:assert/strict')
const P=require('../dist/calendar.js')
const D=require('../dist/core.js')
const zone='Africa/Lagos'
const s={...D.sampleSession(0,'2026-12-29'),id:'data1',link:'https://example.org/lesson'}
const weekly={...s,days:[1,3,5],until:'2027-01-06'}
const unfold=ics=>ics.replace(/\r\n /g,'')
test('The day follows the chosen zone even at the end of a year',()=>{
  const now=Date.parse('2026-12-31T23:35:00Z')
  assert.equal(P.today(zone,now),'2027-01-01')
  assert.equal(P.today('America/Los_Angeles',now),'2026-12-31')
  assert.equal(P.plus('2028-02-28',1),'2028-02-29')
  assert.equal(P.isDate('2027-02-29'),false)
})
test('Morning, midday and evening have unambiguous display times',()=>{
  assert.equal(D.timeLabel('00:15'),'12:15 AM')
  assert.equal(D.timeLabel('12:00'),'12:00 PM')
  assert.equal(D.timeLabel('19:30'),'7:30 PM')
  assert.deepEqual(['07:00','13:00','19:00'].map(D.period),['morning','afternoon','evening'])
})
test('Weekly rules select only matching days in range, including the last date',()=>{
  assert.deepEqual(P.check(weekly,zone),['2026-12-30','2027-01-01','2027-01-04','2027-01-06'])
  assert.equal(P.occurs(weekly,'2027-01-08'),false)
  assert.equal(P.occurs(s,'2026-12-30'),false)
  assert.deepEqual(P.dates(s),[s.date])
})
test('Reject impossible or unbounded input',()=>{
  for(const variant of [{time:'26:60'},{minutes:0},{minutes:270},{days:[8]},{days:[1]},{date:'2026-11-31'},{until:'2040-03-14'},{until:'2026-12-25'}]) {
    assert.throws(()=>P.check({...s,...variant},zone))
  }
})
test('DST spring gaps, autumn overlaps and non-hour offsets',()=>{
  const ny='America/New_York'
  assert.equal(P.instant('2027-03-14','02:30',ny),null)
  assert.throws(()=>P.check({...weekly,time:'02:30',days:[0],date:'2027-03-01',until:'2027-03-31'},ny),/clock skips/)
  assert.equal(P.instant('2027-11-07','01:30',ny),Date.parse('2027-11-07T05:30Z'))
  assert.equal(P.instant('2026-12-23','10:00','Asia/Kathmandu'),Date.parse('2026-12-23T04:15Z'))
  assert.equal(P.instant('2026-12-29','07:00',zone),Date.parse('2026-12-29T06:00Z'))
})
test('Warn when two slots overlap, including midnight, and allow adjacent slots',()=>{
  assert.ok(P.conflict([{...s,time:'23:55'}],[{...s,date:'2026-12-30',until:'2026-12-30',time:'00:05'}],zone))
  assert.equal(P.conflict([s],[{...s,time:'07:30'}],zone),null)
  assert.ok(P.conflict([],[s,{...s,time:'07:25'}],zone))
  assert.equal(P.conflict([s,s],[weekly],zone),null)
})
test('Full calendar combines a one-off and a weekly series with private reminders',()=>{
  const file=unfold(P.ics([s,{...weekly,id:'second'}],zone,{reminder:10,base:'https://example.com/study/?private=1',now:0}))
  assert.match(file,/DTSTART:20261229T060000Z/)
  assert.match(file,/DURATION:PT30M/)
  assert.match(file,/DTSTART;TZID=Africa\/Lagos:20261230T070000/)
  assert.match(file,/RRULE:FREQ=WEEKLY;WKST=MO;BYDAY=MO,WE,FR;COUNT=4/)
  assert.match(file,/TZOFFSETTO:\+0100/)
  assert.equal(file.match(/BEGIN:VEVENT/g).length,2)
  assert.equal(file.match(/TRIGGER:-PT10M/g).length,2)
  assert.equal(file.match(/CLASS:PRIVATE/g).length,2)
  assert.match(file,/https:\/\/example.com\/study\/#session\/data1\/2026-12-29/)
  assert.doesNotMatch(file,/private=1|example.org|breakfast|The habit loop/)
})
test('Weekday routines keep their wall time across seasonal clock changes',()=>{
  const calendar=P.ics([{...weekly,date:'2027-03-01',until:'2027-03-31'}],'America/New_York')
  assert.match(calendar,/DTSTART:20270314T020000\r\nTZOFFSETFROM:-0500\r\nTZOFFSETTO:-0400/)
  assert.match(calendar,/DTSTART;TZID=America\/New_York:20270301T070000/)
})
test('Only explicitly included lesson links appear in one-off or recurring events',()=>{
  const outputs=[{session:s.id,day:'2027-01-01',link:'https://example.net/special'}]
  const a=unfold(P.ics([weekly],zone,{outputs}))
  const b=unfold(P.ics([weekly],zone,{outputs,includeLink:true}))
  assert.doesNotMatch(a,/example.org|example.net|RECURRENCE-ID/)
  assert.match(b,/RECURRENCE-ID;TZID=Africa\/Lagos:20270101T070000/)
  assert.match(b,/example.net\/special/)
  assert.equal(b.match(/UID:data1@dayleaf.local/g).length,2)
})
test('Calendar folds Unicode by UTF-8 bytes and escapes calendar metacharacters',()=>{
  const title='📝'.repeat(44)+'é,\\one;\r\nATTENDEE:someone'
  const file=P.ics([{...s,title}],zone)
  assert.ok(file.split('\r\n').every(l=>Buffer.byteLength(l)<=75))
  assert.doesNotMatch(file,/\r\nATTENDEE:/)
  assert.ok(unfold(file).includes('📝'.repeat(44)+'é\\,\\\\one\\;\\nATTENDEE:someone'))
  assert.ok(file.endsWith('END:VCALENDAR\r\n'))
})
test('Google Calendar link has exact UTC times, zone and chosen date',()=>{
  const url=new URL(P.google(weekly,'2027-01-01',zone,{includeLink:true}))
  assert.equal(url.hostname,'calendar.google.com')
  assert.equal(url.searchParams.get('dates'),'20270101T060000Z/20270101T063000Z')
  assert.equal(url.searchParams.get('stz'),zone)
  assert.ok(url.searchParams.get('details').includes(s.link))
  assert.throws(()=>P.google(weekly,'2027-01-03',zone))
})
