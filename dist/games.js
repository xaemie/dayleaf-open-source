'use strict';
// Play & Learn: all answer keys originate in the selected lesson or the clearly labeled sample.
const DayleafGames=(()=>{
  const R=typeof Review!=='undefined'?Review:require('./review.js')
  const clean=t=>String(t??'').replace(/\s+/g,' ').trim()
  const norm=t=>R.normal(t)
  const unique=(arr,key=x=>x)=>[...new Map(arr.map(x=>[key(x),x])).values()]
  const mix=(xs,random=Math.random)=>{const a=[...xs];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
  const games=[
    ['meaning','Match meanings','Join each word to its meaning.','⬚','Two meanings'],
    ['problem','Problem & solution','Pair each situation with its next step.','↔','Two problems with answers'],
    ['order','Put it in order','Place the lesson steps in the right order.','≡','Three steps in order'],
    ['truth','True or false','Is it true or false?','✓','A number in your notes'],
    ['fill','Missing word','Recall a key word from its source sentence.','_','A key word in your notes'],
    ['choice','Choose an answer','Pick the right answer.','●','A question with choices'],
    ['memory','Memory pairs','Turn over two cards and match each question to its answer.','▣','Two question and answer pairs'],
    ['time','Beat your own time','Try the same questions again; speed is optional.','◷','Three questions with right answers'],
    ['flip','Flip & recall','Think first, reveal the answer then check yourself.','◇','An idea with an answer'],
    ['mistake','Spot the mistake','Find what’s wrong.','!','A number in your notes'],
    ['sort','Sort the ideas','Place statements into question-type groups.','▤','Two kinds of ideas'],
    ['scramble','Unscramble','Rearrange letters in an important lesson word.','Aa','A word of 4–12 letters'],
    ['real','Real-life choice','Choose the step recommended in a situation.','→','A situation with choices'],
    ['numbers','Number challenge','Type the number.','#','A number question'],
    ['sprint','Review sprint','A little bit of everything.','✦','One question']
  ].map(([id,name,description,icon,requirement])=>({id,name,description,icon,requirement}))
  // Visual families describe the mechanics of the actual game. The little
  // material objects are inert symbols, not invented questions or scores.
  const gameMaterial=id=>({meaning:'matching',problem:'matching',order:'blocks',truth:'binary',fill:'writing',choice:'choice',memory:'memory',time:'timer',flip:'flip',mistake:'search',sort:'sorting',scramble:'letters',real:'choice',numbers:'numbers',sprint:'sprint'})[id]||'choice'
  const sample={id:'games-sample',title:'Example: Friday at a bakery',demo:true,notes:[
    'A bakery can make 6 cakes on Friday.',
    'A held order is a place reserved until the agreed time.',
    'A payment receipt confirms money received for the agreed order.',
    'Capacity means the amount of work a business can handle.',
    'A due date is the agreed day a job must finish.',
    'If a held order expires without payment, the bakery can offer that place to someone else.',
    'If a buyer describes a new order, the baker should confirm the date and price before promising it.',
    'The bakery needs 3 hours to prepare the cake.',
    'The bakery has 5 paid orders on Friday.',
    'First check the order details, then confirm the price and finally send a receipt.'
  ]}
  const sampleEvidence=()=>sample.notes.map((text,i)=>({sourceId:sample.id,title:'Bakery sample notes',location:'Sample note '+(i+1),text}))
  // Explicit game questions belong to the selected lesson, even when the
  // same original material is used in another lesson. No guessing or fabricated
  // answer keys: only strict Q:/A: lines supplied by the learner are accepted.
  function parseGameNotes(value){
    const lines=String(value??'').split(/\r?\n/).map(clean).filter(Boolean)
    if(lines.length%2||lines.length>40)return null
    const pairs=[]
    for(let i=0;i<lines.length;i+=2){
      const q=lines[i].match(/^Q:\s*(.{3,200}\?)$/i),a=lines[i+1].match(/^A:\s*(.{1,260})$/i)
      if(!q||!a||!a[1].trim())return null
      pairs.push({question:q[1],answer:a[1]})
    }
    if(unique(pairs,x=>norm(x.question)).length!==pairs.length||unique(pairs,x=>norm(x.answer)).length!==pairs.length)return null
    // Avoid ambiguous memory tiles (e.g. the same text on both sides).
    if(unique(pairs.flatMap(x=>[x.question,x.answer]),norm).length!==pairs.length*2)return null
    return pairs
  }
  function storedGameNotes(data,session){
    return (data.materials||[]).filter(m=>session?.sourceIds?.includes(m.id)).find(m=>typeof m.gameNotes?.[session.id]==='string')
  }
  function evidence(data,session){
    if(session?.demo)return sampleEvidence()
    if(!session)return []
    const materials=(data.materials||[]).filter(m=>session.sourceIds?.includes(m.id))
    const notes=materials.flatMap(m=>(parseGameNotes(m.gameNotes?.[session.id])||[]).map((pair,index)=>({
      sourceId:m.id,title:m.title||'Lesson material',location:'Your game notes · Pair '+(index+1),
      text:'Q: '+pair.question+' A: '+pair.answer,explicitPair:pair
    })))
    return [...notes,...R.evidenceFor(materials,session).evidence]
  }
  const pairFrom=(e,i)=>{const q=e.explicitPair?{...e.explicitPair,concept:e.explicitPair.question,kind:'authored'}:R.understand(e.text);return q?{...q,id:'e'+i,e}:null}
  function makePairItems(arr,random){return arr.length>=2?[{kind:'pairs',pairs:arr.slice(0,4),left:mix(arr.slice(0,4),random),right:mix(arr.slice(0,4),random)}]:[]}
  function pairable(arr){return unique(unique(arr,x=>norm(x.question)),x=>norm(x.answer))}
  function numberChoice(c,random){
    if(!c.exact||!/^\d+(?:\.\d+)?$/.test(c.answer))return null
    const n=Number(c.answer),options=unique([String(n),String(n+1),String(n===0?2:n-1)]);if(options.length<3)return null
    return {...c,kind:'choice',options:mix(options,random)}
  }
  function choices(arr,random){
    return arr.map(c=>numberChoice(c,random)).filter(Boolean)
  }
  function decisionChoice(c,arr,random){
    // Ask what the source recommends rather than claiming another source action
    // would never work. Distinct answers are from other explicit conditions.
    const alternatives=unique(arr.filter(x=>x.id!==c.id&&x.kind==='decision'&&norm(x.answer)!==norm(c.answer)&&!norm(c.e.text).includes(norm(x.answer))).map(x=>x.answer))
    return alternatives.length?{...c,question:c.question+' Choose the action stated in this passage.',kind:'choice',options:mix([c.answer,...alternatives.slice(0,2)],random)}:null
  }
  function sequence(e){
    // Only explicitly ordered clauses from ONE source sentence. Never infer order
    // from arbitrary lines or the way a list happens to be laid out.
    const m=e.text.match(/^First(?:ly)?[, ]+(.+?)[,;]\s*then\s+(.+?)[,;]?(?:\s+and)?\s+finally\s+(.+?)[.?!]?$/i)
    if(!m)return null
    const sequence=m.slice(1).map(x=>clean(x).replace(/[,;.]$/,''))
    return sequence.every(x=>x.length>=4)&&unique(sequence,norm).length===3?sequence:null
  }
  function keyWord(c){
    const words=c.concept.match(/[A-Za-z]{4,12}/g)||[],source=c.e.text
    return words.find(w=>!['this','that','what','where','when','which','about','what','some','there','their','with','will'].includes(w.toLowerCase())&&new RegExp('\\b'+w+'\\b','i').test(source))?.toLowerCase()
  }
  function makeWord(c,random){
    const word=keyWord(c);if(!word)return null
    const re=new RegExp('\\b'+word+'\\b','i'),prompt=c.e.text.replace(re,'_____')
    if(new RegExp('\\b'+word+'\\b','i').test(prompt))return null
    return {...c,key:word,question:prompt,answer:word,letters:(()=>{const a=mix([...word],random);return a.join('')===word?[...a].reverse():a})()}
  }
  function available(es,random=Math.random){
    const facts=es.map(pairFrom).filter(Boolean),pairs=pairable(facts),meanings=pairable(facts.filter(c=>c.kind==='meaning').map(c=>({...c,question:c.concept}))),decisions=pairable(facts.filter(c=>c.kind==='decision'))
    const words=unique(facts.map(c=>makeWord(c,random)).filter(Boolean),c=>c.answer)
    const numeric=facts.filter(c=>c.exact),exact=choices(numeric,random),real=decisions.map(c=>decisionChoice(c,decisions,random)).filter(Boolean);
    const sortedKinds=['quantity','decision','meaning','action','relationship'],labels={quantity:'Quantity',decision:'When or if',meaning:'Meaning',action:'Action',relationship:'Connection'}
    const sortFacts=facts.filter(c=>sortedKinds.includes(c.kind)),hasSort=unique(sortFacts.map(c=>c.kind)).length>=2
    const sortItems=hasSort?sortFacts.slice(0,8).map(c=>({...c,kind:'choice',question:'Which kind of question is this? '+c.question,answer:labels[c.kind],options:unique(sortFacts.map(x=>labels[x.kind]))})):[]
    const optionTruth=numeric.map((c,i)=>({...c,kind:'choice',question:c.question+' Claim: '+(i%2?Number(c.answer)+1:c.answer)+'. Does that number match your source?',answer:i%2?'False':'True',options:['True','False']}))
    const errors=numeric.map(c=>{const incorrect=String(Number(c.answer)+1);return {...c,kind:'choice',question:'Which number is wrong for this question? '+c.question,answer:incorrect,options:mix([String(c.answer),incorrect],random)}})
    const orders=es.map(e=>{const list=sequence(e);return list?{kind:'order',e,question:'Put the three steps in the order the notes give them.',list,items:mix(list,random)}:null}).filter(Boolean)
    const cards=facts.map(c=>({...c,kind:'self'}))
    const memory=pairs.length>=2?[{kind:'memory',pairs:pairs.slice(0,3),tiles:mix(pairs.slice(0,3).flatMap(c=>[{pair:c.id,label:c.question},{pair:c.id,label:c.answer}]),random)}]:[]
    return {meaning:makePairItems(meanings,random),problem:makePairItems(decisions,random),order:orders,truth:optionTruth,fill:words.map(c=>({...c,kind:'entry'})),choice:[...exact,...real],memory,time:exact.length+real.length>=3?[...exact,...real].slice(0,5):[],flip:cards,mistake:errors,sort:sortItems,scramble:words.filter(c=>new Set(c.letters).size>1).map(c=>({...c,kind:'scramble'})),real,numbers:numeric.map(c=>({...c,kind:'entry'})),sprint:[...exact,...real,...cards.filter(c=>!c.exact)].slice(0,5)}
  }
  function grade(item,response){return R.matches(response,item.answer)}
  function gradeOrder(item,indices){return indices.length===item.list.length&&indices.every((idx,i)=>item.items[idx]===item.list[i])}
  function pairMatch(item,left,right){return item.left[left]?.id!==undefined&&item.left[left]?.id===item.right[right]?.id}
  function memoryMatch(item,a,b){return a!==b&&item.tiles[a]?.pair!==undefined&&item.tiles[a]?.pair===item.tiles[b]?.pair}
  const gamePaths={
    meaning:'M10 7H7a5 5 0 0 0 0 10h3m4-10h3a5 5 0 1 1 0 10h-3M9 12h6',
    problem:'M3 5h8v8H3zM13 11h8v8h-8zM7 8v2m-1 1h2M15 15l1.5 1.5L19 14M11 9h6v2',
    order:'M4 4h16v4H4zM4 10h16v4H4zM4 16h16v4H4zM7 6h.1m-.1 6h.1m-.1 6h.1',
    truth:'M3.5 7.5l3 3 5-5m3 9 6 6m0-6-6 6',
    fill:'M4 19h10M5 15l1-4L17 2l4 4-10 10-6 1zM14.5 5l4 4',
    choice:'M9 5h11M9 12h11M9 19h11M4 4h2v2H4zM3.5 12l1.5 1.5L7 11M4 18h2v2H4z',
    memory:'M6 4h13v13H6zM3 8v13h13M8.5 7H16v7.5h-7.5z',
    time:'M12 6a8 8 0 1 1 0 16 8 8 0 0 1 0-16ZM10 2h4m-2 0v4M17 7l2-2m-7 4v5l3 1',
    flip:'M3 8l9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5',
    mistake:'M9.8 2.5a7.3 7.3 0 1 1 0 14.6 7.3 7.3 0 0 1 0-14.6Zm5.5 12.8 6.1 6.1M9.8 6v4m0 3h.01',
    sort:'M3 5h8v14H3zM13 5h8v14h-8zM5.5 9h3m-3 4h3m7-4h3m-3 4h3',
    scramble:'M2 16 6 6l4 10m-6-4h4M14 6h3a2.5 2.5 0 0 1 0 5h-3V6Zm0 5h3.5a2.5 2.5 0 0 1 0 5H14v-5ZM3 20h18',
    real:'M3 5h7v5H3zM14 14h7v5h-7zM10 7.5h6v3m0 0-2.5-2.5m2.5 2.5 2.5-2.5',
    numbers:'M10 3 7 21m10-18-3 18M4 9h16M3 15h16',
    sprint:'M13 2 5 13h6l-1 9 9-12h-7z',
    leaf:'M20 3c-7.5 0-15 4.6-15 12 0 3.3 2.8 5 5.4 4.6C17.2 18.7 20 10.1 20 3ZM4 21 16 9',
    success:'m4 12 5 5 11-11',
    retry:'M4 10a8 8 0 1 1 .2 5M4 4v6h6'
  }
  const gameGlyph=id=>'<svg class="dl-game-glyph" aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+(gamePaths[id]||gamePaths.choice)+'"/></svg>'
  const gameArtwork=(id,kind='card')=>'<span class="dl-game-art dl-game-art-'+kind+'" aria-hidden="true"><span class="dl-game-token">'+gameGlyph(id)+'</span></span>'
  const pure={games,sample,evidence,available,grade,gradeOrder,pairMatch,memoryMatch,sequence,gameMaterial,gameGlyph,gameArtwork,parseGameNotes,storedGameNotes}
  if(typeof document==='undefined')return pure

  let lessonId=null,sessionDay=null,gameId=null,round=null,topHTML='',best=new Map(),message='',filter='all',catalogOpen=false,sampleReturn=null;
  const session=()=>lessonId===sample.id?sample:(data.sessions||[]).find(s=>s.id===lessonId)
  const all=()=>[sample,...(data.sessions||[])]
  const buttonText=(act,text,extra='',cls='outline')=>button(act,text,'',cls,extra)
  const current=()=>round?.items[round.index]
  const el=s=>document.querySelector(s)
  const escape=esc
  const safeAttr=v=>escape(v)
  const getGame=()=>games.find(g=>g.id===gameId)

  function openLesson(id,day){lessonId=id&&(data.sessions||[]).some(s=>s.id===id)?id:sample.id;sessionDay=day||null;gameId=null;round=null;message='';filter='all';catalogOpen=false;sampleReturn=null}
  function initialLesson(){const list=data.sessions||[];return list.find(s=>(data.done||[]).some(k=>k.startsWith(s.id+'/')))||list[0]||sample}
  const modeSet=()=>available(evidence(data,session()))
  function reset(selectedItems=null,retry=false){
    const items=selectedItems||(modeSet()[gameId]||[]);
    round={items:items.slice(0,5),index:0,checked:0,right:0,self:0,matched:[],left:null,order:[],flipped:[],entry:'',revealed:false,feedback:null,letterPicks:[],selfRemembered:0,done:false,started:Date.now(),elapsed:0,attempts:0,answerLog:[],retry}
    message=''
  }
  function open(id){if(!modeSet()[id]?.length)return;gameId=id;reset();render(topHTML);focusTitle()}
  function openSample(id){const previous=!session()?.demo?{lessonId,sessionDay}:null;openLesson(sample.id);sampleReturn=previous;open(id)}
  function returnToRoom(){if(sampleReturn&&data.sessions.some(s=>s.id===sampleReturn.lessonId)){lessonId=sampleReturn.lessonId;sessionDay=sampleReturn.sessionDay}sampleReturn=null;gameId=null;round=null;message='';redraw();focusTitle()}
  function retryMissed(){
    const items=round?.answerLog.filter(x=>!x.correct).map(x=>x.item)||[]
    if(!items.length)return
    // The actual missed prompts and keys, not newly generated alternatives.
    // A short retry is not eligible for the full-round time record.
    reset(items,true);message='The tricky ones! Give them another go.';render(topHTML);focusTitle()
  }
  function focusTitle(){el('.dl-game-heading')?.focus({preventScroll:true})}
  function focusQuestion(){(el('.dl-game-feedback h3')||el('.dl-game-prompt')||el('.dl-game-heading'))?.focus({preventScroll:true})}
  function source(c){
    if(!c?.e)return ''
    return '<details class="dl-game-source" open><summary>From the lesson</summary><p>'+escape(c.e.title)+' · '+escape(c.e.location)+'</p><blockquote>'+escape(c.e.text)+'</blockquote>'+(!session()?.demo?(c.e.explicitPair?buttonText('dlGameEditNotes','Edit notes','','text'):button('source','Show my notes','book','text','data-id="'+safeAttr(c.e.sourceId)+'"')):'')+'</details>'
  }
  function lessonNotes(){
    const s=session()
    if(s?.demo)return '<details class="dl-game-notes"><summary>Quick bakery notes</summary>'+sample.notes.map(n=>'<p>'+escape(n)+'</p>').join('')+'</details>'
    return '<p class="dl-game-note">Games use your lesson notes. Open the lesson to read or add more.</p>'+button('session','My lesson','book','text',attrs(s,sessionDay||nextDate(s)))
  }
  function lessonSelector(){
    return '<div class="dl-game-settings"><label for="dl-game-lesson" class="dl-game-lesson-label"><span class="dl-game-visually-hidden">My lesson</span><svg class="dl-jan-book-icon" aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14"/></svg><select id="dl-game-lesson" aria-label="My lesson">'+all().map(s=>'<option value="'+safeAttr(s.id)+'" '+(s.id===lessonId?'selected':'')+'>'+escape(s.title)+'</option>').join('')+'</select></label>'+(!session()?.demo&&R.occurrences(session()).length>1?'<label for="dl-game-date">Which day?<select id="dl-game-date">'+R.occurrences(session()).map(d=>'<option value="'+safeAttr(d)+'" '+(d===sessionDay?'selected':'')+'>'+escape(P.pretty(d))+'</option>').join('')+'</select></label>':'')+'</div>'
  }
  function editGameNotes(){
    const s=session()
    if(!s||s.demo)return
    const m=storedGameNotes(data,s)||(data.materials||[]).find(m=>s.sourceIds?.includes(m.id))
    if(!m){actions.session?.({dataset:{id:s.id,day:sessionDay||nextDate(s)}});return}
    const old=typeof m.gameNotes?.[s.id]==='string'?m.gameNotes[s.id]:''
    show('Edit notes for '+s.title,'<p>Write at least two questions and their answers to play Memory pairs. These game notes belong to this lesson. Your original study material stays unchanged.</p><label>Question and answer notes<textarea name="game-notes" rows="10" maxlength="12000" autofocus placeholder="Q: What is one idea from this lesson?&#10;A: Write the answer here.&#10;&#10;Q: What is another idea?&#10;A: Write a different answer here.">'+escape(old)+'</textarea></label><p class="hint">Use Q: and A: on separate lines for each pair. Add up to 20 different pairs. Keep every answer different.</p>'+foot(buttonText('close','Cancel'),submit('Save and check again','check')),async fd=>{
      const value=String(fd.get('game-notes')||'').trim(),pairs=parseGameNotes(value)
      if(!pairs)throw Error('Put each question (ending in ?) on a Q: line and its answer on the next A: line. Use different questions and answers (up to 20 pairs).')
      await update(d=>{const item=d.materials.find(x=>x.id===m.id);if(!item)throw Error('This lesson material is no longer available.');item.gameNotes={...item.gameNotes,[s.id]:value}})
      gameId=null;round=null;catalogOpen=false;filter='all';lessonId=s.id
      hide();render(topHTML);focusTitle()
      toast(modeSet().memory.length?'Memory pairs is ready for your lesson!':'Notes saved. Add more different question and answer pairs to unlock Memory pairs.')
    })
  }
  function room(){
    const selected=session(),set=modeSet(),ready=games.filter(g=>set[g.id].length),playable=ready.length
    const selectedSample=!!selected?.demo,featuredIsSample=selectedSample||!playable
    const hero=featuredIsSample?games.find(g=>g.id==='memory'):ready.find(g=>g.id==='memory')||ready[0]
    const ordered=[...games].sort((a,b)=>Number(!!set[b.id].length)-Number(!!set[a.id].length))
    const show=filter==='ready'?ordered.filter(g=>set[g.id].length):ordered
    const cards=items=>'<div class="dl-game-grid dl-game-shelf-grid">'+items.map(g=>{const n=set[g.id].length;return '<article class="dl-game-card '+(n?'is-ready':'is-locked')+'" data-game-id="'+g.id+'" data-game-material="'+gameMaterial(g.id)+'">'+gameArtwork(g.id)+'<div><h3>'+escape(g.name)+'</h3><p>'+escape(g.description)+'</p><small id="dl-game-why-'+g.id+'">'+escape(n?'Ready to play':g.requirement+' needed')+'</small></div>'+buttonText('dlGameOpen',n?'Play!':'Needs notes','data-game="'+g.id+'" aria-label="'+(n?'Play! ':'Needs notes: ')+escape(g.name)+'" aria-describedby="dl-game-why-'+g.id+'" '+(n?'':'disabled aria-disabled="true"'),n?'primary':'outline')+'</article>'}).join('')+'</div>'
    const condition=selectedSample?'Try any game using the bakery’s sample notes. Your personal progress is not changed.':set.memory.length?'Memory pairs is ready for this lesson.': 'Add two different questions and answers to play Memory pairs with this lesson.'
    const sampleLinks=['fill','order','truth'].map(id=>{const g=games.find(x=>x.id===id);return buttonText('dlGameSample',escape(g.name),'data-game="'+id+'" aria-label="Play sample: '+escape(g.name)+'"','text')}).join('')
    const recommended=(featuredIsSample?['order','truth'].map(id=>games.find(g=>g.id===id)):ready.filter(g=>g.id!==hero.id).slice(0,2)).filter(Boolean);
    return '<section class="glossy-game-home" aria-labelledby="glossy-play-title"><div class="glossy-game-home-copy"><div class="dl-game-hero dl-jan-game-head"><div><span class="kicker">Play & Learn · 15 games</span><h1 class="dl-game-heading" id="glossy-play-title" tabindex="-1">Pick a <i>game.</i></h1></div></div>'
      +'<section class="dl-jan-lesson-strip" aria-label="Selected lesson">'+lessonSelector()+'<span class="glossy-game-source-count">'+(selectedSample?'Sample notes':(selected.sourceIds||[]).length+' source'+((selected.sourceIds||[]).length===1?'':'s'))+'</span><div class="dl-jan-game-availability"><p>'+escape(condition)+'</p>'+(!selectedSample?'<small>'+playable+' games ready from this lesson</small>':'')+'</div>'+(!selectedSample?buttonText('dlGameEditNotes','Edit game notes','','text dl-jan-edit'):'')+'</section>'
      +'<div class="glossy-game-recommendations" aria-label="Suggested games"><div class="glossy-feature-game" data-game-id="'+hero.id+'" data-game-material="'+gameMaterial(hero.id)+'"><span><strong id="dl-jan-feature-name">'+escape(hero.name)+'</strong><small>'+escape(hero.description)+(featuredIsSample?' · Sample game':' · From your lesson')+'</small></span>'+buttonText('dlGameFeature',featuredIsSample?'Play sample':'Play now','data-game="'+hero.id+'" data-sample="'+featuredIsSample+'" aria-label="Open '+escape(hero.name)+(featuredIsSample?' sample':'')+'"','text')+'</div>'+(recommended.length?recommended.map(g=>'<div><span><strong>'+escape(g.name)+'</strong><small>'+escape(g.description)+(featuredIsSample?' · Sample game':'')+'</small></span>'+buttonText('dlGameRecommended',featuredIsSample?'Play sample':'Open','data-game="'+g.id+'" data-sample="'+featuredIsSample+'" aria-label="Open '+escape(g.name)+(featuredIsSample?' sample':'')+'"','text')+'</div>').join(''):'')+'</div>'
      +'<div class="glossy-game-home-actions">'+buttonText('dlGameCatalog',catalogOpen?'Close game list':'Browse all games','aria-expanded="'+catalogOpen+'" aria-controls="dl-game-catalog"','primary')+buttonText('dlGameRecommended',(featuredIsSample||!set.sprint.length)?'Quick sample review':'Quick review','data-game="sprint" data-sample="'+(featuredIsSample||!set.sprint.length)+'" aria-label="Open '+((featuredIsSample||!set.sprint.length)?'sample quick review':'quick review')+'"','text')+'</div></div><figure class="dl-jan-game-picture glossy-learning-art"><img class="glossy-learning-image" src="green/tiles.png" alt="" width="420" height="420" decoding="async" draggable="false"></figure></section>'
      +'<details class="gallery-sample-game dl-jan-sample-games"><summary>More sample games <span aria-hidden="true">⌄</span></summary><div class="dl-jan-sample-links">'+sampleLinks+'</div>'+buttonText('dlGameSample','All bakery sample games','','text')+'<p class="dl-game-mini">Sample scores are separate from your study results.</p></details>'
      +'<details id="dl-game-catalog" class="dl-game-more quiet-options"'+(catalogOpen?' open':'')+'><summary><span>All 15 games</span> <small>'+playable+' ready</small></summary><div class="dl-game-filter" aria-label="Filter games">'+buttonText('dlGameFilter','All','data-filter="all" aria-pressed="'+(filter==='all')+'"',filter==='all'?'primary':'outline')+buttonText('dlGameFilter','Ready games · '+playable,'data-filter="ready" aria-pressed="'+(filter==='ready')+'"',filter==='ready'?'primary':'outline')+'</div>'+(show.length?cards(show):'<p>No games match these notes yet. Edit your notes or play a bakery sample.</p>')+'</details>'
      +(!selectedSample?'<div class="dl-jan-lesson-link">'+button('session','Open my lesson','book','text',attrs(selected,sessionDay||nextDate(selected)))+'</div>':lessonNotes())
  }
  function buttons(items,act,selected=[]){return items.map((x,i)=>buttonText(act,escape(x),'data-index="'+i+'" aria-pressed="'+selected.includes(i)+'" '+(selected.includes(i)?'disabled':''),'dl-game-option')).join('')}
  function questionView(c){
    const r=round
    if(c.kind==='pairs')return '<p class="dl-game-prompt" tabindex="-1">Pick a card on the left. Find its match on the right.</p><div class="dl-game-pairs"><div><h3>Prompts</h3>'+c.left.map((x,i)=>buttonText('dlPairLeft',escape(x.question),'data-index="'+i+'" aria-pressed="'+(r.left===i)+'" '+(r.matched.includes(x.id)?'disabled':''),'dl-game-option'+(r.left===i?' selected':''))).join('')+'</div><div><h3>Answers</h3>'+c.right.map((x,i)=>buttonText('dlPairRight',escape(x.answer),'data-index="'+i+'" '+(r.matched.includes(x.id)?'disabled':''),'dl-game-option')).join('')+'</div></div>'+(r.lastPair?source(r.lastPair):'')
    if(c.kind==='memory')return '<p class="dl-game-prompt" tabindex="-1">Flip two cards. Matching cards stay open.</p><div class="dl-memory-grid">'+c.tiles.map((tile,i)=>{const visible=r.flipped.includes(i)||r.matched.includes(tile.pair);return buttonText('dlMemory',visible?escape(tile.label):'<span class="dl-memory-glyph" aria-hidden="true">'+gameGlyph('leaf')+'</span><span class="glossy-card-number">Card '+(i+1)+'</span>','data-index="'+i+'" aria-label="'+(visible?escape(tile.label):'Reveal card '+(i+1))+'" aria-pressed="'+visible+'" '+(r.matched.includes(tile.pair)||r.flipped.includes(i)?'disabled':''),'dl-memory-card'+(visible?' revealed':''))}).join('')+'</div>'+(r.flipped.length===2?buttonText('dlMemoryNext','Hide cards!','','primary'):'')+(r.lastPair?source(r.lastPair):'')
    if(r.feedback){let feedback=r.feedback;return '<section class="dl-game-feedback '+(feedback.correct?'is-right':'is-retry')+'" aria-live="polite"><h3 tabindex="-1">'+gameArtwork(feedback.correct?'success':'retry','feedback')+'<span>'+escape(feedback.self?(feedback.correct?'Look at you!':'Try once more later.'):feedback.correct?'You nailed it!':'Oops! Look again.')+'</span>'+'</h3>'+(c.kind==='order'?'<p>'+c.list.map(escape).join(' → ')+'</p>':'<p>'+(gameId==='mistake'?'Incorrect number: ':'Answer: ')+'<strong>'+escape(c.answer)+'</strong></p>')+source(c)+buttonText('dlGameNext',r.index+1===r.items.length?'How did I do?':'Next one!','','primary')+'</section>'}
    if(c.kind==='order')return '<h3 class="dl-game-prompt" tabindex="-1">'+escape(c.question)+'</h3><ol class="dl-game-order">'+r.order.map((i,pos)=>'<li><span>'+escape(c.items[i])+'</span><span class="glossy-order-tools">'+buttonText('dlOrderMove','Move up','data-index="'+pos+'" data-dir="-1" aria-label="Move step '+(pos+1)+' up" '+(pos===0?'disabled':''),'text')+buttonText('dlOrderMove','Move down','data-index="'+pos+'" data-dir="1" aria-label="Move step '+(pos+1)+' down" '+(pos===r.order.length-1?'disabled':''),'text')+'</span></li>').join('')+'</ol><div class="dl-game-options">'+buttons(c.items,'dlOrderPick',r.order)+'</div>'+buttonText('dlOrderReset','Start over')+buttonText('dlGameCheck','Check my order!',' '+(r.order.length===c.list.length?'':'disabled'),'primary')
    if(c.kind==='self')return '<h3 class="dl-game-prompt" tabindex="-1">'+escape(c.question)+'</h3>'+(r.revealed?'<p><strong>'+escape(c.answer)+'</strong></p>'+source(c)+'<div class="dl-game-actions">'+buttonText('dlSelf','Not yet','data-correct="false"')+buttonText('dlSelf','I got it!','data-correct="true"','primary')+'</div>':buttonText('dlReveal','Reveal answer','aria-label="Reveal answer"','primary'))
    if(c.kind==='choice')return '<h3 class="dl-game-prompt" tabindex="-1">'+escape(c.question)+'</h3><div class="dl-game-options">'+buttons(c.options,'dlChoose')+'</div>'
    if(c.kind==='scramble')return '<h3 class="dl-game-prompt" tabindex="-1">Unjumble the word!</h3><p>'+escape(c.question)+'</p><div class="dl-game-letters" role="group" aria-label="Choose letters in order">'+c.letters.map((letter,i)=>buttonText('dlLetter',escape(letter.toUpperCase()),'data-index="'+i+'" aria-label="Letter '+escape(letter.toUpperCase())+'" '+(r.letterPicks.includes(i)?'disabled':''),'outline dl-letter')).join('')+'</div><div class="dl-game-letter-tools">'+buttonText('dlUndoLetter','Undo','','text')+buttonText('dlClearLetters','Clear letters','','text')+'</div><label for="dl-game-answer">Tap the letters or type<input id="dl-game-answer" autocomplete="off" value="'+safeAttr(r.entry)+'"></label>'+buttonText('dlGameCheck','Check my answer!','','primary')
    return '<h3 class="dl-game-prompt" tabindex="-1">'+escape(c.question)+'</h3><label for="dl-game-answer">Your answer<input id="dl-game-answer" '+(c.exact?'inputmode="decimal" ':'')+'autocomplete="off" value="'+safeAttr(r.entry)+'"></label>'+buttonText('dlGameCheck','Check my answer!','','primary')
  }
  function results(){
    const g=getGame(),r=round,key=lessonId+'|'+gameId+'|'+r.items.map(x=>x.id||x.question).join('|')
    const previous=best.get(key);if(gameId==='time'&&!r.retry&&r.checked===r.right&&r.checked===r.items.length&&(!previous||r.elapsed<previous))best.set(key,r.elapsed)
    const secs=n=>Math.max(1,Math.round(n/1000))+' seconds'
    const missed=r.answerLog.filter(x=>!x.correct),paired=r.items[0]?.kind==='pairs'||r.items[0]?.kind==='memory'
    const extra=(paired?'<p class="dl-game-note">'+r.matched.length+' pairs matched in '+r.checked+' tries.</p>':'')+(missed.length?'<details class="dl-game-review-notes"><summary>'+missed.length+' tricky '+(missed.length===1?'question':'questions')+' · see answers</summary>'+missed.map(x=>'<div class="dl-game-review-row"><strong>'+escape(x.item.question||'Question')+'</strong><p>'+escape(x.item.kind==='order'?x.item.list.join(' → '):x.item.answer)+'</p>'+source(x.item)+'</div>').join('')+'</details>':'')
    return '<section class="dl-game-result" data-game-id="'+g.id+'" data-game-material="'+gameMaterial(g.id)+'">'+gameArtwork('success','result')+'<h1 class="dl-game-heading" tabindex="-1">Round complete!</h1><p>'+escape(g.name)+' · '+escape(session()?.title)+'</p><div class="dl-game-score">'+(r.checked?'<div><strong>'+r.right+' / '+r.checked+'</strong><span>Right answers</span></div>':'')+(r.self?'<div><strong>'+r.selfRemembered+' / '+r.self+'</strong><span>You checked yourself</span></div>':'')+(gameId==='time'?'<div><strong>'+secs(r.elapsed)+'</strong><span>Time this round</span></div>':'')+'</div>'+(gameId==='time'?'<p>'+(r.retry?'A short retry does not change your full-round best.':best.has(key)?'Your fastest all-right round this visit: '+secs(best.get(key)):'Get every answer right to set your best time.')+'</p>':'')+extra+(r.lastPair?source(r.lastPair):'')+'<p>This is just for fun. Your lesson progress and scores stay the same.</p><div class="dl-game-actions">'+(missed.length?buttonText('dlGameRetryMissed','Try the tricky ones!','aria-label="Try the tricky ones, replay missed questions"','primary'):'')+buttonText('dlGameRetry','Play again!','',missed.length?'outline':'primary')+buttonText('dlGameRoom','More games!')+'</div></section>'
  }
  function playing(){
    const c=current(),g=getGame()
    if(!c)return '<p>'+escape(session()?.title||'Lesson')+' needs '+escape(g?.requirement?.toLowerCase()||'more notes')+' for this game.</p>'+buttonText('dlGameRoom','Back to games')+(!session()?.demo?buttonText('dlGameEditNotes','Edit notes','','text'):'')
    const paired=c.kind==='pairs'||c.kind==='memory',meterMax=paired?c.pairs.length:round.items.length,meterValue=paired?round.matched.length:round.index+(round.feedback?1:0),meterText=paired?meterValue+' of '+meterMax+' matched':'Question '+(round.index+1)+' of '+round.items.length
    return '<div class="dl-game-back">'+buttonText('dlGameRoom','Back to games','','text')+'<span>'+escape(session()?.title)+(sessionDay?' · '+escape(P.pretty(sessionDay)):'')+'</span></div>'+(round.done?results():'<article class="dl-game-board" data-game-id="'+g.id+'" data-game-material="'+gameMaterial(g.id)+'"><div class="dl-game-top">'+gameArtwork(g.id,'stage')+'<div><h1 class="dl-game-heading" tabindex="-1">'+escape(g.name)+'</h1><p>'+escape(g.description)+'</p><small class="gallery-game-context">'+escape(session()?.demo?'Sample round · separate score':session()?.title||'')+'</small></div>'+(g.id==='memory'?buttonText('dlGameRetry','Start over','','text'):'')+'</div><div class="gallery-game-play"><div class="dl-game-meter"><progress aria-label="Game progress" value="'+meterValue+'" max="'+meterMax+'"></progress><span>'+meterText+'</span></div>'+lessonNotes()+(gameId==='time'?'<p class="dl-game-note">No hurry! The timer has no time limit.</p>':'')+'<div role="status" aria-live="polite" class="dl-game-message">'+escape(message)+'</div>'+questionView(c)+'</div></article>')
  }
  function render(top=topHTML){
    topHTML=top;if(!session())lessonId=initialLesson().id
    const dates=R.occurrences(session());if(!dates.includes(sessionDay))sessionDay=dates[0]||null;
    main.innerHTML=top+'<section class="dl-games">'+(gameId?playing():room())+'</section>'
    const select=el('#dl-game-lesson');if(select)select.onchange=e=>{lessonId=e.target.value;sessionDay=null;gameId=null;round=null;filter='all';catalogOpen=false;sampleReturn=null;render(topHTML);el('#dl-game-lesson')?.focus?.({preventScroll:true})}
    const catalog=el('#dl-game-catalog');if(catalog)catalog.ontoggle=()=>{catalogOpen=catalog.open;const toggle=el('[data-act=dlGameCatalog]');if(toggle)toggle.textContent=catalogOpen?'Close game list':'Browse all games';el('[data-act="dlGameCatalog"]')?.setAttribute('aria-expanded',String(catalog.open))}
    const date=el('#dl-game-date');if(date)date.onchange=e=>{sessionDay=e.target.value;render(topHTML);el('#dl-game-date')?.focus?.({preventScroll:true})}
    const input=el('#dl-game-answer');if(input){input.oninput=e=>{round.entry=e.target.value;round.letterPicks=[]};input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();actions.dlGameCheck()}}}
  }
  function redraw(){const active=document.activeElement,act=active?.dataset?.act,index=active?.dataset?.index,id=active?.id;render(topHTML);const next=(id&&el('#'+id))||(act&&el('[data-act="'+act+'"]'+(index!==undefined?'[data-index="'+index+'"]':'')));if(next&&!next.disabled)next.focus?.({preventScroll:true})}
  function advance(){
    if(!round||round.done||!round.feedback)return
    if(round.index+1===round.items.length){round.elapsed=Date.now()-round.started;round.done=true;redraw();focusTitle();return}
    round.index++;Object.assign(round,{matched:[],left:null,lastPair:null,order:[],flipped:[],entry:'',letterPicks:[],revealed:false,feedback:null});message='';redraw();focusQuestion()
  }
  function checked(correct){
    if(round.feedback)return
    round.checked++;if(correct)round.right++;round.answerLog.push({item:current(),correct,self:false});round.feedback={correct};message='';redraw();focusQuestion()
  }
  function number(b){return Number(b.dataset.index)}
  Object.assign(actions,{
    dlGameSample:b=>{if(b?.dataset?.game){openSample(b.dataset.game);return}openLesson(sample.id);render(topHTML);focusTitle()},
    dlGameFeature:b=>{if(b.dataset.sample==='true')openSample(b.dataset.game);else open(b.dataset.game)},dlGameRecommended:b=>{if(b.dataset.sample==='true')openSample(b.dataset.game);else open(b.dataset.game)},
    dlGameEditNotes:editGameNotes,
    dlGameCatalog:()=>{const catalog=el('#dl-game-catalog');catalogOpen=!catalog.open;const toggle=el('[data-act=dlGameCatalog]');if(toggle){toggle.textContent=catalogOpen?'Close game list':'Browse all games';toggle.setAttribute('aria-expanded',String(catalogOpen))}if(catalog){catalog.open=catalogOpen;if(catalogOpen){catalog.querySelector('summary')?.focus();catalog.scrollIntoView({block:'start',behavior:'instant'})}}},

    dlGameRoom:returnToRoom,
    dlGameFilter:b=>{catalogOpen=true;filter=b.dataset.filter==='ready'?'ready':'all';redraw()},
    dlGameOpen:b=>open(b.dataset.game),dlGameRetry:()=>open(gameId),dlGameRetryMissed:retryMissed,dlGameNext:advance,
    dlChoose:b=>checked(grade(current(),current().options[number(b)])),
    dlGameCheck:()=>{const c=current();if(c.kind==='order'){if(round.order.length===c.list.length)checked(gradeOrder(c,round.order));return}if(!round.entry.trim()){message='Enter your answer first.';redraw();return}checked(grade(c,round.entry))},
    dlReveal:()=>{round.revealed=true;redraw();el('[data-act="dlSelf"]')?.focus?.({preventScroll:true})},dlSelf:b=>{if(round.feedback)return;const correct=b.dataset.correct==='true';round.self++;if(correct)round.selfRemembered++;round.answerLog.push({item:current(),correct,self:true});round.feedback={self:true,correct};redraw();focusQuestion()},
    dlLetter:b=>{const c=current(),i=number(b);if(c.kind!=='scramble'||round.letterPicks.includes(i)||!c.letters[i])return;if(!round.letterPicks.length)round.entry='';round.letterPicks.push(i);round.entry=round.letterPicks.map(j=>c.letters[j]).join('');redraw();el('.dl-game-letters button:not(:disabled)')?.focus?.({preventScroll:true})},
    dlUndoLetter:()=>{round.letterPicks.pop();round.entry=round.letterPicks.map(i=>current().letters[i]).join('');redraw()},dlClearLetters:()=>{round.letterPicks=[];round.entry='';redraw()},
    dlOrderPick:b=>{const i=number(b);if(!round.order.includes(i))round.order.push(i);redraw()},dlOrderReset:()=>{round.order=[];redraw()},dlOrderMove:b=>{if(round?.feedback||!round?.order)return;const i=number(b),direction=Number(b.dataset.dir),j=i+direction;if(![-1,1].includes(direction)||!Number.isInteger(i)||i<0||j<0||i>=round.order.length||j>=round.order.length)return;[round.order[i],round.order[j]]=[round.order[j],round.order[i]];redraw()},
    dlPairLeft:b=>{round.left=number(b);message='Now choose the answer.';redraw();el('.dl-game-pairs>div:last-child button:not(:disabled)')?.focus?.({preventScroll:true})},
    dlPairRight:b=>{const c=current();if(round.left===null){message='Choose a prompt first.';redraw();return}round.checked++;if(pairMatch(c,round.left,number(b))){round.right++;const p=c.left[round.left];round.matched.push(p.id);round.lastPair=p;message='Matched!';if(round.matched.length===c.pairs.length){round.elapsed=Date.now()-round.started;round.done=true}}else{message='Not a match. Try another pair.'}round.left=null;redraw();if(round.done)focusTitle();else el('.dl-game-pairs>div:first-child button:not(:disabled)')?.focus?.({preventScroll:true})},
    dlMemory:b=>{const c=current(),i=number(b);if(round.flipped.length===2||round.flipped.includes(i)||round.matched.includes(c.tiles[i].pair))return;round.flipped.push(i);if(round.flipped.length===2){round.checked++;if(memoryMatch(c,...round.flipped)){round.right++;const p=c.tiles[i].pair;round.matched.push(p);round.lastPair=c.pairs.find(x=>x.id===p);round.flipped=[];message='Matched!';if(round.matched.length===c.pairs.length){round.elapsed=Date.now()-round.started;round.done=true}}else{message='Not a match. Turn these cards back over.'}}redraw();if(round.done)focusTitle();else if(round.flipped.length===2)el('[data-act="dlMemoryNext"]')?.focus?.({preventScroll:true});else el('.dl-memory-card:not(:disabled)')?.focus?.({preventScroll:true})},
    dlMemoryNext:()=>{round.flipped=[];message='Try another pair.';redraw()}
  })
  return {...pure,render,openLesson}
})()
if(typeof module!=='undefined')module.exports=DayleafGames
