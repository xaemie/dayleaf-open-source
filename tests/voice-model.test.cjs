const test=require('node:test');const assert=require('node:assert/strict');const V=require('../dist/voice-model.js')
test('voice model cache persists across app sessions without including it in app shell',async()=>{
 const m=new Map(),store={open:async name=>{assert.equal(name,V.CACHE);return {match:async k=>m.get(k),put:async(k,r)=>m.set(k,r),delete:async k=>m.delete(k)}}}
 const base='https://dayleaf.example.test/'
 assert.equal(await V.has(store,base),false)
 assert.equal(await V.rememberVerified(new Blob(['too small']),store,base),false)
 // Synthetic saved response with metadata, no huge fixture. Read rejects wrong size.
 const fakeKey=base+'dayleaf-english-voice-model-v1.onnx'
 m.set(fakeKey,new Response('test',{headers:{'content-length':String(V.SIZE)}}))
 assert.equal(await V.has(store,base),true)
 assert.equal(await V.get(store,base),null)
 assert.equal(await V.remove(store,base),true)
 assert.equal(await V.has(store,base),false)
})
test('remembered file reference asks for read access only after an explicit generate action',async()=>{
 let requests=0;const pretend={size:V.SIZE};const handle={queryPermission:async()=> 'prompt',requestPermission:async()=>{requests++;return 'granted'},getFile:async()=>pretend}
 assert.equal(await V.fileFromHandle(handle,false),null);assert.equal(requests,0)
 assert.equal(await V.fileFromHandle(handle,true),pretend);assert.equal(requests,1)
})
test('a local installed model is detected through the bounded loopback route',async()=>{
 const {createVoiceRoute,SIZE}=require('../scripts/voice-file.cjs'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path')
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'dayleaf-voice-test-')),p=path.join(temp,'voice.onnx')
 fs.closeSync(fs.openSync(p,'w'));fs.truncateSync(p,SIZE)
 let route;const server=http.createServer((q,r)=>route(q,r));await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const port=server.address().port,origin='http://127.0.0.1:'+port;route=createVoiceRoute({port,modelPath:p})
 try{
 assert.equal((await fetch(origin+'/api/voice-model/status').then(r=>r.json())).ready,true)
 const head=await fetch(origin+'/api/voice-model/file',{method:'HEAD'});assert.equal(head.status,200);assert.equal(Number(head.headers.get('content-length')),SIZE)
 fs.truncateSync(p,1);assert.equal((await fetch(origin+'/api/voice-model/status').then(r=>r.json())).ready,false);assert.equal((await fetch(origin+'/api/voice-model/file')).status,404)
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));fs.rmSync(temp,{recursive:true})}
})

test.skip('bundled voice engine manifest points to exact verified chunks and does not preload them',async()=>{
 const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),dir=path.join(__dirname,'../dist/voice-engine')
 const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));assert.equal(V.validateManifest(manifest),true)
 const complete=crypto.createHash('sha256');let total=0
 for(const p of manifest.parts){const b=fs.readFileSync(path.join(dir,p.name));assert.equal(b.length,p.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),p.sha256);complete.update(b);total+=b.length}
 assert.equal(total,V.SIZE);assert.equal(complete.digest('hex'),V.SHA)
 assert.equal(V.validateManifest({...manifest,parts:[{...manifest.parts[0],name:'../anything.bin'},...manifest.parts.slice(1)]}),false)
 assert.doesNotMatch(fs.readFileSync(path.join(__dirname,'../dist/sw.js'),'utf8'),/voice-engine\/part/)
})
test.skip('one-click setup downloads same-origin parts, verifies full model and reuses cached bytes',async()=>{
 const fs=require('node:fs'),path=require('node:path'),dir=path.join(__dirname,'../dist/voice-engine'),m=new Map(),requests=[],stages=[]
 const store={open:async()=>({match:async k=>m.get(k)?.clone(),put:async(k,r)=>m.set(k,r.clone()),delete:async k=>m.delete(k)})}
 const fetchImpl=async(url,options)=>{requests.push(url);assert.match(url,/^\.\/voice-engine\//);assert.equal(options.credentials,'same-origin');const file=path.join(dir,path.basename(url));return new Response(fs.readFileSync(file),{headers:{'Content-Type':url.endsWith('.json')?'application/json':'application/octet-stream'}})}
 const result=await V.setup({fetchImpl,store,origin:'https://dayleaf.example/',factory:null,onProgress:p=>stages.push(p.stage)})
 assert.equal(result.persisted,true);assert.equal(result.file.size,V.SIZE);assert.equal(requests.length,13);assert.ok(stages.includes('verify'));assert.ok(stages.includes('save'))
 await V.setup({fetchImpl,store,origin:'https://dayleaf.example/',factory:null})
 assert.equal(requests.length,13)
 await V.remove(store,'https://dayleaf.example/',null)
})
test.skip('cancelled or corrupt downloads never get marked ready',async()=>{
 const fs=require('node:fs'),path=require('node:path'),dir=path.join(__dirname,'../dist/voice-engine'),manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8')),controller=new AbortController();controller.abort()
 await assert.rejects(V.fetchVerified({signal:controller.signal,fetchImpl:async()=>new Response(JSON.stringify(manifest))}),{name:'AbortError'})
 await assert.rejects(V.fetchVerified({fetchImpl:async url=>url.endsWith('.json')?Response.json(manifest):new Response('corrupt')}),/security check/)
 assert.equal(V.temporaryFile(),null)
})
test.skip('learner UI exposes one click and installed-device-only fallback, with manual file controls in advanced details',()=>{
 const fs=require('node:fs'),src=fs.readFileSync(require.resolve('../dist/audio-studio.js'),'utf8')
 assert.match(src,/Get natural voices/);assert.match(src,/Listen now/);assert.match(src,/v\.localService&&/);assert.match(src,/Already have a voice file\?/);assert.doesNotMatch(src,/choose the file once/)
})
