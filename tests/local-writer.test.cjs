const test=require('node:test');const assert=require('node:assert/strict');const http=require('node:http')
const {createHandler,validated,MODELS}=require('../scripts/local-writer.cjs')
const sample={turns:Array.from({length:6},(_,i)=>({speaker:i%2?'B':'A',text:'Imagine a team checking its budget and available time before agreeing to take on another job for the week.'}))}
test('model output must contain meaningful two-host turns',()=>{
 assert.match(validated(sample),/Host A:/);assert.match(validated(sample),/Host B:/)
 assert.throws(()=>validated({turns:[{speaker:'A',text:'Hello'}]}),/complete/)
 assert.throws(()=>validated({turns:sample.turns.map(t=>({...t,speaker:'A'}))}),/two-host/)
 assert.throws(()=>createHandler({modelBase:'https://example.com/'}),/loopback/)
})
test('loopback endpoint validates requests and uses only explicitly installed local model with no retention',async()=>{let port,calls=[]
 const fetcher=async(url,opt={})=>{
  calls.push({url:String(url),opt})
  if(url.pathname==='/api/tags')return new Response(JSON.stringify({models:[{name:'qwen2.5:1.5b'},{name:'cloud-service:cloud'}]}))
  if(url.pathname==='/api/chat')return new Response(JSON.stringify({message:{content:JSON.stringify(sample)},done:true,done_reason:'stop'}))
  throw Error('unexpected request')
 }
 let route;const server=http.createServer((q,r)=>route(q,r))
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));port=server.address().port;route=createHandler({port,fetcher})
 const origin='http://127.0.0.1:'+port
 try{
  const status=await fetch(origin+'/api/local-writer/status').then(r=>r.json());assert.deepEqual(status.models,['qwen2.5:1.5b'])
  const payload={model:'qwen2.5:1.5b',brief:'A source-based lesson with an explicit example and evidence of planning.'}
  const post=(body,headers)=>fetch(origin+'/api/local-writer/draft',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)})
  assert.equal((await post(payload,{Origin:'https://example.com'})).status,403)
  assert.equal((await post({...payload,model:'cloud-service:cloud'},{Origin:origin})).status,400)
  assert.equal((await post({...payload,model:'qwen2.5:3b'},{Origin:origin})).status,400)
  const completed=await post(payload,{Origin:origin});assert.equal(completed.status,200);assert.match((await completed.json()).script,/Host B:/)
  const chat=calls.find(x=>x.url.endsWith('/api/chat'));assert.ok(chat.url.startsWith('http://127.0.0.1:11434/'))
  const sent=JSON.parse(chat.opt.body);assert.equal(sent.model,payload.model);assert.equal(sent.stream,false);assert.equal(sent.keep_alive,0);assert.equal(sent.messages[1].content,payload.brief)
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
})
test('unavailable optional AI fails gracefully, built-in teaching remains independent',async()=>{
 let route;const server=http.createServer((q,r)=>route(q,r))
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const port=server.address().port
 route=createHandler({port,fetcher:async()=>{throw Error('not running')}})
 try{const r=await fetch('http://127.0.0.1:'+port+'/api/local-writer/status').then(r=>r.json());assert.equal(r.ready,false);assert.deepEqual(r.models,[])}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
})

test('solo writer validation requires one presenter and rejects a mixed dialogue',()=>{
 const solo={turns:sample.turns.map(t=>({...t,speaker:'A'}))}
 assert.match(validated(solo,'solo'),/Host A:/)
 assert.doesNotMatch(validated(solo,'solo'),/Host B:/)
 assert.throws(()=>validated(sample,'solo'),/complete solo/)
})

test('a podcast local-writer result still requires both co-hosts',()=>{
 assert.match(validated(sample,'podcast'),/Host A:/);assert.match(validated(sample,'podcast'),/Host B:/)
 assert.throws(()=>validated({turns:sample.turns.map(t=>({...t,speaker:'A'}))},'podcast'),/two-host/)
})
