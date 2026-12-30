const {test}=require('node:test'),assert=require('node:assert/strict')
const C=require('../dist/book-covers.js'),R=require('../dist/reader.js')
function png(w=120,h=200){const p=Buffer.alloc(32);Buffer.from([137,80,78,71,13,10,26,10]).copy(p);p.writeUInt32BE(13,8);p.write('IHDR',12);p.writeUInt32BE(w,16);p.writeUInt32BE(h,20);return p}
function jpeg(w=120,h=200){const p=Buffer.alloc(36);p[0]=0xff;p[1]=0xd8;p[2]=0xff;p[3]=0xc0;p.writeUInt16BE(9,4);p[6]=8;p.writeUInt16BE(h,7);p.writeUInt16BE(w,9);return p}
function webp(w=120,h=200,animated=false){const p=Buffer.alloc(32);p.write('RIFF',0);p.write('WEBP',8);p.write('VP8X',12);p[20]=animated?2:0;p.writeUIntLE(w-1,24,3);p.writeUIntLE(h-1,27,3);return p}
test('covers recognize only size-limited actual raster signatures',()=>{
  assert.deepEqual(C.rasterInfo(png()),{mime:'image/png',width:120,height:200})
  assert.deepEqual(C.rasterInfo(jpeg()),{mime:'image/jpeg',width:120,height:200})
  assert.deepEqual(C.rasterInfo(webp()),{mime:'image/webp',width:120,height:200})
  for(const bad of [Buffer.from('<svg width="123" height="456"></svg>'),png(6001,200),png(5000,5000),png(0,2),webp(3,4,true),Buffer.alloc(4*1024*1024+1),Buffer.alloc(30)])assert.equal(C.rasterInfo(bad),null)
})
test('explicit EPUB3 cover takes priority, then legacy EPUB2 metadata; no filename guess',()=>{
  const items=[{id:'bad',file:'cover.svg',mime:'image/svg+xml',properties:'cover-image'},{id:'legacy',file:'actual.jpg',mime:'image/jpeg'},{id:'modern',file:'front.png',mime:'image/png',properties:'nav cover-image'},{id:'unmarked',file:'cover.jpg',mime:'image/jpeg'}]
  assert.deepEqual(C.chooseCover(items,['legacy','modern']).map(x=>x.id),['modern','legacy'])
  assert.deepEqual(C.chooseCover(items.filter(x=>x.id!=='modern'),[]),[])
})
test('cover eligibility excludes web links and unknown formats',()=>{
  assert.equal(C.eligible({file:true,filename:'A.EPUB'}),true)
  assert.equal(C.eligible({file:true,filename:'A.pdf'}),true)
  assert.equal(C.eligible({file:true,mime:'application/pdf'}),true)
  assert.equal(C.eligible({file:false,filename:'A.epub'}),false)
  assert.equal(C.eligible({file:true,filename:'A.txt'}),false)
  assert.deepEqual(C.scaled(1200,2000),{width:288,height:480})
  assert.deepEqual(C.scaled(100,150),{width:100,height:150})
})
// Synthetic package documents exercise extraction without reaching the network.
// Actual archive decompression and XML rendering are separately browser-tested.
function mockPackage({items,legacy=[],assets}){
  const manifest={},metadata={},doc={},container={}
  const attrs=a=>({getAttribute:k=>a[k]??null})
  const entries=new Map([['META-INF/container.xml',1],['OPS/book.opf',1],...Object.keys(assets).map(k=>[k,1])])
  const reads=[]
  return {reads,api:{path:R.path,archive:async()=>({entries,read:async name=>name,readBytes:async name=>{reads.push(name);return assets[name]}}),xml:x=>x==='META-INF/container.xml'?container:doc,
    elements:(n,t)=>n===container&&t==='rootfile'?[attrs({'full-path':'OPS/book.opf'})]:n===doc&&t==='manifest'?[manifest]:n===doc&&t==='metadata'?[metadata]:n===manifest&&t==='item'?items.map(attrs):n===metadata&&t==='meta'?legacy.map(content=>attrs({name:'cover',content})):[]}}
}
test('only explicit local cover bytes are read; corrupt modern image falls back to legacy',async()=>{
  const {api,reads}=mockPackage({items:[
    {id:'evil',href:'https://host/remote.png','media-type':'image/png',properties:'cover-image'},
    {id:'first',href:'corrupt.png','media-type':'image/png',properties:'cover-image'},
    {id:'legacy',href:'front.jpg','media-type':'image/jpeg'},
    {id:'extra',href:'cover.png','media-type':'image/png'}
  ],legacy:['legacy'],assets:{'OPS/corrupt.png':jpeg(),'OPS/front.jpg':jpeg(),'OPS/cover.png':png()}})
  const found=await C.epubCover(new Blob(),api)
  assert.deepEqual(reads,['OPS/corrupt.png','OPS/front.jpg'])
  assert.equal(found.blob.type,'image/jpeg');assert.equal(found.info.height,200)
})
test('unmarked or SVG metadata is no cover, never guessed or decoded',async()=>{
  const {api,reads}=mockPackage({items:[{id:'bad',href:'cover.svg','media-type':'image/svg+xml',properties:'cover-image'},{id:'notCover',href:'cover.png','media-type':'image/png'}],assets:{'OPS/cover.svg':Buffer.from('<svg>'), 'OPS/cover.png':png()}})
  assert.equal(await C.epubCover(new Blob(),api),null);assert.deepEqual(reads,[])
})

test('explicit older EPUB cover-page guide can identify one genuine local raster, not an arbitrary image',async()=>{
 const container={},doc={},manifest={},guide={},page={}
 const attrs=a=>({getAttribute:k=>a[k]??null})
 const items=[attrs({id:'coverPage',href:'page.xhtml','media-type':'application/xhtml+xml'}),attrs({id:'front',href:'front.png','media-type':'image/png'}),attrs({id:'unrelated',href:'unrelated.jpg','media-type':'image/jpeg'})]
 const entries=new Map(['META-INF/container.xml','OPS/book.opf','OPS/page.xhtml','OPS/front.png','OPS/unrelated.jpg'].map(k=>[k,1]))
 const reads=[]
 const mock={path:R.path,archive:async()=>({entries,read:async n=>n,readBytes:async n=>{reads.push(n);return png()}}),xml:n=>n==='META-INF/container.xml'?container:n==='OPS/book.opf'?doc:page,
 elements:(n,t)=>n===container&&t==='rootfile'?[attrs({'full-path':'OPS/book.opf'})]:n===doc&&t==='manifest'?[manifest]:n===doc&&t==='guide'?[guide]:n===guide&&t==='reference'?[attrs({type:'cover',href:'page.xhtml'})]:n===manifest&&t==='item'?items:n===page&&t==='img'?[attrs({src:'front.png'})]:[]}
 const found=await C.epubCover(new Blob(),mock)
 assert.equal(found.blob.type,'image/png');assert.deepEqual(reads,['OPS/front.png'])
})
