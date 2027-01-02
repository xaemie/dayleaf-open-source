// Local-only library helpers; never fetch source URLs or execute imported text.
const Materials=(()=>{
 const stop=new Set('the and for with from into that this have has was were your you their they but not are can will all about how when what which some more also each than then there been of to in on is a an as at by it be or'.split(' '))
 const words=t=>String(t||'').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)||[]
 const tags=t=>Object.entries(words(t).filter(w=>!stop.has(w)).reduce((a,w)=>(a[w]=(a[w]||0)+1,a),Object.create(null))).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,5).map(x=>x[0])
 function title(filename){return filename.replace(/\.[^.]+$/,'').replace(/[_]+/g,' ').trim()}
 function passages(m){const extra=Array.isArray(m.passages)?m.passages.filter(p=>typeof p.text==='string'):[];const notes=String(m.body||'').split(/\n\s*\n/).map((x,i)=>({location:'Note section '+(i+1),text:x.trim()})).filter(p=>p.text);return [...extra,...notes.filter(n=>!extra.some(p=>p.text===n.text))]}
 function suggest(m){return {title:m.title||title(m.filename||'Untitled'),tags:tags([m.title,m.body,...passages(m).map(p=>p.text)].join(' ')),subject:m.subject||'',author:m.author||'',difficulty:m.difficulty||''}}
 function search(items,{query='',kind='all',subject='',progress='all',since=''}={}){const q=query.trim().toLowerCase();return items.filter(m=>(kind==='all'||m.kind===kind)&&(!subject||[m.subject,m.collection,m.folder,...(m.tags||[])].some(v=>String(v||'').toLowerCase().includes(subject.toLowerCase())))&&(progress==='all'||(progress==='started'?!!(m.resume||m.readerState):!(m.resume||m.readerState)))&&(!since||(m.importedAt||'')>=since)).map(m=>{const hit=passages(m).find(p=>p.text.toLowerCase().includes(q)&&q);const metadata=[m.title,m.filename,m.focus,m.body,m.author,m.subject,m.collection,m.folder,...(m.tags||[]),typeof DayleafBookMetadata!=='undefined'?DayleafBookMetadata.searchText(m):[m.bookMetadata?.title,...(m.bookMetadata?.authors||[])].join(' ')].join(' ').toLowerCase();return {m,hit,match:!q||!!hit||metadata.includes(q)}}).filter(x=>x.match)}
 // Compare exact sentence excerpts, with conservative local linguistic cues. No generated claims.
 const polarity=/\b(?:not|never|no|cannot|can't|mustn't|shouldn't|don't|doesn't|isn't|aren't|avoid)\b/i
 const directions=[['increase','decrease'],['increase','reduce'],['raise','lower'],['before','after'],['allow','prohibit'],['include','exclude'],['more','less'],['always','never']]
 const contrastWord=new Set(directions.flat())
 const simplify=w=>({"mustn't":'not',"shouldn't":'not',"doesn't":'not',"don't":'not',"can't":'not'})[w]||w
 function tokens(t){return String(t).toLowerCase().replace(/[’‘]/g,"'").match(/[\p{L}\p{N}]+(?:'[\p{L}]+)?/gu)?.map(simplify)||[]}
 function stem(w){if(w==='cookies')return 'cookie';if(w.length>5&&w.endsWith('ies'))return w.slice(0,-3)+'y';if(w.length>4&&w.endsWith('s')&&!w.endsWith('ss'))return w.slice(0,-1);return w}
 function significant(t){return tokens(t).filter(w=>(w.length>=3||/^\d+$/.test(w))&&(!stop.has(w)||contrastWord.has(w))&&!polarity.test(w)).map(stem)}
 function sentencePieces(p){const out=String(p.text).slice(0,2400).match(/[^.!?\n]+(?:[.!?]|$)/g)||[p.text];return out.map(x=>x.trim().slice(0,600)).filter(x=>x.length>=12).slice(0,10)}
 function setIntersect(a,b){return [...a].filter(w=>b.has(w))}
 function signature(t){
   const words=significant(t),set=new Set(words)
   return {text:t,set,phrases:new Set(words.slice(0,-1).map((x,i)=>x+' '+words[i+1])),norm:tokens(t).join(' ')}
 }
 function comparison(left,right,ls=signature(left),rs=signature(right)){
   const as=ls.set,bs=rs.set,common=setIntersect(as,bs),ratio=common.length/Math.max(as.size,bs.size,1)
   if(common.length<2)return null
   const phrases=setIntersect(ls.phrases,rs.phrases)
   const opposed=polarity.test(ls.norm)!==polarity.test(rs.norm)
   let relation='related',reason='Both passages use similar terms. Read them together to check whether they make the same point.',strength=common.length+phrases.length+ratio
   // Never infer agreement just from subject overlap; require a close textual match.
   const aligned=ratio>=0.78&&common.length>=3
   const opposite=directions.find(([x,y])=>((as.has(x)&&bs.has(y))||(as.has(y)&&bs.has(x)))&&!(as.has(x)&&as.has(y))&&!(bs.has(x)&&bs.has(y)))
   const otherA=new Set([...as].filter(x=>!contrastWord.has(x))),otherB=new Set([...bs].filter(x=>!contrastWord.has(x)))
   const rest=setIntersect(otherA,otherB),sameRest=rest.length>=2&&rest.length===otherA.size&&rest.length===otherB.size
   const amounts=t=>String(t).match(/\b\d+(?:[.,]\d+)?%?/g)||[],an=amounts(left),bn=amounts(right),numericDifference=an.length&&bn.length&&an.join('|')!==bn.join('|')
   const nonNumeric=s=>new Set([...s].filter(w=>!/^\d+$/.test(w))),na=nonNumeric(as),nb=nonNumeric(bs),sameNumericContext=na.size>=3&&na.size===nb.size&&setIntersect(na,nb).length===na.size
   if(numericDifference&&sameNumericContext){relation='difference';reason='The closely matched source sentences contain different numbers. Check the units, dates and conditions before treating them as conflicting.';strength+=8
   }else if((opposed&&aligned)||(opposite&&sameRest)){
     relation='difference';reason=opposed?'One sentence has a negative expression and the other has a closely matching claim without it. Check their context before deciding they disagree.':'The closely matched sentences use opposing terms: '+opposite.join(' and ')+'. Check whether each applies under the same conditions.';strength+=8
   }else if(!opposed&&!opposite&&!numericDifference&&(ls.norm===rs.norm||(aligned&&phrases.length>=2&&ratio>=0.9))){
     relation='agreement';reason='The source sentences repeat the same or very similar wording. This is a possible shared claim, not proof that the authors agree everywhere.';strength+=7
   }else{
     const practical=t=>/\b(?:for example|for instance|example|step[s]?|procedure|to do this|in practice|first[, ]|then[, ])\b/i.test(t)
     const explaining=t=>/\b(?:means|because|refers to|defined as|principle|reason|purpose|helps|allows)\b/i.test(t)
     if(common.length>=2&&ratio>=0.35&&((practical(left)&&explaining(right))||(practical(right)&&explaining(left)))){
       relation='complementary';reason='One excerpt gives an explanation or principle; the other gives a possible example or procedure. Pair them to connect the idea to practice.';strength+=6
     }
   }
   return {relation,reason,common:common.slice(0,8),score:strength,quoteA:left,quoteB:right}
 }
 function connections(items){
   const results=[]
   // Bound comparisons on large books while preserving exact source locations.
   const selected=items.slice(0,8).map(m=>({m,parts:passages(m).slice(0,60).flatMap((p,index)=>sentencePieces(p).slice(0,4).map(q=>({p,index,q,sig:signature(q)}))).slice(0,120)}))
   for(let i=0;i<selected.length;i++)for(let j=i+1;j<selected.length;j++){
     const {m:a,parts:ap}=selected[i],{m:b,parts:bp}=selected[j];let best=null
     for(const x of ap)for(const y of bp){const c=comparison(x.q,y.q,x.sig,y.sig);if(c&&(!best||c.score>best.score)){best={a:a.id,b:b.id,p:x.p,r:y.p,pIndex:x.index,rIndex:y.index,id:[a.id,b.id].sort().join('/'),...c}}}
     if(best)results.push(best)
   }
   return results.sort((a,b)=>b.score-a.score)
 }
 // Subtitle times are retained as evidence rather than discarded as text.
 function timestamp(value){
   if(typeof value==='number')return Number.isFinite(value)&&value>=0&&value<=86400?value:null
   const m=String(value||'').trim().match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?$/)
   if(!m||Number(m[2])>=60||Number(m[3])>=60)return null
   const n=Number(m[1]||0)*3600+Number(m[2])*60+Number(m[3])+Number((m[4]||'').padEnd(3,'0')||0)/1000
   return n<=86400?n:null
 }
 function clock(value){const ms=Math.round(value*1000),h=Math.floor(ms/3600000),m=Math.floor(ms/60000)%60,s=Math.floor(ms/1000)%60;return [h,m,s].map(x=>String(x).padStart(2,'0')).join(':')+'.'+String(ms%1000).padStart(3,'0')}
 function subtitleText(t){return String(t).replace(/<[^>]*>/g,'').replace(/&(?:amp|lt|gt|quot|apos|nbsp);/g,x=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&nbsp;':' '})[x]).replace(/\s+/g,' ').trim()}
 function transcript(text,format='auto'){
   const raw=String(text||'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim()
   if(!raw)throw Error('Choose a transcript that has text.')
   if(raw.length>2000000)throw Error('Transcript exceeds 2 MB. Add a shorter excerpt.')
   const timed=format==='srt'||format==='vtt'||(format==='auto'&&(/WEBVTT/i.test(raw.slice(0,40))||/-->/.test(raw)))
   if(!timed)return {passages:textPassages(raw,'Imported transcript').map(p=>({...p,kind:'transcript'})).slice(0,500),omitted:0,timed:false}
   const cues=[]
   for(const block of raw.split(/\n[ \t]*\n/)){
     const lines=block.split('\n');if(/^\s*(?:NOTE|STYLE|REGION)\b/.test(lines[0]))continue
     const i=lines.findIndex(x=>x.includes('-->'));if(i<0)continue
     const match=lines[i].match(/^\s*(\S+)\s+-->\s+(\S+)/);if(!match)continue
     const start=timestamp(match[1]),end=timestamp(match[2]),body=subtitleText(lines.slice(i+1).join(' '))
     if(start===null||end===null||end<=start||!body)continue
     cues.push({location:'Imported transcript · '+clock(start)+'–'+clock(end),text:body.slice(0,16000),kind:'transcript',start,end})
   }
   if(!cues.length)throw Error('No readable subtitle times found. Choose a valid SRT/VTT file or paste plain transcript text.')
   cues.sort((a,b)=>a.start-b.start||a.end-b.end)
   const unique=cues.filter((c,i)=>!i||c.start!==cues[i-1].start||c.end!==cues[i-1].end||c.text!==cues[i-1].text)
   // Combine short adjacent captions into useful learning passages without losing the time range.
   const groups=[]
   for(const c of unique){const prev=groups.at(-1);if(prev&&c.start-prev.end<=3&&c.end-prev.start<=45&&prev.text.length+c.text.length<1000){prev.end=Math.max(prev.end,c.end);prev.text+=' '+c.text;prev.location='Imported transcript · '+clock(prev.start)+'–'+clock(prev.end)}else groups.push({...c})}
   return {passages:groups.slice(0,500),omitted:Math.max(0,groups.length-500),timed:true}
 }
 function attachTranscript(m,text,format='auto',filename='',origin='imported'){
   const result=transcript(text,format),existing=(m.passages||[]).filter(p=>p.kind!=='transcript')
   const capacity=500-existing.length,kept=result.passages.slice(0,Math.max(0,capacity)).map(p=>({...p,location:origin==='local speech model'?p.location.replace('Imported transcript','Local speech transcript (verify text)'):p.location,origin})),omitted=result.omitted+result.passages.length-kept.length
   if(!kept.length)throw Error('This material has reached its passage limit. Keep a shorter excerpt.')
   return {...m,passages:[...existing,...kept],extraction:'extracted',extractionMessage:(origin==='local speech model'?'Local speech model transcript saved.':'Learner-supplied transcript attached.')+' Check the wording against the original recording.'+(omitted?' '+omitted+' additional passage(s) omitted. Use a smaller transcript.':''),transcriptInfo:{filename:String(filename||'Pasted transcript').slice(0,300),timed:result.timed,origin,passages:kept.length,updatedAt:new Date().toISOString()}}
 }
 function addVisualNote(m,seconds,description,ocrText=''){
   const start=timestamp(seconds),body=String(description||'').trim(),ocr=String(ocrText||'').trim();if(start===null)throw Error('Use a time like 00:02:15 or 02:15.');if(m.mediaInfo?.duration&&start>m.mediaInfo.duration+0.5)throw Error('Choose a timestamp inside this video.');if(!body&&!ocr)throw Error('Write a visual observation or review the extracted frame text.');if((m.passages||[]).length>=500)throw Error('This material has reached its passage limit.')
   const entry={location:'Video frame note · '+clock(start),kind:'visual',start,text:[body?'Learner observation: '+body:'',ocr?'Frame OCR (verify text): '+ocr:''].filter(Boolean).join('\n').slice(0,16000)}
   return {...m,passages:[...(m.passages||[]),entry]}
 }
 function mediaKind(f){const type=String(f.type||''),name=String(f.name||'');return /^video\//.test(type)||/\.(mp4|avi|mkv|m4v|mov|webm)$/i.test(name)?'video':/^audio\//.test(type)||/\.(wav|mp3|m4a|ogg|aac|flac)$/i.test(name)?'audio':''}
 function fileQueue(existing,incoming,limit=100){
   const files=[...existing],empty=[],overflow=[]
   for(const f of Array.from(incoming||[])){
     if(!f||!Number.isFinite(f.size)||f.size<=0){empty.push(String(f?.name||'Empty file'));continue}
     if(files.includes(f))continue
     if(files.length>=limit){overflow.push(String(f.name||'File'));continue}
     files.push(f)
   }
   return {files,empty,overflow}
 }
 async function fingerprint(f){if(f.size>64*1024*1024||!globalThis.crypto?.subtle)return '';const a=await crypto.subtle.digest('SHA-256',await f.arrayBuffer());return [...new Uint8Array(a)].map(x=>x.toString(16).padStart(2,'0')).join('')}
 function resume(m,info){return {...m.resume,...info,updatedAt:new Date().toISOString()}}
 const textPassages=(txt,label='Text')=>String(txt).replace(/\r\n/g,'\n').split(/\n\s*\n/).flatMap(x=>x.match(/[\s\S]{1,4000}/g)||[]).filter(x=>x.trim()).map((text,i)=>({location:label+' '+(i+1),text:text.trim()}))
 async function zipTexts(blob,pattern,check){const u=new Uint8Array(await blob.arrayBuffer()),v=new DataView(u.buffer);let end=-1;for(let i=u.length-22;i>=Math.max(0,u.length-65557);i--)if(v.getUint32(i,true)===0x06054b50){end=i;break}if(end<0)throw Error('Archive directory missing');let pos=v.getUint32(end+16,true),count=v.getUint16(end+10,true),out=[],total=0;for(let i=0;i<count;i++){check();if(pos+46>u.length||v.getUint32(pos,true)!==0x02014b50)throw Error('Invalid archive entry');const method=v.getUint16(pos+10,true),csize=v.getUint32(pos+20,true),size=v.getUint32(pos+24,true),nl=v.getUint16(pos+28,true),el=v.getUint16(pos+30,true),cl=v.getUint16(pos+32,true),local=v.getUint32(pos+42,true),name=new TextDecoder().decode(u.slice(pos+46,pos+46+nl));pos+=46+nl+el+cl;if(!pattern.test(name))continue;if(size>2e6||total+size>4e6)throw Error('Text exceeds extraction limit; add a smaller excerpt');if(local+30>u.length||v.getUint32(local,true)!==0x04034b50)throw Error('Invalid compressed entry');const start=local+30+v.getUint16(local+26,true)+v.getUint16(local+28,true);if(start+csize>u.length)throw Error('Incomplete archive');let body=u.slice(start,start+csize);if(method===8){const reader=new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let chunks=[],length=0;try{while(true){check();const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>size||length>2e6)throw Error('Unsafe compressed entry');chunks.push(value)}}finally{await reader.cancel()}body=new Uint8Array(await new Blob(chunks).arrayBuffer())}else if(method!==0)continue;if(body.length!==size)throw Error('Incomplete compressed entry');total+=size;out.push({name,text:new TextDecoder().decode(body)})}return out}
 async function extract(f,{signal,onProgress=()=>{},recognise=false}={}){const check=()=>{if(signal?.aborted)throw Error('Extraction cancelled')};check();onProgress('Reading '+f.name);let result=[],status='manual',message='Original saved. Add a transcript, OCR text or notes for source evidence.';const media=mediaKind(f);if(media){let metadata=null;try{if(typeof Extractors!=='undefined')metadata=await Extractors.media(f,{kind:media,signal,onProgress})}catch(e){if(signal?.aborted)throw e}check();return {passages:[],status:'manual',message:'Original saved. '+(metadata?'Media information read locally. ':'Media preview depends on the browser. ')+'Attach a transcript for speech evidence'+(media==='video'?' or add a visual note at a video timestamp.':'.'),metadata}}if(f.size>64*1024*1024)return {passages:[],status,message:'Large file: original retained. Add a smaller text excerpt.'};try{if(typeof Extractors!=='undefined'&&/\.pdf$/i.test(f.name))return await Extractors.pdf(f,{signal,onProgress,recognise});if(typeof Extractors!=='undefined'&&recognise&&/^image\/(png|jpeg|webp)$/.test(f.type)){const text=await Extractors.ocr(f,{signal,onProgress});return {passages:textPassages(text,'Image OCR (English; verify text)'),status:text?'extracted':'manual',message:text?'English OCR completed locally. Check its accuracy.':'No readable text. Add notes manually.'}}if(/\.(txt|md|csv|srt|vtt)$/i.test(f.name)||f.type==='text/plain'){const txt=await f.slice(0,2000000).text();result=/\.(srt|vtt)$/i.test(f.name)?transcript(txt,f.name.toLowerCase().endsWith('.srt')?'srt':'vtt').passages:textPassages(txt,'Text section')}else if(/\.(docx|epub|odt|pptx)$/i.test(f.name)){const pat=/\.docx$/i.test(f.name)?/^word\/document\.xml$/:/\.odt$/i.test(f.name)?/^content\.xml$/:/\.pptx$/i.test(f.name)?/^ppt\/slides\/slide\d+\.xml$/:/\.(xhtml|html|htm)$/i;const docs=await zipTexts(f,pat,check);for(const doc of docs){check();const parser=new DOMParser(),xm=parser.parseFromString(doc.text,'application/xml');if(xm.querySelector('parsererror'))continue;const nodes=[...xm.getElementsByTagName('*')].filter(n=>['p','h','h1','h2','h3','li'].includes(n.localName));const chunks=nodes.length?nodes.map(n=>n.textContent):[xm.documentElement.textContent];result.push(...textPassages(chunks.join('\n\n'),doc.name))}}check();if(result.length){status='extracted';message='Text extracted locally. Check the passages against the original.'}}catch(e){if(signal?.aborted)throw e;message='Extraction unavailable: '+e.message+'. Keep the original and paste notes.'}onProgress(message);return {passages:result.slice(0,500),status,message}}
 return {title,passages,suggest,search,connections,comparison,fileQueue,fingerprint,resume,textPassages,timestamp,clock,transcript,attachTranscript,addVisualNote,mediaKind,extract,zipTexts}
})();if(typeof module!=='undefined')module.exports=Materials
