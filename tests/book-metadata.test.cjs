const {test}=require('node:test'),assert=require('node:assert/strict')
const M=require('../dist/book-metadata.js')
function packageDoc({titles=[],creators=[],refinements=[]}){
  const doc={},metadata={}
  const element=(v,dc=false)=>({textContent:v.text||'',namespaceURI:dc?'http://purl.org/dc/elements/1.1/':null,prefix:dc?'dc':null,getAttribute:k=>v[k]??null,getAttributeNS:(_,k)=>v['opf:'+k]??null})
  const R={elements:(n,name)=>n===doc&&name==='metadata'?[metadata]:n===metadata&&name==='meta'?refinements.map(x=>element(x)):n===metadata&&name==='title'?titles.map(x=>element(x,true)):n===metadata&&name==='creator'?creators.map(x=>element(x,true)):[]}
  return M.epubFields(doc,R)
}
test('EPUB3 main title plus explicit full subtitle and all author names, in declared order',()=>{
  const long='Learning with a Practical Purpose: '+('A complete title with details '.repeat(30)).trim()
  const metadata=packageDoc({titles:[{id:'short',text:'Short'},{id:'sub',text:'A real and useful subtitle'},{id:'main',text:long}],
    creators:[{id:'a2',text:'Dr. Alexandra Extraordinarily Long Full Name Junior'},{id:'ed',text:'An actual editor'},{id:'a1',text:'Another actual author'}],
    refinements:[{'refines':'#short',property:'title-type',text:'short'},{refines:'#main',property:'title-type',text:'main'},{refines:'#sub',property:'title-type',text:'subtitle'},
      {refines:'#a2',property:'display-seq',text:'2'},{refines:'#a1',property:'display-seq',text:'1'},{refines:'#a1',property:'role',text:'aut'},{refines:'#ed',property:'role',text:'edt'}]})
  assert.equal(metadata.title,long+': A real and useful subtitle')
  assert.ok(metadata.title.length>900)
  assert.deepEqual(metadata.authors,['Another actual author','Dr. Alexandra Extraordinarily Long Full Name Junior'])
})
test('EPUB2 unrefined titles and creator roles preserve originals while translators are not called authors',()=>{
  const metadata=packageDoc({titles:[{text:'The exact title'},{text:'Alternate title'}],creators:[{text:'One Author','opf:role':'aut'},{text:'Second Author'},{text:'Translator','opf:role':'trl'},{text:'One Author'}]})
  assert.deepEqual(metadata,{format:'epub',title:'The exact title',authors:['One Author','Second Author']})
})
test('PDF XMP title/authors override Info metadata when explicit',()=>{
  const fields=new Map([['dc:title','Original title with subtitle'],['dc:creator',['Long Name One','Long Name Two']]])
  assert.deepEqual(M.pdfFields({info:{Title:'old',Author:'old'},metadata:{get:k=>fields.get(k)}}),{format:'pdf',title:'Original title with subtitle',authors:['Long Name One','Long Name Two']})
  assert.deepEqual(M.pdfFields({info:{Title:'Info book',Author:'A Name; Other Name'}}),{format:'pdf',title:'Info book',authors:['A Name; Other Name']})
  assert.deepEqual(M.pdfFields({info:{Title:'',Author:''}}),{format:'pdf',title:'',authors:[]})
})
test('stored original bibliographic metadata never replaces learner-owned fields',()=>{
  const m={id:'id',file:true,filename:'old.epub',title:'My personal nickname',author:'My author correction',bookMetadata:{format:'epub',title:'Actual Book: Subtitle',authors:['First Actual Author','Second Actual Author']}}
  assert.equal(M.title(m),'Actual Book: Subtitle');assert.equal(M.byline(m),'First Actual Author, Second Actual Author')
  assert.equal(M.searchText(m),'Actual Book: Subtitle First Actual Author Second Actual Author')
  assert.equal(m.title,'My personal nickname');assert.equal(m.author,'My author correction')
})
test('metadata absence, unsupported formats, author fallback and safe string limits',()=>{
  const m={id:'none',file:true,filename:'missing.pdf',title:'Library title',bookMetadata:{format:'pdf',title:'',authors:[]}}
  assert.equal(M.title(m),'Library title');assert.equal(M.byline(m),'Author not listed')
  assert.equal(M.byline({...m,author:'Entered by learner'}),'Entered by learner')
  assert.equal(M.eligible({...m,file:false}),false);assert.equal(M.eligible({...m,filename:'plain.txt'}),false)
  assert.equal(M.byline({...m,bookMetadata:{format:'epub',title:'Wrong format',authors:['Wrong format']}}),'Author not listed')
  assert.equal(M.clean('  A title\nwith\t spaces and \u0000controls '),'A title with spaces and controls')
  assert.equal(M.clean('a'.repeat(200001)),'')
  assert.equal(M.clean('<script>literal title</script>'),'<script>literal title</script>')
})

test('learner corrections can match printed cover exactly without overwriting the original',()=>{
 const whole='A printed title that goes on and on without truncation: '+('The complete extended printed title '.repeat(12)).trim()
 const m={file:true,filename:'original.epub',title:'Old saved filename',bookMetadata:{format:'epub',title:'Unhelpful metadata title',authors:['Metadata author']},bookCoverDetails:{title:whole,authors:['A Long Full Author Name','Another Credited Author']}}
 assert.equal(M.title(m),whole); assert.equal(M.byline(m),'A Long Full Author Name, Another Credited Author')
 assert.ok(M.searchText(m).includes(whole));assert.ok(M.searchText(m).includes('Unhelpful metadata title'))
 assert.equal(m.bookMetadata.title,'Unhelpful metadata title');assert.equal(m.title,'Old saved filename')
})

test('generic PDF Info defaults are not claimed as actual cover details',()=>{
 assert.deepEqual(M.pdfFields({info:{Title:'untitled',Author:'anonymous'}}),{format:'pdf',title:'',authors:[]})
})

test('Short shelf titles preserve meaningful main titles, punctuation, short titles and word boundaries',()=>{
 assert.equal(M.shortTitle('The Habit Loop: How to Build Better Habits'),'The Habit Loop')
 assert.equal(M.shortTitle('Sapiens: A Brief History of Humankind'),'Sapiens')
 assert.equal(M.shortTitle('Part IV: A New Dawn'),'Part IV: A New Dawn')
 assert.equal(M.shortTitle('4:30 in the morning'),'4:30 in the morning')
 assert.equal(M.shortTitle('One — Two'),'One — Two')
 assert.equal(M.shortTitle('A little book'),'A little book')
 assert.equal(M.shortTitle('   '),'Untitled material')
 const long='The important things to remember when you are creating a beautiful and meaningful learning space for everyone'
 const short=M.shortTitle(long,58)
 assert.ok(short.endsWith('…'));assert.ok([...short].length<=58)
 assert.ok(long.startsWith(short.slice(0,-1)));assert.equal(long[short.slice(0,-1).length],' ')
 assert.equal(M.shortTitle('🧑‍🎓'.repeat(70),16).endsWith('…'),true)
 const record={id:'record',file:true,filename:'book.epub',title:'saved name',bookMetadata:{format:'epub',title:long,authors:['Actual Author']}}
 assert.equal(M.title(record),long);assert.equal(M.accessLabel(record,'Read '),'Read '+long+' — Actual Author')
 assert.ok(M.searchText(record).includes(long));assert.equal(record.title,'saved name')
})
test('Book metadata hydration keeps shelf caption short but full aria-label and full non-shelf title',()=>{
 const m={id:'hydrated',file:true,filename:'hydrated.epub',title:'old',bookMetadata:{format:'epub',title:'The Archive: An Illustrated History',authors:['Original Writer']}}
 const short={dataset:{bookMetaTitle:m.id},hasAttribute:k=>k==='data-book-meta-title'||k==='data-book-meta-short'}
 const long={dataset:{bookMetaTitle:m.id},hasAttribute:k=>k==='data-book-meta-title'}
 const access={dataset:{bookMetaAccessId:m.id,bookMetaAccessPrefix:'Read '},setAttribute(k,v){this[k]=v}}
 const container={querySelectorAll(selector){return selector==='[data-book-meta-title],[data-book-meta-author]'?[short,long]:selector==='[data-book-meta-access-id]'?[access]:[short,long]}}
 M.refresh(container,[m]);M.clear()
 assert.equal(short.textContent,'The Archive');assert.equal(short.title,'The Archive: An Illustrated History')
 assert.equal(long.textContent,'The Archive: An Illustrated History')
 assert.equal(access['aria-label'],'Read The Archive: An Illustrated History — Original Writer')
})

test('Only the actual shelf row uses shortened book captions and exposes complete accessible title',()=>{
 const app=require('node:fs').readFileSync(require('node:path').join(__dirname,'../dist/app.js'),'utf8')
 assert.match(app,/shelf\?bookShelfTitle\(m\):bookDisplayTitle\(m\)/)
 assert.match(app,/shelf&&canHaveBookCover\(m\)\?' data-book-meta-short'/)
 assert.match(app,/shelf\?bookShelfAccessAttrs\(m,/)
 assert.match(app,/function bookDisplayTitle\(m\).*DayleafBookMetadata.title\(m\)/)
})
