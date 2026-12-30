'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const dist=path.join(__dirname,'../dist'),css=fs.readFileSync(path.join(dist,'tactile-finish-v076.css'),'utf8'),html=fs.readFileSync(path.join(dist,'index.html'),'utf8'),sw=fs.readFileSync(path.join(dist,'sw.js'),'utf8')
test('final tactile sheets load after the former product polish and remain available in the offline shell',()=>{
 for(const name of ['tactile-foundation-v076','tactile-profile-library-v076','tactile-planning-v076','tactile-practice-v076','tactile-audio-v076','tactile-finish-v076']){
  assert.ok(html.indexOf(name+'.css')>html.indexOf('product-polish.css'));assert.ok(sw.includes('./'+name+'.css'))
 }
});
test('tablet agenda and calendar share a single full width lane and slim controls keep a hit extension',()=>{
 assert.match(css,/@media\(max-width:920px\)[\s\S]*?grid-template-columns:minmax\(0,1fr\)/);assert.match(css,/pointer-events:auto!important/);assert.match(css,/--dl-slim-hit:4px/)
});
