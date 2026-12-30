const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const dir=path.join(__dirname,'../dist/vendor/fonts/worlds'),css=fs.readFileSync(path.join(__dirname,'../dist/world-fonts.css'),'utf8'),manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')))
const expected={'emerald-glass':'Vein Sans','light-prism':'Prismata','obsidian-observatory':'Orbit Soft','jade-dominoes':'Jadecut','magnetic-desk':'Magnetica','secret-drawer':'Drawer Sans','ink-garden':'Inkbud','leaf-leather':'Softgrain','paper-theatre':'Papercurve','living-book':'Pagefold','silk-current':'Silkline','emerald-stitch':'Threadform','pearl-garden':'Pearlform','botanical-porcelain':'Glaze','pressed-nature':'Fernprint'}
test('all 15 world families have real distinct regular and bold WOFF2 files and a scoped selection',()=>{
 assert.equal(manifest.length,30);assert.equal((css.match(/@font-face/g)||[]).length,30);assert.equal((css.match(/--world-font:/g)||[]).length,15)
 const hashes=new Set()
 for(const [world,family] of Object.entries(expected)){
  const faces=manifest.filter(x=>x.world===world);assert.equal(faces.length,2);assert.deepEqual(faces.map(x=>x.weight),[400,700])
  assert.ok(css.includes("html[data-design-world='"+world+"']{--world-font:'"+family+"'"))
  for(const m of faces){assert.equal(m.family,family);const bytes=fs.readFileSync(path.join(dir,m.file));assert.equal(bytes.subarray(0,4).toString(),'wOF2');assert.ok(bytes.length>10000);assert.ok(css.includes("vendor/fonts/worlds/"+m.file));hashes.add(crypto.createHash('sha256').update(bytes).digest('hex'))}
 }
 assert.equal(hashes.size,30)
 assert.doesNotMatch(css,/https?:\/\/|@import|preload/)
 assert.match(css,/font-display:swap/)
 assert.equal(fs.readFileSync(path.join(dir,'OFL.md'),'utf8'),fs.readFileSync(path.join(dir,'../OFL.md'),'utf8'))
 assert.match(fs.readFileSync(path.join(dir,'NOTICE.txt'),'utf8'),/Alfredo Marco Pradil/)
})
