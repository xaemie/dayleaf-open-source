/* Original procedural sound design. No samples, songs, remote requests or user-data uploads. */
const DayleafAmbience=(()=>{
 const RATE=24000, clamp=(x,a=-1,b=1)=>Math.max(a,Math.min(b,x)), TAU=Math.PI*2
 const sounds=[
  {id:'rain',name:'Soft rain',re:/\b(rain|drizzle|raindrops|rainfall|shower|window rain)\b/i},
  {id:'ocean',name:'Ocean waves',re:/\b(ocean|sea|waves?|beach|shore|surf|coast)\b/i},
  {id:'stream',name:'Flowing water',re:/\b(stream|river|brook|waterfall|fountain|creek|flowing water)\b/i},
  {id:'wind',name:'Gentle wind',re:/\b(wind|breeze|rustling leaves|leaf rustle|leaves)\b/i},
  {id:'forest',name:'Forest',re:/\b(forest|woodland|jungle|woods|nature|trees)\b/i},
  {id:'birds',name:'Birds in the distance',re:/\b(birds?|birdsong|chirps|dawn chorus)\b/i},
  {id:'fire',name:'Crackling fireplace',re:/\b(fire|fireplace|campfire|crackling|wood stove|embers)\b/i},
  {id:'storm',name:'Distant thunder',re:/\b(storm|thunder|thunderstorm)\b/i},
  {id:'cafe',name:'Soft café murmur',re:/\b(cafe|coffee shop|cafeteria|restaurant|crowd|room murmur|people chatter)\b/i},
  {id:'city',name:'Distant city',re:/\b(city|traffic|street|road|urban|cars)\b/i},
  {id:'train',name:'Train carriage',re:/\b(train|railway|railroad|carriage|subway|metro)\b/i},
  {id:'fan',name:'Steady fan',re:/\b(fan|vent|air conditioner|air conditioning|engine hum)\b/i},
  {id:'keyboard',name:'Quiet keyboard',re:/\b(keyboard|typing|typewriter|keystrokes)\b/i},
  {id:'space',name:'Quiet space atmosphere',re:/\b(space|spaceship|cosmic|ambient drone|low hum)\b/i},
  {id:'brown',name:'Brown noise',re:/\b(brown noise|deep noise|low noise)\b/i},
  {id:'pink',name:'Pink noise',re:/\b(pink noise|soft noise)\b/i},
  {id:'white',name:'White noise',re:/\b(white noise|static|hiss)\b/i}
 ]
 const ids=new Set(sounds.map(x=>x.id)), names=Object.fromEntries(sounds.map(x=>[x.id,x.name]))
 function prompt(text){
  const safe=String(text||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').trim().slice(0,400)
  // Recognise simple "no birds" / "without rain" directives without inventing layers.
  const clauses=safe.replace(/\b(without|no|not)\s+/gi,', $1 ').split(/[,;]|\b(?:and|plus|with)\b/i)
  const picked=[],excluded=new Set()
  for(const clause of clauses)for(const s of sounds)if(s.re.test(clause)){
   if(/\b(no|without|not)\b/i.test(clause))excluded.add(s.id)
   else if(!picked.includes(s.id))picked.push(s.id)
  }
  const result=picked.filter(x=>!excluded.has(x)).slice(0,5)
  return {layers:result,recognized:result.length>0||/^(silence|none|quiet|no background)$/i.test(safe),label:result.map(x=>names[x]).join(' + ')}
 }
 function normalize(config={}){
  return {layers:[...new Set((Array.isArray(config.layers)?config.layers:[]).filter(x=>ids.has(x)))].slice(0,5),volume:clamp(Number.isFinite(Number(config.volume))?Number(config.volume):12,0,35)/100,seed:Number(config.seed)>>>0||93821,duck:config.duck!==false}
 }
 function rng(seed){let x=seed||93821;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}}
 function layer(id,seed){
  const random=rng(seed);let slow=0,mid=0,last=0,low=0,burst=0,phase=0,bird=0,chirp=0,t=0,next=0
  const offset=random()*7
  return ()=>{
   const n=random()*2-1,dt=1/RATE
   t+=dt;slow+=.002*(n-slow);mid+=.038*(n-mid);low+=.00018*(n-low)
   const high=n-last;last=n
   const noise=clamp(mid*2.6),bass=clamp(slow*9),deep=clamp(low*22)
   const swell=(1+Math.sin(TAU*(t*.12+offset)))*.5
   let value=0
   switch(id){
     case 'rain': burst=burst*.975+(random()<.006?random()*.65:0);value=.30*noise+.14*n+.18*high*burst;break
     case 'ocean': value=(.17+.55*Math.pow(swell,2))*(.35*noise+.40*bass+.12*n)+.08*deep;break
     case 'stream': burst=burst*.993+(random()<.003?.4*random():0);value=.26*noise+.11*n+.25*bass+.11*burst*high;break
     case 'wind': value=(.2+.65*swell)*(.56*bass+.2*deep+.12*noise);break
     case 'forest': value=.28*bass+.17*noise*(.3+.7*swell)+.02*n;break
     case 'birds':
       if(t>next){chirp=.08+random()*.3;next=t+chirp+.45+random()*3.5;bird=1100+random()*1700;phase=0}
       if(chirp>0){const elapsed=Math.max(0,next-t-0.45);phase+=TAU*(bird+Math.sin(t*13)*330)/RATE;value=.19*Math.sin(phase)*Math.min(1,chirp*20)*(.5+.5*Math.sin(t*37));chirp-=dt}break
     case 'fire':burst=burst*.955+(random()<.0015?random()*.9:0);value=.27*bass+.12*noise+.33*high*burst;break
     case 'storm':burst=burst*.99997+(random()<.00002?.8:0);value=.19*noise+.12*bass+clamp(burst,0,1.4)*.32*deep;break
     case 'cafe':value=.20*bass+.14*noise*(.6+.4*Math.sin(t*5.1))+.09*deep*(.7+.3*Math.sin(t*9.7));break
     case 'city':value=(.32+.34*swell)*(.56*bass+.25*deep+.11*noise);break
     case 'train':value=.28*bass+.22*deep+.10*noise+.07*Math.sin(TAU*49*t)+.08*high*Math.exp(-((t*2.2)%1)*37);break
     case 'fan':value=.23*noise+.13*bass+.065*Math.sin(TAU*59*t)+.035*Math.sin(TAU*118*t)+.08*noise*Math.sin(TAU*5*t);break
     case 'keyboard':burst=burst*.90+(random()<.00022?.7+random()*.4:0);value=.45*high*burst+.06*noise;break
     case 'space':value=.18*deep+.22*bass+.06*Math.sin(TAU*42*t)*swell+.035*Math.sin(TAU*71*t);break
     case 'brown':value=.4*bass+.25*deep;break
     case 'pink':value=.22*noise+.23*bass+.12*n;break
     case 'white':value=.31*n;break
   }
   return clamp(value)
  }
 }
 // Continuous sample stream keeps phase and fades between spoken chunks.
 function create(config={},custom=null){
  const c=normalize(config),sources=c.layers.map((id,i)=>layer(id,(c.seed+Math.imul(i+1,2654435761))>>>0)),hasCustom=custom instanceof Float32Array&&custom.length>RATE/4
  let i=0,envelope=0,lastBg=0
  const scale=Math.max(1,Math.sqrt(sources.length+(hasCustom?1:0))),cross=hasCustom?Math.min(2400,Math.floor(custom.length/5)):0,period=hasCustom?custom.length-cross:0
  function next(voice=0,{standalone=false,endFade=1}={}){
    let b=0
    for(const s of sources)b+=s()
    if(hasCustom){const p=i%period;let x=custom[p];if(p<cross&&i>=period){const f=p/cross;x=custom[p+period]*(1-f)+x*f}b+=clamp(x)*.75}
    b/=scale
    envelope+= (Math.abs(voice)-envelope)*(Math.abs(voice)>envelope?.015:.0012)
    const duck=c.duck&&!standalone?1-.57*clamp(envelope*12,0,1):1
    const fade=Math.min(1,i/(RATE*.30));i++
    lastBg=clamp(b*c.volume*(standalone?2.6:1)*duck*fade*endFade)
    // Reserve headroom while keeping speech louder than the background.
    return clamp((standalone?0:voice*((c.layers.length||hasCustom) ? .91 : 1))+lastBg,-.995,.995)
  }
  function pcm(buffer,{standalone=false,final=false}={}){
   const v=new DataView(buffer)
   for(let k=0;k<v.byteLength;k+=2){const speech=v.getInt16(k,true)/32768;const endFade=final?Math.min(1,(v.byteLength-k-2)/(RATE*2*.35)):1;const x=next(speech,{standalone,endFade});v.setInt16(k,Math.round(x<0?x*32768:x*32767),true)}
   return buffer
  }
  return {next,pcm,config:c}
 }
 function render(seconds,config,custom){
  seconds=Number(seconds)
  if(!Number.isFinite(seconds)||seconds<1||seconds>600)throw Error('Choose between 1 second and 10 minutes.')
  const n=Math.round(seconds*RATE),engine=create(config,custom),pieces=[]
  for(let start=0;start<n;start+=RATE*2){
   const count=Math.min(RATE*2,n-start),b=new ArrayBuffer(count*2),v=new DataView(b)
   for(let i=0;i<count;i++){const x=engine.next(0,{standalone:true})*Math.min(1,(n-start-i-1)/(RATE*.35));v.setInt16(i*2,Math.round(clamp(x)*32767),true)}
   pieces.push(b)
  }
  return {parts:pieces,samples:n}
 }
 return {RATE,sounds,names,prompt,normalize,create,render}
})()
if(typeof module!=='undefined')module.exports=DayleafAmbience
else if(typeof self!=='undefined')self.DayleafAmbience=DayleafAmbience
