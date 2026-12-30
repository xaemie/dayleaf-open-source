const {test}=require('node:test'),assert=require('node:assert/strict'),F=require('../dist/quick-find.js')
const state={materials:[{id:'m1',title:'Bakery profit notes',kind:'note',focus:'Costs'},{id:'m2',title:'Contrast and color',kind:'note'}],sessions:[{id:'s1',title:'Profit',date:'2026-12-30',formats:['audio']},{id:'s2',title:'Plan a shoot',date:'2027-01-02',formats:['video']}],outputs:[{id:'o1',title:'Profit podcast',format:'audio',day:'2026-12-30'}]}
test('global find ranks exact titles and combines local saved material, sessions and outputs',()=>{
 const result=F.results(state,'  Profit ',s=>s.date);
 assert.equal(result[0].id,'s1');assert.deepEqual(new Set(result.filter(x=>x.id).map(x=>x.id)),new Set(['s1','m1','o1']));assert.equal(result[0].day,'2026-12-30')
})
test('search for an action and a multiword material, no fabricated matches',()=>{
 assert.equal(F.results(state,'games')[0].action,'playLearn')
 assert.equal(F.results(state,'bakery costs')[0].id,'m1')
 assert.deepEqual(F.results(state,'unknown thing'),[])
})
test('empty query shows bounded destinations; results cap and Unicode normalization',()=>{
 assert.equal(F.results(state,'',undefined,4).length,4)
 assert.equal(F.norm('  Ｐｒｏｆｉｔ  '),'profit')
 assert.equal(F.results(state,'profit',undefined,1).length,1)
})
test('quick-find opens the selected real destination without mutating study data',async()=>{
 const fs=require('node:fs'),vm=require('node:vm'),src=fs.readFileSync(require.resolve('../dist/quick-find.js'),'utf8')
 const eventHandlers={},nodes={
  '#quick-find-input':{value:'',listeners:{},addEventListener(n,f){this.listeners[n]=f}},
  '#quick-find-count':{textContent:''},
  '#quick-find-results':{innerHTML:'',listeners:{},addEventListener(n,f){this.listeners[n]=f},querySelector(){return null}}
 }
 const calls=[],actions={session:b=>calls.push(b.dataset)}
 const data=structuredClone({...state,profile:{type:0}}),before=structuredClone(data)
 const context={actions,data,saving:false,modal:{open:false},document:{addEventListener:(n,f)=>eventHandlers[n]=f},$:(k)=>nodes[k],show:(title,markup)=>{calls.push(title);context.modal.open=true},hide:()=>{context.modal.open=false},nextDate:s=>s.date,esc:s=>String(s),I:()=>'',fail:e=>{throw e}}
 vm.createContext(context);vm.runInContext(src,context);actions.quickFind()
 nodes['#quick-find-input'].value='Profit';nodes['#quick-find-input'].listeners.input()
 assert.match(nodes['#quick-find-results'].innerHTML,/data-find="0"/)
 await nodes['#quick-find-results'].listeners.click({target:{closest:()=>({dataset:{find:'0'}})}})
 assert.equal(calls[0],'Find anything');assert.equal(calls[1].id,'s1');assert.equal(calls[1].day,'2026-12-30');assert.deepEqual(data,before)
})
