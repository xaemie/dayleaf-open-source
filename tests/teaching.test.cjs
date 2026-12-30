const test=require('node:test');const assert=require('node:assert/strict')
const T=require('../dist/teaching.js'),A=require('../dist/audio-workshop.js')
const material=(id,title,text)=>({id,title,passages:[{location:'Page 1',text}]})
const books=[
 material('a','Planning course','A bakery should check the available hours before accepting new orders. The owner can agree a new deadline when the team has no more capacity.'),
 material('b','Small business guide','A bakery should check the available hours before accepting new orders. The team should calculate costs before choosing a price.')
]
test('relevant scenarios have correct practical maths and a clear action',()=>{
 const c=T.select('Manage budget, costs and profit',{},1)[0]
 assert.equal(c.id,'money');assert.match(c.answer,/one hundred and twenty dollars/);assert.match(c.action,/costs/)
 assert.deepEqual(T.select('quantum chromodynamics'),[])
})
test('different lessons change their opening, questions, explanation and next action',()=>{
 const a=A.build({session:{title:'Budget and costs',focus:'profit'},materials:[material('b','Business','Revenue and expenses both affect profit. A price must cover the costs and work.')],minutes:5})
 const b=A.build({session:{title:'Design a user-friendly website',focus:'navigation'},materials:[material('d','Design','Visitors must find the navigation and order button to use the website.')],minutes:5})
 assert.match(a.script,/one hundred and twenty dollars/);assert.match(b.script,/Ask a new visitor/)
 assert.doesNotMatch(b.script,/two hundred/)
 assert.match(a.script,/Pause and try answering/)
})
test('difficulty alters the lesson and advanced study adds a second problem',()=>{
 const base={session:{title:'Planning orders',focus:'capacity'},materials:books,minutes:10}
 const easy=A.build({...base,adaptation:{direction:'Define terms and focus on one key idea'}})
 const harder=A.build({...base,adaptation:{direction:'Try a harder example and explain a trade-off'}})
 assert.equal(easy.style,'foundation');assert.equal(harder.style,'challenge')
 assert.match(harder.script,/another baker has two hours free/);assert.doesNotMatch(easy.script,/another baker has two hours free/)
 assert.match(easy.script,/Capacity means/)
})
test('cross-material candidate connects actual selected passages without claiming agreement',()=>{
 const r=A.build({session:{title:'Business planning',focus:'orders and costs'},materials:books,minutes:10})
 assert.ok(r.links.length);assert.equal(r.links[0].a.sourceId,'a')
 assert.equal(r.links[0].b.sourceId,'b')
 assert.ok(['related','theme','agreement','difference','complementary'].includes(r.links[0].relation))
 assert.match(r.script,/different materials/)
 assert.ok(r.links[0].reason.length)
})
test('late evidence is considered; duplicate unrelated sources are not treated as shared claims',()=>{
 const passages=Array.from({length:220},(_,i)=>({location:'Page '+i,text:'Unrelated detail number '+i+' about a long geological description.'}))
 passages.push({location:'Late page',text:'Profit is money left after paying the costs of a job.'})
 const e=A.extractEvidence([{id:'x',title:'Text book',passages}], 'profit costs job',1)
 assert.equal(e[0].location,'Late page')
 const r=A.build({session:{title:'Different ideas'},materials:[material('a','A','Quartz contains silicate crystals and may appear in granite.'),material('b','B','A telescope can capture light arriving from distant celestial objects.')]})
 assert.equal(r.links.length,0);assert.match(r.script,/not found a reliable shared claim/)
})
test('unrelated source becomes explicitly different overview, not spoken as support for topic',()=>{
 const r=A.build({session:{title:'Reading habits',focus:'Build a routine after breakfast'},materials:[material('x','Engineering','Quartz contains silicate crystals and may appear in granite.')]})
 assert.equal(r.overview,true);assert.ok(r.script);assert.equal(r.evidence.length,1);assert.match(r.script,/Quartz contains/);assert.match(r.script,/Build a routine after breakfast/);assert.match(r.script,/A direct connection is not clear/)
})
