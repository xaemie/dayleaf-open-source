const {test}=require('node:test'),assert=require('node:assert/strict'),D=require('../dist/core.js')
test('learner intention adds a useful teaching instruction without disclosing private background',()=>{
 const p={type:0,level:'New to this',language:'English',path:'Work',tone:'Warm and conversational',shareBackground:false,occupation:'private employer',studyGoal:{sessionsPerWeek:3,intention:'Apply it at work'}}
 const s={title:'Profit',goal:'Understand',time:'09:00',minutes:20,path:'Work',focus:''}
 const m=[{title:'Profit notes',body:'Profit is money left after expenses.'}]
 const full=D.prompt(p,s,m,'audio')
 assert.match(full,/Include a practical work decision and a useful way to check the result/)
 assert.doesNotMatch(full,/private employer/)
 assert.doesNotMatch(D.prompt({...p,studyGoal:{intention:'No preference'}},s,m,'audio'),/Include a practical work decision/)
 assert.ok(D.compactPrompt(p,s,m,'audio').length<=500)
})
