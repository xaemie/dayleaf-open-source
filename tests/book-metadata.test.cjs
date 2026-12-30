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
