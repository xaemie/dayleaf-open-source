// Map pointer location to a tiny local physical response; no clicks are intercepted.
const DayleafTactile=(()=>{
 const selector=':is(#main,#bar,dialog) :is(.btn.primary,.btn.open,.btn.outline,.btn.navlink,.as-play,.as-skip,.progress-tab,.btn.chip,.as-mode):not(.layout-menu-body .btn):not(:disabled):not([aria-disabled="true"])';
 const clamp=(n,low,high)=>Math.min(high,Math.max(low,n));
 function position(rect,x,y){
  if(!(rect.width>0&&rect.height>0)||!Number.isFinite(x)||!Number.isFinite(y))return null;
  const px=clamp((x-rect.left)/rect.width,0,1),py=clamp((y-rect.top)/rect.height,0,1);
  return {'--dl-pointer-x':(px*100).toFixed(1)+'%','--dl-pointer-y':(py*100).toFixed(1)+'%','--dl-pull-x':((px-.5)*6).toFixed(2)+'px','--dl-pull-y':((py-.5)*3).toFixed(2)+'px'};
 }
 function bind(doc=typeof document==='undefined'?null:document,win=typeof window==='undefined'?null:window){
  if(!doc||!win)return;
  const mq=win.matchMedia('(prefers-reduced-motion: reduce)'),forced=win.matchMedia('(forced-colors: active)');
  let active=null,pending=null,frame=0;
  const allows=()=>!mq.matches&&!forced.matches&&!doc.documentElement.classList.contains('reduce-motion');
  function clear(){if(active){for(const prop of ['--dl-pointer-x','--dl-pointer-y','--dl-pull-x','--dl-pull-y'])active.style.removeProperty(prop)}active=null;pending=null;if(frame){win.cancelAnimationFrame(frame);frame=0}}
  function paint(){frame=0;if(!pending||!active||!allows()||!active.isConnected){clear();return}const values=position(active.getBoundingClientRect(),pending.x,pending.y);if(values)for(const [key,value] of Object.entries(values))active.style.setProperty(key,value)}
  function track(e){if(!allows()){clear();return}const target=e.target?.closest?.(selector);if(!target){clear();return}if(active!==target){clear();active=target}pending={x:e.clientX,y:e.clientY};if(!frame)frame=win.requestAnimationFrame(paint)}
  doc.addEventListener('pointermove',track,{passive:true});
  doc.addEventListener('pointerdown',track,{passive:true});
  doc.addEventListener('pointerout',e=>{if(active&&(!e.relatedTarget||!active.contains(e.relatedTarget)))clear()},{passive:true});
  doc.addEventListener('pointercancel',clear,{passive:true});
  win.addEventListener('blur',clear);
  mq.addEventListener?.('change',clear);forced.addEventListener?.('change',clear);
 }
 return {selector,position,bind};
})();
if(typeof module!=='undefined')module.exports=DayleafTactile;
else DayleafTactile.bind();
