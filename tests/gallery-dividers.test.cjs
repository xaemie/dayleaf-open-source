const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'../dist',n),'utf8');
test('the divider stylesheet is cached on device and covers only major section layouts',()=>{
 const css=read('gallery-dividers.css'),html=read('index.html'),sw=read('sw.js');
 assert.ok(html.includes('gallery-dividers.css?v='+require('../package.json').version));
 assert.ok(sw.includes("'./gallery-dividers.css'"));
 for(const selector of ['schedule-refined','gallery-planning-layout','library-top','gallery-library-tool-screen','gallery-lesson-room','as-workspace','gallery-progress-overview','gallery-practice-landing','gallery-account-body']) assert.ok(css.includes(selector),selector);
 assert.ok(css.includes('transparent 78%'));assert.match(css,/pointer-events:none/);
 assert.doesNotMatch(css,/\.as-mode-grid>\.btn|\.library-bookshelf>\.shelf-volume[^\n]*border|\.dl-game-option[^\n]*border/);
});
