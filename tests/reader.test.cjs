const {test}=require('node:test')
const assert=require('node:assert/strict')
const zlib=require('node:zlib')
const R=require('../dist/reader.js')
function zip(entries){
  const body=[],directory=[];let offset=0
  for(const e of entries){
    const name=Buffer.from(e.name),plain=Buffer.from(e.text),data=e.method===8?zlib.deflateRawSync(plain):plain,flags=e.flags||0,method=e.method||0
    const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt16LE(flags,6);local.writeUInt16LE(method,8);local.writeUInt32LE(data.length,18);local.writeUInt32LE(plain.length,22);local.writeUInt16LE(name.length,26)
    const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(flags,8);central.writeUInt16LE(method,10);central.writeUInt32LE(data.length,20);central.writeUInt32LE(plain.length,24);central.writeUInt16LE(name.length,28);central.writeUInt32LE(offset,42)
    body.push(local,name,data);directory.push(central,name);offset+=local.length+name.length+data.length
  }
  const cd=Buffer.concat(directory),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(offset,16)
  return new Blob([...body,cd,end])
}
test('reader resolves EPUB paths and rejects remote or escaping targets',()=>{
  assert.equal(R.path('OPS/book.opf','chapters/a%20b.xhtml#section'),'OPS/chapters/a b.xhtml')
  assert.equal(R.path('OPS/book.opf','../chapter.xhtml'),'chapter.xhtml')
  for(const href of ['../../x','https://x','file:///a','/abs','%2e%2e/%2e%2e/x','..\\secret','mailto:a','//host'])assert.equal(R.path('OPS/book.opf',href),'')
})
test('reader opens stored and deflated archive entries by exact name',async()=>{
  const book=await R.archive(zip([{name:'OPS/two.xhtml',text:'Second',method:8},{name:'OPS/one.xhtml',text:'First'}]))
  assert.equal(await book.read('OPS/one.xhtml'),'First');assert.equal(await book.read('OPS/two.xhtml'),'Second')
})
test('reader refuses protected ZIP entries, missing entries, duplicated paths, invalid archive and traversal',async()=>{
  const protectedBook=await R.archive(zip([{name:'text.xhtml',text:'Protected',flags:1}]))
  await assert.rejects(protectedBook.read('text.xhtml'),/protected/)
  await assert.rejects(protectedBook.read('not-present'),/missing/)
  await assert.rejects(R.archive(zip([{name:'same',text:'a'},{name:'same',text:'b'}])),/duplicated/)
  await assert.rejects(R.archive(zip([{name:'../bad',text:'a'}])),/Unsafe/)
  await assert.rejects(R.archive(new Blob(['invalid'])),/EPUB/)
})
test('reader bounds decompression and original input',async()=>{
  const book=await R.archive(zip([{name:'large.xhtml',text:'A'.repeat(4*1024*1024+1),method:8}]))
  await assert.rejects(book.read('large.xhtml'),/4 MB/)
})
test('reader finds pages, keeps paragraphs whole when possible and splits long text',()=>{
  assert.deepEqual(R.pageText('one\n\ntwo',7),['one','two'])
  const pages=R.pageText(('a very long paragraph for reading ').repeat(100),100)
  assert.ok(pages.length>1);assert.ok(pages.every(p=>p.length<=100))
})
test('reader text documents preserve locations; position restores only matching mode and known key',async()=>{
  const book=R.textBook([{location:'PDF page 2',text:'hello'},{location:'PDF page 3',text:'world'},{location:'No text',text:''}])
  assert.equal(book.chapters.length,2)
  assert.deepEqual(await book.chapter(1),{title:'PDF page 3',pages:['world']})
  assert.deepEqual(R.position({mode:'text',key:'1',page:2,font:24},book),{index:1,page:2,font:24})
  assert.deepEqual(R.position({mode:'epub',key:'1',page:2,font:19},book),{index:0,page:0,font:18})
  assert.throws(()=>R.textBook([]),/No readable text/)
})
test('EPUB eligibility recognizes filenames and MIME type',()=>{
  assert.equal(R.isEpub({file:true,filename:'Book.EPUB'}),true)
  assert.equal(R.isEpub({file:true,mime:'application/epub+zip'}),true)
  assert.equal(R.isEpub({file:false,filename:'Book.epub'}),false)
})
