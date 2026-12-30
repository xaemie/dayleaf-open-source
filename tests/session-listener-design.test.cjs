const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const Lessons=require('../dist/lessons.js'),Materials=require('../dist/materials.js'),D=require('../dist/core.js'),P=require('../dist/calendar.js'),A=require('../dist/audio-workshop.js')
const read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8')
const day='2026-12-30',lesson={id:'session-1',title:'Contrast',focus:'Poster contrast',goal:'Understand',path:'Work',date:day,until:day,time:'10:00',minutes:30,days:[],formats:['audio','graphic'],sourceIds:['m']}
const material={id:'m',kind:'note',title:'Design notes',body:'Contrast makes text distinguishable from its background.'}
const output={id:'recording-1',session:lesson.id,day,title:'Contrast podcast',format:'audio',audioMode:'podcast',audioScript:'A recorded lesson script.',mime:'audio/wav',file:true,bytes:1000,filename:'lesson.wav',runtimeSeconds:90.25,resume:{seconds:21.5,speed:1.25}}
const element=props=>({isConnected:true,textContent:'',value:'',events:{},setAttribute(){},classList:{toggle(){},add(){}},addEventListener(n,f){(this.events[n]||=[]).push(f)},async emit(n){for(const f of this.events[n]||[])await f()},...props})
function fixture(outputs=[]){
 const data={sessions:[lesson],materials:[material],outputs:structuredClone(outputs),done:[],profile:{type:0,level:'New to this',language:'English',tone:'Warm and conversational',path:'Work'}}
 const media=element({duration:90.25,currentTime:0,playbackRate:1,paused:true,ended:false,controls:true,pause(){this.paused=true;return this.emit('pause')},async play(){this.paused=false;await this.emit('play')}}),els={'#saved-lesson-audio':media,'#saved-listener-runtime':element(), '#saved-audio-status':element(),'#saved-listener-position':element(),'#saved-bookmark-note':element(),'#saved-bookmark-list':element(),'#as-standard-controls':element(),...Object.fromEntries(['ui','play','seek','elapsed','total','rate','back','forward','status'].map(k=>['#as-player-'+k,element()])),'#compact':element(),'#prompt':element()}
 const modal=element({open:true}),calls=[],actions={reviewSession:b=>calls.push(['practice',b.dataset.id,b.dataset.day])}
 let html='',title='',submitHandler
 const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const button=(a,t,i='',cls='outline',attrs='')=>'<button data-act="'+a+'" class="btn '+cls+'" '+attrs+'>'+t+'</button>'
 const c=vm.createContext({D,P,Lessons,Materials,DayleafAudio:A,data,modal,actions,Blob,URL:{createObjectURL:()=> 'blob:stored'},S:{file:async()=>new Blob(['wave']),safeLink:u=>u},$:(s)=>els[s]||null,esc,button,smallBtn:button,submit:t=>'<button>'+t+'</button>',external:(u,t)=>'<a href="'+u+'">'+t+'</a>',hint:t=>'<p>'+t+'</p>',note:t=>'<aside>'+t+'</aside>',foot:(...x)=>x.join(''),I:()=>'',attrs:(s,d)=>'data-id="'+s.id+'" data-day="'+d+'"',shortDate:d=>d,bytes:n=>n+' bytes',material:id=>data.materials.find(m=>m.id===id),session:id=>data.sessions.find(s=>s.id===id),sourceRow:m=>'<p>'+m.title+'</p>',Learner:{adaptationFor:()=>null},NotebookJobs:{onOpen:()=>null},show:(t,h,cb)=>{title=t;html=h;submitHandler=cb},done:()=>false,saving:false,viewerURL:null,update:async fn=>fn(data),fileControls:()=>'',previewFile:async()=>{},toast:()=>{},field:()=>'',fileMeta:()=>({})})
 const audio=read('audio-studio.js');vm.runInContext(audio.slice(audio.indexOf('function audioStudioTheme'),audio.indexOf('function audioStudioHeader'))+audio.slice(audio.indexOf('function audioStudioDialog'),audio.indexOf('function audioStudioStatus'))+audio.slice(audio.indexOf('function audioPlayerClock'),audio.indexOf('function audioWorkshopResult'))+audio.slice(audio.indexOf('function audioTranscriptMarkup'),audio.indexOf('function audioWorkshopEditor')),c)
 // Execute actual session and listener functions (no app init or unrelated library actions in this controlled DOM).
 const studio=read('studio.js');vm.runInContext(studio.slice(0,studio.indexOf('function sessionMenu')),c)
 const lib=read('library.js');vm.runInContext(lib.slice(lib.indexOf('// Saved recordings use'),lib.indexOf('Object.assign(actions,{\n  add:')),c)
 return {c,data,media,els,modal,calls,actions,get html(){return html},get title(){return title},get submitHandler(){return submitHandler}}
}
test('session route prioritises local creation, separates manual NotebookLM and keeps real actions',()=>{
 const x=fixture();vm.runInContext('studio(data.sessions[0],"2026-12-30","audio")',x.c)
 assert.match(x.html,/Study time: 30 min/)
 assert.match(x.html,/data-act="audioWorkshop" class="btn primary"/)
 assert.match(x.html,/<details class="session-disclosure manual-route"\s*>/)
 assert.match(x.html,/Nothing is sent automatically/)
 assert.match(x.html,/Add my finished lesson/)
 assert.equal((x.html.match(/class="btn primary"/g)||[]).length,1)
 vm.runInContext('studio(data.sessions[0],"2026-12-30","graphic")',x.c)
 assert.match(x.html,/<details class="session-disclosure manual-route" open>/)
 assert.match(x.html,/data-act="copy" class="btn primary"/)
 assert.doesNotMatch(x.html,/data-act="audioWorkshop"/)
})
test('saved recording is the direct primary and shows its real duration',()=>{
 const x=fixture([output]);vm.runInContext('studio(data.sessions[0],"2026-12-30","audio")',x.c)
 assert.match(x.html,/1 min 30 sec/)
 assert.match(x.html,/data-act="output" class="btn primary" data-id="recording-1"/)
 assert.match(x.html,/Keep listening/)
 assert.equal((x.html.match(/class="btn primary"/g)||[]).length,1)
})
test('saved listener opens exact local blob, restores position and speed, seeks and persists progress, then dispatches exact practice',async()=>{
 const x=fixture([output]);await vm.runInContext('viewOutput("recording-1")',x.c)
 assert.equal((x.html.match(/<audio\b/g)||[]).length,1)
 assert.match(x.html,/Read along/)
 assert.doesNotMatch(x.html,/voice setup|92 MB/)
 assert.equal(x.media.src,'blob:stored-recording'.replace('stored-recording','stored'))
 await x.media.emit('loadedmetadata')
 assert.equal(x.media.currentTime,21.5);assert.equal(x.media.playbackRate,1.25)
 await x.media.play();x.els['#as-player-forward'].onclick();assert.equal(x.media.currentTime,31.5)
 await x.media.emit('seeked')
 assert.equal(x.data.outputs[0].resume.seconds,31.5)
 x.els['#as-player-rate'].value='1.5';x.els['#as-player-rate'].onchange();await x.media.emit('ratechange')
 assert.equal(x.data.outputs[0].resume.speed,1.5)
 assert.equal(x.data.outputs[0].runtimeSeconds,90.25)
 await x.actions.savedAudioPractice({dataset:{id:lesson.id,day}})
 assert.deepEqual(x.calls,[['practice',lesson.id,day]])
})

test('saved audio completion remains truthful upon reopening, and custom controls have the same native fallback',async()=>{
 const finished={...output,resume:{seconds:90.25,speed:1.25,finished:true}},x=fixture([finished])
 await vm.runInContext('viewOutput("recording-1")',x.c)
 await x.media.emit('loadedmetadata')
 assert.equal(x.media.currentTime,0)
 assert.equal(x.data.outputs[0].resume.finished,true)
 assert.equal(x.data.outputs[0].resume.seconds,90.25)
 assert.match(x.html,/Play it again/)
 assert.match(x.html,/saved-listener-art/)
 assert.equal(x.media.controls,false)
 x.els['#as-standard-controls'].onclick();assert.equal(x.media.controls,true)
 x.els['#as-standard-controls'].onclick();assert.equal(x.media.controls,false)
 await x.media.play();x.media.currentTime=10;await x.media.emit('pause')
 assert.equal(x.data.outputs[0].resume.seconds,10);assert.equal(x.data.outputs[0].resume.finished,false)
 x.media.currentTime=90.25;x.media.ended=true;await x.media.emit('ended')
 assert.equal(x.data.outputs[0].resume.finished,true)
})
test('a saved document in another format does not displace creation of selected audio',()=>{
 const x=fixture([{...output,id:'picture',format:'graphic',title:'Illustration'}])
 // The real output row is already tested in library; give this narrow session DOM its row renderer.
 vm.runInContext('function outputRow(o){return "<p>"+o.title+"</p>"}; studio(data.sessions[0],"2026-12-30","audio")',x.c)
 assert.match(x.html,/data-act="audioWorkshop" class="btn primary"/)
 assert.match(x.html,/Other saved lessons \(1\)/)
 assert.equal((x.html.match(/class="btn primary"/g)||[]).length,1)
})
test('render progress is weighted by completed text, not segment count or an invented time estimate',()=>{
 const worker=read('vendor/kokoro/dayleaf-voice-worker.mjs'),studio=read('audio-studio.js')
 assert.match(worker,/completedText\+=text.length;report/)
 assert.match(worker,/Math.floor\(completedText\/totalText\*100\)/)
 assert.match(studio,/speech text processed/)
 assert.match(studio,/Putting your audio together/)
 assert.match(studio,/worker\?\.terminate\(\)/)
 assert.match(studio,/Long recordings need more time/)
})

test('saved audio bookmarks are exact local timestamps, editable by deletion, and related recordings open by explicit action',async()=>{
 const second={...output,id:'recording-2',title:'Second recording',resume:{seconds:0,speed:1}}
 const x=fixture([output,second]);await vm.runInContext('viewOutput("recording-1")',x.c)
 await x.media.emit('loadedmetadata')
 assert.match(x.html,/Save this moment/);assert.match(x.html,/Listen next/);assert.match(x.html,/Second recording/)
 x.media.currentTime=17.25;x.els['#saved-bookmark-note'].value='Important idea'
 await x.actions.savedAudioBookmark()
 const bookmark=x.data.outputs[0].audioBookmarks[0]
 assert.equal(bookmark.seconds,17.25);assert.equal(bookmark.note,'Important idea')
 assert.match(x.els['#saved-bookmark-list'].innerHTML,/data-seconds="17.25"/)
 await x.actions.savedAudioBookmarkRemove({dataset:{bookmark:bookmark.id}})
 assert.equal(x.data.outputs[0].audioBookmarks.length,0)
 await x.actions.savedAudioNext({dataset:{id:'recording-2'}})
 assert.equal(x.title,'Second recording')
})
test('session study notes and video outline render actual matching excerpts and a source link, without pretending the video exists',()=>{
 const x=fixture();x.data.sessions[0].focus='Contrast';x.data.profile.studyGoal={intention:'Apply it at work'}
 vm.runInContext('studio(data.sessions[0],"2026-12-30","audio");lessonStudyGuide(false)',x.c)
 assert.match(x.html,/Contrast makes text distinguishable/)
 assert.match(x.html,/Open original material/)
 assert.match(x.html,/Pick one work decision/)
 assert.match(x.html,/Download study notes/)
 vm.runInContext('lessonStudyGuide(true)',x.c)
 assert.match(x.html,/Video outline · not a video file/)
 assert.match(x.html,/Contrast makes text distinguishable/)
 assert.match(x.html,/Download video plan/)
 assert.match(x.html,/no video generation or automatic upload/)
})
