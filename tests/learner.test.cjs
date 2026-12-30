const {test}=require('node:test'),assert=require('node:assert/strict'),L=require('../dist/learner.js');
test('deeper preference assessment ranks two and explains responses',()=>{
  const top=L.assessment([2,2,1,2,1,1,2]); assert.equal(top[0].name,'Maker'); assert.equal(top[1].name,'Planner'); assert.equal(top[0].reasons.length,4);assert.throws(()=>L.assessment([1,3]));assert.throws(()=>L.assessment([0,0,0,0,0,0,9]))
});
test('background information remains opt-in and private first name is excluded',()=>{
  const p={name:'Private',age:'25–34',region:'Lagos',occupation:'Designer',accessibility:'large text'};
  assert.equal(L.promptContext(p),'');const v=L.promptContext({...p,shareBackground:true});
  assert.match(v,/Lagos/);assert.match(v,/large text/);assert.doesNotMatch(v,/Private|25–34/);
  assert.equal(L.promptContext({...p,shareBackground:true,region:'',occupation:'',accessibility:''}),'')
});
test('quiz cites an actual passage, no fabricated text for unreadable sources',()=>{
  const source={id:'example',title:'Study notes',body:'A project plan explains how a team will divide responsibilities and meet deadlines.'};
  const qs=L.sourceQuestions([source]);assert.equal(qs.length,1);assert.equal(qs[0].sourceId,'example');assert.ok(source.body.includes(qs[0].answer));
  assert.equal(L.mark(qs,[qs[0].answer.toUpperCase()]).score,1);
  const wrong=L.mark(qs,['I don’t know']);assert.equal(wrong.score,0);assert.equal(wrong.level,'New to this');assert.equal(wrong.results[0].passage,source.body);
  assert.deepEqual(L.sourceQuestions([{id:'file',title:'Video'}]),[])
});
test('energy suggestion never increases available time',()=>{assert.equal(L.shortSession(7,'tired'),7);assert.equal(L.shortSession(50,'busy'),15);assert.equal(L.shortSession(30,'focused'),30)});
test('adaptive teaching weighs quiz results and missed sessions',()=>{
  assert.match(L.suggestion({feedback:'Just right',quiz:[{score:1,total:3}]}).direction,/worked example/);
  assert.match(L.suggestion({feedback:'Too easy'}).direction,/harder example/);
  assert.equal(L.suggestion({missed:1,minutes:45}).minutes,15);
  assert.equal(L.suggestion({feedback:'Try another format'}).format,'another');
  assert.equal(L.adaptiveDirection({learner:{adaptations:{s:{direction:'Practice new example'}}}},{id:'s'}),'Practice new example')
});
test('multiple interest choices are optional, preserve existing custom text and deduplicate selected categories',()=>{
 assert.ok(L.interestOptions.length>=18);
 assert.equal(L.interestValue([],''),'');
 const p=L.interestParts('Design & art, baking; psychology');
 assert.deepEqual(p.selected,['Design & art','Psychology']);assert.equal(p.other,'baking');
 assert.equal(L.interestValue(p.selected,p.other),'Design & art, Psychology, baking');
 assert.equal(L.interestValue(['Design & art','Design & art','unlisted'],'design & art, baking'),'Design & art, baking');
 assert.equal(L.interestParts('project management').other,'project management');
});
test('interest choices and accessibility preferences are shared only with deliberate consent',()=>{
 const interests=L.interestValue(['Business & careers','Books & literature'],'baking');
 assert.equal(L.promptContext({interests,accessibility:'captions'}),'');
 const shared=L.promptContext({interests,accessibility:'captions',shareBackground:true});
 assert.match(shared,/Business & careers, Books & literature, baking/);
 assert.match(shared,/captions/);
});
