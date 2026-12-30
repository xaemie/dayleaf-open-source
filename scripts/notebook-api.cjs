// Disabled by default. Local-only optional, officially documented generation adapter.
// This endpoint is not a NotebookLM consumer UI automation and does not upload files.
'use strict'
const {execFile}=require('node:child_process')
const {promisify}=require('node:util')
const {configure,request}=require('../dist/notebook-jobs.js')
const exec=promisify(execFile)
const states={
  AUDIO_OVERVIEW_STATUS_COMPLETE:'ready',
  AUDIO_OVERVIEW_STATUS_IN_PROGRESS:'accepted',
  AUDIO_OVERVIEW_STATUS_NOT_STARTED:'accepted',
  AUDIO_OVERVIEW_STATUS_FAILED:'failed'
}
function config(env){
  return configure({enabled:env.DAYLEAF_NOTEBOOK_ENABLE==='1',project:env.DAYLEAF_NOTEBOOK_PROJECT,region:env.DAYLEAF_NOTEBOOK_REGION||'global'})
}
function apiURL(r){
  const host=r.region==='us'?'discoveryengine.us.rep.googleapis.com':r.region+'-discoveryengine.googleapis.com'
  return 'https://'+host+'/v1alpha/projects/'+r.project+'/locations/'+r.region+'/notebooks/'+encodeURIComponent(r.notebook)+'/audioOverviews'
}
function payload(r){
  return {generationOptions:{sourceIds:r.sourceIds.map(id=>({id})),episodeFocus:r.focus,languageCode:r.language}}
}
async function token(env){
  const value=env.DAYLEAF_NOTEBOOK_ACCESS_TOKEN||((await exec('gcloud',['auth','print-access-token'],{timeout:15000,maxBuffer:64*1024,windowsHide:true})).stdout)
  const cleaned=String(value).trim()
  if(!cleaned||cleaned.length>16000||/[\s\x00-\x1f\x7f]/.test(cleaned))throw Error('Invalid token')
  return cleaned
}
const msg=(state,message,providerStatus='')=>({state,message,providerStatus})
function makeAdapter({env=process.env,fetcher=fetch,getToken=()=>token(env)}={}){
  const jobs=new Map(), notebooks=new Map()
  function capabilities(){return config(env)}
  async function start(raw){
    const c=capabilities()
    if(!c.enabled)return msg('blocked','Optional business NotebookLM is disabled.')
    let r
    try{r=request(raw)}catch{return msg('blocked','Invalid request or missing permission; nothing sent.')}
    if(r.project!==c.project||r.region!==c.region)return msg('blocked','Request does not match the configured business project; nothing sent.')
    if(jobs.has(r.jobId)||notebooks.has(r.notebook))return msg('uncertain','A request for this notebook has already been attempted in this server process. Check Studio before doing anything else.')
    if(jobs.size>=100)return msg('blocked','Local request limit reached. No request sent.')
    // Lock before awaiting any network or credentials. No duplicate in-process calls.
    jobs.set(r.jobId,'sending');notebooks.set(r.notebook,r.jobId)
    let access
    try{access=await getToken()}catch{
      jobs.delete(r.jobId);notebooks.delete(r.notebook)
      return msg('blocked','Could not access the configured Google credentials. No generation request was sent.')
    }
    try{
      const response=await fetcher(apiURL(r),{method:'POST',headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify(payload(r)),redirect:'error',signal:AbortSignal.timeout(45000)})
      if(!response.ok){
        if([400,401,403,404,429].includes(response.status)){
          jobs.delete(r.jobId);notebooks.delete(r.notebook)
          return msg('blocked','Google returned '+response.status+'. Check business license, role, source IDs, region and limits before trying again.')
        }
        jobs.set(r.jobId,'uncertain')
        return msg('uncertain',response.status===409?'A notebook may already have an audio overview. Nothing will be deleted. Check Notebook Studio.':'Google returned '+response.status+'. Check Studio before retrying.')
      }
      const body=await response.json()
      const providerStatus=String(body?.audioOverview?.status||'').slice(0,100)
      const state=states[providerStatus]||'uncertain'
      jobs.set(r.jobId,state)
      return msg(state,state==='ready'?'Google reports the audio overview is available. Open Studio, listen and save the finished file.':state==='accepted'?'Google accepted generation. Open Studio to verify and download when complete.':state==='failed'?'Google reported failure. Review Studio before preparing a new request.':'Unrecognised response. Check Studio before retrying.',providerStatus)
    }catch{
      jobs.set(r.jobId,'uncertain')
      return msg('uncertain','Google request interrupted. It may have reached Google. Check Studio before retrying.')
    }
  }
  return {capabilities,start}
}
const adapter=makeAdapter()
function json(res,status,body){
  res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
  res.end(JSON.stringify(body))
}
function allowedHost(host){
  return typeof host==='string'&&/^(127\.0\.0\.1|localhost)(?::\d{1,5})?$/.test(host)
}
async function parseBody(req){
  if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type']||'')))throw Error('Use JSON')
  const max=256*1024, chunks=[]
  let size=0
  for await(const c of req){
    size+=c.length
    if(size>max)throw Error('Too large')
    chunks.push(c)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
async function route(req,res){
  const path=String(req.url||'').split('?')[0]
  if(!['/api/notebook/capabilities','/api/notebook/audio'].includes(path))return false
  if(!allowedHost(req.headers.host)){
    json(res,403,msg('blocked','Not a local Dayleaf request.'));return true
  }
  if(req.method==='GET'&&path.endsWith('/capabilities')){
    json(res,200,adapter.capabilities());return true
  }
  if(req.method!=='POST'||path!=='/api/notebook/audio'||req.headers.origin!=='http://'+req.headers.host||req.headers['x-dayleaf-notebook']!=='1'||(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')){
    json(res,403,msg('blocked','Only explicit same-origin Dayleaf submissions are allowed.'));return true
  }
  try{json(res,200,await adapter.start(await parseBody(req)))}catch{json(res,400,msg('blocked','Invalid request; nothing sent.'))}
  return true
}
module.exports={route,makeAdapter,config,apiURL,payload,allowedHost}
