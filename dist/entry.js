// A single non-sensitive preference makes the initial paint match the saved route.
// IndexedDB is still the authority: the real profile is checked before showing data.
try {
  const initialWorlds={
    explorer:['emerald-glass','light-prism','obsidian-observatory'],
    planner:['jade-dominoes','magnetic-desk','secret-drawer'],
    maker:['ink-garden','leaf-leather','paper-theatre'],
    storyteller:['living-book','silk-current','emerald-stitch'],
    original:['pearl-garden','botanical-porcelain','pressed-nature']
  }
  const root=document.documentElement
  root.dataset.designWorld=initialWorlds.original[0]
  if(localStorage.getItem('dayleaf-has-profile')==='1'){
    root.classList.add('known-learner')
    const savedTheme=localStorage.getItem('dayleaf-learning-group'),theme=Object.hasOwn(initialWorlds,savedTheme)?savedTheme:'original'
    const savedWorld=localStorage.getItem('dayleaf-world')
    root.dataset.learningTheme=theme
    root.dataset.designWorld=initialWorlds[theme].includes(savedWorld)?savedWorld:initialWorlds[theme][0]
  }
}catch{}

// Only the real stored profile can decide which screen is shown. This lightweight
// status is hidden on a fast startup and never paints last release's layout.
window.DayleafBoot=(()=>{
  let finished=false,slow,watchdog
  const show=(message,retry=false)=>{
    const update=()=>{
      if(finished)return
      const status=document.getElementById('boot-status'),text=document.getElementById('boot-message'),again=document.getElementById('boot-retry')
      if(!status||!text||!again)return
      text.textContent=message;status.hidden=false;again.hidden=!retry
      if(retry){clearTimeout(slow);document.getElementById('main')?.removeAttribute('aria-busy');status.setAttribute('role','alert')}
    }
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',update,{once:true});else update()
  }
  const complete=()=>{finished=true;clearTimeout(slow);clearTimeout(watchdog)}
  slow=setTimeout(()=>show('Opening Day Leaf…'),500)
  watchdog=setTimeout(()=>show('Day Leaf is taking longer than expected. Check your connection or browser storage and try again.',true),12000)
  document.addEventListener('error',event=>{
    if(event.target?.tagName==='SCRIPT'&&event.target.src.includes('v=0.9.9'))show('A Day Leaf file could not load. Try again; your saved work is not changed.',true)
  },true)
  return {complete}
})()
