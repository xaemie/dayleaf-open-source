// Optional learner preferences and local, evidence-based suggestions.
const Learner=(()=>{
  const questions=[
    ['What sparks your curiosity?','A question to investigate','A goal to organise','Something I can try','A person’s experience'],
    ['What keeps you motivated?','Discovering connections','Seeing my progress','Making something useful','A meaningful story'],
    ['When attention fades, what helps?','A fresh question','A short next step','A hands-on break','A change of scene'],
    ['What makes explanations click?','Comparisons and connections','A clear sequence','A worked example','A relatable situation'],
    ['How do you prefer practical examples?','Compare different possibilities','Follow a repeatable method','Try it myself','See a realistic decision'],
    ['How do you like to think independently?','Explore my own question','Use a checklist','Experiment and observe','Explain the idea to someone'],
    ['How do you prefer feedback?','Show a new angle','Show where the step went wrong','Let me retry the task','Explain the effect of my choice']
  ];
  const names=['Explorer','Planner','Maker','Storyteller'];
  function assessment(answers){
    if(!Array.isArray(answers)||answers.length!==questions.length||answers.some(x=>!Number.isInteger(x)||x<0||x>3)) throw Error('Answer all seven questions or skip the assessment.');
    const scores=names.map((name,type)=>({type,name,score:answers.filter(v=>v===type).length,reasons:answers.flatMap((v,i)=>v===type?[questions[i][v+1]]:[])}));
    return scores.sort((a,b)=>b.score-a.score||answers.indexOf(a.type)-answers.indexOf(b.type)||a.type-b.type).slice(0,2);
  }
  const interestOptions=Object.freeze(['Business & careers','Money & investing','Design & art','Technology & AI','Science','Health & wellness','Psychology','Personal growth','Books & literature','Writing','Music','Film & TV','Fashion & beauty','Food & cooking','Travel & culture','History','Sports & fitness','Languages','Education','Family & relationships','Nature & environment','Social media'])
  function interestParts(value){
    const parts=String(value||'').split(/[,;]+/).map(x=>x.trim()).filter(Boolean)
    const keys=new Set(parts.map(x=>x.toLowerCase()))
    const selected=interestOptions.filter(x=>keys.has(x.toLowerCase()))
    const other=parts.filter(x=>!interestOptions.some(y=>y.toLowerCase()===x.toLowerCase())).join(', ')
    return {selected,other}
  }
  function interestValue(selected,other){
    const entries=[...(Array.isArray(selected)?selected:[]).filter(x=>interestOptions.includes(x)),...String(other||'').split(/[,;]+/).map(x=>x.trim()).filter(Boolean)]
    const seen=new Set()
    return entries.filter(x=>{const key=x.toLowerCase();if(seen.has(key))return false;seen.add(key);return true}).join(', ')
  }
  function promptContext(p){
    if(!p?.shareBackground)return '';
    const fields=[['Region',p.region],['Occupation',p.occupation],['Interests',p.interests],['Accessibility preferences',p.accessibility]];
    return fields.filter(([,v])=>typeof v==='string'&&v.trim()).map(([k,v])=>k+': '+v.trim().slice(0,k==='Interests'?500:160)).join('; ');
  }
  // Personal targets encourage a manageable habit, never a claim about mastery.
  const goalIntentions=Object.freeze(['No preference','Understand ideas','Prepare for a test','Apply it at work','Make something useful','Build a steady habit'])
  function studyGoal(profile){
    const value=profile?.studyGoal||{}
    const count=(x,max)=>Number.isInteger(x)&&x>=0&&x<=max?x:0
    return {sessionsPerWeek:count(value.sessionsPerWeek,35),minutesPerWeek:count(value.minutesPerWeek,2400),intention:goalIntentions.includes(value.intention)?value.intention:goalIntentions[0]}
  }
  function goalDirection(profile){
    return ({
      'Understand ideas':'Explain the central principle in simple words and ask the learner to explain why it matters.',
      'Prepare for a test':'Include a short practice question with evidence-based reasoning.',
      'Apply it at work':'Include a practical work decision and a useful way to check the result.',
      'Make something useful':'End with a small realistic task the learner can try.',
      'Build a steady habit':'Give one manageable next step and an achievable short recall activity.'
    })[studyGoal(profile).intention]||''
  }
  function studyGoalSummary(state,day){
    const P=typeof module!=='undefined'?require('./calendar.js'):Planner
    if(!P.isDate(day))throw Error('Choose a valid date.')
    const goal=studyGoal(state?.profile),active=!!(goal.sessionsPerWeek||goal.minutesPerWeek)
    const offset=(new Date(day+'T12:00:00Z').getUTCDay()+6)%7,start=P.plus(day,-offset),end=P.plus(start,6)
    const done=new Set(state?.done||[]),seen=new Set()
    let completedSessions=0,plannedSessions=0,completedPlannedMinutes=0,plannedMinutes=0
    for(const session of state?.sessions||[]){
      if(session.demo||!Number.isFinite(session.minutes)||session.minutes<=0)continue
      for(const date of P.dates(session)){
        if(date<start||date>end)continue
        const key=session.id+'/'+date
        if(seen.has(key))continue
        seen.add(key);plannedSessions++;plannedMinutes+=session.minutes
        if(date<=day&&done.has(key)){completedSessions++;completedPlannedMinutes+=session.minutes}
      }
    }
    const met=active&&(!goal.sessionsPerWeek||completedSessions>=goal.sessionsPerWeek)&&(!goal.minutesPerWeek||completedPlannedMinutes>=goal.minutesPerWeek)
    return {goal,active,start,end,completedSessions,plannedSessions,completedPlannedMinutes,plannedMinutes,met}
  }
  // Check only presence and recorded size. We never read or upload file contents.
  async function libraryHealth(state,getFile,onProgress=()=>{}){
    const records=[...(state?.materials||[]),...(state?.outputs||[])].filter(m=>m.file)
    const issues=[];let checked=0,good=0,totalBytes=0
    for(const item of records){
      const entry={id:item.id,title:String(item.title||'Untitled file')}
      try{
        const file=await getFile(item.id)
        if(!file)issues.push({...entry,reason:'File missing'})
        else if(file.size!==item.bytes)issues.push({...entry,reason:'File size does not match the saved record'})
        else{good++;totalBytes+=file.size}
      }catch{issues.push({...entry,reason:'Could not read file from this browser'})}
      checked++;onProgress(checked,records.length)
    }
    return {checked,good,totalBytes,issues,complete:issues.length===0}
  }
  function sourceQuestions(materials,max=3){
    // Recall an actual phrase. No fabricated facts or distractor claims.
    const items=[];
    for(const m of materials||[]){
      const source=typeof Materials!=='undefined'?Materials.passages(m):Array.isArray(m.passages)&&m.passages.length?m.passages:String(m.body||m.extractedText||'').split(/\n+/u).map((text,i)=>({text,location:'Passage '+(i+1)}));
      for(const [i,p] of source.entries())for(const sentence of String(p.text||'').split(/(?<=[.!?])\s+/u)){
        const text=sentence.trim(); if(text.length<40||text.length>300)continue;
        const words=Array.from(text.matchAll(/[\p{L}]{5,}/gu)).filter(w=>w.index>7&&w.index<text.length-5&&!['something','anything','their','there','which','before','after'].includes(w[0].toLowerCase()));
        if(!words.length)continue;
        const w=words[Math.floor(words.length/2)];
        items.push({sourceId:m.id,source:m.title,location:p.location||'Passage '+(i+1),question:text.slice(0,w.index)+'_____'+text.slice(w.index+w[0].length),answer:w[0],passage:text});
        if(items.length>=max)return items;
      }
    }
    return items;
  }
  const normalize=x=>String(x||'').normalize('NFKC').trim().toLowerCase().replace(/[.!?]+$/,'');
  function mark(questions,answers){
    const results=questions.map((q,i)=>({...q,correct:normalize(answers[i])===normalize(q.answer)}));
    const score=results.filter(x=>x.correct).length;
    return {score,total:questions.length,level:!score?'New to this':score===questions.length?'Some knowledge':'New to this',results};
  }
  function shortSession(minutes,energy){
    const n=Math.max(5,Math.min(240,Number(minutes)||20));
    return energy==='tired'?Math.min(n,10):energy==='busy'?Math.min(n,15):n;
  }
  function suggestion({feedback,quiz=[],missed=0,minutes=20,energy='focused'}){
    const last=quiz.at(-1),low=last?.total>0&&last.score/last.total<.67;
    if(feedback==='Try another format')return {direction:'Explain the same idea using another format and include a concrete example.',format:'another',minutes:shortSession(minutes,energy),reason:'You asked for another format.'};
    if(feedback==='Confusing'||low)return {direction:'Define the key terms, explain one step at a time and give a worked example before asking for recall.',minutes:shortSession(minutes,energy),reason:feedback==='Confusing'?'You found the lesson confusing.':'Your last starting quiz suggests more foundation practice.'};
    if(missed>0||energy!=='focused')return {direction:'Focus on one key idea with a short self-check and a small next step.',minutes:shortSession(Math.min(minutes,15),energy),reason:missed?'Some sessions were missed. A smaller lesson is easier to fit in.':'Your current energy and time are limited.'};
    if(feedback==='Too easy')return {direction:'Refresh the main idea briefly, then try a harder example and explain a trade-off.',minutes,reason:'You found the lesson too easy.'};
    return {direction:'Continue with one new idea, a worked example and a useful recall question.',minutes,reason:'The current lesson style is a comfortable fit.'};
  }
  // Only the learner's own feedback and recall about selected subjects can
  // influence future sessions. We do not infer knowledge from demographics.
  function adaptationFor(state,s,day,{now=Date.now()}={}){
    const manual=state?.learner?.adaptations?.[s?.id];
    if(manual)return {...manual,minutes:Math.max(1,Math.min(Number(manual.minutes)||s.minutes,s.minutes)),automatic:false};
    if(!s||!day||s.demo||s.locked)return null;
    const l=state.learner||{}, key=s.id+'/'+day;
    if(!l.automation?.adapt||l.autoOverrides?.[key]||(state.done||[]).includes(key))return null;
    const P=typeof module!=='undefined'?require('./calendar.js'):Planner;
    const z=state.profile?.zone||'UTC',today=P.today(z,now);
    if(!P.isDate(day)||day<today)return null;
    const start=P.instant(day,s.time,z);
    if(start===null||start+s.minutes*60000<now)return null;
    const selected=new Set(s.sourceIds||[]),sessions=state.sessions||[];
    const related=(id,results=[])=>{
      const from=sessions.find(x=>x.id===id);
      return id===s.id||from?.sourceIds?.some(id=>selected.has(id))||results.some(r=>selected.has(r.sourceId));
    };
    // Feedback about this exact lesson is for its successor, not a rewrite
    // of an already opened or completed lesson.
    const previous=(q)=>q.day<day||(q.day===day&&q.session!==s.id&&(!q.at||Date.parse(q.at)<=now));
    const feedback=(l.feedback||[]).filter(q=>previous(q)&&related(q.session)).sort((a,b)=>(a.day+(a.at||'')).localeCompare(b.day+(b.at||''))).at(-1)?.feedback;
    const quizzes=(l.quizzes||[]).filter(q=>previous(q)&&related(q.session,q.results||[])).sort((a,b)=>(a.day+(a.at||'')).localeCompare(b.day+(b.at||'')));
    const recent=P.plus(today,-7);
    const recalled=(state.review?.attempts||[]).filter(a=>a.graded&&selected.has(a.sourceId)&&a.day>=recent&&a.day<=day).slice(-12);
    const latest=new Map();for(const a of recalled)latest.set(a.sourceId+'|'+String(a.concept).toLowerCase(),a);
    const weak=[...latest.values()].filter(a=>!a.correct||a.confidence==='low');
    const missed=sessions.filter(x=>related(x.id)).reduce((sum,x)=>sum+P.dates(x).filter(d=>d>=recent&&d<day&&!state.done?.includes(x.id+'/'+d)&&P.instant(d,x.time,z)+x.minutes*60000<now).length,0);
    const check=l.checkins?.[day],energy=check?.energy||'focused',minutes=Math.max(1,Math.min(s.minutes,Number(check?.minutes)||s.minutes));
    if(!feedback&&!quizzes.length&&!weak.length&&!missed&&!check)return null;
    const quiz=quizzes.length?quizzes.slice(-1):[];
    const evidence=weak.length?[{score:0,total:weak.length}]:quiz;
    let result=suggestion({feedback,quiz:evidence,missed,minutes,energy});
    const reasons=[result.reason];
    if(weak.length){
      result={...result,direction:'Start with a short review of the concepts that need practice. Define the terms, use a clear worked example and ask for recall before moving to one new idea.'};
      reasons.push(weak.length+' recent recall '+(weak.length===1?'concept needs':'concepts need')+' more practice.');
    }
    if(missed||energy!=='focused'){
      result.minutes=Math.min(result.minutes,shortSession(Math.min(minutes,15),energy));
      if(energy!=='focused')reasons.push('Your check-in asks for a manageable session.');
    }
    if(result.format==='another'){
      result.format=(s.formats||[]).length>1?s.formats[1]:null;
      result.direction+=' Use a different explanation approach; include a useful verbal or visual example.';
    }
    return {...result,reason:[...new Set(reasons)].join(' '),minutes:Math.max(1,Math.min(result.minutes,minutes)),automatic:true};
  }
  function adaptiveDirection(state,session,day){
    return adaptationFor(state,session,day)?.direction||'';
  }
  return {questions,names,assessment,interestOptions,interestParts,interestValue,promptContext,goalIntentions,studyGoal,goalDirection,studyGoalSummary,libraryHealth,sourceQuestions,mark,shortSession,suggestion,adaptationFor,adaptiveDirection}
})();
if(typeof module!=='undefined')module.exports=Learner
