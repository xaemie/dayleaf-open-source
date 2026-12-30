'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const css=fs.readFileSync(path.join(__dirname,'../dist/worlds-tactile-explorer-planner.css'),'utf8')
const worlds=['emerald-glass','light-prism','obsidian-observatory','jade-dominoes','magnetic-desk','secret-drawer']
test('six distinct materials fill every actual control surface at rest, with a separate selected palette',()=>{
 for(const w of worlds){
  const r=css.match(new RegExp('html\\[data-design-world="'+w+'"\\]\\{([^}]+)\\}'))
  assert.ok(r,w);for(const v of ['quiet-face','key-face','quiet-ink','key-ink'])assert.ok(r[1].includes('--dl-'+v+':'),w+' '+v)
 }
 assert.match(css,/background-image:var\(--dl-face-image\)!important/)
 assert.match(css,/color:var\(--dl-face-ink\)!important/)
 assert.match(css,/\.btn\.navlink\[aria-current\]/)
 assert.match(css,/\.progress-tab\.active/)
 assert.match(css,/\.as-skip/)
 assert.match(css,/\.as-mode-content strong,\.as-mode-content small/)
 assert.match(css,/::after\{content:none!important;animation:none!important;opacity:0!important\}/)
 assert.doesNotMatch(css,/mask-composite/)
})
test('six full-face material responses retain their pointer, finite animation, keyboard and physical press effects',()=>{
 assert.match(css,/radial-gradient\(circle farthest-corner at var\(--dl-pointer-x,50%\) var\(--dl-pointer-y,50%\)/)
 assert.match(css,/conic-gradient\(from var\(--dl-prism-turn\) at var\(--dl-pointer-x,50%\)/)
 assert.match(css,/repeating-conic-gradient\(from var\(--dl-compass-turn\)/)
 assert.match(css,/translateY\(4px\) scale\(\.985\)/)
 assert.match(css,/translate\(clamp\(-4px,var\(--dl-pull-x,0px\),4px\),clamp\(-3px,var\(--dl-pull-y,0px\),3px\)\)/)
 assert.match(css,/--dl-wood-grain:/)
 assert.match(css,/translateY\(3px\)/)
 assert.match(css,/:is\(:active,:focus-visible\)/)
 assert.match(css,/:not\(:disabled\):not\(\[aria-disabled="true"\]\)/)
 assert.match(css,/:not\(\.layout-menu-body \.btn\)/)
 assert.doesNotMatch(css,/\binfinite\b/)
})
test('tactile face is stationary with accessibility settings, and forced colors replace the decorative background',()=>{
 assert.match(css,/@media\(hover:hover\) and \(pointer:fine\) and \(prefers-reduced-motion:no-preference\)/)
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/)
 assert.match(css,/\.reduce-motion/)
 assert.match(css,/@media\(forced-colors:active\)/)
 assert.match(css,/background:ButtonFace!important;background-image:none!important;color:ButtonText!important/)
})
// Conservative worst-case colors combine the brightest dark-face stop with
// all possible highlight overlays, and darkest selected stops with shadow.
const rgb=h=>[0,2,4].map(i=>parseInt(h.slice(i,i+2),16))
const blend=(bg,fg,a)=>bg.map((b,i)=>b*(1-a)+fg[i]*a)
const lum=c=>c.map(x=>x/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0)
const contrast=(a,b)=>{const x=[lum(a),lum(b)].sort((x,y)=>x-y);return(x[1]+.05)/(x[0]+.05)}
test('sampled worst-case stacked material colors maintain at least 4.5:1 for quiet and selected labels',()=>{
 const samples=[
 ['emerald quiet','f0fff4','285847',[['bff8de',23/255],['d3ffe4',15/255],['f7fff0',11/255]]],
 ['prism quiet','f8fff8','34553e',[['f7fff0',11/255]]],
 ['obsidian quiet','f5fff7','393021',[['d6b676',40/255],['dabc79',48/255]]],
 ['jade quiet','f2fff1','315b42',[['f4ffd5',26/255],['f7fff0',11/255]]],
 ['magnetic quiet','effff0','365747',[['d3ffe4',15/255],['e9f2df',8/255]]],
 ['wood quiet','fff8e7','43402f',[['f9dfaf',13/255],['fff1d6',24/255],['f7fff0',11/255]]],
 ['emerald key','102e23','83c9a5',[['09271b',22/255]]],
 ['prism key','142f26','d4c9f2',[['142620',18/255]]],
 ['obsidian key','fff8df','56432b',[['d6b676',40/255],['dabc79',48/255]]],
 ['jade key','15351f','8fbf92',[['0e3a26',56/255]]],
 ['magnetic key','19382a','b1cbb4',[['0d2318',40/255],['101e10',7/255]]],
 ['wood key','2a1d0e','c49c61',[['342719',23/255],['211609',19/255]]],
 ]
 for(const [name,ink,start,layers] of samples){
  const surface=layers.reduce((bg,[color,alpha])=>blend(bg,rgb(color),alpha),rgb(start))
  const ratio=contrast(rgb(ink),surface);assert.ok(ratio>=4.5,name+' '+ratio.toFixed(2))
 }
})
