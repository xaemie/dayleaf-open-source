const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path')
const D=require('../dist/core.js'),M=require('../dist/materials.js')
const read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8')
const note={id:'note1',kind:'note',title:'Colour basics',body:'Contrast helps the reader. Greyscale and <text> make contrast easier to see.',subject:'Design',importedAt:'2026-12-29'}
const second={id:'note2',kind:'note',title:'Design examples',body:'Greyscale makes contrast easier to check before choosing colour.',subject:'Design',importedAt:'2026-12-30'}
const audio={id:'recording',kind:'audio',title:'Recording',file:true,filename:'voice.mp3',mime:'audio/mpeg',bytes:3600,body:'',importedAt:'2026-12-28'}
function setup(materials=[note,second,audio]){
 const nodes=new Map(),state={profile:{},materials:structuredClone(materials),sessions:[],outputs:[],done:[],dismissedConnections:[]}
 let shown
 const elem=()=>({innerHTML:'',textContent:'',disabled:false,hidden:false,value:'',files:[],dataset:{},listeners:{},focus(){},addEventListener(name,f){this.listeners[name]=f},removeEventListener(){},classList:{add(){},remove(){}}})
 const lookup=s=>{if(!nodes.has(s))nodes.set(s,elem());return nodes.get(s)}
 const boxes=[]
 const ctx=vm.createContext({Dayleaf:D,Materials:M,Art:{icon:()=>'',sprig:()=>''},Shelf:{},Planner:{},document:{querySelector:lookup,querySelectorAll:s=>s.includes('connection-material')?(s.endsWith(':checked')?boxes.filter(b=>b.checked):boxes):[]},capture:(title,html,submit)=>{shown={title,html,submit}},state,AbortController,Blob,File,setTimeout,clearTimeout,console})
 const run=s=>vm.runInContext(s,ctx)
 run(read('app.js'));run(read('library.js'))
 run("data=state;tab='library';show=capture;hide=()=>{};render=()=>library();toast=()=>{};update=async(fn)=>fn(data)")
 return {run,lookup,boxes,elem,state,get shown(){return shown}}
}
function fd(obj){return {get:k=>obj[k]??'',getAll:k=>obj[k]??[],has:k=>k in obj}}
test('Compact Library has search, Add to library, one filter dialog and source readiness',()=>{
 const s=setup();s.run('library()')
 assert.match(s.lookup('#main').innerHTML,/Search materials/)
 assert.match(s.lookup('#main').innerHTML,/Add to library/)
 assert.match(s.lookup('#main').innerHTML,/data-act="libraryTools"/)
 s.run('actions.libraryTools()')
 assert.match(s.shown.html,/Search options/)
 assert.match(s.lookup('#results').innerHTML,/Text ready/)
 assert.match(s.lookup('#results').innerHTML,/Needs a transcript/)
 assert.equal(s.lookup('#library-result-count').textContent,'3 materials')
 assert.doesNotMatch(s.lookup('#main').innerHTML,/filter-kind/)
 s.run('actions.libraryFilters()')
 assert.match(s.shown.html,/filter-kind/)
 assert.match(s.shown.html,/filter-subject/)
 assert.match(s.shown.html,/filter-progress/)
 assert.match(s.shown.html,/filter-since/)
})
test('Search highlights exact readable words safely; opening a passage keeps search and exposes original',async()=>{
 const s=setup();s.run('library()');s.lookup('#search').oninput({target:{value:'greyscale'}})
 const results=s.lookup('#results').innerHTML
 assert.match(results,/<mark>Greyscale<\/mark>/i);assert.match(results,/&lt;text&gt;/)
 assert.match(results,/Read this part/);assert.match(results,/data-query="greyscale"/)
 await s.run("actions.sourcePassage({dataset:{id:'note1',index:'0',query:'greyscale'}})")
 assert.match(s.shown.html,/<mark>Greyscale<\/mark>/)
 assert.match(s.shown.html,/Back to results/);assert.match(s.shown.html,/Open material/)
 assert.equal(s.run('search'),'greyscale')
 assert.equal(s.run("libraryHighlight('[a] <b> [a]','[a]')"),'<mark>[a]</mark> &lt;b&gt; <mark>[a]</mark>')
})
test('Applying and clearing filters preserves typed search and updates active filter count',()=>{
 const s=setup();s.run("search='greyscale';library();actions.libraryFilters()")
 s.shown.submit(fd({'filter-kind':'note','filter-subject':'Design','filter-progress':'new','filter-since':'2026-12-30'}))
 assert.match(s.lookup('#main').innerHTML,/Tools \(4\)/)
 assert.match(s.lookup('#results').innerHTML,/Design examples/)
 assert.doesNotMatch(s.lookup('#results').innerHTML,/Colour basics/)
 assert.match(s.lookup('#library-result-count').textContent,/1 material found/)
 s.run('actions.libraryClearFilters()')
 assert.equal(s.run('search'),'greyscale')
 assert.match(s.lookup('#results').innerHTML,/Colour basics/)
 assert.match(s.lookup('#library-result-count').textContent,/2 materials found/)
})
test('Compare only opens eligible source picker with two readable sources and validates selected count',()=>{
 const blocked=setup([note,audio]);blocked.run('actions.connectionPick()')
 assert.equal(blocked.shown.title,'Get ready to compare')
 assert.match(blocked.shown.html,/Needs readable text/);assert.match(blocked.shown.html,/Recording/);assert.match(blocked.shown.html,/data-id="recording"/)
 const s=setup();s.boxes.push(s.elem(),s.elem());s.boxes[0].checked=true
 s.run('actions.connectionPick()')
 assert.equal(s.shown.title,'Compare materials')
 assert.equal(s.lookup('#form button[type=submit]').disabled,true)
 assert.doesNotMatch(s.shown.html,/value="recording"/)
 s.boxes[1].checked=true;s.boxes[1].listeners.change()
 assert.equal(s.lookup('#form button[type=submit]').disabled,false)
 assert.throws(()=>s.shown.submit(fd({'connection-material':['note1','recording']})),/Choose between/)
 s.run("actions.connections=()=>capture('Compared',selectedConnections.join(','))")
 s.shown.submit(fd({'connection-material':['note1','note2']}))
 assert.deepEqual(s.shown,{title:'Compared',html:'note1,note2',submit:undefined})
})
test('Add to library keeps optional fields collapsed and batch file selection visible',()=>{
 const s=setup();s.run("addMaterial('files')")
 assert.match(s.shown.html,/name="media" multiple/)
 assert.match(s.shown.html,/<details class="library-option"><summary>Organise later/)
 assert.match(s.shown.html,/Automatic OCR is not bundled/);assert.doesNotMatch(s.shown.html,/name="recognise"/)
 assert.equal(s.lookup('#form button[type=submit]').disabled,true)
 const choose=s.lookup('[name=media]');choose.files=[new File(['Readable notes.'],'notes.txt',{type:'text/plain'})];choose.onchange()
 assert.equal(s.lookup('#form button[type=submit]').disabled,false)
 choose.files=[new File(['Another note.'],'notes2.txt',{type:'text/plain'})];choose.onchange()
 assert.match(s.lookup('#queue-summary').textContent,/2 files ready/)
 assert.equal(s.lookup('#one-file-fields').hidden,true)
 assert.equal(s.lookup('#filehint').hidden,false)
 assert.equal(s.lookup('[data-act=cancelExtract]').hidden,true)
})

test('Media with readable notes is accurately labelled and eligible even without speech transcript',()=>{
 const video={...audio,id:'video',kind:'video',filename:'clip.mp4',mime:'video/mp4',passages:[{kind:'visual',location:'Video frame note · 00:05',text:'A demonstration of contrast.'}]}
 const recording={...audio,body:'My own notes of the recording.'}
 const s=setup([video,recording]);s.run('library()')
 s.run('actions.libraryTools()')
 assert.match(s.shown.html,/2 of 2 have text/)
 assert.match(s.lookup('#results').innerHTML,/Video notes ready/)
 assert.match(s.lookup('#results').innerHTML,/Notes ready/)
 assert.doesNotMatch(s.lookup('#results').innerHTML,/Needs a transcript/)
 assert.match(s.run("libraryMaterialState(data.materials[0]).explanation"),/Attach a transcript/)
})
test('Library fixed badge colours meet WCAG AA without depending on theme tokens',()=>{
 const css=read('style.css')
 function lum(hex){const rgb=hex.match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);return rgb[0]*0.2126+rgb[1]*0.7152+rgb[2]*0.0722}
 for(const state of ['ready','pending']){
  const line=css.match(new RegExp('library-status[.]library-'+state+'[{]color:#([a-f0-9]{6});background:#([a-f0-9]{6})')) 
  assert.ok(line,'explicit colours required')
  const values=[lum(line[1]),lum(line[2])].sort((a,b)=>b-a)
  assert.ok((values[0]+0.05)/(values[1]+0.05)>=4.5)
 }
})

test('Materials and saved lessons get one count and appropriate primary action; saved transcript is searchable',()=>{
 const s=setup();s.state.outputs=[{id:'lesson',title:'An audio lesson',format:'audio',day:'2026-12-29',audioScript:'Learning about typography.',file:true,bytes:1200}]
 s.run("outputRow=o=>'<article>'+o.title+'</article>';library()")
 assert.equal((s.lookup('#main').innerHTML.match(/id="library-result-count"/g)||[]).length,1)
 assert.match(s.lookup('#main').innerHTML,/data-act="libraryTools"/)
 s.run('actions.libraryTools()')
 assert.match(s.shown.html,/Compare materials/)
 s.run("actions.libraryPage({dataset:{page:'lessons'}})")
 assert.match(s.lookup('#main').innerHTML,/Plan a lesson/)
 assert.doesNotMatch(s.lookup('#main').innerHTML,/Add to library/)
 assert.equal((s.lookup('#main').innerHTML.match(/id="library-result-count"/g)||[]).length,1)
 s.lookup('#search').oninput({target:{value:' typography '}})
 assert.match(s.lookup('#results').innerHTML,/An audio lesson/)
 assert.equal(s.lookup('#library-result-count').textContent,'1 saved lesson found')
})
test('Switching library tabs clears all filters, with no invisible leftover settings',()=>{
 const s=setup();s.run("materialFilters.subject='Design';kind='note';library();actions.libraryPage({dataset:{page:'lessons'}});actions.libraryPage({dataset:{page:'sources'}})")
 assert.equal(s.run('libraryFilterCount()'),0)
 assert.match(s.lookup('#results').innerHTML,/Recording/)
})

test('Reading room is a separate searchable Library tab and leaves source tools available',()=>{
 const s=setup()
 s.run("function readerRoomRows(q) { $('#library-result-count').textContent='1 document'; return '<article>Reading: '+esc(q)+'</article>' };library()")
 assert.match(s.lookup('#main').innerHTML,/Reading room/)
 s.run("actions.libraryPage({dataset:{page:'reading'}})")
 assert.match(s.lookup('#main').innerHTML,/Find a book or document/)
 assert.match(s.lookup('#main').innerHTML,/Add to library/)
 s.lookup('#search').oninput({target:{value:'My book'}})
 assert.match(s.lookup('#results').innerHTML,/Reading: My book/)
 s.run("actions.libraryPage({dataset:{page:'sources'}})")
 assert.match(s.lookup('#main').innerHTML,/Search materials/)
 assert.match(s.lookup('#main').innerHTML,/data-act="libraryTools"/)
 s.run('actions.libraryTools()')
 assert.match(s.shown.html,/Search options/)
 assert.equal(s.run('search'),'')
})

test('Material browsing uses the real bookshelf and searching keeps readable list results',()=>{
 const s=setup();s.run('library()')
 assert.match(s.lookup('#results').innerHTML,/aria-label="My bookshelf"/)
 assert.match(s.lookup('#results').innerHTML,/shelf-volume/)
 assert.match(s.lookup('#results').innerHTML,/Colour basics/)
 s.lookup('#search').oninput({target:{value:'greyscale'}})
 assert.doesNotMatch(s.lookup('#results').innerHTML,/class="library-bookshelf"/)
 assert.match(s.lookup('#results').innerHTML,/<mark>Greyscale<\/mark>/i)
 s.run("actions.clearSearch()")
 assert.match(s.lookup('#results').innerHTML,/aria-label="My bookshelf"/)
})

test('Only saved EPUB or PDF files request local cover artwork, not notes or search results',()=>{
 const book={id:'book1',kind:'book',title:'Synthetic EPUB',filename:'test.epub',mime:'application/epub+zip',file:true,bytes:100,body:'test text'}
 const pdf={id:'book2',kind:'book',title:'Synthetic PDF',filename:'test.PDF',mime:'application/pdf',file:true,bytes:100,body:'test text'}
 const s=setup([book,pdf,note]);s.run('library()')
 assert.match(s.lookup('#results').innerHTML,/data-book-cover-id="book1"/)
 assert.match(s.lookup('#results').innerHTML,/data-book-cover-id="book2"/)
 assert.doesNotMatch(s.lookup('#results').innerHTML,/data-book-cover-id="note1"/)
 s.lookup('#search').oninput({target:{value:'synthetic'}})
 assert.doesNotMatch(s.lookup('#results').innerHTML,/data-book-cover-id=/)
})

test('stored full original title and all author names are searchable without replacing the saved material title',()=>{
 const original='The complete original title: '+('A long and meaningful title that must stay visible '.repeat(7)).trim()
 const b={id:'book-meta',kind:'book',file:true,filename:'encoded-file-name.epub',title:'My saved source name',bytes:100,body:'source text',bookMetadata:{format:'epub',title:original,authors:['Long Full Author Name','Another Credited Author']}}
 assert.equal(M.search([b],{query:'Another Credited Author'}).length,1)
 assert.equal(M.search([b],{query:'A long and meaningful title'}).length,1)
 assert.equal(b.title,'My saved source name')
 const s=setup([b]);s.run('library()')
 assert.match(s.lookup('#results').innerHTML,/data-book-meta-title="book-meta"/)
 assert.match(s.lookup('#results').innerHTML,/data-book-meta-author="book-meta"/)
})
