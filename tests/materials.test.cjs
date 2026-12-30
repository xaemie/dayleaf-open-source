const test=require('node:test'),assert=require('node:assert/strict'),M=require('../dist/materials.js');
const a={id:'a',title:'Study notes',body:'Project owners check deadlines.\n\nCustomer orders follow capacity.',kind:'note',subject:'Operations',importedAt:'2026-01-01'},b={id:'b',title:'Baking',body:'Customer orders exceed capacity.',kind:'book',folder:'Business',resume:{location:'Page 3'},importedAt:'2026-02-01'};
test('Title and tags suggested only from text',()=>{assert.equal(M.title('Learning_notes.txt'),'Learning notes');assert.ok(M.suggest(a).tags.includes('capacity'))});
test('Search yields matched location and filters by kind, subject, progress, date',()=>{assert.equal(M.search([a,b],{query:'deadline'})[0].hit.location,'Note section 1');assert.deepEqual(M.search([a,b],{query:'capacity',kind:'book',subject:'Business',progress:'started',since:'2026-01-15'}).map(x=>x.m.id),['b'])});
test('Extract simple text and retain named sections',async()=>{const f=new File(['Introduction\n\nDetailed example'],'book.txt',{type:'text/plain'}),r=await M.extract(f);assert.equal(r.status,'extracted');assert.equal(r.passages[1].location,'Text section 2');assert.equal(r.passages[1].text,'Detailed example')});
test('Unreadable media kept as manual recovery, no fake evidence',async()=>{const r=await M.extract(new File(['binary'],'recording.mp3',{type:'audio/mpeg'}));assert.equal(r.status,'manual');assert.equal(r.passages.length,0)});
test('Cancelled extraction stops cleanly',async()=>{const c=new AbortController();c.abort();await assert.rejects(M.extract(new File(['text'],'a.txt'),{signal:c.signal}),/cancelled/)});
test('Duplicates use exact bytes not name',async()=>{const x=new File(['same'],'a.txt'),y=new File(['same'],'b.txt');assert.equal(await M.fingerprint(x),await M.fingerprint(y));assert.notEqual(await M.fingerprint(x),await M.fingerprint(new File(['different'],'a.txt')))});
test('Connections provide exact passages without inferred agreement',()=>{const c=M.connections([a,b]);assert.equal(c.length,1);assert.ok(c[0].common.includes('capacity'));assert.equal(c[0].p.text,'Customer orders follow capacity.');assert.equal(c[0].r.text,b.body)});
test('Bookmarks preserve other positions, and notes augment extraction',()=>{const m={...a,passages:[{location:'Chapter 2',text:'Source evidence'}]},r=M.resume(m,{location:'Chapter 2',seconds:12});assert.equal(r.seconds,12);assert.equal(M.passages(m).length,3);assert.equal(M.resume({resume:r},{seconds:20}).location,'Chapter 2')});
test('Office-compatible ZIP entry decompresses and rejects oversized archive data',async()=>{
 const zlib=require('node:zlib'),name=Buffer.from('word/document.xml'),xml=Buffer.from('<w:p xmlns:w="urn:w"><w:t>Check task owner.</w:t></w:p>'),compressed=zlib.deflateRawSync(xml);
 const local=Buffer.alloc(30),central=Buffer.alloc(46),end=Buffer.alloc(22);
 local.writeUInt32LE(0x04034b50);local.writeUInt16LE(8,8);local.writeUInt32LE(compressed.length,18);local.writeUInt32LE(xml.length,22);local.writeUInt16LE(name.length,26);
 central.writeUInt32LE(0x02014b50);central.writeUInt16LE(8,10);central.writeUInt32LE(compressed.length,20);central.writeUInt32LE(xml.length,24);central.writeUInt16LE(name.length,28);
 end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);end.writeUInt32LE(central.length+name.length,12);end.writeUInt32LE(local.length+name.length+compressed.length,16);
 const archive=()=>new Blob([local,name,compressed,central,name,end]);
 assert.equal((await M.zipTexts(archive(),/^word\/document\.xml$/,()=>{}))[0].text,xml.toString());
 central.writeUInt32LE(2000001,24);
 await assert.rejects(M.zipTexts(archive(),/\.xml$/,()=>{}),/limit/)
});

test('batch picker accumulates across selections, skips empty files and respects the per-batch limit',()=>{
 const a={name:'book.pdf',size:10},b={name:'audio.wav',size:20},c={name:'note.txt',size:30},empty={name:'empty',size:0}
 assert.deepEqual(M.fileQueue([a],[b,empty]).files,[a,b]);
 assert.deepEqual(M.fileQueue([a],[b,empty]).empty,['empty']);
 assert.deepEqual(M.fileQueue([a,b],[a,c],2),{files:[a,b],empty:[],overflow:['note.txt']});
 assert.deepEqual(M.fileQueue([a],[b,c]).files,[a,b,c]);
});
