const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const css=fs.readFileSync(path.join(__dirname,'../dist/worlds-tactile-maker-storyteller.css'),'utf8')
const worlds={
 'ink-garden':'ink-face-bleed','leaf-leather':'leather-face-flex','paper-theatre':'paper-face-unfold',
 'living-book':'book-face-curl','silk-current':'silk-face-wave','emerald-stitch':'stitch-face-tighten'
}
const readVars=b=>Object.fromEntries([...b.matchAll(/--dl-face-([\w-]+):([^;]+);/g)].map(m=>[m[1],m[2]]))
function rgb(h){return h.slice(1).match(/../g).slice(0,3).map(x=>parseInt(x,16)/255)}
function overlay(c,h){ const a=h.length===9?parseInt(h.slice(7),16)/255:1;return rgb(h).map((x,i)=>x*a+c[i]*(1-a))}
function lum(c){return c.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0)}
function contrast(a,b){const [l,h]=[lum(a),lum(b)].sort((x,y)=>x-y);return (h+.05)/(l+.05)}
test('each Maker and Storyteller world uses its own full material background (not rim masks)',()=>{
 for(const [world,motion] of Object.entries(worlds)){
  assert.ok(css.includes('html[data-design-world="'+world+'"]'))
  assert.ok(css.includes('--dl-face-motion:dl-'+motion))
  assert.ok(css.includes('@keyframes dl-'+motion))
 }
 assert.match(css,/background-image:var\(--dl-face-art\)!important/)
 assert.match(css,/background-size:var\(--dl-face-size\)/)
 assert.match(css,/background-clip:padding-box/)
 assert.doesNotMatch(css,/mask-composite|clip-path/)
 assert.match(css,/::before,\s*html[^{}]+::after\{\s*content:none!important/)
 assert.match(css,/\.as-skip/)
 assert.match(css,/\.navlink\[aria-current\]/)
 assert.match(css,/\.as-mode\.selected/)
})
test('all twelve material palette roles and selected audio palettes meet contrast even under three overlapping texture layers',()=>{
 for(const world of Object.keys(worlds)){
  const blocks=[...css.matchAll(new RegExp('html\\[data-design-world="'+world+'"\\][^{]*\\{([^}]*)\\}','g'))].map(m=>readVars(m[1]))
  assert.equal(blocks.length,3)
  const [normal,key,selected]=blocks
  for(const role of [normal,{...normal,...key},{...normal,...selected}]){
   const fg=rgb(role.text),layers=[null,role.wet,role.shadow,role.light]
   let min=Infinity
   for(const base of [role.base,role.end])for(const a of layers)for(const b of layers)for(const c of layers){
    let color=rgb(base);for(const layer of [a,b,c])if(layer)color=overlay(color,layer)
    min=Math.min(min,contrast(fg,color))
   }
   assert.ok(min>=4.5,world+' contrast '+min)
  }
 }
})
test('full material faces support pointer, focus, touch and motion accessibility',()=>{
 assert.match(css,/--dl-pointer-x/)
 assert.match(css,/--dl-pull-x/)
 assert.match(css,/:not\(\.layout-menu-body \.btn\)/)
 assert.match(css,/:not\(:disabled\):not\(\[aria-disabled="true"\]\)/)
 assert.match(css,/:focus-visible\{\s*animation:var\(--dl-face-motion\)/)
 assert.match(css,/:active\{\s*animation:var\(--dl-face-press\)/)
 assert.match(css,/:hover:not\(:active\)\{\s*animation:var\(--dl-face-motion\)/)
 assert.match(css,/prefers-reduced-motion:reduce/)
 assert.match(css,/html\.reduce-motion/)
 assert.match(css,/forced-colors:active/)
 assert.match(css,/background-image:none!important;background-color:ButtonFace!important;color:ButtonText!important/)
 assert.doesNotMatch(css,/animation:[^;{}]*infinite/)
})
