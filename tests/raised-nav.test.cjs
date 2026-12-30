'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const root=path.join(__dirname,'../dist')
const read=file=>fs.readFileSync(path.join(root,file),'utf8')
const app=read('app.js'),css=read('tactile-finish-v076.css'),sw=read('sw.js')
const nav=css.slice(css.indexOf('/* Dayleaf – physical, transparent letter artwork.'))
test('sculpted navigation uses real label artwork with text kept as accessible name',()=>{
 assert.match(app,/<span class="nav-letter">\$\{text\}<\/?span>/)
 assert.match(app,/art\.alt='';art\.setAttribute\('aria-hidden','true'\)/)
 assert.match(app,/art\.naturalWidth>0&&art\.naturalHeight>0.*classList\.add\('nav-art-ready'\)/)
 assert.match(app,/addEventListener\('error',.*classList\.remove\('nav-art-ready'\);art\.remove\(\)/)
 assert.ok(app.includes("art.src='artwork/nav/'+key+'.webp'"))
})
test('never uses a fake button plate, flat paint, underline or display:none label',()=>{
 assert.match(nav,/background:none!important;background-color:transparent!important;background-image:none!important/)
 assert.match(nav,/box-shadow:none!important/)
 assert.match(nav,/text-decoration:none!important/)
 assert.doesNotMatch(nav,/background-clip|linear-gradient|webkit-text-fill-color/)
 assert.match(nav,/\.nav-art-ready > \.nav-letter\{\s*position:absolute;width:1px;height:1px/)
 assert.match(nav,/\.nav-art-ready\[aria-current\] > \.nav-art\{\s*transform:translateY\(-2px\)/)
 assert.match(nav,/focus-visible\{outline:2px/)
 assert.match(nav,/prefers-reduced-motion:reduce/)
 assert.match(nav,/forced-colors:active/)
 assert.match(nav,/data-text-size="Extra large"/)
})
test('all declared sculpted navigation assets are present and cached exactly once',()=>{
 const worlds=app.match(/const raisedNavWorlds=new Set\((\[[^\]]+\])\)/)[1].replaceAll("'",'"')
 assert.equal(JSON.parse(worlds).length,15)
 for(const world of JSON.parse(worlds))assert.ok(css.includes('data-design-world="'+world+'"'),world)
 for(const key of ['today','library','schedule','progress','playLearn','learnNow']){
   const name='artwork/nav/'+key+'.webp'
   assert.ok(fs.statSync(path.join(root,name)).size>100,name)
   assert.equal(sw.split(name).length,2,name+' cached once')
 }
})
