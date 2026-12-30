'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8')
const scope='https://dayleaf.test/'
function worker(){
 const listeners={},cacheLog=[],fetchLog=[]
 let offline=false
 let response=new Response('<html><meta name="dayleaf-build" content="0.8.3"></html>',{status:200})
 const saved={id:'coherent-cache'}
 const cache={match:async()=>saved,put:async(request)=>cacheLog.push(request.url),addAll:async requests=>cacheLog.push(...requests.map(r=>[r.url,r.cache]))}
 vm.runInNewContext(read('sw.js'),{
  URL,Request,Response,fetch:async request=>{fetchLog.push(request.url);if(offline)throw Error('offline');return response.clone()},
  caches:{open:async()=>cache,keys:async()=>[],delete:async()=>{}},
  self:{location:{origin:'https://dayleaf.test'},registration:{scope},addEventListener:(name,fn)=>listeners[name]=fn,skipWaiting(){},clients:{claim(){}}}
 })
 const request=(name,mode='same-origin')=>{let p;listeners.fetch({request:{url:scope+name,method:'GET',mode},respondWith:value=>p=value});return p}
 return {listeners,cacheLog,fetchLog,request,setOffline(){offline=true},setResponse(version){response=new Response('<html><meta name="dayleaf-build" content="'+version+'"></html>')}}
}
test('cached matching shell starts immediately; a different version never receives older cached executable code',async()=>{
 const w=worker()
 assert.equal((await w.request('app.js?v=0.8.3')).id,'coherent-cache')
 assert.equal(w.fetchLog.length,0)
 assert.equal((await w.request('app.js?v=99.9.9')).status,200)
 assert.equal(w.fetchLog.length,1)
 assert.equal(w.cacheLog.length,0)
 w.setOffline()
 await assert.rejects(w.request('app.js?v=99.9.9'))
 assert.equal((await w.request('app.js?v=0.8.3')).id,'coherent-cache')
 assert.equal((await w.request('','navigate')).id,'coherent-cache')
})
test('a new HTML release is delivered online but never replaces an older worker’s complete offline shell',async()=>{
 const w=worker()
 w.setResponse('99.9.9')
 assert.match(await (await w.request('','navigate')).text(),/99\.9\.9/)
 assert.equal(w.cacheLog.length,0)
 w.setResponse('0.8.3')
 assert.match(await (await w.request('','navigate')).text(),/0\.8\.3/)
 assert.equal(w.cacheLog.length,1)
 let install
 w.listeners.install({waitUntil:promise=>install=promise})
 await install
 assert(w.cacheLog.some(x=>Array.isArray(x)&&x[0]===scope+'app.js'&&x[1]==='reload'))
})
test('initial HTML has no old screen; only an unusually long open reveals a neutral recoverable status',()=>{
 const index=read('index.html')
 assert.doesNotMatch(index,/Today’s plan|Find your way to learn|startup-hero/)
 assert.match(index,/id="boot-status" role="status" hidden/)
 const timers=new Map(),elements={'boot-status':{hidden:true,setAttribute(){}},'boot-message':{},'boot-retry':{hidden:true},main:{removeAttribute(){}}}
 let next=0;const listeners={},window={}
 vm.runInNewContext(read('entry.js'),{
  window,document:{readyState:'complete',documentElement:{classList:{add(){}},dataset:{}},getElementById:id=>elements[id],addEventListener:(name,fn)=>listeners[name]=fn},
  localStorage:{getItem:()=>null},setTimeout:(fn,ms)=>{timers.set(++next,{fn,ms});return next},clearTimeout:id=>timers.delete(id)
 })
 assert.equal(elements['boot-status'].hidden,true)
 timers.get(1).fn()
 assert.equal(elements['boot-status'].hidden,false)
 assert.equal(elements['boot-retry'].hidden,true)
 timers.get(2).fn()
 assert.equal(elements['boot-retry'].hidden,false)
 assert.match(elements['boot-message'].textContent,/taking longer/)
 window.DayleafBoot.complete()
 assert.equal(timers.size,0)
})
