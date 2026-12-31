const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8');
test('immersive reader integrates offline script and preserves existing exact location, notes and modes',()=>{
 const r=read('reader.js'),sw=read('sw.js'),ix=read('index.html'),ui=read('reader-experience.js');
 assert.match(ix,/reader-experience\.js\?v=0\.9\.9/);assert.match(sw,/\.\/reader-experience\.js/);
 for(const hook of ['mount','dispose','update'])assert.ok(r.includes('DayleafReadingExperience.'+hook));
 assert.match(r,/mode:r\.book\.mode,places/);assert.match(r,/persist\(r,\{notes\}\)/);
 assert.match(ui,/bookmarks:found\?all\.filter/);assert.match(ui,/appearance:\{\.\.\.r\.appearance\}/);assert.match(ui,/AbortController/);
});
test('immersive search uses original PDF selectable text and no extra renders; no remote book markup mounted',()=>{
 const ui=read('reader-experience.js'),r=read('reader.js');
 assert.match(ui,/r\.book\.searchText\(index\)/);assert.match(ui,/includeImages:false/);assert.match(ui,/Scanned/);
 assert.match(r,/rasterFiles\.get\(file\)/);assert.match(r,/DayleafCovers\.rasterInfo/);assert.match(r,/new Blob\(\[raw\],\{type:info\.mime\}\)/);assert.match(r,/URL\.revokeObjectURL\(u\)/);
 assert.doesNotMatch(ui,/\.innerHTML/);assert.match(r,/rasterTypes=new Set\(\['image\/png','image\/jpeg','image\/jpg','image\/webp'\]\)/);
});
test('reader experience has safe-area and responsive controls, accessible paper themes',()=>{
 const css=read('reader.css'),ui=read('reader-experience.js');
 assert.match(css,/height:100dvh/);assert.match(css,/safe-area-inset-bottom/);assert.match(css,/prefers-reduced-motion/);assert.match(css,/forced-colors/);
 assert.match(ui,/\['light','sepia','dark'\]/);assert.match(ui,/aria-pressed/);assert.match(ui,/Turn to previous page/);assert.match(ui,/Turn to next page/);
});
