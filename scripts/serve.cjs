// A tiny loopback-only server for the static app. No uploaded data is served.
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const base = path.resolve(__dirname, '../dist')
const mime = {html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml',png:'image/png',webp:'image/webp',jpg:'image/jpeg',mp4:'video/mp4',vtt:'text/vtt; charset=utf-8',webmanifest:'application/manifest+json',mjs:'text/javascript',wasm:'application/wasm',bin:'application/octet-stream',json:'application/json',traineddata:'application/octet-stream',bcmap:'application/octet-stream',pfb:'application/octet-stream',ttf:'font/ttf',woff2:'font/woff2',icc:'application/octet-stream',txt:'text/plain'}
const port = Number(process.env.PORT || 4173)
const voiceRoute = require('./voice-file.cjs').createVoiceRoute({port})
const writerRoute = require('./local-writer.cjs').createHandler({port})
const notebookRoute = require('./notebook-api.cjs').route
const syncRoute = require('./sync-server.cjs').createSyncHandler(process.env.DAYLEAF_SYNC_DIR,{publicOrigin:process.env.DAYLEAF_SYNC_ORIGIN})
// Loopback only: isolation permits bounded WASM threads on capable devices.
// All app resources are same-origin; external notebook links still open separately.
const isolation={'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}
http.createServer(async (req,res)=>{
  try{if(await writerRoute(req,res)||await notebookRoute(req,res)||await syncRoute(req,res))return}catch{if(!res.headersSent)res.writeHead(500,{'Cache-Control':'no-store'});res.end();return}
  const pathname = req.url.split('?')[0]
  const name = pathname === '/' ? 'index.html' : pathname.slice(1)
  if(!/^(?:artwork\/(?:nav\/)?[a-zA-Z0-9_-]+\.(?:webp|png|svg)|green\/[a-zA-Z0-9_-]+\.(?:webp|png)|release\.json|voice-engine\/(?:manifest\.json|part-(?:0[0-9]|1[01])\.bin)|vendor\/(?:pdf|ocr|vosk|kokoro|fonts)\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+|[a-zA-Z0-9_-]+\.(?:html|css|js|svg|png|webp|jpg|mp4|vtt|webmanifest))$/.test(name) || name.includes('..') || !['HEAD','GET'].includes(req.method)){
    res.writeHead(404).end()
    return
  }
  if(/^voice-engine\/part-\d{2}\.bin$/.test(name)){
    const filepath=path.join(base,name)
    fs.stat(filepath,(err,stat)=>{
      if(err||!stat.isFile())return res.writeHead(404).end()
      res.writeHead(200,{...isolation,'Content-Type':'application/octet-stream','Content-Length':stat.size,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'})
      if(req.method==='HEAD')res.end();else fs.createReadStream(filepath).on('error',()=>res.destroy()).pipe(res)
    });return
  }
  if(name.endsWith('.mp4')){
    const filepath=path.join(base,name)
    fs.stat(filepath,(err,stat)=>{
      if(err||!stat.isFile())return res.writeHead(404).end()
      const headers={...isolation,'Content-Type':'video/mp4','Accept-Ranges':'bytes','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}
      let start=0,end=stat.size-1,status=200
      if(req.headers.range){
        const m=String(req.headers.range).match(/^bytes=(\d*)-(\d*)$/)
        if(!m||!m[1]&&!m[2])return res.writeHead(416,{'Content-Range':'bytes */'+stat.size}).end()
        if(!m[1]){const suffix=Number(m[2]);if(!Number.isSafeInteger(suffix)||suffix<=0)return res.writeHead(416,{'Content-Range':'bytes */'+stat.size}).end();start=Math.max(0,stat.size-suffix)}
        else{start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]))}
        if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=stat.size)return res.writeHead(416,{'Content-Range':'bytes */'+stat.size}).end()
        headers['Content-Range']='bytes '+start+'-'+end+'/'+stat.size;status=206
      }
      headers['Content-Length']=end-start+1;res.writeHead(status,headers)
      if(req.method==='HEAD')res.end();else fs.createReadStream(filepath,{start,end}).on('error',()=>res.destroy()).pipe(res)
    });return
  }
  fs.readFile(path.join(base,name),(err,bytes)=>{
    if(err) return res.writeHead(404).end()
    res.writeHead(200,{'Content-Type':(mime[name.split('.').pop()]||'application/octet-stream'),
      'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache',...isolation,...(name==='vendor/kokoro/dayleaf-voice-worker.mjs'?{'Content-Security-Policy':"default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval' blob:; connect-src 'self' blob: data:; worker-src 'self' blob:"}:name==='vendor/vosk/vosk-worker.js'?{'Content-Security-Policy':"default-src 'none'; script-src 'self' 'unsafe-eval'; connect-src blob:; worker-src 'self'"}:{})})
    res.end(bytes)
  })
}).listen(port,'127.0.0.1',()=>console.log('Dayleaf is ready at http://127.0.0.1:'+port))
