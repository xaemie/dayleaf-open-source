'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {spawn}=require('node:child_process')
const net=require('node:net')
const root=path.join(__dirname,'..')
const read=name=>fs.readFileSync(path.join(root,'dist',name),'utf8')
test('raised wordmark, transparent header, accessible decorative hero leaf and offline asset list',()=>{
 assert.match(read('app.js'),/aria-label="Day Leaf home".*day-leaf-wordmark\.webp/)
 assert.match(read('app.js'),/class="hero-foliage" aria-hidden="true"/);assert.equal((read('app.js').match(/class="hero-raised-leaf leaf-/g)||[]).length,6);assert.equal((read('index.html').match(/class="hero-raised-leaf leaf-/g)||[]).length,0)
 assert.match(read('style.css'),/\.day-hero\{min-height:232px[^}]+border:0[^}]+background:none;box-shadow:none/)
 for(const asset of ['day-leaf-wordmark.webp','raised-leaf.webp','raised-hero-leaf.webp'])assert.ok(read('sw.js').includes("'./"+asset+"'")&&fs.statSync(path.join(root,'dist',asset)).size>100)
})
test('provider scripts are cached, Vosk worker is separate from document CSP, external jobs never cached',()=>{
 const sw=read('sw.js'),index=read('index.html')
 for(const file of ['calendar-live.js','reminders.js','device-sync.js','notebook-jobs.js'])assert.ok(index.includes('src="'+file+'?v=0.8.3"')&&sw.includes("'./"+file+"'"))
 assert.match(index,/connect-src 'self' blob: https:\/\/accounts\.google\.com\/gsi\//)
 assert.doesNotMatch(index,/'unsafe-eval'/)
 assert.match(sw,/notificationclick/)
 assert.match(sw,/#session\//)
 assert.doesNotMatch(sw,/api\/notebook|api\/dayleaf-sync/)
 assert.equal(fs.existsSync(path.join(root,'dist/vendor/vosk/vosk-worker.js')),false)
})
test('real local app starts, static assets and disabled optional endpoints are available without data or secrets',{timeout:8000},async()=>{
 const server=net.createServer(); await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const port=server.address().port;await new Promise(r=>server.close(r))
 const env={...process.env,PORT:String(port),DAYLEAF_SYNC_DIR:'',DAYLEAF_NOTEBOOK_ENABLE:'0'}
 delete env.DAYLEAF_NOTEBOOK_ACCESS_TOKEN
 const proc=spawn(process.execPath,[path.join(root,'scripts/serve.cjs')],{env,stdio:['ignore','pipe','pipe']})
 try{
  await new Promise((res,rej)=>{proc.once('error',rej);proc.once('exit',code=>rej(Error('Server exited '+code)));proc.stdout.on('data',buf=>{if(String(buf).includes('Dayleaf is ready'))res()})})
  const base='http://127.0.0.1:'+port
  const page=await fetch(base+'/');assert.equal(page.status,200);assert.match(await page.text(),/Day Leaf/)
  for(const a of ['day-leaf-wordmark.webp','raised-hero-leaf.webp','calendar-live.js','reminders.js','vendor/pdf/pdf.worker.min.mjs']){
   const result=await fetch(base+'/'+a);assert.equal(result.status,200,a)
   if(a.includes('worker'))assert.equal(result.headers.get('x-content-type-options'),'nosniff')
   await result.arrayBuffer()
  }
  assert.deepEqual(await (await fetch(base+'/api/notebook/capabilities')).json(),{enabled:false})
  assert.equal((await (await fetch(base+'/api/dayleaf-sync/status')).json()).enabled,false)
  for(const url of ['/README.md','/.git/config','/scripts/serve.cjs'])assert.equal((await fetch(base+url)).status,404)
 }finally{proc.kill();await new Promise(r=>proc.once('exit',r))}
})

test('first paint has only the brand; new profiles open the learning test first',()=>{
  assert.doesNotMatch(read('index.html'),/Opening your library|Loading your library/)
  assert.doesNotMatch(read('index.html'),/Find your way to learn|Today’s plan|startup-hero/)
  assert.match(read('index.html'),/id="boot-status" role="status" hidden/)
  assert.match(read('studio.js'),/if\(data.profile\)route\(\)\s+else quiz\(\)/)
  assert.match(read('app.js'),/if\(!p\)\{renderEntryGate\(\);return\}/)
  assert.match(read('profile.js'),/quizResult\(quizDraft\)/)
  assert.match(read('profile.js'),/That’s me!/)
  assert.match(read('profile.js'),/Seven optional questions are available there/)
  assert.doesNotMatch(read('profile.js'),/if\(!data.profile\)entryDeepAssessment\(quizDraft\)/)
})
