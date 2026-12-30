'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const dist=path.join(__dirname,'../dist'),read=name=>fs.readFileSync(path.join(dist,name),'utf8')
const names=['studio-podcast','studio-debate','studio-solo','material-books','material-notes','material-audio','material-video','material-link','learning-seed']
test('all nine generated illustrations are small 320×320 alpha-WebP files cached in the offline shell',()=>{
 let bytes=0
 const sw=read('sw.js')
 for(const name of names){
  const f=fs.readFileSync(path.join(dist,'artwork',name+'.webp'))
  bytes+=f.length
  assert.equal(f.toString('ascii',0,4),'RIFF',name)
  assert.equal(f.toString('ascii',8,12),'WEBP',name)
  assert.equal(f.toString('ascii',12,16),'VP8X',name)
  assert.ok(f[20]&16,name+' alpha flag')
  assert.equal(f.readUIntLE(24,3)+1,320,name+' width')
  assert.equal(f.readUIntLE(27,3)+1,320,name+' height')
  assert.ok(sw.includes("'./artwork/"+name+".webp'"),name+' cached')
 }
 assert.ok(bytes<256*1024,'total artwork payload '+bytes)
})
test('five generic source-type illustrations remain decorative and never replace actual local PDF or EPUB covers',()=>{
 const app=read('app.js'),c=vm.createContext({esc:String,badge:(icon,kind)=>'<fallback '+kind+'>'})
 vm.runInContext(app.slice(app.indexOf('function canHaveBookCover'),app.indexOf('function bookDisplayTitle')),c)
 vm.runInContext(app.slice(app.indexOf('function materialTypeArt'),app.indexOf('function sourceRow')),c)
 const render=m=>vm.runInContext('materialTypeArt('+JSON.stringify(m)+')',c)
 for(const [kind,art] of [['book','material-books'],['note','material-notes'],['audio','material-audio'],['video','material-video'],['link','material-link']]){
  const html=render({kind})
  assert.ok(html.includes('/'+art+'.webp'),kind)
  assert.match(html,/aria-hidden="true"/); assert.match(html,/alt=""/)
 }
 for(const m of [{kind:'book',file:true,filename:'import.epub'},{kind:'book',file:true,mime:'application/pdf'}])assert.equal(render(m),'<fallback book>')
 assert.equal(render({kind:'graphic'}),'<fallback graphic>')
 assert.match(app,/shelf&&canHaveBookCover\(m\)\?\x60<span class="book-cover-slot library-cover"/)
 assert.doesNotMatch(read('book-covers.js'),/artwork\/material-books/)
})
test('closed-book art only adds a quiet hint to the empty library; all actions and actual profile imagery remain',()=>{
 const app=read('app.js'),c=vm.createContext({hint:s=>'<p>'+s+'</p>'})
 vm.runInContext(app.slice(app.indexOf('function emptyState'),app.indexOf('// Returning learners')),c)
 const render=t=>vm.runInContext('emptyState('+JSON.stringify(t)+',"desc","<button>action</button>")',c)
 assert.match(render('Start your library'),/material-books\.webp/)
 assert.match(render('Start your library'),/alt="" aria-hidden="true"/)
 assert.match(render('Start your library'),/<button>action<\/button>/)
 assert.doesNotMatch(render('No matches'),/material-books\.webp/)
 assert.doesNotMatch(render('Your day is open'),/material-books\.webp/)
 assert.match(read('audio-studio.js'),/t\?\.cutout\|\|'raised-hero-leaf\.webp'/)
})
