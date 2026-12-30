// Worker isolation: this component receives only the reviewed script and selected model file.
import {KokoroTTS,env,transformerEnv} from './kokoro.web.mjs'
import '../../ambience.js'
import {joinSpokenPCM} from './speech-join.mjs'
const VOICES=new Set(['af_heart','af_bella','af_nicole','am_michael','bf_emma','bm_fable'])
const MODEL_SHA='fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478'
const MODEL_SIZE=92361116
let running=false,tts=null,engineThreads=1,jobId=0
// Cache only exact utterances under the same verified model, voice and speed.
// No learner content is persisted. Store the normalized speech without its
// boundary pause or ambience; every occurrence gets its own timing and mix.
const speechCache=new Map();let speechCacheBytes=0
const cacheBudget=()=>Number(self.navigator?.deviceMemory)>=8?12*1024*1024:Number(self.navigator?.deviceMemory)>=4?4*1024*1024:0
function cachedSpeech(key){const hit=speechCache.get(key);if(hit){speechCache.delete(key);speechCache.set(key,hit)}return hit}
function retainSpeech(key,joined){
  const budget=cacheBudget()
  if(!budget||joined.bytes.byteLength>budget/2)return
  while(speechCacheBytes+joined.bytes.byteLength>budget&&speechCache.size){const oldest=speechCache.keys().next().value;speechCacheBytes-=speechCache.get(oldest).bytes.byteLength;speechCache.delete(oldest)}
  // The cached buffer is never transferred (which would detach it).
  speechCache.set(key,joined);speechCacheBytes+=joined.bytes.byteLength
}
function withPause(joined,pause){
  const gap=Math.round(Math.max(0,Math.min(4,Number(pause)||0))*24000),samples=joined.samples+gap
  const bytes=new ArrayBuffer(samples*2);new Uint8Array(bytes).set(new Uint8Array(joined.bytes))
  return {bytes,samples}
}
const report=(stage,message,progress)=>postMessage({type:'progress',jobId,stage,message,progress})
// Stay on one thread for non-isolated or low-memory browsers. Never spawn multiple model instances.
const threadBudget=forceSingle=>!forceSingle&&self.crossOriginIsolated===true&&typeof SharedArrayBuffer==='function'&&Number(self.navigator?.hardwareConcurrency)>=4&&Number(self.navigator?.deviceMemory)>=4?(Number(self.navigator?.hardwareConcurrency)>=8&&Number(self.navigator?.deviceMemory)>=8?4:2):1
self.onmessage=async ({data})=>{
  if(running||data?.type!=='render')return
  running=true;jobId=data.jobId
  let loading=false
  try{
    const {model,segments,ambience,customAmbience,reuse,forceSingle}=data
    const hasSound=!!(ambience?.layers?.length||customAmbience?.length)&&Number(ambience?.volume)>0
    const sound=hasSound?self.DayleafAmbience.create(ambience,customAmbience):null
    if(!Array.isArray(segments)||!segments.length||segments.length>500||segments.some(s=>!VOICES.has(s.voice)||typeof s.text!=='string'||!s.text.trim()||s.text.length>380||!Number.isFinite(s.speed)||s.speed<0.8||s.speed>1.2))throw Error('Review the lesson script first.')
    if(reuse===true){
      if(!tts||model)throw Error('The verified voice engine is no longer ready. Try again.')
      report('warm','Natural voices already ready',100)
    }else{
      if(tts)throw Error('Start a fresh engine for a different voice file.')
      if(!(model instanceof Blob)||model.size!==MODEL_SIZE)throw Error('Choose the exact Day Leaf English natural voice model (92.4 MB).')
      report('verify','Checking the selected model',0)
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await model.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('')
      if(hash!==MODEL_SHA)throw Error('This model does not match the verified Day Leaf model. Download the correct file and try again.')
      transformerEnv.allowLocalModels=true;transformerEnv.allowRemoteModels=false
      transformerEnv.localModelPath=new URL('./model/',import.meta.url).href
      transformerEnv.useBrowserCache=false;transformerEnv.useFSCache=false
      transformerEnv.useCustomCache=true
      transformerEnv.customCache={match:async key=>String(key).endsWith('/onnx/model_quantized.onnx')?new Response(model,{headers:{'Content-Type':'application/octet-stream','Content-Length':String(model.size)}}):undefined,put:async()=>{}}
      engineThreads=threadBudget(forceSingle);transformerEnv.backends.onnx.wasm.numThreads=engineThreads
      transformerEnv.backends.onnx.wasm.proxy=false
      env.wasmPaths={mjs:new URL('./ort-wasm-simd-threaded.jsep.mjs',import.meta.url).href,wasm:new URL('./ort-wasm-simd-threaded.jsep.wasm',import.meta.url).href}
      report('load','Preparing the natural voice engine',0)
      loading=true;tts=await KokoroTTS.from_pretrained('dayleaf-kokoro',{dtype:'q8',device:'wasm',progress_callback:p=>{if(Number.isFinite(p.progress))report('load','Loading the model and voice engine',Math.round(p.progress))}})
      loading=false
      // The loaded session owns the weights. Drop the model-cache closure after
      // loading so we do not keep another reference to the 92 MB source Blob.
      transformerEnv.customCache={match:async()=>undefined,put:async()=>{}}
    }
    const totalText=segments.reduce((n,s)=>n+s.text.length,0);let completedText=0,cacheHits=0,generated=0
    report('render','Creating your lesson',0)
    for(let i=0;i<segments.length;i++){
      const {text,voice,speed,pause}=segments[i]
      const cacheKey=JSON.stringify([voice,speed,text]),cached=cachedSpeech(cacheKey)
      let joined
      if(cached){cacheHits++;joined=withPause(cached,i===segments.length-1?0.16:pause)}
      else{
        const raw=await tts.generate(text,{voice,speed});generated++
        if(raw.sampling_rate!==24000||!(raw.audio instanceof Float32Array)||!raw.audio.length)throw Error('No playable speech was produced for part '+(i+1)+'.')
        if(cacheBudget()){const speech=joinSpokenPCM(raw.audio,0,24000);retainSpeech(cacheKey,speech);joined=withPause(speech,i===segments.length-1?0.16:pause)}
        else joined=joinSpokenPCM(raw.audio,i===segments.length-1?0.16:pause,24000)
      }
      if(sound)sound.pcm(joined.bytes,{final:i===segments.length-1})
      postMessage({type:'chunk',jobId,buffer:joined.bytes,samples:joined.samples},[joined.bytes])
      completedText+=text.length;report('render','Creating your lesson',Math.floor(completedText/totalText*100))

    }
    postMessage({type:'done',jobId,sampleRate:24000,threads:engineThreads,cacheHits,generated})
  }catch(error){postMessage({type:'failure',jobId,retrySingle:loading&&engineThreads>1,message:String(error?.message||'Natural speech is unavailable on this device.').slice(0,280)})}
  finally{running=false}
}
