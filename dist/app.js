'use strict'
const D=Dayleaf,P=Planner,S=Shelf,{icon:I}=Art
const $=selector=>document.querySelector(selector)
const $$=selector=>Array.from(document.querySelectorAll(selector))
const main=$('#main'), modal=$('#modal')
const deviceZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1)
const plural=(n,word)=>n+' '+word+(n===1?'':'s')
const bytes=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.ceil(n/1024)+' KB'
const options=(values,value)=>values.map(v=>`<option${v===value?' selected':''}>${esc(v)}</option>`).join('')
const button=(action,text,icon='',cls='outline',attrs='')=>{
  const leaves=false
  const title=cls.split(' ').includes('navlink')?`<span class="nav-letter">${text}</span>`:text
  return `<button type="button" data-act="${action}" class="btn ${cls}${leaves?' leaf-button':''}" ${attrs}>${icon?I(icon,18):''}${title}${leaves?Art.sprig():''}</button>`
}
const smallBtn=(act,name,icon,attrs='')=>button(act,'',icon,'iconbtn',`aria-label="${esc(name)}" title="${esc(name)}" ${attrs}`)
const submit=(title,icon='')=>`<button class="btn primary" type="submit">${icon?I(icon,18):''}${title}</button>`
const external=(url,title,cls='outline')=>`<a class="btn ${cls}" href="${esc(S.safeLink(url))}" rel="noopener noreferrer" target="_blank">${esc(title)}</a>`
const field=(name,label,v='',attrs='')=>`<label>${esc(label)}<input name="${name}" value="${esc(v)}" ${attrs}></label>`
const select=(name,label,list,v)=>`<label>${esc(label)}<select name="${name}">${options(list,v)}</select></label>`
const foot=(...buttons)=>`<div class="actions">${buttons.join('')}</div>`
const hint=text=>`<p class="hint">${text}</p>`
const note=text=>`<div class="notice">${text}</div>`
const badge=(icon,kind='note')=>`<span class="badge ${kind}">${I(icon,21)}</span>`
const formatList=s=>s.formats.map(f=>D.formats[f].label).join(' + ')
const attrs=(s,day)=>`data-id="${esc(s.id)}" data-day="${esc(day)}"`
const actions={}
let data,tab='today',selectedDay,search='',kind='all',libraryPage='sources',timer,viewerURL=null,saving=false
let afterProfile=null,backAction=null,afterMaterial=null
const zone=()=>data.profile?.zone||deviceZone
const today=()=>P.today(zone())
const done=(s,day)=>data.done.includes(s.id+'/'+day)
const material=id=>data.materials.find(m=>m.id===id)||D.sampleSources().find(m=>m.id===id)
const session=id=>data.sessions.find(s=>s.id===id)
const forDay=day=>data.sessions.filter(s=>P.occurs(s,day)).sort((a,b)=>a.time.localeCompare(b.time))
const nextDate=(s,day=today())=>P.dates(s).find(d=>d>=day)||P.dates(s).at(-1)||s.date
const shortDate=date=>P.dateLabel(date,{weekday:'short',month:'short',day:'numeric'})
function toast(msg) {
  clearTimeout(timer)
  $('#toast').classList.remove('show')
  const target=modal.open?$('#modal-toast'):$('#toast')
  target.textContent=msg
  target.classList.add('show')
  timer=setTimeout(()=>target.classList.remove('show'),3500)
}
function fail(e) {
  const msg=e.message||'Something went wrong. Try again.'
  if(!modal.open)return toast(msg)
  const el=$('#error')
  el.textContent=msg
  el.hidden=false
  el.scrollIntoView({block:'nearest'})
}
function release(){
  const soundPreview=$('#ambient-preview');if(soundPreview?.dataset.objecturl){soundPreview.pause();URL.revokeObjectURL(soundPreview.dataset.objecturl)}
  if(viewerURL) URL.revokeObjectURL(viewerURL)
  viewerURL=null
}
function hide(){
  release()
  modal.close()
  if(typeof DayleafThemes!=='undefined')DayleafThemes.apply(data?.profile,false)
}
function show(title,content,onSubmit,wide=false){
  release()
  modal.className=wide?'wide':''
  modal.innerHTML=`<div class="dialog-head"><h2 id="modal-title" tabindex="-1">${esc(title)}</h2>${smallBtn('close','Close','close')}</div>
  <div id="modal-toast" role="status" aria-live="polite"></div><form id="form"><div id="error" class="error" role="alert" hidden></div>${content}</form>`
  applyCharacterArt(modal,data?.profile)
  $('#form').onsubmit=async event=>{
    event.preventDefault()
    if(!onSubmit||saving)return
    try{await onSubmit(new FormData(event.currentTarget),event.currentTarget)}catch(e){fail(e)}
  }
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
  modal.querySelector('[autofocus],#modal-title')?.focus({preventScroll:true})
}
function confirmChange(title,content,yes,onYes,back){
  backAction=back
  show(title,`<p>${content}</p>${foot(button('back','Cancel','','primary'),'<button class="btn danger" type="submit">'+esc(yes)+'</button>')}`,onYes)
  modal.classList.add('glossy-confirm');modal.querySelector('[data-act=back]')?.focus({preventScroll:true})
}
async function update(change,files=[],remove=[],reset=false){
  if(saving)throw Error('A change is already being saved.')
  saving=true
  try{
    const next=reset?{...S.empty(),revision:data.revision}:structuredClone(data)
    change(next)
    data=await S.save(next,files,remove,reset)
    if(reset&&typeof pauseProgressSyncForRestore==='function')pauseProgressSyncForRestore()
    render()
  }finally{saving=false}
}
function download(blob,filename){
  if(!blob)throw Error('This file could not be found.')
  const url=URL.createObjectURL(blob)
  const a=document.createElement('a')
  a.href=url
  a.download=filename.replace(/[/\\:*?"<>|\u0000-\u001f]/g,'_')
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
async function copy(text){
  try{await navigator.clipboard.writeText(text)}
  catch{
    const area=document.createElement('textarea')
    area.value=text
    ;(modal.open?modal:main).append(area)
    area.select()
    const result=document.execCommand('copy')
    area.remove()
    if(!result)throw Error('Select the text and copy it using your device.')
  }
  toast('Copied to clipboard')
}
function goto(view) {
  hide()
  tab=view
  search=''
  kind='all'
  if(typeof resetMaterialFilters==='function')resetMaterialFilters()
  if(view==='schedule')selectedDay=today()
  render()
  window.scrollTo({top:0,behavior:'instant'})
  main.focus({preventScroll:true})
}
function requireProfile(next) {
  if(data.profile)return next()
  afterProfile=next
  quiz()
}
// Shared illustration helper. Each view renders a fresh foreground element, so its
// short CSS entrance runs each time, without animating the logo or changing layout.
// Release-ready companion files are enabled individually after inspecting their
// transparent cutouts. Null is intentional: the original illustration remains
// intact, and no missing image is fetched or put in the offline cache.
const glossyCompanionAssets=Object.freeze({walk:'green/guy-walk.png',study:'green/guy-study.png'})
// A visual preference, never inferred from names or account identity. Unknown
// legacy values retain the original lady. Guest welcome keeps both characters.
const characterArtNames=['walk','study','read','paint','grow','audio','ask']
const characterObjects={walk:'notebook',study:'notebook',read:'notebook',paint:'tiles',grow:'tiles',audio:'glass',ask:'notebook'}
function characterPreference(profile){return ['female','male','neutral'].includes(profile?.character)?profile.character:'female'}
function characterArtPath(path,preference){
  const matched=/^green\/(walk|study|read|paint|grow|audio|ask)\.png(.*)$/.exec(path)
  if(!matched)return path
  const name=matched[1]
  return preference==='male'?'green/guy-'+name+'.png'+matched[2]:preference==='neutral'?'green/'+characterObjects[name]+'.png'+matched[2]:path
}
function applyCharacterArt(root,profile){
  if(!root?.querySelectorAll||!profile)return
  const choice=characterPreference(profile)
  for(const img of root.querySelectorAll('img[src]')){
    // Only Dayleaf's known decorative illustrations, never learner covers/files.
    if(img.hasAttribute?.('data-choice-art'))continue
    const original=img.getAttribute('data-dayleaf-character-art')||img.getAttribute('src')
    if(!/^green\/(walk|study|read|paint|grow|audio|ask)\.png(?:[?#].*)?$/.test(original||''))continue
    img.setAttribute('data-dayleaf-character-art',original)
    const next=characterArtPath(original,choice)
    if(img.getAttribute('src')!==next)img.setAttribute('src',next)
  }
}
function glossyArt(name,classes='',companions=glossyCompanionAssets){
  const profile=typeof data!=='undefined'?data?.profile:null
  const companion=(!profile&&classes.split(/\s+/).includes('glossy-'+name)&&companions[name])||null
  const pair=companion?' glossy-companion-pair':''
  const original='green/'+name+'.png'
  return '<figure class="glossy-art '+classes+pair+'" aria-hidden="true"><img src="'+esc(profile?characterArtPath(original,characterPreference(profile)):original)+'"'+(profile&&characterArtNames.includes(name)?' data-dayleaf-character-art="'+original+'"':'')+' alt="" decoding="async" draggable="false">'+(companion?'<img class="glossy-companion" src="'+esc(companion)+'" alt="" decoding="async" draggable="false">':'')+'</figure>'
}
// Some screen-specific modules update their own fragments after rendering.
if(typeof MutationObserver!=='undefined'&&typeof document!=='undefined'){
  const characterObserver=new MutationObserver(()=>{
    const profile=typeof data!=='undefined'?data?.profile:null
    if(profile){applyCharacterArt(document,profile)}
  })
  characterObserver.observe(document.documentElement,{childList:true,subtree:true})
}
function renderEntryGate(){
  $('#bar').__dayleafShellKey=''
  $('#bar').innerHTML='<div class="wrap top startup-top"><span class="logo"><img src="day-leaf-wordmark.webp" width="1086" height="362" alt="DayLeaf" fetchpriority="high"></span>'+button('data','Restore a backup','download','text')+'</div>'
  main.dataset.view='welcome'
  main.innerHTML='<section class="glossy-hero glossy-welcome"><div class="glossy-copy"><div class="eyebrow">Your personal study space</div><h1>Learn at <br><span class="glaze">your pace.</span></h1><p class="glossy-lead">Keep your books, notes and recordings together. Read, listen or practise when you have time.</p><div class="row glossy-actions">'+button('glossyStart','Get started','','primary')+button('januarySampleDay','Try a lesson','book','text')+'</div></div>'+glossyArt('walk','glossy-walk')+'</section>'
  document.title='Welcome · DayLeaf'
}
function layoutMenu(label,items,classes=''){
  return '<details class="layout-menu '+classes+'"><summary>'+esc(label)+'</summary><div class="layout-menu-body">'+items+'</div></details>'
}
function mainNavigationKey(){
  return tab==='progress'&&typeof window!=='undefined'&&window.reviewMainNav?.()==='games'?'playLearn':tab
}
function syncMainNavigation(){
  const current=mainNavigationKey()
  for(const item of document.querySelectorAll?.('#bar nav[aria-label="Main"] [data-act]')||[]){
    if(item.dataset.act===current)item.setAttribute('aria-current','page')
    else item.removeAttribute('aria-current')
  }
  document.title=(current==='playLearn'?'Play & Learn':cap(tab))+' · Dayleaf'
}
// Each verified asset set contains the exact six sculpted words.
const raisedNavWorlds=new Set(['emerald-glass', 'light-prism', 'obsidian-observatory', 'jade-dominoes', 'magnetic-desk', 'secret-drawer', 'ink-garden', 'leaf-leather', 'paper-theatre', 'living-book', 'silk-current', 'emerald-stitch', 'pearl-garden', 'botanical-porcelain', 'pressed-nature'])
const raisedNavWidths={today:66,library:72,schedule:91,progress:91,playLearn:116,learnNow:101}
function installRaisedNav(){
  // Plain text is the default; raised lettering remains an Appearance choice.
  if(data.profile?.navAppearance!=='carved')return
  const world=document.documentElement.dataset.designWorld
  if(!raisedNavWorlds.has(world))return
  for(const item of document.querySelectorAll('#bar nav[aria-label="Main"] > .btn.navlink[data-act]')){
    const key=item.dataset.act,width=raisedNavWidths[key]
    if(!width)continue
    const art=document.createElement('img')
    art.className='nav-art';art.alt='';art.setAttribute('aria-hidden','true');art.draggable=false
    art.decoding='async';art.style.setProperty('--nav-art-width',width+'px')
    art.addEventListener('load',()=>{if(art.naturalWidth>0&&art.naturalHeight>0)item.classList.add('nav-art-ready')},{once:true})
    art.addEventListener('error',()=>{item.classList.remove('nav-art-ready');art.remove()},{once:true})
    item.append(art)
    art.src='artwork/nav/'+key+'.webp'
  }
}
function render(){
  if((!['library','today'].includes(tab)||!data.profile)&&typeof DayleafCovers!=='undefined')DayleafCovers.clear()
  if((!['library','today'].includes(tab)||!data.profile)&&typeof DayleafBookMetadata!=='undefined')DayleafBookMetadata.clear()
  const p=data.profile
  DayleafThemes.apply(p,true)
  try{if(p)localStorage.setItem('dayleaf-has-profile','1');else localStorage.removeItem('dayleaf-has-profile')}catch{}
  document.documentElement.classList.toggle('known-learner',!!p)
  main.removeAttribute('aria-busy')
  if(!p){renderEntryGate();return}
  if(typeof applyDeviceSettings==='function')applyDeviceSettings()
  const glossyBar=$('#bar'),shellKey=JSON.stringify([p.name||'',navigator.onLine,typeof DayleafGames!=='undefined'])
  if(glossyBar.__dayleafShellKey!==shellKey){glossyBar.__dayleafShellKey=shellKey
  glossyBar.innerHTML=`<div class="wrap top">
    <button class="logo" data-act="today" aria-label="DayLeaf home"><img src="day-leaf-wordmark.webp" width="1086" height="362" alt="" fetchpriority="high"></button>
    <nav aria-label="Main">${[['today','Today','home'],['library','Library','library'],['ask','Ask','chat'],['schedule','Schedule','schedule'],['progress','Progress','progress'],...(typeof DayleafGames!=='undefined'?[['playLearn','Play','playgame']]:[])].map(([key,label,ico])=>button(key,label,ico,'navlink',(mainNavigationKey()===key?'aria-current="page" ':'')+(key==='schedule'?'aria-label="Schedule"':''))).join('')}</nav>
    <div class="tools">${!navigator.onLine?'<span class="offline-chip">Offline</span>':''}
      ${smallBtn('learnNow','Learn now','sparkle','aria-haspopup="dialog"')}
      ${smallBtn('quickFind','Find anything','search')}
      ${button('profile',esc(p.name?.trim()?.charAt(0).toUpperCase()||'M'),'','gallery-account','aria-label="My account"')}
    </div>
  </div>`
  }
  // January navigation uses readable text while retaining the raised brand wordmark.
  main.dataset.view=tab
  main.dataset.studyStyle=DayleafThemes.resolve({type:p.type}).id
  if(tab==='today'){overview();if(typeof DayleafStudyProfile!=='undefined')DayleafStudyProfile.render(main,p)}
  if(tab==='library')library()
  if(tab==='ask'&&typeof DayleafAsk!=='undefined')DayleafAsk.render()
  if(tab==='schedule')schedule()
  if(tab==='progress'&&typeof progressView==='function')progressView()
  applyCharacterArt(main,p)
  syncMainNavigation()
  if(tab==='today'&&typeof DayleafBookMetadata!=='undefined')DayleafBookMetadata.refresh(main,data.materials)
  if(tab==='today'&&typeof DayleafCovers!=='undefined')DayleafCovers.refresh(main,data.materials)
}
function card(s,day,isNext=false) {
  const part=D.period(s.time),tag=attrs(s,day)
  const finished=done(s,day),ready=data.outputs.some(o=>o.session===s.id&&o.day===day)
  const format=D.formats[s.formats[0]]
  const artKey={audio:'audio',video:'video',reading:'books'}[s.formats[0]]||'notes'
  const cover='<img class="session-object" src="artwork/material-'+artKey+'.webp" alt="" width="320" height="320" loading="'+(isNext?'eager':'lazy')+'" draggable="false">'
  return `<article class="session ${part}">
    <div class="cover">${cover}
      <div class="time">${I(part,18)}${D.timeLabel(s.time)}</div>
      ${finished?'<div class="completed">'+I('check',16)+' Done</div>':''}
    </div>
    <div class="cardcopy">
      <div class="meta"><span>${I(format.icon,18)}${s.formats.length>1?formatList(s):format.name}</span><i></i>${s.minutes} min</div>
      <h2>${esc(s.title)}</h2>
      <p>${esc(s.path)} <span>·</span> ${esc(s.goal)}</p>
      <div class="cardfoot">${button('session',ready?'Open lesson':s.demo?'Try this lesson':isNext?'Start or carry on':'Open lesson',ready?'book':'sparkle','open',tag)}
      ${smallBtn('more','Options for '+s.title,'more',tag)}</div>
    </div></article>`
}
function canHaveBookCover(m){return !!m?.file&&(/\.(epub|pdf)$/i.test(m.filename||'')||['application/epub+zip','application/pdf'].includes(m.mime))}
function bookDisplayTitle(m){return canHaveBookCover(m)&&typeof DayleafBookMetadata!=='undefined'?DayleafBookMetadata.title(m):m.title}
function bookDisplayAuthor(m){return canHaveBookCover(m)?(typeof DayleafBookMetadata!=='undefined'?DayleafBookMetadata.byline(m):(m.author||'Author not listed')):''}
function bookShelfTitle(m){const title=bookDisplayTitle(m);return typeof DayleafBookMetadata!=='undefined'?DayleafBookMetadata.shortTitle(title):title}
function bookTitleAttrs(m,short=false){
  const full=short?' title="'+esc(bookDisplayTitle(m))+'"':''
  return full+(canHaveBookCover(m)?' data-book-meta-title="'+esc(m.id)+'"'+(short?' data-book-meta-short="true"':''):'')
}
function bookShelfAccessAttrs(m,prefix=''){
  const full=prefix+bookDisplayTitle(m)+(canHaveBookCover(m)?' — '+bookDisplayAuthor(m):'')
  return ' aria-label="'+esc(full)+'" title="'+esc(full)+'"'+(canHaveBookCover(m)?' data-book-meta-access-id="'+esc(m.id)+'" data-book-meta-access-prefix="'+esc(prefix)+'"':'')
}
function bookAuthorAttrs(m){return canHaveBookCover(m)?' data-book-meta-author="'+esc(m.id)+'"':''}
// Generic material type illustrations (not book covers). The real local
// cover slot and its fallback glyph remain the sole book-cover mechanism.
function materialTypeArt(m){
 return badge(m.kind==='graphic'?'picture':m.kind,m.kind)
}
function coverTone(m){const key=String(m.id||m.title||'');return Array.from(key).reduce((n,c)=>(n*31+c.charCodeAt(0))%4,0)}
function sourceRow(m,shelf=false) {
  const words=String(m.body||'').trim().split(/\s+/).filter(Boolean).length
  const meta=m.demo?'Example':m.file?bytes(m.bytes):m.link?'Web link':plural(words,'word')
  if(tab==='library'&&libraryPage==='sources'&&typeof libraryMaterialState==='function'){
    const status=libraryMaterialState(m),icon=materialTypeArt(m)
    const cover=shelf&&canHaveBookCover(m)?`<span class="book-cover-slot library-cover glossy-cover" data-cover-tone="${coverTone(m)}" aria-hidden="true" data-book-cover-id="${esc(m.id)}">${icon}<span class="glossy-cover-fallback"><span class="january-cover-title"${bookTitleAttrs(m)}>${esc(bookDisplayTitle(m))}</span><small${bookAuthorAttrs(m)}>${esc(bookDisplayAuthor(m))}</small></span></span>`:icon
    const readBook=shelf&&canHaveBookCover(m)&&typeof readerEligible==='function'&&readerEligible(m)
    return `<button class="source-row library-source-row" data-act="source" data-id="${esc(m.id)}"${shelf?bookShelfAccessAttrs(m,'Details for '):''}>
      ${cover}
      <span class="library-source-copy"><strong class="library-book-title"${bookTitleAttrs(m)}>${esc(bookDisplayTitle(m))}</strong>${canHaveBookCover(m)?`<small class="library-book-authors"${bookAuthorAttrs(m)}>${esc(bookDisplayAuthor(m))}</small>`:''}<small class="library-book-format">${esc(D.kinds[m.kind])} · ${esc(meta)}</small></span>
      <span class="library-status ${status.ready?'library-ready':'library-pending'}">${readBook?(m.readerState?'Continue reading':'Read book'):esc(status.label)}</span>${I('right',16)}
    </button>`
  }
  return `<button class="source-row" data-act="source" data-id="${esc(m.id)}">
      ${badge(m.kind==='graphic'?'picture':m.kind,m.kind)}
      ${canHaveBookCover(m)?`<span class="source-name book-source-name"><strong${bookTitleAttrs(m)}>${esc(bookDisplayTitle(m))}</strong><small${bookAuthorAttrs(m)}>${esc(bookDisplayAuthor(m))}</small></span>`:`<span class="source-name">${esc(m.title)}</span>`}
      <span class="source-meta">${D.kinds[m.kind]}</span><span class="source-size">${meta}</span>${I('right',16)}
    </button>`
}
function emptyState(title,desc,buttons){
  const libraryArt=title==='Start your library'?'<img class="library-empty-art glossy-person" src="green/read.png" alt="" aria-hidden="true" width="320" height="320" decoding="async" loading="lazy" draggable="false">':''
  return `<div class="empty">${libraryArt}<h2>${title}</h2>${hint(desc)}<div class="row center">${buttons}</div></div>`
}
const januaryListeningArt='artwork/january-listening.png'
function januaryLessonArt(s,output){
  const source=material(s?.sourceIds?.[0]),format=output?.format||s?.formats?.[0]
  if(format==='audio')return '<img class="january-lesson-art" src="'+januaryListeningArt+'" alt="" draggable="false">'
  if(canHaveBookCover(source))return '<span class="book-cover-slot january-source-cover" data-book-cover-id="'+esc(source.id)+'" aria-hidden="true">'+materialTypeArt(source)+'</span>'
  const picture=format==='video'?'material-video':source?.kind==='book'?'material-books':'material-notes'
  return '<img class="january-lesson-art" src="artwork/'+picture+'.webp" alt="" draggable="false">'
}
function januaryTimeLeft(runtime,position){
  if(!Number.isFinite(runtime)||runtime<=0)return ''
  const n=Math.max(0,Math.ceil(runtime-Math.max(0,Number(position)||0))),minutes=Math.floor(n/60),seconds=n%60
  return (minutes?minutes+' min':'')+(minutes&&seconds?' ':'')+(seconds||!minutes?seconds+' sec':'')+' left'
}
function januarySampleDay(){
  const day=today()
  show('Try a sample day',hint('These three example lessons are a preview. They do not add files, study totals or reminders to your own plan.')+
    [0,1,2].map(i=>{const s=D.sampleSession(i,day);return '<article class="january-sample-row"><h3>'+esc(s.title)+'</h3><p>'+esc(s.focus)+' · '+s.minutes+' min</p>'+button('session','Try this lesson','book','outline',attrs(s,day))+'</article>'}).join('')+foot(button('close','Done')),null,true)
}
// Returning learners see a real next lesson before the rest of the day's tools.
function returningToday(day,sessions,p,t,learningTheme){
  const upcoming=data.sessions.flatMap(s=>P.dates(s).filter(d=>d>day&&!done(s,d)).slice(0,1).map(d=>({s,day:d})))
    .sort((a,b)=>a.day.localeCompare(b.day)||a.s.time.localeCompare(b.s.time))
  const route=typeof PlanRules!=='undefined'&&PlanRules.dayPath?PlanRules.dayPath(data,day,{zone:zone()}):null
  const next=sessions.find(s=>!done(s,day))
  const picked=route?.next||(next?{s:next,day}:upcoming[0])
  const minutes=sessions.reduce((total,s)=>total+s.minutes,0),complete=sessions.filter(s=>done(s,day)).length
  const outputs=data.outputs||[], canCompare=data.materials.filter(m=>Materials.passages(m).length).length>=2
  const check=data.learner?.checkins?.[day]
  const noActivity=!data.materials.length&&!data.sessions.length&&!outputs.length
  let primary,secondary='',title,detail,eyebrow,selectedOutput,lessonArtwork
  if(picked){
    const s=picked.s,d=picked.day, saved=outputs.filter(o=>o.session===s.id&&o.day===d)
    selectedOutput=picked.output||saved.find(o=>o.file&&['audio','video'].includes(o.format)&&o.id)||saved.find(o=>o.id)
    const audio=selectedOutput?.file&&['audio','video'].includes(selectedOutput.format)
    const seconds=Number(selectedOutput?.resume?.seconds),duration=Number(selectedOutput?.runtimeSeconds)
    const length=audio?januaryTimeLeft(duration,seconds):''
    const resume=audio&&!selectedOutput.resume?.finished&&seconds>0&&(!duration||seconds<duration-.15)
    const at=Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
    const label=selectedOutput?(resume?'Resume at '+at:audio?(selectedOutput.format==='audio'?'Play audio':'Play video'):'Open my saved lesson'):'Prepare lesson'
    primary=selectedOutput?button('output',label,audio?'headphones':'book','primary','data-id="'+esc(selectedOutput.id)+'"'):button('session',label,'book','primary',attrs(s,d))
    if(!primary.includes("leaf-button"))primary=primary.replace('class="btn primary"','class="btn primary leaf-button"').replace('</button>',Art.sprig()+'</button>')
    secondary=s.locked?'':button('moveSession','Move','clock','text',attrs(s,d))
    lessonArtwork=januaryLessonArt(s,selectedOutput)
    title=esc(s.title)
    eyebrow=(resume?'Continue your unfinished lesson'+(d===day?'':' · '+esc(shortDate(d))):d===day?(s.startedAt?'Started today':'Up next today'):'Next planned lesson · '+esc(shortDate(d)))+' · '+esc(D.timeLabel(s.time))
    detail='<p class="returning-outcome">'+esc(s.focus?.trim()&&s.focus.trim().toLowerCase()!==s.title.trim().toLowerCase()?s.focus.trim():s.goal)+'</p><p class="returning-meta">'+(audio?esc(selectedOutput.audioMode?DayleafAudio.modeLabel(selectedOutput.audioMode):D.formats[selectedOutput.format]?.name||'Audio')+(length?' · '+length:resume?' · Saved at '+at:''):(s.minutes+' min planned'))+(check&&d===day?' · '+esc(check.suggestedMinutes)+' min suggested today':'')+'</p>'
  }else{
    eyebrow=sessions.length?'Today’s plan is complete':'Your day is open'
    title=sessions.length?'All done for today.':'What would you like to learn?'
    detail='<p class="returning-outcome">'+(data.materials.length?'Your material is ready: '+esc(data.materials[0].title)+'. Pick a material and make time for a new lesson.':'Add a book, a note or a recording. Choose one thing you want to learn from it.')+'</p>'
    primary=data.materials.length?button('new','Plan a lesson','plus','primary','data-ids="'+esc(data.materials[0].id)+'"'):button('add','Add material','plus','primary')
    if(!primary.includes("leaf-button"))primary=primary.replace('class="btn primary"','class="btn primary leaf-button"').replace('</button>',Art.sprig()+'</button>')
    secondary=data.materials.length?button('library','Explore my library','library','text'):''
    lessonArtwork=data.materials.length?januaryLessonArt({sourceIds:[data.materials[0].id]},null):'<div class="january-first-art"><img src="artwork/material-books.webp" alt=""/><img src="artwork/material-notes.webp" alt=""/><img src="artwork/material-audio.webp" alt=""/></div>'
  }
  const commonTools=(picked&&!picked.s.locked?button('moveSession','Skip or change date','clock','text',attrs(picked.s,picked.day)):'')+(picked?button('new','Plan a lesson','plus','text'):'')+button('learnerCheckIn','How am I doing?','checkin','text')+button('installApp','Install Dayleaf','download','text');
  const firstName=p.name?.trim()?.split(/\s+/)[0]
  const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:zone(),hour:'2-digit',hourCycle:'h23'}).format(new Date()))
  const greeting=hour<12?'Good morning':hour<18?'Good afternoon':'Good evening'
  const heroTitle=noActivity?'Start with <br><span class="glaze">one thing.</span>':firstName?esc(greeting)+', <br><span class="glaze">'+esc(firstName)+'.</span>':esc(greeting)+'.'
  let description,positionLine=''
  if(noActivity){
    description='Add a book, a note or a recording. You can also try a sample lesson first.'
    primary=button('add','Add a source','plus','primary')
    secondary=button('januarySampleDay','Try a lesson','book','text')
  }else if(picked){
    const seconds=Number(selectedOutput?.resume?.seconds)||0
    const runtime=Number(selectedOutput?.runtimeSeconds)||0
    const inProgress=seconds>0&&!selectedOutput?.resume?.finished&&(!runtime||seconds<runtime-.15)
    description=(inProgress&&runtime>seconds?'You have '+januaryTimeLeft(runtime,seconds)+' in ':'Your '+(picked.day===day?'next lesson':'next planned lesson')+' is ')+'<strong>'+esc(picked.s.title)+'</strong>.'+(inProgress?'':picked.day!==day?'<br><small>'+esc(shortDate(picked.day)+' · '+D.timeLabel(picked.s.time))+'</small>':'')
    if(inProgress){
      const savedAt=Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
      positionLine='<div class="resume-place">'+(runtime>seconds?'<progress aria-label="Lesson position" value="'+seconds+'" max="'+runtime+'"></progress>':'')+'<span>Saved at '+savedAt+'</span></div>'
    }
    primary=selectedOutput?button('output',inProgress?'Resume lesson':'Open lesson',selectedOutput?.format==='audio'?'audio':'book','primary','data-id="'+esc(selectedOutput.id)+'"'):button('session',picked.s.startedAt?'Resume lesson':'Start lesson','book','primary',attrs(picked.s,picked.day))
    secondary=button('schedule','My plan','schedule','text')
  }else{
    description=(sessions.length&&sessions.every(s=>done(s,day))?'All done for today. ':'')+'Choose a topic from your library and learn at your pace.'
    primary=button('learnNow','Learn now','sparkle','primary')
    secondary=button('schedule','My plan','schedule','text')
  }
  const nextItem=sessions.find(s=>!done(s,day)&&s.id!==picked?.s.id)
  const upcomingItem=nextItem?{s:nextItem,day}:upcoming.find(item=>item.s.id!==picked?.s.id||item.day!==picked?.day)
  const fold=upcomingItem?'<div class="glossy-fold"><span><strong>Up next</strong> '+(upcomingItem?esc((upcomingItem.day===day?'':shortDate(upcomingItem.day)+' · ')+D.timeLabel(upcomingItem.s.time)+' · '+upcomingItem.s.title):'Your day is open')+'</span>'+button('session','View lesson','book','text',attrs(upcomingItem.s,upcomingItem.day))+'</div>':''
  const hero='<section class="glossy-hero glossy-today'+(noActivity?' glossy-first':'')+'" aria-labelledby="returning-lesson-title"><div class="glossy-copy"><div class="eyebrow">'+(noActivity?'Today':esc(scheduleDateLabel(day,{weekday:'long',day:'numeric',month:'long'})))+'</div><h1 id="returning-lesson-title">'+heroTitle+'</h1><p class="glossy-lead">'+description+'</p>'+positionLine+'<div class="row glossy-actions">'+primary+secondary+'</div></div>'+glossyArt(noActivity?'walk':'study',noActivity?'glossy-walk':'glossy-study')+'</section>'+fold
  if(noActivity){main.innerHTML='<div class="returning-home glossy-home">'+hero+'<details class="glossy-today-details"><summary>More about today</summary><div class="row glossy-actions">'+commonTools+'</div></details><details class="january-profile-more"><summary>My study style</summary><section class="glossy-learning-style"><h2>The '+esc(D.types[p.type].name)+'</h2><p>'+esc(D.types[p.type].short)+'</p>'+button('studyStyleGallery','My study style','person','text')+'</section></details></div>';return}
  const list=sessions.filter(s=>picked?.day!==day||s.id!==picked.s.id)
  const rows=list.map(s=>{
    const ready=outputs.some(o=>o.session===s.id&&o.day===day),finished=done(s,day)
    const status=finished?'Finished':ready?'Saved lesson':'Planned'
    const art=januaryLessonArt(s,outputs.find(o=>o.day===day&&o.session===s.id))
    return '<article class="returning-day-row"><button type="button" class="returning-row-open" data-act="session" '+attrs(s,day)+' aria-label="Open '+esc(s.title)+'"><span class="returning-scene">'+art+'</span><span class="returning-row-copy"><strong>'+esc(s.title)+'</strong><span class="returning-row-status">'+status+'</span></span><span class="returning-row-time">'+esc(D.timeLabel(s.time))+'<small>'+s.minutes+' min</small></span></button></article>'
  }).join('')
  const weekly=typeof Learner!=='undefined'&&Learner.studyGoalSummary?Learner.studyGoalSummary(data,day):null
  const weeklyLine=weekly?.active&&(weekly.goal.sessionsPerWeek||weekly.goal.minutesPerWeek)?'<small class="daily-weekly-goal"><strong>This week:</strong> '+(weekly.goal.sessionsPerWeek?weekly.completedSessions+' / '+weekly.goal.sessionsPerWeek+' finished lessons':'')+(weekly.goal.sessionsPerWeek&&weekly.goal.minutesPerWeek?' · ':'')+(weekly.goal.minutesPerWeek?weekly.completedPlannedMinutes+' / '+weekly.goal.minutesPerWeek+' planned minutes finished':'')+(weekly.met?' · Target reached!':'')+'</small>':'';
  const rhythm=route?'<div class="daily-rhythm"><div class="daily-rhythm-copy"><strong>'+(route.restDay?'Rest day · study if you wish':'Today’s plan')+'</strong><span>'+route.plannedMinutes+' of '+route.goal+' min scheduled'+(route.checkin?' · adjusted from your check-in':'')+'</span></div><progress aria-label="Scheduled minutes compared with daily study target" value="'+Math.min(route.plannedMinutes,route.goal)+'" max="'+route.goal+'"></progress><small>'+route.finishedMinutes+' of '+route.goal+' planned minutes finished.</small><small>'+(route.restDay?'Enjoy your rest, or use a small lesson if you want.':route.remaining?'A little at a time is fine. '+route.remaining+' planned minutes to your target.':'You reached your study target. Rest is part of learning.')+'</small>'+(route.plannedMinutes>route.goal?'<small class="daily-rhythm-warning">Your plan is '+(route.plannedMinutes-route.goal)+' minutes above your target. Move a lesson if you need more space.</small>':'')+weeklyLine+'</div>':'';
  const catchup=route?.recentMissed?'<div class="daily-catchup"><span>'+plural(route.recentMissed,'recent lesson')+' to catch up on. Move one when you have time.</span>'+button('missedSessions','Find time','clock','text')+'</div>':'';
  const weekStart=P.plus(day,-((P.weekDay(day)+6)%7))
  const weekDays=Array.from({length:7},(_,i)=>{const date=P.plus(weekStart,i);const list=forDay(date).filter(s=>!s.demo);return {date,finished:list.some(s=>done(s,date)),planned:list.length>0}})
  const studyDays=weekDays.filter(d=>d.finished).length
  const weekFinished=weekDays.reduce((sum,d)=>sum+forDay(d.date).filter(s=>!s.demo&&done(s,d.date)).length,0)
  const hasWeek=weekDays.some(d=>d.finished||d.planned)
  const study='<div class="gallery-study-grid"><section class="returning-study" aria-label="Study sessions"><div class="returning-section-title"><h2>Today’s sessions</h2>'+button('schedule','Schedule','','text')+'</div><div class="returning-day-list">'+(rows||hint(picked?.day===day?'No other sessions today.':'No study sessions on today’s plan.'))+'</div>'+catchup+'</section><section class="gallery-week" aria-label="This week"><div class="returning-section-title"><h2>Your week</h2>'+button('progress','Progress','','text')+'</div><p class="gallery-week-summary">'+weekFinished+' '+(weekFinished===1?'lesson':'lessons')+' finished over '+studyDays+' '+(studyDays===1?'day':'days')+'</p><div class="gallery-weekdays">'+weekDays.map(d=>'<div class="gallery-weekday '+(d.finished?'finished':d.date===day?'current':d.planned?'planned':'')+'"><span aria-label="'+esc(P.dateLabel(d.date))+': '+(d.finished?'studied':d.planned?'planned':'no lesson')+'">'+(d.finished?I('check',15):d.planned?'·':'')+'</span><small>'+esc(P.dateLabel(d.date,{weekday:'narrow'}))+'</small></div>').join('')+'</div>'+rhythm+'</section></div>'

  const reviews=typeof reviewToday==='function'?reviewToday():''
  const id=learningTheme.id,profileTitle='The '+D.types[p.type].name
  let pathActions='',pathInfo=''
  if(id==='explorer')pathActions=button(canCompare?'connectionPick':'library',canCompare?'Find shared ideas':'Explore my library','search','outline')
  if(id==='planner')pathInfo='<div class="returning-planner-metrics"><span>'+sessions.length+' Sessions</span><span>'+minutes+' Minutes planned</span><span>'+complete+' Completed</span></div>'
  if(id==='maker'&&!reviews)pathActions=button('reviewGenerate','Quiz me','plus','outline')
  if(id==='storyteller'){
    const last=outputs.find(o=>o.format==='audio'&&o.id)||outputs.find(o=>o.id)
    if(last&&last.id!==selectedOutput?.id)pathActions=button('output','Open my saved lesson','headphones','outline','data-id="'+esc(last.id)+'"')
    if(!last)pathInfo='<p>Find your next story in your library.</p>'
  }
  const path='<section class="returning-learning-path '+esc(id)+'-path" aria-label="Your learning style"><span class="kicker">'+I('leaf',17)+' '+esc(profileTitle)+'</span><h2>'+esc(learningTheme.setupTitle||'Make learning yours')+'</h2><p>'+esc(D.types[p.type].short)+'</p>'+pathInfo+(pathActions?pathActions:'')+'</section>'
  const shelf='<section class="recent returning-recent"><div class="section-title"><h2>Recent materials</h2>'+button('library','Open library','','text')+'</div>'+(data.materials.length?data.materials.slice(0,4).map(sourceRow).join(''):hint('Add a book, note, audio recording or video to your library.'))+'</section>'
  main.innerHTML='<div class="returning-home glossy-home">'+hero+'<details class="glossy-today-details"><summary>More about today</summary><div class="row glossy-actions">'+commonTools+'</div>'+(hasWeek?study:'')+'<div class="returning-below">'+path+shelf+'</div>'+reviews+'</details></div>'
}
function overview(){
  const day=today(),sessions=forDay(day),first=!data.sessions.length&&!data.materials.length
  const p=data.profile,examples=first&& !p,t=DayleafThemes.resolve(p),learningTheme=DayleafThemes.resolve(p?{type:p.type}:null)
  if(p){returningToday(day,sessions,p,t,learningTheme);return}
  const list=examples?[0,1,2].map(i=>D.sampleSession(i,day)):sessions
  const future=data.sessions.flatMap(s=>P.dates(s).filter(d=>d>day).slice(0,1)).sort()[0]
  const next=list.find(s=>!done(s,day)), check=data.learner?.checkins?.[day]
  const minutes=list.reduce((total,s)=>total+s.minutes,0)
  const top=`<section class="heading day-hero ${p&&t.picture?'personal-studio-hero':''}" aria-labelledby="day-title">
    <div class="eyebrow">${I('today',17)} ${P.dateLabel(day)}${examples?'<span class="sample">Sample day</span>':''}</div>
    <h1 id="day-title">Today’s plan</h1>${p?'<p class="learner-theme-label">'+esc(learningTheme.title)+'</p>':''}
    <div class="row">${button('new','Plan a lesson','plus','primary')}${button('weekPlan','Plan my week','schedule')}</div>
    ${p&&t.picture?'<figure class="learning-hero-picture raised-profile-picture"><img src="'+esc(t.cutout||t.picture)+'" alt="'+esc(t.pictureAlt)+'" width="960" height="640" fetchpriority="high"><figcaption>'+esc(t.name)+'</figcaption></figure>':''}
    <div class="hero-foliage" aria-hidden="true"><img class="hero-raised-leaf leaf-left" src="raised-hero-leaf.webp" alt="" width="640" height="960"><img class="hero-raised-leaf leaf-right" src="raised-hero-leaf.webp" alt="" width="640" height="960"><img class="hero-raised-leaf leaf-centre" src="raised-hero-leaf.webp" alt="" width="640" height="960" fetchpriority="high"></div>
  </section>`
  const tools=`<section class="day-toolbar" aria-label="Study controls">
    <div class="row"><h2>Study sessions</h2>${minutes?'<span class="day-length">'+I('clock',16)+minutes+' min</span>':''}</div>
    <div class="row">${sessions.length?button('export','Save to calendar','schedule','outline','data-mode="today"'):''}${button('learnerCheckIn','How am I doing?','checkin')}${button('missedSessions','Catch me up','catchup')}</div>
  </section>`
  const focus=next&&!examples?`<section class="today-focus" aria-label="Next useful action">
    <div><span class="kicker">Up next · ${D.timeLabel(next.time)}</span><h2>${esc(next.title)}</h2>
    <p>${esc(next.goal)} · ${next.minutes} min${check?' · '+check.suggestedMinutes+' min suggested today':''}</p></div>
    <div class="row">${button('session','Start or carry on','book','primary',attrs(next,day))}${button('moveSession','Move or skip','clock','outline',attrs(next,day))}</div>
  </section>`:''
  const cards=list.length?`<section class="cards" aria-label="${examples?'Example sessions':'Study sessions'}">${list.map(s=>card(s,day,s===next)).join('')}</section>`:
    emptyState('Your day is open',future?'Your next session is on '+P.pretty(future)+'.':'Pick some reading, a talk or your own notes to start a lesson.',
      (future?button('showDay','See my next lesson','schedule','outline','data-day="'+future+'"'):button('add','Add to library','plus'))+button('samples','Try a practice day','sparkle','text'))
  const recent=examples?D.sampleSources():data.materials.slice(0,4)
  const shelf=`<section class="recent"><div class="section-title"><h2>${examples?'Sample materials':'Recent materials'}</h2>${button(examples?'add':'library',examples?'Add to library':'Open library',examples?'plus':'','text')}</div>
    ${recent.length?recent.map(sourceRow).join(''):hint('Add a book, note, audio recording or video to your library.')}</section>`
  const isExplorer=p?.type===0
  const canCompare=isExplorer&&data.materials.filter(m=>Materials.passages(m).length).length>=2
  const profileCard=isExplorer?`<aside class="profilecard explorer-profile" aria-label="Your learning style">
    <div class="explorer-profile-copy"><div class="kicker">${I('leaf',17)} Your learning style</div>
    <h2>The Explorer</h2>
    <p>${esc(D.types[0].short)}</p>
    <div class="explorer-profile-actions">${button(canCompare?'connectionPick':'library',canCompare?'Find shared ideas':'Explore my library','search','primary')}${button('profile','My study style','','text')}</div>
    </div>${themeArtwork(t)}</aside>`:`<aside class="profilecard"><div>
    <div class="kicker">${I('leaf',17)} Learning profile</div>
    <h2>${p?'The '+D.types[p.type].name:'Make it yours'}</h2>
    <p>${p?D.types[p.type].short:'Answer a few questions to tailor your NotebookLM prompts to you.'}</p>
    ${p?'<span class="theme-caption">'+esc(t.name)+' · '+esc(t.tone)+'</span>':''}
    <div class="theme-profile-actions">${button('profile',p?'My study style':'Set up profile','',p?'outline':'primary')}${p&&learningTheme.act!=='profile'?button(learningTheme.act,learningTheme.action,learningTheme.icon,'text'):''}</div></div>${p?themeArtwork(t):Art.books()}</aside>`

  const reviews=typeof reviewToday==='function'?reviewToday():''
  const below=`<div class="below">${shelf}${profileCard}</div>`
  const guides=button('profileStudioGuide','Show me around','help','text')
  // The same tools stay available for every learner, but the home flow follows the chosen study approach.
  function setup(){
    if(!p)return ''
    const guideTitle=esc(learningTheme.setupTitle||'Make learning yours'),guideCopy=esc(learningTheme.setupCopy||'Make this space work for you.')
    if(learningTheme.id==='explorer'){
      return `<section class="learning-path explorer-path" aria-label="Explorer starting point"><div class="path-main"><span class="kicker">${I('search',18)} Discover something new</span><h2>${guideTitle}</h2><p>${guideCopy}</p></div><div class="path-actions">${button(canCompare?'connectionPick':'add',canCompare?'Find shared ideas':'Add to library','search','primary')}${guides}</div></section>`
    }
    if(learningTheme.id==='planner'){
      const complete=list.filter(s=>done(s,day)).length
      return `<section class="learning-path planner-path" aria-label="Planner starting point"><div class="path-main"><span class="kicker">${I('schedule',18)} A clear view of today</span><h2>${guideTitle}</h2><p>${guideCopy}</p></div><div class="planner-metrics"><div><strong>${list.length}</strong><span>Sessions</span></div><div><strong>${minutes}</strong><span>Minutes planned</span></div><div><strong>${complete}</strong><span>Completed</span></div></div><div class="path-actions">${button('weekPlan','Plan my week','schedule','primary')}${guides}</div></section>`
    }
    if(learningTheme.id==='maker'){
      return `<section class="learning-path maker-path" aria-label="Maker starting point"><div class="path-main"><span class="kicker">${I('edit',18)} Your practical workshop</span><h2>${guideTitle}</h2><p>${guideCopy}</p></div><div class="workshop-steps"><span><strong>Learn</strong> Open a lesson</span><span><strong>Try</strong> Create practice</span><span><strong>Review</strong> Check your progress</span></div><div class="path-actions">${button('reviewGenerate','Quiz me','plus','primary')}${guides}</div></section>`
    }
    if(learningTheme.id==='storyteller'){
      const last=data.outputs?.find(o=>o.format==='audio')||data.outputs?.[0]
      return `<section class="learning-path storyteller-path" aria-label="Storyteller starting point"><div class="path-main"><span class="kicker">${I('book',18)} Your next chapter</span><h2>${guideTitle}</h2><p>${guideCopy}</p></div><div class="story-chapter"><strong>${esc(last?.title||'Find your next story')}</strong><span>${last?'A saved lesson awaits.':'Add a book or a note, then create a conversation.'}</span></div><div class="path-actions">${last?button('output','Open my saved lesson','headphones','primary','data-id="'+esc(last.id)+'"'):button('library','Explore my library','book','primary')}${guides}</div></section>`
    }
    return ''
  }
  const path=setup()
  const study=focus+tools+cards
  if(learningTheme.id==='maker')main.innerHTML=top+path+reviews+study+below
  else if(learningTheme.id==='storyteller')main.innerHTML=top+path+below+study+reviews
  else main.innerHTML=top+path+study+below+reviews
}
function library() {
  const sources=libraryPage==='sources',reading=libraryPage==='reading',filterCount=sources?libraryFilterCount():0,readable=libraryReadable(data.materials).length
  const views=[['sources','All sources'],['reading','Reading room'],['lessons','Saved lessons']]
  main.innerHTML=`    <section class="library-top" data-library-page="${libraryPage}" aria-label="Library tools">
    <div class="library-title"><div><h1>${sources?'My <span class="glaze">library</span>':reading?'Reading <i>room</i>':'Saved <i>lessons</i>'}</h1></div></div>
    <div class="architecture-library-toolbar"><div class="segmented library-tabs" aria-label="Library views">${views.map(([v,label])=>button('libraryPage',label,'','chip '+(libraryPage===v?'active':''),'data-page="'+v+'" aria-pressed="'+(libraryPage===v)+'"')).join('')}</div>
      <div class="architecture-library-actions">${sources||reading?button('add','Add source','plus','primary','aria-label="Add material"'):button('new','Plan a lesson','plus','primary')}${sources?button('libraryTools','Tools','','text','aria-label="More library tools" aria-haspopup="dialog"'):button('data','My backups','download','text')}</div>
    </div>
    <div class="library-searchline"><label class="search">${I('search',19)}<input id="search" type="search" value="${esc(search)}" placeholder="${sources?'Find a title or author':reading?'Find a book or document':'Search saved lessons'}" aria-label="${sources?'Find a title or author':reading?'Find a book or document':'Search saved lessons'}" maxlength="200"></label>
      ${sources?button('libraryFilters','Filters'+(filterCount?' ('+filterCount+')':''),'','text','aria-haspopup="dialog"'):''}</div>
    <div class="library-quicktools"><p class="library-filter-note library-count" id="library-result-count" role="status" aria-live="polite"></p>${sources?'<label class="glossy-lib-sort">Sort <select id="library-sort" aria-label="Sort library"><option value="recent">Recently added</option><option value="title">Title A–Z</option><option value="author">Author A–Z</option></select></label>':''}</div>
    </section><section class="panel library-results" id="results" aria-label="Library results"></section>`
  $('#search').oninput=e=>{search=e.target.value;results()}
  const sort=$('#library-sort');if(sort){sort.value=glossyLibrarySort;sort.onchange=e=>{glossyLibrarySort=e.target.value;results()}}
  results()
}
function refreshLibraryCovers(){
  if(typeof DayleafCovers!=='undefined')DayleafCovers.refresh($('#results'),data.materials)
  if(typeof DayleafBookMetadata!=='undefined'){
    if(libraryPage==='lessons')DayleafBookMetadata.clear()
    else DayleafBookMetadata.refresh($('#results'),data.materials,()=>{if(tab==='library'&&libraryPage!=='lessons'&&search.trim())results()})
  }
}
function results(){
  if(libraryPage==='reading' && typeof readerRoomRows==='function'){
    $('#results').innerHTML=readerRoomRows(search);
    refreshLibraryCovers();return;
  }
  const lessons=libraryPage==='lessons',items=lessons?data.outputs:data.materials
  const rows=items.filter(m=>(lessons||kind==='all'||m.kind===kind)&&[m.title,m.focus,m.filename,m.body,lessons?D.formats[m.format]?.name:'',lessons?m.audioScript:''].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
  if(!lessons&&typeof materialSearchRows==='function'){
    const content=materialSearchRows(items,search,kind); if(content!==null&&content!==undefined){$('#results').innerHTML=content|| (items.length?emptyState('No matches','Try a different search or filter.',button('clearSearch',libraryFilterCount()?(search.trim()?'Reset search and options':'Reset options'):'Clear search')):emptyState('Start your library','Keep files, web links and written notes in one place.',button('add','Add material','plus','primary')+button('samples','Try a practice day','sparkle','text')));refreshLibraryCovers();return}
  }
  const resultCount=$('#library-result-count');if(resultCount)resultCount.textContent=plural(rows.length,lessons?'saved lesson':'material')+(search.trim()?' found':'')
  const resultMarkup=rows.length?rows.map(m=>lessons?outputRow(m):sourceRow(m)).join(''):
    items.length?emptyState('No matches','Try a different search.',button('clearSearch','Clear search')):
    lessons?emptyState('No lessons yet','Open a session to create or save a lesson. Your saved audio and links appear here.',button('schedule','See my plan','schedule')):
    emptyState('Start your library','Keep files, web links and written notes in one place.',button('add','Add material','plus','primary')+button('samples','Try a practice day','sparkle','text'))
  $('#results').innerHTML=lessons?'<div class="glossy-reading-room"><section class="glossy-reading-list">'+resultMarkup+foot(button('new','Make a lesson','plus','text'))+'</section>'+glossyLibraryArt('audio')+'</div>':resultMarkup
  refreshLibraryCovers()
}
function agendaRow(s,day,compact=false,dayFirst=false) {
  if(compact){
    const complete=done(s,day),locked=!!s.locked
    const sources=(s.sourceIds||[]).map(id=>typeof material==='function'?material(id):null).filter(Boolean)
    const book=sources.find(m=>typeof canHaveBookCover==='function'&&canHaveBookCover(m))
    const formatArt={audio:'audio',video:'video',reading:'books'}[s.formats[0]]||'notes'
    const cover=book
      ? '<span class="jan-agenda-cover" data-book-cover-id="'+esc(book.id)+'" aria-hidden="true">'+badge('book','book')+'</span>'
      : '<span class="jan-agenda-cover" aria-hidden="true"><img src="artwork/material-'+formatArt+'.webp" alt="" width="320" height="320" loading="lazy"></span>'
    return `<div class="schedule-agenda-row"><button class="schedule-agenda-open agenda" data-act="session" ${attrs(s,day)}>
      <span class="gallery-agenda-time">${esc(D.timeLabel(s.time).replace(':00','').toLowerCase())}</span>${cover}
      <span class="gallery-agenda-title"><strong>${esc(s.title)}</strong>
        <small>${formatList(s)} · ${s.minutes} min${complete?' · Finished':locked?' · Locked':s.days.length?' · Repeating':''}</small></span></button>
      ${!complete?button('moveSession',locked?'Locked':'Move','','text schedule-move',attrs(s,day)+' aria-label="'+(locked?'Locked: ':'Move or skip: ')+esc(s.title)+'"'):''}</div>`
  }
  return `<button class="agenda" data-act="session" ${attrs(s,day)}>${badge(D.period(s.time),D.period(s.time))}
  <span><strong>${esc(s.title)}</strong><small>${dayFirst?scheduleDateLabel(day,{day:'numeric',month:'short',year:'numeric'}):shortDate(day)} · ${D.timeLabel(s.time)} · ${s.minutes} min</small>
  <small>${formatList(s)} · ${s.days.length?'Repeating':'Once'}${done(s,day)?' · Done':''}</small></span>${I('right',18)}</button>`
}
let scheduleMonthOpen
function scheduleDateLabel(d,options){return new Date(P.stamp(d)).toLocaleDateString('en-GB',{timeZone:'UTC',...options})}
// The week is anchored to the selected local calendar day, not UTC midnight.
function scheduleWeek(day){
  const monday=P.plus(day,-((P.weekDay(day)+6)%7))
  return Array.from({length:7},(_,i)=>P.plus(monday,i))
}
function scheduleCapacity(list,day){
  const actual=list.filter(s=>!s.demo)
  const base=Number(data.planPrefs?.dailyMinutes||data.profile?.studyMinutes||60)
  const suggested=Number(data.learner?.checkins?.[day]?.suggestedMinutes)
  const limit=Math.max(1,Math.min(240,Number.isFinite(base)&&base>0?Math.round(base):60,suggested>0&&Number.isFinite(suggested)?Math.round(suggested):240))
  const planned=actual.reduce((n,s)=>n+s.minutes,0),finished=actual.filter(s=>done(s,day))
  return {limit,planned,free:Math.max(0,limit-planned),over:Math.max(0,planned-limit),finished:finished.length,finishedMinutes:finished.reduce((n,s)=>n+s.minutes,0)}
}
function schedule(){
  const day=selectedDay||today(), start=day.slice(0,8)+'01',offset=(P.weekDay(start)+6)%7
  const next=P.plus(start,32).slice(0,8)+'01'
  const count=Math.ceil(((P.stamp(next)-P.stamp(start))/86400000+offset)/7)*7
  const days=Array.from({length:count},(_,i)=>P.plus(start,i-offset))
  const list=forDay(day).filter(s=>!s.demo), isToday=day===today()
  const ordered=data.sessions.filter(s=>!s.demo&&P.dates(s).length>0).sort((a,b)=>((nextDate(a)<today())-(nextDate(b)<today()))||(nextDate(a)+a.time).localeCompare(nextDate(b)+b.time))
  const calendarState=typeof DayleafCalendarUI!=='undefined'&&DayleafCalendarUI.summary?DayleafCalendarUI.summary():'Not connected'
  const opened=!!scheduleMonthOpen
  const capacity=scheduleCapacity(list,day)
  const missed=typeof PlanRules!=='undefined'?PlanRules.missed(data.sessions,data.done,Date.now(),zone()).length:0
  const zoneName=zone().split('/').at(-1).replaceAll('_',' ')
  const weekday=scheduleDateLabel(day,{weekday:'long'}),fullDate=weekday+' '+scheduleDateLabel(day,{day:'numeric',month:'long'}),dateText=scheduleDateLabel(day,{month:'short',day:'numeric'})
  const scheduleAgenda=s=>{
    const complete=done(s,day),locked=!!s.locked,format=D.formats[s.formats[0]],icon=format?.icon||'book';
    return `<div class="schedule-agenda-row"><button class="schedule-agenda-open agenda" data-act="session" ${attrs(s,day)}>
      <span class="glossy-agenda-icon" aria-hidden="true">${I(icon,24)}</span><span class="gallery-agenda-title"><strong>${esc(s.title)}</strong><small>${esc(D.timeLabel(s.time).replace(':00','').toLowerCase())} · ${s.minutes} min${complete?' · Finished':locked?' · Locked':s.days.length?' · Repeating':''}</small></span><span class="glossy-agenda-arrow" aria-hidden="true">${I('right',20)}</span></button>
      ${!complete?button('moveSession',locked?'Locked':'Move','','text schedule-move',attrs(s,day)+' aria-label="'+(locked?'Locked: ':'Move or skip: ')+esc(s.title)+'"'):''}</div>`;
  }
  main.innerHTML=`<div class="schedule-page january-schedule glossy-schedule">
    <div class="schedule-grid schedule-refined jan-schedule-grid">
      <section class="panel schedule-selected" aria-labelledby="schedule-selected-title">
        <div class="schedule-date-label glossy-schedule-heading"><div><span class="kicker">My schedule · ${esc(scheduleDateLabel(day,{year:'numeric',month:'long'}))}</span><h1 id="schedule-selected-title" aria-label="${esc(fullDate)}">${esc(weekday)}, <i>${esc(dateText)}.</i></h1></div></div>
        <div class="jan-monthtools">
          <details class="panel month schedule-month" id="schedule-month" ${opened?'open':''}>
            <summary class="schedule-month-summary" aria-label="Month calendar, ${scheduleDateLabel(day,{year:'numeric',month:'long'})}"><strong>${scheduleDateLabel(day,{year:'numeric',month:'long'})}</strong></summary>
            <div class="section-title"><label class="schedule-date-input"><span>Go to a date</span><input aria-label="Choose a date" type="date" lang="en-GB" id="schedule-date" value="${day}" min="2000-01-01" max="2099-12-31"></label>
              <div class="row tight">${smallBtn('scheduleDate','Previous month','left','data-day="'+P.plus(start,-1).slice(0,8)+'01" data-focus="month-prev"')}${smallBtn('scheduleDate','Next month','right','data-day="'+next+'" data-focus="month-next"')}</div>
            </div>
            <div class="grid">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>'<span>'+d+'</span>').join('')}
            ${days.map(d=>{
              const n=forDay(d).filter(s=>!s.demo).length
              return `<button class="day ${d===day?'chosen':''} ${d===today()?'current':''} ${d<start||d>=next?'outside':''}" data-act="scheduleDate" data-day="${d}" data-focus="month-day" aria-pressed="${d===day}"${d===today()?' aria-current="date"':''} aria-label="${scheduleDateLabel(d,{year:'numeric',month:'short',day:'numeric'})}, ${plural(n,'session')}${d===today()?', Today':''}${d===day?', Selected':''}">${Number(d.slice(-2))}${n?'<small>'+n+'</small>':''}</button>`
            }).join('')}</div>
            <p class="hint schedule-month-key">Outline: today · Filled: selected date · Small number: sessions</p>
          </details>
          <div class="jan-week-nav" aria-label="Choose a week">
            ${smallBtn('scheduleDate','Previous week','left','data-day="'+P.plus(day,-7)+'" data-focus="previous"')}
            ${button('scheduleDate','Today','','text schedule-today','data-day="'+today()+'" data-focus="today"'+(isToday?' aria-current="date"':''))}
            ${smallBtn('scheduleDate','Next week','right','data-day="'+P.plus(day,7)+'" data-focus="next"')}
          </div>
        </div>
        <div class="jan-week-strip" aria-label="Days in the selected week">
          ${scheduleWeek(day).map(d=>'<button class="jan-week-day'+(d===day?' chosen':'')+(d===today()?' current':'')+'" data-act="scheduleDate" data-day="'+d+'" data-focus="week-day" aria-pressed="'+(d===day)+'"'+(d===today()?' aria-current="date"':'')+' aria-label="'+esc(scheduleDateLabel(d,{weekday:'long',month:'long',day:'numeric',year:'numeric'}))+'"><span>'+esc(scheduleDateLabel(d,{weekday:'short'}))+'</span><strong>'+Number(d.slice(-2))+'</strong></button>').join('')}
        </div>
        ${list.length?list.map(scheduleAgenda).join(''):`<div class="schedule-empty"><p>No sessions planned for this date. Use Plan a lesson to get started.</p></div>`}
        <div class="row glossy-schedule-actions">${button('new','Plan a lesson','plus','primary','data-day="'+day+'"')}${button('studyReminders','Remind me','clock','text')}</div>
        <small class="jan-zone" title="${esc(zone())}">${esc(zoneName)} time</small>
      </section>
      <figure class="jan-schedule-side glossy-schedule-art glossy-learning-art"><img src="green/calendar.png" alt="" width="530" height="530" draggable="false"></figure>
    </div>
    <details class="panel schedule-util layout-panel-disclosure" aria-label="Schedule tools"><summary>Manage my plan</summary>
      <div class="glossy-schedule-detail"><section class="schedule-capacity" aria-labelledby="jan-capacity-title">
          <span class="kicker">${isToday?'Today’s plan':'Selected day’s plan'}</span>
          <h2 id="jan-capacity-title">${capacity.over?plural(capacity.over,'minute')+' over your limit':plural(capacity.free,'minute')+' free'}</h2>
          <p class="schedule-day-total">${capacity.planned} of ${capacity.limit} min planned</p>
          <progress aria-label="Planned study time compared with daily limit" max="${capacity.limit}" value="${Math.min(capacity.planned,capacity.limit)}"></progress>
          <small>${plural(capacity.finished,'lesson')} finished · ${capacity.finishedMinutes} planned minutes in finished lessons</small>
        </section>
        <div class="gallery-schedule-quick" aria-label="Planning shortcuts">
          ${button('weekPlan','Plan my week','schedule','text')}
          <div class="gallery-calendar-link">${button('calendarLive','Google Calendar','schedule','text')}<small>${esc(calendarState)}</small></div>
        </div>
      </div>
      <div class="schedule-util-grid">
        ${missed?button('missedSessions','Catch me up · '+plural(missed,'session'),'clock'):button('missedSessions','Catch me up','clock')}
        ${button('reviewSchedule','What changed?','schedule')}${button('optionalRoutine','Try a sample day','sparkle')}
      </div>
      <div class="schedule-calendar-options">
        <div><strong>Calendar copies</strong><p class="hint">Private and local unless you choose to share.</p></div>
        ${forDay(today()).length?button('export','Save today’s calendar','download','text','data-mode="today"'):''}
        ${data.sessions.length?button('export','Download calendar','download'):''}
        <span class="schedule-sync-status">${esc(calendarState)}</span>
        <p class="hint">Downloaded copies need updating after changes. Google sync needs permission and a reviewed preview.</p>
      </div>
    </details>
    <details class="panel allplans schedule-allplans"><summary><strong>All plans</strong> <span>${plural(ordered.length,'plan')}</span></summary>
      ${ordered.length?ordered.map(s=>agendaRow(s,nextDate(s),false,true)).join(''):hint('Each new one-time or repeating session will appear here.')}</details>
    </div>`
  const month=$('#schedule-month')
  month.ontoggle=()=>{scheduleMonthOpen=month.open}
  $('#schedule-date').onchange=e=>{if(P.isDate(e.target.value))actions.scheduleDate({dataset:{day:e.target.value,focus:'date'}})}
  if(typeof DayleafCovers!=='undefined')DayleafCovers.refresh(main,data.materials||[])
}
Object.assign(actions,{
  januarySampleDay,close:hide,back:()=>backAction?backAction():hide(),today:()=>goto('today'),
  library:()=>{libraryPage='sources';goto('library')},schedule:()=>goto('schedule'),progress:()=>goto('progress'),
  libraryPage:b=>{if(libraryPage===b.dataset.page)return;libraryPage=b.dataset.page;search='';kind='all';resetMaterialFilters();render()},
  clearSearch:()=>{search='';kind='all';if(typeof resetMaterialFilters==='function')resetMaterialFilters();render()},
  showDay:b=>{tab='schedule';selectedDay=b.dataset.day;render()},
  profile:()=>{afterProfile=null;data.profile?profile():quiz()},
  help:()=>help(),data:()=>manageData()
})
