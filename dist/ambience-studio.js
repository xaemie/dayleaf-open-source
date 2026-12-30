/* Sound design controls embedded in the audio lesson. */
let ambientJob=null
function ambientMarkup(w){
  const a=w.ambient||{layers:[],prompt:'',volume:12,duck:true,seed:93821,seconds:30}
  w.ambient=a
  const options=DayleafAmbience.sounds.map(s=>'<label class="sound-choice"><input type="checkbox" name="soundLayer" value="'+esc(s.id)+'" '+(a.layers.includes(s.id)?'checked':'')+'> <span>'+esc(s.name)+'</span></label>').join('')
  return '<details class="as-option sound-studio"><summary><span class="as-option-icon">'+I('audio',20)+'</span><span class="as-option-title"><strong>Set the mood</strong><small>Optional background sounds</small></span><span class="as-chevron" aria-hidden="true">'+I('down',19)+'</span></summary><div class="as-option-body">'+
    '<p>Describe the sound you want, or choose and blend sound layers. The built-in generator creates original sound textures on this device. Add your own recording for sounds outside its library.</p>'+
    '<label>Describe your sound<input id="sound-prompt" name="soundPrompt" maxlength="400" placeholder="Gentle rain, a fireplace and soft wind" value="'+esc(a.prompt)+'"></label>'+
    foot(button('ambientApplyPrompt','Make my sound','sparkle','outline'),button('ambientClear','Just the voices','','text'))+
    '<div class="sound-options" aria-label="Sound layers">'+options+'</div>'+
    '<p class="hint">Mix up to five sounds or keep just the voices.</p>'+
    '<div class="fields"><label>Sound volume <span id="ambient-volume-label">'+a.volume+'%</span><input id="ambient-volume" type="range" name="ambientVolume" min="0" max="35" step="1" value="'+a.volume+'"></label>'+
    '<label><span>Length of separate sound file</span><select id="ambient-duration" name="ambientDuration">'+[10,30,60,120,300,600].map(n=>'<option value="'+n+'" '+(a.seconds===n?'selected':'')+'>'+(n<60?n+' seconds':n/60+' minutes')+'</option>').join('')+'</select></label></div>'+
    '<label class="sound-choice"><input id="ambient-duck" type="checkbox" name="ambientDuck" '+(a.duck?'checked':'')+'> Automatically lower the sound when the hosts speak</label>'+
    '<label>Or add your own sound file<input id="ambient-file" name="ambientFile" type="file" accept="audio/*,.wav,.mp3,.ogg,.m4a,.aac,.flac"></label>'+
    '<p class="hint" id="ambient-file-label">'+(w.customAmbient?'Using '+esc(w.customAmbient.name):'Optional. Use a recording you have permission to use, up to two minutes and 20 MB.')+'</p>'+
    '<div id="ambient-status" class="hint" role="status" aria-live="polite"></div>'+
    '<audio id="ambient-preview" controls preload="metadata" hidden></audio>'+
    foot(button('ambientPreview','Hear a 10-second sample','headphones','outline'),button('ambientDownload','Download sound (WAV)','download','outline'),button('ambientCancel','Cancel sound','','text'))+
    '</div></details>'
}
function ambientRead(w){
  if(!w?.ambient)return
  const a=w.ambient
  a.layers=$$('input[name=soundLayer]:checked').slice(0,5).map(x=>x.value)
  a.prompt=$('#sound-prompt')?.value||''
  a.volume=Number($('#ambient-volume')?.value??12)
  a.duck=!!$('#ambient-duck')?.checked
  a.seconds=Number($('#ambient-duration')?.value||30)
  return a
}
function ambientBind(w){
  const root=$('.sound-studio');if(!root)return
  const status=$('#ambient-status')
  root.addEventListener('change',e=>{
    if(e.target.matches('[name=soundLayer]')&&$$('input[name=soundLayer]:checked').length>5){e.target.checked=false;status.textContent='Choose up to five sound layers.'}
    ambientRead(w)
  })
  $('#ambient-volume').addEventListener('input',()=>{$('#ambient-volume-label').textContent=$('#ambient-volume').value+'%';ambientRead(w)})
  $('#ambient-file').addEventListener('change',async e=>{
    const f=e.target.files?.[0];if(!f)return
    const label=$('#ambient-file-label')
    status.textContent='Reading your audio file on this device…';w.ambientLoading=true
    try{
      if(f.size>20*1024*1024)throw Error('Choose an audio file under 20 MB.')
      const url=URL.createObjectURL(f),a=new Audio()
      let duration
      try{duration=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Could not read the sound length.')),10000);a.onloadedmetadata=()=>{clearTimeout(timer);resolve(a.duration)};a.onerror=()=>{clearTimeout(timer);reject(Error('Choose a playable audio file.'))};a.preload='metadata';a.src=url})}
      finally{a.removeAttribute('src');URL.revokeObjectURL(url)}
      if(!Number.isFinite(duration)||duration<.3||duration>120)throw Error('Choose a recording between 0.3 seconds and 2 minutes.')
      const ctx=new OfflineAudioContext(1,Math.ceil(duration*24000),24000)
      const decoded=await ctx.decodeAudioData(await f.arrayBuffer())
      const node=ctx.createBufferSource();node.buffer=decoded;node.connect(ctx.destination);node.start()
      const rendered=await ctx.startRendering()
      if(rendered.length>120*24000)throw Error('Choose a sound under two minutes.')
      const samples=new Float32Array(rendered.getChannelData(0))
      w.customAmbient={name:f.name,samples}
      if(label.isConnected)label.textContent='Using '+f.name+' · loops softly under the lesson.'
      if(status.isConnected)status.textContent='Your sound is ready to preview.'
    }catch(err){e.target.value='';status.textContent=String(err.message||err)}finally{w.ambientLoading=false}
  })
  const b=$('[data-act=ambientCancel]');if(b)b.disabled=true
}
function ambientPlayBlob(blob){
  const p=$('#ambient-preview');if(!p)return
  if(p.dataset.objecturl)URL.revokeObjectURL(p.dataset.objecturl)
  const url=URL.createObjectURL(blob);p.src=url;p.dataset.objecturl=url;p.hidden=false
}
function ambientCancel(){if(ambientJob){ambientJob.worker.terminate();ambientJob.reject(Error('Sound generation cancelled.'));ambientJob=null}}
async function ambientRender(w,seconds,save){
  if(ambientJob)throw Error('A sound is already being created.')
  if(w.ambientLoading)throw Error('Wait for your audio file to finish loading.')
  const a=ambientRead(w),status=$('#ambient-status'),cancel=$('[data-act=ambientCancel]')
  if(!a.layers.length&&!w.customAmbient)throw Error('Choose a sound layer or add an audio file before generating a background.')
  if(a.volume===0)throw Error('Raise the background volume to hear the sound.')
  const worker=new Worker(new URL('./ambience-worker.js',location.href))
  const controls=$$('.sound-studio button').filter(b=>b!==cancel),old=controls.map(b=>b.disabled)
  controls.forEach(b=>b.disabled=true);cancel.disabled=false
  status.textContent='Generating your sound on this device…'
  try{
    const r=await new Promise((resolve,reject)=>{ambientJob={worker,reject};worker.onmessage=({data:m})=>m.type==='ready'?resolve(m):reject(Error(m.message));worker.onerror=()=>reject(Error('The background sound engine could not start.'));worker.postMessage({seconds,config:a,custom:w.customAmbient?.samples})})
    const b=new Blob([DayleafAudio.wavHeader(r.samples),...r.parts],{type:'audio/wav'})
    if(save)download(b,'DayLeaf-background-'+seconds+'s.wav');else ambientPlayBlob(b)
    if(status.isConnected)status.textContent='Created '+seconds+' seconds of original background sound. '+(save?'Download ready.':'Press play to hear it.')
  }catch(e){if(status.isConnected)status.textContent=e.message}
  finally{worker.terminate();ambientJob=null;controls.forEach((b,i)=>b.disabled=old[i]);cancel.disabled=true}
}
Object.assign(actions,{
 ambientApplyPrompt:()=>{
  const w=audioWorkshop,a=ambientRead(w),status=$('#ambient-status')
  const result=DayleafAmbience.prompt(a.prompt)
  if(!result.recognized){status.textContent='This sound is not in the built-in library yet. Choose the closest layers, or add your own recording.';return}
  $$('input[name=soundLayer]').forEach(x=>x.checked=result.layers.includes(x.value))
  a.layers=result.layers
  status.textContent=result.label?'Matched built-in layers: '+result.label+'. Preview the blend below.':'No generated layers selected.'
 },
 ambientClear:()=>{
  const w=audioWorkshop;$$('input[name=soundLayer]').forEach(x=>x.checked=false)
  $('#sound-prompt').value='';$('#ambient-file').value='';w.customAmbient=null;$('#ambient-file-label').textContent='Optional. Add a recording you have permission to use, up to two minutes and 20 MB.'
  const p=$('#ambient-preview');p.pause();if(p.dataset.objecturl)URL.revokeObjectURL(p.dataset.objecturl);p.removeAttribute('src');p.hidden=true
  ambientRead(w);$('#ambient-status').textContent='Voice-only lesson selected.'
 },
 ambientPreview:()=>ambientRender(audioWorkshop,10,false),
 ambientDownload:()=>ambientRender(audioWorkshop,ambientRead(audioWorkshop).seconds,true),
 ambientCancel
})
