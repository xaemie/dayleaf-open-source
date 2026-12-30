'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const T=require('../dist/themes.js'),read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8')
test('15 matching theme worlds have named scoped CSS and versioned shell links',()=>{
 const css=['worlds-explorer-planner.css','worlds-maker-storyteller.css','worlds-original.css'], linked=['worlds-layout.css',...css,'world-fonts.css'], version=require('../package.json').version,idx=read('index.html'),sw=read('sw.js')
 assert.equal(T.worlds.length,15)
 for(const w of T.worlds){assert.equal(css.filter(name=>read(name).includes('data-design-world="'+w.id+'"')).length,1);assert.ok(read('world-fonts.css').includes("data-design-world='"+w.id+"'"))}
 for(const name of linked){assert.ok(idx.includes(name+'?v='+version));assert.ok(sw.includes("'./"+name+"'"))}
})
test('secondary study options, reminders, audio settings and profile options are collapsed native controls',()=>{
 assert.match(read('audio-studio.js'),/<details class="as-customise quiet-options"/)
 assert.match(read('practice-studio.js'),/<details class="ps-side-options quiet-options"/)
 assert.match(read('reminders.js'),/<details class="study-reminder-fold"/)
 assert.match(read('profile.js'),/<details class="profile-hub-card profile-option"/)
})
