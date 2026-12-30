'use strict'
// The actual cover belongs to the original local document. No lookup, tracking,
// remote resource requests, arbitrary SVG rendering or invented title artwork.
const DayleafCovers=(()=>{
  const MiB=1024*1024,MAX_SOURCE=4*MiB,MAX_PDF=64*MiB,MAX_SIDE=6000,MAX_PIXELS=16000000,THUMB=480
  const accepted=new Set(['image/jpeg','image/jpg','image/png','image/webp'])
  const jpegSOF=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf])
  const ascii=(a,offset,n)=>String.fromCharCode(...a.slice(offset,offset+n))
  function rasterInfo(bytes){
    const a=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes||0)
    if(a.length<24||a.length>MAX_SOURCE)return null
    const v=new DataView(a.buffer,a.byteOffset,a.byteLength);let info
    if(a[0]===137&&ascii(a,1,3)==='PNG'&&a[4]===13&&a[5]===10&&a[6]===26&&a[7]===10&&v.getUint32(8)===13&&ascii(a,12,4)==='IHDR'){
      info={mime:'image/png',width:v.getUint32(16),height:v.getUint32(20)}
    }else if(a[0]===0xff&&a[1]===0xd8){
      let p=2
      while(p<a.length){
        if(a[p++]!==0xff)break
        while(a[p]===0xff)p++
        const marker=a[p++];if(marker===0xda||marker===0xd9||p+2>a.length)break
        if(marker===0x01||marker>=0xd0&&marker<=0xd7)continue
        const length=v.getUint16(p);if(length<2||p+length>a.length)break
        if(jpegSOF.has(marker)&&length>=7){info={mime:'image/jpeg',width:v.getUint16(p+5),height:v.getUint16(p+3)};break}
        p+=length
      }
    }else if(a.length>=30&&ascii(a,0,4)==='RIFF'&&ascii(a,8,4)==='WEBP'){
      const kind=ascii(a,12,4)
      if(kind==='VP8X'&&!(a[20]&2)){info={mime:'image/webp',width:1+a[24]+256*a[25]+65536*a[26],height:1+a[27]+256*a[28]+65536*a[29]}}
      if(kind==='VP8L'&&a[20]===0x2f){const bits=v.getUint32(21,true);info={mime:'image/webp',width:(bits&0x3fff)+1,height:((bits>>>14)&0x3fff)+1}}
      if(kind==='VP8 '&&a[23]===0x9d&&a[24]===0x01&&a[25]===0x2a){info={mime:'image/webp',width:v.getUint16(26,true)&0x3fff,height:v.getUint16(28,true)&0x3fff}}
    }
    return info&&info.width>0&&info.height>0&&info.width<=MAX_SIDE&&info.height<=MAX_SIDE&&info.width*info.height<=MAX_PIXELS?info:null
  }
  function eligible(m){
    return !!m?.file&&(/\.(epub|pdf)$/i.test(m.filename||'')||['application/epub+zip','application/pdf'].includes(m.mime))
  }
  function chooseCover(items,legacyIds){
    const raster=items.filter(x=>accepted.has(String(x.mime||'').toLowerCase())&&x.file)
    const modern=raster.filter(x=>String(x.properties||'').split(/\s+/).includes('cover-image'))
    const legacy=(legacyIds||[]).map(id=>raster.find(x=>x.id===id)).filter(Boolean)
    return [...modern,...legacy].filter((x,i,a)=>a.findIndex(y=>y.file===x.file)===i)
  }
  async function epubCover(blob,R=DayleafReader){
    const z=await R.archive(blob),container=R.xml(await z.read('META-INF/container.xml')),opf=R.path('',R.elements(container,'rootfile')[0]?.getAttribute('full-path'))
    if(!opf||!z.entries.has(opf))return null
    const doc=R.xml(await z.read(opf)),manifest=R.elements(doc,'manifest')[0],metadata=R.elements(doc,'metadata')[0]
    if(!manifest)return null
    const items=R.elements(manifest,'item').map(el=>({id:el.getAttribute('id'),file:R.path(opf,el.getAttribute('href')),mime:el.getAttribute('media-type'),properties:el.getAttribute('properties')}))
    const legacy=metadata?R.elements(metadata,'meta').filter(el=>String(el.getAttribute('name')||'').toLowerCase()==='cover').map(el=>el.getAttribute('content')):[]
    const candidates=chooseCover(items,legacy)
    // Older EPUB packages sometimes identify a cover page in the OPF guide
    // instead of marking the image itself. Only read explicitly named local
    // covers: a sole raster in that cover page, or a directly referenced raster.
    const guide=R.elements(doc,'guide')[0]
    if(guide)for(const ref of R.elements(guide,'reference').filter(n=>String(n.getAttribute('type')||'').toLowerCase().split(/\s+/).includes('cover')).slice(0,4)){
      const coverPage=R.path(opf,ref.getAttribute('href')),entry=items.find(x=>x.file===coverPage)
      if(!entry||!z.entries.has(coverPage))continue
      if(accepted.has(String(entry.mime||'').toLowerCase())){candidates.push(entry);continue}
      if(!['application/xhtml+xml','text/html'].includes(entry.mime))continue
      try{
        const page=R.xml(await z.read(coverPage))
        const names=[...R.elements(page,'img'),...R.elements(page,'image')].map(el=>R.path(coverPage,el.getAttribute('src')||el.getAttribute('href')||el.getAttribute('xlink:href'))).filter(Boolean)
        const pictures=[...new Set(names)].map(path=>items.find(x=>x.file===path&&accepted.has(String(x.mime||'').toLowerCase()))).filter(Boolean)
        if(pictures.length===1)candidates.push(pictures[0])
      }catch{/* no readable, explicitly identified cover */}
    }
    for(const item of candidates.filter((x,i,a)=>a.findIndex(y=>y.file===x.file)===i)){
      if(!z.entries.has(item.file))continue
      try{
        const raw=await z.readBytes(item.file),info=rasterInfo(raw)
        if(!info)continue
        const mime=String(item.mime||'').toLowerCase().replace('image/jpg','image/jpeg')
        if(info.mime!==mime)continue
        return {blob:new Blob([raw],{type:info.mime}),info}
      }catch{/* invalid or protected cover: try another explicit metadata candidate */}
    }
    return null
  }
  const abort=signal=>{if(signal?.aborted)throw Error('Cover loading cancelled.')}
  function scaled(w,h){const scale=Math.min(1,THUMB/w,THUMB/h);return {width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale))}}
  function encode(canvas){return new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.91))}
  async function thumbnail(source,signal){
    abort(signal)
    const {width,height}=scaled(source.info.width,source.info.height)
    let bitmap,url,image,canvas
    try{
      if(typeof createImageBitmap==='function'){
        bitmap=await createImageBitmap(source.blob,{resizeWidth:width,resizeHeight:height,resizeQuality:'high'});abort(signal);image=bitmap
      }else{
        url=URL.createObjectURL(source.blob);image=new Image();image.src=url;await image.decode();abort(signal)
      }
      canvas=document.createElement('canvas');canvas.width=width;canvas.height=height
      // Fit even an orientation-tagged photo instead of distorting its proportions.
      const iw=image.width||image.naturalWidth,ih=image.height||image.naturalHeight
      if(!iw||!ih)return null
      const s=Math.min(width/iw,height/ih),dw=iw*s,dh=ih*s
      canvas.getContext('2d').drawImage(image,(width-dw)/2,(height-dh)/2,dw,dh)
      const out=await encode(canvas);abort(signal);return out
    }finally{bitmap?.close();if(url)URL.revokeObjectURL(url);if(canvas)canvas.width=canvas.height=0}
  }
  let pdfLib
  async function pdfCover(blob,signal){
    if(blob.size>MAX_PDF)return null
    abort(signal)
    pdfLib=pdfLib||import('./vendor/pdf/pdf.min.mjs').catch(e=>{pdfLib=null;throw e})
    const lib=await pdfLib
    abort(signal)
    const local=x=>new URL(x,document.baseURI).href
    lib.GlobalWorkerOptions.workerSrc=local('vendor/pdf/pdf.worker.min.mjs')
    const task=lib.getDocument({data:new Uint8Array(await blob.arrayBuffer()),isEvalSupported:false,disableFontFace:true,enableXfa:false,stopAtErrors:true,useSystemFonts:true,cMapUrl:local('vendor/pdf/cmaps/'),cMapPacked:true,standardFontDataUrl:local('vendor/pdf/standard_fonts/'),wasmUrl:local('vendor/pdf/wasm/'),maxImageSize:MAX_PIXELS})
    const stop=()=>task.destroy().catch(()=>{})
    signal?.addEventListener('abort',stop,{once:true});if(signal?.aborted)stop()
    let canvas,page,painting,timer
    try{
      const doc=await task.promise;abort(signal)
      page=await doc.getPage(1)
      const original=page.getViewport({scale:1})
      if(!(original.width>0&&original.height>0&&Number.isFinite(original.width)&&Number.isFinite(original.height)))return null
      const scale=Math.min(THUMB/original.width,THUMB/original.height)
      const view=page.getViewport({scale})
      canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.ceil(view.width));canvas.height=Math.max(1,Math.ceil(view.height))
      painting=page.render({canvasContext:canvas.getContext('2d'),viewport:view})
      timer=setTimeout(()=>painting.cancel(),12000);await painting.promise;abort(signal)
      const result=await encode(canvas);abort(signal);return result
    }finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);try{page?.cleanup()}catch{}if(canvas)canvas.width=canvas.height=0;await task.destroy().catch(()=>{})}
  }
  const cache=new Map(),pending=new Map();let cacheBytes=0,active=null
  function key(m){return [m.id,m.fingerprint||'',m.filename||'',m.bytes||0].join('\u0000')}
  function remember(k,value){
    if(cache.has(k))cacheBytes-=cache.get(k)?.blob?.size||0
    cache.delete(k);cache.set(k,value);cacheBytes+=value?.blob?.size||0
    while(cache.size>40||cacheBytes>12*MiB){const first=cache.keys().next().value;cacheBytes-=cache.get(first)?.blob?.size||0;cache.delete(first)}
  }
  async function loadCover(m,k,signal){
    let result=null
    try{
      abort(signal);const blob=await Shelf.file(m.id);abort(signal)
      if(!blob)return null
      const isPDF=/\.pdf$/i.test(m.filename||'')||m.mime==='application/pdf'
      if(isPDF){
        const thumb=await pdfCover(blob,signal);if(thumb)result={kind:'pdf',blob:thumb}
      }else{
        const real=await epubCover(blob);abort(signal)
        if(real){const thumb=await thumbnail(real,signal);if(thumb)result={kind:'epub',blob:thumb}}
      }
    }catch{if(signal.aborted)return null}
    if(!signal.aborted)remember(k,result)
    return result
  }
  async function cover(m,signal){
    const k=key(m)
    if(cache.has(k)){const c=cache.get(k);remember(k,c);return c}
    let job=pending.get(k)
    if(job?.controller.signal.aborted){await job.promise;if(signal.aborted)return null;job=pending.get(k)}
    if(!job){
      const controller=new AbortController()
      job={controller,promise:null};pending.set(k,job)
      job.promise=loadCover(m,k,controller.signal).finally(()=>{if(pending.get(k)===job)pending.delete(k)})
    }
    return job.promise
  }
  function release(keep=new Set()){
    for(const [k,job] of pending)if(!keep.has(k))job.controller.abort()
    const old=active;active=null;if(!old)return
    old.controller.abort();old.observer?.disconnect()
    for(const {url,node,img} of old.urls){img.remove();if(node.isConnected){node.classList.remove('has-book-cover');node.closest('.shelf-volume,.reader-book')?.classList.remove('has-book-cover');delete node.dataset.bookCoverKind;node.removeAttribute('title')}URL.revokeObjectURL(url)}
    old.urls.clear()
  }
  function clear(){release()}
  function refresh(container,materials){
    if(!container){clear();return}
    const items=new Map((materials||[]).filter(eligible).map(m=>[String(m.id),m]))
    const nodes=Array.from(container.querySelectorAll('[data-book-cover-id]')).filter(n=>items.has(n.dataset.bookCoverId))
    release(new Set(nodes.map(n=>key(items.get(n.dataset.bookCoverId)))))
    if(!nodes.length)return
    const state={controller:new AbortController(),observer:null,urls:new Set(),queue:[],working:false};active=state
    const {signal}=state.controller
    async function pump(){
      if(state.working)return
      state.working=true
      try{while(active===state&&!signal.aborted&&state.queue.length){
        const node=state.queue.shift();if(!node.isConnected)continue
        const result=await cover(items.get(node.dataset.bookCoverId),signal)
        if(!result||active!==state||signal.aborted||!node.isConnected)continue
        const url=URL.createObjectURL(result.blob),img=document.createElement('img')
        img.className='library-cover-image';img.alt='';img.decoding='async';img.src=url
        const label=result.kind==='pdf'?'PDF first page preview':'Original EPUB cover'
        node.dataset.bookCoverKind=result.kind;node.title=label
        node.append(img);node.classList.add('has-book-cover');node.closest('.shelf-volume,.reader-book')?.classList.add('has-book-cover')
        state.urls.add({url,node,img})
      }}finally{state.working=false}
    }
    if(typeof IntersectionObserver==='function'){
      state.observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){state.observer.unobserve(e.target);state.queue.push(e.target)}pump()},{rootMargin:'180px 0px'})
      nodes.forEach(n=>state.observer.observe(n))
    }else{state.queue.push(...nodes);pump()}
  }
  if(typeof window!=='undefined')window.addEventListener('pagehide',clear)
  return {eligible,rasterInfo,chooseCover,epubCover,scaled,refresh,clear}
})()
if(typeof module!=='undefined')module.exports=DayleafCovers
