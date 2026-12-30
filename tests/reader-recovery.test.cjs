const test=require('node:test'),assert=require('node:assert/strict')
const R=require('../dist/reader.js')
test('reader safely normalizes common XML/HTML named characters without running markup',()=>{
  assert.equal(R.safeEntities('A &lsquo;quote&rsquo;&hellip; &middot; &trade; &amp; &lt;'), 'A &#8216;quote&#8217;&#8230; &#183; &#8482; &amp; &lt;')
  assert.equal(R.safeEntities('Unknown &constructor; &name;'), 'Unknown &amp;constructor; &amp;name;')
  assert.equal(R.safeEntities('Already &#169; &#x2019;'), 'Already &#169; &#x2019;')
})
test('chapter seeking skips image-only covers and broken sections before readable text',async()=>{
  let visited=[]
  const book={mode:'epub',chapters:[{},{},{},{}],chapter:async i=>{visited.push(i);if(i===0)return {pages:[]};if(i===1)throw Error('Malformed part');return {title:'Actual chapter',pages:['The real text.']}}}
  const result=await R.findReadable(book,0)
  assert.deepEqual(visited,[0,1,2]);assert.equal(result.index,2);assert.equal(result.skipped,2);assert.equal(result.current.title,'Actual chapter')
  visited=[]
  const backward=await R.findReadable(book,1,-1);assert.equal(backward.index,-1);assert.equal(backward.skipped,2);assert.deepEqual(visited,[])
})
test('original PDF image pages count as readable even without text; PDF failures are bounded',async()=>{
  const book={mode:'pdf',chapters:[{},{},{},{},{}],chapter:async i=>({title:'Page '+i,pages:[''],image:new Blob(['fake image'])})}
  const result=await R.findReadable(book,0);assert.equal(result.index,0)
  let attempts=0;book.chapter=async()=>{attempts++;throw Error('PDF page unavailable')};const failed=await R.findReadable(book,0);assert.equal(failed.index,-1);assert.equal(attempts,3)
})
test('reader seek obeys cancellation and bounded EPUB scan',async()=>{
  let attempts=0;const book={mode:'epub',chapters:Array.from({length:10},()=>({})),chapter:async()=>{attempts++;return {pages:[]}}}
  const ctrl=new AbortController();ctrl.abort()
  await assert.rejects(R.findReadable(book,0,1,{signal:ctrl.signal}),/cancelled/)
  const result=await R.findReadable(book,0,1,{limit:2});assert.equal(result.index,-1);assert.equal(attempts,2)
})
test('original PDF eligibility and distinct saved text/PDF modes',()=>{
  assert.equal(R.isPdf({file:true,filename:'original.PDF'}),true)
  assert.equal(R.isPdf({file:true,mime:'application/pdf'}),true)
  assert.equal(R.isPdf({file:false,filename:'original.PDF'}),false)
  const book={mode:'pdf',chapters:[{key:'pdf:1'},{key:'pdf:2'}]},saved={mode:'text',key:'0',page:2,font:16,places:{pdf:{key:'pdf:2',page:0,font:24}}}
  assert.deepEqual(R.position(saved,book),{index:1,page:0,font:24})
})
