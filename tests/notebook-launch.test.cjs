'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const http=require('node:http')
const J=require('../dist/notebook-jobs.js')
const L=require('../dist/lessons.js')
const api=require('../scripts/notebook-api.cjs')
const fixture={project:'123456789012',region:'us',notebook:'notebook-123',sourceIds:['src-1','source_2'],language:'en-NG',focus:'Compare your two source examples. Pause for a recall question.',jobId:'12345678-1234-1234-1234-123456789abc',consent:true}
const env={DAYLEAF_NOTEBOOK_ENABLE:'1',DAYLEAF_NOTEBOOK_PROJECT:fixture.project,DAYLEAF_NOTEBOOK_REGION:fixture.region}
const fake=(status=200,body={audioOverview:{status:'AUDIO_OVERVIEW_STATUS_IN_PROGRESS'}})=>new Response(JSON.stringify(body),{status})
test('business setup defaults to disabled; validated configuration has no credentials',()=>{
 assert.deepEqual(api.config({}),{enabled:false})
 assert.deepEqual(api.config({...env,DAYLEAF_NOTEBOOK_ACCESS_TOKEN:'temporary'}),{enabled:true,project:fixture.project,region:'us'})
 assert.deepEqual(api.config({...env,DAYLEAF_NOTEBOOK_REGION:'evil.example'}),{enabled:false})
})
test('request needs exact approval, safe notebook identifiers, nonempty explicit sources and supported shape',()=>{
 assert.deepEqual(J.request(fixture),fixture)
 for(const changes of [{consent:false},{project:'../wrong'},{region:'other.host'},{notebook:'foo/bar'},{sourceIds:[]},{sourceIds:['one','one']},{sourceIds:['foo/bar']},{language:'not a language code'},{focus:''},{jobId:'no'}]){
  assert.throws(()=>J.request({...fixture,...changes}))
 }
 assert.deepEqual(J.request({...fixture,sourceIds:'src-1\nsource_2'}).sourceIds,fixture.sourceIds)
})
test('request and provider URL match official documented REST shape and fixed hosts',()=>{
 assert.equal(api.apiURL(fixture),'https://discoveryengine.us.rep.googleapis.com/v1alpha/projects/123456789012/locations/us/notebooks/notebook-123/audioOverviews')
 assert.equal(api.apiURL({...fixture,region:'eu'}),'https://eu-discoveryengine.googleapis.com/v1alpha/projects/123456789012/locations/eu/notebooks/notebook-123/audioOverviews')
 assert.equal(api.apiURL({...fixture,region:'global'}),'https://global-discoveryengine.googleapis.com/v1alpha/projects/123456789012/locations/global/notebooks/notebook-123/audioOverviews')
 assert.deepEqual(api.payload(fixture),{generationOptions:{sourceIds:[{id:'src-1'},{id:'source_2'}],episodeFocus:fixture.focus,languageCode:'en-NG'}})
 assert.equal(J.notebookURL(fixture),'https://notebook.cloud.google.com/us/notebook/notebook-123?project=123456789012')
 assert.equal(J.notebookURL({...fixture,notebook:'../../bad'}),'')
})
test('persistent browser lifecycle counts one submission and never says an unfetched file is ready',()=>{
 const started=J.starting({},fixture,'2026-12-29T17:00:00Z')
 assert.equal(started.status,'Generating in NotebookLM')
 assert.equal(started.attempts,1)
 const recovered=JSON.parse(JSON.stringify(started))
 assert.equal(J.onOpen(recovered).state,'uncertain')
 assert.throws(()=>J.starting(recovered,fixture))
 const reported=J.response(started,{state:'ready',message:'Available in Studio'},'2026-12-29T17:05:00Z')
 assert.equal(reported.automation.state,'ready')
 assert.equal(reported.status,'Generating in NotebookLM')
 assert.equal(L.job('audio',reported,true).status,'File ready')
 assert.equal(L.job('audio',reported,true).automation.jobId,fixture.jobId)
 assert.equal(L.transition('audio',reported,'Needs action').automation.jobId,fixture.jobId)
 assert.throws(()=>J.clearAfterCheck(started,false))
 const cleared=J.clearAfterCheck(started,true)
 assert.equal(cleared.status,'Prompt ready')
 assert.equal(cleared.attempts,1)
 assert.equal(cleared.automation,undefined)
})
test('local queue displays manual and automated records including uncertain reload',()=>{
 const started=J.starting({},fixture)
 const k='12345678-1234-1234-1234-123456789abc/2026-12-29/audio'
 const queue=J.entries({[k]:started,'12345678-1234-1234-1234-123456789abc/2026-12-30/video':{status:'Generating in NotebookLM',attempts:1},'bad':{status:'Needs action'}})
 assert.equal(queue.length,2)
 assert.equal(queue[0].automation.state,'uncertain')
 assert.equal(queue[1].automation,null)
})
test('simulated Google response accepted; exact selected source IDs only; duplicate request prevented',async()=>{
 const calls=[]
 const handler=api.makeAdapter({env,getToken:async()=> 'mock-token',fetcher:async(url,opts)=>{calls.push({url,opts});return fake()}})
 const result=await handler.start(fixture)
 assert.equal(result.state,'accepted')
 assert.equal(calls.length,1)
 const sent=calls[0]
 assert.equal(sent.opts.headers.Authorization,'Bearer mock-token')
 assert.deepEqual(JSON.parse(sent.opts.body),api.payload(fixture))
 assert.equal(sent.opts.redirect,'error')
 assert.equal((await handler.start({...fixture,jobId:'abcdabcd-abcd-abcd-abcd-abcdabcdabcd'})).state,'uncertain')
 assert.equal(calls.length,1)
 assert.ok(!JSON.stringify(result).includes('mock-token'))
})
test('simulated direct completion is collection pending, failure is recorded, unknown is uncertain',async()=>{
 for(const [status,state] of [['AUDIO_OVERVIEW_STATUS_COMPLETE','ready'],['AUDIO_OVERVIEW_STATUS_FAILED','failed'],['AUDIO_OVERVIEW_STATUS_WHALE','uncertain']]){
  const fakeProvider=api.makeAdapter({env,getToken:async()=> 'mock-token',fetcher:async()=>fake(200,{audioOverview:{status}})})
  assert.equal((await fakeProvider.start(fixture)).state,state)
 }
})
test('unconfigured, denied permission, invalid consent, and credential failure never attempt provider',async()=>{
 let calls=0
 const fetcher=async()=>{calls++;return fake()}
 const disabled=api.makeAdapter({env:{},getToken:async()=> 'mock-token',fetcher})
 assert.equal((await disabled.start(fixture)).state,'blocked')
 const handler=api.makeAdapter({env,getToken:async()=>{throw Error('no token')},fetcher})
 assert.equal((await handler.start({...fixture,consent:false})).state,'blocked')
 assert.equal((await handler.start({...fixture,project:'1'})).state,'blocked')
 assert.equal((await handler.start(fixture)).state,'blocked')
 assert.equal(calls,0)
})
test('network failure or existing audio overview produces uncertain state and no automatic retry',async()=>{
 let calls=0
 const handler=api.makeAdapter({env,getToken:async()=> 'mock-token',fetcher:async()=>{calls++;throw Error('connection broken')}})
 assert.equal((await handler.start(fixture)).state,'uncertain')
 assert.equal((await handler.start(fixture)).state,'uncertain')
 assert.equal(calls,1)
 const conflict=api.makeAdapter({env,getToken:async()=> 'mock-token',fetcher:async()=>fake(409,{error:{message:'already exists'}})})
 assert.equal((await conflict.start(fixture)).state,'uncertain')
})
test('simulated provider rejects call without invoking a second attempt',async()=>{
 for(const status of [400,401,403,404,429]){
  let calls=0
  const handler=api.makeAdapter({env,getToken:async()=> 'mock-token',fetcher:async()=>{calls++;return fake(status,{error:{message:'denied'}})}})
  const result=await handler.start(fixture)
  assert.equal(result.state,'blocked')
  assert.equal(calls,1)
  assert.match(result.message,new RegExp(String(status)))
 }
})
test('real local HTTP route stays private, blocks cross-origin requests and advertises disabled configuration',async()=>{
 const httpServer=http.createServer(async(req,res)=>{if(!await api.route(req,res))res.writeHead(404).end()})
 await new Promise(resolve=>httpServer.listen(0,'127.0.0.1',resolve))
 try{
   const base='http://127.0.0.1:'+httpServer.address().port
   const info=await fetch(base+'/api/notebook/capabilities')
   assert.equal(info.headers.get('cache-control'),'no-store')
   assert.deepEqual(await info.json(),{enabled:false})
   const requestOptions={method:'POST',headers:{'Content-Type':'application/json','X-Dayleaf-Notebook':'1',Origin:'https://another.example'},body:JSON.stringify(fixture)}
   assert.equal((await fetch(base+'/api/notebook/audio',requestOptions)).status,403)
   const response=await fetch(base+'/api/notebook/audio',{...requestOptions,headers:{...requestOptions.headers,Origin:base}})
   assert.equal((await response.json()).state,'blocked')
 }finally{await new Promise(resolve=>httpServer.close(resolve))}
})
