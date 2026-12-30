// Local lesson preparation and reviewable provider job state.
const Lessons=(()=>{
  const audioModes=['Two hosts in conversation','Guided explanation','Debate','Exam review']
  const visualTypes=['Infographic','Labelled diagram','Mind map','Slide explanation','Narrated video']
  const colours=['Dayleaf greens and warm cream','Monochrome high contrast','Soft blue and white','Custom colours']
  const orientations=['Portrait','Landscape','Square','Automatic']
  const styles=['Clean and minimal','Hand-drawn','Professional','Storybook']
  const sizes=['Large','Extra large','Regular']
  const details=['Essential ideas','Balanced detail','Detailed explanation']
  const paces=['Slow','Natural','Lively']
  const defaults={audioMode:audioModes[0],pace:paces[1],pronunciation:'',visualType:visualTypes[0],colour:colours[0],customColour:'',orientation:orientations[0],style:styles[0],textSize:sizes[0],detail:details[1],language:'',tone:'',question:'',includePassages:false}
  const clean=(v,n=160)=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n)
  function preferences(p={}){
    const out={...defaults}
    for(const [k,choices] of Object.entries({audioMode:audioModes,pace:paces,visualType:visualTypes,colour:colours,orientation:orientations,style:styles,textSize:sizes,detail:details})) if(choices.includes(p[k]))out[k]=p[k]
    for(const k of ['pronunciation','customColour','language','tone','question'])out[k]=clean(p[k],k==='question'?180:100)
    out.includePassages=p.includePassages===true
    return out
  }
  const key=(session,day,format)=>session+'/'+day+'/'+format
  function passages(materials,query=''){
    const words=clean(query,250).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>3)
    return materials.map((m,i)=>{
      const body=String(m.body||'')
      const written=body.split(/\n\s*\n/).filter(x=>x.trim()).map((text,index)=>({text,location:'Paragraph '+(index+1)}));
      const extracted=Array.isArray(m.passages)?m.passages.filter(p=>typeof p.text==='string'&&p.text.trim()).map(p=>({text:p.text,location:clean(p.location,180)||'Extracted text'})):[]
      const parts=[...extracted,...written].map((p,index)=>({...p,index,score:words.filter(w=>p.text.toLowerCase().includes(w)).length}))
      parts.sort((a,b)=>b.score-a.score||a.index-b.index)
      const chosen=parts[0]
      return {title:clean(m.title,120),id:m.id||String(i),focus:clean(m.focus,96),location:chosen?chosen.location:'Original source',text:chosen?clean(chosen.text,350):'',filename:m.file?clean(m.filename,300):'',link:m.link||''}
    })
  }
  function packet(materials,question=''){
    const evidence=passages(materials,question)
    return ['DAYLEAF SOURCE PACK','Learning question: '+clean(question,180),'Add the original files or links listed below to your notebook. Extracts are selected written material, not a verified transcription of inaccessible files.',
      ...evidence.map((r,i)=>[i+1+'. '+r.title,r.filename?'Original file: '+r.filename:'',r.link?'Original link: '+r.link:'',r.focus?'Focus: '+r.focus:'',r.text?r.location+': '+r.text:'Original content not available as local text. Add the original or a permitted excerpt.'].filter(Boolean).join('\n'))].join('\n\n')
  }
  const provider={
    audio:{label:'Audio Overview',url:'https://support.google.com/gemininotebook/answer/16212820?hl=en',note:'Select the audio format, language and available length in Studio. Exact minutes, tone, pace and pronunciation are teaching requests rather than guaranteed controls.'},
    graphic:{label:'Infographic',url:'https://support.google.com/gemininotebook/answer/16758265?hl=en',note:'Choose available orientation, detail and style in Studio. Some style choices are restricted to eligible adults. Colours and text size are requests.'},
    video:{label:'Video Overview',url:'https://support.google.com/gemininotebook/answer/16454555?hl=en',note:'Select video format, visual style and custom prompt when available. Runtime and captions are requests. Any provider-side Generate later option depends on account eligibility.'},
    mindmap:{label:'Mind Map',url:'https://support.google.com/gemininotebook/answer/16212283?hl=en',note:'Mind Map is documented on desktop. Custom prompt controls may differ: use the prompt in notebook chat to prepare a branching outline if needed.'},
    slides:{label:'Slide Deck',url:'https://support.google.com/gemininotebook/answer/16757456?hl=en',note:'Choose available deck format, language, length and sources. The official guide currently limits this format to over-18 users. Layout and styling are requests.'}
  }
  const statuses=['Prompt ready','Generating in NotebookLM','Needs action','File ready']
  function job(format,state={},hasOutput=false){
    if(!provider[format])throw Error('Choose a valid lesson format.')
    const status=hasOutput?'File ready':statuses.slice(0,3).includes(state.status)?state.status:statuses[0]
    return {status,attempts:Number.isInteger(state.attempts)?Math.max(0,state.attempts):0,...(state.automation?{automation:state.automation}:{})}
  }
  function transition(format,state,next,hasOutput=false){
    const prev=job(format,state,hasOutput)
    if(hasOutput)return prev
    if(!statuses.slice(0,3).includes(next))throw Error('Attach the finished result before marking it ready.')
    return {...prev,status:next,attempts:prev.attempts+(next==='Generating in NotebookLM'&&prev.status!==next?1:0)}
  }
  function direction(format,p,minutes){
    p=preferences(p)
    if(format==='audio')return 'Aim for '+minutes+' minutes. Use '+p.audioMode.toLowerCase()+' with a '+p.pace.toLowerCase()+' pace. '+(p.pronunciation?'Pronounce these words clearly: '+p.pronunciation+'. ':'')+'Pause before revealing answers.'
    const visual=p.colour==='Custom colours'&&p.customColour?p.customColour:p.colour.toLowerCase()
    return 'Create '+(format==='graphic'&&p.visualType==='Infographic'?'an ':'a ')+(format==='graphic'?p.visualType.toLowerCase():provider[format].label.toLowerCase())+' with '+visual+', '+p.orientation.toLowerCase()+' orientation, '+p.style.toLowerCase()+' style, '+p.textSize.toLowerCase()+' text and '+p.detail.toLowerCase()+'. Use accessible contrast, readable labels and a clear visual sequence. Include captions or a transcript as appropriate.'
  }
  async function duration(file,timeout=3500){
    if(!file||!/^audio\/|^video\//.test(file.type)||typeof document==='undefined')return null
    const el=document.createElement(file.type.startsWith('audio')?'audio':'video'),url=URL.createObjectURL(file)
    return new Promise(resolve=>{
      const timer=setTimeout(()=>finish(null),timeout)
      let finished=false
      function finish(n){if(finished)return;finished=true;clearTimeout(timer);el.removeAttribute('src');URL.revokeObjectURL(url);resolve(Number.isFinite(n)&&n>0?Math.round(n):null)}
      el.preload='metadata';el.onloadedmetadata=()=>finish(el.duration);el.onerror=()=>finish(null);el.src=url
    })
  }
  function runtime(seconds){
    // Saved local WAVs retain the exact fractional duration. Round only for display.
    if(typeof seconds!=='number'||!Number.isFinite(seconds)||seconds<=0)return 'Runtime not measured'
    if(seconds<1)return 'Less than 1 sec'
    const rounded=Math.round(seconds)
    return Math.floor(rounded/60)+' min '+String(rounded%60).padStart(2,'0')+' sec'
  }
  return {audioModes,visualTypes,colours,orientations,styles,sizes,details,paces,preferences,key,passages,packet,provider,job,transition,direction,duration,runtime}
})()
if(typeof module!=='undefined')module.exports=Lessons
