const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=n=>fs.readFileSync(path.join(root,n),'utf8');
test('public edition does not distribute compiled natural voice or original private tutorial assets',()=>{
  assert.equal(fs.existsSync(path.join(root,'dist/vendor/kokoro/kokoro.web.mjs')),false);
  assert.equal(fs.existsSync(path.join(root,'dist/voice-engine')),false);
  assert.equal(fs.readdirSync(path.join(root,'dist')).some(n=>n.endsWith('.mp4')),false);
  assert.match(read('LICENSE'),/MIT License/);
});
test('service worker shell includes only existing files',()=>{
  const sw=read('dist/sw.js'); const items=vm.runInNewContext(sw.match(/const SHELL=(\[[^\n]+\])/)[1]);
  for(const key of items)assert.ok(fs.existsSync(path.join(root,'dist',key)),key);
});
test('device-only speech excludes cloud voices and downloadable script is offered',()=>{
  const src=read('dist/audio-studio.js');
  assert.match(src,/v\.localService&&/);
  assert.match(src,/Device playback · script download available/);
  assert.match(src,/Download lesson script/);
  assert.match(src,/Natural-voice WAV recording is not bundled/);
  assert.match(src,/await listenWithDevice\(\)/);
});

test('public edition excludes OCR and speech runtimes, keeps PDF reader and manual source controls',()=>{
 assert.equal(fs.existsSync(path.join(root,'dist/vendor/ocr')),false);
 assert.equal(fs.existsSync(path.join(root,'dist/vendor/vosk')),false);
 assert.ok(fs.existsSync(path.join(root,'dist/vendor/pdf/pdf.worker.min.mjs')));
 const src=read('dist/library.js');
 assert.match(src,/Automatic transcription and OCR are not bundled/);
 assert.match(src,/Import a transcript/);
 assert.doesNotMatch(src,/button\('localSpeech'/);
 assert.doesNotMatch(src,/button\('frameRead'/);
 const extractor=read('dist/extractors.js');
 assert.doesNotMatch(extractor,/vendor\/(?:ocr|vosk)\//);
});

test('new public art is only local generic web images; no private tutorials, originals or runtime assets',()=>{
 const dir=path.join(root,'dist/artwork');
 const names=fs.readdirSync(dir).filter(n=>n!=='nav');
 assert.equal(names.length,13);
 assert.ok(names.every(n=>n.endsWith('.webp')));
 assert.equal(fs.readdirSync(path.join(dir,'nav')).length,6);
 assert.equal(fs.readdirSync(path.join(root,'dist')).some(n=>n.endsWith('.jpg')||n.endsWith('.vtt')||n.endsWith('.mp4')),false);
 const server=read('scripts/serve.cjs');
 assert.ok(server.includes(String.raw`artwork\/(?:nav\/)?[a-zA-Z0-9_-]+\.webp`));
});
