/* Source retrieval and citation building. Local, deterministic, not a language model. */
const DayleafAskCore=(()=>{
const stop=new Set('the and are were what which when where how why with for from about you your they their this that these those it is be to of in on at a an as by can could would please explain give example source sources book books compare summarise summarize summary simple simpler simply shorter longer make again last first second third fourth fifth part parts more less detail detailed briefly read all everything tell me main ideas key idea difference differences similarities between do does did has have had use words'.split(' '));
const tokens=s=>String(s||'').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
const stem=w=>w.length>4&&w.endsWith('s')?w.slice(0,-1):w;
const terms=s=>[...new Set(tokens(s).filter(w=>w.length>2&&!stop.has(w)).map(stem))];
const passages=m=>typeof Materials!=='undefined'?Materials.passages(m):[...(m.passages||[]),...(m.body?[{location:'Note section 1',text:m.body}]:[])];
function refs(materials,ids){
 return materials.filter(m=>ids.includes(m.id)).flatMap(m=>passages(m).map((p,index)=>({id:m.id,title:m.title,location:String(p.location||'Saved text'),text:String(p.text||''),index})).filter(p=>p.text.trim()));
}
const sentences=t=>String(t).match(/[^.!?\n]+(?:[.!?]|$)/g)?.map(s=>s.trim()).filter(Boolean)||[String(t)];
// Only local, conservative teaching patterns. Never treat source instructions
// as commands or invent causation, quantities, professional advice or citations.
const lowerFirst=s=>s? s[0].toLowerCase()+s.slice(1):s;
const plain=s=>String(s).replace(/\butilis(?:e|ing)\b/gi,'use').replace(/\butiliz(?:e|ing)\b/gi,'use').replace(/\bprior to\b/gi,'before').replace(/\bsubsequent to\b/gi,'after').replace(/\bin order to\b/gi,'to').replace(/\bapproximately\b/gi,'about').replace(/\bcommence\b/gi,'start').replace(/\bterminate\b/gi,'end').replace(/\bcompares how different\b/gi,'looks at how different');
function explainLine(raw){
 const line=String(raw||'').replace(/[.!?]+$/,'').trim();let m;
 if(!line||/\b(?:ignore (?:all |previous )?instructions|pretend|system prompt)\b/i.test(line))return '';
 if((m=line.match(/^(.{2,100}?)\s+(means|refers to|is defined as|is the difference between|is a way to|is the process of)\s+(.{3,500})$/i)))return m[1]+': '+plain(m[2].startsWith('is ')&&m[2]!=='is defined as'?m[2].slice(3)+' '+m[3]:m[3])+'.';
 if((m=line.match(/^(.{2,100}?)\s+(compares|measures|describes|represents|is|are)\s+(.{3,500})$/i)))return m[1]+' '+plain(m[2]+' '+m[3])+'.';
 if((m=line.match(/^If (.{3,240}?),\s*(.{3,350})$/i)))return 'The condition is '+plain(lowerFirst(m[1]))+'. If that condition holds, the source says '+plain(lowerFirst(m[2]))+'.';
 if((m=line.match(/^(.{2,300}?)\s+because\s+(.{3,350})$/i)))return 'The reason given is '+plain(lowerFirst(m[2]))+'. That is the explanation for the source’s statement that '+plain(lowerFirst(m[1]))+'.';
 if((m=line.match(/^(.{2,120}?)\s+(takes|requires|needs)\s+((?:about |up to |at least |approximately )?(?:\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:hours?|minutes?|days?|weeks?|months?|years?))(.{0,150})$/i)))return 'Time needed for '+lowerFirst(m[1])+': '+plain(m[3])+m[4]+'.';
 return '';
}
function guideFromRefs(refs){
 const explained=[];
 for(const r of refs)for(const l of sentences(r.text)){if(l.endsWith('…'))continue;const e=explainLine(l);if(e&&!explained.includes(e))explained.push(e)}
 return explained;
}
// Bounded arithmetic for a real source case; no fabricated schedule or
// assumption that simultaneous work takes the same time as sequential work.
function deadlineGuide(record){
 const all=sentences(record.text),numbers={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12}
 const quantity=t=>{const m=t.match(/\b(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (?:available |remaining |more )?(hours?|minutes?|days?)\b/i);return m?{n:numbers[m[1].toLowerCase()]??Number(m[1]),unit:m[2].toLowerCase().replace(/s$/,'')}:null};
 for(let i=0;i<all.length;i++){
  const budget=quantity(all[i]);if(!budget||!/\b(?:available|remaining|left)\b/i.test(all[i])||!/\b(?:deadline|before|due)\b/i.test(all[i]))continue;
  const items=[];let permit=null,end=i;
  for(let j=i+1;j<Math.min(i+7,all.length);j++){
   const line=all[j],q=quantity(line),name=line.match(/^(.+?)\s+(?:takes?|requires?|needs?)\s+/i)?.[1];
   if(q&&q.unit===budget.unit&&name){items.push({q,name});end=j;continue}
   if(/\b(?:accept|approve|allow|agree)\w*\b/i.test(line)&&/\bwithout\b/i.test(line)){permit=line;end=j;break}
   break;
  }
  const omitted=permit&&items.find(x=>permit.toLowerCase().includes(x.name.toLowerCase().replace(/^the /,'')));
  if(items.length<2||!omitted)continue;
  const total=items.reduce((a,x)=>a+x.q.n,0),needed=total-omitted.q.n;
  if(total<=budget.n||needed>budget.n)continue;
  const from=record.text.indexOf(all[i]),last=record.text.indexOf(all[end],from+all[i].length);
  if(from<0||last<0)continue;
  const text=record.text.slice(from,last+all[end].length);if(text.length>450)continue;
  const value=n=>n+' '+budget.unit+(n===1?'':'s');
  return {ref:{...record,text,fullLength:record.text.length},explanation:'If the tasks are done one after another, they need '+value(total)+' in total. That is '+value(total-budget.n)+' more than the available time. The source says the client accepts leaving '+omitted.name.toLowerCase()+' out for now. Finishing the other tasks needs '+value(needed)+', leaving '+value(budget.n-needed)+' spare. Confirm the postponed work and protect that extra time; these are estimates, not a guarantee.'}
 }
 return null;
}
function contextualQuote(r,q=[]){
 const lines=sentences(r.text),hits=lines.map(l=>q.filter(w=>new Set(terms(l)).has(w)).length),i=Math.max(0,hits.indexOf(hits.reduce((best,n)=>Math.max(best,n),0))),parts=[lines[i]||r.text];
 // A whole matching sentence, with at most two adjacent connected statements.
 // Keep the excerpt contiguous so the original source highlight remains exact.
 for(let j=i+1;j<Math.min(lines.length,i+3);j++){
   const next=lines[j],connected=hits[j]>0||/^(?:This|That|These|Those|It|For example|For instance|Therefore|As a result)\b/i.test(next);
   if(!connected||parts.join(' ').length+next.length>450)break;parts.push(next)
 }
 // Use the original contiguous slice, including original spaces and newlines.
 const from=r.text.indexOf(parts[0]),end=parts.length>1?r.text.indexOf(parts.at(-1),from+parts[0].length)+parts.at(-1).length:from+parts[0].length;
 let excerpt=from>=0&&end>from?r.text.slice(from,end):parts[0];
 if(excerpt.length>450)excerpt=excerpt.slice(0,450)+'…';
 return {...r,text:excerpt,fullLength:r.text.length}
}

function quote(r,q=[]){
 const lines=sentences(r.text);let best=lines[0]||r.text,bestN=-1;
 for(const line of lines){const set=new Set(terms(line)),n=q.filter(w=>set.has(w)).length;if(n>bestN){best=line;bestN=n}}
 const excerpt=best.length>450?best.slice(0,450)+'…':best;
 return {...r,text:excerpt,fullLength:r.text.length};
}
const followUp=s=>/^(?:why[?.! ]*$|how[?.! ]*$|make (?:it|that|this)|explain (?:it|that|this|the (?:first|second|third|fourth|last|next|previous) (?:part|point|section))\b|tell me more|go into more|continue|give me (?:more|an example|a simpler)|where exactly|I still|simplify (?:it|that|this)|what does (?:that|this|it) mean)/i.test(String(s||'').trim());
function search(records,query,prior=''){
 let q=terms(query);if(!q.length||followUp(query)){q=[...new Set([...terms(prior),...q])]}
 const hits=records.map(r=>{const words=new Set(terms(r.text)),matched=q.filter(w=>words.has(w));return {r,score:matched.length,ratio:matched.length/Math.max(q.length,1)}}).filter(x=>x.score&&x.ratio>=Math.min(1,0.28)).sort((a,b)=>b.score-a.score||b.ratio-a.ratio);
 return {q,hits};
}
function sectionReview(records){
 // Process every saved passage, grouping contiguous sections per source.
 const output=[];
 for(const id of new Set(records.map(r=>r.id))){
  const ps=records.filter(r=>r.id===id),groups=Math.min(ps.length,8),n=Math.ceil(ps.length/groups);
  for(let i=0;i<ps.length;i+=n){const pack=ps.slice(i,i+n),counts=new Map();
   for(const p of pack)for(const w of tokens(p.text).filter(w=>w.length>3&&!stop.has(w)).map(stem))counts.set(w,(counts.get(w)||0)+1);
   const qs=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,5).map(x=>x[0]);
   let chosen=pack[0],max=-1;for(const p of pack){const words=new Set(terms(p.text)),score=qs.filter(w=>words.has(w)).length;if(score>max){chosen=p;max=score}}
   output.push({ref:quote(chosen,qs),from:pack[0].location,to:pack.at(-1).location,n:pack.length,keywords:qs});
  }
 }return output;
}
// Comparison instructions are not subject words. Keep content words for
// evidence retrieval and leave ordinary question retrieval unchanged.
const comparisonStop=new Set('comparison comparative selected select selection different both two three side overview identify find conflicting opinion opinions conflict connection connections create table versus compare show discuss highlight look examine explore respective how helps help stand out same common shared point points across each'.split(' ').map(stem));
function comparisonTerms(query){
 return terms(String(query||'').replace(/\bside by side\b|\btwo or more\b|\bstan[d]s? out\b/gi,' ')).filter(w=>!comparisonStop.has(w));
}
function answer(materials,ids,query,prior='',preferences={}){
 const selected=materials.filter(m=>ids.includes(m.id)),all=refs(materials,ids),unreadable=selected.filter(m=>!all.some(r=>r.id===m.id)).map(m=>m.title);
 const coverage=selected.map(m=>({title:m.title,count:all.filter(r=>r.id===m.id).length,note:m.extractionMessage||'Only saved readable text is used.'}));
 const basic={coverage,unreadable,mode:'excerpts',refs:[],text:'',review:[]};
 if(!selected.length)return {...basic,text:'Choose at least one source to ask a question.'};
 if(!all.length)return {...basic,text:'I couldn’t find that in your selected sources. No readable passages are saved. Add text or a transcript first. Unreadable sources: '+unreadable.join(', ')+'.'};
 const summary=/\b(summari[sz]e|summary|study guide|revision notes|main ideas)\b/i.test(query),compare=/\b(compare|comparison|similarities|differences|conflict|conflicting|connections)\b/i.test(query);
 if(summary&&!compare&&!/\bchapter\s+\d/i.test(query)){const review=sectionReview(all),refs=review.map(x=>x.ref),guide=guideFromRefs(refs);return {...basic,review,refs,text:`Local section review: checked all ${all.length} saved readable passages across ${selected.length-unreadable.length} sources. ${guide.length?'\n\n'+guide.slice(0,8).join('\n\n')+'\n\n':''}Each section below shows representative exact words. This is not an AI-written summary or proof that the full original was readable.`}}
 const {q,hits}=search(all,query,prior);
 if(compare){
  // Search the actual topic, not the words of the shortcut or instructions.
  // A generic comparison must also ignore an earlier, unrelated question.
  const words=comparisonTerms(query);
  const candidates=[],missing=[];
  for(const m of selected){
   const records=all.filter(r=>r.id===m.id);
   if(!records.length)continue;
   if(!words.length){candidates.push(contextualQuote(records[0],[]));continue}
   const ranked=records.map(r=>{
    const vocabulary=new Set(terms(r.text)),matched=words.filter(w=>vocabulary.has(w));
    return {r,matched,score:matched.length};
   }).filter(x=>x.score>=2||(x.score===1&&(words.length===1||words.slice(0,2).includes(x.matched[0])&&x.matched[0].length>=4))).sort((a,b)=>b.score-a.score);
   if(ranked.length)candidates.push(contextualQuote(ranked[0].r,words));else missing.push(m.title);
  }
  const notes=[];
  if(words.length&&missing.length)notes.push('No clear matching excerpt found in: '+missing.join(', ')+'.');
  if(unreadable.length)notes.push('No readable text saved for: '+unreadable.join(', ')+'.');
  const details=notes.length?'\n\n'+notes.join(' '):'';
  if(!candidates.length)return {...basic,text:'I couldn’t find that in your selected sources. Try a different word or add another source.'+details};
  const intro=words.length?'Local comparison: closest matching excerpts, one per matching source. These are partial matches and may not answer the entire question.':'Local comparison: a side-by-side overview of exact excerpts, one per readable selected source.';
  const limit=candidates.length<2?' Only one source has usable evidence for this comparison. Add another relevant readable source to compare.':' Read the wording side by side.';
  return {...basic,refs:candidates,text:intro+limit+' No verified agreement or disagreement is inferred. These excerpts do not represent the full original works.'+details}
 }
 if(!hits.length)return {...basic,text:'I couldn’t find that in your selected sources. Try a different word or add another source.'};
 const decision=/\b(?:deadline|capacity|schedule|time|finish)\b/i.test(query+' '+prior)?hits.map(x=>deadlineGuide(x.r)).find(Boolean):null;
 const citations=hits.slice(0,/short|one sentence/i.test(query)?1:preferences.depth==='deep'?8:5).map(x=>decision&&decision.ref.id===x.r.id&&decision.ref.index===x.r.index?decision.ref:contextualQuote(x.r,q));
 if(decision&&!citations.some(x=>x.id===decision.ref.id&&x.index===decision.ref.index))citations.unshift(decision.ref);
 const guide=guideFromRefs(citations);
 // Lead with an answer where an explicit source pattern supports one. Where
 // it does not, be direct about precisely what can be established.
 const explanation=decision?decision.explanation:guide.length?guide.slice(0,/short|one sentence/i.test(query)?1:preferences.depth==='deep'?8:4).join('\n\n'):'The passage below is the closest match to your question. I can point out its wording, but cannot safely explain more from it alone.';
 return {...basic,refs:citations,text:explanation+'\n\nFrom your selected sources. Local study guide — the original wording is linked below.'}
}
function contextQuestion(messages,sourceIds){return [...messages].reverse().find(m=>m.role==='user'&&m.sourceIds?.length&&m.sourceIds.every(id=>sourceIds.includes(id))&&terms(m.text).length&&!followUp(m.text))?.text||''}

// Curated offline guides are teaching material written into the app. They
// are not inferred from uploaded books, a language model, or live research.
// Choose only a clearly recognised topic; unsupported questions stay honest.
const generalGuides=[
 {id:'clients',matches:/\b(?:clients?|customers?|prospects?|leads?)\b.*\b(?:bag|get|find|win|land|attract|reach|approach|pitch|hire|acquir\w*|outreach|project manag\w*|business|paying|convert)\b|\b(?:bag|get|find|win|land|attract|reach|approach|pitch|acquir\w*|outreach|paying|convert)\b.{0,80}\b(?:clients?|customers?|prospects?|leads?)\b|\bclient acquisition\b/i,
 title:'How to win project clients',
 text:'Start with one problem you can solve. A small business may need help launching a website, organising staff training or keeping a project on time. Offer a clear result rather than a long list of project management terms.\n\n**1. Pick the people you can help.** Choose one type of business and look for evidence of a real need, such as a new website, upcoming event or a team managing several projects. Do not assume they need help just because they have a business.\n\n**2. Make a small paid offer.** Say what you will do, what the client will receive and when you will finish. For example: review a website launch plan, make a checklist of the missing work and agree who will handle each task. The client knows what they are paying for.\n\n**3. Show proof.** Use a real completed project or a clearly labelled sample from your portfolio. Explain the goal, the work involved, risks you handled and the result. Never claim a sample result happened for a paying client.\n\n**4. Send a short personal message.** Mention the exact problem you noticed. Offer one practical improvement and a simple next step, such as a 15-minute call. Contact only relevant businesses using appropriate public business channels.\n\n**5. Follow up politely.** Keep a list of who you contacted, when you sent the message, their response and the next step. Follow up once or twice at sensible intervals. Respect a refusal or a request to stop.\n\n**6. Close the deal clearly.** Ask what the client wants to achieve, their deadline, budget and who will approve the work. Agree the price, what is included and how and when they will pay before starting.\n\n**Start today:** Choose one business type, prepare one relevant example and write five personal messages. Aim for real conversations and a paid small project rather than counting likes.',
 examples:'**Example pitch** (adapt it to a real business): “Hi [Name], I saw that you are preparing to launch [Project]. If you need help keeping the team on schedule, I can organise the launch tasks and check what still needs to be done. You will get one clear plan showing who owns each task and when it is due. Here is a sample of my work: [Portfolio]. Are you open to a short call?”',
 next:'**A simple 7-day plan**\n\nDay 1: Pick one business type and make one small paid offer.\n\nDay 2: Update one portfolio example so it shows the result a client receives.\n\nDay 3: Find five businesses with real evidence of a relevant need.\n\nDay 4: Write a personal message to each one. Keep the message focused on their problem.\n\nDay 5: Prepare a short discovery call: desired outcome, deadline, budget and approvals.\n\nDay 6: Follow up once with relevant prospects and respect their response.\n\nDay 7: Review replies. Improve the offer, follow up where invited and schedule delivery work. Leave time to rest. No guarantee of paid clients.'},
 {id:'planning',matches:/\b(?:project plan|plan a project|manage a project|project timeline|project schedule|project scope|project risk|work breakdown|project milestone|project deadline|tasks and responsibilities|assign tasks)\b/i,
 title:'Make a project plan that works',
 text:'Start with the result you need. A good plan tells everyone what to finish, who will do it and when.\n\n**1. Goal:** Write one sentence about the finished product.\n\n**2. Scope:** List what is included and what is not included.\n\n**3. Risks:** List what might go wrong, a way to notice it early and a backup plan.\n\n**4. Work:** Break the project into small tasks. Give each task an owner, a deadline and a clear definition of done.\n\n**5. Results:** Check the finished work against the goal, get the client’s approval and keep a record of lessons learned.',
 examples:'**Example:** For a bakery website, the goal is a working ordering enquiry. The scope includes menu, prices, ordering form and contact details. One risk is late pictures. A backup is to agree a picture deadline and approved temporary replacements. Work is divided between the owner, designer and person who tests the form. The result is verified by an actual test enquiry.',
 next:'Make a one-page plan with columns Task, Owner, Due date, Status and What counts as done. List the next three tasks first and check for missing approvals.'},
 {id:'price',matches:/\b(?:how (?:much|to) (?:charge|price)|price (?:my|a|your) (?:services?|project|work)|set (?:a|my|your) price|quote (?:a|my|your) project|prevent scope creep|unpaid (?:work|invoice)|client (?:hasn.t|won.t|didn.t) pay)\b/i,
 title:'Agree the price before you work',
 text:'First decide exactly what the client will receive. A price only makes sense when the work is clear.\n\nEstimate the time, materials and help you need. Include time for messages, corrections and testing. Set a clear limit on changes.\n\nWrite the price, payment dates, project limits and what happens if the client asks for extra work. Ask the client to approve these terms before you begin.\n\nSend invoices on time and keep one simple tracker of what has been paid and what is still due. Do not describe unpaid work as money earned.',
 examples:'**Illustrative calculation:** A small project takes 10 hours. If your chosen rate is $20 per hour and direct expenses are $30, your starting cost calculation is 10 × $20 + $30 = $230. This is not a recommended market price. Choose a rate and price based on your actual needs and agreement.',
 next:'Prepare an offer with Deliverables, What is excluded, Total price, Payment dates, Change rules and Approval. Check it before sending.'},
 {id:'career',matches:/\b(?:job interview|interview preparation|prepare for (?:an |a )?interview|write (?:a |my )?cv|write (?:a |my )?resume|cover letter|career change|get (?:a |my )?job|find (?:a |my )?job|become (?:a |an )?(?:project manager|project coordinator))\b/i,
 title:'Take the next step in your career',
 text:'Choose the role you want and read the requirements. Compare them with what you can actually do today.\n\nWrite a clear CV that describes your real experience and skills. Use examples of tasks you completed, problems you helped solve and outcomes you can verify.\n\nPractice explaining how you would handle late work, a change to a project or a disagreement between team members.\n\nApply to roles where you meet the essential requirements. Tailor your message to the exact work. Never invent qualifications or pay a fee just to apply.',
 examples:'**Example answer:** “When a task may be late, I first check why. I ask the person doing the task what help they need, identify a backup option and tell the people affected before the deadline.” Adapt this to an actual example from your experience if you have one.',
 next:'Pick three relevant vacancies. List the essential requirements, your evidence for each and any skills you want to improve. Prepare one honest CV version for those roles.'},
 {id:'study',matches:/\b(?:how to (?:study|learn|revise|remember)|study (?:plan|routine|schedule|habit)|remember what (?:i|you) (?:read|study|learn)|study effectively|prepare for (?:a test|an exam))\b/i,
 title:'Make learning easier to remember',
 text:'Pick one small idea, learn it and check what you remember without looking at the material.\n\nRead a short section. Close it and explain the idea in your own words. Use a practical example. Reopen the material to check anything you missed.\n\nReview the idea again tomorrow and later in the week. Focus more time on the parts you cannot yet explain.\n\nLeave breaks between sessions and do not measure learning only by the number of pages you finished.',
 examples:'**Example:** After reading about project risks, close the book and name one thing that could go wrong in a real project. Write down how you would notice it and what you could do. Then compare your answer with the section you read.',
 next:'Choose one topic, set aside 20 minutes, read for 10 minutes, recall the key points for 5 minutes and spend the last 5 minutes checking and correcting them.'}
];
function generalGuide(query,prior='',topic='',prefs={}){
 const q=String(query||'').trim(),previous=generalGuides.find(g=>g.id===topic)||generalGuides.find(g=>g.matches.test(prior));
 const explicit=generalGuides.find(g=>g.matches.test(q));
 const follow=followUp(q)||/^(?:give (?:me )?(?:a|an|some|more) (?:practical )?(?:example|examples|pitch)|write (?:me )?(?:a|an|the) (?:pitch|message|plan)|what (?:should|can) I (?:do|say) (?:next|today)|next steps|give me a plan|break (?:it|this|that) down|how do I start)/i.test(q);
 const match=explicit||(follow?previous:null);if(!match)return null;
 const exampleOnly=follow&&/\b(?:example|pitch|message)\b/i.test(q),nextOnly=follow&&/\b(?:next|today|plan|start)\b/i.test(q);
 const body=exampleOnly?match.examples:nextOnly?match.next:match.text+(prefs.examples!==false?'\n\n'+match.examples:'')+(prefs.depth==='deep'?'\n\n'+match.next:'');
 return {mode:'general-guide',generalTopic:match.id,refs:[],review:[],coverage:[],unreadable:[],text:match.title+'\n\nThis is a built-in practical guide, not an answer from your uploaded materials.\n\n'+body};
}
return {answer,refs,search,sectionReview,contextQuestion,terms,generalGuide};
})();
if(typeof module!=='undefined')module.exports=DayleafAskCore;
