/* Optional local document extraction. No files leave the device. */
const Extractors=(()=>{
  const abort=signal=>{if(signal?.aborted)throw Error('Extraction cancelled')}
  let pdfPromise,ocrPromise
  const local=path=>new URL(path,document.baseURI).href
  async function ocr(){throw Error('Automatic picture text recognition is not bundled. Read the original or paste notes.')}
  async function pdf(file,{signal,onProgress=()=>{},recognise=false}={}){
    abort(signal)
    if(!pdfPromise)pdfPromise=import('./vendor/pdf/pdf.min.mjs').catch(e=>{pdfPromise=null;throw e})
    const lib=await pdfPromise
    lib.GlobalWorkerOptions.workerSrc=local('vendor/pdf/pdf.worker.min.mjs')
    const task=lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,disableFontFace:true,enableXfa:false,stopAtErrors:true,useSystemFonts:true,cMapUrl:local('vendor/pdf/cmaps/'),cMapPacked:true,standardFontDataUrl:local('vendor/pdf/standard_fonts/'),wasmUrl:local('vendor/pdf/wasm/')})
    const stop=()=>task.destroy().catch(()=>{})
    signal?.addEventListener('abort',stop,{once:true})
    const output=[];let scanned=0,ocrPages=0,chars=0
    try{
      const doc=await task.promise;const max=Math.min(doc.numPages,100)
      let bookMetadata=null
      if(typeof DayleafBookMetadata!=='undefined'){
        let timeout
        try{const raw=await Promise.race([doc.getMetadata(),new Promise(resolve=>{timeout=setTimeout(()=>resolve(null),1800)})]);if(raw)bookMetadata=DayleafBookMetadata.pdfFields(raw)}catch{}finally{clearTimeout(timeout)}
      }
      for(let i=1;i<=max&&chars<2000000;i++){
        abort(signal);onProgress('Reading PDF page '+i+' of '+max)
        const page=await doc.getPage(i);const contents=await page.getTextContent()
        let text=contents.items.map(x=>(x.str||'')+(x.hasEOL?'\n':' ')).join('').trim(),label='PDF page '+i
        if(text.length<20){scanned++
        }
        if(text){for(const part of text.match(/[\s\S]{1,4000}/g)||[]){output.push({location:label,text:part.trim()});chars+=part.length}}
        page.cleanup()
      }
      const message='Read '+max+' of '+doc.numPages+' PDF pages locally.'+(scanned?' '+scanned+' page(s) had little/no text; automatic OCR is not bundled. Read the original pages or add notes for unreadable pages.':'')+(doc.numPages>100?' Add a smaller excerpt for later pages.':'')
      return {passages:output.slice(0,500),status:output.length?'extracted':'manual',message,bookMetadata}
    }finally{signal?.removeEventListener('abort',stop);await task.destroy().catch(()=>{})}
  }
  // Read only browser-decoded media information. Playback is not speech transcription.
  async function media(file,{kind='audio',signal,onProgress=()=>{},timeout=6000}={}){
    abort(signal);if(typeof document==='undefined')return null
    const node=document.createElement(kind==='video'?'video':'audio'),url=URL.createObjectURL(file)
    onProgress('Reading local media information')
    return new Promise(resolve=>{
      let finished=false
      const finish=value=>{if(finished)return;finished=true;clearTimeout(timer);signal?.removeEventListener('abort',stop);node.onloadedmetadata=node.onerror=null;node.removeAttribute('src');node.load();URL.revokeObjectURL(url);resolve(value)}
      const stop=()=>finish(null),timer=setTimeout(stop,timeout)
      node.preload='metadata';signal?.addEventListener('abort',stop,{once:true})
      node.onloadedmetadata=()=>{
        const duration=Number.isFinite(node.duration)&&node.duration>0?node.duration:null
        const width=kind==='video'&&node.videoWidth>0?node.videoWidth:0,height=kind==='video'&&node.videoHeight>0?node.videoHeight:0
        finish(duration===null&&!width?null:{kind,duration,width,height})
      }
      node.onerror=stop;node.src=url
      if(signal?.aborted)stop()
    })
  }
  async function frameText(){throw Error('Automatic frame text recognition is not bundled. Add a visual note instead.')}
  // Optional Vosk speech engine: selected files and model stay in memory, not a cloud speech service.
  let voskPromise
  function loadVosk(){return Promise.reject(Error('Automatic speech recognition is not bundled. Import a transcript instead.'))}
  async function validateSpeechModel(file,{signal,onProgress=()=>{}}={}){
    if(!file?.size||file.size>85*1024*1024)throw Error('Choose a compatible small Vosk .tar.gz model under 85 MB.')
    const magic=new Uint8Array(await file.slice(0,2).arrayBuffer());if(magic[0]!==31||magic[1]!==139)throw Error('Use a gzip-compressed Vosk model archive (.tar.gz), not a ZIP.')
    abort(signal);onProgress('Checking the model archive')
    if(typeof DecompressionStream==='undefined')throw Error('This browser cannot check the model archive safely.')
    const reader=file.stream().pipeThrough(new DecompressionStream('gzip')).getReader()
    let size=0
    try{while(true){abort(signal);const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>180*1024*1024)throw Error('The expanded model is too large. Choose a small model.')}}finally{await reader.cancel().catch(()=>{})}
    if(size<1024)throw Error('The model archive is incomplete.')
    return size
  }
  function eventResult(target,events,{signal,timeout=90000,action}={}){
    return new Promise((resolve,reject)=>{
      let timer
      const finish=(fn,value)=>{clearTimeout(timer);for(const type of [...events,'error'])target.removeEventListener(type,handler);signal?.removeEventListener('abort',cancel);fn(value)}
      const handler=event=>event.type==='error'?finish(reject,Error('Local speech engine failed. '+String(event.detail?.error||event.message||'Check the model and available memory.').replace(/(?:blob:)?https?:\/\/\S+/g,'[local resource]').slice(0,240))):finish(resolve,event.detail)
      const cancel=()=>finish(reject,Error('Transcription cancelled'))
      for(const type of [...events,'error'])target.addEventListener(type,handler)
      timer=setTimeout(()=>finish(reject,Error('Local speech engine timed out. Try a smaller file.')),timeout)
      signal?.addEventListener('abort',cancel,{once:true})
      if(signal?.aborted){cancel();return}
      try{action?.()}catch(e){finish(reject,e)}
    })
  }
  function speechVtt(results){
    const clock=v=>{const ms=Math.round(v*1000);return [Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(x=>String(x).padStart(2,'0')).join(':')+'.'+String(ms%1000).padStart(3,'0')}
    const lines=['WEBVTT','']
    let found=0
    for(const r of results){const words=(r?.result||[]).filter(w=>Number.isFinite(w.start)&&Number.isFinite(w.end)&&w.start>=0&&w.end>w.start&&typeof w.word==='string')
      if(!words.length)continue
      const groups=[]
      for(const word of words){let group=groups.at(-1);if(!group||word.end-group[0].start>30){group=[];groups.push(group)}group.push(word)}
      for(const g of groups){const first=g[0].start,last=g.at(-1).end,body=g.map(w=>w.word.replace(/[\r\n<>]/g,'')).join(' ').trim();if(!body||last<=first)continue;lines.push(clock(first)+' --> '+clock(last),body,'');found++}
    }
    if(!found)throw Error('No timed speech was recognised. Use a clearer recording or attach your own transcript.')
    return lines.join('\n')
  }
  async function transcribe(file,modelFile,{signal,onProgress=()=>{}}={}){
    throw Error('Automatic speech recognition is not bundled. Import a transcript instead.')
    abort(signal)
    if(typeof document==='undefined')throw Error('Open Dayleaf in a supported browser.')
    if(!file?.size||file.size>64*1024*1024)throw Error('Use a recording under 64 MB and ten minutes for local speech recognition.')
    const Audio=window.AudioContext||window.webkitAudioContext
    if(!Audio)throw Error('Audio decoding is unavailable. Import a transcript instead.')
    await validateSpeechModel(modelFile,{signal,onProgress});abort(signal)
    let model,recogniser,modelURL,context
    try{
      onProgress('Decoding selected file locally')
      context=new Audio({sampleRate:16000});let audio
      try{audio=await context.decodeAudioData(await file.arrayBuffer())}catch{throw Error('This format cannot be decoded here. Convert the soundtrack to a short WAV file locally or attach a transcript.')}
      abort(signal)
      if(!audio.duration||audio.duration>600)throw Error('Choose an audio or video clip up to ten minutes. Longer recordings need shorter excerpts.')
      const sourceRate=audio.sampleRate
      if(sourceRate!==16000&&window.OfflineAudioContext){const offline=new OfflineAudioContext(1,Math.ceil(audio.duration*16000),16000),node=offline.createBufferSource();node.buffer=audio;node.connect(offline.destination);node.start(0);audio=await offline.startRendering()}
      abort(signal)
      const sampleRate=audio.sampleRate,channels=Array.from({length:audio.numberOfChannels},(_,i)=>audio.getChannelData(i))
      if(!channels.length||sampleRate<8000)throw Error('No readable audio track was found.')
      onProgress('Loading the local speech model (may take a minute)')
      const Vosk=await loadVosk();abort(signal)
      modelURL=URL.createObjectURL(modelFile);model=new Vosk.Model(modelURL,-2)
      const ready=await eventResult(model,['load'],{signal,timeout:120000});if(!ready?.result)throw Error('Speech model could not be loaded.')
      recogniser=new model.KaldiRecognizer(sampleRate);recogniser.setWords(true)
      const results=[],chunk=sampleRate*2
      for(let offset=0;offset<audio.length;offset+=chunk){
        abort(signal);const end=Math.min(offset+chunk,audio.length),buffer=new Float32Array(end-offset)
        for(const channel of channels)for(let i=0;i<buffer.length;i++)buffer[i]+=channel[offset+i]/channels.length
        const result=await eventResult(recogniser,['result','partialresult'],{signal,action:()=>recogniser.acceptWaveformFloat(buffer,sampleRate)})
        if(result?.event==='result')results.push(result.result)
        onProgress('Recognising speech locally · '+Math.round(end/audio.length*100)+'%')
      }
      const final=await eventResult(recogniser,['result'],{signal,action:()=>recogniser.retrieveFinalResult()});if(final?.result)results.push(final.result)
      abort(signal);return speechVtt(results)
    }finally{
      try{recogniser?.remove()}catch{}
      try{model?.terminate();model?.worker?.terminate()}catch{} // terminate immediately after each bounded chunk or cancellation
      if(modelURL)URL.revokeObjectURL(modelURL)
      if(context)await context.close().catch(()=>{})
    }
  }
  return {pdf,ocr,media,frameText,validateSpeechModel,eventResult,speechVtt,transcribe}
})()
if(typeof module!=='undefined')module.exports=Extractors
