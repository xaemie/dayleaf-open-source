const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const A=require('../dist/audio-workshop.js'),Themes=require('../dist/themes.js'),Lessons=require('../dist/lessons.js'),Ambience=require('../dist/ambience.js')
const read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8')
const day='2026-12-30',mat={id:'m',title:'Studio notes',body:'Contrast means a visible difference between text and its background. Strong contrast helps readers find the headline on a poster. Profit means the amount left after all costs are paid.'}
const lesson={id:'s',title:'Contrast',focus:'Contrast',minutes:30}
const attrs=()=>'',esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
function element(props={}){
 const e={value:'',textContent:'',innerHTML:'',hidden:false,disabled:false,isConnected:true,attributes:{},events:{},classes:new Set(),setAttribute(k,v){this.attributes[k]=String(v)},removeAttribute(k){delete this.attributes[k]},addEventListener(name,f){(this.events[name]||=[]).push(f)},emit(name){for(const f of this.events[name]||[])f()},classList:{toggle(name,on){if(on)e.classes.add(name);else e.classes.delete(name)},add(name){e.classes.add(name)}},...props}
 return e
}
function app(type=0,theme='auto',hostname='site.local'){
 const actions={},modal=element(),form={},script=element(),length=element(),estimate=element(),guidance=element(),submit=element({lastChild:{nodeType:3,textContent:''}}),speed=element({value:'1'}),more=element(),stop=element(),storage=new Map(),audio=element({paused:true,ended:false,controls:true,currentTime:0,duration:9.19,playbackRate:1,async play(){this.paused=false;this.emit('play')},pause(){this.paused=true;this.emit('pause')}}),current={s:lesson,day,materials:[mat],format:'audio'},data={profile:{type,visualTheme:theme},outputs:[]},saved=[],downloads=[],calls=[],voiceSummary=element(),voiceStatus=element({isConnected:false}),meter=element(),status=element(),player={}
 for(const name of ['ui','play','seek','elapsed','total','rate','back','forward','status'])player[name]=element()
 player.rate.value='1'
 const standard=element()
 let title='',html='',onSubmit
 const lookup={
  '#audio-script':script,'#audio-length':length,'#form':form,'[name=speed]':speed,'#modal button[type=submit]':submit,'#as-estimate-number':estimate,'#as-duration-note':guidance,'[data-act=audioMoreMaterial]':more,'[data-act=cancelAudioRender]':stop,'#voice-readiness-summary':voiceSummary,'#voice-model-status':voiceStatus,'#audio-main-meter':meter,'#audio-progress':status,'#as-standard-controls':standard,'#local-lesson-audio':audio,...Object.fromEntries(Object.entries(player).map(([k,v])=>['#as-player-'+k,v]))
 }
 const c=vm.createContext({actions,modal,current,data,demoProfile:{type:0},DayleafAudio:A,DayleafThemes:Themes,DayleafAmbience:Ambience,Lessons,Learner:{adaptationFor:()=>null},location:{hostname},window:{},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},FormData:class{get(n){return n==='speed'?speed.value:n==='voiceA'?'af_heart':n==='voiceB'?'af_bella':n==='script'?script.value:''}has(){return true}},esc,I:(name)=>'<svg aria-hidden="true"><title>'+name+'</title></svg>',button:(act,label,icon='',cl='outline',a='')=>'<button type="button" data-act="'+act+'" class="btn '+cl+'" '+a+'>'+label+'</button>',field:()=>'',external:()=>'',foot:(...x)=>x.join(''),hint:t=>'<p>'+t+'</p>',submit:t=>'<button class="btn primary" type="submit">'+t+'</button>',VoiceModel:{has:async()=>false,getHandle:async()=>null,localStatus:async()=>false,temporaryFile:()=>null},D:{id:()=> 'recording-id'},update:async(fn,files)=>{fn(data);saved.push(...files)},Blob,URL:{createObjectURL:()=> 'blob:test-recording'},bytes:n=>n+' bytes',studio:()=>{},session:id=>({id}),download:(blob,name)=>downloads.push({blob,name}),toast:()=>{},$:(s)=>lookup[s]||null,$$:()=>[],show:(h,markup,cb)=>{title=h;html=markup;onSubmit=cb;script.value=markup.match(/<textarea name="script"[^>]*>([\s\S]*?)<\/textarea>/)?.[1]||''}})
 vm.runInContext(read('ambience-studio.js'),c)
 // The app's actual ambience reader/binder is already regression-tested elsewhere;
 // hold its existing state during mode switches in this controlled DOM.
 vm.runInContext('ambientRead=w=>w.ambient;ambientBind=()=>{}',c)
 vm.runInContext(read('audio-studio.js'),c)
 actions.edit=arg=>calls.push(['edit',arg.dataset.id]);actions.reviewSession=arg=>calls.push(['practice',arg.dataset.id])
 return {c,actions,modal,current,data,script,length,estimate,guidance,more,stop,submit,storage,audio,player,standard,voiceSummary,voiceStatus,meter,status,calls,saved,downloads,get html(){return html},get title(){return title},get onSubmit(){return onSubmit}}
}

test('audio creation is a real profile-specific studio with one main action and three accessible choices',()=>{
 for(const [type,theme,art] of [[0,'auto','artwork/explorer-gallery.webp'],[1,'auto','artwork/planner-gallery.webp'],[2,'auto','maker-raised.webp'],[3,'auto','artwork/storyteller-gallery.webp'],[null,'original','raised-hero-leaf.webp'],[0,'original','artwork/explorer-gallery.webp'],[0,'storyteller','artwork/explorer-gallery.webp']]){
  const appView=app(type,theme);appView.actions.audioWorkshop()
  assert.equal(appView.title,'Create audio in Day Leaf')
  assert.ok(appView.modal.classes.has('audio-studio-dialog'))
  assert.match(appView.html,new RegExp('src="'+art+'"'));assert.ok(fs.statSync(path.join(__dirname,'../dist',art)).size>0)
  assert.equal((appView.html.match(/type="submit"/g)||[]).length,1)
  assert.equal((appView.html.match(/class="btn primary"/g)||[]).length,1)
  assert.match(appView.html,/Podcast[\s\S]*Two-host debate[\s\S]*Solo presenter/)
  assert.equal((appView.html.match(/data-mode="[^"]+" aria-pressed="true"/g)||[]).length,1)
  assert.match(appView.html,/Estimated listening[\s\S]*30 min<\/strong><span>Study target/)
  assert.match(appView.html,/Listen now/);assert.match(appView.html,/Add study material/)
  assert.match(appView.length.textContent,/Study target: 30 min/)
  assert.ok(appView.html.indexOf('Device voices')>appView.html.indexOf('Listen now'))
  assert.match(appView.html,/<details class="as-option as-voice-options">/)
  assert.match(appView.html,/<details class="as-option sound-studio">/)
  assert.match(appView.html,/<details class="as-option audio-transcript">/)
  assert.doesNotMatch(appView.html,/<details[^>]*\bopen(?:[ >])/)
 }
})
test('switching formats preserves each edited transcript, chooses the correct mode and keeps source focus',()=>{
 const v=app();v.actions.audioWorkshop()
 const original=v.script.value;assert.match(original,/Host B: I would keep the delicate palette/)
 v.script.value='Host A: My edited debate.\\nHost B: My second line.';v.script.oninput()
 v.actions.audioMode({dataset:{mode:'podcast'}});assert.match(v.script.value,/Welcome to the Day Leaf podcast/)
 v.actions.audioMode({dataset:{mode:'solo'}});assert.doesNotMatch(v.script.value,/Host [AB]:/)
 v.actions.audioMode({dataset:{mode:'debate'}});assert.equal(v.script.value,'Host A: My edited debate.\\nHost B: My second line.')
 assert.equal(v.storage.get('dayleaf-audio-mode'),'debate')
 assert.doesNotMatch(v.html,/Profit means/)
 v.actions.audioResetDraft();assert.equal(v.script.value,original)
 v.actions.audioMoreMaterial();assert.deepEqual(v.calls.at(-1),['edit','s'])
})
test('empty focused evidence has an actionable recovery, explicit source recap, and add-material route before voice setup',async()=>{
 const v=app();v.current.s={...lesson,title:'Volcanoes',focus:'Volcanoes'};v.actions.audioWorkshop()
 assert.ok(v.script.value);assert.equal(v.submit.disabled,false);assert.match(v.html,/Ideas for:.*Source overview/);assert.match(v.html,/imagined ways to use it separately/)
 v.actions.audioAdjustTopic()
 assert.equal(v.title,'Choose what to record');assert.match(v.html,/Make audio from this material/);assert.match(v.html,/Paste or write my own words/)
 v.actions.audioSourceRecap({dataset:{id:'m'}})
 assert.equal(v.title,'Create audio in Day Leaf')
 assert.match(v.html,/Source recap: Studio notes/)
 assert.match(v.script.value,/Contrast means/)
 assert.doesNotMatch(v.script.value,/Volcanoes/)
 v.actions.audioOriginalScope()
 assert.ok(v.script.value);assert.match(v.html,/Ideas for:.*Source overview/)
 v.actions.audioMoreMaterial();assert.deepEqual(v.calls.at(-1),['edit','s'])
})
test('no readable text shows add material or paste words, never a fake audio draft',async()=>{
 const v=app();v.current.materials=[{id:'raw',title:'Unreadable recording',kind:'audio'}];v.actions.audioWorkshop()
 assert.equal(v.script.value,'');assert.equal(v.submit.disabled,false)
 await v.onSubmit({get:n=>n==='script'?'':n==='speed'?1:'af_heart'})
 assert.equal(v.title,'Choose what to record');assert.match(v.html,/Material that needs readable text/);assert.match(v.html,/Add study material/);assert.match(v.html,/Paste or write my own words/)
 assert.doesNotMatch(v.html,/Make audio from this material/)
 v.actions.audioPasteWords();assert.equal(v.title,'Create audio in Day Leaf')
 v.script.value='My own supplied study words.';v.script.oninput()
 assert.equal(v.submit.disabled,false);assert.match(v.guidance.textContent,/own transcript/)
})
test('the compact advanced writer exists only in the installable local app',()=>{
 let v=app(0,'auto','127.0.0.1');v.actions.audioWorkshop();assert.match(v.html,/<details class="as-option ">[\s\S]*Write with AI \(optional\)/)
 v=app();v.actions.audioWorkshop();assert.doesNotMatch(v.html,/Write with AI \(optional\)/)
})
test('result uses one real audio element; play, seek, skip, playback speed and standard-controls fallback act on it',async()=>{
 const v=app();v.actions.audioWorkshop();v.actions.audioMode({dataset:{mode:'podcast'}})
 vm.runInContext("audioWorkshop.blob=new Blob([new Uint8Array(440)],{type:'audio/wav'});audioWorkshop.runtime=9.19;audioWorkshopResult(audioWorkshop)",v.c)
 assert.equal(v.title,'Your Day Leaf audio is ready')
 assert.ok(v.modal.classes.has('audio-studio-result'))
 assert.equal((v.html.match(/<audio\b/g)||[]).length,1)
 assert.match(v.html,/0 min 09 sec/);assert.match(v.html,/One continuous recording/)
 assert.match(v.html,/Try practice questions/);assert.match(v.html,/Save my audio/);assert.match(v.html,/Download audio \(WAV\)/)
 assert.doesNotMatch(v.html,/How fast they speak|Write with AI \(optional\)|Get voices or listen now/)
 assert.equal(v.audio.src,'blob:test-recording');assert.equal(v.audio.controls,false);assert.equal(v.audio.hidden,true)
 assert.equal(v.player.ui.hidden,false)
 await v.player.play.onclick();assert.equal(v.audio.paused,false);assert.equal(v.player.play.attributes['aria-label'],'Pause audio')
 v.player.seek.value='4';v.player.seek.oninput();assert.equal(v.audio.currentTime,4);assert.equal(v.player.elapsed.textContent,'0:04')
 v.player.forward.onclick();assert.equal(v.audio.currentTime,9.19)
 v.player.back.onclick();assert.equal(v.audio.currentTime,0)
 v.player.rate.value='1.5';v.player.rate.onchange();assert.equal(v.audio.playbackRate,1.5)
 v.standard.onclick();assert.equal(v.audio.controls,true);assert.equal(v.audio.hidden,false);assert.equal(v.player.ui.hidden,true)
 v.standard.onclick();assert.equal(v.audio.controls,false);assert.equal(v.player.ui.hidden,false)
 await v.player.play.onclick();assert.equal(v.audio.paused,true)
 v.actions.audioDownloadWav();assert.match(v.downloads[0].name,/-podcast\.wav$/);assert.equal(v.downloads[0].blob.size,440)
 await v.actions.audioSaveResult();assert.equal(v.data.outputs[0].runtimeSeconds,9.19);assert.equal(v.data.outputs[0].audioMode,'podcast');assert.equal(v.saved[0][1].size,440)
 v.actions.audioPracticeLesson();assert.deepEqual(v.calls.at(-1),['practice','s'])
})
test('progress and cancellation controls expose actual state in the primary creation panel',()=>{
 const v=app();v.actions.audioWorkshop()
 vm.runInContext("audioStudioProgress('Creating your complete lesson · 42%',42,true)",v.c)
 assert.equal(v.status.textContent,'Creating your complete lesson · 42%')
 assert.equal(v.meter.value,42);assert.equal(v.meter.hidden,false);assert.equal(v.stop.hidden,false);assert.equal(v.stop.disabled,false)
 vm.runInContext("audioStudioProgress('Natural voices ready.',100,false)",v.c)
 assert.equal(v.meter.hidden,true);assert.equal(v.stop.hidden,true)
})
test('studio CSS is scoped, responsive and protects keyboard, reduced-motion and native-player use',()=>{
 const css=read('style.css'),block=css.slice(css.indexOf('/* Day Leaf 0.5.7 listening studio.'))
 assert.ok(block.includes('dialog.audio-studio-dialog{width:min(920px,96vw)'))
 assert.match(block,/as-workspace\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(250px,0\.82fr\)/)
 assert.match(block,/@media\(max-width:700px\)[\s\S]*\.as-workspace\{grid-template-columns:1fr/)
 assert.match(block,/@media\(max-width:360px\)/);assert.match(block,/prefers-reduced-motion:reduce/)
 assert.match(block,/forced-colors:active/);assert.match(block,/focus-visible/)
 assert.equal((block.match(/\{/g)||[]).length,(block.match(/\}/g)||[]).length)
 assert.ok(read('sw.js').includes("dayleaf-shell-v"+require('../package.json').version))
})

test('quick and full targets preserve separately edited podcast, debate and solo scripts',()=>{
 const v=app();v.actions.audioWorkshop()
 assert.match(v.html,/Quick review · 5 min/);assert.match(v.html,/Plan time · 30 min/);assert.match(v.html,/Natural-voice recording is not bundled/)
 v.script.value='Host A: The full-length edited lesson.';v.script.oninput()
 v.actions.audioTarget({dataset:{minutes:'5'}})
 assert.match(v.length.textContent,/Study target: 5 min/)
 assert.notEqual(v.script.value,'Host A: The full-length edited lesson.')
 v.script.value='Host A: Quick edited review.';v.script.oninput()
 v.actions.audioMode({dataset:{mode:'podcast'}})
 v.actions.audioMode({dataset:{mode:'debate'}})
 assert.equal(v.script.value,'Host A: Quick edited review.')
 v.actions.audioTarget({dataset:{minutes:'30'}})
 assert.equal(v.script.value,'Host A: The full-length edited lesson.')
 v.actions.audioTarget({dataset:{minutes:'99'}})
 assert.match(v.length.textContent,/Study target: 30 min/)
})

test('retry reads an existing local file, appends extracted words and prepares an honest overview',async()=>{
 const v=app(),m={id:'pdf',title:'Book',filename:'book.pdf',kind:'book',file:true}
 v.current.s={...lesson,title:'Volcanoes',focus:'Volcanoes'};v.current.materials=[m];v.data.materials=[m]
 v.c.File=File;v.c.S={file:async()=>new File(['pdf bytes'],'book.pdf')};v.c.Materials={extract:async(f,opts)=>{assert.equal(f.name,'book.pdf');assert.equal(opts.recognise,true);return {passages:[{location:'Page 1',text:'A workflow sets out each responsible person and step.'}],status:'extracted',message:'Text read'}}};v.c.fail=e=>{throw e};v.modal.open=true
 v.c.update=async fn=>fn(v.data)
 v.actions.audioWorkshop();await v.onSubmit({get:n=>n==='script'?'':n==='speed'?1:'af_heart'})
 assert.match(v.html,/Try reading file text/);await v.actions.audioReadFile({dataset:{id:'pdf'},textContent:'Try reading file text'})
 assert.match(v.html,/Ideas for:.*Source overview/);assert.match(v.script.value,/A workflow sets out/);assert.equal(v.data.materials[0].passages[0].location,'Page 1');assert.equal(v.data.materials[0].file,true)
})

test('optional extra reference control shows actual counts and restores exact draft',()=>{
 const v=app();v.current.materials=[mat,{id:'b',title:'Cookbook',body:'Prepare ingredients before cooking.'}]
 v.actions.audioWorkshop();const strict=v.script.value;assert.match(v.html,/1 of 2 selected references used/);assert.match(v.html,/Borrow ideas from more references/);assert.doesNotMatch(strict,/Cookbook/)
 v.actions.audioRelatedReferences();assert.match(v.html,/2 of 2 selected references used/);assert.match(v.html,/Borrowed idea/);assert.match(v.script.value,/Cookbook/);assert.match(v.html,/Stick to matching references/)
 v.actions.audioRelatedReferences();assert.equal(v.script.value,strict);assert.match(v.html,/1 of 2 selected references used/)
})

test('public edition speaks with a real installed-device voice API and exports current script in a local Blob (mock browser)',async()=>{
 const v=app();v.actions.audioWorkshop()
 const spoken=[];const start=element(),stop=element(),status=element();
 v.c.clearTimeout=clearTimeout;v.c.setTimeout=setTimeout;
 const old=v.c.$;
 v.c.$=s=>({'#device-voice-status':status,'[data-act=audioDeviceListen]':start,'[data-act=audioDeviceStop]':stop}[s]||old(s));
 v.c.window={SpeechSynthesisUtterance:function(text){this.text=text},speechSynthesis:{getVoices:()=>[{name:'Cloud',lang:'en-US',localService:false},{name:'Local',lang:'en-US',localService:true}],cancel(){},speak(u){spoken.push(u)}}};
 await v.actions.audioDeviceListen();
 assert.equal(spoken.length,1);assert.equal(spoken[0].voice.name,'Local');
 assert.ok(spoken[0].text.length);
 v.actions.audioDeviceStop();
 v.script.value='An original example for the public edition.';v.script.oninput();
 v.actions.audioScriptDownload();
 assert.equal(v.downloads[0].name,'DayLeaf-dialogue.txt');
 assert.equal(await v.downloads[0].blob.text(),v.script.value);
});
