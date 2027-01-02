// Verified PCM playback while local synthesis continues. No external service.
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DayleafStream=api})(globalThis,()=>{
  const rate=24000, baseReserve=11, horizon=18
  // A conservative reserve covers the estimated generation deficit and a safety
  // cushion. Until two measurements exist, don't offer early playback.
  function readiness({generated=0,played=0,chars=0,totalChars=0,elapsed=0,parts=0,done=false}={}){
    const buffered=Math.max(0,generated-played), measured=generated>0?elapsed/generated:Infinity
    const remaining=Math.max(0,generated*(Math.max(chars,totalChars)/Math.max(1,chars)-1))
    const reserve=Math.max(baseReserve,remaining*Math.max(0,measured*1.15-1)+baseReserve)
    return {buffered,reserve,measured,ready:buffered>0&&(done||(parts>=2&&chars>0&&buffered>=reserve))}
  }
  class Playback{
    constructor(totalChars,notify=()=>{},env={}){
      this.totalChars=totalChars;this.notify=notify;this.env=env;this.queue=[];this.generated=0;this.chars=0;this.elapsed=0;this.parts=0;this.started=false;this.done=false;this.playedBase=0;this.runAt=null;this.nextAt=null;this.sources=new Set();this.stalls=0
    }
    add(buffer,samples,chars,elapsed){
      if(this.closed||!(buffer instanceof ArrayBuffer)||!Number.isSafeInteger(samples)||samples<1||buffer.byteLength!==samples*2)return false
      const duration=samples/rate, start=this.generated
      this.queue.push({buffer,samples,start,duration});this.generated+=duration;this.chars+=Math.max(0,Number(chars)||0);this.elapsed+=Math.max(0,Number(elapsed)||0);this.parts++;this.pump();return true
    }
    get played(){return Math.max(0,Math.min(this.generated,this.playedBase+(this.runAt===null||!this.ctx?0:Math.max(0,this.ctx.currentTime-this.runAt))))}
    snapshot(){return {...readiness({generated:this.generated,played:this.played,chars:this.chars,totalChars:this.totalChars,elapsed:this.elapsed,parts:this.parts,done:this.done}),played:this.played,generated:this.generated,started:this.started,paused:!!this.paused,buffering:this.started&&this.runAt===null&&!this.paused&&!this.ended,ended:!!this.ended,done:this.done,stalls:this.stalls}}
    emit(){this.notify(this.snapshot())}
    async start(){
      if(this.closed||this.started||this.starting||!this.snapshot().ready)return false
      this.starting=true
      const C=this.env.AudioContext||globalThis.AudioContext||globalThis.webkitAudioContext
      if(!C){this.starting=false;throw Error('Early playback is not available on this device.')}
      try{this.ctx=new C();await this.ctx.resume()}catch(e){this.dispose();throw e}finally{this.starting=false}
      if(this.closed)return false
      this.started=true;this.timer=(this.env.setInterval||setInterval)(()=>{try{this.pump()}catch{this.dispose();this.env.onError?.()}},150);this.pump();return true
    }
    async toggle(){
      if(this.closed||!this.started||this.ended||this.toggling)return
      this.toggling=true
      try{if(this.paused){await this.ctx.resume();this.paused=false;this.pump()}
        else{this.paused=true;await this.ctx.suspend();this.emit()}}
      finally{this.toggling=false}
    }
    finish(){this.done=true;this.pump()}
    pump(){
      if(this.closed)return
      if(!this.started||this.paused||this.ctx.state!=='running'){this.emit();return}
      if(this.runAt!==null&&this.ctx.currentTime>=this.nextAt){
        this.playedBase=Math.min(this.generated,this.playedBase+(this.nextAt-this.runAt));this.runAt=null;this.nextAt=null
        if(this.queue.length||!this.done)this.stalls++
      }
      if(this.done&&this.generated-this.played<0.00001&&this.queue.length===0){
        this.ended=true;this.clearTimer();this.emit();return
      }
      if(this.runAt===null){if(!this.snapshot().ready){this.emit();return}this.runAt=this.ctx.currentTime+.075;this.nextAt=this.runAt}
      while(this.queue.length&&this.nextAt<this.ctx.currentTime+horizon){
        const part=this.queue.shift(),audio=this.ctx.createBuffer(1,part.samples,rate),channel=audio.getChannelData(0),data=new DataView(part.buffer)
        for(let i=0;i<part.samples;i++)channel[i]=data.getInt16(i*2,true)/32768
        const node=this.ctx.createBufferSource();node.buffer=audio;node.connect(this.ctx.destination)
        this.sources.add(node);node.onended=()=>{this.sources.delete(node);try{node.disconnect()}catch{}}
        node.start(this.nextAt);this.nextAt+=part.duration
      }
      this.emit()
    }
    clearTimer(){if(this.timer!==undefined){(this.env.clearInterval||clearInterval)(this.timer);this.timer=undefined}}
    dispose(){if(this.closed)return;this.closed=true;this.clearTimer();for(const node of this.sources){try{node.stop();node.disconnect()}catch{}}this.sources.clear();this.queue.length=0;try{this.ctx?.close()?.catch?.(()=>{})}catch{}}
  }
  return {Playback,readiness,rate}
})
