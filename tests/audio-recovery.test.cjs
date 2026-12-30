const test=require('node:test'),assert=require('node:assert/strict'),A=require('../dist/audio-workshop.js')
const materials=[{id:'pdf',kind:'book',title:'Uploaded project handbook.pdf',passages:[{location:'Page 4',text:'A workflow lists the steps of a job and names who is responsible. A clear owner checks whether the step is complete.'}]},{id:'epub',kind:'book',title:'Personal reading.epub',passages:[{location:'Chapter 2',text:'Profit means the money left after the business pays its costs.'}]}]
test('automatic overview spans selected extracted PDF and EPUB, explicit recap remains single-source',()=>{
 const original=A.build({session:{title:'Volcanoes',focus:'Volcanoes'},materials})
 assert.ok(original.script);assert.equal(original.overview,true);assert.deepEqual(new Set(original.evidence.map(e=>e.sourceId)),new Set(['pdf','epub']));assert.match(original.script,/Our learning question is: Volcanoes/);assert.match(original.script,/not pretend the book gives a direct answer/)
 for(const m of materials){
  const recap=A.build({session:{title:m.title,focus:''},materials:[m],sourceOnly:true,mode:'podcast'})
  assert.ok(recap.script);assert.ok(recap.evidence.every(e=>e.sourceId===m.id));assert.match(recap.script,/Welcome to the Day Leaf podcast/)
  assert.ok(recap.script.includes(m.passages[0].text.split('. ')[0]))
  assert.doesNotMatch(recap.script,/Volcanoes/)
 }
 const one=A.build({session:{title:materials[0].title},materials,sourceOnly:true})
 assert.ok(one.evidence.every(e=>e.sourceId==='pdf'))
 const brief=A.writingBrief({session:{title:materials[0].title},materials,sourceOnly:true})
 assert.match(brief,/A workflow lists the steps/)
 assert.doesNotMatch(brief,/Profit means/)
})
test('source recap cannot invent readable content from an audio recording or unextracted file',()=>{
 const result=A.build({session:{title:'Recording'},materials:[{id:'a',title:'Recording',file:true,kind:'audio'}],sourceOnly:true})
 assert.equal(result.script,'');assert.equal(result.evidence.length,0);assert.match(result.warning,/Add notes, a transcript/)
})

test('very short source words are preserved as a traceable excerpt rather than dropped',()=>{const r=A.build({session:{title:'Volcanoes'},materials:[{id:'short',title:'Note',body:'Pay invoices.'}]});assert.equal(r.overview,true);assert.equal(r.evidence[0].text,'Pay invoices.');assert.ok(r.script.includes('Pay invoices.'))})

test('recipe evidence offers concrete realtor analogies without nutrition or career claims in all modes',()=>{
 const mat={id:'recipe',title:'Cookbook',passages:[{location:'Page 12',text:'Prepare the ingredients before cooking. Cook the lentils for 25 minutes. Lentils contain iron.'}]}
 const session={title:'Career',focus:'How do I become a realtor?'}
 for(const mode of ['solo','podcast','debate']){
  const r=A.build({session,materials:[mat],mode,minutes:5})
  assert.equal(r.overview,true);assert.equal(r.requested,session.focus);assert.match(r.script,/What the source says, from Cookbook, Page 12/);assert.match(r.script,/house viewing/);assert.match(r.script,/confirm the visit/);assert.match(r.script,/does not establish that eating iron/);assert.match(r.script,/actual qualifications, registration requirements/);assert.match(r.script,/imagined application, not advice from the source/);assert.match(r.script,/Our learning question is: How do I become a realtor/);assert.ok(r.evidence.every(e=>e.sourceId==='recipe'))
 }
 const brief=A.writingBrief({session,materials:[mat]});assert.match(brief,/How do I become a realtor/);assert.match(brief,/Never infer health or professional qualification claims/)
 const exact=A.build({session:{title:'Lentils',focus:'Lentils'},materials:[mat]});assert.equal(exact.overview,false);assert.doesNotMatch(exact.script,/Our learning question is/);assert.doesNotMatch(exact.script,/house viewing/)
})

test('multiple selected books and short notes supply distinct references, even on a short target',()=>{
 const books=[{id:'food',title:'Cookbook',passages:[{location:'Page 4',text:'Prepare the ingredients and measure portions before cooking.'}]},{id:'plan',title:'Planning guide',passages:[{location:'Chapter 2',text:'Schedule each appointment and confirm each contact before the meeting.'}]},{id:'short',title:'Remember',body:'Call back.'}]
 const session={title:'Career',focus:'How to become a realtor'}
 for(const mode of ['solo','podcast','debate']){
  const r=A.build({session,materials:books,minutes:1,mode})
  assert.equal(r.overview,true);assert.deepEqual(new Set(r.evidence.map(e=>e.sourceId)),new Set(['food','plan','short']))
  assert.match(r.script,/Cookbook, Page 4/);assert.match(r.script,/Planning guide, Chapter 2/);assert.match(r.script,/Remember, Note section 1/);assert.match(r.script,/house viewing/);assert.match(r.script,/confirm the visit/);assert.match(r.script,/Call back/);assert.doesNotMatch(r.script,/Unselected book/)
 }
})
test('exact focus from multiple selected books is prioritized; optional unrelated reference stays application-only',()=>{
 const materials=[{id:'a',title:'Design basics',body:'Contrast improves visibility between text and its background.'},{id:'b',title:'Design practice',body:'Contrast helps a visitor read the text on a bright poster.'},{id:'c',title:'Cookbook',body:'Prepare ingredients before cooking.'}]
 const session={title:'Contrast',focus:'Contrast'}
 const exact=A.build({session,materials,minutes:1});assert.equal(exact.overview,false);assert.deepEqual(new Set(exact.evidence.map(e=>e.sourceId)),new Set(['a','b']));assert.doesNotMatch(exact.script,/Cookbook/)
 const extra=A.build({session,materials,minutes:1,includeRelated:true});assert.equal(extra.overview,false);assert.equal(extra.related.length,1);assert.equal(extra.evidence.find(e=>e.sourceId==='c').applicationOnly,true);assert.match(extra.script,/additional sources offer ideas to test, not extra proof/);assert.match(extra.script,/Cookbook, Note section 1/)
 const brief=A.writingBrief({session,materials,includeRelated:true});assert.match(brief,/Application only: Cookbook/)
})
