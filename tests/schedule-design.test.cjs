const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const P=require('../dist/calendar.js'),D=require('../dist/core.js'),R=require('../dist/reminders.js'),PR=require('../dist/planning.js')
const date='2027-01-04',zone='Africa/Lagos'
const planned={id:'x',title:'Plan the launch',date,until:'2027-01-08',days:[1,2,3,4,5],time:'07:00',minutes:20,formats:['audio'],locked:true}
const prefs={reminder:15,quietStart:'22:00',quietEnd:'06:00'}
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8')
function context(mobile=false){
 const el={month:{open:!mobile},date:{},title:{setAttribute(){},focus(){this.focused=true}}}
 const main={}, actions={}, data={sessions:[planned],done:[],planChanges:[],profile:{path:'Work'}}
 const button=(act,label,icon,cls='',attrs='')=>'<button data-act="'+act+'" class="'+cls+'" '+attrs+'>'+label+'</button>'
 const env={P,D,data,actions,main,selectedDay:date,tab:'schedule',Date,window:{matchMedia:()=>({matches:mobile})},zone:()=>zone,today:()=>date,esc:s=>String(s),shortDate:P.pretty,done:()=>false,attrs:(s,day)=>'data-id="'+s.id+'" data-day="'+day+'"',button,smallBtn:button,badge:()=>'<span></span>',I:()=>'',formatList:()=> 'Audio',plural:(n,name)=>n+' '+name+(n===1?'':'s'),hint:s=>'<p>'+s+'</p>',forDay:d=>data.sessions.filter(s=>P.occurs(s,d)),nextDate:s=>s.date,$:s=>({'#schedule-month':el.month,'#schedule-date':el.date,'#schedule-selected-title':el.title})[s],render:()=>{},field:(name,label,value,attr='')=>'<label>'+label+'<input name="'+name+'" value="'+value+'" '+attr+'></label>',select:(name,label)=>'<label>'+label+'<select name="'+name+'"></select></label>',PlanRules:PR}
 const ctx=vm.createContext(env)
 const app=read('app.js'),section=app.slice(app.indexOf('function agendaRow('),app.indexOf('Object.assign(actions,{',app.indexOf('function agendaRow(')))
 vm.runInContext(section,ctx)
 vm.runInContext(read('editor.js'),ctx)
 return {ctx,el,env}
}
test('real month and selected day render with counts, selected label, clear independent actions and honest status',()=>{
 const {ctx,env}=context();vm.runInContext('schedule()',ctx)
 const html=env.main.innerHTML
 assert.ok(html.indexOf('schedule-selected')<html.indexOf('id="schedule-month"'))
 assert.match(html,/Monday 4 January/);assert.match(html,/20 min planned/)
 const days=[...html.matchAll(/data-focus="month-day"/g)]
 assert.equal(days.length,35)
 assert.match(html,/data-day="2027-01-04" data-focus="month-day" aria-pressed="true" aria-current="date"/)
 assert.match(html,/Locked: Plan the launch/)
 assert.match(html,/Download calendar/);assert.match(html,/Save today’s calendar/);assert.match(html,/data-mode="today"/);assert.match(html,/Not connected/)
 assert.match(html,/Google sync needs permission/)
})
test('mobile agenda starts visible, month stays collapsed, selection updates date then closes month',()=>{
 const {ctx,env,el}=context(true);vm.runInContext('schedule()',ctx)
 assert.doesNotMatch(env.main.innerHTML,/id="schedule-month"\s+open/)
 vm.runInContext('scheduleMonthOpen=true; scheduleDate({dataset:{day:"2027-01-05",focus:"month-day"}})',ctx)
 assert.equal(env.selectedDay,'2027-01-05')
 assert.equal(vm.runInContext('scheduleMonthOpen',ctx),false)
 assert.equal(el.title.focused,true)
 vm.runInContext('scheduleDate({dataset:{day:"bad",focus:"date"}})',ctx)
 assert.equal(env.selectedDay,'2027-01-05')
})
test('session time and format appear before collapsed optional settings',()=>{
 const {ctx}=context();const html=vm.runInContext('draft={slots:[data.sessions[0]]};slotMarkup(data.sessions[0],0)',ctx)
 assert.match(html,/name="time0"/);assert.match(html,/name="minutes0"/)
 assert.match(html,/name="formats0"/);assert.match(html,/More options/)
 assert.ok(html.indexOf('Lesson format')<html.indexOf('More options'))
 assert.doesNotMatch(html,/<details class="schedule-form-options" open/)
})
test('weekly time controls support presets and custom times; daily preview totals respect existing sessions',()=>{
 const {ctx}=context();const times=vm.runInContext('cleanStudyTimes("07:00,07:00,19:00,25:00")',ctx)
 assert.deepEqual(Array.from(times),['07:00','19:00'])
 const html=vm.runInContext('weekTimeMarkup(["07:00","19:00"])',ctx)
 assert.match(html,/Morning · 7 AM/);assert.match(html,/Afternoon · 1 PM/);assert.match(html,/aria-pressed="true"/);assert.match(html,/type="time"/)
 const totals=vm.runInContext('JSON.stringify(planDaysSummary([{date:"2027-01-04",minutes:25}],data.sessions,40))',ctx)
 assert.deepEqual(JSON.parse(totals),[{day:date,minutes:25,existingMinutes:20,locked:1,over:true}])
})
test('upcoming local reminder excludes dismissed, completed and quiet-hour occurrences',()=>{
 const now=Date.parse('2027-01-04T05:30:00Z'),next=R.upcoming([planned],[],prefs,zone,{},now)
 assert.equal(next.day,date);assert.equal(next.wake,Date.parse('2027-01-04T05:45:00Z'))
 assert.equal(R.upcoming([planned],[planned.id+'/'+date],prefs,zone,{},now).day,'2027-01-05')
 assert.equal(R.upcoming([planned],[],prefs,zone,{[next.key]:{dismissed:true}},now).day,'2027-01-05')
 assert.equal(R.upcoming([planned],[],{...prefs,reminder:0},zone,{},now),null)
 const quiet={...planned,time:'06:05'}
 assert.equal(R.upcoming([quiet],[],prefs,zone,{},now),null)
})

test('Schedule uses day-first labels and one selected-day Add action',()=>{
 const {ctx,env}=context();vm.runInContext('schedule()',ctx)
 const html=env.main.innerHTML
 assert.match(html,/Monday 4 January/)
 assert.match(html,/lang="en-GB" id="schedule-date"/)
 assert.match(html,/4 Jan 2027, 1 session/)
 assert.match(html,/Month calendar/)
 assert.equal((html.match(/data-act="new"/g)||[]).length,1)
 assert.match(html,/4 Jan 2027 · 7:00 AM/)
})

test('Friendly schedule labels retain original action targets',()=>{
 const {ctx,env}=context();vm.runInContext('schedule()',ctx)
 const html=env.main.innerHTML
 assert.match(html,/data-act="reviewSchedule"[^>]*>What changed\?/)
 assert.match(html,/data-act="studyReminders"[^>]*>Remind me/)
 assert.match(html,/data-act="missedSessions"[^>]*>Catch me up/)
 assert.match(html,/data-act="optionalRoutine"[^>]*>Try a sample day/)
 assert.match(html,/data-act="new"[^>]*>Plan a lesson/)
})
