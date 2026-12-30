// The downloaded app can reuse a model already saved to its own models directory.
const fs=require('node:fs'),path=require('node:path')
const SIZE=92361116
function createVoiceRoute({port=4173,modelPath=path.resolve(__dirname,'../models/Dayleaf-Natural-Voice-Model.onnx')}={}){
 return async(req,res)=>{
  const url=String(req.url||'').split('?')[0]
  if(!['/api/voice-model/status','/api/voice-model/file'].includes(url))return false
  if(req.headers.host!=='127.0.0.1:'+port||req.headers['sec-fetch-site']==='cross-site'||!['GET','HEAD'].includes(req.method)){res.writeHead(403).end();return true}
  const ready=await fs.promises.stat(modelPath).then(s=>s.isFile()&&s.size===SIZE).catch(()=>false)
  if(url.endsWith('status')){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({ready}));return true}
  if(!ready){res.writeHead(404).end();return true}
  res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':SIZE,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
  if(req.method==='HEAD')res.end()
  else fs.createReadStream(modelPath).on('error',()=>res.destroy()).pipe(res)
  return true
 }
}
module.exports={createVoiceRoute,SIZE}
