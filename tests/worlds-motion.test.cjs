'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8')
const themes=require('../dist/themes.js')
const css=read('worlds-motion.css')
test('all 15 selected material worlds have finite distinct button response variables',()=>{
 assert.equal(themes.worlds.length,15)
 for(const w of themes.worlds){
  const rule=css.match(new RegExp('html\\[data-design-world="'+w.id+'"\\]\\{([^}]+)\\}'))
  assert.ok(rule,w.id);assert.match(rule[1],/--dl-button-gleam:/);assert.match(rule[1],/--dl-button-travel:\d+ms/)
 }
 assert.doesNotMatch(css,/\binfinite\b/)
})
test('interactive bevel never crosses a label and has explicit focus, hover and press behaviors',()=>{
 assert.match(css,/inset:2px 13% auto;height:2px/)
 assert.match(css,/pointer-events:none/)
 assert.match(css,/clip-path:inset\(0 0 0 100%\)/)
 assert.match(css,/animation:dl-tactile-bevel-pass[^;]+1 both!important/)
 assert.match(css,/\.btn\.navlink/)
 assert.match(css,/\.btn\.primary/)
 assert.match(css,/:focus-visible,:active/)
 assert.match(css,/:hover:not\(:active\)/)
 assert.match(css,/translateY\(1px\) scale\(var\(--dl-button-squash\)\)/)
 assert.match(css,/\.leaf-button[^\n]+\.sprig i/)
 assert.match(css,/:not\(\.layout-menu-body \.btn\)/)
 assert.match(css,/:not\(\[aria-disabled="true"\]\)/)
})
test('animated button feedback respects OS and profile reduced motion, forced colours and offline installation',()=>{
 assert.match(css,/@media\(prefers-reduced-motion:no-preference\)/)
 assert.match(css,/@media\(hover:hover\) and \(pointer:fine\) and \(prefers-reduced-motion:no-preference\)/)
 assert.match(css,/html\[data-design-world\]\.reduce-motion/)
 assert.match(css,/@media\(forced-colors:active\)/)
 const version=require('../package.json').version
 const index=read('index.html'),sw=read('sw.js')
 assert.ok(index.includes('worlds-motion.css?v='+version),'Motion CSS must load with current app release')
 assert.ok(index.indexOf('worlds-motion.css')>index.indexOf('world-fonts.css'),'Motion layer must follow world material and font CSS')
 assert.ok(sw.includes("'./worlds-motion.css'"),'Motion CSS must work in offline shell')
})
