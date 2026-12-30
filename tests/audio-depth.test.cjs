const test=require('node:test'),assert=require('node:assert/strict'),A=require('../dist/audio-workshop.js')
const mixed=[{id:'m',title:'Studio notes',body:'Contrast means a visible difference between text and its background. Strong contrast helps readers find the headline on a poster. Profit means the amount left after all costs are paid. A receipt confirms payment for a completed order.'}]
const modes=['podcast','debate','solo']
function built(title,materials=mixed,minutes=30){return modes.map(mode=>A.build({session:{title,focus:title},materials,minutes,mode}))}
test('short focused source gets substantially longer original examples without invented source facts or padding',()=>{
 for(const r of built('Contrast')){
  assert.equal(r.evidence.length,2);assert.ok(A.wordCount(r.script)>1150)
  assert.ok(r.estimatedMinutes>=9&&r.estimatedMinutes<30)
  assert.match(r.warning,/30-min target/);assert.match(r.script,/A menu board in a busy café/)
  assert.match(r.script,/A sale card is divided/);assert.match(r.script,/A phone shows a form/)
  assert.doesNotMatch(r.script,/Profit means|receipt confirms/)
  const segments=A.segments(r.script,'af_heart','af_bella',1,r.mode)
  assert.ok(segments.length>25&&segments.length<=500);assert.ok(segments.every(x=>x.text.length<=250))
  assert.equal(new Set(segments.map(x=>x.voice)).size,r.mode==='solo'?1:2)
 }
})
test('profit expanded cases use consistent money calculations and do not select unrelated contrast or receipt passages',()=>{
 for(const r of built('Profit')){
  assert.equal(r.evidence.length,1);assert.ok(A.wordCount(r.script)>1150)
  assert.match(r.script,/\$350 is the amount remaining/)
  assert.match(r.script,/\$30 per hour/)
  assert.match(r.script,/\$60 per hour/)
  assert.match(r.script,/\$50 shortfall/)
  assert.match(r.script,/\$650 before other costs/)
  assert.doesNotMatch(r.script,/Contrast means|receipt confirms/)
  assert.ok(r.estimatedMinutes<30);assert.match(r.warning,/imagined practice examples/)
 }
})
test('longer targets use more of the actual relevant source and generate whole renderable scripts',()=>{
 const distinct=[
 'When calculating profit on a freelance job, first list the agreed price and all direct costs, then establish the portion of shared expenses that belongs to the job before deciding what amount the business actually earned.',
 'A profit calculation can include the cost of materials, delivery, software and the time spent on a job; the calculation is useful only when the same categories are applied to each job you want to compare.',
 'Profit should be compared with the time spent because two jobs that leave the same amount after expenses can need very different numbers of hours, and the choice of job depends on what other confirmed work could fit in the saved hours.',
 'When a client has not yet paid the full price, a profit calculation is separate from the cash available today: money due in the future cannot be used to pay an expense that is due today.',
 'Calculate profit from the actual amount earned under the agreed price and the actual costs, rather than the amount you hoped to earn when the project was first planned, because estimates can change during the work.',
 'For a project with a fixed deadline, profit can decrease if an unexpected delay adds hours of paid help or additional transport, even if the price paid by the client remains the same.',
 'A discount changes profit by reducing the amount earned per sale, so check the amount remaining after the cost per product before assuming a larger number of orders will compensate for the lower selling price.',
 'Before using profit to compare supplier choices, check whether each supplier can provide the quality, quantity and delivery date promised to the customer, because a low purchase price is not the only thing that affects the work.',
 'Profit calculations should separate the direct cost of one project from expenses shared by several projects, with an explicit decision about how those shared costs are counted, so that expenses are neither ignored nor counted twice.',
 'A profit estimate made at the beginning of a job is a plan, while the final calculation uses the money earned and expenses actually incurred; compare the two to see where the assumptions about the work changed.',
 'When comparing potential profit from a new service, start with a clear description of the work included in the price, because adding extra tasks without revising the price can increase expenses and leave less money.',
 'Profit after all expenses is not the same as the price of a sale; a product with a large selling price but high production expenses can leave less than a smaller sale with lower expenses.'
 ]
 // A fairly substantial original study guide has varied, separate worked problems.
 const problems=Array.from({length:55},(_,i)=>{const price=300+i*11,cost=95+i*3;return 'Profit example '+(i+1)+': a fictional service has an agreed price of '+price+' dollars and direct expenses of '+cost+' dollars, leaving '+(price-cost)+' dollars before the other expenses; compare the same expense categories when choosing between this service and another offer.'})
 const m=[{id:'richer',title:'Profit study guide',body:[...distinct,...problems,'The capital of an unrelated town is not part of this topic.'].join('\n\n')}]
 for(const mode of modes){
  const short=A.build({session:{title:'Profit',focus:'Profit'},materials:m,minutes:5,mode})
  const long=A.build({session:{title:'Profit',focus:'Profit'},materials:m,minutes:30,mode})
  assert.ok(long.evidence.length>short.evidence.length)
  assert.ok(long.estimatedMinutes>=20)
  assert.ok(A.wordCount(long.script)>A.wordCount(short.script)*2)
  assert.ok(long.script.length<=35000)
  assert.ok(A.segments(long.script,'af_heart','af_bella',1,mode).length<=500)
  assert.doesNotMatch(long.script,/capital of an unrelated town/)
  console.log(mode+' rich-source: '+long.evidence.length+' passages, '+A.wordCount(long.script)+' words, estimated '+long.estimatedMinutes+' min')
 }
})
