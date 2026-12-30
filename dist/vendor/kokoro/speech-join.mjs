// Preserve speech, trim only excessive boundary silence and level voices gently.
// The model runs in bounded utterances. The listener receives one uninterrupted PCM file.
export function joinSpokenPCM(samples, gapSeconds, rate=24000){
  const length=samples.length
  if(!length)throw Error('No speech samples.')
  const window=Math.max(1,Math.floor(rate*.01)),scan=Math.min(length,Math.floor(rate*1.0))
  let peak=0;for(let i=0;i<length;i++){const x=Number.isFinite(samples[i])?Math.abs(samples[i]):0;if(x>peak)peak=x}
  const cutoff=Math.max(.0009,peak*.006)
  const audible=(start,end)=>{let max=0;for(let i=start;i<end;i++)max=Math.max(max,Math.abs(Number.isFinite(samples[i])?samples[i]:0));return max>=cutoff}
  let first=0,last=length
  while(first+window<scan&&!audible(first,first+window))first+=window
  while(last-window>Math.max(first,length-scan)&&!audible(last-window,last))last-=window
  // Keep a little room around the actual utterance; speech is never cut at a word boundary.
  first=Math.max(0,first-Math.round(rate*.035));last=Math.min(length,last+Math.round(rate*.045))
  if(last<=first+window){first=0;last=length}
  const spoken=last-first,gap=Math.round(Math.max(0,Math.min(4,Number(gapSeconds)||0))*rate)
  const bytes=new ArrayBuffer((spoken+gap)*2),view=new DataView(bytes),gain=peak>0?Math.max(.82,Math.min(1.32,.82/peak)):1
  const fade=Math.min(Math.floor(rate*.004),Math.floor(spoken/2))
  for(let j=0;j<spoken;j++){
    const sample=Number.isFinite(samples[first+j])?samples[first+j]:0,edge=fade?Math.min(1,j/fade,(spoken-1-j)/fade):1
    const v=Math.max(-1,Math.min(1,sample*gain*edge));view.setInt16(j*2,v<0?Math.round(v*32768):Math.round(v*32767),true)
  }
  return {bytes,samples:spoken+gap,spoken,trimmed:length-spoken,gap}
}
