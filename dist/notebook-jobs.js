// Opt-in requests for the documented business Audio Overview API.
// Consumer NotebookLM has no documented generation/delivery API. Nothing is sent
// on page load, in the hosted static app or merely by saving a prompt.
const NotebookJobs=(()=>{
  const API='./api/notebook/'
  const labels={manual:'Manual · NotebookLM',sending:'Submitting request',accepted:'Google accepted · check Studio',ready:'Google reports ready · collect file in Studio',failed:'Google reports failure · review before trying again',uncertain:'Check Studio before retrying',blocked:'Not submitted · setup or permission required'}
  const businessGuide='https://docs.cloud.google.com/gemini/enterprise/notebooklm-enterprise/docs/api-audio-overview'
  const refGuide='https://docs.cloud.google.com/gemini/enterprise/docs/reference/rest/v1alpha/projects.locations.notebooks.audioOverviews/create'
  const statusGuide='https://docs.cloud.google.com/gemini/enterprise/docs/reference/rest'
  const idPattern=/^[A-Za-z0-9_-]{1,128}$/
  const projectPattern=/^\d{1,20}$/
  const languagePattern=/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,4}$/
  const locales=['global','us','eu']
  function configure(config={}){
    const project=String(config.project??'').trim(),region=String(config.region??'').trim()
    if(config.enabled!==true||!projectPattern.test(project)||!locales.includes(region))return {enabled:false}
    return {enabled:true,project,region}
  }
  function request(raw={}){
    if(!projectPattern.test(String(raw.project||''))||!locales.includes(raw.region))throw Error('Configure the business NotebookLM project and region first.')
    const notebook=String(raw.notebook||'').trim(), jobId=String(raw.jobId||'').trim()
    if(!idPattern.test(notebook)||!/^[a-f0-9-]{36}$/.test(jobId))throw Error('Enter a valid notebook ID.')
    const sourceIds=Array.isArray(raw.sourceIds)?raw.sourceIds:String(raw.sourceIds||'').trim().split(/[\s,]+/)
    if(!sourceIds.length||sourceIds.length>300||sourceIds.some(s=>typeof s!=='string'||!idPattern.test(s)))throw Error('Enter at least one valid source ID from this notebook (maximum 300).')
    if(new Set(sourceIds).size!==sourceIds.length)throw Error('Each source ID must be listed only once.')
    const language=String(raw.language||'en').trim()
    if(!languagePattern.test(language))throw Error('Use a language code such as en, fr or pt-BR.')
    const focus=String(raw.focus||'').trim()
    if(!focus||focus.length>50000)throw Error('Review the teaching prompt before submitting (maximum 50,000 characters).')
    if(raw.consent!==true)throw Error('Confirm permission to submit this exact request first.')
    return {project:String(raw.project),region:raw.region,notebook,jobId,sourceIds,language,focus,consent:true}
  }
  function notebookURL(config){
    const project=String(config.project||''),region=config.region,notebook=String(config.notebook||'')
    if(!projectPattern.test(project)||!locales.includes(region)||!idPattern.test(notebook))return ''
    return 'https://notebook.cloud.google.com/'+region+'/notebook/'+encodeURIComponent(notebook)+'?project='+project
  }
  function starting(old,req,at=new Date().toISOString()){
    if(old?.automation&&['sending','accepted','ready','failed','uncertain'].includes(old.automation.state))throw Error('There is already a request for this lesson. Check Studio before preparing another one.')
    const r=request(req)
    return {...(old||{}),status:'Generating in NotebookLM',attempts:(Number.isInteger(old?.attempts)?Math.max(0,old.attempts):0)+1,
      automation:{state:'sending',jobId:r.jobId,request:r,createdAt:at,updatedAt:at,providerStatus:'',message:'Sending only the approved prompt and source IDs.'}}
  }
  function response(old,result={},at=new Date().toISOString()){
    if(!old?.automation||old.automation.state!=='sending')throw Error('No request is awaiting a response.')
    const allowed=['accepted','ready','failed','uncertain','blocked']
    const state=allowed.includes(result.state)?result.state:'uncertain'
    const message=String(result.message||'').slice(0,300)
    const providerStatus=String(result.providerStatus||'').slice(0,100)
    return {...old,status:['accepted','ready'].includes(state)?'Generating in NotebookLM':'Needs action',
      automation:{...old.automation,state,providerStatus,message,updatedAt:at}}
  }
  function onOpen(job){
    if(!job?.automation)return null
    const j=job.automation
    // On reload a slow or lost request cannot safely be retried automatically.
    return {...j,state:j.state==='sending'?'uncertain':j.state,label:labels[j.state==='sending'?'uncertain':j.state]||labels.uncertain,
      url:notebookURL(j.request||{})}
  }
  function clearAfterCheck(job,confirmed){
    if(!confirmed)throw Error('Check the notebook and confirm it is safe to prepare another request.')
    const next={...(job||{}),status:'Prompt ready'}
    delete next.automation
    return next
  }
  function entries(jobs){
    return Object.entries(jobs||{}).filter(([key,j])=>/^[a-f0-9-]{36}\/\d{4}-\d\d-\d\d\/(audio|graphic|video|mindmap|slides)$/.test(key)&&j&&typeof j==='object')
      .map(([key,j])=>{const [session,day,format]=key.split('/');return {key,session,day,format,status:j.status||'Prompt ready',automation:onOpen(j),attempts:j.attempts||0}})
      .sort((a,b)=>a.day.localeCompare(b.day)||a.format.localeCompare(b.format))
  }
  function localPage(){return typeof location!=='undefined'&&location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname)}
  async function capability(fetcher=fetch){
    if(!localPage())return {enabled:false}
    try{
      const r=await fetcher(API+'capabilities',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(5000),redirect:'error'})
      if(!r.ok)return {enabled:false}
      return configure(await r.json())
    }catch{return {enabled:false}}
  }
  async function submit(req,fetcher=fetch){
    const vetted=request(req)
    if(!localPage())return {state:'blocked',message:'This request needs the optional local server with business NotebookLM enabled.'}
    try{
      const r=await fetcher(API+'audio',{method:'POST',headers:{'Content-Type':'application/json','X-Dayleaf-Notebook':'1'},body:JSON.stringify(vetted),cache:'no-store',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(120000)})
      const content=await r.json()
      if(!content||typeof content.state!=='string')return {state:'uncertain',message:'Response not recognised. Check Studio before retrying.'}
      return content
    }catch{return {state:'uncertain',message:'Connection interrupted. The request may have reached Google. Check Studio before retrying.'}}
  }
  return {labels,businessGuide,refGuide,statusGuide,configure,request,notebookURL,starting,response,onOpen,clearAfterCheck,entries,capability,submit,localPage}
})()
if(typeof module!=='undefined')module.exports=NotebookJobs
