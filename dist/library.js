'use strict'
const acceptFiles='.pdf,.epub,.doc,.docx,.ppt,.pptx,.odt,.rtf,.txt,.md,.csv,.srt,.vtt,audio/*,video/*,image/png,image/jpeg,image/webp'
const fileMeta=f=>({file:true,filename:f.name.slice(0,300),mime:f.type,bytes:f.size})
function fileKind(file){
  if(file.type.startsWith('video/')||/\.(mp4|avi|mkv|m4v|mov|webm)$/i.test(file.name))return 'video'
  if(file.type.startsWith('audio/')||/\.(wav|mp3|m4a|ogg|aac|flac)$/i.test(file.name))return 'audio'
  if(file.type.startsWith('image/')||/\.(png|jpe?g|webp|gif)$/i.test(file.name))return 'graphic'
  return /\.(pdf|epub)$/i.test(file.name)?'book':'note'
}
function kindOptions(kind) {
  return Object.entries(D.kinds).map(([id,v])=>`<option value="${id}" ${kind===id?'selected':''}>${v}</option>`).join('')
}

function glossyLibraryArt(asset='paper'){
  return ['paper','mic','cal','key'].includes(asset)?'<figure class="glossy-lib-art" aria-hidden="true"><div class="glossy-lib-sprite '+asset+'"><img src="green/glass.png" alt="" draggable="false"></div></figure>':'<figure class="glossy-lib-art glossy-person" aria-hidden="true"><img src="green/'+esc(asset)+'.png" alt="" draggable="false"></figure>'
}
function glossyLibraryScene(label,title,content,art='paper',className=''){
  return '<section class="glossy-lib-scene '+className+'"><div class="glossy-lib-copy"><p class="glossy-lib-eyebrow">'+esc(label)+'</p><h2>'+title+'</h2>'+content+'</div>'+glossyLibraryArt(art)+'</section>'
}
function glossyLibraryAdd(){
  const rows=[['files','Choose files','Add several files at once.','upload'],['note','Write or paste notes','Save text for a lesson.','edit'],['link','Add a link','Keep a page or video address.','link']]
  show('Add a source',glossyLibraryScene('Library','Add a <i>source.</i>', '<p>Bring in a book, your own notes or a recording.</p><div class="glossy-lib-lines">'+rows.map(([mode,title,detail,icon])=>'<button type="button" class="glossy-lib-line" data-act="addMode" data-mode="'+mode+'">'+I(icon,22)+'<span><strong>'+title+'</strong>'+(detail?'<small>'+detail+'</small>':'')+'</span>'+I('right',18)+'</button>').join('')+'</div>'+foot(button('close','Back to library','','text'))),null,true)
}
function glossyReadingPlace(m){
  const r=m.readerState||{}
  if(!r.key)return {label:'Start reading',percent:null}
  if(r.mode==='pdf'&&Number.isInteger(r.sectionIndex)&&r.sectionCount>0){
    const page=Math.min(r.sectionCount,r.sectionIndex+1)
    return {label:'Page '+page+' of '+r.sectionCount,percent:Math.min(100,Math.max(0,Math.round(page/r.sectionCount*100))),chapter:r.chapterTitle}
  }
  if(r.sectionCount>0&&Number.isInteger(r.sectionIndex)){
    const n=Math.max(0,Math.min(r.sectionCount,r.sectionIndex+1)),page=Math.max(1,(r.page||0)+1)
    return {label:'Section '+n+' of '+r.sectionCount+' · Page '+page,percent:null,chapter:r.chapterTitle}
  }
  return {label:'Return to your saved reading place',percent:null,chapter:r.chapterTitle}
}
function glossyCover(m,cls=''){
  return '<span class="book-cover-slot glossy-cover '+cls+'" data-cover-tone="'+coverTone(m)+'" aria-hidden="true" data-book-cover-id="'+esc(m.id)+'"><span class="glossy-cover-fallback"><strong'+bookTitleAttrs(m)+'>'+esc(bookDisplayTitle(m))+'</strong><small'+bookAuthorAttrs(m)+'>'+esc(bookDisplayAuthor(m))+'</small></span></span>'
}
function glossyImportReview(records,duplicates=[]){
  const ready=libraryReadable(records),missing=records.filter(m=>!ready.includes(m))
  const rows=(items,isReady)=>items.map(m=>'<div class="glossy-lib-line">'+I(m.kind==='audio'?'headphones':m.kind==='note'?'edit':'book',22)+'<span><strong>'+esc(m.filename||m.title)+'</strong><small>'+esc(isReady?plural(Materials.passages(m).length,'readable part'):libraryMaterialState(m).explanation)+'</small></span>'+(isReady?I('check',17):button('source','Open','','text','data-id="'+esc(m.id)+'"'))+'</div>').join('')
  show('Ready to study?',glossyLibraryScene('Import · '+plural(records.length,'file'),'Ready to <i>study?</i>',hint(plural(ready.length,'source')+' ready.'+(missing.length?' '+plural(missing.length,'source')+(missing.length===1?' needs':' need')+' readable text. Your original files were kept.':''))+(ready.length?'<div class="glossy-lib-lines">'+rows(ready,true)+'</div>':'')+(missing.length?'<h3>Needs attention</h3><div class="glossy-lib-lines">'+rows(missing,false)+'</div>':'')+(duplicates.length?hint(plural(duplicates.length,'duplicate')+' skipped; existing files were kept.'):'')+foot(missing.length&&['audio','video'].includes(missing[0].kind)?button('attachTranscript','Add transcript','edit','primary','data-id="'+esc(missing[0].id)+'"'):button('new','Plan a lesson','plus','primary','data-ids="'+records.map(r=>r.id).join(',')+'"'),button('close','Finish later','','text')),missing.some(m=>['audio','video'].includes(m.kind))?'mic':'paper'),null,true)
}
function addMaterial(mode='files',record=null) {
  const m=record||{},files=mode==='files'&&!record
  let queuedFiles=[],queueNotice=''
  const tabs=`<div class="segmented library-import-tabs" aria-label="Material format">${[['files','Files','upload'],['note','Note','edit'],['link','Link','link']].map(([key,name,ic])=>button('addMode',name,ic,'chip '+(mode===key?'active':''),'data-mode="'+key+'" aria-pressed="'+(mode===key)+'"')).join('')}</div>`
  const content='<div class="library-import">'+(record?'':`<aside class="gallery-import-intro"><p>${files?'Add books, notes and recordings. Your original files stay on this device.':mode==='link'?'Save a web address and the passage you want to study.':'Write a thought while it is fresh. You can use it in a lesson later.'}</p>${glossyLibraryArt('paper')}</aside>`+tabs)+
    (files?`<label class="drop library-drop" id="drop">${I('upload',24)}<strong>Choose files or drop them here</strong>
      <span>Books, notes, pictures, audio and video · Up to 100 files per batch</span>
      <input type="file" accept="${acceptFiles}" name="media" multiple aria-label="Choose files to add"></label>
      <section id="filequeue" class="filequeue" aria-label="Files ready to upload"><p class="hint" id="queue-summary" role="status" aria-live="polite">No files selected yet.</p><ul id="queue-list" class="queue-list"></ul></section>`:'')+
    `<div id="single"><div id="one-file-fields">${field('title',files?'Title (optional)':'Title',m.title,'maxlength="180" '+(files?'placeholder="Use the file name"':'required'))}
    <label>Material type<select name="kind">${kindOptions(m.kind||mode)}</select></label></div>
    ${mode==='link'?field('link','Website or YouTube link',m.link,'type="url" required placeholder="https://"'):''}
    ${mode==='note'||record?`<label>${m.file||mode==='link'?'Notes (optional)':'Your notes'}<textarea name="body" rows="6" maxlength="2000000" ${!m.file&&mode!=='link'?'required':''}>${esc(m.body)}</textarea></label>`:''}
    <details class="library-option"><summary>Organise later <small>Optional · Author, subject, folders, tags and focus</small></summary>
    <div class="library-option-body">${record&&canHaveBookCover(m)?`<div class="book-cover-edit"><label>Exact title on the book cover (optional)<textarea name="cover-title" rows="3" maxlength="200000" placeholder="Leave blank to use the original book metadata">${esc(m.bookCoverDetails?.title||'')}</textarea></label><label>Exact author names (one per line)<textarea name="cover-authors" rows="3" maxlength="200000" placeholder="Leave blank to use the original book metadata">${esc((m.bookCoverDetails?.authors||[]).join('\n'))}</textarea></label><p class="hint">Only fill these in if the original book details are missing or different from its cover.</p></div>`:''}<div class="form-grid library-metadata-grid">${field('author','Author (optional)',m.author,'maxlength="100"')}${field('subject','Subject or course',m.subject,'maxlength="100"')}${field('folder','Folder',m.folder,'maxlength="80"')}${field('collection','Collection',m.collection,'maxlength="80"')}${field('difficulty','Difficulty',m.difficulty,'maxlength="80"')}${field('tags','Tags, separated by commas',(m.tags||[]).join(', '),'maxlength="200"')}</div>
    ${field('focus','Focus for the lesson (optional)',m.focus,'maxlength="96" placeholder="e.g. Chapter 3 or the example at 04:20"')}</div></details></div>
    <p class="hint" id="filehint" hidden>Each file uses its own name and type. Optional organising details apply to all files. You can edit each later.</p>
    ${files?`<details class="library-option"><summary>Text extraction <small>Manual notes for scanned PDFs and pictures</small></summary><div class="library-option-body"><label class="choice"><input type="checkbox" name="recognise"> Read scanned PDF pages or pictures with English OCR (up to three pages; may be slow)</label>${hint('OCR reads visible English text on this device. Review its accuracy before using it.')}</div></details>`:''}
    <div id="extract-status" class="hint" role="status" aria-live="polite"></div>
    ${files?button('cancelExtract','Skip reading text','','text','hidden'):''}
    ${hint('Saved on this device. The original stays available. Dayleaf extracts readable text locally when possible.')}${files?hint('For recordings, attach a transcript later or add timestamped video notes.'):''}
    ${foot(afterMaterial?button('cancelMaterial','Back to my plan'):button('close','Cancel'),submit(record&&m.kind==='note'&&!m.file?'Save note':record?'Save changes':'Save to library','check'))}</div>`
  show(record&&m.kind==='note'&&!m.file?'Edit note':record?'Edit material':'Add a source',content,async fd=>{
    if(extractController)throw Error('An import is already running.');const media=files?[...queuedFiles]:[null],records=[],blobs=[],duplicates=[];
    if(files&&!media.length)throw Error('Choose one or more files that have content.')
    let unlock=()=>{}
    if(files){
      extractController=new AbortController()
      const controls=$$('#modal button, #form input, #form select, #form textarea').filter(x=>x.dataset.act!=='cancelExtract')
      const previous=controls.map(x=>x.disabled)
      controls.forEach(x=>x.disabled=true)
      const skip=$('[data-act=cancelExtract]');if(skip){skip.disabled=false;skip.hidden=false}
      const blockCancel=e=>e.preventDefault();modal.addEventListener('cancel',blockCancel)
      unlock=()=>{controls.forEach((x,i)=>x.disabled=previous[i]);if(skip){skip.disabled=true;skip.hidden=true}modal.removeEventListener('cancel',blockCancel)}
    }
    try{for(const [index,f] of media.entries()){
      if(files){const el=$('#extract-status');if(el)el.textContent='Saving '+(index+1)+' of '+media.length+' · '+f.name}
      const title=(media.length===1&&fd.get('title')?.trim())||f?.name.replace(/\.[^.]+$/,'').slice(0,180)||f?.name.slice(0,180)
      if(!title)throw Error('Give your material a title.')
      const link=mode==='link'?S.safeLink(fd.get('link').trim()):''
      if(mode==='link'&&!link) throw Error('Use a full http or https web link.')
      const body=fd.get('body')?.trim()||'';if(!record&&link&&data.materials.some(x=>x.link===link)){duplicates.push(title);continue}
      if(!body&&!m.file&&!link&&!f)throw Error('Write a note first.')
      const item={...m,id:m.id||D.id(),title,kind:media.length>1?fileKind(f):fd.get('kind'),link,body,focus:String(fd.get('focus')||'').trim(),author:fd.get('author')?.trim()||'',subject:fd.get('subject')?.trim()||'',folder:fd.get('folder')?.trim()||'',collection:fd.get('collection')?.trim()||'',difficulty:fd.get('difficulty')?.trim()||'',tags:(fd.get('tags')||'').split(',').map(t=>t.trim()).filter(Boolean),importedAt:m.importedAt||new Date().toISOString()}
      if(record&&canHaveBookCover(m)&&fd.has('cover-title')){
        const correctedTitle=String(fd.get('cover-title')||'').trim()
        const correctedAuthors=String(fd.get('cover-authors')||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
        if(correctedTitle||correctedAuthors.length)item.bookCoverDetails={title:correctedTitle,authors:correctedAuthors}
        else delete item.bookCoverDetails
      }
      if(f){
        const hash=await Materials.fingerprint(f)
        let isDuplicate=hash&&[...data.materials,...records].some(x=>x.fingerprint===hash)
        if(hash&&!isDuplicate){for(const old of data.materials.filter(x=>x.file&&x.bytes===f.size&&!x.fingerprint)){const original=await S.file(old.id);if(original&&await Materials.fingerprint(original)===hash){isDuplicate=true;break}}}
        if(isDuplicate){duplicates.push(f.name);continue}
        Object.assign(item,fileMeta(f),{fingerprint:hash})
        try{const r=await Materials.extract(f,{signal:extractController.signal,recognise:fd.has('recognise'),onProgress:t=>{const el=$('#extract-status');if(el)el.textContent='File '+(index+1)+' of '+media.length+' · '+t}});item.passages=r.passages;item.extraction=r.status;item.extractionMessage=r.message;if(r.metadata)item.mediaInfo=r.metadata;if(r.bookMetadata)item.bookMetadata=r.bookMetadata}catch{item.extraction='manual';item.extractionMessage='Extraction cancelled. Original kept; add notes later.'}
        if(typeof DayleafBookMetadata!=='undefined'&&DayleafBookMetadata.eligible(item)&&/\.epub$/i.test(f.name)&&!extractController.signal.aborted){
          const metadata=await DayleafBookMetadata.readFile(f,f.name,f.type,extractController.signal)
          if(metadata)item.bookMetadata=metadata
        }
        if(!item.tags.length)item.tags=Materials.suggest(item).tags
        blobs.push([item.id,f])
      }else if(body!==m.body){if(!m.file){item.passages=Materials.textPassages(body,'Note section');item.extraction=body?'extracted':'manual';}if(!item.tags.length)item.tags=Materials.suggest(item).tags}
      records.push(item)
    }
    if(!records.length){toast('Duplicate materials skipped; no new records.');return}
    await update(d=>{d.materials=[...records,...d.materials.filter(item=>item.id!==m.id)]},blobs)
    }finally{extractController=null;unlock()}
    hide()
    if(afterMaterial) {
      const resume=afterMaterial
      afterMaterial=null
      return resume(records.map(m=>m.id))
    }
    if(record)return viewMaterial(m.id)
    toast(plural(records.length,'material')+' saved'+(duplicates.length?' · '+duplicates.length+' duplicate files skipped':''))
    if(tab==='library'){libraryPage='sources';kind='all';search='';resetMaterialFilters();render()}
    if(files)glossyImportReview(records,duplicates)
    else if(!data.sessions.length)show('Saved to your library',hint('Plan your first lesson from '+(records.length===1?'“'+esc(records[0].title)+'”':'these materials')+'.')+foot(button('close','Done'),button('new','Plan a lesson','sparkle','primary','data-ids="'+records.map(r=>r.id).join(',')+'"')))
  })
  modal.classList.add('glossy-library-editor');
  if(record&&typeof document.createElement==='function'){
    const form=$('#form'),status=document.createElement('p');status.className='hint glossy-edit-status';status.setAttribute('role','status');status.textContent='Saved on this device';form.insertBefore(status,form.firstChild);
    let dirty=false;form.addEventListener('input',()=>{dirty=true;status.textContent='Unsaved changes'});
    const confirmDiscard=()=>{if(!dirty||!form.isConnected)return false;let notice=form.querySelector('.glossy-edit-warning');if(!notice){notice=document.createElement('div');notice.className='glossy-edit-warning';notice.setAttribute('role','alert');notice.innerHTML='<p>Leave without saving your changes?</p><div class="actions"><button type="button" class="btn primary" data-keep-editing>Keep editing</button><button type="button" class="btn text" data-discard-edit>Discard changes</button></div>';form.prepend(notice);notice.querySelector('[data-keep-editing]').onclick=()=>{notice.remove();form.querySelector('input,textarea')?.focus()};notice.querySelector('[data-discard-edit]').onclick=()=>{dirty=false;hide()}}
      notice.querySelector('[data-keep-editing]')?.focus();notice.scrollIntoView({block:'nearest'});return true
    };
    const editAbort=new AbortController();modal.addEventListener('close',()=>editAbort.abort(),{once:true});
    modal.addEventListener('cancel',e=>{if(confirmDiscard())e.preventDefault()},{signal:editAbort.signal});
    for(const close of [modal.querySelector('.dialog-head [data-act=close]'),form.querySelector('.actions button[data-act=close]')])close?.addEventListener('click',e=>{if(confirmDiscard()){e.preventDefault();e.stopImmediatePropagation()}},{capture:true})
  }
  if(files) {
    const fileInput=$('[name=media]'),drop=$('#drop'),list=$('#queue-list'),summary=$('#queue-summary')
    const skip=$('[data-act=cancelExtract]');if(skip){skip.disabled=true;skip.hidden=true}
    function renderQueue(){
      const all=queuedFiles, total=all.reduce((n,f)=>n+f.size,0)
      summary.textContent=(all.length?plural(all.length,'file')+' ready · '+bytes(total):'No files selected yet.')+(queueNotice?' · '+queueNotice:'')
      list.innerHTML=all.map((f,i)=>`<li class="queued-file"><span class="queued-title">${badge(fileKind(f)==='graphic'?'picture':fileKind(f),fileKind(f))}<span><strong>${esc(f.name)}</strong><small>${esc(D.kinds[fileKind(f)])} · ${bytes(f.size)}</small></span></span><button type="button" class="btn iconbtn queue-remove" data-queue-index="${i}" aria-label="Remove ${esc(f.name)} from upload">${I('close',17)}</button></li>`).join('')
      $('#one-file-fields').hidden=all.length>1
      $('#filehint').hidden=all.length<2
      if(all.length===1){$('[name=kind]').value=fileKind(all[0]);$('[name=title]').placeholder=all[0].name}
      else if(!all.length)$('[name=title]').placeholder='Use the file name'
      const save=$('#form button[type=submit]');if(save)save.disabled=!all.length
    }
    function append(items){
      if(extractController)return
      const result=Materials.fileQueue(queuedFiles,items)
      queuedFiles=result.files
      queueNotice=[result.empty.length?plural(result.empty.length,'empty file')+' skipped':'',result.overflow.length?plural(result.overflow.length,'extra file')+' not added (100 per batch)':''].filter(Boolean).join(' · ')
      renderQueue()
    }
    fileInput.onchange=()=>{append(fileInput.files);fileInput.value=''}
    list.onclick=e=>{const target=e.target.closest('[data-queue-index]');if(!target||extractController)return;queuedFiles.splice(Number(target.dataset.queueIndex),1);queueNotice='';renderQueue()}
    drop.ondragover=e=>{e.preventDefault();if(!extractController)drop.classList.add('over')}
    drop.ondragleave=()=>drop.classList.remove('over')
    drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');append(e.dataTransfer.files)}
    renderQueue()
  }
}
async function previewFile(item) {
  if(!item.file)return
  const box=$('#previewfile')
  if(!box)return
  const blob=await S.file(item.id)
  if(!blob||!box.isConnected||!modal.open)return
  const tag=Materials.mediaKind({type:blob.type||item.mime,name:item.filename})||(/^image\/(png|jpeg|webp|gif)$/.test(blob.type)?'img':null)
  if(tag){
    const node=document.createElement(tag)
    viewerURL=URL.createObjectURL(blob)
    node.src=viewerURL
    node.controls=true
    if(tag==='video'){
      node.playsInline=true
      node.className='glossy-video-player'
      // Only actual saved timed transcript passages become captions. No synthetic times.
      if(typeof node.addTextTrack==='function'&&typeof VTTCue==='function'){
        const timed=Materials.passages(item).filter(p=>p.kind==='transcript'&&Number.isFinite(p.start)&&Number.isFinite(p.end)&&p.start>=0&&p.end>p.start&&typeof p.text==='string')
        if(timed.length)try{const track=node.addTextTrack('captions','Saved transcript');track.mode='disabled';for(const p of timed)track.addCue(new VTTCue(p.start,p.end,p.text.replace(/[<>]/g,c=>c==='<'?'‹':'›')))}catch{}
      }
    }
    if(tag!=='img'){
      node.preload='metadata';
      node.addEventListener('loadedmetadata',()=>{if(item.resume?.seconds>0&&item.resume.seconds<node.duration)node.currentTime=item.resume.seconds})
      const control=document.createElement('label');control.textContent='Playback speed ';const speed=document.createElement('select');for(const v of [0.75,1,1.25,1.5,2]){const o=document.createElement('option');o.value=String(v);o.textContent=v+'×';o.selected=v===(item.resume?.speed||1);speed.append(o)}speed.onchange=()=>{node.playbackRate=Number(speed.value)};node.playbackRate=item.resume?.speed||1;control.append(speed);box.append(control)
      node.addEventListener('pause',()=>{if(node.currentTime>0&&!item.demo&&!saving)saveMaterialPosition(item.id,{seconds:node.currentTime,runtime:Number.isFinite(node.duration)?node.duration:0,speed:node.playbackRate}).catch(()=>{})})
    }
    node.alt=item.title
    node.onerror=()=>{box.textContent='Preview unavailable in this browser. Download the original file to open it.'}
    box.append(node)
  }else if(/\.(md|txt|csv)$/i.test(item.filename)){
    box.textContent=await blob.slice(0,20000).text()+(blob.size>20000?'\n… Download to read the full file.':'')
  }
}
function localMediaControls(item){
  const media=item.file&&Materials.mediaKind({name:item.filename,type:item.mime})
  if(!media||!data.materials.some(m=>m.id===item.id))return ''
  const info=item.mediaInfo,seconds=info?.duration
  const duration=seconds?Materials.clock(seconds).split('.')[0]:'Runtime shown when playable'
  return `<section class="guide"><h3>Understand this ${media==='video'?'video':'recording'}</h3>
  ${hint(esc(duration)+(info?.width?' · '+info.width+' × '+info.height:''))}
  ${hint('Speech and pictures are separate sources of evidence. Attach a local transcript for what was said. '+(media==='video'?'Add a note about what was shown, or read text visible in a chosen frame. ':'')+'Optional local speech recognition needs a compatible model file. Review all recognised text before saving.')}
  ${item.transcriptInfo?hint('Transcript: '+esc(item.transcriptInfo.filename)+' · '+item.transcriptInfo.passages+' passages'+(item.transcriptInfo.timed?' with times':'')):''}
  <div class="row">${button('localSpeech','Turn speech into text','','outline','data-id="'+item.id+'"')}${button('attachTranscript',item.transcriptInfo?'Replace spoken words':'Add spoken words','upload','outline','data-id="'+item.id+'"')}
  ${media==='video'?button('videoNote','Note what I see','edit','outline','data-id="'+item.id+'"')+button('frameRead','Read text in this frame','','outline','data-id="'+item.id+'"'):''}
  ${item.transcriptInfo?button('removeTranscript','Remove written speech','','text','data-id="'+item.id+'"'):''}</div><p id="frame-status" class="hint" role="status" aria-live="polite"></p></section>`
}
function transcriptDialog(id){
  const m=material(id);if(!m)return
  show('Add spoken words',hint('Paste the spoken words or choose a text or subtitle file. A transcript is a written copy of speech. Dayleaf can search those words and use them to help you study. No audio or video is sent anywhere.')+
    (m.transcriptInfo?hint('Saving replaces the previous transcript only. The original recording and visual notes remain.'): '')+
    '<label>Transcript file<input type="file" name="transcript" accept=".srt,.vtt,.txt,.md,text/plain,text/vtt"></label><label>Or paste transcript text<textarea name="words" rows="7" maxlength="2000000" placeholder="Paste transcript text or timed subtitles"></textarea></label>'+
    hint('Need a transcript? Use Transcribe locally with an optional Vosk model or make subtitles in another app and import them here.')+
    foot(button('source','Back to material','','outline','data-id="'+id+'"'),submit('Add spoken words')),async fd=>{
      const file=fd.get('transcript'),pasted=String(fd.get('words')||'').trim()
      if(file?.size&&pasted)throw Error('Choose a file or paste text, not both.')
      if(file?.size>2000000)throw Error('Transcript exceeds 2 MB. Choose a shorter excerpt.')
      if(file?.size&&!/\.(srt|vtt|txt|md)$/i.test(file.name))throw Error('Choose an SRT, VTT, TXT or Markdown transcript.')
      const text=file?.size?await file.text():pasted,format=file?.size&&/\.(srt|vtt)$/i.test(file.name)?file.name.split('.').pop().toLowerCase():'auto'
      await update(d=>{d.materials=d.materials.map(x=>x.id===id?Materials.attachTranscript(x,text,format,file?.size?file.name:'Pasted transcript'):x)})
      await viewMaterial(id);toast('Transcript attached and searchable')
    })
}
let speechController=null
function localSpeechDialog(id){
  const m=material(id);if(!m)return
  show('Turn this recording into text',hint('Select Dayleaf’s optional English Speech Model (.tar.gz), or another compatible small Vosk model for the spoken language. The file and recording stay on this device. No external speech service, account or microphone is used.')+
    hint('Use recordings up to ten minutes and 64 MB. A small model may still need several hundred MB of free memory. It can take longer on a low-memory device. The model is not saved in browser storage.')+
    '<label>Local speech model<input type="file" name="model" accept=".gz,.tar.gz,application/gzip" required></label><p id="speech-status" class="hint" role="status" aria-live="polite"></p>'+
    foot(button('cancelSpeech','Cancel'),submit('Turn speech into text')),async (fd,form)=>{
      if(speechController)throw Error('Transcription already running.')
      const modelFile=fd.get('model'),file=await S.file(id)
      if(!file)throw Error('Original recording unavailable.')
      const ctrl=new AbortController();speechController=ctrl
      const status=$('#speech-status'),btn=form.querySelector('[type=submit]'),close=()=>ctrl.abort();modal.addEventListener('close',close,{once:true})
      btn.disabled=true
      try{
        const vtt=await Extractors.transcribe(file,modelFile,{signal:ctrl.signal,onProgress:t=>{if(status?.isConnected)status.textContent=t}})
        if(!status?.isConnected||!modal.open)return
        speechReviewDialog(id,vtt)
      }finally{btn.disabled=false;if(speechController===ctrl)speechController=null;modal.removeEventListener('close',close)}
    })
}
function speechReviewDialog(id,vtt){
  show('Review recognised speech',hint('This text came from speech recognition on your own device. Speech recognition can make mistakes, especially with names, accents or noise. Check the words against the recording. The times are approximate. Saving replaces any previous speech transcript, but leaves the original and visual notes intact.')+
    '<label>Transcript (editable timed subtitles)<textarea name="transcript" rows="12" maxlength="2000000" required>'+esc(vtt)+'</textarea></label>'+
    foot(button('source','Discard and go back','','outline','data-id="'+id+'"'),submit('Save checked words')),async fd=>{
      await update(d=>{d.materials=d.materials.map(x=>x.id===id?Materials.attachTranscript(x,fd.get('transcript'),'vtt','Local model transcript','local speech model'):x)})
      await viewMaterial(id);toast('Local transcript saved and searchable')
    })
}
function videoNoteDialog(id,seconds,frame=''){
  const m=material(id);if(!m)return
  show('Add a video frame note',hint('Describe what you see at this time. This is visual evidence, not a speech transcript.')+
    field('time','Video time (HH:MM:SS)',Materials.clock(Number.isFinite(seconds)?seconds:0).split('.')[0],'required maxlength="15"')+
    '<label>Your observation<textarea name="observation" rows="4" maxlength="4000" placeholder="What is shown at this moment?"></textarea></label>'+
    (frame?'<label>Frame text from English OCR (review and edit)<textarea name="ocr" rows="5" maxlength="12000">'+esc(frame)+'</textarea></label>':'')+
    foot(button('source','Back','','outline','data-id="'+id+'"'),submit('Save my video note')),async fd=>{
      await update(d=>{d.materials=d.materials.map(x=>x.id===id?Materials.addVisualNote(x,fd.get('time'),fd.get('observation'),fd.get('ocr')):x)})
      await viewMaterial(id);toast('Timestamped video note saved')
    })
}
function fileControls(item){
  return (item.file?`<div class="hint">${esc(item.filename)} · ${bytes(item.bytes)}</div><div id="previewfile"></div>`:'')+
    localMediaControls(item)+
    (item.body?`<div class="reading">${esc(item.body)}</div>`:'')+
    (item.extractionMessage?hint(esc(item.extractionMessage)):'')+
    (item.tags?.length?hint('Tags · '+esc(item.tags.join(', '))):'')+
    (item.author||item.folder||item.collection||item.subject?hint(esc([item.author,item.subject,item.folder,item.collection].filter(Boolean).join(' · '))):'')+
    (item.resume?hint('Last position · '+esc(item.resume.location|| (item.resume.seconds?Math.round(item.resume.seconds)+' seconds':'Saved')))+(Number.isInteger(item.resume.passage)?button('sourcePassage','Carry on reading','','primary','data-id="'+item.id+'" data-index="'+item.resume.passage+'"'):''):'')+
    (item.passages?.length?`<details><summary>Extracted source passages (${item.passages.length})</summary>${item.passages.slice(0,100).map((p,i)=>`<p><strong>${esc(p.location)}</strong> ${esc(p.text.slice(0,200))} ${button('sourcePassage','Read this part','','text','data-id="'+item.id+'" data-index="'+i+'"')}</p>`).join('')}</details>`:'')+(item.focus?hint('Focus · '+esc(item.focus)):'')+
    `<div class="row">${item.link?external(item.link,'Open link'):''}${item.file?button('downloadFile','Download file','download','outline','data-id="'+item.id+'"'):''}
    ${item.body?button('copyNote','Copy text','copy','outline','data-id="'+item.id+'"'):''}</div>`
}
let resumeLesson=null
async function viewMaterial(id){
  const m=material(id)
  if(!m)throw Error('This material is unavailable.')
  const a='data-id="'+esc(id)+'"'
  const state=libraryMaterialState(m)
  if(canHaveBookCover(m)&&!resumeLesson){
    const place=glossyReadingPlace(m),idAttr='data-id="'+esc(m.id)+'"',highlights=Array.isArray(m.readerState?.highlights)?m.readerState.highlights.length:0
    const progress=place.percent===null?'':('<div class="glossy-lib-progress"><progress max="100" value="'+place.percent+'" aria-label="Reading position"></progress><small>'+place.percent+'%</small></div>')
    show(bookDisplayTitle(m),'<section class="glossy-lib-scene glossy-book-detail"><div class="glossy-lib-copy"><p class="glossy-lib-eyebrow">Book · '+esc(bookDisplayAuthor(m))+'</p><h2'+bookTitleAttrs(m)+'>'+esc(bookDisplayTitle(m))+'</h2>'+hint(esc(place.chapter||place.label))+progress+(place.chapter?hint(esc(place.label)):'')+foot(button('openReader',m.readerState?'Keep reading':'Read book','book','primary',idAttr),button('askFromSource','Ask this book','book','text',idAttr))+'<div class="glossy-lib-lines">'+button('glossyBookContents','Chapters','book','text',idAttr)+button('glossyBookHighlights','My highlights'+(highlights?' ('+highlights+')':''),'book','text',idAttr)+'</div><details class="library-option glossy-detail-more"><summary>More book options</summary>'+librarySourceTools(m)+fileControls(m)+libraryLinkedLessons(m)+foot(button('editSource','Edit','edit','text',idAttr),button('saveBookmark','Save my place','','text',idAttr),button('new','Plan a lesson','plus','primary','data-ids="'+esc(m.id)+'"'),button('deleteSource','Remove book','trash','danger',idAttr))+'</details></div><figure class="glossy-lib-art glossy-book-large">'+glossyCover(m)+'</figure></section>',null,true)
    if(typeof DayleafCovers!=='undefined')DayleafCovers.refresh(modal,[m]);await previewFile(m);return
  }
  if(m.kind==='note'&&!m.file&&!resumeLesson&&!m.demo){
    const idAttr='data-id="'+esc(id)+'"',date=m.importedAt&&Number.isFinite(Date.parse(m.importedAt))?new Intl.DateTimeFormat(undefined,{dateStyle:'medium'}).format(new Date(m.importedAt)):'Saved on this device'
    show(m.title,glossyLibraryScene('My notes · '+date,esc(m.title),'<div class="glossy-note-text">'+esc(m.body||'')+'</div>'+foot(button('editSource','Edit note','edit','primary',idAttr),button('glossyAllNotes','All notes','book','text'))+'<details class="library-option"><summary>More note options</summary>'+librarySourceTools(m)+button('askFromSource','Ask about this source','book','text',idAttr)+fileControls({...m,body:''})+libraryLinkedLessons(m)+foot(button('copyNote','Copy text','copy','text',idAttr),button('new','Plan a lesson','plus','text','data-ids="'+esc(m.id)+'"'),button('deleteSource','Remove note','trash','danger',idAttr))+'</details>'),null,true);return
  }
  show(bookDisplayTitle(m),(canHaveBookCover(m)?hint(esc(bookDisplayAuthor(m))):'')+`<div class="library-evidence-status"><span class="library-status ${state.ready?'library-ready':'library-pending'}">${esc(state.label)}</span><small>${esc(state.explanation)}</small></div>`+hint((m.demo?'Example · ':'')+D.kinds[m.kind])+librarySourceTools(m)+(!m.demo?button('askFromSource','Ask about this source','book','outline','data-id="'+esc(m.id)+'"'):'')+fileControls(m)+(!resumeLesson?libraryLinkedLessons(m):'')+
    foot(...(resumeLesson?[button('resume','Back to session')]:
      m.demo?[button('useSample','Try this lesson','plus','primary',a)]:
      [button('deleteSource','Delete','trash','danger',a),button('editSource','Edit','edit','outline',a),button('saveBookmark','Save my place','','outline',a),button('new','Plan a lesson','plus','primary','data-ids="'+id+'"')])))
  await previewFile(m)
}
function outputRow(o) {
  return `<button type="button" class="agenda" data-act="output" data-id="${o.id}">
  ${badge(D.formats[o.format].icon,o.format)}<span><strong>${esc(o.title)}</strong><small>${P.pretty(o.day)} · ${D.formats[o.format].name} · ${o.format==='audio'&&Number.isFinite(o.runtimeSeconds)&&o.runtimeSeconds>0?esc(januaryTimeLeft(o.runtimeSeconds,o.resume?.seconds||0)||Lessons.runtime(o.runtimeSeconds)):o.file?bytes(o.bytes):'Link'}</small></span>${I('right',18)}</button>`
}
// Saved recordings use the same media file and keep the listening position
// on this device. No new upload or voice model is needed.
let savedAudioListener=null
async function saveAudioListeningPosition(listener,force=false){
  if(!listener||listener.media!==$('#saved-lesson-audio'))return
  if(listener.pending){if(force){await listener.pending;return saveAudioListeningPosition(listener,true)}return}
  if(saving||!listener.started)return
  const {media,id}=listener,runtime=Number.isFinite(media.duration)&&media.duration>0?media.duration:0
  if(!runtime)return
  const seconds=Math.min(runtime,Math.max(0,Number(media.currentTime)||0)),speed=media.playbackRate
  const finished=!!media.ended||seconds>=runtime-.15
  if(!force&&Math.abs(seconds-listener.seconds)<5&&speed===listener.speed&&finished===listener.finished)return
  if(Math.abs(seconds-listener.seconds)<.2&&speed===listener.speed&&listener.runtime===runtime&&finished===listener.finished)return
  listener.pending=(async()=>{
    try{
      await update(d=>{const o=d.outputs.find(x=>x.id===id);if(o){o.resume=Materials.resume(o,{seconds,speed,runtime,finished});o.runtimeSeconds=runtime}})
      Object.assign(listener,{seconds,speed,runtime,finished})
      const note=$('#saved-listener-position')
      if(note&&listener.media===$('#saved-lesson-audio'))note.textContent=finished?'Played to the end. Replay whenever you want.':'Saved place: '+audioPlayerClock(seconds)
    }catch{const note=$('#saved-listener-position');if(note&&listener.media===$('#saved-lesson-audio'))note.textContent='Your last position could not be saved. The audio file is safe.'}
  })()
  try{await listener.pending}finally{listener.pending=null}
}
// Optional bookmarks belong to the exact recording, not its source or plan.
function savedAudioBookmarks(o){
  const runtime=Number(o.runtimeSeconds)
  return (Array.isArray(o.audioBookmarks)?o.audioBookmarks:[]).slice(0,100)
    .filter(b=>b&&typeof b.id==='string'&&b.id.length<=100&&Number.isFinite(b.seconds)&&b.seconds>=0&&(!Number.isFinite(runtime)||runtime<=0||b.seconds<runtime))
    .map(b=>({id:b.id,seconds:b.seconds,note:String(b.note||'').slice(0,160)})).sort((a,b)=>a.seconds-b.seconds)
}
function savedAudioBookmarkRows(o){
  const bookmarks=savedAudioBookmarks(o)
  return bookmarks.length?bookmarks.map(b=>'<div class="audio-bookmark-row">'+button('audioSeekCue',esc(audioPlayerClock(b.seconds))+(b.note?' · '+esc(b.note):' · Saved moment'),'headphones','outline','data-seconds="'+b.seconds+'"')+button('savedAudioBookmarkRemove','Delete bookmark','trash','text','data-bookmark="'+esc(b.id)+'"')+'</div>').join(''):'<p class="hint">Nothing saved yet. Keep a moment you want to hear again.</p>'
}
function savedAudioQueue(o){
  const list=data.outputs.filter(v=>v.id!==o.id&&v.format==='audio'&&v.file&&Materials.mediaKind({name:v.filename,type:v.mime})==='audio')
  return [...list.filter(v=>v.session===o.session),...list.filter(v=>v.session!==o.session)].slice(0,8)
}
async function savedAudioSwitch(id){
  const o=data.outputs.find(v=>v.id===id&&v.file&&v.format==='audio')
  if(!o)return
  const listener=savedAudioListener
  if(listener?.media===$('#saved-lesson-audio')){listener.media.pause();await saveAudioListeningPosition(listener,true)}
  return viewOutput(id)
}
// Actual recorded cue segments are the only timed transcript. Never estimate
// word or sentence times from an untimed script or imported media duration.
function januaryReadAlong(o,runtime){
  const cues=DayleafAudio.validCues(o.audioCues,runtime)
  if(!cues.length)return o.audioScript?'<p class="hint">Transcript · no timing information</p><p class="reading january-untimed">'+esc(o.audioScript)+'</p>':'<p class="hint">No transcript saved with this recording.</p>'
  return '<p class="hint january-cue-hint">Tap a recorded speech section to replay it.</p><div class="january-cues">'+cues.map((c,i)=>'<button type="button" class="january-cue" data-act="januaryReplayCue" data-start="'+c.start+'" data-end="'+c.end+'" data-index="'+i+'" aria-label="Replay at '+esc(audioPlayerClock(c.start))+': '+esc(c.text)+'"><time>'+esc(audioPlayerClock(c.start))+'</time><span>'+esc(c.text)+'</span></button>').join('')+'</div>'
}
function januaryPaintCue(media,o){
  const panel=$('#january-read-along')
  if(!panel)return
  for(const row of panel.querySelectorAll('.january-cue')){
    const active=media.currentTime>=Number(row.dataset.start)&&media.currentTime<Number(row.dataset.end)
    if(active)row.setAttribute('aria-current','true')
    else row.removeAttribute('aria-current')
  }
}
async function openSavedAudio(o){
  const tag=attrs({id:o.session},o.day),id='data-id="'+esc(o.id)+'"'
  const completed=o.resume?.finished===true||(Number.isFinite(o.runtimeSeconds)&&o.runtimeSeconds>0&&o.resume?.seconds>=o.runtimeSeconds-.15),hasResume=!completed&&o.resume?.seconds>0
  const queue=savedAudioQueue(o),s=session(o.session),title=s?.title||o.title
  const outcome=s?.focus||s?.goal||''
  show(o.title,`<div class="january-player">
    <header class="january-player-top"><button type="button" class="btn text" data-act="januaryPlayerExit">${I('left',20)} Back</button><span>Now listening</span><details class="january-player-more"><summary aria-label="More playback options">•••</summary><div>${button('downloadFile','Download audio','download','text',id)}<div id="january-basic-slot"></div>${button('savedAudioBack','Back to my lesson','left','text',tag)}${button('deleteOutput','Delete saved lesson','trash','danger',id)}${o.link?external(o.link,'Open original link'):''}</div></details></header>
    <div class="january-player-hero"><figure><img src="green/audio.png" class="glossy-person" alt="" draggable="false"></figure>
       <section class="january-player-copy" aria-label="Saved recording"><p class="january-player-meta">${o.audioMode?esc(DayleafAudio.modeLabel(o.audioMode)):'Saved audio'} · On this device</p><h1>${esc(title)}</h1>${outcome?'<p>'+esc(outcome)+'</p>':''}<div class="january-player-controls">${audioStudioPlayerMarkup(o.runtimeSeconds,'saved-lesson-audio','Listen to this saved lesson')}</div><p class="hint" id="saved-audio-status">Your listening position is saved while you play.</p><p id="saved-listener-position" class="as-sr-only" aria-live="polite">${completed?'Played to the end.':hasResume?'Saved place: '+audioPlayerClock(o.resume.seconds):'Available offline on this device.'}</p><p id="saved-listener-runtime" class="as-sr-only">${esc(Lessons.runtime(o.runtimeSeconds))} · ${bytes(o.bytes)}</p></section>
    </div>
    <nav class="january-player-tabs" aria-label="Recording information">${['Read along','Bookmarks','Sources'].map((x,i)=>'<button type="button" class="btn text" data-act="januaryPlayerTab" data-panel="'+i+'" aria-pressed="'+(i===0)+'">'+x+'</button>').join('')}</nav>
    <section id="january-read-along" class="january-player-panel" data-player-panel="0">${januaryReadAlong(o,Number(o.runtimeSeconds))}</section>
    <section class="january-player-panel" data-player-panel="1" hidden><label>Bookmark note (optional)<input id="saved-bookmark-note" maxlength="160" placeholder="A quick note"></label>${button('savedAudioBookmark','Save this moment','plus','outline')}<div id="saved-bookmark-list" class="audio-bookmark-list">${savedAudioBookmarkRows(o)}</div></section>
    <section class="january-player-panel" data-player-panel="2" hidden>${audioSourceTraceMarkup(o.audioSources)||'<p class="hint">No source trace was saved with this recording.</p>'}${o.audioEngine?hint('Voice engine: '+esc(o.audioEngine)):''}</section>
    ${queue.length?'<details class="session-disclosure audio-replay-queue"><summary>Listen next <small>'+queue.length+' other saved recording'+(queue.length===1?'':'s')+'</small></summary><p class="hint">Choose manually. Nothing plays automatically.</p>'+queue.map(v=>'<div class="audio-queue-row"><div><strong>'+esc(v.title)+'</strong><small>'+esc(Lessons.runtime(v.runtimeSeconds))+' · '+(v.session===o.session?'This lesson':'Another lesson')+'</small></div>'+button('savedAudioNext','Open audio','headphones','outline','data-id="'+esc(v.id)+'"')+'</div>').join('')+'</details>':''}
    <section class="january-practice"><h2>Ready to practise?</h2><p>Try questions from this lesson when you finish listening.</p>${button('savedAudioPractice','Try practice questions','book','outline',tag)}</section>
  </div>`,null,true)
  audioStudioDialog('result')
  modal.classList?.add('saved-audio-dialog','january-player-dialog')
  const basic=$('#as-standard-controls'),slot=$('#january-basic-slot')
  if(basic&&slot)slot.append(basic)
  const transport=$('.as-transport'),speed=$('.as-player-speed')
  if(transport&&speed){transport.prepend(speed);const mark=document.createElement('button');mark.type='button';mark.className='january-player-mark';mark.dataset.act='savedAudioBookmark';mark.setAttribute('aria-label','Bookmark this moment');mark.title='Bookmark this moment';mark.innerHTML=I('book',23);transport.append(mark)}
  $('.january-player-top button')?.focus?.({preventScroll:true})
  const media=$('#saved-lesson-audio'),box=$('#saved-audio-status')
  const blob=await S.file(o.id)
  if(!media.isConnected||!modal.open||media!==$('#saved-lesson-audio'))return
  if(!blob){box.textContent='This saved audio file is unavailable. Restore your backup or attach the recording again.';return}
  viewerURL=URL.createObjectURL(blob)
  const listener={media,id:o.id,seconds:o.resume?.seconds||0,speed:o.resume?.speed||1,runtime:o.runtimeSeconds||0,finished:completed,started:false,pending:null}
  savedAudioListener=listener
  const rates=[.75,1,1.25,1.5,2]
  const rate=rates.includes(listener.speed)?listener.speed:1
  media.playbackRate=rate
  media.addEventListener('loadedmetadata',()=>{
    if(Number.isFinite(media.duration)&&media.duration>0){
      $('#saved-listener-runtime').textContent=Lessons.runtime(media.duration)+' · '+bytes(o.bytes)
      const transcript=$('#january-read-along');if(transcript){transcript.innerHTML=januaryReadAlong(o,media.duration);januaryPaintCue(media,o)}
      if(hasResume&&o.resume.seconds<media.duration-.15)media.currentTime=o.resume.seconds
      // Merely opening a completed recording must not reset its completion.
      if(!o.runtimeSeconds&&!saving)update(d=>{const x=d.outputs.find(x=>x.id===o.id);if(x)x.runtimeSeconds=media.duration}).catch(()=>{})
    }
  })
  media.addEventListener('play',()=>{listener.started=true})
  media.addEventListener('timeupdate',()=>{saveAudioListeningPosition(listener);januaryPaintCue(media,o)})
  for(const event of ['pause','seeked','ratechange','ended'])media.addEventListener(event,()=>saveAudioListeningPosition(listener,true))
  // If the user seeks before playing, remember an actual deliberate interaction
  // (but do not confuse the programmatic resume seek with user input).
  for(const sel of ['#as-player-seek','#as-player-back','#as-player-forward','#as-player-rate']){
    const control=$(sel);control?.addEventListener('input',()=>{listener.started=true});control?.addEventListener('click',()=>{listener.started=true})
  }
  media.addEventListener('error',()=>{box.textContent='This browser could not play the audio. Download the file to try another player.'})
  media.src=viewerURL
  bindAudioStudioPlayer(media,{runtime:o.runtimeSeconds||0})
}
Object.assign(actions,{
  januaryPlayerExit:async()=>{const listener=savedAudioListener;if(listener?.media===$('#saved-lesson-audio')){listener.media.pause();await saveAudioListeningPosition(listener,true)}hide()},
  januaryPlayerTab:b=>{const selected=b.dataset.panel;for(const x of $$('.january-player-tabs [data-panel]'))x.setAttribute('aria-pressed',String(x===b));for(const x of $$('[data-player-panel]'))x.hidden=x.dataset.playerPanel!==selected},
  januaryReplayCue:async b=>{const listener=savedAudioListener,media=listener?.media,start=Number(b.dataset.start);if(!media||media!==$('#saved-lesson-audio')||!Number.isFinite(media.duration)||!Number.isFinite(start)||start<0||start>=media.duration)return;listener.started=true;media.currentTime=start;try{await media.play()}catch{toast('Playback could not start. Try Play audio.')}},
  savedAudioBookmark:async()=>{
    const listener=savedAudioListener,media=listener?.media
    if(!media||media!==$('#saved-lesson-audio')||!Number.isFinite(media.duration)||media.duration<=0)throw Error('Wait for your audio to load.')
    const seconds=Math.max(0,Math.min(media.currentTime,media.duration-.05)),note=String($('#saved-bookmark-note')?.value||'').trim().slice(0,160)
    if(!Number.isFinite(seconds))return
    await saveAudioListeningPosition(listener,true)
    await update(d=>{
      const o=d.outputs.find(v=>v.id===listener.id);if(!o)return
      const list=savedAudioBookmarks(o);if(list.length>=100)throw Error('You have 100 bookmarks for this audio. Delete one before adding another.')
      o.audioBookmarks=[...list,{id:D.id(),seconds,note}]
    })
    const o=data.outputs.find(v=>v.id===listener.id),list=$('#saved-bookmark-list')
    if(o&&list&&listener.media===$('#saved-lesson-audio')){list.innerHTML=savedAudioBookmarkRows(o);if($('#saved-bookmark-note'))$('#saved-bookmark-note').value='';toast('Moment saved')}
  },
  savedAudioBookmarkRemove:async b=>{
    const listener=savedAudioListener;if(!listener||listener.media!==$('#saved-lesson-audio'))return
    await saveAudioListeningPosition(listener,true)
    await update(d=>{const o=d.outputs.find(v=>v.id===listener.id);if(o)o.audioBookmarks=savedAudioBookmarks(o).filter(x=>x.id!==b.dataset.bookmark)})
    const o=data.outputs.find(v=>v.id===listener.id),list=$('#saved-bookmark-list')
    if(o&&list&&listener.media===$('#saved-lesson-audio'))list.innerHTML=savedAudioBookmarkRows(o)
  },
  savedAudioNext:b=>savedAudioSwitch(b.dataset.id),
  savedAudioBack:async b=>{await saveAudioListeningPosition(savedAudioListener,true);studio(session(b.dataset.id),b.dataset.day,'audio')},
  savedAudioPractice:async b=>{await saveAudioListeningPosition(savedAudioListener,true);return actions.reviewSession(b)}
})
modal.addEventListener('close',()=>{if(savedAudioListener?.media=== $('#saved-lesson-audio')){savedAudioListener.media.pause();saveAudioListeningPosition(savedAudioListener,true)}})
async function viewOutput(id){
  const o=data.outputs.find(x=>x.id===id)
  if(!o)return
  if(o.format==='audio'&&o.file&&Materials.mediaKind({name:o.filename,type:o.mime})==='audio')return openSavedAudio(o)
  show(o.title,(o.format==='video'?'<div class="glossy-video-heading"><p class="glossy-lib-eyebrow">Video lesson</p><h2>'+esc(o.title)+'</h2></div>':'')+hint(D.formats[o.format].name+' · '+P.pretty(o.day)+(['audio','video'].includes(o.format)?' · '+esc(Lessons.runtime(o.runtimeSeconds)):''))+fileControls(o)+(o.audioScript?'<details class="guide"><summary>Lesson transcript</summary><p class="reading">'+esc(o.audioScript)+'</p></details>':'')+foot(button('deleteOutput','Delete saved lesson','trash','danger','data-id="'+id+'"'),button('reviewSession','Try practice questions','book','outline',attrs({id:o.session},o.day)),resumeLesson?button('resume','Back to my lesson'):button('close','Done')))
  await previewFile(o)
}
Object.assign(actions,{
  add:()=>{afterMaterial=null;resumeLesson=null;glossyLibraryAdd()},
  addMode:b=>addMaterial(b.dataset.mode),cancelMaterial:()=>{const cb=afterMaterial;afterMaterial=null;cb([])},
  source:b=>viewMaterial(b.dataset.id),output:b=>viewOutput(b.dataset.id),
  glossyAllNotes:()=>glossyNotes(),
  glossyBookContents:async b=>{await openReader(b.dataset.id);modal.querySelector('[aria-controls="reader-panel-contents"]')?.click()},
  glossyBookHighlights:async b=>{await openReader(b.dataset.id);modal.querySelector('[aria-controls="reader-panel-bookmarks"]')?.click()},

  downloadFile:async b=>{
    const m=material(b.dataset.id)||data.outputs.find(item=>item.id===b.dataset.id)
    download(await S.file(m.id),m.filename)
  },
  copyNote:b=>copy(material(b.dataset.id).body),
  editSource:b=>{const m=material(b.dataset.id);addMaterial(m.link?'link':'note',m)},
  deleteSource:b=>{
    const m=material(b.dataset.id)
    const inUse=data.sessions.filter(s=>s.sourceIds.includes(m.id))
    if(inUse.length)return show('Material in use',hint('Edit these plans to remove the material before deleting it.')+inUse.map(s=>agendaRow(s,nextDate(s))).join(''))
    const title='Remove '+(canHaveBookCover(m)?'book':m.kind==='note'?'note':'material')+'?'
    backAction=()=>viewMaterial(m.id)
    show(title,'<section class="glossy-remove"><p>'+esc(bookDisplayTitle(m))+' will be removed from this device along with its source-based practice questions, saved quotes and annotations. Keep an original copy if you want to add it again later.</p><div class="actions">'+button('back',canHaveBookCover(m)?'Keep book':'Keep material','','primary')+'<button type="submit" class="btn text">Remove '+(canHaveBookCover(m)?'book':'material')+'</button></div></section>',async()=>{
      await update(d=>{d.materials=d.materials.filter(x=>x.id!==m.id);if(d.review){d.review.cards=d.review.cards.filter(c=>c.sourceId!==m.id);d.review.attempts=d.review.attempts.filter(a=>a.sourceId!==m.id)}if(d.learner)d.learner.quizzes=d.learner.quizzes.filter(q=>!q.results?.some(r=>r.sourceId===m.id));if(d.connectionNotes)for(const k of Object.keys(d.connectionNotes))if(k.split('/').includes(m.id))delete d.connectionNotes[k];if(d.connectionLabels)for(const k of Object.keys(d.connectionLabels))if(k.split('/').includes(m.id))delete d.connectionLabels[k];if(d.dismissedConnections)d.dismissedConnections=d.dismissedConnections.filter(k=>!k.split('/').includes(m.id))},[],[m.id])
      hide()
    })
  },
  deleteOutput:b=>confirmChange('Remove this saved lesson?','The copy in Dayleaf will be removed. Your session and notebook stay available.','Remove lesson',async()=>{
    await update(d=>d.outputs=d.outputs.filter(o=>o.id!==b.dataset.id),[],[b.dataset.id])
    resumeLesson?resumeLesson():hide()
  },()=>viewOutput(b.dataset.id))
})

let extractController=null,selectedConnections=null,frameController=null
const relationLabels={agreement:'Possible agreement',difference:'Possible difference',complementary:'May complement each other',related:'Related idea — compare meaning'}
async function saveMaterialPosition(id,info){await update(d=>{const m=[...d.materials,...d.outputs].find(x=>x.id===id);if(m)m.resume=Materials.resume(m,info)})}
let glossyLibrarySort='recent'
const materialFilters={subject:'',progress:'all',since:'',groupType:'',groupName:''}
function resetMaterialFilters(){Object.assign(materialFilters,{subject:'',progress:'all',since:'',groupType:'',groupName:''})}
function libraryFilterCount(){return Number(kind!=='all')+Number(!!materialFilters.subject)+Number(materialFilters.progress!=='all')+Number(!!materialFilters.since)+Number(!!materialFilters.groupType)}
function libraryReadable(items){return items.filter(m=>Materials.passages(m).some(p=>String(p.text||'').trim()))}
function libraryMaterialState(m){
  const readable=libraryReadable([m]).length>0
  const media=m.file&&Materials.mediaKind({name:m.filename,type:m.mime})
  const hasTranscript=Materials.passages(m).some(p=>p.kind==='transcript'&&String(p.text||'').trim())
  if(media&&!hasTranscript){
    if(readable)return {ready:true,label:media==='video'?'Video notes ready':'Notes ready',explanation:'Your notes are readable and ready to compare. Attach a transcript to use the spoken words too.'}
    return {ready:false,label:'Needs a transcript',explanation:'Recording saved. Attach a transcript for spoken words or add your own notes.'}
  }
  if(readable)return {ready:true,label:hasTranscript?'Transcript ready':'Text ready',explanation:'Readable passages are available for searching and lessons. Review extracted words against the original.'}
  return {ready:false,label:'Saved',explanation:m.link?'Link saved. Add notes for searchable text.':'Original saved. Add readable notes or text if extraction is unavailable.'}
}
// Escape text around the exact case-insensitive match before highlighting it.
function libraryHighlight(value,query){
  const text=String(value||''),q=String(query||'').trim()
  if(!q)return esc(text)
  const escaped=Array.from(q).map(c=>'.*+?^$(){}[]|'.includes(c)||c.charCodeAt(0)===92?String.fromCharCode(92)+c:c).join('')
  const re=new RegExp(escaped,'giu')
  let result='',last=0
  for(const match of text.matchAll(re)){result+=esc(text.slice(last,match.index))+'<mark>'+esc(match[0])+'</mark>';last=match.index+match[0].length}
  return result+esc(text.slice(last))
}
function libraryMatchSnippet(text,query){
  const q=String(query||'').trim(),value=String(text||'')
  const index=value.toLowerCase().indexOf(q.toLowerCase())
  const start=Math.max(0,index-85),end=Math.min(value.length,Math.max(240,index+q.length+105))
  return (start?'…':'')+libraryHighlight(value.slice(start,end),q)+(end<value.length?'…':'')
}
function libraryLinkedLessons(m){
  const linked=data.sessions.filter(s=>s.sourceIds.includes(m.id))
  return linked.length?`<details class="library-option library-linked"><summary>Linked lessons (${linked.length})</summary><div class="library-option-body">${linked.map(s=>agendaRow(s,nextDate(s))).join('')}</div></details>`:''
}
function libraryFiltersDialog(){
  show('Search options',`<div class="library-filter-sheet">
    ${hint('Narrow what is shown. Your search stays the same.')}${materialFilters.groupType?hint('Showing '+esc(libraryGroupText(materialFilters.groupType,materialFilters.groupName))+'. Clear the group from the library if needed.'):''}
    <label>Material type<select name="filter-kind"><option value="all" ${kind==='all'?'selected':''}>All types</option>${Object.entries(D.kinds).map(([k,v])=>`<option value="${k}" ${kind===k?'selected':''}>${esc(v)}</option>`).join('')}</select></label>
    ${field('filter-subject','Subject, tag or folder',materialFilters.subject,'maxlength="100"')}
    <label>Collection<select name="filter-collection"><option value="">All collections</option>${libraryGroups(data.materials).filter(g=>g.type==='collection').map(g=>`<option value="${esc(g.name)}" ${materialFilters.groupType==='collection'&&materialFilters.groupName===g.name?'selected':''}>${esc(g.name)}</option>`).join('')}</select></label>
    <label>Reading progress<select name="filter-progress"><option value="all" ${materialFilters.progress==='all'?'selected':''}>All</option><option value="new" ${materialFilters.progress==='new'?'selected':''}>New</option><option value="started" ${materialFilters.progress==='started'?'selected':''}>Started</option></select></label>
    ${field('filter-since','Added since',materialFilters.since,'type="date"')}
    ${foot(button('libraryClearFilters','Reset options','','text'),submit('Show results','check'))}</div>`,fd=>{
      const choice=fd.get('filter-kind'),progress=fd.get('filter-progress')
      kind=choice==='all'||Object.hasOwn(D.kinds,choice)?choice:'all'
      Object.assign(materialFilters,{subject:String(fd.get('filter-subject')||'').trim(),progress:['new','started'].includes(progress)?progress:'all',since:String(fd.get('filter-since')||'')})
      const collection=String(fd.get('filter-collection')||'');if(collection){materialFilters.groupType='collection';materialFilters.groupName=collection}else if(materialFilters.groupType==='collection'){materialFilters.groupType='';materialFilters.groupName=''}
      hide();render();$('[data-act=libraryFilters]')?.focus()
    })
}
function materialSearchRows(items, query, kind){
  const matches=libraryFilteredRows(items,query,kind)
  if(glossyLibrarySort==='title')matches.sort((a,b)=>bookDisplayTitle(a.m).localeCompare(bookDisplayTitle(b.m)))
  else if(glossyLibrarySort==='author')matches.sort((a,b)=>bookDisplayAuthor(a.m).localeCompare(bookDisplayAuthor(b.m))||bookDisplayTitle(a.m).localeCompare(bookDisplayTitle(b.m)))
  else if(glossyLibrarySort==='recent')matches.sort((a,b)=>String(b.m.importedAt||'').localeCompare(String(a.m.importedAt||'')))
  const count=$('#library-result-count')
  if(count)count.textContent=plural(matches.length,'material')+(query.trim()?' found':'')
  if(!items.length)return ''
  const q=query.trim(),tools=libraryWorkbench(items,matches)
  if(!matches.length)return tools+emptyState('No matches',q?'Nothing matched “'+esc(q)+'”. Try a different search or clear the filters.':'Try a different search or group.',button('libraryClearFilters','Clear filters','','outline')+(q?button('clearSearch','Clear search','','text'):''))
  const card=({m,hit},book=false)=>{
    const found=q?libraryPassageMatches(m,q):[]
    return `<article class="library-item${book?' shelf-volume january-book-volume':''}" data-material-kind="${esc(m.kind)}">${sourceRow(m,book)}${hit?`<div class="library-match"><span class="library-match-location">${esc(hit.location)} · ${plural(found.length,'matching part')}</span><p>${libraryMatchSnippet(hit.text,q)}</p>${button('sourcePassage','Read this part','','text','data-id="'+esc(m.id)+'" data-index="'+Materials.passages(m).findIndex(p=>p.location===hit.location&&p.text===hit.text)+'" data-query="'+esc(q)+'"')}${found.length>1?button('materialSearchWithin','See all '+found.length+' matches','','text','data-id="'+esc(m.id)+'" data-query="'+esc(q)+'"'):''}</div>`:''}</article>`
  }
  const books=matches.filter(({m})=>canHaveBookCover(m)),other=matches.filter(({m})=>!canHaveBookCover(m))
  const recent=!q&&!libraryFilterCount()&&typeof readerEligible==='function'?books.map(x=>x.m).filter(m=>typeof m.readerState?.key==='string'&&readerEligible(m)).sort((a,b)=>String(b.readerState.updatedAt||'').localeCompare(String(a.readerState.updatedAt||'')))[0]:null
  const resume=recent?architectureLibraryResume(recent):''
  return tools+(books.length?'<h2 class="january-library-section architecture-books-label">Books <small>'+books.length+'</small></h2><div class="library-bookshelf january-bookshelf" role="group" aria-label="My bookshelf">'+books.map(x=>card(x,true)).join('')+'</div>':'')+resume+(other.length?'<div class="january-library-notes">'+other.map(x=>card(x,false)).join('')+'</div>':'')+'<div class="glossy-lib-footer">'+button('askFromLibrary','Choose sources to ask about','book','text')+button('glossyNotes','My notes','edit','text')+button('libraryBulk','Organise','','text')+'</div>'
}
function architectureLibraryResume(m){
  return '<section class="architecture-resume" aria-labelledby="architecture-resume-title"><h2 id="architecture-resume-title">Continue reading</h2><button type="button" class="architecture-resume-book" data-act="openReader" data-id="'+esc(m.id)+'"'+bookShelfAccessAttrs(m,'Continue reading ')+'><span class="architecture-resume-cover" data-book-cover-id="'+esc(m.id)+'" aria-hidden="true"><span'+bookTitleAttrs(m)+'>'+esc(bookDisplayTitle(m))+'</span></span><span class="architecture-resume-copy"><strong'+bookTitleAttrs(m)+'>'+esc(bookDisplayTitle(m))+'</strong><small'+bookAuthorAttrs(m)+'>'+esc(bookDisplayAuthor(m))+'</small><small>Return to your saved reading place</small></span>'+I('right',20)+'</button></section>'
}
function libraryComparePick(){
  const choose=libraryReadable(data.materials),missing=data.materials.filter(m=>!choose.includes(m))
  if(choose.length<2){
    const needed=2-choose.length
    return show('Get ready to compare',`<div class="library-filter-sheet">${hint('Add '+(needed===1?'one more readable source':'two readable sources')+' to compare. You have '+plural(choose.length,'ready source')+'.')}${missing.length?`<h3>Needs readable text</h3><div class="library-compare-list">${missing.map(m=>`<div class="library-compare-option"><span><strong>${esc(m.title)}</strong><small>${esc(libraryMaterialState(m).explanation)}</small></span>${button('source','Open','','outline','data-id="'+esc(m.id)+'"')}</div>`).join('')}</div>`:hint('Add a book with text, write a note or attach a transcript.')}${foot(button('close','Done','','text'),button('add','Add to library','plus','primary'))}</div>`)
  }
  const selected=choose.filter(m=>(selectedConnections||[]).includes(m.id))
  show('Compare materials',`<div class="library-filter-sheet">${hint('Pick 2 to 8 sources to compare.')}${missing.length?hint(plural(missing.length,'source')+' need readable text. Open them from your library to attach notes or transcripts.'):''}<p id="library-selected-count" role="status" aria-live="polite"></p>
    <div class="library-compare-list">${choose.map(m=>`<label class="library-compare-option check"><input type="checkbox" name="connection-material" value="${esc(m.id)}" ${selected.includes(m)?'checked':''}><span><strong>${esc(m.title)}</strong><small>${plural(Materials.passages(m).length,'readable passage')}</small></span></label>`).join('')}</div>${foot(button('close','Cancel'),submit('Compare these','check'))}</div>`,fd=>{
      const chosen=[...new Set(fd.getAll('connection-material'))].filter(id=>libraryReadable(data.materials).some(m=>m.id===id))
      if(chosen.length<2||chosen.length>8)throw Error('Choose between 2 and 8 sources.')
      selectedConnections=chosen;actions.connections()
    })
  const count=$('#library-selected-count'),submitButton=$('#form button[type=submit]')
  function refresh(){const selected=$$('[name=connection-material]:checked').length;count.textContent=plural(selected,'selected source')+' · 2–8 required';submitButton.disabled=selected<2||selected>8}
  $$('[name=connection-material]').forEach(input=>input.addEventListener('change',refresh));refresh()
}
Object.assign(actions,{
 cancelExtract:()=>{if(extractController){extractController.abort();toast('Text extraction skipped. Original files will still be saved.')}},
 libraryFilters:libraryFiltersDialog,libraryClearFilters:()=>{kind='all';resetMaterialFilters();hide();render();$('[data-act=libraryFilters]')?.focus()},
 sourcePassage:async b=>{
  const m=material(b.dataset.id),index=Number(b.dataset.index),p=m&&Materials.passages(m)[index]
  if(!p)return
  const q=String(b.dataset.query||'').trim(),id=esc(m.id),from=b.dataset.return==='source-search',fromSaved=b.dataset.return==='saved-parts'
  const back=fromSaved?button('librarySavedParts','Back to saved parts','','text','data-return="saved-parts"'):from?button('materialSearchWithin','Back to matches','','text','data-id="'+id+'" data-restore="1"'):q&&tab==='library'?button('close','Back to results','','text'):button('source','Back to material','','outline','data-id="'+id+'"')
  show(m.title,`<div class="library-passage"><p class="library-match-location">${esc(p.location)}</p><div class="reading">${libraryHighlight(p.text,q)}</div></div>`+(!resumeLesson?libraryLinkedLessons(m):'')+foot(back,q||fromSaved?button('source','Open material','book','outline','data-id="'+id+'"'):'',Number.isFinite(p.start)&&m.file&&Materials.mediaKind({name:m.filename,type:m.mime})?button('jumpMedia','Play from here','','outline','data-id="'+id+'" data-index="'+index+'"'):'',!m.demo?button('librarySavePart','Save for review','book','outline','data-id="'+id+'" data-index="'+index+'" data-query="'+esc(q)+'" data-return="'+(from?'source-search':fromSaved?'saved-parts':'')+'"'):'',button('passageBookmark','Save my place','','primary','data-id="'+id+'" data-index="'+index+'"')))
 },

 jumpMedia:async b=>{const m=material(b.dataset.id),p=Materials.passages(m)[Number(b.dataset.index)];if(!m.file||!Number.isFinite(p?.start))return;await saveMaterialPosition(m.id,{seconds:p.start,location:p.location,passage:Number(b.dataset.index)});await viewMaterial(m.id)},
 localSpeech:b=>localSpeechDialog(b.dataset.id),
 cancelSpeech:()=>{if(speechController){speechController.abort();toast('Transcription cancelled. Original kept.')}else hide()},
 attachTranscript:b=>transcriptDialog(b.dataset.id),
 removeTranscript:b=>{const m=material(b.dataset.id);confirmChange('Remove this transcript?','The recording and video notes stay in your library. Earlier practice questions or exported copies may still contain transcript excerpts.','Remove written speech',async()=>{await update(d=>{const x=d.materials.find(v=>v.id===m.id);x.passages=(x.passages||[]).filter(p=>p.kind!=='transcript');delete x.transcriptInfo;x.extraction='manual';x.extractionMessage='Original kept. Attach a transcript when you need one.'});await viewMaterial(m.id)},()=>viewMaterial(m.id))},
 videoNote:b=>videoNoteDialog(b.dataset.id,$('#previewfile video')?.currentTime||0),
 frameRead:async b=>{
  if(frameController)throw Error('Frame reading is already running.')
  const video=$('#previewfile video'),id=b.dataset.id,status=$('#frame-status')
  frameController=new AbortController();b.disabled=true
  const close=()=>frameController?.abort();modal.addEventListener('close',close,{once:true})
  try{const result=await Extractors.frameText(video,{signal:frameController.signal,onProgress:t=>{if(status?.isConnected)status.textContent=t}});if(!status?.isConnected||!modal.open)return;if(!result.text){toast('No readable text in this frame. Add a visual note instead.');return}videoNoteDialog(id,result.seconds,result.text)}
  finally{frameController=null;b.disabled=false;modal.removeEventListener('close',close)}
 },
 passageBookmark:async b=>{const m=material(b.dataset.id),index=Number(b.dataset.index);if(!m.demo){await saveMaterialPosition(m.id,{location:Materials.passages(m)[index].location,passage:index,...(Number.isFinite(Materials.passages(m)[index].start)?{seconds:Materials.passages(m)[index].start}:{})});toast('Position saved')}},
 saveBookmark:b=>{const m=material(b.dataset.id);show('Save your place',field('location','Chapter, page or timestamp',m.resume?.location||'','maxlength="180"')+foot(button('source','Back','','outline','data-id="'+m.id+'"'),submit('Save my place')),async fd=>{await saveMaterialPosition(m.id,{location:fd.get('location')});viewMaterial(m.id)})},
 connectionPick:libraryComparePick,
 connections:()=>{const eligible=libraryReadable(data.materials).filter(m=>(selectedConnections||[]).includes(m.id));if(eligible.length<2||eligible.length>8)return actions.connectionPick();const found=Materials.connections(eligible).filter(c=>!(data.dismissedConnections||[]).includes(c.id));show('Find connections',hint('Dayleaf compares readable sentences locally. It suggests shared claims, possible differences and links from explanation to practice. Check the original passages: it cannot verify authors’ wider arguments.')+(found.length?found.map(c=>`<div class="guide"><h3>${esc(c.common.join(', '))}</h3><p><strong>${esc(relationLabels[data.connectionLabels?.[c.id]]||relationLabels[c.relation])}</strong>${data.connectionLabels?.[c.id]?' · Your correction':' · Suggested'}</p><p><b>${esc(material(c.a).title)}</b> · ${esc(c.p.location)}<br>“${esc(c.quoteA)}”</p><p><b>${esc(material(c.b).title)}</b> · ${esc(c.r.location)}<br>“${esc(c.quoteB)}”</p><p>${data.connectionLabels?.[c.id]?'Original suggestion: ':''}${esc(c.reason)}</p>${hint('Why it matters: compare how both sources explain '+esc(c.common[0])+'.')}${data.connectionNotes?.[c.id]?hint('Your explanation: '+esc(data.connectionNotes[c.id])):''}${button('sourcePassage','Read the first part','','text','data-id="'+c.a+'" data-index="'+c.pIndex+'"')}${button('sourcePassage','Read the second part','','text','data-id="'+c.b+'" data-index="'+c.rIndex+'"')}${button('dismissConnection','Dismiss','','text','data-id="'+c.id+'"')}${button('annotateConnection','Check or fix','','text','data-id="'+c.id+'" data-relation="'+c.relation+'"')}</div>`).join(''):hint('No new close matches. Add readable notes or transcripts from related materials, or restore dismissed suggestions below.'))+foot(button('connectionPick','Pick other materials'),data.dismissedConnections?.length?button('restoreConnections','Show hidden ideas again','','text'):'',button('close','Done')))},
 dismissConnection:async b=>{await update(d=>{d.dismissedConnections=[...new Set([...(d.dismissedConnections||[]),b.dataset.id])]});actions.connections()},
 restoreConnections:()=>confirmChange('Restore dismissed connections?','Previously dismissed suggestions will appear again. Your notes and corrections remain.','Restore',async()=>{await update(d=>{d.dismissedConnections=[]});actions.connections()},()=>actions.connections()),
 annotateConnection:b=>{const id=b.dataset.id,selected=data.connectionLabels?.[id]||b.dataset.relation||'related';show('Review this connection','<label>How do these passages relate?<select name="relation">'+Object.entries(relationLabels).map(([key,label])=>'<option value="'+key+'" '+(key===selected?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label>'+field('explanation','Your own explanation',(data.connectionNotes||{})[id]||'','maxlength="500"')+foot(button('connections','Back'),submit('Save my correction')),async fd=>{const label=fd.get('relation');if(!Object.hasOwn(relationLabels,label))throw Error('Choose a relation.');await update(d=>{d.connectionNotes={...d.connectionNotes,[id]:fd.get('explanation')};d.connectionLabels={...d.connectionLabels,[id]:label}});actions.connections()})}

})

// Local, source-first study shelf. Existing metadata (folders/collections/topics)
// is the source of truth; no file is duplicated or moved in browser storage.
const libraryGroupNames={folder:'Folder',collection:'Collection',subject:'Topic',tag:'Tag',ungrouped:'No folder or collection'}
const libraryFold=v=>String(v??'').normalize('NFKC').trim().toLocaleLowerCase()
function libraryGroupValues(m,type){
  if(type==='tag')return Array.isArray(m.tags)?m.tags:[]
  if(['folder','collection','subject'].includes(type))return [m[type]]
  return []
}
function libraryGroupMatch(m,type,name){
  if(!type)return true
  if(type==='ungrouped')return !libraryFold(m.folder)&&!libraryFold(m.collection)
  if(!Object.hasOwn(libraryGroupNames,type))return false
  return libraryGroupValues(m,type).some(v=>libraryFold(v)&&libraryFold(v)===libraryFold(name))
}
function libraryGroups(items){
  const map=new Map()
  for(const m of items)for(const type of ['folder','collection','subject','tag']){
    const unique=new Map(libraryGroupValues(m,type).filter(v=>typeof v==='string'&&libraryFold(v)).map(v=>[libraryFold(v),v.trim()]))
    for(const [key,name] of unique){
      const k=type+'\u0000'+key,old=map.get(k)
      if(old)old.count++;else map.set(k,{type,name,count:1})
    }
  }
  const groups=[...map.values()].sort((a,b)=>Object.keys(libraryGroupNames).indexOf(a.type)-Object.keys(libraryGroupNames).indexOf(b.type)||a.name.localeCompare(b.name))
  const ungrouped=items.filter(m=>libraryGroupMatch(m,'ungrouped','')).length
  if(ungrouped)groups.push({type:'ungrouped',name:'',count:ungrouped})
  return groups
}
function libraryFilteredRows(items,query=search,materialKind=kind){
  return Materials.search(items.filter(m=>libraryGroupMatch(m,materialFilters.groupType,materialFilters.groupName)),{query,kind:materialKind,...materialFilters})
}
function libraryPassageMatches(m,query=''){
  const q=String(query).trim().toLocaleLowerCase()
  return Materials.passages(m).map((p,index)=>({p,index})).filter(({p})=>String(p.text||'').trim()&&(!q||p.text.toLocaleLowerCase().includes(q)))
}
function libraryGroupText(type,name){return type==='ungrouped'?libraryGroupNames.ungrouped:libraryGroupNames[type]+': '+name}
function libraryWorkbench(items,matches){
  return materialFilters.groupType?`<div class="library-workbench" aria-label="Library study tools"><div class="library-active-group"><span>${esc(libraryGroupText(materialFilters.groupType,materialFilters.groupName))}</span>${button('libraryClearGroup','Clear group','','text')}</div></div>`:''
}
function libraryGalleryTools(){
  const saved=data.materials.reduce((n,m)=>n+libraryParts(m).length,0),ready=libraryReadable(data.materials).length
  const rows=[
    ['libraryFilters','Search options','File type, subject and reading status','search'],
    ...(libraryFilterCount()?[['libraryClearFilters','Reset options','Show all materials','close']]:[]),
    ['libraryGroups','Browse groups','Folders, collections and tags','library'],
    ['libraryBulk','Organise materials','Move several materials together','edit'],
    ['glossyNotes','My notes','Notes you wrote and saved in books','edit'],
    ['librarySavedParts','Saved parts',plural(saved,'saved part'),'book'],
    ['connectionPick','Compare materials','Choose two to eight readable sources','book'],
    ['libraryReadiness','Ready to study',ready+' of '+data.materials.length+' have text','check'],
    ['data','My backups','Save or restore your library','download']
  ];
  show('Library tools',`<section class="gallery-library-tool-screen"><aside><p>Find a group, revisit a passage or see which files are ready for a lesson.</p>${glossyLibraryArt('read')}</aside><div class="gallery-library-tool-list">${rows.map(([act,title,desc,icon])=>`<button type="button" data-act="${act}" class="gallery-library-tool"><span class="gallery-tool-icon">${I(icon,18)}</span><span><strong>${esc(title)}</strong><small>${esc(desc)}</small></span>${I('right',16)}</button>`).join('')}</div></section>`,null,true)
}
actions.libraryTools=libraryGalleryTools;
function glossyNotes(){
 const notes=data.materials.filter(m=>m.kind==='note'&&!m.file),readerNotes=data.materials.flatMap(m=>(Array.isArray(m.readerState?.notes)?m.readerState.notes:[]).filter(n=>n&&typeof n.text==='string'&&n.text.trim()).map(n=>({m,n})))
 const list=notes.map(m=>'<button type="button" data-act="source" data-id="'+esc(m.id)+'" class="glossy-lib-line">'+I('edit',22)+'<span><strong>'+esc(m.title)+'</strong><small>'+esc(String(m.body||'').slice(0,140))+'</small></span>'+I('right',18)+'</button>').join('')
 const reads=readerNotes.map(({m,n},i)=>'<button type="button" data-act="glossyReaderNote" data-id="'+esc(m.id)+'" data-key="'+esc(n.key)+'" data-page="'+Number(n.page)+'" class="glossy-lib-line">'+I('book',22)+'<span><strong>'+esc(bookDisplayTitle(m))+'</strong><small>'+esc(n.text.slice(0,140))+'</small></span>'+I('right',18)+'</button>').join('')
 show('My notes',glossyLibraryScene('Library','My <i>notes.</i>',(list||reads?'<div class="glossy-lib-lines">'+list+reads+'</div>':hint('No notes yet. Write your own note or save a thought while reading.'))+foot(button('addMode','Write a note','plus','primary','data-mode="note"'),button('close','Back to library','','text'))),null,true)
}
function glossyReaderNote(b){
  const m=material(b.dataset.id),key=b.dataset.key,page=Number(b.dataset.page),notes=m?.readerState?.notes||[],item=notes.find(n=>n.key===key&&n.page===page)
  if(!m||!item)return toast('This note is unavailable.')
  const attrs='data-id="'+esc(m.id)+'" data-key="'+esc(key)+'" data-page="'+page+'" data-mode="'+esc(m.readerState.mode||'text')+'"'
  show('Edit note',glossyLibraryScene('My notes / Saved on this device','Edit <i>note.</i>', '<label>Note<textarea name="reader-note" rows="8" required maxlength="1000">'+esc(item.text)+'</textarea></label>'+button('glossyReaderOpenBookmark',esc(bookDisplayTitle(m))+' · Saved page','book','text',attrs)+foot(submit('Save note','check'),button('glossyNotes','Cancel','','text'))),async fd=>{
    const text=String(fd.get('reader-note')||'').trim().slice(0,1000);if(!text)throw Error('Write a note before saving.')
    await update(d=>{const x=d.materials.find(n=>n.id===m.id),target=x?.readerState?.notes?.find(n=>n.key===key&&n.page===page);if(!target)throw Error('This note has moved or been removed.');target.text=text});glossyNotes();toast('Note saved')
  },true)
}
actions.glossyNotes=glossyNotes;actions.glossyReaderNote=glossyReaderNote

function libraryGroupBrowser(){
  const groups=libraryGroups(data.materials)
  const paint=q=>{
    const matching=groups.filter(g=>libraryFold(libraryGroupText(g.type,g.name)).includes(libraryFold(q)))
    return matching.length?matching.slice(0,100).map(g=>`<div class="library-tool-row"><div><strong>${esc(libraryGroupText(g.type,g.name))}</strong><small>${plural(g.count,'material')}</small></div>${button('librarySelectGroup','Open group','','outline','data-type="'+esc(g.type)+'" data-name="'+esc(g.name)+'"')}</div>`).join('')+(matching.length>100?hint('Showing the first 100 groups. Search for a specific name to see more.'):''):hint('No groups match. Organise materials to make folders or collections.')
  }
  show('Browse groups',hint('Group materials by a folder, collection, topic or tag. Opening a group keeps your other search options.')+
    '<label>Find a group<input type="search" id="library-group-query" maxlength="100" placeholder="e.g. Project management"></label><div class="library-tool-list" id="library-group-list">'+paint('')+'</div>'+
    foot(button('close','Done'),button('libraryBulk','Organise materials','','primary')))
  const input=$('#library-group-query');if(input)input.oninput=e=>{$('#library-group-list').innerHTML=paint(e.target.value)}
}
function libraryApplyGroup(type,name){
  if(!Object.hasOwn(libraryGroupNames,type))throw Error('This group is unavailable.')
  if(type!=='ungrouped'&&!libraryGroups(data.materials).some(g=>g.type===type&&libraryFold(g.name)===libraryFold(name)))throw Error('This group is unavailable.')
  Object.assign(materialFilters,{groupType:type,groupName:String(name||'').slice(0,500)})
  hide();render()
}
function libraryBulkChange(ids,folder,collection,addTags='',removeTags=''){
  const selected=new Set(ids.filter(id=>typeof id==='string'))
  const fields={}
  if(typeof folder==='string'&&folder.trim())fields.folder=folder.trim().slice(0,80)
  if(typeof collection==='string'&&collection.trim())fields.collection=collection.trim().slice(0,80)
  const cleanTags=value=>String(value||'').split(',').map(v=>v.trim()).filter(Boolean).slice(0,30).map(v=>v.slice(0,80));
  const add=cleanTags(addTags),remove=cleanTags(removeTags),removed=new Set(remove.map(libraryFold))
  const tagsFor=m=>[...new Map([...(Array.isArray(m.tags)?m.tags:[]),...add].filter(t=>!removed.has(libraryFold(t))).map(t=>[libraryFold(t),t])).values()]
  if(!Object.keys(fields).length&&!add.length&&!remove.length)throw Error('Choose a folder, collection or tag.')
  if(!selected.size)throw Error('Choose at least one material.')
  const entries=data.materials.filter(m=>selected.has(m.id)&&(Object.entries(fields).some(([key,value])=>m[key]!==value)||((add.length||remove.length)&&JSON.stringify(tagsFor(m))!==JSON.stringify(m.tags||[]))))
  return {fields,entries,add,remove,tagsFor}
}
function libraryBulkDialog(){
  const visible=libraryFilteredRows(data.materials).map(x=>x.m)
  if(!visible.length)return show('Organise materials',hint('There are no materials in this view. Clear your search or add a material first.')+foot(button('close','Done')))
  const items=visible.slice(0,100)
  show('Organise materials','<div class="glossy-organise-art">'+glossyLibraryArt('paper')+'</div>'+hint('Choose materials to put in a folder or collection or update tags. Your original files, notes and lessons stay in place.')+
    (visible.length>100?hint('Showing the first 100 matching materials. Use a search or group to choose a smaller set.'):'')+
    '<label class="check"><input type="checkbox" id="library-bulk-all"> Choose all shown</label><p id="library-bulk-count" role="status" aria-live="polite">0 chosen</p>'+
    '<div class="library-tool-list">'+items.map(m=>`<label class="library-bulk-item check"><input type="checkbox" name="bulk-material" value="${esc(m.id)}"><span><strong>${esc(m.title)}</strong><small>${esc([m.folder?'Folder: '+m.folder:'',m.collection?'Collection: '+m.collection:''].filter(Boolean).join(' · ')||'No folder or collection')}</small></span></label>`).join('')+'</div>'+
    field('bulk-folder','Folder (optional)','','maxlength="80" list="library-folders" placeholder="e.g. Work"')+
    '<datalist id="library-folders">'+libraryGroups(data.materials).filter(g=>g.type==='folder').map(g=>'<option value="'+esc(g.name)+'"></option>').join('')+'</datalist>'+
    field('bulk-collection','Collection (optional)','','maxlength="80" list="library-collections" placeholder="e.g. Asana course"')+
    '<datalist id="library-collections">'+libraryGroups(data.materials).filter(g=>g.type==='collection').map(g=>'<option value="'+esc(g.name)+'"></option>').join('')+'</datalist>'+
    field('bulk-add-tags','Add tags (separated by commas)','','maxlength="200" placeholder="e.g. Colour, Posters"')+field('bulk-remove-tags','Remove tags (separated by commas)','','maxlength="200"')+hint('Leave a field blank to keep its existing value. Removing a tag does not remove any source.')+foot(button('close','Cancel'),submit('Check changes','check')),fd=>{
    const chosen=fd.getAll('bulk-material').filter(id=>items.some(m=>m.id===id)),change=libraryBulkChange(chosen,fd.get('bulk-folder'),fd.get('bulk-collection'),fd.get('bulk-add-tags'),fd.get('bulk-remove-tags'))
    if(!change.entries.length)return toast('Those materials already have the chosen groups.')
    const names=change.entries.map(m=>esc(m.title)).slice(0,8)
    const fields=[...Object.entries(change.fields).map(([k,v])=>'<strong>'+esc(libraryGroupNames[k])+':</strong> '+esc(v)),...(change.add.length?['Add tags: '+esc(change.add.join(', '))]:[]),...(change.remove.length?['Remove tags: '+esc(change.remove.join(', '))]:[])].join('<br>')
    confirmChange('Save these groups?',plural(change.entries.length,'material')+' will get these names:<br>'+fields+'<br><br>'+names.join('<br>')+(change.entries.length>8?'<br>and '+(change.entries.length-8)+' more':'')+'<br><br>Original files and linked lessons stay unchanged.','Save groups',async()=>{
      const ids=new Set(change.entries.map(m=>m.id))
      await update(d=>{for(const m of d.materials)if(ids.has(m.id)){Object.assign(m,change.fields);if(change.add.length||change.remove.length)m.tags=change.tagsFor(m)}})
      hide();render();toast('Groups saved for '+plural(ids.size,'material'))
    },()=>libraryBulkDialog())
  })
  const boxes=$$('[name=bulk-material]'),all=$('#library-bulk-all'),count=$('#library-bulk-count'),submitButton=$('#form button[type=submit]')
  const refresh=()=>{const n=boxes.filter(b=>b.checked).length;if(count)count.textContent=plural(n,'chosen material');if(all){all.checked=n===boxes.length;all.indeterminate=n>0&&n<boxes.length}if(submitButton)submitButton.disabled=n===0}
  for(const box of boxes)box.addEventListener('change',refresh)
  if(all)all.onchange=()=>{for(const b of boxes)b.checked=all.checked;refresh()}
  refresh()
}
function libraryDuplicateGroups(items){
  const groups=new Map()
  for(const m of items){
    let key=''
    if(m.fingerprint)key='file:'+m.fingerprint
    else if(m.link)key='link:'+m.link
    else if(!m.file&&String(m.body||'').trim())key='note:'+String(m.body).trim()
    if(!key)continue
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(m)
  }
  return [...groups.values()].filter(group=>group.length>1)
}
function libraryReadinessDialog(){
  const ready=libraryReadable(data.materials),missing=data.materials.filter(m=>!ready.includes(m)),duplicates=libraryDuplicateGroups(data.materials)
  show('Ready to study',`<div class="library-readiness-summary"><strong>${ready.length} of ${data.materials.length}</strong><span>materials have readable text or notes.</span></div>`+
    hint('Dayleaf can use readable text in local lessons. Recordings and files that have no readable text are still saved. Add speech text or notes to use them as evidence.')+
    (missing.length?'<h3>Add missing text ('+missing.length+')</h3><div class="library-tool-list">'+missing.slice(0,80).map(m=>`<div class="library-tool-row"><div><strong>${esc(m.title)}</strong><small>${esc(libraryMaterialState(m).explanation)}</small></div>${button('source','Open','','outline','data-id="'+esc(m.id)+'"')}</div>`).join('')+'</div>':hint('Everything in your library has readable text.'))+
    (duplicates.length?'<details class="library-option"><summary>Possible duplicates ('+duplicates.length+')</summary>'+hint('These have the same file fingerprint, web link or note text. They may be intentional. Nothing is deleted.')+duplicates.slice(0,50).map(group=>'<div class="library-duplicate-set">'+group.map(m=>button('source',esc(m.title),'','text','data-id="'+esc(m.id)+'"')).join('')+'</div>').join('')+'</details>':'')+foot(button('close','Done')))
}
function librarySourceTools(m){
  const readable=libraryPassageMatches(m).length,saved=libraryParts(m).length,id='data-id="'+esc(m.id)+'"'
  const canRead=typeof readerEligible==='function'&&readerEligible(m)
  if(!readable&&!saved&&!canRead)return ''
  return `<div class="library-source-tools">${canRead?button('openReader',m.readerState?'Continue reading':'Read document','book','primary',id):''}${readable?button('materialSearchWithin','Find in material','search','outline',id):''}${!resumeLesson&&!m.demo&&readable?button('libraryStudyNow','Study now','sparkle','primary',id):''}${saved?button('librarySavedParts','Saved parts ('+saved+')','book','text',id):''}</div>`
}
let libraryWithinState=null
function libraryInsideMaterial(id,query='',restore=false){
  const m=material(id);if(!m)return
  const state=restore&&libraryWithinState?.id===id?libraryWithinState:{id,query:String(query||'').slice(0,200),page:0}
  libraryWithinState=state
  const perPage=12
  function paint(){
    const found=libraryPassageMatches(m,state.query),max=Math.max(0,Math.ceil(found.length/perPage)-1)
    state.page=Math.min(Math.max(0,state.page),max)
    const list=$('#library-within-results'),count=$('#library-within-count'),pages=$('#library-within-pages'),from=state.page*perPage,to=Math.min(found.length,from+perPage)
    if(count)count.textContent=found.length?plural(found.length,state.query.trim()?'matching part':'readable part')+' · '+(from+1)+'–'+to:'No matching parts'
    if(list)list.innerHTML=found.length?found.slice(from,to).map(({p,index})=>`<article class="library-within-result"><span class="library-match-location">${esc(p.location)}</span><p>${state.query.trim()?libraryMatchSnippet(p.text,state.query):esc(p.text.slice(0,230))+(p.text.length>230?'…':'')}</p>${button('sourcePassage','Read this part','','text','data-id="'+esc(m.id)+'" data-index="'+index+'" data-query="'+esc(state.query)+'" data-return="source-search"')}</article>`).join(''):hint('Try a different word. Dayleaf searches the words already saved on this device.')
    if(pages)pages.innerHTML=(state.page>0?button('libraryWithinPage','Previous parts','left','outline','data-direction="-1"'):'')+(state.page<max?button('libraryWithinPage','Next parts','right','outline','data-direction="1"'):'')
  }
  show('Find in '+m.title,hint('Search all readable parts from this material. Open a match to see its location and full text.')+
    '<label>Find words<input type="search" id="library-within-query" value="'+esc(state.query)+'" maxlength="200" placeholder="e.g. planning"></label><p id="library-within-count" role="status" aria-live="polite"></p><div id="library-within-results" class="library-tool-list"></div><div id="library-within-pages" class="row"></div>'+foot(button('source','Back to material','','text','data-id="'+esc(id)+'"')))
  const input=$('#library-within-query')
  if(input)input.oninput=e=>{state.query=e.target.value.slice(0,200);state.page=0;paint()}
  state.paint=paint;paint()
}
function libraryExcerpt(p,query=''){
  const text=String(p.text||''),q=String(query||'').trim(),index=q?text.toLocaleLowerCase().indexOf(q.toLocaleLowerCase()):-1
  const start=Math.max(0,index-150)
  return text.slice(start,start+900).trim()
}
function libraryParts(m){
  if(!Array.isArray(m.savedParts))return []
  return m.savedParts.filter(x=>x&&typeof x.id==='string'&&x.id.length<=100&&typeof x.location==='string'&&x.location.length<=300&&typeof x.excerpt==='string'&&x.excerpt.trim()&&x.excerpt.length<=900&&typeof x.savedAt==='string'&&x.savedAt.length<=40&&Number.isFinite(Date.parse(x.savedAt))).slice(0,30)
}
function libraryOriginalPart(m,saved){
  return Materials.passages(m).findIndex(p=>p.location===saved.location&&p.text.includes(saved.excerpt))
}
function libraryAllSavedParts(id=''){
  return data.materials.filter(m=>!id||m.id===id).flatMap(m=>libraryParts(m).map(saved=>({m,saved}))).sort((a,b)=>b.saved.savedAt.localeCompare(a.saved.savedAt))
}
let librarySavedScope=''
function librarySavedPartsDialog(id=''){
  librarySavedScope=id
  const entries=libraryAllSavedParts(id),materialTitle=id?material(id)?.title:''
  function paint(q){
    const matching=entries.filter(({m,saved})=>libraryFold([m.title,saved.location,saved.excerpt].join(' ')).includes(libraryFold(q)))
    const list=$('#library-saved-list'),count=$('#library-saved-count')
    if(count)count.textContent=plural(matching.length,'saved part')+(q.trim()?' found':'')
    if(list)list.innerHTML=matching.length?matching.slice(0,60).map(({m,saved})=>{
      const index=libraryOriginalPart(m,saved),attrs='data-id="'+esc(m.id)+'"'
      return `<article class="library-within-result"><strong>${esc(m.title)}</strong><span class="library-match-location">${esc(saved.location)}${index<0?' · The original text changed':''}</span><p>${esc(saved.excerpt)}</p><div class="row">${index>=0?button('sourcePassage','Open original part','','outline',attrs+' data-index="'+index+'" data-return="saved-parts"'):button('source','Open material','','outline',attrs)}${button('libraryRemoveSavedPart','Remove saved part','','text',attrs+' data-part="'+esc(saved.id)+'"')}</div></article>`
    }).join('')+(matching.length>60?hint('Showing the first 60. Search by material or words to find other saved parts.'):''):hint('Nothing saved here yet. Open a material, read a part and choose Save for review.')
  }
  show(materialTitle?'Saved parts: '+materialTitle:'Saved parts',hint('Revisit exact excerpts that you saved. Your excerpts stay on this device with their source and location.')+
    '<label>Find a saved part<input type="search" id="library-saved-query" maxlength="200" placeholder="Search words or material"></label><p id="library-saved-count" role="status" aria-live="polite"></p><div class="library-tool-list" id="library-saved-list"></div>'+foot(id?button('source','Back to material','','text','data-id="'+esc(id)+'"'):button('close','Done')))
  const input=$('#library-saved-query');if(input)input.oninput=e=>paint(e.target.value);paint('')
}
Object.assign(actions,{
  libraryGroups:libraryGroupBrowser,
  librarySelectGroup:b=>libraryApplyGroup(b.dataset.type,b.dataset.name),
  libraryClearGroup:()=>{Object.assign(materialFilters,{groupType:'',groupName:''});hide();render()},
  libraryBulk:libraryBulkDialog,
  libraryReadiness:libraryReadinessDialog,
  materialSearchWithin:b=>libraryInsideMaterial(b.dataset.id,b.dataset.query,b.dataset.restore==='1'),
  libraryWithinPage:b=>{if(libraryWithinState){libraryWithinState.page+=Number(b.dataset.direction)||0;libraryWithinState.paint?.()}},
  libraryStudyNow:b=>{
    const m=data.materials.find(x=>x.id===b.dataset.id)
    if(!m||!libraryPassageMatches(m).length)throw Error('Add readable text before studying from this material.')
    resumeLesson=null
    // Use the existing start-now editor (learner chooses length and lesson format).
    actions.new({dataset:{ids:m.id}})
    const title=$('[name=title]')
    if(data.profile&&title&&typeof startNowOptions==='function'){title.value=String(m.title).slice(0,90);startNowOptions()}
  },
  librarySavedParts:b=>librarySavedPartsDialog(b?.dataset?.return==='saved-parts'?librarySavedScope:b?.dataset?.id||''),
  librarySavePart:async b=>{
    const m=data.materials.find(x=>x.id===b.dataset.id),index=Number(b.dataset.index),p=m&&Materials.passages(m)[index]
    if(!p)return
    const excerpt=libraryExcerpt(p,b.dataset.query)
    if(!excerpt)return
    const parts=libraryParts(m)
    if(parts.some(x=>x.location===p.location&&x.excerpt===excerpt))return toast('This part is already saved.')
    if(parts.length>=30)return toast('You have 30 saved parts in this material. Remove one to save another.')
    const saved={id:D.id(),location:String(p.location||'Readable part').slice(0,300),excerpt,savedAt:new Date().toISOString()}
    await update(d=>{const item=d.materials.find(x=>x.id===m.id);if(item)item.savedParts=[...libraryParts(item),saved]})
    toast('Saved for review')
    if(b.isConnected){b.textContent='Saved for review';b.disabled=true}
  },
  libraryRemoveSavedPart:b=>{
    const m=data.materials.find(x=>x.id===b.dataset.id),saved=m&&libraryParts(m).find(x=>x.id===b.dataset.part)
    if(!saved)return
    const scope=librarySavedScope
    confirmChange('Remove this saved part?','Only this saved excerpt is removed. The original material and lessons stay in your library.','Remove saved part',async()=>{
      await update(d=>{const item=d.materials.find(x=>x.id===m.id);if(item)item.savedParts=libraryParts(item).filter(x=>x.id!==saved.id)})
      librarySavedPartsDialog(scope);toast('Saved part removed')
    },()=>librarySavedPartsDialog(scope))
  }
})

modal.addEventListener('close',()=>{if(tab==='library'&&typeof refreshLibraryCovers==='function')refreshLibraryCovers()})
