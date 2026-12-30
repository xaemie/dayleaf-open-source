const test=require('node:test');const assert=require('node:assert/strict');const A=require('../dist/ambience.js')
const crypto=require('node:crypto')
const flatten=r=>Buffer.concat(r.parts.map(b=>Buffer.from(b)))
const rms=buf=>{let sum=0;for(let i=0;i<buf.length;i+=2){const x=buf.readInt16LE(i)/32768;sum+=x*x}return Math.sqrt(sum/(buf.length/2))}
test('sound description blends recognised sounds and handles simple exclusions',()=>{
 assert.deepEqual(A.prompt('Gentle rain, crackling fire and distant birds').layers,['rain','fire','birds'])
 assert.deepEqual(A.prompt('Ocean waves without birds').layers,['ocean'])
 assert.deepEqual(A.prompt('rain, no rain and soft wind').layers,['wind'])
 assert.equal(A.prompt('a spaceship in quiet space').recognized,true)
 assert.equal(A.prompt('a medieval sword duel').recognized,false)
 assert.equal(A.prompt('silence').recognized,true)
 assert.equal(A.prompt('rain, wave, stream, wind, forest, fire, cafe, keyboard').layers.length,5)
})
test('bounded settings and deterministic nonempty, distinct sound waveforms',()=>{
 assert.equal(A.normalize({layers:['rain','rain','invalid'],volume:90}).volume,.35)
 assert.deepEqual(A.normalize({layers:['rain','rain','invalid']}).layers,['rain'])
 const samples=[]
 for(const {id} of A.sounds){
  const b=flatten(A.render(3,{layers:[id],volume:22,seed:701}))
  assert.equal(b.length,3*24000*2);assert.ok(rms(b)>0.0002,id)
  samples.push(crypto.createHash('sha256').update(b).digest('hex'))
 }
 assert.equal(new Set(samples).size,A.sounds.length)
 assert.deepEqual(flatten(A.render(1,{layers:['rain'],volume:20,seed:2})),flatten(A.render(1,{layers:['rain'],volume:20,seed:2})))
 assert.throws(()=>A.render(601,{layers:['rain']}),/10 minutes/)
})
test('continuous mixed sound keeps speech loud and avoids clipping',()=>{
 const n=24000,b=new ArrayBuffer(n*2),v=new DataView(b)
 for(let i=0;i<n;i++)v.setInt16(i*2,Math.round(30900*Math.sin(i*.08)),true)
 const source=Buffer.from(b.slice(0))
 A.create({layers:['rain','ocean','wind','fire','white'],volume:35,duck:true,seed:12}).pcm(b,{final:true})
 const mixed=Buffer.from(b)
 assert.ok(rms(mixed)>.8*rms(source))
 for(let i=0;i<mixed.length;i+=2)assert.ok(Math.abs(mixed.readInt16LE(i))<32767)
 assert.notDeepEqual(mixed,source)
})
test('ducking reduces background contribution during loud speech',()=>{
 const config={layers:['white'],seed:57,volume:30}
 const a=A.create({...config,duck:true}), b=A.create({...config,duck:false})
 let quiet=0,loud=0
 for(let i=0;i<24000;i++){const speech=.25*Math.sin(i*.2),baseline=speech*.91;quiet+=(a.next(speech)-baseline)**2;loud+=(b.next(speech)-baseline)**2}
 assert.ok(quiet<loud*.6)
})
test('a custom clip loops and blends without network',()=>{
 const custom=new Float32Array(24000).map((_,i)=>Math.sin(i*.04)*.25)
 const r=A.render(3,{layers:[],volume:22},custom),b=flatten(r)
 assert.equal(r.samples,72000);assert.ok(rms(b)>0.02)
 assert.equal(b.readInt16LE(b.length-2),0)
})
