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
    ['memory','Memory pairs','Turn over two cards and find a matching pair.','▣','Two question and answer pairs'],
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
  function evidence(data,session){
    if(session?.demo)return sampleEvidence()
    if(!session)return []
    const materials=(data.materials||[]).filter(m=>session.sourceIds?.includes(m.id))
    return R.evidenceFor(materials,session).evidence
  }
  const pairFrom=(e,i)=>{const q=R.understand(e.text);return q?{...q,id:'e'+i,e}:null}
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
  const pure={games,sample,evidence,available,grade,gradeOrder,pairMatch,memoryMatch,sequence,gameMaterial}
  if(typeof document==='undefined')return pure

  let lessonId=null,sessionDay=null,gameId=null,round=null,topHTML='',best=new Map(),message='',filter='all';
  const session=()=>lessonId===sample.id?sample:(data.sessions||[]).find(s=>s.id===lessonId)
  const all=()=>[sample,...(data.sessions||[])]
  const buttonText=(act,text,extra='',cls='outline')=>button(act,text,'',cls,extra)
  const current=()=>round?.items[round.index]
  const el=s=>document.querySelector(s)
  const escape=esc
  const safeAttr=v=>escape(v)
  const getGame=()=>games.find(g=>g.id===gameId)
  const iconNames={meaning:'link',problem:'help',order:'menu',truth:'check',fill:'edit',choice:'checkin',memory:'copy',time:'clock',flip:'book',mistake:'search',sort:'library',scramble:'edit',real:'right',numbers:'progress',sprint:'sparkle'}
  const emblem=(id,fallback)=>typeof Art!=='undefined'?Art.icon(iconNames[id]||'check',26):fallback
  function openLesson(id,day){lessonId=id&&(data.sessions||[]).some(s=>s.id===id)?id:sample.id;sessionDay=day||null;gameId=null;round=null;message='';filter='all'}
  function initialLesson(){const list=data.sessions||[];return list.find(s=>(data.done||[]).some(k=>k.startsWith(s.id+'/')))||list[0]||sample}
  const modeSet=()=>available(evidence(data,session()))
  function reset(selectedItems=null,retry=false){
    const items=selectedItems||(modeSet()[gameId]||[]);
    round={items:items.slice(0,5),index:0,checked:0,right:0,self:0,matched:[],left:null,order:[],flipped:[],entry:'',revealed:false,feedback:null,letterPicks:[],selfRemembered:0,done:false,started:Date.now(),elapsed:0,attempts:0,answerLog:[],retry}
    message=''
  }
  function open(id){gameId=id;reset();render(topHTML);focusTitle()}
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
    return '<details class="dl-game-source" open><summary>From the lesson</summary><p>'+escape(c.e.title)+' · '+escape(c.e.location)+'</p><blockquote>'+escape(c.e.text)+'</blockquote>'+(!session()?.demo?button('source','Show my notes','book','text','data-id="'+safeAttr(c.e.sourceId)+'"'):'')+'</details>'
  }
  function lessonNotes(){
    const s=session()
    if(s?.demo)return '<details class="dl-game-notes"><summary>Quick bakery notes</summary>'+sample.notes.map(n=>'<p>'+escape(n)+'</p>').join('')+'</details>'
    return '<p class="dl-game-note">Games use your lesson notes. Open the lesson to read or add more.</p>'+button('session','My lesson','book','text',attrs(s,sessionDay||nextDate(s)))
  }
  function lessonSelector(){
    return '<div class="dl-game-settings"><label for="dl-game-lesson">My lesson<select id="dl-game-lesson">'+all().map(s=>'<option value="'+safeAttr(s.id)+'" '+(s.id===lessonId?'selected':'')+'>'+escape(s.title)+'</option>').join('')+'</select></label>'+(!session()?.demo&&R.occurrences(session()).length>1?'<label for="dl-game-date">Which day?<select id="dl-game-date">'+R.occurrences(session()).map(d=>'<option value="'+safeAttr(d)+'" '+(d===sessionDay?'selected':'')+'>'+escape(P.pretty(d))+'</option>').join('')+'</select></label>':'')+'</div>'
  }
  function room(){
    const set=modeSet(),playable=games.filter(g=>set[g.id].length).length
    const ordered=[...games].sort((a,b)=>Number(!!set[b.id].length)-Number(!!set[a.id].length))
    const show=filter==='ready'?ordered.filter(g=>set[g.id].length):ordered
    const featured=show.filter(g=>set[g.id].length).slice(0,3),remaining=show.filter(g=>!featured.includes(g))
    const cards=(items,featured=false)=>'<div class="dl-game-grid '+(featured?'dl-game-featured-grid':'dl-game-shelf-grid')+'">'+items.map(g=>{const n=set[g.id].length;return '<article class="dl-game-card '+(n?'is-ready':'is-locked')+'" data-game-id="'+g.id+'" data-game-material="'+gameMaterial(g.id)+'"><span class="dl-game-object" aria-hidden="true"><i></i><i></i><span class="dl-game-icon">'+emblem(g.id,g.icon)+'</span></span><div><h3>'+escape(g.name)+'</h3><p>'+escape(g.description)+'</p><small id="dl-game-why-'+g.id+'">'+escape(n?'Ready to play':g.requirement+' needed')+'</small></div>'+buttonText('dlGameOpen',n?'Play!':'Needs notes','data-game="'+g.id+'" aria-label="'+(n?'Play! ':'Needs notes: ')+escape(g.name)+'" aria-describedby="dl-game-why-'+g.id+'" '+(n?'':'disabled aria-disabled="true"'),n?'primary':'outline')+'</article>'}).join('')+'</div>'
    return '<div class="dl-game-hero"><div><span class="progress-overline">Your game room</span><h1 class="dl-game-heading" tabindex="-1">Play & Learn</h1><p></p><p class="dl-game-mini">'+(session()?.demo?'Example room · personal progress is not changed':playable+' games ready from this lesson')+'</p></div></div>'+lessonSelector()+(!session()?.demo?lessonNotes():'')+'<div class="dl-game-filter" aria-label="Filter games">'+buttonText('dlGameFilter','All 15 games','data-filter="all" aria-pressed="'+(filter==='all')+'"',filter==='all'?'primary':'outline')+buttonText('dlGameFilter','Ready games · '+playable,'data-filter="ready" aria-pressed="'+(filter==='ready')+'"',filter==='ready'?'primary':'outline')+'</div>'+(featured.length?'<h3 class="dl-game-feature-title">Ready to play</h3>'+cards(featured,true):'<p class="dl-game-message">No games are ready from these notes yet. Try the bakery example in My lesson.</p>')+(remaining.length?'<details class="dl-game-more quiet-options"><summary>More games <small>'+remaining.length+'</small></summary>'+cards(remaining)+'</details>':'')+(!show.length?'<p class="dl-game-message">No games here yet. Try the bakery example or add notes.</p>':'')+(!session()?.demo?'<div class="gallery-sample-game"><div><span class="progress-overline">Sample game</span><strong>Friday at a bakery</strong><small>Try the example with sample notes</small></div>'+buttonText('dlGameSample','Try the example','','text')+'</div>':lessonNotes())
  }
  function buttons(items,act,selected=[]){return items.map((x,i)=>buttonText(act,escape(x),'data-index="'+i+'" aria-pressed="'+selected.includes(i)+'" '+(selected.includes(i)?'disabled':''),'dl-game-option')).join('')}
  function questionView(c){
    const r=round
    if(c.kind==='pairs')return '<p class="dl-game-prompt" tabindex="-1">Pick a card on the left. Find its match on the right.</p><div class="dl-game-pairs"><div><h3>Prompts</h3>'+c.left.map((x,i)=>buttonText('dlPairLeft',escape(x.question),'data-index="'+i+'" aria-pressed="'+(r.left===i)+'" '+(r.matched.includes(x.id)?'disabled':''),'dl-game-option'+(r.left===i?' selected':''))).join('')+'</div><div><h3>Answers</h3>'+c.right.map((x,i)=>buttonText('dlPairRight',escape(x.answer),'data-index="'+i+'" '+(r.matched.includes(x.id)?'disabled':''),'dl-game-option')).join('')+'</div></div>'+(r.lastPair?source(r.lastPair):'')
    if(c.kind==='memory')return '<p class="dl-game-prompt" tabindex="-1">Flip two cards. Matching cards stay open.</p><div class="dl-memory-grid">'+c.tiles.map((tile,i)=>{const visible=r.flipped.includes(i)||r.matched.includes(tile.pair);return buttonText('dlMemory',visible?escape(tile.label):'<span aria-hidden="true">'+emblem('memory','◇')+'</span><span>Card '+(i+1)+'</span>','data-index="'+i+'" aria-label="'+(visible?escape(tile.label):'Reveal card '+(i+1))+'" aria-pressed="'+visible+'" '+(r.matched.includes(tile.pair)||r.flipped.includes(i)?'disabled':''),'dl-memory-card'+(visible?' revealed':''))}).join('')+'</div>'+(r.flipped.length===2?buttonText('dlMemoryNext','Hide cards!','','primary'):'')+(r.lastPair?source(r.lastPair):'')
    if(r.feedback){let feedback=r.feedback;return '<section class="dl-game-feedback '+(feedback.correct?'is-right':'is-retry')+'" aria-live="polite"><h3 tabindex="-1"><span class="dl-game-icon" aria-hidden="true">'+emblem(feedback.correct?'truth':'mistake',feedback.correct?'✓':'!')+'</span><span>'+escape(feedback.self?(feedback.correct?'Look at you!':'Try once more later.'):feedback.correct?'You nailed it!':'Oops! Look again.')+'</span>'+'</h3>'+(c.kind==='order'?'<p>'+c.list.map(escape).join(' → ')+'</p>':'<p>'+(gameId==='mistake'?'Incorrect number: ':'Answer: ')+'<strong>'+escape(c.answer)+'</strong></p>')+source(c)+buttonText('dlGameNext',r.index+1===r.items.length?'How did I do?':'Next one!','','primary')+'</section>'}
    if(c.kind==='order')return '<h3 class="dl-game-prompt" tabindex="-1">'+escape(c.question)+'</h3><ol class="dl-game-order">'+r.order.map(i=>'<li>'+escape(c.items[i])+'</li>').join('')+'</ol><div class="dl-game-options">'+buttons(c.items,'dlOrderPick',r.order)+'</div>'+buttonText('dlOrderReset','Start over')+buttonText('dlGameCheck','Check my order!',' '+(r.order.length===c.list.length?'':'disabled'),'primary')
    if(c.kind==='self')return '<h3 class="dl-game-prompt" tabindex="-1">'+escape(c.question)+'</h3>'+(r.revealed?'<p><strong>'+escape(c.answer)+'</strong></p>'+source(c)+'<div class="dl-game-actions">'+buttonText('dlSelf','Not yet','data-correct="false"')+buttonText('dlSelf','I got it!','data-correct="true"','primary')+'</div>':buttonText('dlReveal','Flip it!','aria-label="Flip it! Show the answer"','primary'))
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
    return '<section class="dl-game-result" data-game-id="'+g.id+'" data-game-material="'+gameMaterial(g.id)+'"><span class="dl-game-icon dl-game-reward" aria-hidden="true">'+emblem('truth','✓')+'</span><h1 class="dl-game-heading" tabindex="-1">Round complete!</h1><p>'+escape(g.name)+' · '+escape(session()?.title)+'</p><div class="dl-game-score">'+(r.checked?'<div><strong>'+r.right+' / '+r.checked+'</strong><span>Right answers</span></div>':'')+(r.self?'<div><strong>'+r.selfRemembered+' / '+r.self+'</strong><span>You checked yourself</span></div>':'')+(gameId==='time'?'<div><strong>'+secs(r.elapsed)+'</strong><span>Time this round</span></div>':'')+'</div>'+(gameId==='time'?'<p>'+(r.retry?'A short retry does not change your full-round best.':best.has(key)?'Your fastest all-right round this visit: '+secs(best.get(key)):'Get every answer right to set your best time.')+'</p>':'')+extra+(r.lastPair?source(r.lastPair):'')+'<p>This is just for fun. Your lesson progress and scores stay the same.</p><div class="dl-game-actions">'+(missed.length?buttonText('dlGameRetryMissed','Try the tricky ones!','aria-label="Try the tricky ones, replay missed questions"','primary'):'')+buttonText('dlGameRetry','Play again!','',missed.length?'outline':'primary')+buttonText('dlGameRoom','More games!')+'</div></section>'
  }
  function playing(){
    const c=current(),g=getGame()
    if(!c)return '<p>We need more notes for this game. Try another!</p>'+buttonText('dlGameRoom','Back to games')
    const paired=c.kind==='pairs'||c.kind==='memory',meterMax=paired?c.pairs.length:round.items.length,meterValue=paired?round.matched.length:round.index+(round.feedback?1:0),meterText=paired?meterValue+' of '+meterMax+' matched':'Question '+(round.index+1)+' of '+round.items.length
    return '<div class="dl-game-back">'+buttonText('dlGameRoom','Back to games','','text')+'<span>'+escape(session()?.title)+(sessionDay?' · '+escape(P.pretty(sessionDay)):'')+'</span></div>'+(round.done?results():'<article class="dl-game-board" data-game-id="'+g.id+'" data-game-material="'+gameMaterial(g.id)+'"><div class="dl-game-top"><span class="dl-game-icon" aria-hidden="true">'+emblem(g.id,g.icon)+'</span><div><h1 class="dl-game-heading" tabindex="-1">'+escape(g.name)+'</h1><p>'+escape(g.description)+'</p><small class="gallery-game-context">'+escape(session()?.demo?'Sample round · separate score':session()?.title||'')+'</small></div></div><div class="gallery-game-play"><div class="dl-game-meter"><progress aria-label="Game progress" value="'+meterValue+'" max="'+meterMax+'"></progress><span>'+meterText+'</span></div>'+lessonNotes()+(gameId==='time'?'<p class="dl-game-note">No hurry! The timer has no time limit.</p>':'')+'<div role="status" aria-live="polite" class="dl-game-message">'+escape(message)+'</div>'+questionView(c)+'</div></article>')
  }
  function render(top=topHTML){
    topHTML=top;if(!session())lessonId=initialLesson().id
    const dates=R.occurrences(session());if(!dates.includes(sessionDay))sessionDay=dates[0]||null;
    main.innerHTML=top+'<section class="dl-games">'+(gameId?playing():room())+'</section>'
    const select=el('#dl-game-lesson');if(select)select.onchange=e=>{lessonId=e.target.value;sessionDay=null;gameId=null;round=null;filter='all';render(topHTML);el('#dl-game-lesson')?.focus?.({preventScroll:true})}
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
    dlGameSample:()=>{openLesson(sample.id);render(topHTML);focusTitle()},
    dlGameRoom:()=>{gameId=null;round=null;message='';redraw();focusTitle()},
    dlGameFilter:b=>{filter=b.dataset.filter==='ready'?'ready':'all';redraw()},
    dlGameOpen:b=>open(b.dataset.game),dlGameRetry:()=>open(gameId),dlGameRetryMissed:retryMissed,dlGameNext:advance,
    dlChoose:b=>checked(grade(current(),current().options[number(b)])),
    dlGameCheck:()=>{const c=current();if(c.kind==='order'){if(round.order.length===c.list.length)checked(gradeOrder(c,round.order));return}if(!round.entry.trim()){message='Enter your answer first.';redraw();return}checked(grade(c,round.entry))},
    dlReveal:()=>{round.revealed=true;redraw();el('[data-act="dlSelf"]')?.focus?.({preventScroll:true})},dlSelf:b=>{if(round.feedback)return;const correct=b.dataset.correct==='true';round.self++;if(correct)round.selfRemembered++;round.answerLog.push({item:current(),correct,self:true});round.feedback={self:true,correct};redraw();focusQuestion()},
    dlLetter:b=>{const c=current(),i=number(b);if(c.kind!=='scramble'||round.letterPicks.includes(i)||!c.letters[i])return;if(!round.letterPicks.length)round.entry='';round.letterPicks.push(i);round.entry=round.letterPicks.map(j=>c.letters[j]).join('');redraw();el('.dl-game-letters button:not(:disabled)')?.focus?.({preventScroll:true})},
    dlUndoLetter:()=>{round.letterPicks.pop();round.entry=round.letterPicks.map(i=>current().letters[i]).join('');redraw()},dlClearLetters:()=>{round.letterPicks=[];round.entry='';redraw()},
    dlOrderPick:b=>{const i=number(b);if(!round.order.includes(i))round.order.push(i);redraw()},dlOrderReset:()=>{round.order=[];redraw()},
    dlPairLeft:b=>{round.left=number(b);message='Now choose the answer.';redraw();el('.dl-game-pairs>div:last-child button:not(:disabled)')?.focus?.({preventScroll:true})},
    dlPairRight:b=>{const c=current();if(round.left===null){message='Choose a prompt first.';redraw();return}round.checked++;if(pairMatch(c,round.left,number(b))){round.right++;const p=c.left[round.left];round.matched.push(p.id);round.lastPair=p;message='Matched!';if(round.matched.length===c.pairs.length){round.elapsed=Date.now()-round.started;round.done=true}}else{message='Not a match. Try another pair.'}round.left=null;redraw();if(round.done)focusTitle();else el('.dl-game-pairs>div:first-child button:not(:disabled)')?.focus?.({preventScroll:true})},
    dlMemory:b=>{const c=current(),i=number(b);if(round.flipped.length===2||round.flipped.includes(i)||round.matched.includes(c.tiles[i].pair))return;round.flipped.push(i);if(round.flipped.length===2){round.checked++;if(memoryMatch(c,...round.flipped)){round.right++;const p=c.tiles[i].pair;round.matched.push(p);round.lastPair=c.pairs.find(x=>x.id===p);round.flipped=[];message='Matched!';if(round.matched.length===c.pairs.length){round.elapsed=Date.now()-round.started;round.done=true}}else{message='Not a match. Turn these cards back over.'}}redraw();if(round.done)focusTitle();else if(round.flipped.length===2)el('[data-act="dlMemoryNext"]')?.focus?.({preventScroll:true});else el('.dl-memory-card:not(:disabled)')?.focus?.({preventScroll:true})},
    dlMemoryNext:()=>{round.flipped=[];message='Try another pair.';redraw()}
  })
  return {...pure,render,openLesson}
})()
if(typeof module!=='undefined')module.exports=DayleafGames
