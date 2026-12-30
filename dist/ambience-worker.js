importScripts('./ambience.js')
self.onmessage=({data})=>{
  try{
    const r=DayleafAmbience.render(data.seconds,data.config,data.custom)
    self.postMessage({type:'ready',parts:r.parts,samples:r.samples},r.parts)
  }catch(e){self.postMessage({type:'error',message:String(e.message||'Could not generate this sound.')})}
}
