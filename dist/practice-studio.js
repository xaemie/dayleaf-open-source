'use strict'
/* An actual first lesson and its questions, not fabricated progress. The sample stays separate. */
const PracticeStudio=(()=>{
  const R=typeof Review!=='undefined'?Review:require('./review.js')
  const notes=[
    'A bakery can make six cakes on Friday. Five orders are paid and one is held until noon.',
    'A rush order arrives at 11 a.m. The buyer asks to pay now. If a held order expires without payment, the bakery can offer that place to someone else.'
  ];
  const sampleLesson={id:'practice-sample',title:'A full bakery on Friday',minutes:2,sourceIds:[],demo:true};
  const common={sourceId:'sample-bakery',sourceTitle:'Friday cake orders',sessionId:sampleLesson.id,location:'Sample lesson · two notes',quote:notes.join(' '),generation:2,status:'active',step:0,concept:'Capacity and reservations'};
  const sampleCards=[
    {...common,id:'sample-decision',type:'multiple-choice',question:'At 11 a.m., a new buyer offers to pay for a cake. What should the baker do?',answer:'Wait until noon before promising the last place.',options:['Accept the money and promise the cake now.','Wait until noon before promising the last place.','Cancel the unpaid reservation immediately.'],explanation:'All six places are taken or held at 11 a.m. Check at noon. Offer the place only if the hold expires without payment.',grading:'exact'},
    {...common,id:'sample-why',type:'flashcard',question:'Why is a held order different from a free place?',answer:'A held place is reserved until the agreed time. It is not free to sell before then.',explanation:'Five paid orders and one held place use all six places. The hold ends at noon if no payment arrives.',grading:'self'},
    {...common,id:'sample-number',type:'short-answer',question:'How many places are free to promise at 11 a.m.? Enter a number.',answer:'0',explanation:'Six places less five paid orders and one held place equals zero.',grading:'exact'},
    {...common,id:'sample-action',type:'exercise',question:'Write one friendly message the baker could send to the rush buyer at 11 a.m.',answer:'I’ll check whether our last place opens at noon and let you know before accepting payment.',explanation:'A helpful message gives a time to check back and avoids promising a place that is still held.',grading:'self',context:notes.join(' ')}
  ];
  const sample=()=>({lesson:{...sampleLesson},notes:[...notes],cards:sampleCards.map(c=>({...c,options:[...(c.options||[])]}))});
  function lessonCards(d,id,mode='all'){
    return R.activeCards(d).filter(c=>c.sessionId===id&&!R.legacyQuestion(c)&&(mode==='all'||c.type===mode))
  }
  function choose(d,id,mode,day,preferred,routine='smart'){
    const cards=lessonCards(d,id,mode),due=cards.filter(c=>c.due<=day),misses=new Set(R.missed(d,day,id).map(c=>c.id))
    const pool=routine==='missed'?cards.filter(c=>misses.has(c.id)):routine==='due'?due:due.length?due:cards
    const sorted=R.adaptiveCards(d,pool,day);
    const preferredCard=(routine==='smart'?cards:pool).find(c=>c.id===preferred);
    if(preferredCard){const idx=sorted.findIndex(c=>c.id===preferred);if(idx>=0)sorted.splice(idx,1);sorted.unshift(preferredCard)}
    // Avoid repeating the same evidence in the same sitting if other ideas are available.
    const used=new Set(),first=[],repeats=[];
    for(const c of sorted){const key=c.sourceId+'|'+c.quote;if(used.has(key))repeats.push(c);else{used.add(key);first.push(c)}}
    return (mode==='all'&&routine==='smart'?first:[...first,...repeats]).slice(0,5)
  }
  const isMatch=(response,answer)=>R.matches(response,answer);
  if(typeof document==='undefined')return {sample,lessonCards,choose,isMatch}
  let selected=null,mode='all',group=null,topHTML='',phase='question',answer='',confidence='medium',result=null,started=0,completed=[],activeIndex=0,chosenDay=null,flagging=false,notice='',saving=false,routine='smart',landing=false;
  const allLessons=()=>data.sessions||[];
  const lesson=()=>selected===sampleLesson.id?sampleLesson:allLessons().find(s=>s.id===selected);
  const demo=()=>selected===sampleLesson.id;
  const theme=()=>DayleafThemes.resolve(data.profile);
  const formatName=t=>R.formats[t]?.single||'Question';
  const current=()=>group?.[activeIndex];
  const sourceMaterials=s=>(data.materials||[]).filter(m=>s?.sourceIds?.includes(m.id));
  const art=()=>phase==='complete'?'green/grow.png':current()?.type==='flashcard'?'green/read.png':'green/paint.png';
  const gameLink=()=>typeof DayleafGames!=='undefined'?button('reviewGames','Show me games!','sparkle','outline','aria-label="Show me games from this lesson" data-id="'+esc(demo()?'games-sample':selected)+'" data-day="'+esc(chosenDay||'')+'"'):'';
  function showLanding(){landing=true}
  function start(id,filter='all',preferred,day,kind='smart'){
    landing=false;
    const previous=selected===id?chosenDay:null;selected=id;const days=R.occurrences(lesson());let next;try{next=nextDate(lesson())}catch(_){}chosenDay=[day,previous,next,days[0]].find(d=>days.includes(d))||null;notice='';flagging=false;mode=filter;routine=['smart','missed','due'].includes(kind)?kind:'smart';activeIndex=0;phase='question';answer='';confidence='medium';result=null;completed=[];started=Date.now();
    group=demo()?sample().cards.filter(c=>mode==='all'||c.type===mode):choose(data,id,mode,today(),preferred,routine);
  }
  function openLesson(id,preferred,day,kind='smart'){start(id&&allLessons().some(s=>s.id===id)?id:(allLessons()[0]?.id||sampleLesson.id),'all',preferred,day,kind)}
  function retryRound(){
    const weak=completed.filter(x=>!x.correct||x.confidence==='low').map(x=>group.find(c=>c.id===x.cardId)).filter(Boolean)
    const active=demo()?weak:weak.filter(c=>lessonCards(data,selected,'all').some(a=>a.id===c.id))
    if(!active.length)return
    start(selected,mode,null,chosenDay,'missed');group=active;notice=plural(active.length,'tricky question')+' to try again.';redraw();moveFocus()
  }
  function resetQuestion(){flagging=false;notice='';phase='question';answer='';confidence='medium';result=null;started=Date.now()}
  const controls=(a,label,extra='')=>button(a,label,'','text',extra)
  const displayMode=()=>mode==='all'?'A bit of everything':R.formats[mode]?.label||'A bit of everything'
  const fmt=(c)=>c?.type==='multiple-choice'?'Pick the answer.':c?.type==='flashcard'?'Think of your answer. Then flip it!':c?.type==='exercise'?'What would you do?':'Give it a go!';
  const confidencePicker=()=>'<div class="ps-confidence"><span>How sure are you?</span>'+['low|Low','medium|Medium','high|High'].map(v=>{const [k,n]=v.split('|');return button('psConfidence',n,'','ps-confidence-choice '+(confidence===k?'active':''),'data-confidence="'+k+'" aria-pressed="'+(confidence===k)+'"')}).join('')+'</div>';
  const notesPanel=()=>demo()?'<details class="ps-notes" open><summary>Read the two lesson notes</summary>'+notes.map(n=>'<p>'+esc(n)+'</p>').join('')+'</details>':'';
  const lessonLink=()=>demo()?'<p class="ps-sample-mini">Read the two original notes in the question card.</p>':button('session','My lesson','book','outline',attrs(lesson(),chosenDay||nextDate(lesson())));
  function sourcePanel(c){
    return '<details class="ps-reference"><summary>Show the note</summary><p>'+esc(c.sourceTitle)+' · '+esc(c.location)+'</p><blockquote>'+esc(c.quote)+'</blockquote>'+(!demo()&&data.materials.some(m=>m.id===c.sourceId)?button('source','Show my notes','book','text','data-id="'+esc(c.sourceId)+'"'):'')+'</details>'
  }
  function answerContent(c){
    if(phase==='feedback'){
      const positive=result.correct,headline=result.graded?(positive?'Well recalled':'Let’s look at it again.'):(positive?'Look at you!':'A little more practice.');
      return '<section class="ps-result '+(positive?'right':'retry')+'" aria-live="polite"><div class="ps-result-title"><span>'+I(positive?'check':'book',23)+'</span><h3 tabindex="-1">'+headline+'</h3></div><p class="ps-answer-label">A good answer</p><strong>'+esc(c.answer)+'</strong>'+(c.explanation?'<p>'+esc(c.explanation)+'</p>':'<p>Check the note below.</p>')+(answer?'<p class="ps-your-answer">Your answer: '+esc(answer)+'</p>':'')+sourcePanel(c)+(result.early&&!demo()?'<p class="ps-review-explanation">Extra practice! Your next review date stays based on separate study days.</p>':'')+'</section><div class="ps-controls">'+(demo()?'<span>Example only · no personal progress saved</span>':'<span>Try again on: <b>'+esc(P.pretty(result.due))+'</b></span>')+button('psNext',activeIndex+1<group.length?'Next one!':'How did I do?','check','primary')+'</div>'
    }
    if(phase==='reveal'){
      return '<section class="ps-result ps-reveal" aria-live="polite"><h3 tabindex="-1">Let’s compare</h3><span class="ps-answer-label">A good answer</span><strong>'+esc(c.answer)+'</strong>'+(c.explanation?'<p>'+esc(c.explanation)+'</p>':'')+(answer?'<p class="ps-your-answer">Your answer: '+esc(answer)+'</p>':'')+sourcePanel(c)+'</section><div class="ps-controls"><span>Did you get it?</span><div>'+button('psSelf','Not yet','','outline','data-correct="false"')+button('psSelf',c.type==='exercise'?'My idea fits!':'I got it!','check','primary','data-correct="true"')+'</div></div>'
    }
    if(c.type==='flashcard'){
      return '<div class="ps-flashcue"><div class="ps-card-stack" aria-hidden="true"><span></span><span></span><span>'+I('book',29)+'</span></div>'+button('psReveal','Reveal answer','book','primary','aria-label="Reveal answer"')+'</div>'
    }
    if(c.type==='multiple-choice'){
      return '<div class="ps-options" role="group" aria-label="Choose an answer">'+c.options.map((o,i)=>button('psChoose','<span class="ps-option-letter">'+String.fromCharCode(65+i)+'</span><span>'+esc(o)+'</span><span class="ps-option-mark">'+(answer===o?I('check',18):'')+'</span>','','ps-option '+(answer===o?'selected':''),'data-answer="'+esc(o)+'" aria-pressed="'+(answer===o)+'"')).join('')+'</div>'+confidencePicker()+'<div class="ps-controls">'+button('psUnknown','I’m not sure','','text')+button('psCheck','Check answer','check','primary',answer?'':'disabled')+'</div>'
    }
    return '<label class="ps-entry-label" for="ps-response">'+(c.type==='exercise'?'Your idea':'Your answer')+'</label><textarea id="ps-response" rows="'+(c.type==='exercise'?4:2)+'" maxlength="2000" placeholder="'+(c.type==='exercise'?'What would you do?':'Enter your answer…')+'">'+esc(answer)+'</textarea>'+confidencePicker()+'<div class="ps-controls">'+button('psUnknown','I’m not sure','','text')+button('psCheck',c.type==='exercise'||c.grading==='self'?'Show the answer':'Check answer','check','primary')+'</div>'
  }
  function overview(){
    const s=lesson(),n=completed.length,graded=completed.filter(x=>x.graded),correct=graded.filter(x=>x.correct).length,self=completed.filter(x=>!x.graded),need=completed.filter(x=>!x.correct||x.confidence==='low').length;
    return '<article class="ps-sheet ps-summary"><span class="ps-label">'+(demo()?'Practice results · Example done':'Practice results · Lesson practice done')+'</span><h2 tabindex="-1">'+(graded.length?'You got '+correct+' <i>out of '+graded.length+'.</i>':'Practice <i>results.</i>')+'</h2><p>'+esc(s.title)+'</p><div class="ps-summary-mark">'+I('check',48)+'</div><div class="ps-score-row"><div><strong>'+n+'</strong><span>Questions done</span></div><div><strong>'+(graded.length?correct+' / '+graded.length:'—')+'</strong><span>'+(graded.length?'Right answers':'You checked yourself')+'</span></div><div><strong>'+need+'</strong><span>Try again later</span></div></div>'+(self.length?'<p>'+plural(self.length,'answer')+' checked by you. They are not marks.</p>':'')+'<section class="ps-summary-items">'+completed.map((x,i)=>'<div><span>'+I(x.correct?'check':'book',18)+'</span><p>'+esc(group.find(c=>c.id===x.cardId)?.question||'Practice question')+'</p><strong>'+esc(x.correct&&x.confidence!=='low'?'Remembered':'Review again')+'</strong></div>').join('')+'</section><div class="ps-controls">'+(need?button('psRetryMissed','Try the tricky ones!','check','primary','aria-label="Try the tricky ones, retry missed questions"'):'')+button('psRestart','Let’s go again!','book','outline')+gameLink()+(demo()?button('new','Make my lesson','plus',need?'outline':'primary'):button('reviewTab','Look how I did','progress',need?'outline':'primary','aria-label="Look how I did, see progress" data-view="overview"'))+'</div></article>'
  }
  function sheet(){
    const s=lesson(),c=current();
    if(phase==='complete')return overview();
    if(!c&&!demo()&&routine!=='smart'&&lessonCards(data,s.id,'all').length){return '<article class="ps-sheet ps-empty"><span class="ps-label">'+(routine==='missed'?'My misses':'Due today')+'</span><h2>'+(routine==='missed'?'No missed questions here!':'You’re caught up!')+'</h2><p>'+(routine==='missed'?'Nothing to retry in this question style.':'Nothing is due in this question style. You can still practise.')+'</p>'+button('psSmart','Smart practice','sparkle','primary')+'</article>'}
    if(!c){const mats=sourceMaterials(s),readable=mats.some(m=>R.passages(m).length),focus=R.evidenceFor(mats,s),matched=!!focus.evidence.length
      return '<article class="ps-sheet ps-empty"><span class="ps-label">Lesson practice</span><h2>'+(readable&&!matched?'We need a note first':'Ready for a brain workout?')+'</h2><p>'+(readable&&!matched?'Your notes have text but nothing about <strong>'+esc(focus.scope.basis||s.title)+'</strong>. Change the lesson topic or add a matching note.':'Make questions from <strong>'+esc(s.title)+'</strong>. Each question uses your lesson notes.')+'</p><figure><img src="'+esc(art())+'" alt="" loading="lazy"></figure>'+(matched?button('psPrepare','Make my questions','check','primary'):button('session','Add notes to my lesson','book','primary',attrs(s,chosenDay||nextDate(s))))+'<p class="ps-note">'+(matched?'You will see the note after you answer.':readable?'We only ask about your lesson.':'Add a note or written words from an audio or video.')+'</p></article>'}
    const prompt=c.type==='exercise'?'<div class="ps-case">'+esc(c.context||'Think of a real example before checking the source.')+'</div>':'';const intro=demo()&&activeIndex===0&&phase==='question'?'<details class="ps-inline-notes"><summary>Quick read before we play</summary>'+notes.map(n=>'<p>'+esc(n)+'</p>').join('')+'</details>':'';
    return '<article class="ps-sheet '+(c.type==='flashcard'?'ps-flashcard':'')+'" data-phase="'+phase+'"><div class="ps-question-top"><span class="ps-label">'+esc(formatName(c.type))+'</span><span class="ps-position">Question '+(activeIndex+1)+' of '+group.length+'</span>'+(!demo()&&phase==='question'?button('psFlag','Something wrong?','','text','aria-label="Something wrong? Report question" aria-expanded="'+flagging+'"'):'')+'</div><div class="ps-steps" role="progressbar" aria-valuemin="0" aria-valuemax="'+group.length+'" aria-valuenow="'+completed.length+'" aria-label="Questions done">'+group.map((_,i)=>'<span class="'+(i<completed.length?'finished':i===activeIndex?'current':'')+'"></span>').join('')+'</div>'+intro+'<div class="ps-question" tabindex="-1"><h2>'+esc(c.question)+'</h2>'+prompt+(phase==='question'?'<p>'+esc(fmt(c))+'</p>':'')+'</div>'+(flagging?'<div class="ps-report"><label for="ps-reason">What is wrong?</label><textarea id="ps-reason" maxlength="250" rows="2"></textarea>'+button('psFlag','Cancel','','text')+button('psPause','Hide this question','','outline','aria-label="Hide this question from practice"')+'</div>':'')+answerContent(c)+'</article>'
  }
  function landingView(){
    const real=allLessons(),ordered=real.slice().sort((a,b)=>lessonCards(data,b.id).filter(c=>c.due<=today()).length-lessonCards(data,a.id).filter(c=>c.due<=today()).length),ready=ordered.find(s=>lessonCards(data,s.id).length>0)||ordered[0]||sampleLesson;
    // Preview the same smart set Start practice opens, not the total number of
    // stored cards. Stale material is refreshed on entry, so do not predict a count.
    const day=today(),preview=s=>{
      const cards=lessonCards(data,s.id),due=cards.some(c=>c.due<=day),refresh=R.needsLessonRefresh(data,s,day);
      return {cards,due,refresh,count:refresh?null:choose(data,s.id,'all',day).length}
    },round=ready.demo?{cards:sampleCards,count:sampleCards.length}:preview(ready);
    const count=round.count;
    const roundLabel=p=>p.refresh?(p.cards.length?'Update questions from your lesson notes':'Make practice questions'):p.count?plural(p.count,'question')+(p.due?' in this round':' for extra practice'):'Make practice questions';
    const sub=ready.demo?'Example only · personal progress is not saved · '+plural(count,'question'):roundLabel(round);
    const list=ordered.map(s=>{const p=preview(s);return '<div class="gallery-practice-row"><span aria-hidden="true">'+I('book',20)+'</span><div><strong>'+esc(s.title)+'</strong><small>'+esc(roundLabel(p))+'</small></div>'+button('psOpenLanding','Open','right','text','data-id="'+esc(s.id)+'" aria-label="Open practice for '+esc(s.title)+'"')+'</div>'}).join('');
    const attempts=R.state(data).attempts.slice().reverse().slice(0,10),history=attempts.map(a=>{const c=R.state(data).cards.find(c=>c.id===a.cardId);return '<div class="gallery-practice-row"><span aria-hidden="true">'+I(a.correct?'check':'book',20)+'</span><div><strong>'+esc(c?.concept||a.concept||'Practice question')+'</strong><small>'+esc(P.pretty(a.day))+' · '+(a.graded?(a.correct?'Right answer':'Try again'):'Self-checked')+'</small></div>'+(c?button('reviewEvidence','Show note','book','text','data-card="'+esc(c.id)+'"'):'')+'</div>'}).join('');
    return '<section class="gallery-practice-landing"><div class="gallery-practice-ready"><span class="progress-overline">'+(ready.demo?'Try an example':round.refresh&&round.cards.length?'Update practice':count?(round.due?'Ready for review':'Extra practice'):'Your next lesson')+'</span><h2>'+esc(ready.title)+'</h2><p>'+esc(sub)+'</p>'+button('psOpenLanding',ready.demo?'Try the example':round.refresh&&round.cards.length?'Update and practise':count?'Start practice':'Make questions','leaf','primary','data-id="'+esc(ready.id)+'"')+'<img src="'+esc(art())+'" width="240" height="240" alt="" class="gallery-practice-cutout"></div><div class="gallery-practice-sets"><h2>Your practice sets</h2>'+list+(real.length?'':'<p class="hint">Your saved lessons will appear here.</p>')+'<div class="gallery-practice-row"><span aria-hidden="true">'+I('plus',20)+'</span><div><strong>Create practice</strong><small>'+(real.length?'Make questions from a saved lesson':'Make a lesson from a book or note')+'</small></div>'+button(real.length?'psOpenLanding':'new','Create','right','text',real.length?'data-id="'+esc(ready.id)+'"':'')+'</div><details class="gallery-practice-attempts"><summary>Previous attempts <small>Check answers and sources</small></summary>'+(history||'<p class="hint">No recorded practice yet.</p>')+'</details>'+button('reviewTab','See the knowledge map','book','text','data-view="map"')+'</div></section>'
  }
  function render(top=topHTML){
    topHTML=top;
    if(landing){main.innerHTML=topHTML+landingView()+(typeof practiceRecallSummary==='function'?practiceRecallSummary():'');return}
    if(!selected||!lesson()){openLesson(allLessons().find(s=>(data.done||[]).some(k=>k.startsWith(s.id+'/')))?.id||allLessons()[0]?.id||sampleLesson.id)}
    if(!demo()&&phase==='question'&&current()&&!R.state(data).cards.some(c=>c.id===current().id&&c.status==='active'))start(selected,mode,null,chosenDay,routine)
    const s=lesson(),t=theme(),real=allLessons(),counts=demo()?sampleCards:lessonCards(data,selected),due=counts.filter(c=>!demo()&&c.due<=today()).length;
    const opts=[sampleLesson,...real].map(x=>'<option value="'+esc(x.id)+'" '+(selected===x.id?'selected':'')+'>'+esc(x.demo?'Example: '+x.title:x.title+(x.date?' · '+P.pretty(x.date):'')+(x.time?' · '+D.timeLabel(x.time):''))+'</option>').join('')
    const methods=[['all','A bit of everything'],...Object.entries(R.formats).map(([k,v])=>[k,v.label])].map(([k,v])=>'<option value="'+esc(k)+'" '+(mode===k?' selected':'')+(k!=='all'&&!counts.some(c=>c.type===k)?' disabled':'')+'>'+esc(v)+'</option>').join('');
    const routineOptions='<label>Practice plan<select id="ps-routine"><option value="smart" '+(routine==='smart'?'selected':'')+'>Smart practice</option><option value="missed" '+(routine==='missed'?'selected':'')+'>My missed questions</option><option value="due" '+(routine==='due'?'selected':'')+'>Due today</option></select></label>';const dates=R.occurrences(s),occurrence=dates.length>1?'<label>Which day?<select id="ps-occurrence">'+dates.map(d=>'<option value="'+esc(d)+'" '+(d===chosenDay?'selected':'')+'>'+esc(P.pretty(d))+'</option>').join('')+'</select></label>':'',paused=R.state(data).cards.filter(c=>c.sessionId===s.id&&c.status==='faulty'),manageable=[...counts,...paused];
    main.innerHTML=topHTML+'<section class="ps-workspace" data-studio="'+esc(t.id)+'"><div class="ps-heading"><div><span class="progress-overline">Your learning corner</span><h2>Practice a lesson</h2><p>Pick a lesson. One question at a time.</p></div>'+button('psShowLanding','All practice sets','left','text')+'</div><details class="gallery-practice-options quiet-options"><summary>Choose lesson and question style</summary><div class="ps-selectors"><label class="ps-lesson-select">My lesson<select id="ps-lesson">'+opts+'</select></label>'+occurrence+'<label>Question style<select id="ps-mode">'+methods+'</select></label>'+(!demo()?routineOptions:'')+'</div></details>'+(!demo()&&chosenDay?'<p class="ps-linked-date">Lesson: '+esc(s.title)+' · '+esc(P.pretty(chosenDay))+'</p>':'')+(notice?'<p class="ps-inline-notice" role="status">'+esc(notice)+'</p>':'')+'<div class="ps-layout"><div class="ps-deck">'+sheet()+'</div><aside class="ps-side"><div class="ps-lesson-info"><div class="ps-art"><img src="'+esc(art())+'" alt="" width="400" height="400"></div><span class="progress-overline">'+(demo()?'Try it without an upload':'Your lesson')+'</span><h3>'+esc(s.title)+'</h3><p>'+(demo()?'A quick example. No account, file or voice download needed.':'Every question in this set comes from the selected lesson.')+'</p>'+lessonLink()+'</div><div class="ps-side-stats"><div><strong>'+counts.length+'</strong><span>'+(demo()?'Example questions':'Saved questions')+'</span></div><div><strong>'+(demo()?completed.length:due)+'</strong><span>'+(demo()?'Tried this round':'Saved questions due')+'</span></div></div><details class="ps-side-options quiet-options"><summary>More practice options</summary><div class="ps-side-buttons">'+(!demo()?button('psPrepare','Update questions','plus','outline'):'')+button('psRestart','New round!','check','text')+gameLink()+(!real.length?button('new','Make a lesson','plus','text'):'')+'</div></details></aside></div>'+(!demo()&&manageable.length?'<details class="ps-manage"><summary>Fix or hide questions · '+manageable.length+'</summary>'+manageable.map(c=>'<div class="ps-manage-row"><span>'+esc(c.question)+(c.status==='faulty'?' · Hidden':'')+'</span><div>'+button('reviewEdit',c.status==='faulty'?'Bring back':'Edit','edit','text','data-card="'+esc(c.id)+'"')+button('reviewFault','Flag','help','text','data-card="'+esc(c.id)+'"')+'</div></div>').join('')+'</details>':'')+'</section>'
    $('#ps-lesson').onchange=async e=>{start(e.target.value);render(topHTML);await prepareIfNeeded();$('#ps-lesson')?.focus?.({preventScroll:true})}
    const method=$('#ps-mode');if(method)method.onchange=e=>{start(selected,e.target.value,null,chosenDay,routine);render(topHTML);$('#ps-mode')?.focus?.({preventScroll:true})};const date=$('#ps-occurrence');if(date)date.onchange=e=>{start(selected,mode,null,e.target.value,routine);render(topHTML);$('#ps-occurrence')?.focus?.({preventScroll:true})};const plan=$('#ps-routine');if(plan)plan.onchange=e=>{start(selected,mode,null,chosenDay,e.target.value);render(topHTML);$('#ps-routine')?.focus?.({preventScroll:true})};const field=$('#ps-response');if(field)field.oninput=e=>{answer=e.target.value}
  }
  function redraw(){if(tab!=='progress')return;const active=document.activeElement;render(topHTML);if(!active)return;const key=active.dataset?.act,id=active.id;let target=id&&$('#'+id);if(!target&&key&&document.querySelectorAll){target=[...document.querySelectorAll('[data-act]')].find(node=>node.dataset.act===key&&['answer','confidence','mode'].every(k=>active.dataset[k]===node.dataset[k]))}if(target&&!target.disabled)target.focus?.({preventScroll:true})}
  function focusFeedback(){const h=$('.ps-result h3')||$('.ps-question');h?.focus?.({preventScroll:true})}
  function moveFocus(){const h=$('.ps-question')||$('.ps-summary h2');h?.focus?.({preventScroll:true})}
  function preserveInput(){const input=$('#ps-response');if(input)answer=input.value}
  async function save(correct,graded){
    const c=current();if(!c||saving||phase==='feedback'||phase==='complete')return;
    saving=true;try{
    if(demo()){result={cardId:c.id,correct,graded,due:null,confidence};completed.push(result);phase='feedback';redraw();focusFeedback();return}
    let record;await update(d=>{record=R.record(d,c.id,answer,confidence,today(),{sessionDay:chosenDay,selfCorrect:correct,selfCheck:!graded,minutes:Math.min(240,Math.max(0,Math.round((Date.now()-started)/60000)))})})
    result={cardId:c.id,early:record.early,correct:record.attempt.correct,graded:record.attempt.graded,due:record.card.due,confidence:record.attempt.confidence};completed.push(result);phase='feedback';redraw();focusFeedback()}finally{saving=false}
  }
  async function prepare(){
    const s=lesson();if(!s||demo())return;let result
    await update(d=>{result=R.refreshLesson(d,s,today())})
    start(s.id,mode,null,chosenDay,routine);notice=group.length?('Questions ready! · '+plural(group.length,'question')+' in this round.'):result.available?'No questions in this round. Try smart practice or another question style.':'We need notes about this lesson. Change the topic or add a note.';redraw()
  }
  async function prepareIfNeeded(){if(landing)return;const s=lesson();if(!demo()&&s&&R.needsLessonRefresh(data,s,today()))await prepare()}
  Object.assign(actions,{
    psShowLanding:()=>{landing=true;render(topHTML)},
    psOpenLanding:async b=>{start(b.dataset.id);render(topHTML);await prepareIfNeeded();moveFocus()},
    psFlag:()=>{preserveInput();flagging=!flagging;redraw();if(flagging)$('#ps-reason')?.focus?.({preventScroll:true})},
    psPause:async()=>{const c=current(),reason=($('#ps-reason')?.value||'').trim();if(!reason){notice='Tell us what looks wrong.';redraw();return}if(!c||demo())return;await update(d=>Object.assign(R.ensure(d).cards.find(x=>x.id===c.id),{status:'faulty',faultReason:reason}));group.splice(activeIndex,1);resetQuestion();if(!current()&&completed.length)phase='complete';notice='Question hidden. Bring it back or fix it below.';redraw()},
    psMode:b=>{start(selected,b.dataset.mode,null,chosenDay,routine);redraw()},psSmart:()=>{start(selected,mode,null,chosenDay,'smart');redraw();moveFocus()},psRetryMissed:retryRound,
    psChoose:b=>{answer=b.dataset.answer;redraw()},
    psConfidence:b=>{preserveInput();confidence=b.dataset.confidence;redraw()},
    psPrepare:prepare,
    psReveal:()=>{phase='reveal';redraw();focusFeedback()},
    psCheck:async()=>{preserveInput();const c=current();if(!answer.trim()){notice='Enter or choose an answer first.';redraw();return}if(c.type==='exercise'||c.grading==='self'){phase='reveal';redraw();focusFeedback();return}await save(isMatch(answer,c.answer),true)},
    psUnknown:async()=>{answer='';confidence='low';const c=current();if(c.type==='exercise'||c.grading==='self'){phase='reveal';redraw();focusFeedback();return}await save(false,true)},
    psSelf:async b=>{const remembered=b.dataset.correct==='true';confidence=remembered?'high':'low';await save(remembered,false)},
    psNext:()=>{if(phase!=='feedback')return;if(activeIndex+1>=group.length){phase='complete';redraw();moveFocus();return}activeIndex++;resetQuestion();redraw();moveFocus()},
    psRestart:()=>{start(selected,mode,null,chosenDay,routine);redraw();moveFocus()}
  })
  return {render,openLesson,prepareIfNeeded,showLanding,sample,lessonCards,choose,isMatch}
})()
if(typeof module!=='undefined')module.exports=PracticeStudio
