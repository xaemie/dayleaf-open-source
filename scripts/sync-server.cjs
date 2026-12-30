'use strict'
// Optional, small, single-process relay. It never receives the encryption key.
const fs=require('node:fs/promises')
const path=require('node:path')
const crypto=require('node:crypto')
const MAX_BODY=1100200,MAX_ROOMS=40
const MATCH='/api/dayleaf-sync'
function response(res,status,body){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'})
  res.end(JSON.stringify(body))
}
const fail=(status,message)=>Object.assign(Error(message),{status})
function createSyncHandler(directory,{maxRooms=MAX_ROOMS,publicOrigin}={}){
  const enabled=typeof directory==='string'&&directory.trim().length>0
  const root=enabled?path.resolve(directory):null
  let mutations=Promise.resolve()
  const runExclusive=fn=>{const p=mutations.then(fn,fn);mutations=p.catch(()=>{});return p}
  async function ready(){await fs.mkdir(root,{recursive:true,mode:0o700})}
  const filename=auth=>crypto.createHash('sha256').update(auth).digest('hex')+'.json'
  async function read(file){
    try{const state=JSON.parse(await fs.readFile(file,'utf8'))
      if(!Number.isSafeInteger(state.revision)||state.revision<1||(!state.retired&&!validBox(state.sealed)))throw Error('corrupt relay mailbox')
      return state
    }catch(e){if(e.code==='ENOENT')return {revision:0,sealed:null};throw e}
  }
  function validBox(box){
    return box&&Object.keys(box).length===2&&typeof box.iv==='string'&&/^[A-Za-z0-9_-]{16}$/.test(box.iv)&&typeof box.ciphertext==='string'&&/^[A-Za-z0-9_-]{22,1100000}$/.test(box.ciphertext)
  }
  async function body(req){
    if(Number(req.headers['content-length'])>MAX_BODY)throw fail(413,'Encrypted progress exceeds relay limit.')
    let count=0;const chunks=[]
    for await(const b of req){count+=b.length;if(count>MAX_BODY)throw fail(413,'Encrypted progress exceeds relay limit.');chunks.push(b)}
    try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw fail(400,'Invalid request.')}
  }
  async function write(file,record,isNew){
    if(isNew){
      const files=await fs.readdir(root)
      if(files.filter(n=>/^[0-9a-f]{64}\.json$/.test(n)).length>=maxRooms)throw fail(507,'Relay mailbox limit reached.')
    }
    const tmp=file+'.'+crypto.randomBytes(8).toString('hex')+'.tmp'
    try{await fs.writeFile(tmp,JSON.stringify(record),{mode:0o600,flag:'wx'});await fs.rename(tmp,file)}
    catch(e){await fs.unlink(tmp).catch(()=>{});throw e}
  }
  return async function syncRoute(req,res){
    const url=req.url.split('?')[0]
    if(url!==MATCH&&url!==MATCH+'/status')return false
    try{
      const origin=req.headers.origin
      if(origin){
        let valid=false
        try{const u=new URL(origin);valid=publicOrigin?origin===publicOrigin:['http:','https:'].includes(u.protocol)&&u.host===req.headers.host}catch{}
        if(!valid)throw fail(403,'This is a same-origin service.')
      }
      if(url.endsWith('/status')){
        if(req.method!=='GET')throw fail(405,'Method not allowed.')
        return response(res,200,{enabled,encrypted:true,version:1}),true
      }
      if(!enabled)throw fail(503,'Sync relay not configured.')
      if(!['GET','PUT','DELETE'].includes(req.method))throw fail(405,'Method not allowed.')
      const auth=String(req.headers.authorization||'').match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1]
      if(!auth)throw fail(401,'Pairing code required.')
      await ready()
      const file=path.join(root,filename(auth))
      if(req.method==='GET'){
        const current=await read(file)
        if(current.retired)throw fail(410,'This mailbox was retired.')
        response(res,200,current);return true
      }
      const input=req.method==='PUT'?await body(req):null
      await runExclusive(async()=>{
        const current=await read(file)
        if(current.retired)throw fail(410,'This mailbox was retired.')
        if(req.method==='DELETE'){
          await write(file,{revision:current.revision+1,retired:true},current.revision===0)
          response(res,200,{retired:true,revision:current.revision+1});return
        }
        if(!input||Object.keys(input).length!==2||!Number.isSafeInteger(input.revision)||input.revision<0||!validBox(input.sealed))throw fail(400,'Invalid encrypted progress.')
        if(input.revision!==current.revision){response(res,409,{revision:current.revision});return}
        await write(file,{revision:current.revision+1,sealed:input.sealed},current.revision===0)
        response(res,200,{revision:current.revision+1})
      })
      return true
    }catch(e){
      if(!res.headersSent)response(res,e.status||500,{error:e.status?e.message:'Sync relay could not store progress.'})
      return true
    }
  }
}
module.exports={createSyncHandler}
