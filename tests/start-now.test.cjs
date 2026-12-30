const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const D=require('../dist/core.js'),P=require('../dist/calendar.js'),S=require('../dist/storage.js');
const now=Date.parse('2026-12-30T23:35:42Z'),zone='Africa/Lagos',date=P.today(zone,now);
function testUI(){
 let shown,opened,toastText,adding=false,studioFailure=false;const actions={},state={profile:{path:'Personal learning',studyMinutes:25},materials:[{id:'m',title:'Study notes',kind:'note'}],sessions:[],done:[]};
 const FakeDate=class extends Date{static now(){return now}};
 const form={addEventListener(_name,fn){this.change=fn}},elements={},lists={},fakeFields={title:'My lesson',link:'',source:['m']};
 const dataFor=fields=>({get:k=>fields[k]??null,getAll:k=>Array.isArray(fields[k])?fields[k]:[]});
 const ctx=vm.createContext({D,P,S,data:state,actions,Date:FakeDate,zone:()=>zone,today:()=>date,material:id=>state.materials.find(m=>m.id===id),requireProfile:fn=>fn(),
  afterMaterial:null,addMaterial:()=>{adding=true},plural:(n,w)=>n+' '+w+(n===1?'':'s'),show:(title,html,callback)=>shown={title,html,callback},button:(action,label,ico,cls='',attrs='')=>'<button type="button" data-act="'+action+'" class="'+cls+'" '+attrs+'>'+label+'</button>',submit:label=>'<button type="submit">'+label+'</button>',field:(name,label,value)=>'<input name="'+name+'" value="'+value+'">',select:(name,label,choices,value)=>'<select name="'+name+'"><option selected>'+value+'</option></select>',hint:String,foot:(...b)=>b.join(' '),note:String,I:()=>'',esc:String,$:s=>s==='#form'?form:(elements[s]||null),$$:s=>lists[s]||[],
  FormData:class {constructor(){return dataFor(fakeFields)}},update:async f=>f(state),studio:(s,d)=>{if(studioFailure){studioFailure=false;throw Error('Open failed')}opened={s,d}},toast:t=>toastText=t,console});
 vm.runInContext(fs.readFileSync(require.resolve('../dist/editor.js'),'utf8'),ctx);
 return {ctx,state,actions,dataFor,fakeFields,form,elements,lists,failOnce:()=>studioFailure=true,get adding(){return adding},get shown(){return shown},get opened(){return opened},get toastText(){return toastText}};
}
test('new lesson offers immediate or scheduled route and opens real single occurrence from selected notes',async()=>{
 const u=testUI();u.actions.new({dataset:{day:'2027-01-10'}});
 assert.match(u.shown.html,/Start now/);assert.match(u.shown.html,/Schedule for later/);
 u.actions.startNowOptions();assert.match(u.shown.html,/One lesson, starting now/);assert.doesNotMatch(u.shown.html,/name="date"/);assert.match(u.shown.html,/Lesson format/);
 await u.shown.callback(u.dataFor({minutes:'12',formats:['audio','graphic'],path:'Personal learning',goal:'Understand',focus:'One concept'}));
 assert.equal(u.state.sessions.length,1);const made=u.state.sessions[0];assert.equal(made.date,'2026-12-31');assert.equal(made.until,made.date);assert.equal(made.time,'00:35');assert.equal(made.minutes,12);assert.equal(made.startedAt,new Date(now).toISOString());assert.equal(made.sourceIds[0],'m');assert.deepEqual(Array.from(made.days),[]);
 assert.equal(u.opened.s.id,made.id);assert.equal(u.opened.d,made.date);assert.match(u.toastText,/ready to start/);
});
test('invalid minutes or no format cannot accidentally save a new lesson',async()=>{
 const u=testUI();u.actions.new({dataset:{}});u.actions.startNowOptions();
 await assert.rejects(u.shown.callback(u.dataFor({minutes:'0',formats:['audio'],path:'Personal learning',goal:'Understand'})),/between 1 and 240/);
 await assert.rejects(u.shown.callback(u.dataFor({minutes:'20',formats:[],path:'Personal learning',goal:'Understand'})),/Pick at least one/);
 assert.equal(u.state.sessions.length,0);
});

test('top Learn now enters the immediate flow directly without changing the underlying page or asking for a schedule',async()=>{
 const u=testUI();u.actions.learnNow();
 assert.equal(u.shown.title,'Learn now');assert.match(u.shown.html,/Start now/);assert.doesNotMatch(u.shown.html,/Schedule for later/);
 u.shown.callback();assert.equal(u.shown.title,'Start learning now');assert.doesNotMatch(u.shown.html,/name="date"/);
 await u.shown.callback(u.dataFor({minutes:'5',formats:['audio'],path:'Personal learning',goal:'Understand'}));
 assert.equal(u.state.sessions.length,1);assert.equal(u.state.sessions[0].date,date);assert.equal(u.opened.d,date);
});

test('source filter keeps selections, counts matches, and auto-fills blank topic from one selected material',()=>{
 const u=testUI();for(let i=0;i<7;i++)u.state.materials.push({id:'x'+i,title:'Topic '+i,kind:'note'});
 const rows=[{textContent:'Study notes',hidden:false},{textContent:'Topic 0',hidden:false}],selected=[{value:'m'}];
 u.elements['#filterSources']={value:'topic'};u.elements['#plan-source-summary']={};u.elements['[name=title]']={value:''};u.lists['.material-option']=rows;u.lists['[name=source]:checked']=selected;
 u.actions.learnNow();assert.match(u.shown.html,/filterSources/);u.elements['#filterSources'].oninput();
 assert.equal(rows[0].hidden,true);assert.equal(rows[1].hidden,false);assert.match(u.elements['#plan-source-summary'].textContent,/1 material selected.*1 match/);
 u.form.change({target:{name:'source'}});assert.equal(u.elements['[name=title]'].value,'Study notes');
});
test('Add to library returns to Learn now with prior topic and source picks; cancel leaves draft untouched',()=>{
 const u=testUI();u.actions.learnNow();u.actions.addToPlan();assert.equal(u.adding,true);
 u.state.materials.push({id:'new',title:'Added note',kind:'note'});u.ctx.afterMaterial(['new']);
 assert.equal(u.shown.title,'Learn now');assert.match(u.shown.html,/value="m" checked/);assert.match(u.shown.html,/value="new" checked/);assert.match(u.shown.html,/My lesson/);
 u.fakeFields.source=['m','new'];u.actions.addToPlan();u.ctx.afterMaterial([]);assert.match(u.shown.html,/value="new" checked/);
 assert.equal(u.state.sessions.length,0);
});
test('time presets and custom minutes update selected feedback; Back preserves format, goal, focus and duration',()=>{
 const u=testUI(),pressed={};u.elements['[name=minutes]']={value:'25'};
 u.lists['[data-act=quickStudyMinutes]']=[5,10,20,30].map(n=>({dataset:{minutes:String(n)},setAttribute(k,v){pressed[n]=v},classList:{toggle(){}}}));
 u.actions.learnNow();u.shown.callback();u.actions.quickStudyMinutes({dataset:{minutes:'10'}});
 assert.equal(u.elements['[name=minutes]'].value,'10');assert.equal(pressed[10],'true');assert.equal(pressed[20],'false');
 u.elements['[name=minutes]'].value='17';u.elements['[name=minutes]'].oninput();assert.ok(Object.values(pressed).every(v=>v==='false'));
 Object.assign(u.fakeFields,{minutes:'17',formats:['audio','video','mindmap'],path:'Work',goal:'Practise a skill',focus:'Calculate profit'});u.elements['#start-now-goal']={open:true};u.actions.startNowBack();
 assert.equal(u.shown.title,'Learn now');u.shown.callback();assert.match(u.shown.html,/name="minutes" value="17"/);assert.match(u.shown.html,/value="video" checked/);assert.match(u.shown.html,/value="mindmap" checked/);assert.match(u.shown.html,/value="audio" checked/);assert.match(u.shown.html,/Work/);assert.match(u.shown.html,/Practise a skill/);assert.match(u.shown.html,/Calculate profit/);assert.match(u.shown.html,/id="start-now-goal" open/);assert.match(u.shown.html,/Cancel/);
});
test('failed opening after save retries the exact existing lesson instead of duplicating it',async()=>{
 const u=testUI();u.actions.learnNow();u.shown.callback();const start=u.shown.callback,f=u.dataFor({minutes:'5',formats:['audio'],path:'Personal learning',goal:'Understand'});
 u.failOnce();await assert.rejects(start(f),/Open failed/);assert.equal(u.state.sessions.length,1);await start(f);assert.equal(u.state.sessions.length,1);assert.equal(u.opened.s.id,u.state.sessions[0].id);
});

test('re-entering Learn now after cancelling starts a fresh draft without saving a session',()=>{
 const u=testUI();u.actions.learnNow();u.shown.callback();
 Object.assign(u.fakeFields,{minutes:'17',formats:['video'],path:'Work',goal:'Review',focus:'Previous draft'});
 u.actions.startNowBack();u.shown.callback();assert.match(u.shown.html,/Previous draft/);
 // The close action only hides the dialog; the next top action creates a fresh draft.
 u.actions.learnNow();u.shown.callback();assert.match(u.shown.html,/name="minutes" value="25"/);assert.match(u.shown.html,/value="audio" checked/);assert.doesNotMatch(u.shown.html,/Previous draft/);
 assert.equal(u.state.sessions.length,0);
});
test('multiple references survive matching search, Back and save; only ticked references are included',async()=>{
 const u=testUI();
 u.state.materials.push({id:'a',title:'Cost basics',kind:'note'},{id:'b',title:'Cost practice',kind:'note'},{id:'c',title:'Unrelated design',kind:'note'});
 const inputs=u.state.materials.map(m=>({value:m.id,checked:m.id==='m'}));
 const rows=u.state.materials.map((m,i)=>({textContent:m.title,hidden:false,querySelector:()=>inputs[i]}));
 u.lists['.material-option']=rows;u.lists['[name=source]']=inputs;
 Object.defineProperty(u.lists,'[name=source]:checked',{get:()=>inputs.filter(x=>x.checked)});
 u.elements['#filterSources']={value:''};u.elements['#plan-source-summary']={};
 u.actions.learnNow();assert.match(u.shown.html,/Choose one or more references/);assert.match(u.shown.html,/Select all matching/);assert.match(u.shown.html,/Clear selection/);
 u.elements['#filterSources'].value='cost';u.elements['#filterSources'].oninput();u.actions.selectMatchingReferences();
 assert.deepEqual(inputs.filter(x=>x.checked).map(x=>x.value),['m','a','b']);assert.match(u.elements['#plan-source-summary'].textContent,/3 materials selected.*2 matches/);
 u.fakeFields.source=inputs.filter(x=>x.checked).map(x=>x.value);u.shown.callback();
 assert.match(u.shown.html,/3 references selected/);assert.match(u.shown.html,/Cost basics/);assert.match(u.shown.html,/Cost practice/);assert.doesNotMatch(u.shown.html,/Unrelated design/);
 Object.assign(u.fakeFields,{minutes:'20',formats:['audio'],path:'Work',goal:'Understand',focus:'Costs'});u.actions.startNowBack();
 assert.match(u.shown.html,/id="filterSources" value="cost"/);assert.match(u.shown.html,/value="m" checked/);assert.match(u.shown.html,/value="a" checked/);assert.match(u.shown.html,/value="b" checked/);
 u.shown.callback();await u.shown.callback(u.dataFor({minutes:'20',formats:['audio'],path:'Work',goal:'Understand'}));
 assert.deepEqual(Array.from(u.state.sessions[0].sourceIds),['m','a','b']);
});
test('Clear selection clears all references including hidden matches and leaves other lesson inputs untouched',()=>{
 const u=testUI();u.state.materials.push({id:'a',title:'Another topic',kind:'note'});
 const inputs=[{value:'m',checked:true},{value:'a',checked:true}],rows=inputs.map((x,i)=>({textContent:i?'Another topic':'Study notes',hidden:false,querySelector:()=>x}));
 u.lists['.material-option']=rows;u.lists['[name=source]']=inputs;Object.defineProperty(u.lists,'[name=source]:checked',{get:()=>inputs.filter(x=>x.checked)});
 u.elements['#filterSources']={value:''};u.elements['#plan-source-summary']={};u.elements['[name=title]']={value:'Existing topic'};
 u.actions.new({dataset:{}});u.elements['#filterSources'].value='Another';u.elements['#filterSources'].oninput();u.actions.clearReferences();
 assert.ok(inputs.every(x=>!x.checked));assert.equal(u.elements['[name=title]'].value,'Existing topic');assert.match(u.elements['#plan-source-summary'].textContent,/0 materials selected/);
 u.fakeFields.source=[];assert.throws(()=>u.actions.startNowOptions(),/Choose at least one material/);assert.equal(u.state.sessions.length,0);
});
