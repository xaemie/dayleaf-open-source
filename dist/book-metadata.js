'use strict'
// Display bibliographic metadata from the very same local file as its cover.
// File metadata is separate from the learner's title, author, notes and IDs.
const DayleafBookMetadata=(()=>{
  const MiB=1024*1024,MAX_PDF=64*MiB,MAX_FIELD=200000,MAX_CACHE_BYTES=8*MiB
  function clean(value){
    if(typeof value!=='string')return ''
    // Do not truncate a real book name. Reject pathological metadata fields,
    // keep every word of ordinary titles and authors, and remove control codes.
    if(value.length>MAX_FIELD)return ''
    return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').replace(/\s+/gu,' ').trim()
  }
  function unique(values){return [...new Set(values.map(clean).filter(Boolean))]}
  function format(filename,mime=''){
    if(/\.epub$/i.test(filename||'')||mime==='application/epub+zip')return 'epub'
    if(/\.pdf$/i.test(filename||'')||mime==='application/pdf')return 'pdf'
    return ''
  }
  const eligible=m=>!!m?.file&&!!format(m.filename,m.mime)
  function normalize(value,expected){
    if(!value||typeof value!=='object'||!['epub','pdf'].includes(value.format)||(expected&&value.format!==expected)||!Array.isArray(value.authors))return null
    return {format:value.format,title:clean(value.title),authors:unique(value.authors.filter(x=>typeof x==='string'))}
  }
  const dcNS='http://purl.org/dc/elements/1.1/',opfNS='http://www.idpf.org/2007/opf'
  const dc=(root,name,R)=>R.elements(root,name).filter(n=>n.namespaceURI===dcNS||n.prefix==='dc')
  function epubFields(doc,R){
    const metadata=R.elements(doc,'metadata')[0]
    if(!metadata)return {format:'epub',title:'',authors:[]}
    const refinements=new Map()
    for(const node of R.elements(metadata,'meta')){
      const id=String(node.getAttribute('refines')||'')
      if(!id.startsWith('#')||id.length<2)continue
      const prop=String(node.getAttribute('property')||'').trim().toLowerCase()
      if(!['title-type','display-seq','role'].includes(prop))continue
      const v=clean(node.textContent)
      const fields=refinements.get(id.slice(1))||{}
      if(v&&!fields[prop])fields[prop]=v
      refinements.set(id.slice(1),fields)
    }
    const titles=dc(metadata,'title',R).map((n,index)=>{
      const fields=refinements.get(n.getAttribute('id'))||{},seq=Number(fields['display-seq'])
      return {text:clean(n.textContent),type:String(fields['title-type']||'').toLowerCase(),index,order:Number.isInteger(seq)&&seq>0?seq:1000000+index}
    }).filter(x=>x.text).sort((a,b)=>a.order-b.order||a.index-b.index)
    // Prefer an explicitly declared main title; otherwise use an unqualified
    // title. Alternate/translated/short/display labels are not appended blindly.
    const primary=titles.find(t=>t.type==='main')||titles.find(t=>!t.type)||titles.find(t=>t.type==='expanded'||t.type==='extended')||titles.find(t=>t.type!=='subtitle')
    const subtitles=unique(titles.filter(t=>t.type==='subtitle').map(t=>t.text)).filter(t=>t!==primary?.text&&!String(primary?.text||'').includes(t))
    const title=[primary?.text,...subtitles].filter(Boolean).join(': ')
    const creators=dc(metadata,'creator',R).map((n,index)=>{
      const fields=refinements.get(n.getAttribute('id'))||{}
      const rawRole=fields.role||n.getAttributeNS?.(opfNS,'role')||n.getAttribute('opf:role')||n.getAttribute('role')||''
      const role=String(rawRole).trim().toLowerCase().split(/[:/]/).at(-1),seq=Number(fields['display-seq'])
      return {name:clean(n.textContent),role,index,order:Number.isInteger(seq)&&seq>0?seq:1000000+index}
    }).filter(x=>x.name).sort((a,b)=>a.order-b.order||a.index-b.index)
    // A creator without a declared role is commonly the author. Do not
    // silently relabel someone explicitly identified as editor/translator.
    const authors=unique(creators.filter(c=>!c.role||['aut','author'].includes(c.role)).map(c=>c.name))
    return {format:'epub',title,authors}
  }
  async function epubMetadata(blob,R=DayleafReader){
    const zip=await R.archive(blob),container=R.xml(await zip.read('META-INF/container.xml')),opf=R.path('',R.elements(container,'rootfile')[0]?.getAttribute('full-path'))
    if(!opf||!zip.entries.has(opf))throw Error('Book package metadata unavailable.')
    return epubFields(R.xml(await zip.read(opf)),R)
  }
  const strings=value=>Array.isArray(value)?unique(value.filter(x=>typeof x==='string')):unique([value])
  function pdfFields(result){
    const fromXmp=name=>{try{return result?.metadata?.get?.(name)}catch{return undefined}}
    const info=result?.info||{}
    const infoTitle=clean(info.Title),defaultTitle=/^(?:untitled|unknown|new document|document|microsoft word)$/i.test(infoTitle)?'':infoTitle
    const title=strings(fromXmp('dc:title'))[0]||defaultTitle
    const xmpAuthors=strings(fromXmp('dc:creator')),authors=xmpAuthors.length?xmpAuthors:strings(info.Author).filter(a=>!/^(?:anonymous|unknown|not specified|n\/?a)$/i.test(a))
    return {format:'pdf',title,authors}
  }
  let pdfLib
  async function pdfMetadata(blob,signal){
    if(blob.size>MAX_PDF)return {format:'pdf',title:'',authors:[]}
    if(signal?.aborted)throw Error('Book metadata reading cancelled.')
    pdfLib=pdfLib||import('./vendor/pdf/pdf.min.mjs').catch(e=>{pdfLib=null;throw e})
    const lib=await pdfLib,local=p=>new URL(p,document.baseURI).href
    if(signal?.aborted)throw Error('Book metadata reading cancelled.')
    lib.GlobalWorkerOptions.workerSrc=local('vendor/pdf/pdf.worker.min.mjs')
    const bytes=new Uint8Array(await blob.arrayBuffer())
    if(signal?.aborted)throw Error('Book metadata reading cancelled.')
    const task=lib.getDocument({data:bytes,isEvalSupported:false,disableFontFace:true,enableXfa:false,stopAtErrors:true,useSystemFonts:true,cMapUrl:local('vendor/pdf/cmaps/'),cMapPacked:true,standardFontDataUrl:local('vendor/pdf/standard_fonts/'),wasmUrl:local('vendor/pdf/wasm/')})
    const stop=()=>task.destroy().catch(()=>{})
    signal?.addEventListener('abort',stop,{once:true})
    if(signal?.aborted)stop()
    const timer=setTimeout(stop,10000)
    try{const doc=await task.promise;const result=await doc.getMetadata();if(signal?.aborted)throw Error('Book metadata reading cancelled.');return pdfFields(result)}
    finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);await task.destroy().catch(()=>{})}
  }
  async function readFile(blob,filename=blob?.name,mime=blob?.type,signal){
    const kind=format(filename,mime)
    if(!kind||!(blob instanceof Blob))return null
    try{
      if(signal?.aborted)return null
      const result=kind==='epub'?await epubMetadata(blob):await pdfMetadata(blob,signal)
      if(signal?.aborted)return null
      return normalize(result,kind)
    }catch{return null}
  }
  const cache=new Map(),processed=new Set()
  let cacheBytes=0,active=null,running=false,current=null
  const fileKey=m=>[m.id,m.fingerprint||'',m.filename||'',m.mime||'',m.bytes||0].join('\u0000')
  const cost=value=>(value?.title.length||0)+(value?.authors.reduce((n,a)=>n+a.length,0)||0)
  function remember(k,value){
    if(cache.has(k))cacheBytes-=cost(cache.get(k))*2
    cache.delete(k);cache.set(k,value);cacheBytes+=cost(value)*2
    processed.add(k)
    // Bounds protect low-memory devices with very large imported libraries.
    while(cache.size>4000||cacheBytes>MAX_CACHE_BYTES){const oldest=cache.keys().next().value;cacheBytes-=cost(cache.get(oldest))*2;cache.delete(oldest)}
    while(processed.size>12000)processed.delete(processed.values().next().value)
  }
  function get(m){
    if(!eligible(m))return null
    const stored=normalize(m.bookMetadata,format(m.filename,m.mime))
    return cache.get(fileKey(m))||stored||null
  }
  function title(m){return clean(m?.bookCoverDetails?.title)||get(m)?.title||clean(m?.title)||clean(m?.filename)||'Untitled material'}
  function authors(m){const corrected=unique(Array.isArray(m?.bookCoverDetails?.authors)?m.bookCoverDetails.authors:[]),real=get(m)?.authors||[];return corrected.length?corrected:real.length?real:unique([m?.author])}
  function byline(m){const names=authors(m);return names.length?names.join(', '):'Author not listed'}
  // Shorten only the visual shelf caption. The source title, metadata,
  // file, full-name search and reader always retain every original word.
  let shelfSegmenter
  function shortTitle(value,max=60){
    const full=clean(value)||'Untitled material'
    const limit=Math.max(16,Math.min(80,Number.isFinite(max)?Math.floor(max):60))
    // A genuine descriptive subtitle usually follows a spaced colon, or a
    // long title uses a separated dash. Do not break times, URLs or words.
    const colon=full.search(/:\s+(?=\S)/u)
    const dash=full.length>limit?full.search(/\s+[—–]\s+(?=\S)/u):-1
    const cut=[colon,dash].filter(n=>n>=4).sort((a,b)=>a-b)[0]
    const prefix=cut!==undefined?full.slice(0,cut).trim():''
    const main=prefix&&/[\p{L}]/u.test(prefix)&&!/^(?:part|book|volume|chapter)\s+[\divxlc]+$/iu.test(prefix)?prefix:full
    if(main.length<=limit)return main
    const chars=[]
    const segments=typeof Intl!=='undefined'&&typeof Intl.Segmenter==='function'?(shelfSegmenter||=(new Intl.Segmenter(undefined,{granularity:'grapheme'}))).segment(main):main
    for(const item of segments){
      chars.push(typeof item==='string'?item:item.segment)
      if(chars.length>limit)break
    }
    if(chars.length<=limit)return main
    const head=chars.slice(0,limit-1).join('').trimEnd()
    const boundary=head.lastIndexOf(' ')
    const readable=boundary>=Math.floor(head.length*.57)?head.slice(0,boundary):head
    return readable.replace(/[\s,;:—–-]+$/u,'')+'…'
  }
  function accessLabel(m,prefix=''){return prefix+title(m)+' — '+byline(m)}
  function searchText(m){return eligible(m)?unique([title(m),...authors(m),get(m)?.title,...(get(m)?.authors||[])]).join(' '):''}
  function paint(container,materials){
    if(!container)return
    const byId=new Map(materials.map(m=>[String(m.id),m]))
    for(const el of container.querySelectorAll('[data-book-meta-title],[data-book-meta-author]')){
      const m=byId.get(el.dataset.bookMetaTitle??el.dataset.bookMetaAuthor)
      if(!m||!eligible(m))continue
      const actual=get(m),isTitle=el.hasAttribute('data-book-meta-title')
      const short=isTitle&&el.hasAttribute('data-book-meta-short')
      el.textContent=isTitle?(short?shortTitle(title(m)):title(m)):byline(m)
      el.title=isTitle?(short?title(m):clean(m.bookCoverDetails?.title)?'Title corrected by you':actual?.title?'Title from the original file':'Original title unavailable; showing the library title'):(m.bookCoverDetails?.authors?.length?'Authors corrected by you':actual?.authors.length?'Authors from the original file':clean(m.author)?'Author entered in the library':'Author not listed in the file')
    }
    for(const el of container.querySelectorAll('[data-book-meta-access-id]')){
      const m=byId.get(el.dataset.bookMetaAccessId);if(!m||!eligible(m))continue
      const full=accessLabel(m,el.dataset.bookMetaAccessPrefix||'')
      el.setAttribute('aria-label',full);el.title=full
    }
  }
  function clear(){
    active=null
    current?.controller.abort()
  }
  function refresh(container,materials,onIndexed){
    if(!container){clear();return}
    const records=(materials||[]).filter(eligible),wanted=new Set(records.map(fileKey))
    if(current&&!wanted.has(current.key))current.controller.abort()
    const visibleKeys=new Set(Array.from(container.querySelectorAll('[data-book-meta-title]')).map(el=>el.dataset.bookMetaTitle))
    active={container,records,onIndexed,visibleKeys}
    paint(container,records)
    pump()
  }
  async function pump(){
    if(running)return;running=true
    try{
      while(active){
        const context=active
        const needs=context.records.filter(m=>!normalize(m.bookMetadata,format(m.filename,m.mime))&&!processed.has(fileKey(m)))
        needs.sort((a,b)=>Number(context.visibleKeys.has(String(b.id)))-Number(context.visibleKeys.has(String(a.id))))
        if(!needs.length)break
        const m=needs[0],k=fileKey(m),controller=new AbortController();current={key:k,controller}
        let result=null
        try{const blob=await Shelf.file(m.id);if(blob&&!controller.signal.aborted)result=await readFile(blob,m.filename,m.mime,controller.signal)}catch{}
        finally{if(current?.controller===controller)current=null}
        if(controller.signal.aborted)continue
        remember(k,result)
        const now=active;if(!now)continue
        paint(now.container,now.records)
        if(result&&(result.title||result.authors.length)&&now.records.some(x=>fileKey(x)===k)){
          // Re-run an active query when real title/author text becomes searchable.
          try{now.onIndexed?.(m.id,result)}catch{}
        }
      }
    }finally{running=false}
  }
  if(typeof window!=='undefined')window.addEventListener('pagehide',clear)
  return {clean,eligible,epubFields,epubMetadata,pdfFields,readFile,get,title,authors,byline,shortTitle,accessLabel,searchText,refresh,clear}
})()
if(typeof module!=='undefined')module.exports=DayleafBookMetadata
