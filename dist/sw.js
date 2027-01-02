/* Cache only the public app shell; never cache learner records or notebook responses. */
const RELEASE='0.11.23'
const VERSION='dayleaf-shell-public-v'+RELEASE // dayleaf-shell-v0.11.23
const SHELL=['./dayleaf-refinement.css','./glossy-study-profile.js','./glossy-study-profile.css','./ask-core.js','./ask.js','./ask.css','./architecture-library-room.css','./artwork/library-plaster.svg','./architectural-bookshelf.css','./artwork/library-oak-grain.webp','./january-reference-fonts.css','./january-quiz-shell.css','./january-audio-library-reader.css','./january-schedule-progress.css','./january-games.css','./january-today-player.css','./artwork/january-listening.png','./artwork/january-memory-pairs.webp','./','./index.html','./artwork/nav/today.webp','./artwork/nav/library.webp','./artwork/nav/schedule.webp','./artwork/nav/progress.webp','./artwork/nav/playLearn.webp','./artwork/nav/learnNow.webp','./artwork/learning-seed.webp','./artwork/material-audio.webp','./artwork/material-books.webp','./artwork/material-link.webp','./artwork/material-notes.webp','./artwork/material-video.webp','./artwork/studio-debate.webp','./artwork/studio-podcast.webp','./artwork/studio-solo.webp','./entry.js','./style.css','./gallery-shell.css','./gallery-game-art.css','./gallery-contrast.css','./gallery-settings.css','./gallery-library.css','./gallery-planning.css','./gallery-lessons.css','./gallery-progress-games.css','./artwork/explorer-gallery.webp','./artwork/planner-gallery.webp','./artwork/storyteller-gallery.webp','./review.css','./games.css','./worlds-layout.css','./worlds-explorer-planner.css','./worlds-maker-storyteller.css','./worlds-original.css','./world-fonts.css','./worlds-motion.css','./worlds-tactile.css','./worlds-tactile-explorer-planner.css','./worlds-tactile-maker-storyteller.css','./worlds-tactile-original.css','./tactile-buttons.js','./progress-story.css','./productivity-path.css','./profile-productivity.css','./library-study.css','./quick-find.css','./audio-lesson-v068.css','./product-polish.css','./tactile-foundation-v076.css','./tactile-profile-library-v076.css','./tactile-planning-v076.css','./tactile-practice-v076.css','./tactile-audio-v076.css','./tactile-finish-v076.css','./bookshelf.css','./reader.css','./book-covers.css','./quick-find.js','./vendor/fonts/GlacialIndifference-Regular.woff2','./vendor/fonts/GlacialIndifference-Bold.woff2','./dayleaf-tab.svg','./leaflet.svg','./raised-leaf.webp','./raised-hero-leaf.webp','./day-leaf-wordmark.webp','./icon-192.png','./icon-512.png','./manifest.webmanifest','./core.js','./themes.js','./profile-guides.js','./studio-videos.js','./profile-guide-ui.js','./maker-raised.webp','./calendar.js','./planning.js','./storage.js','./art.js','./learner.js','./extractors.js','./materials.js','./lesson-focus.js','./lessons.js','./app.js','./profile.js','./library.js','./reader.js','./reader-experience.js','./book-covers.js','./book-metadata.js','./editor.js','./review.js','./practice-studio.js','./games.js','./offline.js','./studio.js','./teaching.js','./ambience.js','./ambience-studio.js','./ambience-worker.js','./audio-workshop.js','./voice-model.js','./audio-stream-playback.js','./audio-studio.js','./vendor/kokoro/dayleaf-voice-worker.mjs','./notebook-jobs.js','./device-sync.js','./calendar-live.js','./reminders.js','./glossy-fonts.css','./glossy-shell.css','./glossy-profile.css','./glossy-device.css','./glossy-library.css','./glossy-ask.css','./glossy-learning.css','./green/ask.png','./green/audio.png','./green/calendar.png','./green/glass.png','./green/grow.png','./green/logo.webp','./green/notebook.png','./green/paint.png','./green/privacy.png','./green/read.png','./green/study.png','./green/tiles.png','./green/walk.png','./green/guy-study.png','./green/guy-walk.png','./green/guy-ask.png','./green/guy-audio.png','./green/guy-grow.png','./green/guy-read.png','./green/guy-paint.png']
// Pinned Kokoro runtime/voice assets do not change with Day Leaf's UI release.
// Cache on first use; never download the model or runtime during app installation.
// Bump this key if bundled Kokoro, WASM, tokenizer or voice binaries change.
const VOICE_RUNTIME_CACHE='dayleaf-voice-runtime-kokoro82m-v1'
const VOICE_RUNTIME_PATHS=new Set(['kokoro.web.mjs','ort-wasm-simd-threaded.jsep.mjs','ort-wasm-simd-threaded.jsep.wasm','model/dayleaf-kokoro/config.json','model/dayleaf-kokoro/tokenizer.json','model/dayleaf-kokoro/tokenizer_config.json','voices/af_heart.bin','voices/af_bella.bin','voices/af_nicole.bin','voices/am_michael.bin','voices/bf_emma.bin','voices/bm_fable.bin'])
self.addEventListener('install',e=>e.waitUntil(caches.open(VERSION).then(c=>c.addAll(SHELL.map(p=>new Request(new URL(p,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('dayleaf-shell-')&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
  const request=e.request,url=new URL(request.url)
  if(request.method!=='GET'||url.origin!==self.location.origin)return
  const allowed=SHELL.map(p=>new URL(p,self.registration.scope).pathname)
  const pathname=url.pathname,vendorPath=new URL('./vendor/',self.registration.scope).pathname
  const runtimeBase=new URL('./vendor/kokoro/',self.registration.scope).pathname
  if(pathname.startsWith(runtimeBase)&&VOICE_RUNTIME_PATHS.has(pathname.slice(runtimeBase.length))&&!url.search&&!request.headers.has('Range')){
    e.respondWith(caches.open(VOICE_RUNTIME_CACHE).then(async c=>{
      const saved=await c.match(request)
      if(saved)return saved
      const r=await fetch(request)
      if(r.ok&&!r.redirected&&r.type!=='opaque')try{await c.put(request,r.clone())}catch{}
      return r
    }).catch(()=>fetch(request)));return
  }
  const shell=allowed.includes(pathname)
  if(!shell&&!pathname.startsWith(vendorPath))return
  const claimedRelease=url.searchParams.get('v')
  // The HTML requests its own version. Never fill a newer page with an older JS
  // or CSS file (a previous worker may still control a tab during deployment).
  const differentRelease=!!claimedRelease&&claimedRelease!==RELEASE
  if(differentRelease){e.respondWith(fetch(request));return}
  e.respondWith(caches.open(VERSION).then(async c=>{
    const navigates=request.mode==='navigate'
    // Installed shell code and art come straight from the coherent release
    // cache: no sequential waiting for a slow network on every script.
    const saved=await c.match(request,{ignoreSearch:true})
    if(shell&&!navigates&&saved)return saved
    try{
      const response=await fetch(request)
      if(response.ok&&!response.redirected&&response.type!=='opaque'){
        // A new HTML response must not overwrite the current version's offline
        // fallback until the matching service worker installs its full shell.
        if(navigates){
          const html=await response.clone().text()
          if(html.includes('name="dayleaf-build" content="'+RELEASE+'"'))await c.put(request,response.clone())
        }else if(!shell||claimedRelease===RELEASE)await c.put(request,response.clone())
      }
      if(response.ok)return response
      return saved||response
    }catch{
      return saved||(navigates?await c.match('./index.html'):null)||Response.error()
    }
  }))
})

self.addEventListener('notificationclick',event=>{
  event.notification.close();
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async windows=>{
    const home=new URL('./',self.registration.scope).href;
    const info=event.notification.data||{};
    const valid=/^[a-f0-9-]{36}$/.test(info.session||'')&&/^\d{4}-\d{2}-\d{2}$/.test(info.day||'');
    const target=valid?home+'#session/'+info.session+'/'+info.day:home;
    const app=windows.find(w=>w.url.startsWith(home));
    if(app&&'focus' in app){if('navigate' in app&&app.url!==target)await app.navigate(target);return app.focus();}
    return self.clients.openWindow(target);
  }));
});
// 0.11.0 glossy design shell with versioned foreground assets.
