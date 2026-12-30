// Local teaching templates: original worked examples, never claims about books.
const Teaching=(()=>{
  const cases=[
    {id:'capacity',label:'Workload and time',keys:/\b(?:capacity|workload|deadline|available hours|schedule|hours|orders|time management|assign|priority|priorities)\b/i,
      situation:'Imagine a bakery has six hours free on Saturday. Its six confirmed orders take one hour each. A seventh order arrives.',
      question:'Should the bakery accept the seventh order for that same day?',
      answer:'Six orders already use six hours. One more hour would make seven. The bakery can offer Sunday, or check whether another trained baker has time. It should agree on a realistic date first.',
      harder:'If another baker has two hours free, check whether the equipment and ingredients are also free. More people do not always mean more capacity.',
      action:'List your three next tasks, estimate their time and compare the total with your actual available hours.',
      term:'Capacity means how much work can fit into the time and resources available.'},
    {id:'money',label:'Money and profit',keys:/\b(?:profit|revenue|income|costs?|budgets?|expenses?|pricing|margin|money|price|cash flow)\b/i,
      situation:'Imagine a small business earns $200 for a job. Materials cost $60 and delivery costs $20.',
      question:'How much is left before the owner pays for their time and other business expenses?',
      answer:'Two hundred minus sixty minus twenty leaves one hundred and twenty dollars. That is not necessarily the final profit: the owner still needs to count other expenses. A bigger payment is only useful if the extra work and cost are worthwhile.',
      harder:'Compare a second job that pays $150 and costs $30. It leaves the same $120 before other expenses. If it takes less time it might be the better choice.',
      action:'For your next job, write down the amount paid, direct costs and hours needed. Make a decision based on what remains.',
      term:'Revenue means money earned before expenses. Profit means what is left after expenses.'},
    {id:'ownership',label:'Clear responsibilities',keys:/\b(?:responsibilit|owner|team|stakeholder|communication|handoff|hand-off|delegate|reply|collaborat|accountab)\w*/i,
      situation:'Imagine a client sends a question to a shared inbox on Friday. Two team members assume the other one will answer.',
      question:'What small change would help the client get a reply?',
      answer:'Give one person the job of replying, agree when the reply is due and name a backup for leave days. Check whether the reply was actually sent. Sharing the message is not the same as owning the next step.',
      harder:'Now imagine the first person is sick. Test whether the backup can find the question and knows what to do without asking everyone on the team.',
      action:'Pick one shared responsibility and record who owns it, when it is due and who can cover it.',
      term:'An owner is the person responsible for making sure one piece of work is completed.'},
    {id:'scope',label:'What the job includes',keys:/\b(?:scope|requirement|change request|contract|deliverable|approval|specification|estimate)\w*/i,
      situation:'Imagine a client agrees to pay $300 for five pages. Halfway through the job the client asks for two more pages.',
      question:'Should the team simply add the pages to the original plan?',
      answer:'First work out how much extra time and money the two pages need. Explain the change and agree on the new price or deadline with the client. Keep the original promise clear so both sides know what is included.',
      harder:'If the client cannot pay more, show the choices: replace two existing pages, move the extra pages to a later job or agree to reduce other work.',
      action:'Before a new job, write the included work, excluded work and how changes will be agreed.',
      term:'Scope means the work included in a project.'},
    {id:'contrast',label:'Text that stands out',keys:/\b(?:contrast|contrast ratio|luminance difference)\b/i,
      situation:'Imagine a pale pink poster. The pale grey date almost disappears into its background.',
      question:'Would you keep the colours exactly as they are, or change the date so people can read it?',
      answer:'Keep the pink background if it is important to the design. Make the date a much darker shade, then preview the poster at the size people will see. Ask someone to find the date. If they can find it quickly, the change helps.',
      harder:'Now imagine the poster will be read outdoors on a phone. Check the date on the real screen in bright light, not just on your design canvas.',
      action:'Find one date or heading in your own design. Change the text colour to make it more distinct, then compare the result at the intended size.',
      term:'Contrast means the visible difference between a detail and what is behind it.'},
    {id:'design',label:'Design that helps the user',keys:/\b(?:design|user experience|accessibility|usability|navigation|layout|typography|audience|brand|visual hierarchy|website)\b/i,
      situation:'Imagine someone visits a cake website hoping to order a birthday cake. The page has beautiful pictures, but the order button is difficult to find.',
      question:'What would make this website more useful without making it less beautiful?',
      answer:'Keep the pictures and make the first useful action clear. Show what the visitor can choose and give one obvious next step. Ask a new visitor to find the order button without help. Watch which part slows them down.',
      harder:'If changing the button helps desktop visitors but makes it harder for mobile visitors, test both versions before choosing a design.',
      action:'Show a page to someone new. Give them one realistic task and watch where they hesitate.',
      term:'Usability means how easily someone can do what they came to do.'},
    {id:'habits',label:'Small repeatable actions',keys:/\b(?:habit|routine|practice|consistency|discipline|mindful|presence|attention|focus|awareness|motivation)\w*/i,
      situation:'Imagine you want to read every day, but often feel too busy. You already have breakfast every morning.',
      question:'What is a small change that is easier to repeat on busy days?',
      answer:'Keep the book next to the place where you have breakfast. Read one page afterwards. One page is small enough to start. On a good day you may choose to read more, but the goal is showing up again tomorrow.',
      harder:'If breakfast moves to a different time, choose a reliable second cue, such as the moment you put your phone on charge in the evening.',
      action:'Choose one action that takes two minutes and attach it to something you already do each day.',
      term:'A cue is something that reminds you to begin an action.'},
    {id:'learning',label:'Remembering and using ideas',keys:/\b(?:learn|study|recall|remember|memory|quiz|retrieval|revision|understand|knowledge)\w*/i,
      situation:'Imagine you have read a lesson twice and the words feel familiar. Tomorrow you need to use the idea without looking at the book.',
      question:'What is a useful way to check whether you actually know it?',
      answer:'Close the book. Explain one idea in your own words and give an example. Reopen the book, compare your answer, then try again tomorrow. Recognising a familiar sentence is not the same as being able to explain it.',
      harder:'Try using the idea in a different example. If the example only works with the book open, practise the missing step rather than rereading everything.',
      action:'Write one question after your next lesson. Answer it from memory tomorrow and check the original material.',
      term:'Recall means bringing something back to mind without looking at the answer first.'},
    {id:'decision',label:'Compare choices',keys:/\b(?:decision|trade-off|tradeoff|risk|option|choice|consequence|uncertainty|alternativ)\w*/i,
      situation:'Imagine there are two ways to finish a small job. The first is quick but has not been tested. The second needs another hour but is familiar.',
      question:'Which information should the team check before choosing?',
      answer:'Find out how much time is available, what could go wrong and how serious the problem would be. If a small test can remove the doubt, do that first. Choose the option that fits the actual job, rather than assuming the quicker way is always better.',
      harder:'If the deadline is fixed and the quick option fails, decide beforehand what the team will do instead.',
      action:'For one upcoming choice, list two options, one benefit and one possible downside of each.',
      term:'A trade-off is giving up one benefit to get another.'}
  ]
  function select(text,profile={},limit=2){
    const query=String(text||'')
    const interests=profile.shareBackground?String(profile.interests||''):''
    // Interests rank relevant examples; they never manufacture relevance.
    const personal={capacity:/bak|food|business|career|project/i,money:/money|business|career/i,ownership:/business|career|project/i,scope:/business|career|project/i,design:/design|art|brand/i,contrast:/design|art|poster|brand/i,habits:/personal|growth|health/i,learning:/education|book|writing/i,decision:/business|career|psychology/i}
    return cases.map(c=>({...c,score:(query.match(new RegExp(c.keys.source,'gi'))||[]).length,affinity:interests&&personal[c.id].test(interests)?1:0})).filter(c=>c.score>0).sort((a,b)=>b.score-a.score||b.affinity-a.affinity||a.id.localeCompare(b.id)).slice(0,limit)
  }
  function level(profile={},adaptation={}){
    const direction=String(adaptation?.direction||'')
    if(/harder|trade-off/.test(direction))return 'challenge'
    if(/review|define|step at a time|foundation|short|focus on one/i.test(direction))return 'foundation'
    return /advanced|expert/i.test(String(profile.level||''))?'challenge':/new|begin/i.test(String(profile.level||''))?'foundation':'standard'
  }
  function bridges(evidence,compare){
    const out=[],used=new Set()
    if(typeof compare!=='function')return out
    for(let i=0;i<evidence.length;i++)for(let j=i+1;j<evidence.length;j++){
      const a=evidence[i],b=evidence[j]
      if(a.sourceId===b.sourceId)continue
      const key=[a.sourceId,b.sourceId].sort().join('|');const c=compare(a.text,b.text)
      if(c)out.push({a,b,...c,key})
      else{
        const concepts=cases.filter(x=>x.keys.test(a.text)&&x.keys.test(b.text))
        if(concepts.length)out.push({a,b,key,relation:'theme',reason:'Both passages touch on '+concepts[0].label.toLowerCase()+'. This is a teaching link, not a claim that the authors agree.',score:1,common:[concepts[0].label]})
      }
    }
    return out.sort((a,b)=>b.score-a.score).filter(x=>{if(used.has(x.key))return false;used.add(x.key);return true}).slice(0,3)
  }
  return {select,level,bridges}
})()
if(typeof module!=='undefined')module.exports=Teaching
