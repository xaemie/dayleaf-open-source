// Local, cross-screen search over actual saved titles and navigation.
// Content inside a document can still be searched in Library.
const DayleafFind=(()=>{
 const pages=[
  {kind:'page',title:'Start a lesson',detail:'Learn now or plan for later',action:'new',keywords:'new study schedule start now'},
  {kind:'page',title:'Today',detail:'Your plan and next lesson',action:'today',keywords:'home dashboard'},
  {kind:'page',title:'Ask your sources',detail:'Ask questions and read exact source excerpts',action:'ask',keywords:'chat explain summary compare' },
  {kind:'page',title:'Library',detail:'Books, notes, recordings and saved lessons',action:'library',keywords:'source materials files'},
  {kind:'page',title:'Schedule',detail:'Study times and calendar',action:'schedule',keywords:'plan calendar times'},
  {kind:'page',title:'Progress',detail:'Your real learning wins',action:'progressOverview',keywords:'achievement results mastery practice'},
  {kind:'page',title:'Play & Learn',detail:'Play learning games',action:'playLearn',keywords:'fun games matching challenge'},
  {kind:'page',title:'My study style',detail:'Learning preferences and design',action:'profile',keywords:'profile quiz themes preferences'},
  {kind:'page',title:'Settings and offline access',detail:'Device, privacy and saved files',action:'device',keywords:'backup accessibility settings offline'},
  {kind:'page',title:'Help and backups',detail:'Export or restore your learning',action:'help',keywords:'support backup restore'}
 ];
 const norm=value=>String(value??'').normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,' ').trim();
 const str=v=>typeof v==='string'?v:'';
 function entries(state,nextDate){
  const sources=(state.materials||[]).map(m=>({kind:'material',id:m.id,title:str(m.title)||'Untitled material',detail:[str(m.kind),str(m.author),str(m.folder)||str(m.collection)||str(m.group),str(m.focus)].filter(Boolean).join(' · ')||'Study material',action:'source',keywords:[m.filename,m.author,m.bookCoverDetails?.title,m.bookCoverDetails?.authors?.join?.(' '),m.bookMetadata?.title,m.bookMetadata?.authors?.join?.(' '),m.topic,m.subject,m.folder,m.collection,m.tags?.join?.(' ')].filter(Boolean).join(' ')}));
  const sessions=(state.sessions||[]).map(s=>{const day=nextDate?.(s)||s.date;return {kind:'lesson',id:s.id,title:str(s.title)||'Untitled lesson',detail:day||'One-time or repeating study',day,action:'session',keywords:[s.focus,s.goal,s.path,...(s.formats||[])].filter(Boolean).join(' ')}});
  const outputs=(state.outputs||[]).map(o=>({kind:'saved',id:o.id,title:str(o.title)||'Saved lesson',detail:[str(o.format),str(o.day)].filter(Boolean).join(' · ')||'Saved item',action:'output',keywords:str(o.filename)}));
  return [...pages,...sources,...sessions,...outputs].filter(x=>x.kind==='page'||typeof x.id==='string');
 }
 function rank(item,q,terms){
  const title=norm(item.title),rest=norm([item.detail,item.keywords].join(' '));
  if(!terms.every(t=>title.includes(t)||rest.includes(t)))return -1;
  return (title===q?100:title.startsWith(q)?65:title.includes(q)?40:0)+terms.reduce((n,t)=>n+(title.includes(t)?12:3),0)+(item.kind==='page'?2:0);
 }
 function results(state,query,nextDate,limit=12){
  const all=entries(state,nextDate),q=norm(query),terms=q.split(' ').filter(Boolean);
  if(!q){const top=all.filter(x=>x.kind==='page').slice(0,5);const recent=all.filter(x=>x.kind==='lesson').slice(-2).reverse();return [...top,...recent].slice(0,limit)}
  const passages=[];
  // Keep citation indices exactly aligned with the local source extraction. In a
  // standalone Node test Materials may be absent, so do not invent locations.
  if(typeof Materials!=='undefined')for(const m of state.materials||[]){
    const parts=Materials.passages(m);if(!Array.isArray(parts))continue;
    for(const [index,p] of parts.entries()){
      if(typeof p.text!=='string'||!terms.every(t=>norm(p.text).includes(t)))continue
      const hit=p.text.toLowerCase().indexOf(q),start=Math.max(0,hit<0?0:hit-45),snippet=p.text.slice(start,start+150)
      passages.push({kind:'passage',id:m.id,index,title:str(m.title)||'Source passage',detail:str(p.location)||'Saved passage',snippet,action:'sourcePassage',keywords:q})
      if(passages.length>=60)break;
    }
    if(passages.length>=60)break;
  }
  return [...all,...passages].map(item=>({item,score:rank(item,q,terms)})).filter(x=>x.score>=0).sort((a,b)=>b.score-a.score||a.item.title.localeCompare(b.item.title)).slice(0,limit).map(x=>x.item);
 }
 return {pages,norm,entries,results};
})();
if(typeof module!=='undefined')module.exports=DayleafFind;
else{
 const label={page:'Go to',material:'Material',lesson:'Lesson',saved:'Saved lesson',passage:'Source passage'};
 const icon={page:'search',material:'book',lesson:'schedule',saved:'audio',passage:'book'};
 function finder(){
  if(!data?.profile||saving)return;
  let shown=[],category='all';
  show('Find anything','<section class="quick-find"><label for="quick-find-input">Find a page, lesson, material or saved file</label><input id="quick-find-input" type="search" placeholder="Try ‘profit’, ‘audio’ or ‘games’" maxlength="120" autofocus autocomplete="off"><div class="gallery-find-tabs" aria-label="Filter search results"><button type="button" data-category="all" aria-pressed="true">All</button><button type="button" data-category="material" aria-pressed="false">Sources</button><button type="button" data-category="lesson" aria-pressed="false">Lessons</button><button type="button" data-category="page" aria-pressed="false">Pages</button></div><p class="hint">All searches stay on this device.</p><div class="quick-find-count" id="quick-find-count" role="status" aria-live="polite"></div><div id="quick-find-results" class="quick-find-results"></div><p class="hint">Tip: press <kbd>/</kbd> from any main page to open this.</p></section>',null,true); 
  const section=modal.querySelector?.('.quick-find');if(section&&typeof glossyLibraryArt==='function'){section.insertAdjacentHTML('afterbegin','<div class="glossy-lib-eyebrow">Search</div><h2>Find <i>anything.</i></h2>');section.insertAdjacentHTML('afterend',glossyLibraryArt('ask'));modal.classList.add('glossy-find-dialog')}
  const input=$('#quick-find-input'),list=$('#quick-find-results'),count=$('#quick-find-count');
  const paint=()=>{
   const query=input.value.trim();const all=category==='all'?DayleafFind.results(data,input.value,s=>nextDate(s),14):query?DayleafFind.results(data,input.value,s=>nextDate(s),Infinity):DayleafFind.entries(data,s=>nextDate(s));
   shown=all.filter(x=>category==='all'||x.kind===category||(category==='lesson'&&x.kind==='saved')||(category==='material'&&x.kind==='passage')).slice(0,14);
   count.textContent=shown.length?(input.value.trim()?shown.length+' matching results':'Quick places to go'):'No matches. Try a different word.';
   list.innerHTML=shown.map((x,i)=>'<button type="button" class="quick-find-row" data-find="'+i+'"><span class="quick-find-icon" aria-hidden="true">'+I(icon[x.kind],19)+'</span><span><strong>'+esc(x.title)+'</strong><small>'+esc(label[x.kind]+' · '+x.detail)+'</small>'+(x.snippet?'<small class="quick-find-snippet">'+libraryHighlight(x.snippet,input.value.trim())+'</small>':'')+'</span><span aria-hidden="true" class="quick-find-hint">↵</span></button>').join('');
  };
  input.addEventListener('input',paint);document.querySelector?.('.gallery-find-tabs')?.addEventListener('click',e=>{const b=e.target.closest('[data-category]');if(!b)return;category=b.dataset.category;document.querySelectorAll('.gallery-find-tabs [data-category]').forEach(t=>t.setAttribute('aria-pressed',String(t===b)));paint()});paint();
  list.addEventListener('click',async e=>{
   const b=e.target.closest('[data-find]');if(!b)return;const x=shown[Number(b.dataset.find)];if(!x)return;
   try{const action=actions[x.action];if(!action)throw Error('This destination is not ready. Try again.');hide();await action({dataset:{id:x.id,day:x.day,index:x.index,query:input.value.trim()}})}catch(err){fail(err)}
  });
  input.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){const first=list.querySelector('button');if(first){e.preventDefault();first.focus()}}if(e.key==='Enter'){e.preventDefault();const first=list.querySelector('button');if(first)first.focus()}});
  list.addEventListener('keydown',e=>{const b=e.target.closest('[data-find]');if(!b||!['ArrowDown','ArrowUp'].includes(e.key))return;e.preventDefault();(e.key==='ArrowDown'?b.nextElementSibling:b.previousElementSibling||input)?.focus()});
 }
 actions.quickFind=finder;
 document.addEventListener('keydown',e=>{
  if(e.key!=='/'||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.defaultPrevented||modal.open||!data?.profile||saving)return;
  if(e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
  e.preventDefault();finder();
 });
}
