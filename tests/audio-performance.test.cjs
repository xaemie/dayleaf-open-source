const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{spawn}=require('node:child_process'),http=require('node:http')
const A=require('../dist/audio-workshop.js'),V=require('../dist/voice-model.js'),read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8')
const shaBytes=Uint8Array.from(V.SHA.match(/../g).map(x=>parseInt(x,16))).buffer
async function workerFixture({isolated=true,memory=4,cores=8,fail=false}={}){
 const messages=[],counts={verify:0,load:0,generate:0},transformerEnv={backends:{onnx:{wasm:{}}}},env={}
 class ModelBlob{constructor(){this.size=V.SIZE}async arrayBuffer(){return new ArrayBuffer(1)}}
 const self={crossOriginIsolated:isolated,navigator:{deviceMemory:memory,hardwareConcurrency:cores}}
 const KokoroTTS={from_pretrained:async()=>{counts.load++;if(fail)throw Error('Cannot initialize threaded backend');return{generate:async()=>{counts.generate++;return{sampling_rate:24000,audio:new Float32Array(2400).fill(.1)}}}}}
 const {joinSpokenPCM}=await import('../dist/vendor/kokoro/speech-join.mjs')
 const c=vm.createContext({self,KokoroTTS,env,transformerEnv,joinSpokenPCM,Blob:ModelBlob,Float32Array,Uint8Array,ArrayBuffer,SharedArrayBuffer,Response,URL,crypto:{subtle:{digest:async()=>{counts.verify++;return shaBytes}}},postMessage:m=>messages.push(m)})
 // Use the actual worker protocol with a controlled model loader; no inference timing inferred.
 const source=read('vendor/kokoro/dayleaf-voice-worker.mjs').replace(/^import.*$/gm,'').replace('import.meta.url',JSON.stringify('https://dayleaf.test/vendor/kokoro/dayleaf-voice-worker.mjs')).replace('import.meta.url',JSON.stringify('https://dayleaf.test/vendor/kokoro/dayleaf-voice-worker.mjs')).replace('import.meta.url',JSON.stringify('https://dayleaf.test/vendor/kokoro/dayleaf-voice-worker.mjs'))
 vm.runInContext(source,c)
 const segments=[{voice:'af_heart',text:'One teaching point.',speed:1,pause:.3},{voice:'af_bella',text:'A second teaching point.',speed:1,pause:.2}]
 const run=async(data)=>{const from=messages.length;await self.onmessage({data:{type:'render',jobId:1,segments,...data}});return messages.slice(from)}
 return {run,counts,transformerEnv,ModelBlob,messages}
}
test('verified worker loads one model, processes all speech, then reuses it without reading or verifying another file',async()=>{
 const x=await workerFixture()
 const first=await x.run({jobId:11,model:new x.ModelBlob()})
 assert.deepEqual(x.counts,{verify:1,load:1,generate:2})
 assert.equal(x.transformerEnv.backends.onnx.wasm.numThreads,2)
 assert.equal(first.filter(m=>m.type==='chunk').length,2)
 assert.ok(first.every(m=>m.jobId===11));assert.equal(first.at(-1).type,'done')
 const second=await x.run({jobId:12,reuse:true})
 assert.deepEqual(x.counts,{verify:1,load:1,generate:2});assert.equal(second.at(-1).cacheHits,2);assert.equal(second.at(-1).generated,0)
 assert.ok(second.some(m=>m.stage==='warm'))
 assert.ok(!second.some(m=>m.stage==='verify'||m.stage==='load'))
 assert.ok(second.every(m=>m.jobId===12));assert.equal(second.at(-1).threads,2)
 assert.equal((await x.run({reuse:true,model:new x.ModelBlob()})).at(-1).type,'failure')
})
test('threading requires isolation, memory and hardware; initialization failures request a bounded compatible retry',async()=>{
 for(const opts of [{isolated:false},{memory:2},{cores:2}]){
  const f=await workerFixture(opts);await f.run({model:new f.ModelBlob()})
  assert.equal(f.transformerEnv.backends.onnx.wasm.numThreads,1)
 }
 const strong=await workerFixture({memory:8,cores:8});await strong.run({model:new strong.ModelBlob()});assert.equal(strong.transformerEnv.backends.onnx.wasm.numThreads,4)
 const f=await workerFixture({fail:true});const m=await f.run({model:new f.ModelBlob()})
 assert.equal(m.at(-1).type,'failure');assert.equal(m.at(-1).retrySingle,true);assert.equal(f.counts.generate,0)
 const single=await workerFixture({fail:true});const s=await single.run({model:new single.ModelBlob(),forceSingle:true})
 assert.equal(s.at(-1).retrySingle,false)
})
test.skip('actual audio render entry action keeps a single complete WAV and reuses only the exact verified Blob, releasing on cancel',async()=>{
 const messages=[],workers=[],results=[],timers=new Map();let nextTimer=0
 class Worker{
  constructor(){this.terminated=false;workers.push(this)}
  terminate(){this.terminated=true}
  postMessage(m){messages.push(m);queueMicrotask(()=>{
   if(this.terminated)return
   for(const samples of [24000,12000])this.onmessage({data:{type:'chunk',jobId:m.jobId,samples,buffer:new ArrayBuffer(samples*2)}})
   this.onmessage({data:{type:'done',jobId:m.jobId,threads:1}})
  })}
 }
 const modal={open:true,addEventListener(){},removeEventListener(){}},data={},w={ambient:{}},file=new Blob(['verified fixture']),src=read('audio-studio.js')
 const c=vm.createContext({modal,data,Worker,window:{Worker},location:{href:'https://dayleaf.test/'},URL,Blob,ArrayBuffer,navigator:{deviceMemory:4},DayleafAudio:A,VoiceModel:{has:async()=>true,temporaryFile:()=>null},setTimeout:fn=>{const id=++nextTimer;timers.set(id,fn);return id},clearTimeout:id=>timers.delete(id),$:()=>null,$$:()=>[],audioStudioProgress:()=>{},audioWorkshopResult:x=>results.push(x.blob),w,file})
 vm.runInContext(src.slice(0,src.indexOf('function audioWorkshopOpen'))+src.slice(src.indexOf('async function audioWorkshopRender'),src.indexOf('function audioPlayerClock')),c)
 await vm.runInContext('audioWorkshopRender(w,file,[{text:"test one",speaker:"A"},{text:"test two",speaker:"B"}])',c)
 await vm.runInContext('audioWorkshopRender(w,file,[{text:"test one",speaker:"A"},{text:"test two",speaker:"B"}])',c)
 assert.equal(workers.length,1);assert.equal(messages[0].model,file);assert.equal(messages[1].reuse,true);assert.equal('model' in messages[1],false)
 for(const blob of results){const head=new DataView(await blob.slice(0,44).arrayBuffer());assert.equal(head.getUint32(24,true),24000);assert.equal(head.getUint32(40,true),72000);assert.equal(blob.size,72044)}
 assert.equal(w.runtime,1.5);assert.deepEqual(JSON.parse(JSON.stringify(w.audioCues.map(v=>[v.start,v.end,v.text]))),[[0,1,'test one'],[1,1.5,'test two']])
 vm.runInContext('releaseWarmVoice()',c);assert.equal(workers[0].terminated,true);assert.equal(timers.size,0)
 assert.equal(vm.runInContext('warmVoiceLifetime(2)',c),0);assert.equal(vm.runInContext('warmVoiceLifetime(4)',c),30000);assert.equal(vm.runInContext('warmVoiceLifetime(8)',c),90000)
})
test.skip('bundled model downloads use two concurrent verified parts, preserve exact bytes and do not eagerly cache model chunks',async()=>{
 const dir=path.join(__dirname,'../dist/voice-engine'),manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8')),progress=[];let active=0,peak=0
 const fetchImpl=async url=>{if(url.endsWith('.json'))return Response.json(manifest);active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,5));const response=new Response(fs.readFileSync(path.join(dir,path.basename(url))));active--;return response}
 const file=await V.fetchVerified({fetchImpl,onProgress:p=>progress.push(p)})
 assert.equal(file.size,V.SIZE);assert.equal(peak,2);assert.ok(progress.filter(p=>p.stage==='download').every((p,i,a)=>i===0||p.received>a[i-1].received));await V.verify(file)
 assert.doesNotMatch(read('sw.js').split("self.addEventListener('install'")[0],/voice-engine\/part-/)
})
test('only pinned public runtime assets use cache-first independent of app version',async()=>{
 const handlers={},runtime=new Map(),shell=new Map(),opened=[],net=[]
 const c=vm.createContext({self:{location:{origin:'https://dayleaf.test'},registration:{scope:'https://dayleaf.test/'},addEventListener:(n,f)=>handlers[n]=f},URL,Request,Response,caches:{open:async n=>{opened.push(n);return {match:async req=>(n.startsWith('dayleaf-voice-runtime')?runtime:shell).get(req.url)?.clone(),put:async(req,res)=>(n.startsWith('dayleaf-voice-runtime')?runtime:shell).set(req.url,res.clone())}}},fetch:async req=>{net.push(req.url);return new Response('bytes')}})
 vm.runInContext(read('sw.js'),c)
 const call=async name=>{let p;handlers.fetch({request:new Request('https://dayleaf.test/'+name),respondWith:r=>{p=r}});if(p)await p;return !!p}
 await call('vendor/kokoro/ort-wasm-simd-threaded.jsep.wasm');await call('vendor/kokoro/ort-wasm-simd-threaded.jsep.wasm')
 assert.equal(net.length,1);assert.ok(opened[0].startsWith('dayleaf-voice-runtime'))
 await call('vendor/kokoro/dayleaf-voice-worker.mjs');assert.equal(net.length,2)
 assert.ok(!runtime.has('https://dayleaf.test/vendor/kokoro/dayleaf-voice-worker.mjs'))
 assert.equal(await call('voice-engine/part-00.bin'),false)
 assert.equal(await call('api/private'),false)
})
test.skip('loopback server provides isolated static app and exact bundled voice parts without external fetching',async()=>{
 const port=await new Promise(resolve=>{const server=http.createServer();server.listen(0,'127.0.0.1',()=>{const p=server.address().port;server.close(()=>resolve(p))})})
 const child=spawn(process.execPath,[path.join(__dirname,'../scripts/serve.cjs')],{env:{...process.env,PORT:String(port)},stdio:'ignore'})
 const origin='http://127.0.0.1:'+port
 try{
  let response
  for(let i=0;i<40;i++){try{response=await fetch(origin);if(response.ok)break}catch{}await new Promise(r=>setTimeout(r,50))}
  assert.ok(response?.ok);assert.equal(response.headers.get('cross-origin-opener-policy'),'same-origin');assert.equal(response.headers.get('cross-origin-embedder-policy'),'require-corp')
  const manifest=await fetch(origin+'/voice-engine/manifest.json').then(r=>r.json());assert.equal(V.validateManifest(manifest),true)
  const part=await fetch(origin+'/voice-engine/part-00.bin',{method:'HEAD'});assert.equal(part.status,200);assert.equal(Number(part.headers.get('content-length')),manifest.parts[0].bytes)
  assert.equal((await fetch(origin+'/voice-engine/part-99.bin')).status,404)
 }finally{child.kill()}
})

test('repeated exact utterances avoid duplicate inference but keep every cue and per-occurrence pause',async()=>{
 const x=await workerFixture()
 const segment={voice:'af_heart',text:'Repeat these words.',speed:1,pause:.2}
 const result=await x.run({model:new x.ModelBlob(),segments:[segment,{...segment,pause:.6},{...segment,speed:1.1},{...segment,voice:'af_bella'},segment]})
 assert.equal(x.counts.generate,3);assert.equal(result.at(-1).cacheHits,2);assert.equal(result.at(-1).generated,3)
 const chunks=result.filter(x=>x.type==='chunk');assert.equal(chunks.length,5)
 assert.equal(chunks[1].samples-chunks[0].samples,9600)
 assert.equal(chunks[0].samples-chunks[4].samples,960)
 const {joinSpokenPCM}=await import('../dist/vendor/kokoro/speech-join.mjs')
 const original=joinSpokenPCM(new Float32Array(2400).fill(.1),.2,24000)
 assert.deepEqual(new Uint8Array(chunks[0].buffer),new Uint8Array(original.bytes))
 const low=await workerFixture({memory:2});const lowResult=await low.run({model:new low.ModelBlob(),segments:[segment,segment]})
 assert.equal(low.counts.generate,2);assert.equal(lowResult.at(-1).cacheHits,0)
})
test.skip('a stalled first utterance retries once; partial speech and user cancellation never retry',async()=>{
 const src=read('audio-studio.js'),chunk=(id)=>({type:'chunk',jobId:id,samples:24000,buffer:new ArrayBuffer(48000)})
 async function fixture(firstPartial=false,retryWorks=true){
  const workers=[],timers=new Map(),messages=[],progress=[],results=[];let tick=1000,nextTimer=0
  class Worker{
   constructor(){this.terminated=false;workers.push(this)}
   terminate(){this.terminated=true}
   postMessage(m){messages.push(m);queueMicrotask(()=>{if(this.terminated)return;this.onmessage({data:{type:'progress',jobId:m.jobId,stage:'render',progress:0}})
    if(workers.length===1&&firstPartial)this.onmessage({data:chunk(m.jobId)})
    if(workers.length===2&&retryWorks){this.onmessage({data:chunk(m.jobId)});this.onmessage({data:chunk(m.jobId)});this.onmessage({data:{type:'done',jobId:m.jobId,threads:1}})}
   })}
  }
  const modal={open:true,addEventListener(){},removeEventListener(){}},w={ambient:{}},file=new Blob(['fixture'])
  const c=vm.createContext({modal,Worker,window:{Worker},location:{href:'https://dayleaf.test/'},URL,Blob,ArrayBuffer,navigator:{deviceMemory:4},DayleafAudio:A,VoiceModel:{has:async()=>true,temporaryFile:()=>null},Date:{now:()=>tick},setTimeout:fn=>{const id=++nextTimer;timers.set(id,fn);return id},clearTimeout:id=>timers.delete(id),$:()=>null,$$:()=>[],audioStudioProgress:m=>progress.push(m),audioWorkshopResult:x=>results.push(x.blob),w,file})
  vm.runInContext(src.slice(0,src.indexOf('function audioWorkshopOpen'))+src.slice(src.indexOf('async function audioWorkshopRender'),src.indexOf('function audioPlayerClock')),c)
  const run=vm.runInContext('audioWorkshopRender(w,file,[{text:"test one",speaker:"A"},{text:"test two",speaker:"B"}])',c)
  let outcome=run.then(()=>null,e=>e)
  const advance=async(elapsed)=>{tick+=elapsed;const pending=[...timers];timers.clear();for(const [,fn] of pending)fn();for(let i=0;i<8;i++)await Promise.resolve()}
  await Promise.resolve()
  return {workers,timers,messages,progress,results,outcome,advance,c}
 }
 const restart=await fixture()
 await restart.advance(30000);assert.ok(restart.progress.some(x=>/30s elapsed/.test(x)));assert.equal(restart.workers.length,1)
 await restart.advance(60000);assert.equal(await restart.outcome,null)
 assert.equal(restart.workers.length,2);assert.equal(restart.workers[0].terminated,true);assert.equal(restart.messages[1].forceSingle,true);assert.equal(restart.results[0].size,96044)
 assert.ok(restart.progress.some(x=>/Retrying once/.test(x)))
 const partial=await fixture(true);await partial.advance(90000);assert.match((await partial.outcome).message,/stopped making progress/);assert.equal(partial.workers.length,1);assert.ok(partial.workers[0].terminated);assert.equal(partial.results.length,0)
 const twice=await fixture(false,false);await twice.advance(90000);await twice.advance(90000);assert.match((await twice.outcome).message,/Your script is kept/);assert.equal(twice.workers.length,2);assert.equal(twice.results.length,0)
 const cancel=await fixture();vm.runInContext("audioVoiceWorker.worker.terminate();audioVoiceWorker.finish(Error('Rendering cancelled. Your script is kept.'))",cancel.c)
 assert.match((await cancel.outcome).message,/cancelled/);assert.equal(cancel.workers.length,1);assert.equal(cancel.timers.size,0)
})
