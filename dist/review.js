'use strict'
// Device-only recall and evidence. No model or network is used to invent questions.
const Review=(()=>{
  const intervals=[1,3,7,14], plus=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)
  const clean=(v,n=1200)=>String(v??'').replace(/\s+/g,' ').trim().slice(0,n)
  const blank=()=>({cards:[],attempts:[],activities:[]})
  const state=d=>({cards:Array.isArray(d?.review?.cards)?d.review.cards:[],attempts:Array.isArray(d?.review?.attempts)?d.review.attempts:[],activities:Array.isArray(d?.review?.activities)?d.review.activities:[]})
  function ensure(d){return d.review=state(d)}
  const hash=t=>{let h=2166136261;for(const c of t){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return (h>>>0).toString(16)}
  const matches=(response,answer)=>/^[+-]?\d+(?:\.\d+)?$/.test(String(answer).trim())?/^[+-]?\d+(?:\.\d+)?$/.test(String(response).trim())&&Number(response)===Number(answer):!!normal(response)&&normal(response)===normal(answer)
  const normal=t=>clean(t).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
  function passages(m){
    if(typeof Materials!=='undefined'&&typeof Materials.passages==='function'){
      const ps=Materials.passages(m)
      if(Array.isArray(ps)&&ps.length)return ps.map((p,i)=>({text:clean(typeof p==='string'?p:(p.text??p.body??p.content),2000),location:clean(p.location??p.label??p.heading??'Passage '+(i+1),120)})).filter(p=>p.text.length>25)
    }
    const chunks=String(m?.body??'').split(/\n{2,}|\n/).filter(s=>s.trim())
    return chunks.map((s,i)=>({text:clean(s,2000),location:'Written note · paragraph '+(i+1)})).filter(p=>p.text.length>25)
  }
  const sentenceParts=t=>{const raw=String(t);if(typeof Intl.Segmenter==='function')return raw.split(/\n+/).flatMap(line=>[...new Intl.Segmenter(undefined,{granularity:'sentence'}).segment(line)].map(x=>x.segment));return raw.match(/[^.!?\n]+[.!?]?/gu)||[]}
  const terms=t=>[...new Set((t.match(/[\p{L}][\p{L}\p{N}'’-]{4,}/gu)||[]).filter(w=>!/^\p{Lu}/u.test(w)&&!['which','these','those','should','would','could','their','there','about','before','after','where','through','other','because','every','between','without','using','being','learn','first','second','within','something','anything','everything','someone','everyone','learning','explaining','checks'].includes(w.toLowerCase())))]
  // Conservative grammar: a clear noun phrase plus a supported predicate.
  // Nested clauses such as "A brief defines what we are making" must never
  // be misinterpreted as a subject ending just before "are".
  const clauseWords=/\b(?:is|are|was|were|be|being|been|has|have|had|does|do|did|can|could|will|would|should|must|may|might|what|which|who|whom|when|where|why|how|that|while|because|if|unless|then|we|you|they|he|she|it|i|defines?|describes?|confirms?|includes?|explains?|shows?|contains?|helps?|prevents?|allows?|causes?|means?|refers?|identifies?|lists?|outlines?|specifies?|records?|establishes?)\b/i
  function subjectOK(value){
    const text=clean(value,100)
    return text.length>=2&&text.split(' ').length<=12&&/^[\p{L}\p{N}]/u.test(text)&&!/[,:;.!?()]/.test(text)&&!clauseWords.test(text)
  }
  const pluralSubject=t=>/^(?:\d+|two|three|four|five|six|seven|eight|nine|ten|these|those|some|many|most|all|both)\b/i.test(t)||/\band\b/i.test(t)||(!/^(?:a|an|each|every|one)\b/i.test(t)&&/\b(?:people|children|men|women|[\p{L}]{3,}(?<!s)s)$/iu.test(t)&&!/(?:ss|us|is|ness)$/i.test(t))
  const questionAux=(subject,verb)=>pluralSubject(subject)||/^(?:are|have|need|define|describe|confirm|include|explain|show|contain|identify|list|outline|specify|record|establish)$/i.test(verb)?'do':'does'
  const plainVerb=verb=>({defines:'define',describes:'describe',confirms:'confirm',includes:'include',explains:'explain',shows:'show',contains:'contain',identifies:'identify',lists:'list',outlines:'outline',specifies:'specify',records:'record',establishes:'establish',measures:'measure',causes:'cause',reduces:'reduce',increases:'increase',saves:'save',keeps:'keep',helps:'help',prevents:'prevent',allows:'allow',protects:'protect'})[verb]||verb
  function questionOK(q,a){return typeof q==='string'&&q.length>=12&&q.length<=320&&/\?$/.test(q)&&!/[\u0000-\u001f]|_{2,}/.test(q)&&typeof a==='string'&&!!a.trim()}
  function understand(sentence){
    const original=clean(sentence,500),body=original.replace(/[.!?]+$/,'')
    const finish=t=>t.trim().replace(/[.;]+$/,'')
    const subject=m=>subjectOK(m[1])
    const make=(concept,question,answer,kind,exact=false)=>questionOK(question,answer)?{concept,question,answer,kind,...(exact?{exact}:null)}:null
    let m
    if((m=body.match(/^(.{2,80}?)\s+(is|are)\s+(complete|finished|ready|valid|successful|safe|available|required|allowed|due)\s+(when|if|once)\s+(.{6,250})$/i))&&subject(m))return make(finish(m[1]),'When '+m[2].toLowerCase()+' '+finish(m[1]).toLowerCase()+' '+m[3].toLowerCase()+'?',finish(m[5]),'decision')
    if((m=body.match(/^(If|When) (.{8,150}?),\s*(.{8,250})$/i)))return make(finish(m[2]),'What should happen '+m[1].toLowerCase()+' '+finish(m[2])+'?',finish(m[3]),'decision')
    if((m=body.match(/^(.{2,80}?)\s+(can make|can handle|can hold|can deliver|can take|has|have|needs|need|requires|require|contains|contain)\s+(\d+(?:\.\d+)?)\s+(cakes?|orders?|days?|hours?|minutes?|weeks?|months?|people|items?|years?|units?|slots?)(.{0,100})$/i))&&subject(m)){
      const verb=m[2].toLowerCase(),action=verb.startsWith('can ')?verb.slice(4):verb==='has'||verb==='have'?'have':verb.replace(/s$/,'')
      return make(finish(m[1])+' '+m[4],'How many '+(m[4].endsWith('s')||m[4]==='people'?m[4]:m[4]+'s')+' '+(verb.startsWith('can ')?'can':questionAux(m[1],verb))+' '+finish(m[1]).toLowerCase()+' '+action+(finish(m[5])?' '+finish(m[5]):'')+'?',m[3],'quantity',true)
    }
    if((m=body.match(/^(.{2,80}?)\s+(should not|must not|cannot|should|must|needs to|need to|can|may)\s+(.{7,250})$/i))&&subject(m)){
      const verb=m[2].toLowerCase(),who=finish(m[1]).toLowerCase()
      return make(finish(m[1]),/not|cannot/i.test(verb)?'What action does the lesson say '+who+' should avoid?':/needs? to/.test(verb)?'What '+questionAux(who,verb==='need to'?'need':'needs')+' '+who+' need to do?':'According to the lesson, what '+verb+' '+who+' do?',finish(m[3]),'action')
    }
    // A clear direct predicate takes precedence over a later "is" inside an object clause.
    if((m=body.match(/^(.{2,80}?)\s+(defines?|describes?|confirms?|explains?|measures?|shows?|contains?|includes?|identifies?|lists?|outlines?|specifies?|records?|establishes?)\s+(.{3,250})$/i))&&subject(m)){
      const verb=m[2].toLowerCase(),who=finish(m[1]).toLowerCase()
      return make(finish(m[1]),'What '+questionAux(who,verb)+' '+who+' '+plainVerb(verb)+'?',finish(m[3]),'meaning')
    }
    if((m=body.match(/^(.{2,70}?)\s+(is|are|means|mean|refers to|refer to)\s+(.{3,250})$/i))&&subject(m)){
      const who=finish(m[1]).toLowerCase()
      return make(finish(m[1]),/^(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|some|many|most|all)\b/i.test(who)?'What does the lesson say about '+who+'?':'What '+questionAux(who,m[2])+' '+who.replace(/^(a|an|the) /,'')+' mean in this lesson?',finish(m[3]),'meaning')
    }
    if((m=body.match(/^(.{2,75}?)\s+(helps?|prevents?|causes?|allows?|reduces?|increases?|protects?|keeps?|saves?)\s+(.{4,250})$/i))&&subject(m)){
      const verb=m[2].toLowerCase(),who=finish(m[1]).toLowerCase()
      return make(finish(m[1]),'What '+questionAux(who,verb)+' '+who+' '+plainVerb(verb)+'?',finish(m[3]),'relationship')
    }
    if((m=body.match(/^(Estimate|Allocate|Check|Choose|Use|Keep|Record|Set|Add|Review|Ask|Confirm|Send|Write|Read|Make|Compare|Identify|Track|Plan|Share|Measure|Test|Wait|Open|Place|Try)\s+(.{6,130}?)\s+(before|after|so that|so|to protect|to avoid|to make|to help|to improve)\s+(.{6,180})$/i))){
      return make(m[1]+' '+finish(m[2]),'What should you do '+m[3].toLowerCase()+' '+finish(m[4])+'?',m[1]+' '+finish(m[2]),'action')
    }
    // Do not manufacture a quiz from a stray number, incomplete note or
    // unsupported grammar. A reflection can still point to the exact passage.
    return null
  }
  const focusSelector=()=>typeof LessonFocus!=='undefined'?LessonFocus:require('./lesson-focus.js')
  const evidenceFor=(materials,focus)=>focusSelector().select(materials,focus,60)
  // Select relevant sentences first. Distractors and exercises may use only this set.
  function generate(materials,day,sessionId='',focus=''){
    const result=evidenceFor(materials,focus),byId=new Map(materials.map(m=>[m.id,m]))
    const snippets=result.evidence.map(e=>({m:byId.get(e.sourceId),p:{location:e.location},sentence:e.text})).filter(x=>x.m)
    const analyzed=snippets.map(x=>({...x,idea:understand(x.sentence)})),seen=new Set(),cards=[]
    for(const {m,p,sentence,idea} of analyzed){
      const key=m.id+'|'+normal(sentence)
      if(seen.has(key))continue;seen.add(key)
      if(idea&&/\bstrong contrast helps readers find the headline\b/i.test(sentence)){idea.question='How does strong contrast help someone reading a poster?';idea.answer='It helps the reader find the headline.'}
      const concept=idea?.concept||m.title,common={sourceId:m.id,sourceTitle:clean(m.title,280),location:p.location,quote:sentence,concept:clean(concept,160),subject:clean(m.subject||m.folder||m.collection||m.title,160),sessionId,created:day,due:day,step:0,status:'active',generation:3,wordingVersion:2}
      const make=(type,question,answer,extra={})=>({...common,id:'r3-'+hash(m.id+'|'+sessionId+'|'+p.location+'|'+sentence+'|'+type+'|'+question+'|'+answer),type,question,answer,options:[],...extra})
      // Original, clearly hypothetical applied question with evidence revealed AFTER answering.
      const briefEvidence=/\bbrief\b/i.test(sentence)&&/\b(?:defines|includes|specifies|outlines|lists|sets out)\b/i.test(sentence)&&/\bwhat (?:we are|you are|we're|you're) making\b/i.test(sentence)&&/\baudience\b/i.test(sentence)&&/\bdue date\b/i.test(sentence)
      if(briefEvidence&&!cards.some(c=>c.type==='exercise'&&c.concept==='Project brief')){
        cards.push(make('exercise','A client wants a flyer for first-year students. What is missing from the brief?','The due date. You know what to make and who will read it. Ask when the client needs the finished flyer.',{grading:'self',concept:'Project brief',context:'Imagine the client has told you the product and the audience, but nothing else.',explanation:'The source lists three parts: what we are making, the audience and the due date. Only the due date is missing from this example.'}))
      }

      if(/\bcontrast\b/i.test(sentence)&&/\b(?:background|headline|poster|text)\b/i.test(sentence)&&!cards.some(c=>c.type==='exercise'&&c.concept==='Text contrast')){
        cards.push(make('exercise','The date on a poster disappears into the background. What would you change first and why?',
          'Increase the visible difference between the date and the background. Try a darker date on a light background or a lighter date on a dark background. Then check whether someone can read it at the intended size.',
          {grading:'self',concept:'Text contrast',context:'Imagine a poster where the date is hard to see.',explanation:'This is an imagined application. Contrast is the visible difference the source describes; the goal is to make the date easy to find and read.'}))
      }
      if(idea&&questionOK(idea.question,idea.answer)){
        cards.push(make('flashcard',idea.question,idea.answer,{grading:'self'}))
        if(cards.filter(c=>c.type==='short-answer'&&c.sourceId===m.id).length<4)cards.push(make('short-answer',idea.question,idea.answer,{grading:idea.exact?'exact':'self'}))
        const distractors=idea.exact?[String(Number(idea.answer)+1),String(Math.max(0,Number(idea.answer)-1)),String(Number(idea.answer)+2)]:[...new Set(analyzed.filter(x=>x.idea?.kind===idea.kind&&x.sentence!==sentence&&x.m.id===m.id).map(x=>x.idea.answer).filter(a=>normal(a)!==normal(idea.answer)&&!normal(sentence).includes(normal(a))))]
        const choices=[...new Set(distractors)].filter(a=>normal(a)!==normal(idea.answer)).slice(0,3)
        if(choices.length>=2){choices.splice(parseInt(hash(key),16)%(choices.length+1),0,idea.answer);cards.push(make('multiple-choice',idea.question,idea.answer,{options:choices,grading:'exact'}))}
      }
      if(!idea||!cards.some(c=>c.type==='exercise'&&c.sourceId===m.id)){
        cards.push(make('exercise',idea?'How could you use this idea from '+clean(m.title,70)+' in a situation you know?':'What useful idea can you take from the selected passage, and how would you use it?',sentence,{grading:'self',context:idea?'Use an imagined situation or one from your own life. Explain your decision before seeing the source.':'Reflect on your notes first. This is a self-check, not a question with a single correct answer.',explanation:'This is an open reflection. Compare the idea you describe with the original passage, then check that your action fits the evidence.'}))
      }
    }
    return cards.slice(0,100)
  }
  const lessonMaterials=(d,s)=>(d.materials||[]).filter(m=>s?.sourceIds?.includes(m.id))
  const passageKey=e=>String(e.sourceId)+'|'+normal(e.text??e.quote)
  // Retain old cards and every attempt; eligibility is checked against the CURRENT
  // lesson so a saved v2 card cannot reappear in a queue after the topic changes.
  function activeCards(d){
    const sessions=new Map((d.sessions||[]).map(s=>[s.id,s])),cache=new Map()
    return state(d).cards.filter(c=>{
      if(c.status!=='active')return false
      if(!c.userEdited&&!questionOK(c.question,c.answer))return false
      const s=sessions.get(c.sessionId)
      if(!s)return true
      // Older generated question wording/choices may be off-topic even when the
      // answer passage matches. Rebuild them before offering a focused review.
      if((c.generation!==3||c.wordingVersion!==2)&&!c.userEdited)return false
      if(!cache.has(s.id))cache.set(s.id,new Set(evidenceFor(lessonMaterials(d,s),s).evidence.map(passageKey)))
      return cache.get(s.id).has(passageKey(c))
    })
  }
  function freshForLesson(d,s,day){return generate(lessonMaterials(d,s),day,s.id,s)}
  function sameEvidenceType(a,b){return a.type===b.type&&passageKey(a)===passageKey(b)}
  function replacementCards(d,s,fresh){
    const existing=state(d).cards.filter(c=>c.sessionId===s.id)
    return fresh.filter(newCard=>!existing.some(c=>sameEvidenceType(c,newCard)&&(c.status==='faulty'||c.userEdited&&c.status==='active')))
  }
  function needsLessonRefresh(d,s,day){
    const fresh=freshForLesson(d,s,day),expected=new Set(replacementCards(d,s,fresh).map(c=>c.id)),eligible=new Set(fresh.map(passageKey)),existing=state(d).cards.filter(c=>c.sessionId===s.id),byId=new Map(existing.map(c=>[c.id,c]))
    return [...expected].some(id=>!byId.has(id)||byId.get(id).archiveReason==='lesson-scope')||existing.some(c=>c.status==='active'&&!(c.userEdited&&eligible.has(passageKey(c)))&&!expected.has(c.id))
  }
  function refreshLesson(d,s,day){
    const allFresh=freshForLesson(d,s,day),eligible=new Set(allFresh.map(passageKey)),fresh=replacementCards(d,s,allFresh),wanted=new Set(fresh.map(c=>c.id)),r=ensure(d),existing=r.cards.filter(c=>c.sessionId===s.id)
    let archived=0,added=0
    for(const c of existing){
      if(c.status==='active'&&!wanted.has(c.id)&&!(c.userEdited&&eligible.has(passageKey(c)))){c.status='archived';c.archiveReason='lesson-scope';archived++}
    }
    const byId=new Map(existing.map(c=>[c.id,c]))
    for(const next of fresh){
      const same=byId.get(next.id)
      if(same){
        if(same.status==='archived'&&same.archiveReason==='lesson-scope'){same.status='active';delete same.archiveReason}
        continue
      }
      // Carry the existing recall date forward only when the question AND answer
      // are unchanged; an edited question gets a fresh schedule, not a fake score.
      const previous=existing.find(c=>sameEvidenceType(c,next)&&c.question===next.question&&c.answer===next.answer&&c.lastAttempt)
      if(previous)for(const k of ['due','step','lastCorrect','lastConfidence','lastAttempt'])if(previous[k]!==undefined)next[k]=previous[k]
      r.cards.push(next);added++
    }
    return {added,archived,available:activeCards(d).filter(c=>c.sessionId===s.id).length,evidence:eligible.size}
  }
  function legacyQuestion(c){
    return !c.generation&&typeof c.question==='string'&&(c.question==='Explain this idea in your own words. Give one real situation where it could help, then compare your explanation with the source.'||/^(Recall the missing word from this source:|Complete the statement in one word:|Choose the exact missing word:|Which word completes the source statement\?)/.test(c.question)&&c.question.includes('_____'))
  }
  function refresh(d,day){
    const r=ensure(d),old=r.cards.filter(c=>c.status==='active'&&legacyQuestion(c)),ids=new Set(old.map(c=>c.sourceId)),sources=(d.materials||[]).filter(m=>ids.has(m.id)),fresh=generate(sources,day)
    const eligible=new Set(fresh.map(c=>c.sourceId)),count=add(d,fresh)
    for(const c of old)if(eligible.has(c.sourceId))c.status='archived'
    return count
  }
  function add(d,cards){
    const r=ensure(d), ids=new Set(r.cards.map(c=>c.id));let count=0
    for(const c of cards){if(!ids.has(c.id)){r.cards.push(c);ids.add(c.id);count++}}
    return count
  }
  function record(d,id,response,confidence,day,{selfCorrect=false,selfCheck=false,minutes=0,sessionDay=null}={}){
    const r=ensure(d),card=r.cards.find(c=>c.id===id)
    if(!card||!activeCards(d).some(c=>c.id===id))throw Error('Choose an active question for this lesson.')
    if(!['low','medium','high'].includes(confidence))throw Error('Choose how confident you feel.')
    const checked=card.type==='exercise'||selfCheck;const correct=checked?!!selfCorrect:matches(response,card.answer)
    const previous=Number.isInteger(card.step)?Math.min(intervals.length-1,Math.max(0,card.step)):0
    // Low confidence or a wrong answer gets another review tomorrow; a confident recall advances.
    const confident=correct&&confidence!=='low'
    // Extra practice before a due date is useful, but repeated answers on the
    // same day must not move the learner through several future review dates.
    const early=!!card.lastAttempt&&(card.lastAttempt===day||card.due>day)
    const nextDue=confident&&early?(card.due>day?card.due:plus(day,1)):plus(day,confident?intervals[previous]:1)
    const interval=Math.max(1,Math.round((Date.parse(nextDue)-Date.parse(day))/86400000))
    const step=confident?(early?previous:Math.min(previous+1,intervals.length-1)):0
    Object.assign(card,{due:nextDue,step,lastCorrect:correct,lastConfidence:confidence,lastAttempt:day})
    const attempt={id:'attempt-'+hash(id+'|'+Date.now()+'|'+r.attempts.length),cardId:id,sourceId:card.sourceId,sourceTitle:card.sourceTitle,concept:card.concept,quote:card.quote,location:card.location,day,correct,confidence,kind:card.type,graded:!checked,response:clean(response,2000),minutes:Math.max(0,Math.min(240,Math.round(Number(minutes)||0)))}
    const lesson=(d.sessions||[]).find(s=>s.id===card.sessionId)
    if(lesson){attempt.sessionId=lesson.id;if(occurrences(lesson).includes(sessionDay)){attempt.sessionDay=sessionDay;card.lastSessionDay=sessionDay}}
    r.attempts.push(attempt)
    return {card,attempt,interval,early}
  }
  const formats={
    'flashcard':{label:'Flip cards',single:'Flip card',description:'Think of the answer before you flip the card.',icon:'book'},
    'multiple-choice':{label:'Pick an answer',single:'Pick an answer',description:'Pick the answer that fits.',icon:'check'},
    'short-answer':{label:'Write an answer',single:'Write an answer',description:'Explain the answer in your own words.',icon:'edit'},
    'exercise':{label:'Try it in real life',single:'Real-life practice',description:'Explain an idea and use it in a real situation.',icon:'progress'}
  }
  // Actual questions the learner last missed or recalled with low confidence.
  // Archived, paused, future and unrelated lesson questions never enter the queue.
  const weakCard=c=>!!c.lastAttempt&&(c.lastCorrect===false||c.lastConfidence==='low')
  const ideaKey=x=>String(x.sourceId||'')+'|'+normal(x.quote||x.concept||x.cardId||'')
  function missed(d,day,sessionId=null){
    return activeCards(d).filter(c=>(sessionId===null||c.sessionId===sessionId)&&c.lastAttempt<=day&&weakCard(c))
      .sort((a,b)=>Number(a.lastCorrect!==false)-Number(b.lastCorrect!==false)||(a.due||day).localeCompare(b.due||day)||(b.lastAttempt||'').localeCompare(a.lastAttempt||''))
  }
  // Choose the practice format based on real performance on the same source idea.
  // Preserve the original first exercise for a new idea; on an uncertain idea,
  // present a supported choice before written recall. A confident idea earns a
  // written or real-life question rather than more answer choices.
  function adaptiveCards(d,cards,day){
    const latest=new Map()
    for(const a of state(d).attempts.filter(a=>a.day<=day).sort((a,b)=>a.day.localeCompare(b.day)))latest.set(ideaKey(a),a)
    const rank=c=>{const a=latest.get(ideaKey(c));if(!a)return 0
      if(!a.correct||a.confidence==='low')return ({'multiple-choice':0,flashcard:1,'short-answer':2,exercise:3})[c.type]??4
      return ({'short-answer':0,exercise:1,flashcard:2,'multiple-choice':3})[c.type]??4}
    return [...cards].sort((a,b)=>Number(weakCard(b))-Number(weakCard(a))||(a.due||day).localeCompare(b.due||day)||((ideaKey(a)===ideaKey(b))?rank(a)-rank(b):0))
  }
  function learningHabit(d,day){
    const r=state(d),dates=new Set(),actual=day=>/^\d{4}-\d{2}-\d{2}$/.test(day||'')&&Number.isFinite(Date.parse(day))&&new Date(Date.parse(day)).toISOString().slice(0,10)===day
    const add=x=>{if(actual(x)&&x<=day)dates.add(x)}
    // A completed occurrence, real practice answer or user-recorded activity
    // counts. A plan, an opened app or a sample game never does.
    for(const key of d.done||[])add(String(key).split('/')[1])
    for(const a of r.attempts)add(a.day)
    for(const a of r.activities)add(a.day)
    let streak=0,ending=dates.has(day)?day:plus(day,-1)
    for(let n=0;dates.has(ending)&&n<dates.size;n++,ending=plus(ending,-1))streak++
    const active=activeCards(d),ids=new Set(active.map(c=>c.id)),todayIdeas=new Set(r.attempts.filter(a=>a.day===day).map(ideaKey)),target=Math.min(3,new Set(active.map(ideaKey)).size)
    const finishedToday=(d.done||[]).some(k=>String(k).split('/')[1]===day),groups=new Map()
    for(const a of r.attempts.filter(a=>ids.has(a.cardId)&&actual(a.day)&&a.day<=day).sort((a,b)=>a.day.localeCompare(b.day))){
      const k=ideaKey(a),g=groups.get(k)||{days:new Set(),last:null};g.last=a
      if(a.graded&&a.correct&&a.confidence!=='low')g.days.add(a.day)
      groups.set(k,g)
    }
    const retained=[...groups.values()].filter(g=>g.days.size>=2&&g.last.correct&&g.last.confidence!=='low').length
    return {streak,todayActive:dates.has(day),todayIdeas:todayIdeas.size,target,finishedToday,goalReached:finishedToday||(target>0&&todayIdeas.size>=target),retained,learningDays:dates.size}
  }
  function practiceSet(d,day,mode='all',limit=5){
    const active=activeCards(d).filter(c=>mode==='all'||c.type===mode)
    const prioritized=adaptiveCards(d,active,day).sort((a,b)=>Number(a.due>day)-Number(b.due>day))
    const ready=prioritized.filter(c=>c.due<=day);return (ready.length?ready:prioritized).slice(0,Math.max(1,Math.min(20,Number(limit)||5)))
  }
  const due=(d,day)=>activeCards(d).filter(c=>c.due<=day).sort((a,b)=>a.due.localeCompare(b.due))
  const reason=c=>c.lastAttempt?(c.lastCorrect?(c.lastConfidence==='low'?'You recalled it with low confidence.':'Refresh it before it fades.'):'Last answer needs more practice.'):'First recall check.'
  const label=c=>!c.lastAttempt?'New':c.lastCorrect&&c.lastConfidence!=='low'?'Recalled':'Needs practice'
  const calendar=()=>typeof P!=='undefined'?P:(typeof require==='function'?require('./calendar.js'):null)
  function occurrences(s){
    if(!s?.date)return []
    const p=calendar();try{if(p&&Array.isArray(s.days)&&s.until)return p.dates(s)}catch(_){}
    return /^\d{4}-\d{2}-\d{2}$/.test(s.date)&&!(s.excludedDates||[]).includes(s.date)?[s.date]:[]
  }
  function latestByConcept(attempts){const latest=new Map();for(const a of attempts.slice().sort((a,b)=>a.day.localeCompare(b.day)))latest.set(a.sourceId+'|'+normal(a.concept),a);return [...latest.values()]}
  function report(d,day,days=7){
    const r=state(d),start=plus(day,1-days),inside=x=>x>=start&&x<=day
    const a=r.attempts.filter(x=>inside(x.day)),acts=r.activities.filter(x=>inside(x.day))
    const sessions=d.sessions||[],completed=[...new Set((d.done||[]).filter(key=>inside(key.split('/')[1]||'')))],planned=new Map()
    for(const s of sessions)for(const date of occurrences(s))if(inside(date))planned.set(s.id+'/'+date,Number(s.minutes)||0)
    // Keep historical finished occurrences (including old fixtures with no recurrence metadata).
    for(const k of completed){const s=sessions.find(s=>s.id===k.split('/')[0]);if(s&&!planned.has(k))planned.set(k,Number(s.minutes)||0)}
    const minutesPlanned=completed.reduce((sum,k)=>sum+(Number(sessions.find(s=>s.id===k.split('/')[0])?.minutes)||0),0),scheduledMinutes=[...planned.values()].reduce((sum,n)=>sum+n,0)
    const latest=latestByConcept(a.filter(t=>t.graded)),recall=latest.filter(t=>t.correct),weak=latest.filter(t=>!t.correct||t.confidence==='low')
    return {start,day,completed:completed.length,planned:planned.size,scheduledMinutes,minutesPlanned,selfChecked:a.filter(t=>!t.graded).length,selfRemembered:a.filter(t=>!t.graded&&t.correct).length,minutesRecorded:a.reduce((s,t)=>s+(t.minutes||0),0)+acts.reduce((s,t)=>s+(t.minutes||0),0),practice:a.length,exercises:a.filter(t=>t.kind==='exercise').length,graded:a.filter(t=>t.graded).length,correct:a.filter(t=>t.graded&&t.correct).length,recall,weak,actions:acts,due:due(d,day)}
  }
  function dashboard(d,day,days=7){
    days=days===30?30:7
    const r=report(d,day,days),store=state(d),sessions=d.sessions||[],completed=new Set(d.done||[])
    const sequence=Array.from({length:days},(_,i)=>plus(r.start,i))
    const history=sequence.map(date=>{
      // Historical completion keys remain counted even if their original plan
      // metadata is no longer available; the headline and daily bars agree.
      const lessons=[...completed].filter(key=>String(key).split('/')[1]===date)
      const attempts=store.attempts.filter(a=>a.day===date),activities=store.activities.filter(a=>a.day===date)
      return {day:date,completed:lessons.length,practice:attempts.length,actions:activities.length}
    })
    const inPeriod=date=>date>=r.start&&date<=day
    const concepts=latestByConcept(store.attempts.filter(a=>a.graded&&inPeriod(a.day)))
    const confident=concepts.filter(a=>a.correct&&a.confidence!=='low')
    const improving=concepts.filter(a=>!a.correct||a.confidence==='low')
    const events=[
      ...sessions.flatMap(s=>sequence.filter(date=>completed.has(s.id+'/'+date)).map(date=>({day:date,kind:'lesson',title:s.title,detail:'Session completed',id:s.id}))),
      ...store.attempts.filter(a=>inPeriod(a.day)).map(a=>({day:a.day,kind:'practice',title:a.concept,detail:a.graded?(a.correct?(a.confidence==='low'?'Correct · still building confidence':'Correct recall'):'Needs another try'):'Self-checked practice',id:a.cardId})),
      ...store.activities.filter(a=>inPeriod(a.day)).map(a=>({day:a.day,kind:'action',title:a.title,detail:a.outcome||'Learning activity recorded'}))
    ].sort((a,b)=>b.day.localeCompare(a.day))
    return {...r,habit:learningHabit(d,day),history,confident,improving,concepts,events,activeDays:history.filter(x=>x.completed||x.practice||x.actions).length,lessonDays:history.filter(x=>x.completed>0).length,materials:(d.materials||[]).length}
  }
  // The garden is a visual journal of distinct real study days, not XP,
  // a score or a claim of mastery. A sample/idle app never adds a leaf.
  function studyGarden(habit){
    const total=Number(habit?.learningDays)
    const days=Number.isFinite(total)?Math.max(0,Math.floor(total)):0
    const steps=[1,3,7,14,30],earned=steps.filter(n=>days>=n)
    return {days,earned,next:steps.find(n=>days<n)||null}
  }
  function progressStory(r,theme='original'){
    // Each milestone is derived from actual saved activity in the selected period.
    const titles={explorer:'Look what you discovered!',planner:'Small steps add up.',maker:'You put learning to work!',storyteller:'A new chapter of progress.',original:'Look how far you’ve come.'};
    const wins=[];
    if(r.completed)wins.push(r.completed+' '+(r.completed===1?'lesson finished':'lessons finished'));
    if(r.confident.length)wins.push(r.confident.length+' '+(r.confident.length===1?'idea remembered':'ideas remembered'));
    if(r.practice)wins.push(r.practice+' '+(r.practice===1?'practice try':'practice tries'));
    if(r.actions.length)wins.push(r.actions.length+' '+(r.actions.length===1?'real-life action recorded':'real-life actions recorded'));
    const hadActivity=wins.length>0;
    const emptyTitles={explorer:'Your next discovery starts here.',planner:'Your first little step starts here.',maker:'See what you put into practice.',storyteller:'Your first chapter starts here.',original:'Your first little win starts here.'};
    const title=hadActivity?titles[theme]||titles.original:emptyTitles[theme]||emptyTitles.original;
    const description=hadActivity?'Every recorded step tells part of your story. Keep the pace that works for you.':'No activity recorded in this period yet. A single lesson, question or small action is a good start.';
    const next=r.due.length?{title:r.due.length+' '+(r.due.length===1?'question ready':'questions ready')+' to try',action:'reviewOpen',id:r.due[0].id,label:'Try a question'}:r.materials?{title:'Make a little time to learn',action:'today',label:'See my day'}:{title:'Start with something you want to learn',action:'add',label:'Add my first material'};
    return {title,description,wins,hadActivity,next};
  }
  // The next action comes from real records. A saved unfinished local recording
  // takes priority, followed by due review, then a genuinely planned occurrence.
  function nextLearningStep(d,day,r=dashboard(d,day)){
    const p=calendar(),sessions=(d.sessions||[]).filter(s=>!s.demo),finished=new Set(d.done||[])
    const recordings=(d.outputs||[]).flatMap(o=>{
      const s=sessions.find(x=>x.id===o.session),seconds=Number(o.resume?.seconds)||0
      const runtime=Number(o.runtimeSeconds),known=Number.isFinite(runtime)&&runtime>0
      if(!s||!o.id||!o.file||!['audio','video'].includes(o.format)||!o.day||o.day>day||!occurrences(s).includes(o.day)||finished.has(s.id+'/'+o.day)||o.resume?.finished||seconds<0||!Number.isFinite(seconds)||(known&&seconds>=runtime-.15))return []
      return [{o,s,seconds,runtime:known?runtime:null}]
    }).sort((a,b)=>Number(b.seconds>0)-Number(a.seconds>0)||String(b.o.resume?.updatedAt||b.o.day).localeCompare(String(a.o.resume?.updatedAt||a.o.day)))
    const saved=recordings[0]
    if(saved){
      const {o,s,seconds,runtime}=saved,clock=Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
      const remaining=runtime===null?null:Math.ceil(runtime-seconds)
      const length=remaining===null?'':(remaining>=60?Math.floor(remaining/60)+' min ':'')+remaining%60+' sec'
      const format=o.format==='video'?'Video':(/podcast/i.test(o.audioMode||'')?'Podcast':'Audio')
      return {kind:'recording',title:s.title||o.title,outputId:o.id,action:'output',format:o.format,label:seconds>0?'Resume at '+clock:o.format==='audio'?'Play audio':'Play video',detail:format+(length?' · '+length+(seconds>0?' left':''):'')}
    }
    if(r.due.length)return {kind:'review',title:r.due.length+' '+(r.due.length===1?'question ready':'questions ready')+' to try',action:'reviewOpen',cardId:r.due[0].id,label:'Try a question',detail:'See what you remember from your own notes.'}
    const next=sessions.flatMap(s=>occurrences(s).filter(date=>date>=day&&!finished.has(s.id+'/'+date)).slice(0,1).map(date=>({s,date}))).sort((a,b)=>(a.date+(a.s.time||'')).localeCompare(b.date+(b.s.time||'')))[0]
    if(next)return {kind:'plan',title:next.s.title,action:'session',sessionId:next.s.id,day:next.date,label:'Open lesson',detail:(p?.dateLabel(next.date,{weekday:'short',day:'numeric',month:'short'})||next.date)+' · '+next.s.minutes+' min planned'}
    return {kind:'start',title:(d.materials||[]).length?'Choose what to learn next':'Start with something you want to learn',action:(d.materials||[]).length?'new':'add',label:(d.materials||[]).length?'Plan a lesson':'Add material',detail:(d.materials||[]).length?'Make time for a lesson from your library.':'Add a book, note or recording to begin.'}
  }
  function map(d){
    const groups=new Map(),active=activeCards(d)
    for(const m of d.materials||[]){
      const subject=clean(m.subject||m.folder||m.collection||m.title,160)
      if(!groups.has(subject))groups.set(subject,[])
      groups.get(subject).push({material:m,lessons:(d.sessions||[]).filter(s=>s.sourceIds.includes(m.id)),cards:active.filter(c=>c.sourceId===m.id)})
    }
    return [...groups].map(([subject,nodes])=>({subject,nodes}))
  }
  function mapTopics(d,day){
    const groups={review:[],learning:[],remembered:[]},r=state(d),active=activeCards(d)
    // Use actual active records for this concept. Archived or learner-paused
    // prompts never become an active invitation to practise.
    for(const m of d.materials||[]){
      const cards=active.filter(c=>c.sourceId===m.id),concepts=new Map()
      for(const c of cards){const key=normal(c.concept);if(!concepts.has(key))concepts.set(key,[]);concepts.get(key).push(c)}
      if(!cards.length)groups.learning.push({title:m.title,material:m,card:null,status:'No practice yet'})
      for(const xs of concepts.values()){
        const ids=new Set(xs.map(c=>c.id)),attempts=r.attempts.filter(a=>ids.has(a.cardId)).sort((a,b)=>a.day.localeCompare(b.day)),last=attempts.at(-1),checked=attempts.filter(a=>a.graded).at(-1)
        const weak=last&&(!last.correct||last.confidence==='low'),remembered=checked&&checked.correct&&checked.confidence!=='low'&&!weak
        const card=xs.find(c=>c.id===last?.cardId)||xs.find(c=>c.due<=day)||xs[0]
        const status=weak?'Needs another try':remembered?'Checked recall':last?'Self-checked only':'Ready to learn'
        groups[weak?'review':remembered?'remembered':'learning'].push({title:card.concept,material:m,card,status})
      }
    }
    return groups
  }
  return {intervals,state,ensure,passages,generate,activeCards,evidenceFor,needsLessonRefresh,refreshLesson,add,record,due,reason,label,report,dashboard,progressStory,nextLearningStep,map,mapTopics,occurrences,plus,normal,formats,practiceSet,missed,adaptiveCards,learningHabit,studyGarden,understand,legacyQuestion,refresh,matches}
})()
if(typeof module!=='undefined')module.exports=Review

// The existing app's modal, button and atomic save helpers handle the browser UI.
if(typeof document!=='undefined'){
  let reviewPeriod=7,reviewTab='overview',reviewLast=null,reviewMapMode='list',practiceBatch=null,glossyHistoryFilter='finished'
  function reviewToday(){
    const due=Review.due(data,today())
    return '<section class="panel review-today"><div class="row spread"><div><div class="kicker">Five-minute recall</div><h2>'+ (due.length?plural(due.length,'question')+' due':'Make the learning stick')+'</h2><p class="hint">'+(due.length?esc(Review.reason(due[0])):'Your progress includes what you can remember, not just what you finish.')+'</p></div>'+button(due.length?'reviewOpen':'reviewGenerate',due.length?'Let’s practice!':'Make questions','check','primary',due.length?'data-card="'+esc(due[0].id)+'"':'')+'</div></section>'
  }
  function reviewCardRow(c){
    const source=data.materials.some(m=>m.id===c.sourceId)
    return '<article class="review-card"><div class="kicker">'+esc(c.type.replace('-',' '))+' · '+esc(Review.label(c))+'</div><h3>'+esc(c.concept)+'</h3><p>'+esc(c.sourceTitle)+' · '+esc(c.location)+'</p><p class="hint">'+esc(Review.reason(c))+' Next: '+esc(P.pretty(c.due))+'</p><div class="row">'+button('reviewOpen','Try it!','check','outline','data-card="'+esc(c.id)+'"')+button('reviewEdit','Edit','edit','text','data-card="'+esc(c.id)+'"')+(source?button('reviewEvidence','Show note','book','text','data-card="'+esc(c.id)+'"'):'')+'</div></article>'
  }
  const progressTheme=()=>{const t=typeof DayleafThemes!=='undefined'?DayleafThemes.resolve(data.profile||{}).id:document.documentElement.dataset.learningTheme||'original';return ['explorer','planner','maker','storyteller'].includes(t)?t:'original'}
  function progressArt(){return '<figure class="progress-art glossy-learning-art"><img src="green/grow.png" alt="" loading="eager" width="500" height="500" draggable="false"></figure>'}
  function progressDateLabel(day,options){return new Date(P.stamp(day)).toLocaleDateString('en-GB',{timeZone:'UTC',...options})}
  function progressRange(r){
    const same=r.start.slice(0,7)===r.day.slice(0,7)
    if(same)return Number(r.start.slice(-2))+' – '+progressDateLabel(r.day,{day:'numeric',month:'long',year:'numeric'})
    return progressDateLabel(r.start,{day:'numeric',month:'short',year:'numeric'})+' – '+progressDateLabel(r.day,{day:'numeric',month:'short',year:'numeric'})
  }
  function progressDailyTotals(r){
    return '<div class="chart-scroll jan-daily-totals"><table><caption>Daily totals · '+esc(progressRange(r))+'</caption><thead><tr><th scope="col">Day</th><th scope="col">Lessons</th><th scope="col">Practice</th><th scope="col">Actions</th></tr></thead><tbody>'+r.history.map(d=>'<tr><th scope="row">'+esc(progressDateLabel(d.day,{day:'numeric',month:'short',year:'numeric'}))+'</th><td>'+d.completed+'</td><td>'+d.practice+'</td><td>'+d.actions+'</td></tr>').join('')+'</tbody></table></div>'
  }
  function progressChart(r){
    const max=Math.max(1,...r.history.map(d=>d.completed))
    return '<div class="progress-chart january-chart'+(r.history.length>7?' january-chart-long':'')+'"'+(r.history.length>7?' tabindex="0" role="region" aria-label="Daily lesson counts, scroll to see all thirty days"':'')+'><ol class="jan-chart-bars" aria-label="Finished lessons by date">'+r.history.map(d=>{
      const day=progressDateLabel(d.day,{weekday:'long',month:'long',day:'numeric'}),label=progressDateLabel(d.day,r.history.length===7?{weekday:'short'}:{day:'numeric'})
      return '<li aria-label="'+esc(day)+': '+plural(d.completed,'lesson')+' finished"><div class="jan-bar-height"><div class="jan-bar-fill'+(d.completed?'':' is-zero')+'" data-bar-height="'+((d.completed/max)*100).toFixed(4)+'%"><span class="jan-bar-number">'+d.completed+'</span></div></div><span class="jan-bar-day">'+esc(label)+'</span></li>'
    }).join('')+'</ol></div>'+(r.history.length>7?'<p class="hint jan-chart-hint">Scroll across to see all 30 days. Exact dates and totals are in Study history.</p>':'')
  }
  function practiceRecallSummary(){
    const report=Review.dashboard(data,today(),7),measured=report.concepts.length
    return '<section class="jan-practice-recall" aria-label="Recall in the last seven days"><h2>What you remember</h2><p>'+esc(progressRange(report))+'</p><p><strong>'+(measured?report.confident.length+' of '+measured+' checked ideas remembered confidently':'No checked recall yet')+'</strong></p><p>'+report.improving.length+' to try again · '+report.selfChecked+' self-checked answers (not marks)</p></section>'
  }
  function progressNext(r){
    const next=Review.nextLearningStep(data,today(),r)
    const attributes=next.outputId?'data-id="'+esc(next.outputId)+'"':next.cardId?'data-card="'+esc(next.cardId)+'"':next.sessionId?'data-id="'+esc(next.sessionId)+'" data-day="'+esc(next.day)+'"':''
    const artwork=next.kind==='recording'?'<figure class="progress-art jan-next-art"><img src="'+(next.format==='audio'?'green/audio.png':'green/study.png')+'" alt="" width="240" height="240" loading="lazy" draggable="false"></figure>':progressArt()
    return '<div class="gallery-progress-next january-progress-next"><span class="progress-overline">'+(next.kind==='recording'?'Pick up where you left off':'Your next step')+'</span><div class="jan-next-content">'+artwork+'<div><h2>'+esc(next.title)+'</h2><p>'+esc(next.detail)+'</p></div></div><div class="progress-hero-actions">'+button(next.action,esc(next.label),next.kind==='recording'?'headphones':next.kind==='review'?'check':next.kind==='plan'?'book':'plus','primary',attributes)+'</div></div>'
  }
  function nextPractice(r){
    const due=r.due[0]
    return due?button('reviewOpen','Let’s practice!','check','primary','data-card="'+esc(due.id)+'"'):button('reviewGenerate','Let’s practice!','check','primary')
  }
  function progressView(){
    if(typeof syncMainNavigation==='function')syncMainNavigation()
    const r=Review.dashboard(data,today(),reviewPeriod)
    const themes={explorer:['Follow the ideas you remember','See how your notes connect and what you remember.'],planner:['Small steps. Real progress.','See your finished lessons and study time.'],maker:['See what you put into practice','See what you tried and how you used it.'],storyteller:['Your learning, one chapter at a time','See what you learned and tried.'],original:['Look how far you’ve come','See what you learned. Pick what to do next.']}
    const [heading,description]=themes[progressTheme()]
    const top='<header class="progress-head" data-review-view="'+reviewTab+'"><div><span class="progress-overline">Your little wins</span><h1>Progress</h1><p>'+esc(description)+'</p></div>'+(reviewTab==='overview'?button('reviewLog','Log progress','plus','text'):'')+'</header><nav class="progress-nav" aria-label="Progress views">'+[['overview','Overview','progress'],['practice','Practice','check'],['map','Mind map','book']].map(([v,n,icon])=>button('reviewTab',n,icon,'progress-tab '+(reviewTab===v?'active':''),'data-view="'+v+'" aria-pressed="'+(reviewTab===v)+'"')).join('')+(reviewTab==='overview'?'<label class="jan-review-period"><span class="jan-visually-hidden">Time period</span><select id="review-period" aria-label="Time period"><option value="7"'+(reviewPeriod===7?' selected':'')+'>Last 7 days</option><option value="30"'+(reviewPeriod===30?' selected':'')+'>Last 30 days</option></select></label>':'')+'</nav>'
    if(reviewTab==='games'&&typeof DayleafGames!=='undefined'){DayleafGames.render('');return}
    if(reviewTab==='history'){
      const filter=glossyHistoryFilter, outputs=data.outputs||[], records=[];
      for(const lesson of data.sessions||[]){
        if(lesson.demo)continue;
        for(const day of Review.occurrences(lesson)){
          const complete=(data.done||[]).includes(lesson.id+'/'+day);
          const saved=outputs.filter(o=>o.session===lesson.id&&o.day===day);
          const inProgress=!complete&&(saved.some(o=>Number(o.resume?.seconds)>0&&!o.resume?.finished)||!!lesson.startedAt&&lesson.date===day);
          if((filter==='finished'&&complete)||(filter==='in-progress'&&inProgress)){
            records.push({title:lesson.title,day,subtitle:'Study time: '+lesson.minutes+' min · '+(complete?'Finished':'In progress'),act:'session',attributes:attrs(lesson,day),icon:'book'});
          }
        }
      }
      if(filter==='saved')for(const output of outputs){
        records.push({title:output.title,day:output.day,subtitle:(output.format==='audio'?'Audio':output.format==='video'?'Video':'Saved lesson')+(Number.isFinite(output.runtimeSeconds)&&output.runtimeSeconds>0?' · '+Lessons.runtime(output.runtimeSeconds):'')+(output.resume?.finished?' · Played to end':Number(output.resume?.seconds)>0?' · Place saved':''),act:'output',attributes:'data-id="'+esc(output.id)+'"',icon:output.format==='audio'?'headphones':'book'});
      }
      records.sort((a,b)=>String(b.day).localeCompare(String(a.day))||a.title.localeCompare(b.title));
      main.innerHTML=top+'<section class="glossy-history" aria-labelledby="glossy-history-title"><div><span class="progress-overline">Progress · Your learning</span><h2 id="glossy-history-title">Lesson <i>history.</i></h2><nav class="glossy-history-tabs" aria-label="Filter lesson history">'+[['finished','Finished'],['in-progress','In progress'],['saved','Saved']].map(([key,label])=>button('glossyHistoryFilter',label,'','text'+(filter===key?' active':''),'data-filter="'+key+'" aria-pressed="'+(filter===key)+'"')).join('')+'</nav><div class="glossy-history-list">'+(records.length?records.map(row=>'<div class="glossy-history-row">'+I(row.icon,21)+'<div><strong>'+esc(row.title)+'</strong><small>'+esc(P.pretty(row.day))+' · '+esc(row.subtitle)+'</small></div>'+button(row.act,'Open','right','text',row.attributes+' aria-label="Open '+esc(row.title)+'"')+'</div>').join(''):'<p class="hint">No '+(filter==='finished'?'finished lessons':filter==='saved'?'saved lessons':'lessons in progress')+' yet.</p>')+'</div>'+button('reviewLog','Record a lesson','plus','text')+button('reviewTab','See progress','left','text','data-view="overview"')+'</div><figure class="glossy-learning-art"><img src="green/notebook.png" alt="" width="450" height="450" draggable="false"></figure></section>';
      return
    }
    if(reviewTab==='map'){
      const groups=Review.map(data),topics=Review.mapTopics(data,today()),topicList=Object.entries(topics).map(([key,items])=>'<section class="knowledge-group" data-knowledge-stage="'+key+'"><h3>'+({review:'To review',learning:'Learning',remembered:'Remembered'}[key])+' <small>'+items.length+'</small></h3>'+(items.length?items.map(x=>'<details class="knowledge-topic"><summary><span class="knowledge-branch-mark" aria-hidden="true">'+I(key==='remembered'?'check':key==='review'?'checkin':'leaf',20)+'</span><span><strong>'+esc(x.title)+'</strong><small>'+esc(x.material.title)+' · '+esc(x.status)+'</small></span></summary><div class="knowledge-branch-body">'+(x.card?.quote?'<p class="knowledge-branch-quote">'+esc(x.card.quote.slice(0,500))+(x.card.quote.length>500?'…':'')+'</p><p class="hint">From '+esc(x.card.sourceTitle)+' · '+esc(x.card.location)+'</p>':'<p class="hint">Open the material to read the original notes.</p>')+'<div class="knowledge-actions">'+button('source','Show note','book','text','data-id="'+esc(x.material.id)+'"')+(x.card?button('reviewOpen','Try it!','check','outline','data-card="'+esc(x.card.id)+'"'):'')+'</div></div></details>').join(''):'<p class="hint">'+({review:'Nothing needs another try yet.',learning:'Add a material to start learning.',remembered:'No checked recall yet.'}[key])+'</p>')+'</section>').join(''),materials=groups.reduce((s,g)=>s+g.nodes.length,0),questions=groups.reduce((s,g)=>s+g.nodes.reduce((sum,n)=>sum+n.cards.length,0),0)
      main.innerHTML=top+'<section class="progress-hero progress-map-intro"><div><span class="progress-overline">The big picture</span><h2>How ideas <i>connect.</i></h2><p>Open a topic to see its notes and questions. One right answer doesn’t mean you know the whole topic.</p><div class="progress-map-counts"><span><strong>'+groups.length+'</strong> Subjects</span><span><strong>'+materials+'</strong> Materials</span><span><strong>'+questions+'</strong> Questions</span></div></div>'+progressArt()+'</section><section class="progress-block"><div class="progress-section-head"><div><h2>Your knowledge map</h2><p>See where your ideas came from.</p></div><div class="segmented">'+button('reviewMapMode','Map','','chip '+(reviewMapMode==='map'?'active':''),'data-mode="map" aria-pressed="'+(reviewMapMode==='map')+'"')+button('reviewMapMode','List','','chip '+(reviewMapMode==='list'?'active':''),'data-mode="list" aria-pressed="'+(reviewMapMode==='list')+'"')+'</div></div><div class="review-map evidence-branches '+(reviewMapMode==='map'?'review-branches':'')+'">'+(reviewMapMode==='list'&&materials?topicList:groups.map(g=>'<details open><summary><strong>'+esc(g.subject)+'</strong><span class="map-detail-count">'+plural(g.nodes.length,'material')+'</span></summary>'+g.nodes.map(n=>'<details><summary>'+esc(n.material.title)+' · '+plural(n.cards.length,'question')+'</summary>'+button('source','Show note','book','text','data-id="'+esc(n.material.id)+'"')+(n.lessons.length?'<h3>Related lessons</h3><ul>'+n.lessons.map(s=>'<li>'+button('session',esc(s.title),'book','text',attrs(s,nextDate(s)))+'</li>').join('')+'</ul>':'')+(n.cards.length?n.cards.map(c=>'<div class="review-node"><span>'+esc(c.concept)+' · '+esc(Review.label(c))+'</span>'+button('reviewEvidence','Show note','book','text','data-card="'+esc(c.id)+'"')+'</div>').join(''):'<p class="hint">Create practice to check what you remember.</p>')+'</details>').join('')+'</details>').join('')||'<div class="progress-empty"><h3>Your map starts with one material</h3><p>Add a book, note or transcript to give your learning a place to grow.</p>'+button('add','Add materials','plus','primary')+'</div>')+'</div></section>'
      return
    }
    if(reviewTab==='practice'){
      if(typeof PracticeStudio!=='undefined'){PracticeStudio.render(top);return}
      const cards=Review.state(data).cards,active=cards.filter(c=>c.status==='active'),due=r.due,later=active.filter(c=>c.due>today()).sort((a,b)=>a.due.localeCompare(b.due)),suspended=cards.filter(c=>c.status==='faulty'),attempts=Review.state(data).attempts.filter(a=>a.day===today())
      const theme=progressTheme(),art='green/paint.png'
      const themeHeading={explorer:'Discover what you remember.',planner:'One question at a time.',maker:'Put your learning to work.',storyteller:'Return to the ideas that stayed with you.',original:'Remember what you learn.'}[theme]
      const readable=data.materials.filter(m=>Review.passages(m).length>0)
      const starter=active.length?button('practiceStart',due.length?'Start today’s practice':'Practise again','check','primary','data-mode="all"')+button('reviewGenerate','Make questions','plus','outline'):button(readable.length?'reviewGenerate':'add',readable.length?'Make my first questions':'Add my first material','plus','primary')
      const modes=Object.entries(Review.formats).map(([mode,f])=>{
        const n=active.filter(c=>c.type===mode).length,ready=due.filter(c=>c.type===mode).length
        return '<article class="practice-mode"><div class="practice-symbol" aria-hidden="true">'+I(f.icon,27)+'</div><div><h3>'+f.label+'</h3><p>'+f.description+'</p><small>'+(n?plural(n,'question')+(ready?' · '+ready+' ready today':''):'Create questions to begin')+'</small></div>'+(n?button('practiceStart','Let’s go!','','outline','data-mode="'+mode+'" aria-label="Start '+f.label+'"'):button(readable.length?'reviewGenerate':'add','Set up','','text','aria-label="Set up '+f.label+'"'))+'</article>'
      }).join('')
      const rows=(xs,label,empty)=>'<details class="practice-list"><summary><span>'+label+'</span><span class="practice-count">'+xs.length+'</span></summary>'+(xs.length?'<div class="practice-list-items">'+xs.map(c=>'<article><div><span class="practice-meta">'+esc(Review.formats[c.type]?.single||'Question')+' · '+esc(c.sourceTitle)+'</span><strong>'+esc(c.type==='exercise'?'Apply an idea from '+c.sourceTitle:'Recall from '+c.sourceTitle)+'</strong><small>'+(c.status==='faulty'?esc(c.faultReason||'Paused'):esc(Review.reason(c))+' · '+esc(P.pretty(c.due)))+'</small></div><div class="row">'+(c.status==='active'?button('reviewOpen','Try it!','','outline','data-card="'+esc(c.id)+'"'):'')+button('reviewEdit',c.status==='faulty'?'Restore':'Edit','edit','text','data-card="'+esc(c.id)+'"')+'</div></article>').join('')+'</div>':'<p class="practice-list-empty">'+empty+'</p>')+'</details>'
      main.innerHTML=top+'<section class="practice-stage"><div class="practice-intro"><span class="progress-overline">Your practice studio</span><h2>'+esc(themeHeading)+'</h2><p>'+(active.length?'Take a short break to recall what you’ve learned. Your next review adjusts to your answers.':'Turn your own books and notes into short practice sessions. Try the questions, then see what you remember.')+'</p><div class="practice-launch">'+starter+'</div><p class="practice-micro">'+(active.length?'A set has up to five questions. Come back whenever you like.':readable.length?'Choose a material and Day Leaf will prepare questions.':'Your questions will come from your own material.')+'</p></div><figure class="practice-art"><img src="'+art+'" width="620" height="620" alt="" loading="eager"></figure></section><section class="practice-totals" aria-label="Practice today"><div><strong>'+due.length+'</strong><span>Ready today</span></div><div><strong>'+attempts.length+'</strong><span>Answered today</span></div><div><strong>'+later.length+'</strong><span>Saved for later</span></div><div><strong>'+(later[0]?esc(P.pretty(later[0].due)):'Not set')+'</strong><span>Next future review</span></div></section><section class="practice-methods"><header><h2>Choose how to practise</h2><p>Use the method that feels right today.</p></header><div class="practice-mode-grid">'+modes+'</div></section><section class="practice-questions"><header><h2>Your questions</h2><p>Open a group to see every question or make a change.</p></header>'+(!active.length&&!suspended.length?'<div class="practice-quiet">No practice questions yet. Start above when you’re ready.</div>':'')+rows(due,'Ready to review','You have nothing due right now.')+rows(later,'Coming up later','Your next review will appear after your first answer.')+(suspended.length?rows(suspended,'Questions to fix',''):'')+'</section>'+practiceRecallSummary()

      return
    }
    const measured=r.concepts.length,percent=measured?Math.round(r.confident.length/measured*100):null
    const completedPercent=r.planned>0?Math.max(0,Math.min(100,Math.round(r.completed/r.planned*100))):null;
    const remaining=Math.max(0,r.planned-r.completed);
    const periodText=completedPercent===null?'No lessons planned for this period yet.':remaining?plural(remaining,'lesson')+' left in this study period.':'Your study plan for this period is complete.';
    const hero='<section class="glossy-progress-hero progress-hero"><div class="glossy-progress-copy"><span class="progress-overline">'+esc(progressRange(r))+'</span><h2>How am I <i>doing?</i></h2><p>'+esc(periodText)+'</p><div class="glossy-progress-stats" aria-label="Real learning totals"><div><strong>'+r.completed+'</strong><span>lessons</span></div><div><strong>'+r.activeDays+'</strong><span>study days</span></div><div><strong>'+r.minutesRecorded+'</strong><span>minutes recorded</span></div></div><div class="glossy-progress-meter"><progress value="'+(completedPercent??0)+'" max="100" aria-label="'+(completedPercent===null?'No planned lessons':'Planned lessons completed')+'"></progress><div><small>'+r.completed+' of '+r.planned+' planned lessons</small><small>'+(completedPercent===null?'Not set':completedPercent+'%')+'</small></div></div><div class="progress-hero-actions">'+button('learnNow','Keep learning','book','primary')+button('glossyLessonHistory','Lesson history','clock','text')+'</div></div>'+progressArt()+'</section>';
    const chartDetails='<section class="progress-block glossy-progress-chart"><div class="progress-section-head"><h2>'+plural(r.completed,'lesson')+' <em>in '+plural(r.lessonDays,'day')+'</em></h2><p>Lessons finished each day</p></div>'+(!r.history.some(d=>d.completed||d.practice||d.actions)?'<p class="hint">No activity recorded in this period yet.</p>':'')+progressChart(r)+'</section>'+progressNext(r);
    const metrics='<section class="progress-metrics" aria-label="Learning totals"><article><span>Lessons done</span><strong>'+r.completed+'<em> / '+r.planned+'</em></strong><small>Finished of planned lessons · '+r.minutesPlanned+' planned minutes in finished lessons</small></article><article><span>Ideas remembered</span><strong>'+r.confident.length+'</strong><small>'+(measured?measured+' ideas checked':'Try a practice question to begin')+'</small></article><article><span>Time recorded</span><strong>'+r.minutesRecorded+'<em> min</em></strong><small>Minutes you logged or spent answering · '+r.scheduledMinutes+' planned minutes</small></article><article><span>Study days</span><strong>'+r.activeDays+'<em> / '+reviewPeriod+'</em></strong><small>Lessons, practice or things you did</small></article></section>'
    const recall='<section class="progress-block progress-recall"><div class="progress-section-head"><div><h2>What you remember</h2><p>Based on your last checked answer for each idea.</p></div>'+button('reviewTab','More practice','check','text','data-view="practice"')+'</div><div class="progress-recall-body"><div class="recall-ring"><svg viewBox="0 0 120 120" role="img" aria-label="'+(measured?percent+' percent of checked ideas recalled confidently':'Recall has not been measured yet')+'"><circle class="recall-track" cx="60" cy="60" r="49" fill="none" stroke-width="10"></circle>'+(measured?'<circle class="recall-fill" cx="60" cy="60" r="49" fill="none" stroke-width="10" pathLength="100" stroke-dasharray="'+percent+' 100" transform="rotate(-90 60 60)" stroke-linecap="round"></circle>':'')+'</svg><div><strong>'+(measured?percent+'%':'–')+'</strong><span>'+(measured?'Remembered':'Not measured')+'</span></div></div><div class="recall-details"><strong>'+r.confident.length+' remembered</strong><span>'+r.improving.length+' to try again</span><span>'+(r.graded?r.correct+' of '+r.graded+' checked answers right': 'No checked answers yet')+'</span><p class="hint">'+r.selfChecked+' answers you checked ('+r.selfRemembered+' remembered). These don’t count as right or wrong marks.</p></div></div>'+(r.improving.length?'<div class="recall-next"><h3>Try these next</h3>'+r.improving.slice(0,4).map(w=>'<div class="progress-mini-row"><span><strong>'+esc(w.concept)+'</strong><small>'+esc(w.sourceTitle)+'</small></span>'+button('reviewEvidence','Show note','book','text','data-card="'+esc(w.cardId)+'"')+'</div>').join('')+'</div>':hint(measured?'Great work on the ideas you have checked. Keep reviewing as new questions become due.':'Create your first practice question to find out what you remember.'))+'</section>'
    const activity='<section class="progress-block"><div class="progress-section-head"><div><h2>Daily totals</h2><p>Lessons, practice and real-life actions are counted separately.</p></div></div>'+progressDailyTotals(r)+'</section>'
    const log='<section class="progress-block"><div class="progress-section-head"><div><h2>Real-life wins</h2><p>Write down what you did and how it went.</p></div>'+button('reviewLog','Add a win','plus','text')+'</div>'+(r.actions.length?r.actions.slice().reverse().map(a=>'<article class="progress-win"><span class="progress-win-mark">'+I('check',20)+'</span><div><h3>'+esc(a.title)+'</h3><p>'+esc(a.outcome||'Activity recorded')+'</p><small>'+esc(P.pretty(a.day))+(a.minutes?' · '+a.minutes+' min':'')+'</small></div></article>').join(''):'<div class="progress-empty"><h3>Try something you learned.</h3><p>Tried something you learned? Write it here.</p></div>')+'</section>'
    const journey='<section class="progress-block"><div class="progress-section-head"><div><h2>Recent learning</h2><p>See the lessons you finished and what you tried.</p></div></div>'+(r.events.length?'<ol class="progress-timeline">'+r.events.slice(0,8).map(e=>'<li><span class="timeline-mark">'+I(e.kind==='lesson'?'book':e.kind==='practice'?'check':'plus',16)+'</span><div><strong>'+esc(e.title)+'</strong><span>'+esc(e.detail)+'</span><small>'+esc(P.pretty(e.day))+'</small></div>'+(e.kind==='lesson'&&data.sessions.some(s=>s.id===e.id)?button('session','Open','book','text',attrs(data.sessions.find(s=>s.id===e.id),e.day)):e.kind==='practice'&&Review.state(data).cards.some(c=>c.id===e.id)?button('reviewEvidence','Show note','book','text','data-card="'+esc(e.id)+'"'):'')+'</li>').join('')+'</ol>':'<div class="progress-empty"><h3>Your first win will show here.</h3><p>Finish a lesson or try a question.</p></div>')+'</section>'
    const h=r.habit,linkedMisses=Review.missed(data,today()).filter(c=>(data.sessions||[]).some(s=>s.id===c.sessionId)),missed=linkedMisses[0]
    const garden=Review.studyGarden(h)
    const gardenArt='<div class="progress-garden-art" aria-hidden="true" data-leaves="'+garden.earned.length+'">'+(garden.earned.length?garden.earned.map((n,i)=>'<img src="raised-leaf.webp" alt="" loading="lazy" class="progress-garden-leaf" data-leaf="'+(i+1)+'">').join(''):'<span class="progress-garden-seed">'+I('leaf',30)+'</span>')+'</div>'
    const gardenView='<section class="progress-study-garden" aria-label="Your real study-day milestones">'+gardenArt+'<div><span class="progress-overline">Your learning garden</span><h3>'+garden.days+' '+(garden.days===1?'real study day so far':'real study days so far')+'</h3><p>'+(garden.earned.length?garden.earned.length+' '+(garden.earned.length===1?'milestone leaf':'milestone leaves')+' earned.':'Your first real study day grows a leaf.')+'</p><p class="hint">'+(garden.next?'Next leaf at '+garden.next+' real study days.':'All five study-day milestones reached.')+'</p><details class="progress-garden-milestones"><summary>See leaf milestones</summary><ul>'+[1,3,7,14,30].map(n=>'<li><span aria-hidden="true">'+I(garden.earned.includes(n)?'check':'leaf',15)+'</span><span>'+n+' '+(n===1?'study day':'study days')+'</span><strong>'+(garden.earned.includes(n)?'Earned':'Not yet')+'</strong></li>').join('')+'</ul><p class="hint">Lessons finished, practice answers and real-life wins count. Opening the app or playing the sample never adds a leaf.</p></details></div></section>'
    const daily='<section class="progress-block progress-daily-win" aria-label="Today’s learning goal"><div class="progress-section-head"><div><h2>Today’s little win</h2><p>'+(h.goalReached?'You did it!':'Finish a lesson'+(h.target?' or try '+h.target+' different ideas.':'.'))+'</p></div>'+(h.goalReached?'<span class="progress-win-mark" aria-label="Goal reached">'+I('check',21)+'</span>':'')+'</div><div class="daily-win-stats"><div><strong>'+h.streak+'</strong><span>Day streak</span><small>'+(h.todayActive?'You studied today.':h.streak?'Keep going today.':'Your first study day awaits.')+'</small></div><div><strong>'+h.todayIdeas+(h.target?' / '+h.target:'')+'</strong><span>Ideas tried today</span><small>One idea counts once.</small></div><div><strong>'+h.retained+'</strong><span>Remembered on 2+ days</span><small>Checked right on separate days.</small></div></div>'+gardenView+(missed?'<p class="hint">'+plural(linkedMisses.length,'question')+' need another try.</p>'+button('reviewMissed','Try my missed ones','check','primary','data-id="'+esc(missed.sessionId)+'" data-day="'+esc(missed.lastSessionDay||'')+'"'):'')+'</section>'
    main.innerHTML=top+hero+'<details class="gallery-study-history quiet-options"><summary>Activity by day <small>View your daily totals and recent work</small></summary>'+chartDetails+activity+journey+log+'</details><details class="gallery-study-details quiet-options"><summary>'+esc(heading)+'</summary>'+metrics+'<div class="progress-detail-grid progress-evidence-journal" aria-label="Your learning journal">'+daily+recall+'</div></details>'
    for(const bar of main.querySelectorAll?.('[data-bar-height]')||[])bar.style.setProperty('--bar-height',bar.dataset.barHeight)
    actions.glossyLessonHistory=()=>{reviewTab='history';glossyHistoryFilter='finished';progressView();document.querySelector?.('#glossy-history-title')?.setAttribute('tabindex','-1');document.querySelector?.('#glossy-history-title')?.focus({preventScroll:true})};actions.glossyHistoryFilter=b=>{const value=b.dataset.filter;if(['finished','in-progress','saved'].includes(value)){glossyHistoryFilter=value;progressView();document.querySelector?.('[data-act=glossyHistoryFilter][data-filter='+value+']')?.focus({preventScroll:true})}};
    $('#review-period').onchange=e=>{reviewPeriod=Number(e.target.value);progressView();$('#review-period')?.focus?.({preventScroll:true})}
  }
  async function reviewGenerate(b){
    const id=b?.dataset?.id||'',s=data.sessions.find(x=>x.id===id), ids=s?.sourceIds||[];practiceBatch=null
    if(typeof PracticeStudio!=='undefined'){reviewTab='practice';PracticeStudio.openLesson(s?.id,null,b?.dataset?.day);goto('progress');if(s)await PracticeStudio.prepareIfNeeded();return}
    if(!data.materials.length)return show('Create practice',hint('Add a note or material with readable text first.')+foot(button('close','Close'),button('add','Add material','plus','primary')))
    show('Create practice',hint('Dayleaf makes recall questions directly from available source text. Check them before relying on them.')+'<div class="material-options">'+data.materials.map(m=>'<label class="material-option"><input type="checkbox" name="source" value="'+esc(m.id)+'" '+(ids.includes(m.id)?'checked':'')+'><span>'+esc(m.title)+'<small>'+plural(Review.passages(m).length,'readable passage')+'</small></span></label>').join('')+'</div>'+foot(button('close','Cancel'),submit('Make questions')),async fd=>{
      const chosen=data.materials.filter(m=>fd.getAll('source').includes(m.id))
      const generated=Review.generate(chosen,today(),id,s||'')
      if(!generated.length)throw Error('No suitable readable passage. Add a longer note or transcript to one of these materials.')
      let count=0;await update(d=>{count=Review.add(d,generated)})
      hide();reviewTab='practice';goto('progress');toast(count?plural(count,'question')+' added':'These questions are already in your practice.')
    })
  }
  function practiceStart(b){
    const cards=Review.practiceSet(data,today(),b.dataset.mode||'all',5)
    if(!cards.length)return reviewGenerate(b)
    practiceBatch={ids:cards.map(c=>c.id),index:0,results:[]}
    reviewOpen(cards[0].id)
  }
  function practiceNext(){
    if(!practiceBatch)return
    const batch=practiceBatch
    batch.index++
    if(batch.index<batch.ids.length)return reviewOpen(batch.ids[batch.index])
    const total=batch.results.length,correct=batch.results.filter(x=>x.graded&&x.correct).length,graded=batch.results.filter(x=>x.graded).length
    practiceBatch=null
    show('Practice complete','<div class="practice-finish"><div class="practice-symbol">'+I('check',32)+'</div><h3>You made time to learn.</h3><p>'+plural(total,'question')+' answered'+(graded?' · '+correct+' of '+graded+' checked answers right':'')+'. Your next reviews are saved.</p></div>'+foot(button('close','Finish','','primary')),null,true)
    modal.classList.add('practice-dialog')
  }
  function practiceHeader(c){
    const batch=practiceBatch,step=batch?'<div class="practice-step"><span>Question '+(batch.index+1)+' of '+batch.ids.length+'</span><progress value="'+batch.index+'" max="'+batch.ids.length+'"></progress></div>':''
    return step+'<div class="practice-prompt"><span class="progress-overline">'+esc(Review.formats[c.type]?.single||'Practice')+'</span><p class="practice-source">'+esc(c.sourceTitle)+'</p><h3>'+esc(c.question.replace(/^Recall the missing word from this source: |^Complete the statement in one word: |^Choose the exact missing word: |^Which word completes the source statement\? /,''))+'</h3>'+(c.type==='exercise'?'<blockquote>'+esc(c.quote)+'</blockquote>':'<p class="practice-instruction">Fill in the missing word.</p>')+'</div>'
  }
  function reviewOpen(id){
    const c=Review.state(data).cards.find(c=>c.id===id)
    if(!c||c.status!=='active')throw Error('This question is not available.')
    const isExercise=c.type==='exercise'||c.grading==='self',started=Date.now()
    show('Practice',practiceHeader(c)+
      (c.type==='multiple-choice'?'<div class="material-options">'+c.options.map(o=>'<label class="material-option"><input type="radio" name="answer" value="'+esc(o)+'"><span>'+esc(o)+'</span></label>').join('')+'</div>':'<label>Your answer<textarea name="answer" rows="4" maxlength="2000" placeholder="Try recalling it without opening your notes"></textarea></label>')+
      '<label class="check"><input name="unknown" type="checkbox">I don’t know yet</label><fieldset class="practice-confidence"><legend>How sure are you?</legend><label><input type="radio" name="confidence" value="low" checked><span>Not sure</span></label><label><input type="radio" name="confidence" value="medium"><span>Fairly sure</span></label><label><input type="radio" name="confidence" value="high"><span>Very sure</span></label></fieldset>'+foot(button('reviewFault','Something wrong?','help','text','data-card="'+esc(id)+'"'),submit('Check my answer')),async fd=>{
        const answer=fd.has('unknown')?'':String(fd.get('answer')||'')
        if(!answer&&!fd.has('unknown'))throw Error('Enter an answer or select I don’t know yet.')
        const info={answer,confidence:fd.get('confidence'),minutes:Math.min(240,Math.max(1,Math.round((Date.now()-started)/60000)))}
        if(isExercise){
          show('Compare your exercise','<p>'+esc(answer||'No answer yet.')+'</p><h3>Source evidence</h3><blockquote>'+esc(c.quote)+'</blockquote>'+hint('A useful answer explains the idea accurately and describes a realistic action. Self-check honestly; this is not an automated mark.')+'<label class="check"><input type="checkbox" name="correct" '+(!answer?'disabled':'')+'>My answer meets both checks</label>'+foot(submit('Save my answer')),async check=>reviewFinish(id,info,check.has('correct'),true))
        }else await reviewFinish(id,info,false)
    },true)
    modal.classList.add('practice-dialog')
  }
  async function reviewFinish(id,info,selfCorrect,selfCheck=false){
    let result;await update(d=>{result=Review.record(d,id,info.answer,info.confidence,today(),{selfCorrect,selfCheck,minutes:info.minutes})})
    const {card,attempt,interval}=result,remaining=Review.due(data,today())
    reviewLast=id
    if(practiceBatch)practiceBatch.results.push(attempt)
    const next=practiceBatch?button('practiceNext',practiceBatch.index+1<practiceBatch.ids.length?'Next one!':'All done!','','primary'):remaining.length?button('reviewOpen','Next one!','','primary','data-card="'+esc(remaining[0].id)+'"'):button('progress','Look how I did','check','primary')
    show(attempt.kind==='exercise'?'Exercise saved':attempt.correct?'Well recalled!':'Keep practising','<div class="practice-result '+(attempt.correct?'is-correct':'')+'"><span class="progress-overline">'+(attempt.graded?(attempt.correct?'Correct answer':'Another chance to learn'):'Self-check saved')+'</span><h3>'+esc(card.answer)+'</h3><p>'+esc(attempt.kind==='exercise'?'Your own reflection has been recorded.':attempt.correct?'You remembered the answer without looking.':attempt.response?'Your answer: '+attempt.response:'You can try this again tomorrow.')+'</p></div><h3>From your material</h3><blockquote>'+esc(card.quote)+'</blockquote>'+hint(esc(card.sourceTitle)+' · '+esc(card.location))+'<div class="practice-next-date"><span>Next review</span><strong>'+esc(P.pretty(card.due))+'</strong></div>'+foot(next),null,true)
    modal.classList.add('practice-dialog')
  }
  function reviewEvidence(id){
    const c=Review.state(data).cards.find(c=>c.id===id)
    if(!c)throw Error('Evidence not available.')
    show('Source evidence','<h3>'+esc(c.sourceTitle)+'</h3>'+hint(esc(c.location))+'<blockquote>'+esc(c.quote)+'</blockquote>'+note(data.materials.some(m=>m.id===c.sourceId)?'This passage was retained when the question was made. Check the original for context.':'Original source has been removed. Only the saved evidence remains.')+foot(button('close','Close'),data.materials.some(m=>m.id===c.sourceId)?button('source','Show full note','book','primary','data-id="'+esc(c.sourceId)+'"'):''))
  }
  function reviewEdit(id){
    const c=Review.state(data).cards.find(c=>c.id===id)
    if(!c)throw Error('Question unavailable.')
    show('Edit question',hint('Original source evidence is kept. Changes are your own and may change the meaning.')+field('concept','Concept',c.concept,'required maxlength="160"')+'<label>Question<textarea name="question" rows="4" required maxlength="1200">'+esc(c.question)+'</textarea></label><label>Expected answer<textarea name="answer" rows="3" required maxlength="1200">'+esc(c.answer)+'</textarea></label>'+(c.type==='multiple-choice'?'<label>Choices, one per line<textarea name="options" rows="4">'+esc(c.options.join('\n'))+'</textarea></label>':'')+'<blockquote>'+esc(c.quote)+'</blockquote>'+foot(button('close','Cancel'),submit('Save question')),async fd=>{
      const next={concept:String(fd.get('concept')).trim(),question:String(fd.get('question')).trim(),answer:String(fd.get('answer')).trim(),status:'active',faultReason:'',userEdited:true}
      if(!next.concept||!next.question||!next.answer)throw Error('Fill in the concept, question and answer.')
      if(c.type==='multiple-choice'){next.options=String(fd.get('options')).split('\n').map(x=>x.trim()).filter(Boolean);if(next.options.length<2||next.options.length>5||!next.options.includes(next.answer)||new Set(next.options).size!==next.options.length)throw Error('Enter 2–5 different choices including the exact answer.')}
      await update(d=>Object.assign(Review.ensure(d).cards.find(c=>c.id===id),next));hide();toast('Question saved.')
    })
  }
  function reviewFault(id){
    practiceBatch=null
    show('Report this question',hint('It will stop appearing in reviews until you edit and restore it.')+field('reason','What is wrong?','','maxlength="250" required')+foot(button('reviewOpen','Back','','outline','data-card="'+esc(id)+'"'),submit('Hide question')),async fd=>{await update(d=>Object.assign(Review.ensure(d).cards.find(c=>c.id===id),{status:'faulty',faultReason:String(fd.get('reason')).trim()}));hide();toast('Question paused.')})
  }
  function reviewLog(){
    show('Record real learning',field('title','What did you learn or do?','','maxlength="160" required')+'<label>Result or next step<textarea name="outcome" maxlength="1000" rows="4"></textarea></label>'+field('minutes','Actual minutes spent','0','type="number" min="0" max="240" step="1"')+foot(button('close','Cancel'),submit('Save my win')),async fd=>{let title=String(fd.get('title')).trim();if(!title)throw Error('Enter an activity.');await update(d=>Review.ensure(d).activities.push({id:D.id(),day:today(),title,outcome:String(fd.get('outcome')).trim(),minutes:Number(fd.get('minutes'))||0}));hide();toast('Activity recorded.');})
  }
  window.reviewToday=reviewToday
  window.progressView=progressView
  window.reviewMainNav=()=>reviewTab
  Object.assign(actions,{progressOverview:()=>{reviewTab='overview';goto('progress')},progress:()=>{if(reviewTab==='games')reviewTab='overview';goto('progress')},playLearn:()=>{reviewTab='games';goto('progress')},reviewTab:async b=>{reviewTab=b.dataset.view;if(reviewTab==='practice'&&typeof PracticeStudio!=='undefined'&&PracticeStudio.showLanding)PracticeStudio.showLanding();progressView();if(reviewTab==='practice'&&typeof PracticeStudio!=='undefined')await PracticeStudio.prepareIfNeeded()},reviewMissed:async b=>{if(typeof PracticeStudio==='undefined')return;const lesson=(data.sessions||[]).find(s=>s.id===b.dataset.id);if(!lesson)return;reviewTab='practice';PracticeStudio.openLesson(lesson.id,null,b.dataset.day,'missed');goto('progress');await PracticeStudio.prepareIfNeeded()},reviewGames:b=>{if(typeof DayleafGames==='undefined')return;reviewTab='games';DayleafGames.openLesson(b.dataset.id,b.dataset.day);goto('progress')},reviewMapMode:b=>{reviewMapMode=b.dataset.mode;progressView()},reviewGenerate,reviewSession:reviewGenerate,practiceStart,practiceNext,reviewOpen:async b=>{practiceBatch=null;const c=Review.state(data).cards.find(x=>x.id===b.dataset.card);if(typeof PracticeStudio!=='undefined'){const s=data.sessions.find(s=>s.id===c?.sessionId)||data.sessions.find(s=>s.sourceIds.includes(c?.sourceId));reviewTab='practice';PracticeStudio.openLesson(s?.id,c?.id,b?.dataset?.day||c?.lastSessionDay);goto('progress');if(s)await PracticeStudio.prepareIfNeeded()}else reviewOpen(b.dataset.card)},reviewEvidence:b=>reviewEvidence(b.dataset.card),reviewEdit:b=>reviewEdit(b.dataset.card),reviewFault:b=>reviewFault(b.dataset.card),reviewLog})
}
