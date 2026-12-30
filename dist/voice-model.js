// Keep the verified optional voice model separate from library records and app updates.
// Chunked IndexedDB avoids a large structured clone and stores no learner content.
const VoiceModel=(()=>{
 const CACHE='dayleaf-natural-voice-v1',SIZE=92361116,KEY='dayleaf-english-voice-model-v1.onnx',CHUNK=8*1024*1024,COUNT=Math.ceil(SIZE/CHUNK)
 const DOWNLOAD_URL='https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/4685882/onnx/model_quantized.onnx'
 const SHA='fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478'
 let lastError='',temporary=null
 const temporaryFile=()=>temporary
 function clearTemporary(){temporary=null}
 async function verify(file,cryptoImpl=globalThis.crypto){
   if(!file||file.size!==SIZE)throw Error('The voice download is incomplete. Please try again.')
   if(!cryptoImpl?.subtle)throw Error('Use a secure browser to verify the voice engine.')
   const hash=Array.from(new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',await file.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('')
   if(hash!==SHA)throw Error('The downloaded voice engine did not pass its security check. Please try again.')
   return file
 }
 // Only download after the learner explicitly chooses setup. No source text is sent.
 const manifestURL='./voice-engine/manifest.json'
 const abortCheck=signal=>{if(signal?.aborted)throw new DOMException('Download cancelled','AbortError')}
 const byteHash=async (blob,cryptoImpl)=>Array.from(new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',await blob.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('')
 function validateManifest(manifest){
   return manifest?.version===1&&manifest.bytes===SIZE&&manifest.sha256===SHA&&Array.isArray(manifest.parts)&&manifest.parts.length===COUNT&&manifest.parts.every((p,i)=>p.name==='part-'+String(i).padStart(2,'0')+'.bin'&&p.bytes===Math.min(CHUNK,SIZE-i*CHUNK)&&/^[a-f0-9]{64}$/.test(p.sha256))
 }
 async function fetchVerified({onProgress=()=>{},signal,fetchImpl=globalThis.fetch,cryptoImpl=globalThis.crypto}={}){
   let manifest
   try{const response=await fetchImpl(manifestURL,{signal,credentials:'same-origin',cache:'no-store'});if(response.ok)manifest=await response.json()}catch(e){abortCheck(signal)}
   if(manifest){
     if(!validateManifest(manifest))throw Error('The voice engine manifest did not pass its security check.')
     let total=0;const pieces=[]
     // Two verified parts at a time: avoids sequential network waits, keeps the
     // extra working memory bounded to 16 MB and preserves exact file order.
     const batchController=new AbortController(),abortBatch=()=>batchController.abort()
     signal?.addEventListener('abort',abortBatch,{once:true})
     try{
       for(let i=0;i<manifest.parts.length;i+=2){
         abortCheck(signal)
         const batch=await Promise.all(manifest.parts.slice(i,i+2).map(async part=>{
           const r=await fetchImpl('./voice-engine/'+part.name,{signal:batchController.signal,credentials:'same-origin',cache:'no-store'})
           if(!r.ok)throw Error('The voice download was interrupted. Please retry when connected.')
           const blob=await r.blob()
           if(blob.size!==part.bytes||await byteHash(blob,cryptoImpl)!==part.sha256)throw Error('A voice file did not pass its security check. Please try again.')
           abortCheck(signal);total+=blob.size;onProgress({stage:'download',received:total,total:SIZE})
           return blob
         }))
         pieces.push(...batch)
       }
     }catch(e){batchController.abort();throw e}
     finally{signal?.removeEventListener('abort',abortBatch)}
     abortCheck(signal);const file=new Blob(pieces,{type:'application/octet-stream'})
     onProgress({stage:'verify',received:total,total:SIZE});await verify(file,cryptoImpl);abortCheck(signal);return file
   }
   // Installed older builds without bundled chunks may obtain the exact pinned model from its public source.
   const r=await fetchImpl(DOWNLOAD_URL,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'})
   if(!r.ok)throw Error('The free voice download is unavailable (HTTP '+r.status+'). Try again later or use device voices.')
   let total=0,parts=[]
   if(r.body?.getReader){
     const reader=r.body.getReader()
     try{for(;;){abortCheck(signal);const {value,done}=await reader.read();if(done)break;if(!value)continue;total+=value.byteLength;if(total>SIZE)throw Error('Unexpected voice download size.');parts.push(value);onProgress({stage:'download',received:total,total:SIZE})}}
     catch(e){try{await reader.cancel()}catch{};throw e}finally{reader.releaseLock()}
   }else{const b=await r.blob();total=b.size;parts=[b];onProgress({stage:'download',received:total,total:SIZE})}
   const file=new Blob(parts,{type:'application/octet-stream'});parts=[]
   abortCheck(signal);onProgress({stage:'verify',received:total,total:SIZE});await verify(file,cryptoImpl);abortCheck(signal);return file
 }
 async function setup({onProgress=()=>{},signal,fetchImpl,cryptoImpl,store=services(),origin=originDefault(),factory=dbService()}={}){
   const existing=temporary||await get(store,origin,factory)||await localFile()
   if(existing){await verify(existing,cryptoImpl);return {file:existing,persisted:!!(await has(store,origin,factory))||await localStatus(),reused:true}}
   const file=await fetchVerified({onProgress,signal,fetchImpl,cryptoImpl});temporary=file
   onProgress({stage:'save',received:SIZE,total:SIZE})
   const persisted=await rememberVerified(file,store,origin,factory)
   if(persisted)temporary=null
   return {file,persisted,reused:false,error:persisted?'':lastError}
 }

 const originDefault=()=>typeof location==='undefined'?'http://127.0.0.1:4173/':location.href
 const key=origin=>new URL('./'+KEY,origin).href
 const services=()=>typeof caches==='undefined'?null:caches
 const dbService=()=>typeof indexedDB==='undefined'?null:indexedDB
 const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
 async function openDB(factory){
   const r=factory.open('dayleaf-voice-model',1)
   r.onupgradeneeded=()=>r.result.createObjectStore('chunks')
   return req(r)
 }
 async function storedInfo(factory){
   const db=await openDB(factory)
   try{return await req(db.transaction('chunks','readonly').objectStore('chunks').get('manifest'))}
   finally{db.close()}
 }
 async function getHandle(factory=dbService()){
   if(!factory)return null
   try{const db=await openDB(factory);try{return await req(db.transaction('chunks','readonly').objectStore('chunks').get('handle'))||null}finally{db.close()}}catch{return null}
 }
 async function rememberHandle(handle,factory=dbService()){
   if(!factory||!handle)return false
   try{const db=await openDB(factory);try{await new Promise((resolve,reject)=>{
     const tx=db.transaction('chunks','readwrite'),s=tx.objectStore('chunks')
     tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)
     s.clear();s.put(handle,'handle')
   });return true}finally{db.close()}}catch{return false}
 }
 async function fileFromHandle(handle,ask=false){
   if(!handle)return null
   try{
     if(typeof handle.queryPermission==='function'&&(await handle.queryPermission({mode:'read'}))!=='granted'){
       if(!ask||typeof handle.requestPermission!=='function'||(await handle.requestPermission({mode:'read'}))!=='granted')return null
     }
     const f=await handle.getFile();return f.size===SIZE?f:null
   }catch{return null}
 }
 async function localStatus(){
   if(typeof location==='undefined'||location.hostname!=='127.0.0.1')return false
   try{const r=await fetch('./api/voice-model/status',{cache:'no-store'});return r.ok&&(await r.json()).ready===true}catch{return false}
 }
 async function localFile(){
   if(!(await localStatus()))return null
   try{const r=await fetch('./api/voice-model/file',{cache:'no-store'});if(!r.ok)return null;const f=await r.blob();return f.size===SIZE?f:null}catch{return null}
 }
 async function opfsRoot(){try{return await navigator.storage?.getDirectory?.()}catch{return null}}
 async function opfsGet(){try{const root=await opfsRoot();if(!root)return null;const h=await root.getFileHandle(KEY),file=await h.getFile();return file.size===SIZE?file:null}catch{return null}}
 async function opfsPut(file){try{const root=await opfsRoot();if(!root)return false;const h=await root.getFileHandle(KEY,{create:true}),w=await h.createWritable();try{await w.write(file);await w.close()}catch(e){try{await w.abort()}catch{};throw e}const saved=await h.getFile();return saved.size===SIZE}catch(e){lastError=e?.message||'Device storage unavailable';return false}}
 async function opfsRemove(){try{const root=await opfsRoot();if(!root)return false;await root.removeEntry(KEY);return true}catch{return false}}
 const useOPFS=(store,factory)=>typeof window!=='undefined'&&store===services()&&factory===dbService()
 const valid=x=>x?.size===SIZE&&x?.count===COUNT
 async function has(store=services(),origin=originDefault(),factory=dbService()){
   if(useOPFS(store,factory)&&await opfsGet())return true
   if(factory){try{if(valid(await storedInfo(factory)))return true}catch{}}
   if(!store)return false
   try{const c=await store.open(CACHE),r=await c.match(key(origin));return !!r&&Number(r.headers.get('content-length'))===SIZE}catch{return false}
 }
 async function get(store=services(),origin=originDefault(),factory=dbService()){
   if(useOPFS(store,factory)){const f=await opfsGet();if(f)return f}
   if(factory)try{
     const db=await openDB(factory)
     try{
       const tx=db.transaction('chunks','readonly'),s=tx.objectStore('chunks')
       const [manifest,...chunks]=await Promise.all([req(s.get('manifest')),...Array.from({length:COUNT},(_,i)=>req(s.get(i)))])
       if(valid(manifest)&&chunks.every((v,i)=>v instanceof Blob&&v.size===Math.min(CHUNK,SIZE-i*CHUNK)))return new Blob(chunks,{type:'application/octet-stream'})
     }finally{db.close()}
   }catch{}
   if(!store)return null
   try{const c=await store.open(CACHE),r=await c.match(key(origin));if(!r||Number(r.headers.get('content-length'))!==SIZE)return null;const f=await r.blob();return f.size===SIZE?f:null}catch{return null}
 }
 // Caller invokes this only after digest verification or a digest-verified render.
 async function rememberVerified(file,store=services(),origin=originDefault(),factory=dbService()){
   lastError=''
   if(file?.size!==SIZE){lastError='The model file size did not match.';return false}
   if(useOPFS(store,factory)&&await opfsPut(file))return true
   if(factory)try{
     const db=await openDB(factory)
     try{await new Promise((resolve,reject)=>{
       const tx=db.transaction('chunks','readwrite'),s=tx.objectStore('chunks')
       tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Storage was interrupted.'))
       s.clear()
       for(let i=0;i<COUNT;i++)s.put(file.slice(i*CHUNK,Math.min(file.size,(i+1)*CHUNK)),i)
       s.put({size:SIZE,count:COUNT},'manifest')
     });return true}finally{db.close()}
   }catch(e){lastError=e?.message||'Browser file storage unavailable.'}
   if(!store)return false
   try{const c=await store.open(CACHE);await c.put(key(origin),new Response(file,{headers:{'Content-Type':'application/octet-stream','Content-Length':String(SIZE)}}));return true}catch(e){lastError=e?.message||'Browser cache unavailable.';return false}
 }
 async function remove(store=services(),origin=originDefault(),factory=dbService()){
   let removed=false;clearTemporary();if(useOPFS(store,factory))removed=await opfsRemove()
   if(factory)try{const db=await openDB(factory);try{await new Promise((resolve,reject)=>{const tx=db.transaction('chunks','readwrite');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);tx.objectStore('chunks').clear()});removed=true}finally{db.close()}}catch{}
   if(store)try{const c=await store.open(CACHE);removed=await c.delete(key(origin))||removed}catch{}
   return removed
 }
 return {CACHE,SIZE,DOWNLOAD_URL,SHA,has,get,rememberVerified,remove,getHandle,rememberHandle,fileFromHandle,localStatus,localFile,fetchVerified,setup,verify,validateManifest,temporaryFile,clearTemporary,error:()=>lastError}
})()
if(typeof module!=='undefined')module.exports=VoiceModel
