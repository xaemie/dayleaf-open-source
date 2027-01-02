'use strict'
// A local-only, text reading room. Never inject an imported document's markup,
// visit remote resource links, decrypt DRM or run imported scripts.
const DayleafReader=(()=>{
  const MiB=1024*1024,decoder=new TextDecoder('utf-8'),MAX_ENTRY=4*MiB,MAX_BOOK=128*MiB
  const trim=x=>String(x??'').trim()
  function path(base,href){
    let part
    try{part=decodeURIComponent(String(href||'').split(/[?#]/)[0])}catch{return ''}
    if(!part||part.startsWith('/')||part.includes('\\')||/[:\x00-\x1f]/.test(part))return ''
    const bits=base?base.split('/').slice(0,-1):[]
    for(const p of part.split('/')){
      if(!p||p==='.')continue
      if(p==='..'){if(!bits.length)return '';bits.pop()}
      else bits.push(p)
    }
    return bits.join('/')
  }
  async function archive(blob){
    if(!(blob instanceof Blob)||blob.size<22||blob.size>MAX_BOOK)throw Error('Choose an EPUB smaller than 128 MB.')
    const tailOffset=Math.max(0,blob.size-65557),tail=new DataView(await blob.slice(tailOffset).arrayBuffer())
    let e=-1
    for(let i=tail.byteLength-22;i>=0;i--)if(tail.getUint32(i,true)===0x06054b50&&i+22+tail.getUint16(i+20,true)===tail.byteLength){e=i;break}
    if(e<0)throw Error('EPUB archive directory missing.')
    const count=tail.getUint16(e+10,true),size=tail.getUint32(e+12,true),offset=tail.getUint32(e+16,true)
    if(tail.getUint16(e+4,true)||tail.getUint16(e+6,true)||tail.getUint16(e+8,true)!==count||count>5000||size>8*MiB||offset+size>tailOffset+e)throw Error('Unsupported EPUB archive layout.')
    const raw=new Uint8Array(await blob.slice(offset,offset+size).arrayBuffer()),v=new DataView(raw.buffer),entries=new Map()
    let pos=0
    for(let i=0;i<count;i++){
      if(pos+46>v.byteLength||v.getUint32(pos,true)!==0x02014b50)throw Error('Invalid EPUB directory entry.')
      const flags=v.getUint16(pos+8,true),method=v.getUint16(pos+10,true),compressed=v.getUint32(pos+20,true),length=v.getUint32(pos+24,true),nl=v.getUint16(pos+28,true),el=v.getUint16(pos+30,true),cl=v.getUint16(pos+32,true),local=v.getUint32(pos+42,true)
      if(pos+46+nl+el+cl>v.byteLength||nl>1024)throw Error('Invalid EPUB filename.')
      const name=decoder.decode(raw.slice(pos+46,pos+46+nl))
      pos+=46+nl+el+cl
      if(name.endsWith('/'))continue
      if(!name||name.startsWith('/')||name.includes('\\')||name.split('/').some(x=>x==='..'||x==='.')||/[:\x00-\x1f]/.test(name)||entries.has(name))throw Error('Unsafe or duplicated EPUB filename.')
      entries.set(name,{flags,method,compressed,length,local})
    }
    async function readBytes(name){
      const x=entries.get(name)
      if(!x)throw Error('A referenced EPUB file is missing.')
      if(x.flags&1)throw Error('This EPUB content is protected; use a readable copy.')
      if(x.length>MAX_ENTRY||x.compressed>MAX_ENTRY+65536)throw Error('This section is larger than the 4 MB text limit.')
      if(x.local+30>offset)throw Error('Invalid EPUB entry.')
      const h=new DataView(await blob.slice(x.local,x.local+30).arrayBuffer())
      if(h.getUint32(0,true)!==0x04034b50||h.getUint16(8,true)!==x.method||(h.getUint16(6,true)&1))throw Error('Invalid EPUB entry header.')
      const start=x.local+30+h.getUint16(26,true)+h.getUint16(28,true)
      if(start+x.compressed>offset)throw Error('Incomplete EPUB entry.')
      const part=blob.slice(start,start+x.compressed)
      if(x.method===0){if(part.size!==x.length)throw Error('Incomplete EPUB text.');return new Uint8Array(await part.arrayBuffer())}
      if(x.method!==8||typeof DecompressionStream==='undefined')throw Error('This EPUB compression is unsupported on this device.')
      const stream=part.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),chunks=[]
      let total=0
      try{
        while(true){const {done,value}=await stream.read();if(done)break;total+=value.length;if(total>x.length||total>MAX_ENTRY)throw Error('Unsafe compressed text.');chunks.push(value)}
      }finally{await stream.cancel().catch(()=>{})}
      if(total!==x.length)throw Error('Incomplete EPUB text.')
      return new Uint8Array(await new Blob(chunks).arrayBuffer())
    }
    return {entries,readBytes,read:async name=>decoder.decode(await readBytes(name))}
  }
  function safeEntities(text){
    // Only the isolated entity token is parsed; no imported tag, attribute,
    // URL, script or whole document is ever inserted into the page.
    const core=new Set(['amp','lt','gt','quot','apos']),known={nbsp:160,copy:169,mdash:8212,ndash:8211,lsquo:8216,rsquo:8217,ldquo:8220,rdquo:8221,hellip:8230,middot:183,trade:8482,reg:174}
    let tokenDecoder
    return String(text).replace(/&([A-Za-z][A-Za-z0-9]{1,40});/g,(token,name)=>{
      if(core.has(name))return token
      if(Object.hasOwn(known,name))return '&#'+known[name]+';'
      if(typeof document!=='undefined'){
        tokenDecoder=tokenDecoder||document.createElement('textarea')
        tokenDecoder.innerHTML=token
        const decoded=tokenDecoder.value
        if(decoded!==token)return [...decoded].map(ch=>'&#'+ch.codePointAt(0)+';').join('')
      }
      return '&amp;'+name+';'
    })
  }
  function xml(text){
    if(/<!ENTITY\b|<!DOCTYPE\b[^>]*\[/i.test(text))throw Error('This document uses unsupported custom XML entities.')
    const normal=safeEntities(String(text).replace(/<!DOCTYPE\b[^>]*>/gi,''))
    const doc=new DOMParser().parseFromString(normal,'application/xml')
    if(doc.getElementsByTagName('parsererror').length)throw Error('This EPUB section has unreadable markup.')
    return doc
  }
  function elements(node,name){return Array.from(node.querySelectorAll?node.querySelectorAll('*'):node.getElementsByTagName('*')).filter(n=>n.localName===name)}
  function chapterDocument(text){
    try{return xml(text)}
    catch(error){
      if(typeof document==='undefined'||/<!ENTITY\b|<!DOCTYPE\b[^>]*\[/i.test(text))throw error
      // Real older EPUB files contain imperfect XHTML. A detached template's
      // inert document does not run scripts or load imported image/iframe
      // URLs; only textContent from its never-connected fragment is read.
      const template=document.createElement('template')
      template.innerHTML=String(text).replace(/<!DOCTYPE\b[^>]*>/gi,'')
      return template.content
    }
  }
  async function openEpub(blob){
    const z=await archive(blob)
    const container=xml(await z.read('META-INF/container.xml')),root=elements(container,'rootfile')[0]
    const opf=path('',root?.getAttribute('full-path'))
    if(!opf||!z.entries.has(opf))throw Error('EPUB package file missing.')
    const book=xml(await z.read(opf)),manifest=elements(book,'manifest')[0],spine=elements(book,'spine')[0]
    if(!manifest||!spine)throw Error('EPUB reading order missing.')
    const items=new Map(elements(manifest,'item').map(n=>[n.getAttribute('id'),{file:path(opf,n.getAttribute('href')),type:n.getAttribute('media-type'),properties:n.getAttribute('properties')||''}]))
    const refs=elements(spine,'itemref').filter(n=>n.getAttribute('linear')!=='no').map(n=>items.get(n.getAttribute('idref'))).filter(x=>x?.file&&z.entries.has(x.file)&&['application/xhtml+xml','text/html'].includes(x.type))
    if(!refs.length||refs.length>2000)throw Error('No supported reading sections or too many sections.')
    const chapters=refs.map((x,i)=>({key:x.file,title:'Section '+(i+1)}))
    const labels=new Map()
    const nav=[...items.values()].find(x=>x.properties.split(/\s+/).includes('nav'))
    if(nav?.file&&z.entries.has(nav.file))try{
      const doc=chapterDocument(await z.read(nav.file)),toc=elements(doc,'nav').find(n=>String(n.getAttribute('epub:type')||n.getAttribute('type')||'').split(/\s+/).includes('toc'))
      for(const a of elements(toc||doc,'a').slice(0,2000)){const file=path(nav.file,a.getAttribute('href')),label=trim(a.textContent).slice(0,500);if(file&&label&&!labels.has(file))labels.set(file,label)}
    }catch{}
    const ncx=items.get(spine.getAttribute('toc'))
    if(ncx?.file&&z.entries.has(ncx.file))try{
      const doc=xml(await z.read(ncx.file));for(const point of elements(doc,'navPoint').slice(0,2000)){const label=trim(elements(point,'navLabel')[0]?.textContent).slice(0,500),file=path(ncx.file,elements(point,'content')[0]?.getAttribute('src'));if(file&&label&&!labels.has(file))labels.set(file,label)}
    }catch{}
    for(const c of chapters)if(labels.has(c.key))c.title=labels.get(c.key)
    const rasterTypes=new Set(['image/png','image/jpeg','image/jpg','image/webp'])
    const rasterFiles=new Map([...items.values()].filter(x=>rasterTypes.has(x.type)&&x.file&&z.entries.has(x.file)).map(x=>[x.file,x.type]))
    async function chapter(index,{includeImages=true}={}){
      const ref=refs[index];if(!ref)throw Error('Section missing.')
      const doc=chapterDocument(await z.read(ref.file)),body=elements(doc,'body')[0]||doc
      if(!body)throw Error('EPUB reading text missing.')
      const documentTitle=trim(elements(doc,'title')[0]?.textContent)
      for(const tag of ['head','script','style','iframe','object','embed','svg','math','audio','video','form','nav','noscript','template','title','meta','link','base'])for(const element of elements(body,tag))element.remove()
      const headings=elements(body,'h1').concat(elements(body,'h2'),elements(body,'h3'))
      const title=trim(headings[0]?.textContent).slice(0,150)||documentTitle.slice(0,150)||chapters[index].title
      const blockNames=new Set(['h1','h2','h3','h4','h5','h6','p','li','blockquote','pre','figcaption','dt','dd','td','th'])
      const all=Array.from(body.querySelectorAll('*')).filter(el=>blockNames.has(el.localName)&&!Array.from(el.querySelectorAll('*')).some(child=>blockNames.has(child.localName)))
      const blocks=all.map(el=>trim(el.textContent).replace(/[\t\n\r ]+/g,' ')).filter(Boolean)
      const text=blocks.length?blocks.join('\n\n'):trim(body.textContent)
      const pages=pageText(text),illustrations=[]
      // Preserve text page boundaries and saved reading positions. Display only
      // bounded, declared original raster images alongside nearby text.
      if(includeImages&&pages.length&&typeof DayleafCovers!=='undefined'){
        let bytes=0;const seen=new Set()
        for(const img of elements(body,'img').slice(0,30)){
          if(illustrations.length>=6||bytes>=8*MiB)break
          const href=img.getAttribute('src'),file=path(ref.file,href),declared=rasterFiles.get(file)
          if(!declared||seen.has(file))continue
          seen.add(file)
          try{
            const raw=await z.readBytes(file),info=DayleafCovers.rasterInfo(raw)
            if(!info||info.mime!==(declared==='image/jpg'?'image/jpeg':declared)||bytes+raw.byteLength>8*MiB)continue
            const preceding=all.filter(el=>el.compareDocumentPosition(img)&4).pop()
            const anchor=trim(preceding?.textContent).replace(/[\t\n\r ]+/g,' ').slice(0,64)
            let page=anchor?pages.findIndex(p=>p.includes(anchor)):-1
            if(page<0)page=0
            bytes+=raw.byteLength
            illustrations.push({page,anchor,alt:trim(img.getAttribute('alt')).slice(0,300),blob:new Blob([raw],{type:info.mime})})
          }catch{}
        }
      }
      return {title,pages,illustrations}
    }
    return {mode:'epub',title:trim(elements(book,'title')[0]?.textContent).slice(0,150),chapters,chapter}
  }
  async function findReadable(book,start,direction=1,{signal,limit=book.mode==='pdf'?3:100,maxMs=12000}={}){
    let skipped=0,last=null;const deadline=Date.now()+maxMs
    const step=direction<0?-1:1,unreadable=book.unreadable||(book.unreadable=new Set())
    for(let i=start;i>=0&&i<book.chapters.length&&skipped<limit&&Date.now()<deadline;i+=step){
      if(signal?.aborted)throw Error('Reading cancelled.')
      if(unreadable.has(i)){skipped++;continue}
      try{
        const current=await book.chapter(i)
        if(signal?.aborted)throw Error('Reading cancelled.')
        if(current?.pages?.length&&(current.image||current.pages.some(text=>trim(text))))return {index:i,current,skipped}
        last=Error('Image-only or empty section.')
      }catch(e){if(signal?.aborted)throw e;last=e}
      unreadable.add(i);skipped++
    }
    return {index:-1,current:null,skipped,last}
  }
  let pdfLib
  async function openPdf(blob,{signal}={}){
    if(!(blob instanceof Blob)||blob.size>128*MiB)throw Error('Original PDF reading supports local files up to 128 MB. Download larger files to read them in a dedicated viewer.')
    pdfLib=pdfLib||import('./vendor/pdf/pdf.min.mjs').catch(e=>{pdfLib=null;throw e})
    const lib=await pdfLib,local=p=>new URL(p,document.baseURI).href
    if(signal?.aborted)throw Error('Reading cancelled.')
    lib.GlobalWorkerOptions.workerSrc=local('vendor/pdf/pdf.worker.min.mjs')
    const data=new Uint8Array(await blob.arrayBuffer());if(signal?.aborted)throw Error('Reading cancelled.')
    const task=lib.getDocument({data,isEvalSupported:false,disableFontFace:true,enableXfa:false,stopAtErrors:true,useSystemFonts:true,cMapUrl:local('vendor/pdf/cmaps/'),cMapPacked:true,standardFontDataUrl:local('vendor/pdf/standard_fonts/'),wasmUrl:local('vendor/pdf/wasm/'),maxImageSize:16000000})
    let closed=false
    const close=()=>{if(closed)return;closed=true;signal?.removeEventListener('abort',close);task.destroy().catch(()=>{})}
    signal?.addEventListener('abort',close,{once:true});if(signal?.aborted)close()
    const timer=setTimeout(close,15000)
    let doc
    try{doc=await task.promise;clearTimeout(timer);if(closed)throw Error('Reading cancelled.');if(!Number.isInteger(doc.numPages)||doc.numPages<1||doc.numPages>10000)throw Error('This PDF has too many pages for the in-app viewer.')}
    catch(e){clearTimeout(timer);close();throw e}
    const chapters=Array.from({length:doc.numPages},(_,i)=>({key:'pdf:'+(i+1),title:'PDF page '+(i+1)}))
    async function chapter(index){
      if(closed||signal?.aborted)throw Error('Reading cancelled.')
      let page,canvas,painting,kill,image=null,text=''
      const pageTimeout=setTimeout(close,20000)
      try{
        page=await doc.getPage(index+1)
        try{const content=await page.getTextContent();text=content.items.map(x=>(x.str||'')+(x.hasEOL?'\n':' ')).join('').trim()}catch{}
        const original=page.getViewport({scale:1})
        if(original.width>0&&original.height>0&&Number.isFinite(original.width)&&Number.isFinite(original.height)){
          const scale=Math.min(2.5,1400/original.width,1900/original.height)
          const view=page.getViewport({scale})
          canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.ceil(view.width));canvas.height=Math.max(1,Math.ceil(view.height))
          painting=page.render({canvasContext:canvas.getContext('2d'),viewport:view})
          kill=setTimeout(()=>painting.cancel(),15000);await painting.promise
          image=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.94))
        }
      }catch(e){if(!text)throw e}
      finally{clearTimeout(kill);clearTimeout(pageTimeout);try{page?.cleanup()}catch{}if(canvas)canvas.width=canvas.height=0}
      if(closed||signal?.aborted)throw Error('Reading cancelled.')
      if(!image&&!text)throw Error('This PDF page could not be displayed.')
      return {title:chapters[index].title,pages:[text],image}
    }
    async function searchText(index){if(closed||signal?.aborted)return '';let page,timer;try{page=await Promise.race([doc.getPage(index+1),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Could not search this PDF page.')),1500)})]);clearTimeout(timer);const result=await Promise.race([page.getTextContent(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Could not search this PDF page.')),1500)})]);return result.items.map(x=>(x.str||'')+(x.hasEOL?'\n':' ')).join('').trim()}catch{return ''}finally{clearTimeout(timer)}}
    return {mode:'pdf',chapters,chapter,searchText,close}
  }
  function pageText(text,limit=2200){
    const blocks=trim(text).replace(/\r\n?/g,'\n').split(/\n\s*\n/).filter(x=>x.trim())
    let page='',pages=[]
    for(let block of blocks){
      block=block.trim()
      while(block.length>limit){
        if(page){pages.push(page);page=''}
        let cut=block.lastIndexOf(' ',limit);if(cut<limit/2)cut=limit
        pages.push(block.slice(0,cut).trim());block=block.slice(cut).trim()
      }
      if(block){if(page&&page.length+block.length+2>limit){pages.push(page);page=''}page=page?page+'\n\n'+block:block}
    }
    if(page)pages.push(page)
    return pages
  }
  function textBook(parts){
    const chapters=[]
    for(const p of parts||[]){if(!trim(p.text))continue;chapters.push({key:String(chapters.length),title:trim(p.location).slice(0,150)||'Section '+(chapters.length+1),text:p.text})}
    if(!chapters.length)throw Error('No readable text yet. Open the material to add text or retry extraction.')
    return {mode:'text',chapters,chapter:async i=>({title:chapters[i]?.title,pages:pageText(chapters[i]?.text)})}
  }
  function position(saved,book){
    const place=saved?.mode===book.mode?saved:saved?.places?.[book.mode]
    const found=typeof place?.key==='string'?book.chapters.findIndex(c=>c.key===place.key):-1
    const index=found>=0?found:0,page=found>=0&&Number.isInteger(place.page)&&place.page>=0?place.page:0
    const font=place?.font??saved?.font
    return {index,page,font:[16,18,19,20,23,24,25,28].includes(font)?font:18}
  }
  const isEpub=m=>!!m?.file&&(/\.epub$/i.test(m.filename||'')||m.mime==='application/epub+zip')
  const isPdf=m=>!!m?.file&&(/\.pdf$/i.test(m.filename||'')||m.mime==='application/pdf')
  return {archive,path,xml,elements,safeEntities,chapterDocument,openEpub,openPdf,findReadable,pageText,textBook,position,isEpub,isPdf}
})()
if(typeof module!=='undefined')module.exports=DayleafReader

// The app's existing IndexedDB shelf remains the sole authority for materials,
// notes and reading positions. No URLs from files are rendered or opened.
if(typeof actions!=='undefined'){
  let reading=null,seq=0,openingController=null,openingBook=null,readerImageURL=null,readerImageBlob=null,readerIllustrationURLs=[]
  const localDocument=m=>!!m?.file&&/\.(txt|md|csv|docx|odt|pptx)$/i.test(m.filename||'')
  const canRead=m=>DayleafReader.isEpub(m)||DayleafReader.isPdf(m)||localDocument(m)||Materials.passages(m).some(p=>String(p.text||'').trim())
  function discardReader(){if(typeof DayleafReadingExperience!=='undefined')DayleafReadingExperience.dispose();seq++;openingController?.abort();openingController=null;openingBook?.close?.();reading?.book?.close?.();openingBook=reading=null;if(readerImageURL)URL.revokeObjectURL(readerImageURL);readerImageURL=readerImageBlob=null;for(const u of readerIllustrationURLs)URL.revokeObjectURL(u);readerIllustrationURLs=[]}
  modal.addEventListener('close',()=>{if(!modal.open)discardReader()})
  const readerState=m=>m?.readerState&&typeof m.readerState==='object'?m.readerState:{}
  const noteRows=m=>Array.isArray(readerState(m).notes)?readerState(m).notes.filter(n=>n&&typeof n.text==='string'&&n.text.trim()&&n.text.length<=1000&&typeof n.key==='string'&&Number.isInteger(n.page)&&n.page>=0).slice(0,100):[]
  globalThis.readerEligible=canRead
  globalThis.readerRoomRows=function(q){
    const eligible=data.materials.filter(canRead),filtered=eligible.filter(m=>[m.title,m.filename,m.author,m.subject,typeof DayleafBookMetadata!=='undefined'?DayleafBookMetadata.searchText(m):''].join(' ').toLowerCase().includes(String(q||'').toLowerCase().trim()))
    const count=$('#library-result-count');if(count)count.textContent=plural(filtered.length,'document')
    filtered.sort((a,b)=>String(readerState(b).updatedAt||'').localeCompare(String(readerState(a).updatedAt||'')))
    return '<div class="glossy-reading-room"><section class="glossy-reading-list">'+(filtered.length?'<div class="reader-shelf">'+filtered.map(m=>{
      const state=readerState(m),ready=typeof state.key==='string',place=glossyReadingPlace(m)
      return '<article class="reader-book january-reading-book"><button type="button" class="january-reader-open" data-act="openReader" data-id="'+esc(m.id)+'"'+bookShelfAccessAttrs(m,ready?'Continue reading ':'Read ')+'>'+(canHaveBookCover(m)?glossyCover(m,'reader-book-art'):'<span class="reader-book-art">'+I('book',26)+'</span>')+'<div class="reader-book-copy"><h3 class="reader-book-title"'+bookTitleAttrs(m)+'>'+esc(bookDisplayTitle(m))+'</h3><p>'+esc(place.label)+'</p>'+(canHaveBookCover(m)?'<p class="reader-book-authors"'+bookAuthorAttrs(m)+'>'+esc(bookDisplayAuthor(m))+'</p>':'')+'</div>'+I('right',18)+'</button>'+button('source','Details','','text','data-id="'+esc(m.id)+'"'+bookShelfAccessAttrs(m,'Details for '))+'</article>'
    }).join('')+'</div>':emptyState(q?'No matching documents':'Your reading room',q?'Try a different title.':'Add an EPUB, PDF, Word document or a note. Read it here whenever you want.',button('add','Add source','plus','primary')))+foot(button('glossyReaderBookmarks','View bookmarks','book','text'))+'</section>'+glossyLibraryArt('read')+'</div>'

  }
  async function persist(r,extra={}){
    if(r.demo)return
    await update(d=>{
      const m=d.materials.find(n=>n.id===r.id);if(!m)throw Error('This material is no longer available.')
      const old=readerState(m),place={key:r.book.chapters[r.index].key,page:r.page,font:r.font},places={...(old.places||{})}
      if(old.mode&&typeof old.key==='string')places[old.mode]={key:old.key,page:old.page,font:old.font}
      places[r.book.mode]=place
      m.readerState={...old,...place,mode:r.book.mode,places,sectionIndex:r.index,sectionCount:r.book.chapters.length,chapterTitle:String(r.current.title||'').slice(0,300),sectionPageCount:r.current.pages.length,updatedAt:new Date().toISOString(),...extra}
    })
  }
  function paint(r,focus=false){
    if(reading!==r||!modal.open||!$('#reader-content'))return
    $('#reader-section').textContent=r.current.title
    $('#reader-section').hidden=String(r.current.title||'').trim().toLowerCase()===String(r.displayTitle||'').trim().toLowerCase()
    $('#reader-location').textContent=r.book.mode==='pdf'?'PDF page '+(r.index+1)+' of '+r.book.chapters.length:'Section '+(r.index+1)+' of '+r.book.chapters.length+' · Page '+(r.page+1)+' of '+r.current.pages.length
    const article=$('#reader-content');for(const u of readerIllustrationURLs)URL.revokeObjectURL(u);readerIllustrationURLs=[];article.replaceChildren()
    article.style.setProperty('--reader-font',r.font+'px')
    const text=String(r.current.pages[r.page]||'')
    const formatNote=$('.reader-format-note')
    if(r.book.mode==='pdf'&&formatNote)formatNote.textContent=r.current.image?'Original PDF page displayed locally. Use Zoom in or the selectable text when available.':'This PDF page could not be drawn. Showing its available extracted text instead.'
    if(r.current.image){
      if(readerImageBlob!==r.current.image){if(readerImageURL)URL.revokeObjectURL(readerImageURL);readerImageBlob=r.current.image;readerImageURL=URL.createObjectURL(readerImageBlob)}
      const frame=document.createElement('div'),img=document.createElement('img')
      frame.className='reader-pdf-frame';img.className='reader-pdf-page';img.alt='Original '+r.current.title;img.src=readerImageURL;frame.append(img);article.append(frame)
      const zoom=document.createElement('button');zoom.type='button';zoom.className='btn outline reader-pdf-zoom';zoom.textContent='Zoom in';zoom.onclick=()=>{const full=frame.classList.toggle('zoomed');zoom.textContent=full?'Fit page':'Zoom in'};article.append(zoom)
      if(text){const details=document.createElement('details'),summary=document.createElement('summary'),p=document.createElement('p');details.className='reader-pdf-transcript';summary.textContent='Selectable page text';p.textContent=text;details.append(summary,p);article.append(details)}
    }else{
      if(readerImageURL)URL.revokeObjectURL(readerImageURL);readerImageURL=readerImageBlob=null
      const images=(r.current.illustrations||[]).filter(x=>x.page===r.page),done=new Set()
      function showPicture(x){const url=URL.createObjectURL(x.blob);readerIllustrationURLs.push(url);const figure=document.createElement('figure'),img=document.createElement('img');figure.className='reader-illustration';img.src=url;img.alt=x.alt||'Original book illustration';figure.append(img);article.append(figure);done.add(x)}
      let firstParagraph=true;for(const para of text.split(/\n\s*\n/)){if(!para.trim())continue;const duplicateHeading=firstParagraph&&r.page===0&&!$('#reader-section').hidden&&para.trim().replace(/\s+/g,' ')===String(r.current.title||'').trim().replace(/\s+/g,' ');firstParagraph=false;if(!duplicateHeading){const p=document.createElement('p');p.textContent=para;article.append(p)}for(const x of images)if(!done.has(x)&&x.anchor&&para.includes(x.anchor))showPicture(x)}
      for(const x of images)if(!done.has(x))showPicture(x)
    }
    const select=$('#reader-section-select');if(select) {select.value=String(r.index);const option=select.options?.[r.index];if(option)option.textContent=r.current.title;for(const i of r.book.unreadable||[])if(select.options[i])select.options[i].disabled=true}
    $('#reader-font').value=String(r.font)
    $('#reader-prev').disabled=r.busy||(r.page===0&&!r.book.chapters.some((_,i)=>i<r.index&&!r.book.unreadable?.has(i)))
    $('#reader-next').disabled=r.busy||(r.page===r.current.pages.length-1&&!r.book.chapters.some((_,i)=>i>r.index&&!r.book.unreadable?.has(i)))
    $('#reader-section-select').disabled=r.busy;$('#reader-font').disabled=r.busy
    $('#reader-note').value=noteRows(material(r.id)).find(n=>n.key===r.book.chapters[r.index].key&&n.page===r.page)?.text||''
    $('#reader-save-note').disabled=r.busy||r.demo
    $('#reader-page').value=String((r.book.mode==='pdf'?r.index:r.page)+1);$('#reader-page').max=String(r.book.mode==='pdf'?r.book.chapters.length:r.current.pages.length);$('#reader-page').disabled=r.busy
    if(typeof DayleafReadingExperience!=='undefined')DayleafReadingExperience.update(r)
    if(focus){article.focus({preventScroll:true});if(!modal.classList.contains('reader-immersive'))article.scrollIntoView({block:'nearest',behavior:'instant'})}
  }
  async function move(r,index,page){
    if(!r||r.busy||reading!==r||!Number.isInteger(index)||!Number.isInteger(page)||index<0||index>=r.book.chapters.length||page< -1)return
    if($('#reader-note')?.value.trim()!==(noteRows(material(r.id)).find(n=>n.key===r.book.chapters[r.index].key&&n.page===r.page)?.text||'').trim()&&!r.demo){toast('Save or clear your note before turning the page.');const select=$('#reader-section-select');if(select) {select.value=String(r.index);const option=select.options?.[r.index];if(option)option.textContent=r.current.title};$('#reader-page').value=String((r.book.mode==='pdf'?r.index:r.page)+1);return}
    r.busy=true;if($('#reader-status'))$('#reader-status').textContent='Saving your reading place…';paint(r)
    const previous={index:r.index,page:r.page,current:r.current}
    try{
      const result=index===r.index?{index,current:r.current,skipped:0}:await DayleafReader.findReadable(r.book,index,index<r.index?-1:1,{signal:r.signal})
      if(reading!==r||!modal.open||!$('#reader-content'))return
      if(!result.current){if($('#reader-status'))$('#reader-status').textContent='No more readable pages in this direction. Choose another section or download the original.';return}
      const current=result.current;r.index=result.index;r.current=current;r.page=Math.min(current.pages.length-1,Math.max(0,page===-1?current.pages.length-1:page))
      await persist(r)
      if($('#reader-status'))$('#reader-status').textContent=r.demo?'Example reading only':(result.skipped?'Skipped '+result.skipped+' empty or unreadable section(s). ':'')+'Your place is saved on this device.'
    }catch(e){Object.assign(r,previous);if(reading===r&&modal.open&&$('#reader-content')){if($('#reader-status'))$('#reader-status').textContent='Could not save this reading place.';fail(e)}}
    finally{r.busy=false;paint(r,true)}
  }
  function readerRecovery(m,message){
    const id=esc(m.id)
    discardReader()
    show(bookDisplayTitle(m),hint(esc(message))+
      '<p class="hint">Your original file and existing notes are unchanged. Try another readable copy, or open the original in your own reading app if it is available.</p>'+foot(m.file?button('downloadFile','Download original','download','primary','data-id="'+id+'"'):'',button('source','Material details','book','outline','data-id="'+id+'"'),button('add','Add another copy','plus','outline'),button('close','Done')),null,true)
  }
  async function open(id,requested=''){
    const m=material(id);if(!m)return
    discardReader()
    const controller=new AbortController(),signal=controller.signal;openingController=controller
    const token=++seq
    show(bookDisplayTitle(m),hint('Opening your document on this device…')+'<p id="reader-loading" role="status">Preparing the reading room.</p>'+foot(button('close','Close')),null,true)
    let book,modeNote='',originalIssue='',parts=Materials.passages(m)
    const stillOpen=()=>token===seq&&!!$('#reader-loading')&&modal.open&&!signal.aborted
    const old=readerState(m)
    // Respect a previously chosen text mode; other PDF readers default to
    // actual original pages, even when no extractable text exists.
    if(DayleafReader.isEpub(m)&&requested!=='text'){
      try{const blob=await S.file(id);if(!blob)throw Error('Original EPUB not found on this device.');book=await DayleafReader.openEpub(blob)}
      catch(e){originalIssue=String(e.message||'EPUB not readable');modeNote='EPUB layout could not be opened. Showing previously extracted text instead.'}
    }else if(DayleafReader.isPdf(m)&&requested!=='text'&&(requested==='pdf'||old.mode!=='text'||!parts.length)){
      try{const blob=await S.file(id);if(!blob)throw Error('Original PDF not found on this device.');book=await DayleafReader.openPdf(blob,{signal})}
      catch(e){originalIssue=String(e.message||'PDF cannot be displayed');modeNote='Original PDF pages could not be displayed. Showing available extracted text instead.'}
    }
    if(!stillOpen()){book?.close?.();return}
    openingBook=book
    if(!book&&localDocument(m)&&!parts.length){
      // Existing imports may have skipped an extraction. Try the local
      // original now without overwriting the learner's saved passages.
      try{const blob=await S.file(id);if(blob){const file=new File([blob],m.filename||'document.txt',{type:blob.type||m.mime});const extracted=await Materials.extract(file,{signal,onProgress:message=>{if(stillOpen())$('#reader-loading').textContent=message}});parts=extracted.passages||[];modeNote='Text read locally from the original document.'}}
      catch(e){originalIssue=String(e.message||'No local text available')}
    }
    if(!stillOpen()){book?.close?.();return}
    if(!book){
      try{book=DayleafReader.textBook(parts)}
      catch{readerRecovery(m,originalIssue||'This document does not have readable text saved yet.');return}
    }
    openingBook=book
    let saved=DayleafReader.position(old,book),found=await DayleafReader.findReadable(book,saved.index,1,{signal}).catch(()=>({index:-1,current:null}))
    if(stillOpen()&&!found.current&&saved.index>0)found=await DayleafReader.findReadable(book,saved.index-1,-1,{signal}).catch(()=>({index:-1,current:null}))
    if(!stillOpen()){book?.close?.();return}
    if(!found.current&&book.mode!=='text'){
      book.close?.()
      try{book=DayleafReader.textBook(parts);openingBook=book;saved=DayleafReader.position(old,book);found=await DayleafReader.findReadable(book,saved.index,1,{signal});modeNote='The original could not show a readable section. Showing available extracted text.'}
      catch{}
    }
    if(!stillOpen()){book?.close?.();return}
    if(!found.current){readerRecovery(m,originalIssue||'This document has no readable page that Dayleaf can display.');return}
    const current=found.current,page=found.index===saved.index?Math.min(saved.page,current.pages.length-1):0
    const savedPlace=old?.mode===book.mode?old:old?.places?.[book.mode];if(![16,18,19,20,23,24,25,28].includes(savedPlace?.font??old?.font))saved.font=matchMedia('(max-width:650px)').matches?19:25
    const r={...saved,displayTitle:bookDisplayTitle(m),returnLabel:tab==='library'?'Library':'Back',index:found.index,id,book,current,page,demo:!!m.demo,busy:false,signal,initialSkipped:found.skipped||0};reading=r;openingBook=null
    show(bookDisplayTitle(m),'<section class="reader-room">'+(canHaveBookCover(m)?'<p class="reader-book-byline">'+esc(bookDisplayAuthor(m))+'</p>':'')+'<div class="reader-toolbar"><label>Section<select id="reader-section-select">'+book.chapters.map((c,i)=>'<option value="'+i+'">'+esc(c.title)+'</option>').join('')+'</select></label><label>Text size<select id="reader-font">'+[16,18,19,20,23,24,25,28].map(n=>'<option value="'+n+'">'+n+' px</option>').join('')+'</select></label></div><p id="reader-location" aria-live="polite"></p><div class="reader-paper"><h3 id="reader-section"></h3><article id="reader-content" tabindex="0" aria-label="Reading text"></article></div><div class="reader-pagination">'+button('readerPrev','Previous page','left','outline','id="reader-prev"')+'<label>Page<input id="reader-page" type="number" min="1" step="1"></label>'+button('readerNext','Next page','right','primary','id="reader-next"')+'</div><p class="reader-format-note hint">'+esc(modeNote|| (book.mode==='epub'?'EPUB text, in the book’s reading order. Image-only and unreadable sections are skipped. Supported original PNG, JPEG and WebP illustrations may accompany the reflowed text. Original complex layouts are not reproduced.':book.mode==='pdf'?'Original PDF page displayed locally. Use Zoom in or the selectable text when available.':'Text extracted previously. Some pages or layouts may be missing.'))+'</p><p id="reader-status" class="hint" role="status">Saving your reading place…</p><details class="reader-notes"><summary>My note for this page</summary><label>Write a note<textarea id="reader-note" maxlength="1000" rows="3" placeholder="What did you learn here?"></textarea></label>'+button('readerSaveNote','Save note','check','outline','id="reader-save-note"')+'<p class="hint">Clear and save to remove this note. Notes stay with your document.</p></details>'+foot(button('readerBack','Material details','book','text','data-id="'+esc(id)+'"'),m.file?button('downloadFile','Download original','download','text','data-id="'+esc(id)+'"'):'',DayleafReader.isPdf(m)&&book.mode!=='pdf'?button('openReader','Read original PDF','book','outline','data-id="'+esc(id)+'" data-mode="pdf"'):DayleafReader.isPdf(m)&&book.mode==='pdf'&&parts.length?button('openReader','Read extracted text','','outline','data-id="'+esc(id)+'" data-mode="text"'):'',DayleafReader.isEpub(m)&&book.mode==='text'?button('openReader','Try original EPUB','book','outline','data-id="'+esc(id)+'" data-mode="epub"'):'',button('close','Done'))+'</section>',null,true)
    if(typeof DayleafReadingExperience!=='undefined')DayleafReadingExperience.mount(r,{dialog:modal,state:()=>readerState(material(r.id)),persist,move,prev:()=>actions.readerPrev(),next:()=>actions.readerNext(),toast,fail})
    $('#reader-section-select').onchange=e=>move(r,Number(e.target.value),0)
    $('#reader-page').onchange=e=>{const n=e.target.valueAsNumber,pdf=r.book.mode==='pdf',max=pdf?r.book.chapters.length:r.current.pages.length;if(!Number.isInteger(n)||n<1||n>max){e.target.value=String((pdf?r.index:r.page)+1);return}if(pdf)move(r,n-1,0);else move(r,r.index,n-1)}
    $('#reader-font').onchange=async e=>{const font=Number(e.target.value);if(![16,18,19,20,23,24,25,28].includes(font)||r.busy)return;r.font=font;$('#reader-content').style.setProperty('--reader-font',font+'px');try{await persist(r)}catch(error){fail(error)}}
    r.busy=true;paint(r)
    try{await persist(r);if($('#reader-status'))$('#reader-status').textContent=r.demo?'Example reading only':(r.initialSkipped?'Skipped '+r.initialSkipped+' empty or unreadable section(s). ':'')+'Your place is saved on this device.'}catch(e){if(reading===r&&$('#reader-content')){if($('#reader-status'))$('#reader-status').textContent='Could not save this reading place.';fail(e)}}finally{r.busy=false;paint(r)}
  }
  globalThis.openReader=open
  Object.assign(actions,{
    openReader:b=>open(b.dataset.id,b.dataset.mode),
    glossyReaderBookmarks:()=>{
      const entries=data.materials.flatMap(m=>(Array.isArray(readerState(m).bookmarks)?readerState(m).bookmarks:[]).map(mark=>({m,mark})))
      show('My bookmarks',glossyLibraryScene('Reading room','My <i>bookmarks.</i>',(entries.length?'<div class="glossy-lib-lines">'+entries.map(({m,mark})=>'<div class="glossy-lib-line">'+I('book',22)+'<span><strong>'+esc(bookDisplayTitle(m))+'</strong><small>'+esc(mark.title||'Saved reading page')+' · Page '+(Math.max(0,Number(mark.page)||0)+1)+'</small></span>'+button('glossyReaderOpenBookmark','Open','','text','data-id="'+esc(m.id)+'" data-key="'+esc(mark.key)+'" data-mode="'+esc(mark.mode)+'" data-page="'+(Math.max(0,Number(mark.page)||0))+'"')+'</div>').join('')+'</div>':hint('No bookmarks yet. Open a book and tap the bookmark icon to save a reading place.'))+foot(button('close','Back to reading room','','text')),'read'),null,true)
    },
    glossyReaderOpenBookmark:async b=>{const {id,mode,key,page}=b.dataset;await open(id,mode);const r=reading;if(r&&r.id===id&&r.book.mode===mode){const index=r.book.chapters.findIndex(c=>c.key===key);if(index>=0)await move(r,index,Math.max(0,Number(page)||0))}},

    readerBack:b=>{discardReader();return viewMaterial(b.dataset.id)},
    readerPrev:()=>{const r=reading;if(r)return r.page>0?move(r,r.index,r.page-1):move(r,r.index-1,-1)},
    readerNext:()=>{const r=reading;if(r)return r.page<r.current.pages.length-1?move(r,r.index,r.page+1):move(r,r.index+1,0)},
    readerSaveNote:async()=>{
      const r=reading;if(!r||r.demo||r.busy)return
      const key=r.book.chapters[r.index].key,notes=noteRows(material(r.id)).filter(n=>!(n.key===key&&n.page===r.page)),text=$('#reader-note').value.trim().slice(0,1000)
      if(text&&notes.length>=100)throw Error('You have 100 notes for this document. Remove one first.')
      if(text)notes.push({key,page:r.page,text})
      r.busy=true;for(const control of ['#reader-prev','#reader-next','#reader-section-select','#reader-font','#reader-save-note','#reader-page'])if($(control))$(control).disabled=true
      try{await persist(r,{notes});if(reading===r&&$('#reader-content'))toast('Reading note saved')}finally{r.busy=false;if(reading===r&&$('#reader-content')){const draft=$('#reader-note').value;paint(r);$('#reader-note').value=draft}}
    }
  })
}
