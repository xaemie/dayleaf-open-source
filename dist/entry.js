// The initial paint uses the single approved shared appearance. A saved profile
// picks learning activities, never a different palette. Existing data is unchanged.
try {
  const root=document.documentElement
  root.classList.add('glossy')
  root.dataset.designWorld='glossy-emerald'
  root.dataset.learningTheme='glossy'
  if(localStorage.getItem('dayleaf-has-profile')==='1')root.classList.add('known-learner')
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
    if(event.target?.tagName==='SCRIPT'&&event.target.src.includes('v=0.11.23'))show('A Day Leaf file could not load. Try again; your saved work is not changed.',true)
  },true)
  return {complete}
})()
