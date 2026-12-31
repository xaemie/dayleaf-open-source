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
  const leaves=cls==='open'||(cls==='primary'&&['new','profile','add','reviewLog','weekPlan'].includes(action))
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
  show(title,`<p>${content}</p>${foot(button('back','Cancel'),submit(yes))}`,onYes)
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
function renderEntryGate(){
  $('#bar').innerHTML='<div class="wrap top startup-top"><span class="logo"><img src="day-leaf-wordmark.webp" width="1086" height="362" alt="Day Leaf" fetchpriority="high"></span></div>'
  main.innerHTML=`<section class="heading day-hero startup-hero" aria-labelledby="startup-title">
    <div class="eyebrow">Make learning your own</div>
    <h1 id="startup-title">Find your way to learn.</h1>
    <p class="startup-intro">Answer three quick questions to find your learning style. You can change it and add personal details later.</p>
    <div class="row">${button('profile','Find my study style','sparkle','primary')}${button('data','Bring back my saved data','download','outline')}</div>
    <div class="hero-foliage" aria-hidden="true"><img class="hero-raised-leaf leaf-left" src="raised-hero-leaf.webp" alt="" width="640" height="960"><img class="hero-raised-leaf leaf-right" src="raised-hero-leaf.webp" alt="" width="640" height="960"><img class="hero-raised-leaf leaf-centre" src="raised-hero-leaf.webp" alt="" width="640" height="960"></div>
  </section>`
  document.title='Learning test · Day Leaf'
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
  if((tab!=='library'||!data.profile)&&typeof DayleafCovers!=='undefined')DayleafCovers.clear()
  if((!['library','today'].includes(tab)||!data.profile)&&typeof DayleafBookMetadata!=='undefined')DayleafBookMetadata.clear()
  const p=data.profile
  DayleafThemes.apply(p,true)
  try{if(p)localStorage.setItem('dayleaf-has-profile','1');else localStorage.removeItem('dayleaf-has-profile')}catch{}
  document.documentElement.classList.toggle('known-learner',!!p)
  main.removeAttribute('aria-busy')
  if(!p){renderEntryGate();return}
  if(typeof applyDeviceSettings==='function')applyDeviceSettings()
  $('#bar').innerHTML=`<div class="wrap top">
    <button class="logo" data-act="today" aria-label="Day Leaf home"><img src="day-leaf-wordmark.webp" width="1086" height="362" alt="Day Leaf" fetchpriority="high"></button>
    <nav aria-label="Main">${[['today','Today','today'],['library','Library','library'],['schedule','Schedule','schedule'],['progress','Progress','progress'],...(typeof DayleafGames!=='undefined'?[['playLearn','Play & Learn','sparkle']]:[])].map(([key,label,ico])=>button(key,label,ico,'navlink',mainNavigationKey()===key?'aria-current="page"':'')).join('')}${button('learnNow','Learn now','sparkle','navlink learn-now','aria-haspopup="dialog"')}</nav>
    <div class="tools">${!navigator.onLine?'<span class="offline-chip">Offline</span>':''}
      ${button('learnNow','Learn now','sparkle','text gallery-mobile-learn','aria-haspopup="dialog"')}
      ${smallBtn('quickFind','Find anything','search')}
      ${typeof actions.profile==='function'?button('profile',esc(p.name?.trim()?.charAt(0).toUpperCase()||'M'),'','gallery-account','aria-label="My account"'):layoutMenu(p?.name?.trim()?.charAt(0).toUpperCase()||'M',button('profile','My study style','person','text')+button('device','Settings and offline access','lock','text')+button('installApp','Install Dayleaf','download','text')+button('help','Help and backups','help','text'),'account-menu gallery-account-menu')}

    </div>
  </div>`
  installRaisedNav()
  main.dataset.view=tab
  main.dataset.studyStyle=DayleafThemes.resolve({type:p.type}).id
  if(tab==='today')overview()
  if(tab==='library')library()
  if(tab==='schedule')schedule()
  if(tab==='progress'&&typeof progressView==='function')progressView()
  syncMainNavigation()
  if(tab==='today'&&typeof DayleafBookMetadata!=='undefined')DayleafBookMetadata.refresh(main,data.materials)
}
function card(s,day,isNext=false) {
  const part=D.period(s.time),tag=attrs(s,day)
  const finished=done(s,day),ready=data.outputs.some(o=>o.session===s.id&&o.day===day)
  const format=D.formats[s.formats[0]]
  const cover=Art.landscape(part,isNext)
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
// Compact captions are only used on book shelves, never the source record or reader.
function bookShelfTitle(m){const title=bookDisplayTitle(m);return canHaveBookCover(m)&&typeof DayleafBookMetadata!=='undefined'?DayleafBookMetadata.shortTitle(title):title}
function bookShelfAccessAttrs(m,prefix=''){if(!canHaveBookCover(m))return '';const full=typeof DayleafBookMetadata!=='undefined'?DayleafBookMetadata.accessLabel(m,prefix):prefix+bookDisplayTitle(m)+' — '+bookDisplayAuthor(m);return ' data-book-meta-access-id="'+esc(m.id)+'" data-book-meta-access-prefix="'+esc(prefix)+'" aria-label="'+esc(full)+'" title="'+esc(full)+'"'}
function bookTitleAttrs(m){return canHaveBookCover(m)?' data-book-meta-title="'+esc(m.id)+'"':''}
function bookAuthorAttrs(m){return canHaveBookCover(m)?' data-book-meta-author="'+esc(m.id)+'"':''}
// Generic material type illustrations (not book covers). The real local
// cover slot and its fallback glyph remain the sole book-cover mechanism.
function materialTypeArt(m){
  const fallback=badge(m.kind==='graphic'?'picture':m.kind,m.kind)
  if(canHaveBookCover(m))return fallback
  const picture={book:'material-books',note:'material-notes',audio:'material-audio',video:'material-video',link:'material-link'}[m.kind]
  if(!picture)return fallback
  return `<span class="badge ${esc(m.kind)} material-art" aria-hidden="true"><img src="artwork/${picture}.webp" alt="" width="320" height="320" decoding="async" loading="lazy" draggable="false"></span>`
}
function sourceRow(m,shelf=false) {
  const words=String(m.body||'').trim().split(/\s+/).filter(Boolean).length
  const meta=m.demo?'Example':m.file?bytes(m.bytes):m.link?'Web link':plural(words,'word')
  if(tab==='library'&&libraryPage==='sources'&&typeof libraryMaterialState==='function'){
    const status=libraryMaterialState(m),icon=materialTypeArt(m)
    const cover=shelf&&canHaveBookCover(m)?`<span class="book-cover-slot library-cover" aria-hidden="true" data-book-cover-id="${esc(m.id)}">${icon}</span>`:icon
    const readBook=shelf&&canHaveBookCover(m)&&typeof readerEligible==='function'&&readerEligible(m)
    return `<button class="source-row library-source-row" data-act="${readBook?'openReader':'source'}" data-id="${esc(m.id)}"${shelf?bookShelfAccessAttrs(m,readBook?'Read ':'Details for '):''}>
      ${cover}
      <span class="library-source-copy"><strong class="library-book-title"${bookTitleAttrs(m)}${shelf&&canHaveBookCover(m)?' data-book-meta-short':''}>${esc(shelf?bookShelfTitle(m):bookDisplayTitle(m))}</strong>${canHaveBookCover(m)?`<small class="library-book-authors"${bookAuthorAttrs(m)}>${esc(bookDisplayAuthor(m))}</small>`:''}<small class="library-book-format">${esc(D.kinds[m.kind])} · ${esc(meta)}</small></span>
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
  const libraryArt=title==='Start your library'?'<img class="library-empty-art" src="artwork/material-books.webp" alt="" aria-hidden="true" width="320" height="320" decoding="async" loading="lazy" draggable="false">':''
  return `<div class="empty">${libraryArt}<h2>${title}</h2>${hint(desc)}<div class="row center">${buttons}</div></div>`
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
  let primary,secondary='',title,detail,eyebrow,selectedOutput
  if(picked){
    const s=picked.s,d=picked.day, saved=outputs.filter(o=>o.session===s.id&&o.day===d)
    selectedOutput=picked.output||saved.find(o=>o.file&&['audio','video'].includes(o.format)&&o.id)||saved.find(o=>o.id)
    const audio=selectedOutput?.file&&['audio','video'].includes(selectedOutput.format)
    const seconds=Number(selectedOutput?.resume?.seconds),duration=Number(selectedOutput?.runtimeSeconds)
    const length=Number.isFinite(duration)&&duration>0?(duration<60?Math.round(duration)+' sec':Math.round(duration/60)+' min'):''
    const resume=audio&&!selectedOutput.resume?.finished&&seconds>0&&(!duration||seconds<duration-.15)
    const at=Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
    const label=selectedOutput?(resume?'Continue at '+at:audio?(selectedOutput.format==='audio'?'Play audio':'Play video'):'Open my saved lesson'):'Prepare lesson'
    primary=selectedOutput?button('output',label,audio?'headphones':'book','primary','data-id="'+esc(selectedOutput.id)+'"'):button('session',label,'book','primary',attrs(s,d))
    primary=primary.replace('class="btn primary"','class="btn primary leaf-button"').replace('</button>',Art.sprig()+'</button>')
    secondary=s.locked?'':button('moveSession','Move or skip','clock','text',attrs(s,d))
    title=esc(s.title)
    eyebrow=(resume?'Continue your unfinished lesson'+(d===day?'':' · '+esc(shortDate(d))):d===day?(s.startedAt?'Started today':'Up next today'):'Next planned lesson · '+esc(shortDate(d)))+' · '+esc(D.timeLabel(s.time))
    detail='<p class="returning-meta">'+s.minutes+' min planned'+(length?' · '+length+' saved':'')+(check&&d===day?' · '+esc(check.suggestedMinutes)+' min suggested today':'')+'</p><p class="returning-outcome">'+esc(s.focus?.trim()&&s.focus.trim().toLowerCase()!==s.title.trim().toLowerCase()?s.focus.trim():s.goal)+'</p>'
  }else{
    eyebrow=sessions.length?'Today’s plan is complete':'Your day is open'
    title=sessions.length?'All done for today.':'What will you learn today?'
    detail='<p class="returning-outcome">'+(data.materials.length?'Pick a material and make time for a new lesson.':'Add a book, a note or a recording to prepare your first lesson.')+'</p>'
    primary=data.materials.length?button('new','Plan a lesson','plus','primary'):button('add','Add to library','plus','primary')
    secondary=data.materials.length?button('library','Explore my library','library','text'):button('samples','Try a practice day','sparkle','text')
  }
  const commonTools=(picked?button('new','Plan a lesson','plus','text'):'')+button('learnerCheckIn','How am I doing?','checkin','text')+button('installApp','Install Dayleaf','download','text');
  const profileArt={explorer:'artwork/explorer-gallery.webp',planner:'artwork/planner-gallery.webp',maker:'maker-raised.webp',storyteller:'artwork/storyteller-gallery.webp'}[learningTheme.id]||'raised-hero-leaf.webp'
  const name=p.name?.trim()?.split(/\s+/)[0]
  const greeting=name?'Hello, '+esc(name):'Make time for learning'
  const hero='<section class="returning-hero" aria-labelledby="returning-lesson-title"><div class="returning-hero-copy"><div class="eyebrow">'+esc(P.dateLabel(day,{weekday:'long',day:'numeric',month:'long'}))+'</div><p class="gallery-greeting">'+greeting+'</p><p class="returning-upnext">'+eyebrow+'</p><h1 id="returning-lesson-title">'+title+'</h1>'+detail+'<div class="row returning-actions">'+primary+secondary+layoutMenu('More',commonTools,'hero-menu')+'</div></div>'+'<figure class="returning-hero-art gallery-art-'+esc(learningTheme.id)+'">'+(learningTheme.id==='storyteller'?'<img class="gallery-story-books" src="artwork/storyteller-books.webp" alt="" width="320" height="320">':'')+'<img src="'+esc(profileArt)+'" alt="" width="960" height="640" fetchpriority="high" decoding="async"></figure></section>'
  const list=sessions.filter(s=>picked?.day!==day||s.id!==picked.s.id)
  const rows=list.map(s=>{
    const ready=outputs.some(o=>o.session===s.id&&o.day===day),finished=done(s,day)
    const status=finished?'Finished':ready?'Saved lesson':'Planned'
    const m=material(s.sourceIds?.[0]);const art=m?materialTypeArt(m):badge('book','book')
    return '<article class="returning-day-row"><button type="button" class="returning-row-open" data-act="session" '+attrs(s,day)+' aria-label="Open '+esc(s.title)+'"><span class="returning-scene">'+art+'</span><span class="returning-row-copy"><strong>'+esc(s.title)+'</strong><span class="returning-row-status">'+status+'</span></span><span class="returning-row-time">'+esc(D.timeLabel(s.time))+'<small>'+s.minutes+' min</small></span></button></article>'
  }).join('')
  const weekly=typeof Learner!=='undefined'&&Learner.studyGoalSummary?Learner.studyGoalSummary(data,day):null
  const weeklyLine=weekly?.active&&(weekly.goal.sessionsPerWeek||weekly.goal.minutesPerWeek)?'<small class="daily-weekly-goal"><strong>This week:</strong> '+(weekly.goal.sessionsPerWeek?weekly.completedSessions+' / '+weekly.goal.sessionsPerWeek+' finished lessons':'')+(weekly.goal.sessionsPerWeek&&weekly.goal.minutesPerWeek?' · ':'')+(weekly.goal.minutesPerWeek?weekly.completedPlannedMinutes+' / '+weekly.goal.minutesPerWeek+' planned minutes finished':'')+(weekly.met?' · Target reached!':'')+'</small>':'';
  const rhythm=route?'<div class="daily-rhythm"><div class="daily-rhythm-copy"><strong>'+(route.restDay?'Rest day · study if you wish':'Your daily study target')+'</strong><span>'+route.finishedMinutes+' of '+route.goal+' planned minutes finished'+(route.checkin?' · adjusted from your check-in':'')+'</span></div><progress aria-label="Planned minutes completed toward daily study target" value="'+Math.min(route.finishedMinutes,route.goal)+'" max="'+route.goal+'"></progress><small>'+(route.restDay?'Enjoy your rest, or use a small lesson if you want.':route.remaining?'A little at a time is fine. '+route.remaining+' planned minutes to your target.':'You reached your study target. Rest is part of learning.')+'</small>'+(route.plannedMinutes>route.goal?'<small class="daily-rhythm-warning">Your plan is '+(route.plannedMinutes-route.goal)+' minutes above your target. Move a lesson if you need more space.</small>':'')+weeklyLine+'</div>':'';
  const catchup=route?.recentMissed?'<div class="daily-catchup"><span>'+plural(route.recentMissed,'recent lesson')+' to catch up on. Move one when you have time.</span>'+button('missedSessions','Find time','clock','text')+'</div>':'';
  const weekStart=P.plus(day,-((P.weekDay(day)+6)%7))
  const weekDays=Array.from({length:7},(_,i)=>{const date=P.plus(weekStart,i);const list=forDay(date).filter(s=>!s.demo);return {date,finished:list.some(s=>done(s,date)),planned:list.length>0}})
  const studyDays=weekDays.filter(d=>d.finished).length
  const study='<div class="gallery-study-grid"><section class="returning-study" aria-label="Study sessions"><div class="returning-section-title"><h2>Later today</h2>'+button('schedule','Schedule','','text')+'</div><div class="returning-day-list">'+(rows||hint(picked?.day===day?'No other sessions today.':'No study sessions on today’s plan.'))+'</div>'+catchup+'</section><section class="gallery-week" aria-label="This week"><div class="returning-section-title"><h2>Your week</h2>'+button('progress','Progress','','text')+'</div><p class="gallery-week-summary">'+studyDays+' of 7 study days</p><div class="gallery-weekdays">'+weekDays.map(d=>'<div class="gallery-weekday '+(d.finished?'finished':d.date===day?'current':d.planned?'planned':'')+'"><span aria-label="'+esc(P.dateLabel(d.date))+': '+(d.finished?'studied':d.planned?'planned':'no lesson')+'">'+(d.finished?I('check',15):d.planned?'·':'')+'</span><small>'+esc(P.dateLabel(d.date,{weekday:'narrow'}))+'</small></div>').join('')+'</div>'+rhythm+'</section></div>'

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
  main.innerHTML='<div class="returning-home">'+hero+study+'<div class="returning-below">'+path+shelf+'</div>'+reviews+'</div>'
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
  const views=[['sources','Materials'],['reading','Reading room'],['lessons','Saved lessons']]
  main.innerHTML=`<section class="library-top" aria-label="Library tools">
    <div class="library-title"><div><h1>Library</h1></div>${sources||reading?button('add','Add to library','plus','primary'):button('new','Plan a lesson','plus','primary')}</div>
    <div class="segmented library-tabs" aria-label="Library views">${views.map(([v,label])=>button('libraryPage',label,'','chip '+(libraryPage===v?'active':''),'data-page="'+v+'" aria-pressed="'+(libraryPage===v)+'"')).join('')}</div>
    <div class="library-searchline"><label class="search">${I('search',19)}<input id="search" type="search" value="${esc(search)}" placeholder="${sources?'Search materials':reading?'Find a book or document':'Search saved lessons'}" aria-label="${sources?'Search materials':reading?'Find a book or document':'Search saved lessons'}" maxlength="200"></label>
      ${sources?button('libraryTools','Tools'+(filterCount?' ('+filterCount+')':''),'','text','aria-haspopup="dialog"'):button('data','My backups','download','text')}</div>
    <div class="library-quicktools"><p class="library-filter-note library-count" id="library-result-count" role="status" aria-live="polite"></p></div>
    </section><section class="panel library-results" id="results" aria-label="Library results"></section>`
  $('#search').oninput=e=>{search=e.target.value;results()}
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
    const content=materialSearchRows(items,search,kind); if(content!==null&&content!==undefined){$('#results').innerHTML=content|| (items.length?emptyState('No matches','Try a different search or filter.',button('clearSearch',libraryFilterCount()?(search.trim()?'Reset search and options':'Reset options'):'Clear search')):emptyState('Start your library','Keep files, web links and written notes in one place.',button('add','Add to library','plus','primary')+button('samples','Try a practice day','sparkle','text')));refreshLibraryCovers();return}
  }
  const resultCount=$('#library-result-count');if(resultCount)resultCount.textContent=plural(rows.length,lessons?'saved lesson':'material')+(search.trim()?' found':'')
  $('#results').innerHTML=rows.length?rows.map(m=>lessons?outputRow(m):sourceRow(m)).join(''):
    items.length?emptyState('No matches','Try a different search.',button('clearSearch','Clear search')):
    lessons?emptyState('No lessons yet','Open a session to create or save a lesson. Your saved audio and links appear here.',button('schedule','See my plan','schedule')):
    emptyState('Start your library','Keep files, web links and written notes in one place.',button('add','Add to library','plus','primary')+button('samples','Try a practice day','sparkle','text'))
  refreshLibraryCovers()
}
function agendaRow(s,day,compact=false,dayFirst=false) {
  if(compact){
    const complete=done(s,day),locked=!!s.locked
    return `<div class="schedule-agenda-row"><button class="schedule-agenda-open agenda" data-act="session" ${attrs(s,day)}>
      <span class="gallery-agenda-time">${D.timeLabel(s.time)}</span>
      <span class="gallery-agenda-title"><strong>${esc(s.title)}</strong>
        <small>${formatList(s)} · ${s.minutes} min · ${complete?'Finished':locked?'Locked':s.days.length?'Repeating':'Planned'}</small></span>${I('right',18)}</button>
      ${!complete?button('moveSession',locked?'Locked':'Move','','text schedule-move',attrs(s,day)+' aria-label="'+(locked?'Locked: ':'Move or skip: ')+esc(s.title)+'"'):''}</div>`
  }
  return `<button class="agenda" data-act="session" ${attrs(s,day)}>${badge(D.period(s.time),D.period(s.time))}
  <span><strong>${esc(s.title)}</strong><small>${dayFirst?scheduleDateLabel(day,{day:'numeric',month:'short',year:'numeric'}):shortDate(day)} · ${D.timeLabel(s.time)} · ${s.minutes} min</small>
  <small>${formatList(s)} · ${s.days.length?'Repeating':'Once'}${done(s,day)?' · Done':''}</small></span>${I('right',18)}</button>`
}
let scheduleMonthOpen
function scheduleDateLabel(d,options){return new Date(P.stamp(d)).toLocaleDateString('en-GB',{timeZone:'UTC',...options})}
function schedule(){
  const day=selectedDay||today(), start=day.slice(0,8)+'01',offset=(P.weekDay(start)+6)%7
  const next=P.plus(start,32).slice(0,8)+'01'
  const count=Math.ceil(((P.stamp(next)-P.stamp(start))/86400000+offset)/7)*7
  const days=Array.from({length:count},(_,i)=>P.plus(start,i-offset))
  const list=forDay(day), isToday=day===today()
  const ordered=data.sessions.filter(s=>P.dates(s).length>0).sort((a,b)=>((nextDate(a)<today())-(nextDate(b)<today()))||(nextDate(a)+a.time).localeCompare(nextDate(b)+b.time))
  const calendarState=typeof DayleafCalendarUI!=='undefined'&&DayleafCalendarUI.summary?DayleafCalendarUI.summary():'Not connected'
  const opened=scheduleMonthOpen??(!window.matchMedia?.('(max-width: 760px)').matches)
  const limit=Number(data.planPrefs?.dailyMinutes||data.profile?.studyMinutes)||0,dayMinutes=list.reduce((n,s)=>n+s.minutes,0);
  const missed=typeof PlanRules!=='undefined'?PlanRules.missed(data.sessions,data.done,Date.now(),zone()).length:0
  main.innerHTML=`<div class="schedule-page">
    <div class="heading schedule-heading"><div><div class="eyebrow">${I('clock',16)} ${esc(zone().replaceAll('_',' '))}</div><h1>Schedule</h1></div>
    <div class="row">${button('new','Plan a lesson','plus','primary','data-day="'+day+'"')}</div></div>
    <div class="schedule-grid schedule-refined">
      <section class="panel schedule-selected" aria-labelledby="schedule-selected-title">
        <div class="schedule-date-label"><div><span class="kicker">${isToday?'Today':'Selected day'}</span><h2 id="schedule-selected-title">${scheduleDateLabel(day,{weekday:'long',month:'long',day:'numeric'})}</h2></div></div>
        <div class="schedule-date-nav" aria-label="Choose a day">
          ${smallBtn('scheduleDate','Previous day','left','data-day="'+P.plus(day,-1)+'" data-focus="previous"')}
          <label class="schedule-date-input"><span class="schedule-sr">Choose a date</span><input aria-label="Choose a date" type="date" lang="en-GB" id="schedule-date" value="${day}" min="2000-01-01" max="2099-12-31"></label>
          ${smallBtn('scheduleDate','Next day','right','data-day="'+P.plus(day,1)+'" data-focus="next"')}
          ${button('scheduleDate','Today','',''+(isToday?'outline':'text')+' schedule-today','data-day="'+today()+'" data-focus="today"'+(isToday?' aria-current="date"':''))}
        </div>
        <p class="schedule-day-total">${plural(list.length,'session')} · ${list.reduce((n,s)=>n+s.minutes,0)} min planned${list.length?' · '+list.filter(s=>done(s,day)).length+' finished':''}</p>
        ${limit?'<div class="schedule-capacity"><strong>'+dayMinutes+' of '+limit+' min planned</strong><progress aria-label="Planned study time compared with daily limit" max="'+limit+'" value="'+Math.min(dayMinutes,limit)+'"></progress><small>'+(dayMinutes>limit?(dayMinutes-limit)+' min over your daily limit':(limit-dayMinutes)+' min of space left')+'</small></div>':''}
        ${list.length?list.map(s=>agendaRow(s,day,true)).join(''):`<div class="schedule-empty"><p>No sessions planned for this date. Use Plan a lesson to get started.</p></div>`}
      </section>
      <details class="panel month schedule-month" id="schedule-month" ${opened?'open':''}>
        <summary class="schedule-month-summary"><strong>Month calendar</strong><span>${scheduleDateLabel(day,{year:'numeric',month:'long'})}</span></summary>
        <div class="section-title"><h2>${scheduleDateLabel(day,{year:'numeric',month:'long'})}</h2>
          <div class="row tight">${smallBtn('scheduleDate','Previous month','left','data-day="'+P.plus(start,-1).slice(0,8)+'01" data-focus="month-prev"')}${smallBtn('scheduleDate','Next month','right','data-day="'+next+'" data-focus="month-next"')}</div>
        </div>
        <div class="grid">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>'<span>'+d+'</span>').join('')}
        ${days.map(d=>{
          const n=forDay(d).length
          return `<button class="day ${d===day?'chosen':''} ${d===today()?'current':''} ${d<start||d>=next?'outside':''}" data-act="scheduleDate" data-day="${d}" data-focus="month-day" aria-pressed="${d===day}"${d===today()?' aria-current="date"':''} aria-label="${scheduleDateLabel(d,{year:'numeric',month:'short',day:'numeric'})}, ${plural(n,'session')}${d===today()?', Today':''}${d===day?', Selected':''}">${Number(d.slice(-2))}${n?'<small>'+n+'</small>':''}</button>`
        }).join('')}</div>
        <p class="hint schedule-month-key">Outline: today · Filled: selected date · Small number: sessions</p>
      </details>
    </div>
    <div class="gallery-schedule-quick" aria-label="Planning shortcuts">
      ${button('studyReminders','Reminders','clock','text')}
      ${button('weekPlan','Plan my week','schedule','text')}
      <div class="gallery-calendar-link">${button('calendarLive','Google Calendar','schedule','text')}<small>${esc(calendarState)}</small></div>
    </div>
    <details class="panel schedule-util layout-panel-disclosure" aria-label="Schedule tools"><summary>Manage my plan</summary>
      <div class="schedule-util-grid">
        ${missed?button('missedSessions','Catch me up · '+plural(missed,'session'),'clock'):button('missedSessions','Catch me up','clock')}
        ${button('reviewSchedule','What changed?','schedule')}${button('studyReminders','Remind me','clock')}${button('optionalRoutine','Try a sample day','sparkle')}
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
}
Object.assign(actions,{
  close:hide,back:()=>backAction?backAction():hide(),today:()=>goto('today'),
  library:()=>{libraryPage='sources';goto('library')},schedule:()=>goto('schedule'),progress:()=>goto('progress'),
  libraryPage:b=>{if(libraryPage===b.dataset.page)return;libraryPage=b.dataset.page;search='';kind='all';resetMaterialFilters();render()},
  clearSearch:()=>{search='';kind='all';if(typeof resetMaterialFilters==='function')resetMaterialFilters();render()},
  showDay:b=>{tab='schedule';selectedDay=b.dataset.day;render()},
  profile:()=>{afterProfile=null;data.profile?profile():quiz()},
  help:()=>help(),data:()=>manageData()
})
