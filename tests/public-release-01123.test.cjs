const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'); const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.join(__dirname,'../dist');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const exists=f=>fs.existsSync(path.join(root,f.split('?')[0]));
test('new release metadata and visible navigation shell agree',()=>{
 const index=read('index.html'),sw=read('sw.js');
 assert.equal(JSON.parse(read('release.json')).release,'0.11.23');
 assert.match(index,/name="dayleaf-build" content="0.11.23"/);
 assert.match(index,/href="dayleaf-tab.svg"/);
 assert.match(sw,/const RELEASE='0.11.23'/);
 assert.match(sw,/dayleaf-shell-public-v/);
});
test('every HTML, manifest and offline shell reference exists',()=>{
 const html=read('index.html'),sw=read('sw.js');
 const refs=[...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map(x=>x[1]).filter(x=>!/^https?:/.test(x));
 for(const x of [...sw.match(/const SHELL=\[([^\n]+)\]/)[1].matchAll(/'([^']+)'/g)])refs.push(x[1]);
 refs.push(...JSON.parse(read('manifest.webmanifest')).icons.map(x=>x.src));
 for(const f of refs)assert.ok(exists(f),f);
});
test('all application and adapter scripts parse',()=>{
 function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(f=>f.isDirectory()?walk(path.join(d,f.name)):[path.join(d,f.name)])}
 for(const f of walk(root).filter(f=>/\.(js|mjs)$/.test(f)))execFileSync(process.execPath,['--check',f]);
});
test('general Ask guide is useful and never pretends to cite uploaded evidence',()=>{
 const ask=require('../dist/ask-core.js');
 const result=ask.generalGuide('How to bag clients as a project manager','','',{depth:'deep',examples:true});
 assert.equal(result.mode,'general-guide');
 assert.equal(result.refs.length,0);
 assert.match(result.text,/not an answer from your uploaded materials/);
 assert.ok(result.text.length>500);
});
test('public edition retains device listening and excludes unlicensed runtime and private integration',()=>{
 assert.match(read('audio-studio.js'),/Natural-voice WAV recording is not bundled/);
 assert.match(read('audio-studio.js'),/submit\(!w.script.trim\(\)\?'Choose what to play':'Listen to lesson'/);
 assert.match(read('ask.js'),/const isPersonal=false/);
 for(const f of ['voice-engine','vendor/ocr','vendor/vosk','vendor/kokoro/ort-wasm-simd-threaded.jsep.wasm','explorer-intro.mp4'])assert.equal(exists(f),false,f);
});
