const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8')
test('three tactile audio choices use distinct raised microphone artwork, without adding an action or simulated activity',()=>{
 const js=read('audio-studio.js'),c=vm.createContext({})
 vm.runInContext(js.slice(js.indexOf('function audioModeArt'),js.indexOf('function audioStudioCard')),c)
 const [podcast,debate,solo]=['podcast','debate','solo'].map(name=>vm.runInContext('audioModeArt('+JSON.stringify(name)+')',c))
 assert.equal(new Set([podcast,debate,solo]).size,3)
 for(const [art,mode] of [[podcast,'podcast'],[debate,'debate'],[solo,'solo']]){assert.match(art,/class="as-mode-art" aria-hidden="true"/);assert.match(art,/alt=""/);assert.doesNotMatch(art,/<button|onclick|animation/);assert.ok(art.includes('artwork/studio-'+mode+'.webp'));assert.ok(fs.existsSync(path.join(__dirname,'../dist/artwork/studio-'+mode+'.webp')))}
 assert.match(js,/aria-pressed="\x27\+selected/);assert.match(js,/audioModeArt\(m.id\)/)
})
test('scoped tactile styles keep real play controls spacious, responsive, and motion-respecting',()=>{
 const css=read('tactile-audio-v076.css')
 assert.equal((css.match(/{/g)||[]).length,(css.match(/}/g)||[]).length)
 assert.match(css,/\.as-play\{\s*width:82px;height:82px/);assert.match(css,/@media\(max-width:720px\)/);assert.match(css,/@media\(max-width:370px\)/)
 assert.match(css,/prefers-reduced-motion:reduce/);assert.match(css,/forced-colors:active/)
 assert.doesNotMatch(css,/\.waveform|@keyframes|#main|#bar/)
})
