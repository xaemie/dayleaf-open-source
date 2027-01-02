// One local, conservative passage selector for practice and audio. Explicit focus wins.
// Scope is lexical, not an AI claim about what a source means.
const LessonFocus=(()=>{
  const M=typeof Materials!=='undefined'?Materials:require('./materials.js');
  const clean=t=>String(t??'').replace(/\s+/g,' ').trim();
  const stop=new Set(('a an and are as at be been before by can could did do does for from had has have how if in into is it its may me my of on one or our should so than that the their them then there these they this those through to up us was we were what when where which who why will with would you your about also all any some more much many less next previous first second new current different own same learn learning lesson lessons study studying review revision practise practice practising apply applying application understand understanding explain explaining basics basic introduction intro overview topic topics objective goal goals idea ideas concept concepts skill skills useful helpful key main part material materials source sources note notes book books tutorial chapter section session sessions today tomorrow week weekly example examples step steps method methods find know remember show give make help use using try check compare look see write decide tell want need build improve test solve answer question questions good better clear important personal work works thing things day way').split(' '));
  const stem=t=>t==='planning'?'plan':t.length>5&&t.endsWith('ies')?t.slice(0,-3)+'y':t.length>4&&t.endsWith('s')&&!/(ss|us|is)$/.test(t)?t.slice(0,-1):t;
  const tokenize=(t,filter=true)=>[...new Set((clean(t).normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]{2,}/gu)||[]).map(stem).filter(w=>!filter||!stop.has(w)))];
  // Narrow phrase equivalents (not broad topic categories). Payment/receipt alone
  // is deliberately not an equivalent for profit; unrelated design is not contrast.
  const aliases=[
    ['contrast','colour contrast','color contrast','text contrast','contrast ratio','lightness difference','luminance difference'],
    ['profit','net profit','net income','net earnings','amount left after costs','money left after expenses'],
    ['capacity','workload','available hours','available time','amount of work','time required','required time','takes too long'],
    ['navigation','wayfinding','navigation menu'],
    ['deadline','due date','delivery date'],
    ['scope creep','unagreed extra work'],
    ['responsibility','accountability','named owner'],
    ['routine','habit','repeatable action'],
    ['retrieval practice','recall practice','active recall']
  ];
  const normalized=t=>clean(t).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  function containsPhrase(s,p){return (' '+normalized(s)+' ').includes(' '+normalized(p)+' ')}
  const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('en',{granularity:'sentence'}):null;
  function scope(query){
    const title=typeof query==='object'&&query!==null?clean(query.title):clean(query);
    const focus=typeof query==='object'&&query!==null?clean(query.focus):'';
    const focused=tokenize(focus),titled=tokenize(title),anchors=focused.length?focused:titled;
    const basis=focused.length?focus:title;
    // Explicitly joined topics are independent. Within a phrase, require its
    // distinctive term or a combination of words (not one broad word on its own).
    const groups=basis.split(/\s+(?:and|or)\s+|[,;&/]+/i).map(clean).map(part=>({
      basis:part,anchors:tokenize(part),equivalent:aliases.filter(group=>group.some(p=>containsPhrase(part,p))).flat()
    })).filter(g=>g.anchors.length);
    const equivalent=[...new Set(groups.flatMap(g=>g.equivalent))];
    return {title,focus,basis,anchors,equivalent,groups,explicit:anchors.length>0};
  }
  function groupScore(text,tokens,g){
    const hits=g.anchors.filter(x=>tokens.has(x)).length,equivalent=g.equivalent.some(p=>containsPhrase(text,p));
    if(!equivalent&&hits<Math.min(2,g.anchors.length))return 0;
    return hits*3+(equivalent?2:0)+(g.anchors.length>1&&hits===g.anchors.length?2:0);
  }
  function score(text,q){
    if(!q.explicit)return 1;
    const tokens=new Set(tokenize(text,false));
    return q.groups.reduce((best,g)=>Math.max(best,groupScore(text,tokens,g)),0);
  }
  function sentences(text){
    const raw=String(text??'').slice(0,16000);
    return raw.split(/\n+/).flatMap(line=>{
      if(segmenter)return [...segmenter.segment(line)].map(x=>x.segment);
      return line.match(/[^.!?]+(?:[.!?]+|$)/gu)||[]
    }).map(clean).filter(s=>s.length>=18&&s.length<=600);
  }
  function select(materials,query,limit=60,{context=false}={}){
    const q=scope(query),groups=[],seen=new Set();let candidates=0;
    for(const m of (materials||[]).filter(Boolean).slice(0,200)){
      const readable=M.passages(m).slice(0,500),local=[];let sourceCandidates=0;
      for(const p of readable){
        if(sourceCandidates>=12000)break;
        let lastDirect=null;
        const lines=sentences(p.text).slice(0,250);let activeBudget=false,contextCount=0;
        for(const text of lines){
          if(sourceCandidates>=12000)break;
          candidates++;sourceCandidates++;
          const direct=score(text,q);
          // Include only the immediate dependent continuation in the SAME passage.
          // Independent sentences about the next subject never inherit relevance.
          const linked=q.explicit&&!direct&&lastDirect&&/^(?:This|That|It|These|Those) (?:means|helps|allows|makes|reduces|increases|prevents|shows|is why|can|will|should)\b/i.test(text);
          // Audio can retain a short, contiguous scheduling case with its
          // actual constraints and task estimates. Do not turn an unrelated
          // paragraph into evidence just because it sits nearby.
          const timeUnit=/\b(?:hours?|minutes?|days?)\b/i;
          const amount=/\b(?:\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i;
          const budgetCase=context&&q.explicit&&q.groups.some(g=>g.equivalent.some(x=>['deadline','capacity'].includes(x)))&&direct&&timeUnit.test(text)&&amount.test(text)&&/\b(?:available|remaining|left|budget|before)\b/i.test(text);
          if(budgetCase){activeBudget=true;contextCount=0}
          const scheduleContext=activeBudget&&!direct&&contextCount<6&&(
            timeUnit.test(text)&&amount.test(text)&&/\b(?:takes?|requires?|needs?|spend|costs?|lasts?)\b/i.test(text)||
            /\b(?:accept|agree|approve|allow|permit|optional|without|defer|postpone)\w*\b/i.test(text)&&/\b(?:launch|delivery|deadline|finish|complete|client|customer|task)\w*\b/i.test(text)
          );
          if(scheduleContext)contextCount++;else if(!budgetCase&&!direct&&!linked)activeBudget=false;
          const relevance=direct||linked||scheduleContext?direct||1:0;
          lastDirect=direct?text:null;
          if(!relevance)continue;
          const key=normalized(text);if(seen.has(key))continue;
          seen.add(key);local.push({sourceId:String(m.id||''),title:clean(m.title)||'Source',location:clean(p.location)||'Passage',text,score:relevance,...(scheduleContext?{matchKind:"context"}:{})});
        }
      }
      local.sort((a,b)=>b.score-a.score);if(local.length)groups.push(local);
    }
    const evidence=[];const n=Math.max(0,Math.min(100,Math.floor(Number(limit)||0)));
    // Take strong direct matches before dependent sentences, with source diversity
    // within each relevance tier.
    // At least one direct passage for each explicitly named topic when present.
    // This avoids a long chapter on one topic crowding out the second topic.
    const used=new Set(),ranked=groups.flat().sort((a,b)=>b.score-a.score);
    if(q.groups.length>1)for(const g of q.groups){
      if(evidence.length>=n)break;
      if(evidence.some(e=>groupScore(e.text,new Set(tokenize(e.text,false)),g)>0))continue;
      const hit=ranked.find(e=>groupScore(e.text,new Set(tokenize(e.text,false)),g)>0);
      if(hit&&!used.has(hit)){used.add(hit);evidence.push(hit)}
    }
    const tiers=[...new Set(ranked.map(x=>x.score))].sort((a,b)=>b-a);
    for(const tier of tiers){
      const tierGroups=groups.map(g=>g.filter(x=>x.score===tier&&!used.has(x)));
      for(let i=0;evidence.length<n&&tierGroups.some(g=>g[i]);i++)for(const g of tierGroups)if(g[i]&&evidence.length<n)evidence.push(g[i]);
      if(evidence.length>=n)break;
    }
    return {scope:q,evidence,candidates,matched:evidence.length};
  }
  return {scope,select,score,tokenize};
})();
if(typeof module!=='undefined')module.exports=LessonFocus;
