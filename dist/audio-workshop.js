/* Source-grounded local lesson drafting, reviewable script, and local rendered WAV. */
const DayleafAudio=(()=>{
  const T=typeof module!=='undefined'?require('./teaching.js'):Teaching
  const M=typeof module!=='undefined'?require('./materials.js'):Materials
  const voices={
    af_heart:'Heart · warm American female',af_bella:'Bella · clear American female',af_nicole:'Nicole · soft American female',
    am_michael:'Michael · American male',bf_emma:'Emma · British female',bm_fable:'Fable · British male'
  }
  const modes={debate:'Two-host debate',solo:'Solo presenter',podcast:'Podcast'}
  const validMode=mode=>typeof mode==='string'&&Object.hasOwn(modes,mode)
  const modeLabel=mode=>modes[validMode(mode)?mode:'debate']
  const MODEL_URL='https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/4685882/onnx/model_quantized.onnx'
  const clean=t=>String(t||'').replace(/[\u0000-\u001f]+/g,' ').replace(/\s+/g,' ').trim()
  const smallWords=new Set('what where when why how then there with from about this that your have which their into does will more than were for and the are but can you not'.split(' '))
  const terms=t=>new Set(clean(t).toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)?.filter(x=>!smallWords.has(x))||[])
  const intersection=(a,b)=>[...a].filter(x=>b.has(x)).length
  const sentenceParts=text=>{
    const normalized=clean(text);if(!normalized)return [];
    if(typeof Intl.Segmenter==='function')return [...new Intl.Segmenter('en',{granularity:'sentence'}).segment(normalized)].map(x=>clean(x.segment)).filter(Boolean)
    return normalized.match(/[^.!?]+(?:[.!?]+|$)/g)?.map(clean).filter(Boolean)||[]
  }
  const focusSelector=()=>typeof LessonFocus!=='undefined'?LessonFocus:require('./lesson-focus.js')
  function extractEvidence(materials,query,limit=10){return focusSelector().select(materials,query,limit,{context:true}).evidence}
  // Original, practical counterarguments. The hypothetical situations are not claims about uploaded books.
  const counterpoints={
    capacity:{challenge:'I see the appeal of saying yes to the extra order. Turning away a buyer might mean losing money. Could the bakery promise the cake and simply work faster?',response:'A faster pace is not a plan unless the bakery knows it is possible. There is a difference between having a new order and having enough time to finish it. Rushing the first six cakes could put six existing promises at risk.',decision:'Offer the buyer a realistic choice before taking payment: a later date, or the same day only after checking that the extra time, ingredients and equipment really exist.'},
    money:{challenge:'The higher payment sounds attractive. Why not always choose the job with the highest price?',response:'The amount paid is only one part of the decision. Compare what remains after costs and then compare the hours each job takes. A job that leaves the same amount of money in fewer hours may be a better use of the owner’s time.',decision:'Do not count revenue as take-home money. List expenses, time and the amount left before deciding. Include other business costs before calling it profit.'},
    ownership:{challenge:'Wouldn’t sending a message to the whole team be quicker? Everyone can see it, so someone will surely take responsibility.',response:'Seeing a message and knowing it is your job are different. Two people may both wait for the other. A named owner, reply time and backup make the decision explicit rather than relying on hope.',decision:'Send the same test message when the usual owner is away. If the backup can find it and respond, the process works beyond the person who designed it.'},
    scope:{challenge:'The client may be happier if we add the extra pages without mentioning cost. Isn’t that just good service?',response:'Good service includes keeping the original promise. Extra work uses the same time and budget as work already agreed. If the team quietly adds tasks it can disappoint the client in a different way by missing the deadline.',decision:'Explain what changed before doing extra work. Give the client choices about timing, price or replacing work, then record their decision.'},
    contrast:{challenge:'I would keep the delicate palette. The light grey date fits the soft pink mood, and darkening it could make the design feel heavier. Could we make the date larger instead?',response:'Larger text may help, but pale grey can still fade into pale pink. The reader needs to find the date, not admire how subtle it is. Try a darker shade of the same grey at the same size. That changes contrast while keeping the overall palette.',decision:'Choose between larger pale text and darker text of the original size. Make both versions and show them at the intended size. Which version makes the date easiest to find? Keep the one that preserves the mood and still communicates clearly.'},
    design:{challenge:'The design looks expensive and memorable. Why change the order button if the owner loves the page?',response:'The page belongs to the business, but the person using it arrives with a job to do. Beautiful pictures help when they support that job. A clear test with a new visitor tells us whether the design helps rather than whether the designer likes it.',decision:'Give a new visitor one task. Observe where they hesitate, then change only what improves the task while preserving the design’s character.'},
    habits:{challenge:'One page sounds too small to make any difference. Wouldn’t an ambitious reading target create much more progress?',response:'An ambitious target is useful on days when the time is available. A small repeatable action is a different tool: it reduces the effort of beginning. You can go further on a free day without making a busy day feel like a failure.',decision:'Start with the small action after a reliable cue. Keep the bigger target for days when it fits, then judge the plan by whether you actually return to it.'},
    learning:{challenge:'If I understand a page while reading it, why spend time answering a question afterwards?',response:'Understanding while the answer is in front of you is a useful first step. Recalling it without the page is a separate check. If you cannot explain it yet, you have found something specific to review.',decision:'Try one question without the source, compare your answer and revisit only the part you missed. Use a different situation to check whether the idea transfers.'},
    decision:{challenge:'The quick option is tempting when there is a deadline. Why spend another hour testing a choice that might already work?',response:'The important detail is what happens if it fails. A short test may cost less time than a large mistake. If the worst consequence is small, a quick reversible trial can be sensible. If it affects a promise to someone else, prepare a backup first.',decision:'Name the cost of waiting, the likely downside of the quick choice and the point at which you switch to the backup. Then choose using the actual situation.'}
  }
  function explainSentence(text){
    const s=clean(text).replace(/[.!?]+$/,'')
    let m
    if((m=s.match(/^(If|When) (.{8,150}?),\s*(.{8,250})$/i)))return 'Notice the condition: '+m[2]+'. The suggested result is '+m[3]+'. The condition matters. Do not apply the result to a situation where the condition is absent.'
    if((m=s.match(/^(.{3,70}?)\s+(should|must|needs to)\s+(.{7,250})$/i)))return 'This is advice about an action, not proof that it always succeeds. The person or thing involved is '+m[1]+'. The action is to '+m[3]+'. In your own example, decide whether that action is possible and what would show it has been done.'
    if((m=s.match(/^(.{3,70}?)\s+(means|refers to|is defined as)\s+(.{8,250})$/i)))return 'Here the material defines '+m[1]+'. Try separating the term from its meaning. You should be able to explain '+m[3]+' without relying on the original wording.'
    if(/\bcontrast\b/i.test(s)&&/\b(?:background|headline|poster)\b/i.test(s))return 'In this example, contrast has a purpose: make the important text easy for the reader to spot. Check what the reader can actually find at the intended size.'
    if(/\b(?:because|therefore|so that|as a result)\b/i.test(s))return 'The passage gives a reason and a result. Before applying it, keep those two things separate: which fact is the reason, and what outcome does the writer connect it to?'
    if(/\b\d+(?:\.\d+)?\b/.test(s))return 'Keep the numbers and units exactly as they are. Ask what would change if one of those values changed. Do not assume the same result will hold in a different situation.'
    return 'Treat this as the author’s stated idea. To use it, explain the situation it describes in simple language and identify one action or observation that would test your understanding. The passage alone does not settle questions outside that situation.'
  }
  // A podcast is a friendly exchange, not a debate with different speaker labels.
  // These original reflections belong to imagined examples, not the learner's sources.
  const podcastReflections={
    contrast:'I can picture the improvement. The pink can still set the mood, while a darker date lets the reader find the information they came for. Such a small change can make the design much easier to use.',
    capacity:'That makes the plan feel much less stressful. Once the bakery has counted the hours, it knows what it can honestly promise. There is no need to guess or let one extra order upset the whole day.',
    money:'I like that we are looking at the money left, not just the impressive amount paid. It is easy to forget delivery and the time involved. Writing the numbers down makes the next job much easier to price.',
    ownership:'That would make the inbox feel clearer. There is one person who can act, a time they are working towards and someone to help if they are away. Everyone knows what happens next.',
    scope:'I like the way that keeps the conversation friendly while protecting the job. The extra pages are not a problem to hide. They are something both sides can agree on before work continues.',
    design:'The pictures can still be beautiful. The important part is whether a real person can finish the task. Asking a visitor to find the button gives the designer useful information instead of another opinion.',
    habits:'One page feels manageable, even on a busy morning. It is a starting point rather than a demand for a perfect day. The small action belongs next to something that is already part of the routine.',
    learning:'That explains why closing the book matters. What feels familiar while reading is not always easy to remember tomorrow. The short question shows which bit needs another look.',
    decision:'Putting the two options beside each other makes the problem less overwhelming. A small check can reveal what might go wrong while there is still time to make a change.'
  }
  // Original worked situations: each asks for a different decision or calculation.
  // These are illustrations, never extra facts about the learner's books.
  const deeperCases={
    contrast:[
      ['A menu board in a busy café has three drink sizes. The names use dark lettering, but the prices are pale cream on a beige background. A visitor looks at the menu from the counter rather than close to the screen.','Which part of the menu is hardest to use, and what change should we try first?','Make the prices easy to distinguish while keeping the cream and beige palette elsewhere. Use a darker shade only for the information people need to compare. Keep the size and position unchanged for the first test. Ask three people to find the medium size price from the counter and note whether they hesitate.','We could instead move the prices into another column. That might help alignment but it does not make pale letters distinct from their background. Change one thing first so we know what helped.','If the board looks readable on a laptop but not in the café, test the actual board again under its normal lighting. A design preview is not the same reading situation.'],
      ['A sale card is divided into a white upper half and a photograph below. A white discount number looks crisp over a dark coat but disappears when the photograph changes to a cream shirt. The shop wants to reuse the same layout.','What happens when the next photograph has a different background?','The shop can keep the photographs and maintain a consistent place for the number. Try a small opaque or sufficiently distinct area behind the number, or move it into the plain upper section. Preview several photographs before approving the template. We are not judging one attractive example in isolation.','Changing every number to black could solve the cream shirt but cause the opposite trouble on the dark coat. A stable reading area supports the text across both photographs.','Make two sample cards using the lightest and darkest pictures in the gallery. If the number remains easy to find on both, the template is more useful.'],
      ['Imagine a poster in an exhibition. The title is black, the subtitle is charcoal and a small instruction is the only bright green detail. The instruction tells visitors where to enter. It may stand out as a colour but be difficult to read on a pale background.','Is a bright colour automatically a clear choice for useful text?','Look at the instruction and its immediate background. Compare a darker green version with the original while keeping the words and size the same. Ask a visitor to point to the entrance instruction before you tell them where it is. If the darker version is easier to locate, the colour change is doing a useful job.','The green version may be important to the brand. Preserve green in other objects and use a suitable shade for the small instruction rather than treating colour choice as all or nothing.','Now imagine the same design in grayscale. Check whether the instruction still has enough visible distinction to communicate without depending only on recognising green.'],
      ['A phone shows a form with an active Send button and an inactive button. Both are muted grey. The active one is only slightly lighter, so a person cannot tell whether the form is ready to submit.','Would you change just the active button or make the status clearer in another way?','First make the active button clearly distinct from its background. Then add a visible difference in the inactive state, such as a clear label explaining what is missing. The test is whether a learner can recognise the next available action without guessing. Use contrast along with information, rather than assuming appearance alone tells the whole story.','Making both buttons brighter might make each one easier to see while leaving the difference between their states unclear. Decide what the person needs to distinguish.','Check the unfinished and finished form states side by side. Ask the person to predict which button works and why.'],
      ['A designer receives two versions of a timetable. One is very high contrast everywhere; the other uses a quiet neutral palette with a stronger contrast on class times and headings. Both are readable at full size.','How would you choose which version helps the reader find a class time?','Give people the same realistic question: find the Tuesday ten o’clock class. Use the intended phone size and notice the first place they look. The goal is clear information, not maximizing the contrast of every decoration. The stronger distinction belongs where the reader needs it, while supporting details can still remain legible.','The first version may be appropriate when many details are equally important. The second may be clearer when one class time is the immediate task. Compare rather than choosing based only on taste.','Try the test with another person and a different class time. A useful result should not depend on memorising the first answer.']
    ],
    money:[
      ['Imagine a designer charges $500 for a small job. They spend $80 on materials, $40 on transport and $30 on a tool used just for that job. They will also use three hours of their own time.','Before paying for other business expenses, what amount remains?','Start with $500. Subtract $80 to get $420, then $40 to get $380, then $30 to get $350. That $350 is the amount remaining after the stated direct costs. It is not automatically the owner’s final personal income. Other expenses, taxes and any chosen pay for their time still need to be accounted for.','A client offering $600 may sound better, but if the second job adds $200 of direct costs, it can leave less. Always compare the amount remaining on the same basis.','Write down what is included in each set of costs. An unknown cost is not the same as zero.'],
      ['Two imaginary freelance jobs are available. Job One pays $400 and uses $100 in direct costs over ten hours. Job Two pays $280 and uses $40 in direct costs over four hours.','Which job leaves more money, and which gives more money for each hour?','Job One leaves $300 after direct costs, or $30 per hour. Job Two leaves $240 after direct costs, or $60 per hour. Job One leaves more money overall, but Job Two leaves more for each hour. The better choice depends on available work and other expenses. The comparison does not promise another job will arrive.','If only one job is likely to be available this month, the total amount left may matter most. If the spare six hours can be used for confirmed paid work, the second choice may be more useful.','Compare total income, direct costs and hours separately. Decide what you would do with the time saved before treating it as money already earned.'],
      ['A shop owner plans to sell twenty gift boxes for $15 each. Each box uses $6 of supplies and $2 in packing. There is a one-time $40 table fee for the event.','What would be left if the shop sold all twenty boxes?','Twenty times fifteen is $300 of sales. Each box has eight dollars of direct cost, and twenty boxes cost $160. Subtract that and the forty-dollar fee. One hundred dollars remains before any other expenses. If only ten boxes sell, the total sales are $150. The twenty boxes already made still cost $160 and the fee still costs $40. That would leave a $50 shortfall in the cash calculation. The remaining boxes may have value later but are not money received today.','It is tempting to calculate only the successful sale of all twenty. A prudent owner also checks what happens if fewer people buy.','Before committing, write the expected sales, a lower sales example and the total costs that will still have to be paid.'],
      ['Imagine that a job finished this month has a price of $900 and costs of $250. The client has paid a $300 deposit and promises the remaining $600 next month.','Does the money received today tell the whole story about the job?','The completed job has an agreed price of $900 and the stated direct costs are $250. That leaves $650 before other costs if the full payment arrives. Only $300 has actually been received so far. If the costs have already been paid, $50 of that money remains today. Keep the completed work comparison separate from the cash currently available. The promised balance is not cash in the bank.','A business can have profitable completed work and still run out of money to pay a bill today. It should not count the unpaid $600 as money ready to spend.','List the date a payment is due, the date expenses must be paid and the money received. Check the dates before buying anything else.'],
      ['A maker normally sells a product for $50. It costs $28 to make and deliver. A discount would lower the selling price to $40. A supplier says a cheaper material could lower the cost to $23.','How much would remain in the two discounted versions before other expenses?','At $40 with a $28 cost, twelve dollars remains. At $40 with a $23 cost, seventeen dollars remains. The original price of $50 and $28 cost leaves twenty-two dollars. The cheaper material may help the numbers, but its quality and delivery need to meet the promise made to the buyer. Test a small sample before switching.','A discount can help attract sales, but the owner must compare what remains per sale with what it costs to deliver the promise. More orders can increase the amount of work without increasing what remains by the same amount.','Try the calculation using an actual product you know. Change only one price or cost at a time, and compare the result before deciding.']
    ],
    capacity:[
      ['A decorator has six hours available and three appointments of two hours each. A new enquiry needs one hour, plus thirty minutes of preparation.','Can the decorator safely offer a confirmed slot today?','The existing three appointments use all six hours. The new work needs another hour and a half. List the real preparation time before promising a slot. Offer another available date unless a confirmed change frees enough time.','A shorter appointment could create space, but only if the client agrees and the quality of the original work is not reduced.','Check the schedule again after any change; do not use time that has not actually been freed.'],
      ['A team has two people and one machine. Each order needs one hour of machine time. The machine can run four hours before collection. Five orders are due.','Does the second team member solve the time problem?','Two people may prepare orders in parallel, but the one machine can complete only four hours of work. The fifth order needs an additional machine hour. Check whether another suitable machine is free, or revise the agreed collection date.','Adding another person might speed up packing but not the machine step. Identify the resource that limits the work before paying for extra help.','Draw the two stages, preparation and machine time, and write the time available beside each.']
    ],
    ownership:[
      ['A buyer asks for a replacement on Monday. A support worker forwards the email to the stock team, which assumes the support worker will reply.','Who should own the reply while stock is checked?','Name one person to send the response and state when it is due. The stock team can provide the answer while the support worker keeps responsibility for replying. The buyer receives one clear update rather than being passed between teams.','Giving the stock team access to the inbox does not by itself decide who replies. Agree the handover explicitly.','Test the same process when the first worker is away. The backup should know what is still waiting.'],
      ['A project plan says “Send final pictures on Friday.” Three people can edit pictures, but only one can approve the final selection.','What information is missing from the plan?','Name who chooses the final pictures, who sends them to the client and by what time. If the approver is away, name a person who can make the decision. Keep the approval separate from delivery but show how they depend on each other.','Naming everyone as responsible may seem fair, but the next action is still unclear. One clear owner can coordinate with the others.','Read the task as if you had never worked on it. Could you tell who does what next?']
    ],
    scope:[
      ['A business hires a designer for a logo and one packaging label. The owner later asks for three social media pictures before launch.','What should the designer check before agreeing?','Check what was originally included and how much time the new pictures need. Offer an updated price or a later delivery date. If the owner wants the original price, agree which work can be replaced. Record the decision before starting the additional work.','Helping the client might be worthwhile, but quietly accepting more work changes the original promise. Explain the choices kindly.','Write the final list of deliverables and who agreed to it, so neither side has to rely on memory.'],
      ['A team has a fixed budget and finishing date. A client requests a new report that would take two days.','What would make an acceptable change realistic?','Compare the new report with the work already planned. Find whether a less important task can move later or whether the client can agree more time. The decision should preserve the work that matters most to the client within the actual budget.','Simply shortening testing may create a new problem if it means errors go unnoticed. Check consequences before removing a task.','Record what is included, what will wait and what the client should expect on the promised date.']
    ],
    design:[
      ['A visitor opens an online appointment page while walking to work. The first screen shows a large image and three equally prominent buttons. None says how to choose a time.','Which change would make the next step clearer?','Keep the useful image, then make the booking action easy to recognise. Use a label that says what happens next, such as Choose a time. Ask a new visitor to book a sample appointment without paying or submitting a real request. Observe the first action they take.','Removing the image completely might make the page more direct but loses useful context. Try improving the next step before making a large visual change.','Check both a narrow phone and a larger screen. Keep the choice readable and usable on each.'],
      ['A product page shows six close-up pictures but the size and delivery information are hidden below them. A buyer needs the product before a birthday.','Which information helps this person decide first?','Keep the strong pictures, but place the size and delivery estimate where the buyer can find them before committing. Ask someone to check if it would arrive in time. Observe where they search rather than telling them where the answer is.','Different people may use different details. The test question should reflect a real decision, not ask whether the page looks nice.','Try a second task with a different product size. Confirm the important information is consistently placed.']
    ],
    habits:[
      ['A learner plans to read for an hour each evening. On three evenings they finish work late and skip the lesson entirely.','How can the next plan make beginning easier?','Choose a much smaller repeatable action for busy evenings, such as reading a paragraph after brushing your teeth. Keep the hour as an optional longer session when time allows. Observe whether the learner returns the next day rather than demanding a perfect streak.','A long session is useful when possible. A short action protects the habit when the day changes.','Write down the ordinary event that reminds you to begin and one backup for days it does not happen.'],
      ['A person wants to review a lesson each morning but their notes are in a different bag every day. They often forget where the notes are.','What would remove one obstacle before study time?','Place a small study question in a reliable location, or save it beside the usual morning task. Make the next action easy to see. Once the materials are reachable, decide how much time the day allows.','Setting a louder reminder may not help if the notes are still hard to find. Change the environment as well as the reminder.','Test the setup on a busy morning and revise it when the first action is still difficult.']
    ],
    learning:[
      ['A learner reads the same explanation three times and recognises every sentence. The next day they cannot explain it without opening the book.','What is a better check than another identical reading?','Pick a question that asks for the meaning or a real example. Close the book, answer and then reopen it to compare. Note what was missing. Review only that part and try a new example the next day.','Recognition tells us a sentence feels familiar; recalling it tests whether we can retrieve the idea. Both can be useful at different stages.','Choose one answer you missed and convert it into a question for tomorrow.'],
      ['A learner can repeat a definition but struggles when asked to apply it to a situation at work.','What practice would show whether the idea transfers?','Design a new example with one changed condition. Ask the learner to explain which part of the original idea still applies. Compare their reasoning with the original passage rather than marking the example correct because it sounds familiar.','A memorised definition may be an important starting point. The new case checks a separate ability: recognising the idea in use.','Try one example from your own day and explain why the source supports your choice.']
    ],
    decision:[
      ['A team can either replace a process this week or run a small trial with one order first. Changing everything would affect ten orders.','Which facts would help the team decide whether to run the trial?','Check the downside if the new process fails, the time the trial takes and whether the remaining orders can still be completed. A trial with one realistic order can reveal mistakes before they affect the others. Decide what outcome would justify the change.','If the old process is already failing badly, waiting may have a cost too. Compare the consequence of waiting with the consequence of the trial.','Write the trigger for returning to the old method before starting.'],
      ['A supplier can deliver faster at a higher price, or deliver later at a lower price. The client has a fixed collection date.','What matters beyond the price difference?','Check which delivery date leaves enough time for the work after receiving the materials. Estimate any extra expense if the later supply causes a missed collection. Compare the actual available time and the consequences, then choose.','The cheaper choice may be sensible if both deliveries arrive with enough time. A higher price does not automatically make a better option.','Write the final date, the time needed after delivery and the deadline for switching to a backup.']
    ]
  }
  function expandLesson(turns,say,examples,mode,n){
    if(n<8||!examples.length)return
    const budget=n*140-110
    const transitions={solo:['Let’s test the idea in a different imagined situation. ','Try applying it to another imagined example. ','Imagine the idea in a different setting. ','Consider a new imagined situation. ','Here is one last imagined worked example. '],podcast:['Here’s another imagined everyday example. ','Let’s picture a different imagined situation. ','This reminds me of an imagined case. ','We can try a new imagined example together. ','Before we finish, picture this. '],debate:['Let’s examine a different imaginary case. ','Here is another imagined choice to test. ','Consider this imagined, more difficult decision. ','Imagine putting these approaches side by side again. ','One final imagined decision is worth examining. ']}
    let applied=0
    const total=()=>turns.reduce((sum,t)=>sum+wordCount(t.text),0)
    // A source-heavy lesson already approaching its target doesn't need extra cases.
    // Use the strongest selected example first, then spread the additional time.
    const cases=examples.flatMap(x=>(deeperCases[x.id]||[]).map((c,i)=>({c,i,id:x.id}))).sort((a,b)=>a.i-b.i)
    for(const {c} of cases){
      const [situation,question,answer,alternative,variation]=c
      const block=wordCount(c.join(' '))+45
      if(total()+block>budget||turns.reduce((sum,t)=>sum+t.text.length+12,0)+c.join(' ').length+300>32500)break
      const transition=transitions[mode][applied%transitions[mode].length];applied++
      if(mode==='solo'){
        say('A',transition+situation)
        say('A',question+' Take a moment to decide before I work through it.')
        say('A',answer)
        say('A',alternative)
        say('A',variation)
      }else if(mode==='podcast'){
        say('A',transition+situation)
        say('B',question)
        say('A',answer)
        say('B',alternative)
        say('A',variation)
      }else{
        say('A',transition+situation+' '+question)
        say('B',alternative)
        say('A',answer)
        say('B',variation)
      }
    }
  }
  // Only an allow-listed learning aim can affect the spoken exercise. No
  // personal name, profile background, free-form interests or targets are added here.
  function goalTeachingAction(profile={}){
    return ({
      'Understand ideas':'Pause and explain the main idea as if you were teaching it to a beginner. Say why it matters, then check the source for anything you missed.',
      'Prepare for a test':'Try one question without looking at the notes. Explain why you chose your answer, then compare it with the exact passage.',
      'Apply it at work':'Pick one work decision you need to make. Write two possible choices, use the source to explain your preferred choice and decide how you will check the result.',
      'Make something useful':'Choose one small task that uses the idea. Make a first version, compare it with the source and improve one detail.',
      'Build a steady habit':'Choose a small recall question to revisit tomorrow. Attach that little practice to an ordinary part of your day and keep the next step manageable.'
    })[profile.studyGoal?.intention]||''
  }
  function goalDirection(profile={}){
    const L=typeof Learner!=='undefined'?Learner:typeof module!=='undefined'?require('./learner.js'):null
    return goalTeachingAction(profile)?L?.goalDirection?.(profile)||'':''
  }
  function podcastDraft({title,style,profile,evidence,examples,links,n,overview}){
    const turns=[],used=new Set(),shown=new Set(),explained=new Set()
    const say=(speaker,text)=>{const value=clean(text);if(value)turns.push({speaker,text:value})}
    const first=examples[0]
    say('A','Welcome to the Day Leaf podcast. Today we’re talking about '+title+'. Let’s take the idea out of the notes and see where it shows up in everyday life.')
    const open=['Let’s follow a question together and see where it leads.','Let’s put the idea into a few clear steps we can remember.','Let’s make this practical with a small example we can try.','Let’s picture someone meeting this idea in an ordinary part of their day.']
    say('B',(open[profile.type]||'I’m curious about how this idea works outside the page.')+(style==='foundation'?' We can take it one step at a time.':'')+' What does the source actually say?')
    beginDecision(say,overview?null:deadlineDecision(evidence),shown)
    let lastSource=''
    const quote=e=>{const lead=e.sourceId===lastSource?'': 'Here’s a line from '+e.title+(e.location?', '+e.location:'')+': ';lastSource=e.sourceId;return lead+e.text}
    for(let i=0;i<evidence.length;i++){
      const e=evidence[i];if(shown.has(e.text))continue
      const speaker=i%2?'B':'A',other=speaker==='A'?'B':'A'
      say(speaker,quote(e));shown.add(e.text)
      const peer=links.find(l=>(l.a.text===e.text||l.b.text===e.text)&&!used.has(l))
      if(peer){
        const match=peer.a.text===e.text?peer.b:peer.a
        if(!shown.has(match.text)){say(other,quote(match));shown.add(match.text)}
        say(speaker,'These are different materials. '+peer.reason.replace(/[.!?]+$/,'')+'.')
        say(other,peer.relation==='difference'?'We can put the two excerpts beside each other and notice which conditions might explain the difference. Neither needs to be turned into an argument.':'That gives us two passages to learn from. We can keep the shared idea and read each passage in its own setting.')
        used.add(peer)
      }else{
        const definition=clean(e.text).replace(/[.!?]+$/,'').match(/^(.{3,70}?)\s+(means|refers to|is defined as)\s+(.{8,250})$/i)
        const explanation=definition?'So in these notes, '+definition[1]+' means '+definition[3]+'. That is the meaning to remember.':explainSentence(e.text)
        if(!explained.has(explanation)){say(other,explanation);explained.add(explanation)}
      }
    }
    if(evidence.some(e=>e.sourceId!==evidence[0].sourceId)&&!links.length)say('B','There are several different materials here. We have not found a reliable shared claim. It’s fine to keep the useful points separate.')
    for(const [i,x] of examples.entries()){
      say(i%2?'B':'A',i?'Another imagined example makes this easier to remember. '+x.situation:'Now let’s try an imagined example, separate from the source. '+x.situation+' '+x.question)
      say(i%2?'A':'B',i?x.question+' '+x.term:'So how would we handle it in practice?')
      say(i%2?'B':'A',x.answer)
      say(i%2?'A':'B',podcastReflections[x.id]||'That example turns the idea into something we can notice and try in an ordinary day.')
      if(style!=='foundation'&&(style==='challenge'||n>=8)){
        say(i%2?'B':'A','Here’s a way to take it one step further. '+x.harder)
        say(i%2?'A':'B','That gives us a useful follow-up: check the result in the new situation before assuming it will be the same.')
      }
    }
    expandLesson(turns,say,examples,'podcast',n)
    if(!first){
      say('A','Think of one ordinary situation where you might explain '+title+' to someone. Start with the point from your material rather than inventing a new fact.')
      say('B','Picture yourself checking that point in real life. What would you need to observe or do? Make a short note of any detail the material has not answered yet.')
    }
    if(first){
      say('B','Before we go, here is something you can try today. '+first.action)
      say('A','Pause and try answering the imagined example without your notes. '+first.question)
      say('B','Then check the words of the source and see whether your answer still fits. It is okay if you need a second look.')
    }else{
      say('A','Pause and explain today’s idea in your own words.')
      say('B','Compare it with the passage from '+evidence[0].title+'. Choose one small way to use the idea and one detail to look up again.')
    }
    const goalAction=goalTeachingAction(profile);if(goalAction)say('B',goalAction)
    if(profile.shareBackground&&profile.interests)say('B','You could even try this in '+clean(profile.interests).split(',')[0]+', an interest you chose.')
    say('A','That’s all for this Day Leaf podcast. Take the useful idea into your day and come back to the source when you want to refresh it.')
    return {turns,used}
  }
  // Transfer is an application exercise, never a claim that the source
  // contains facts about the learner's unrelated goal. Every analogy names
  // a real passage and separates its wording from our invented example.
  function referenceExcerpt(m){
    const hit=focusSelector().select([m],'',1).evidence[0]
    if(hit)return hit
    for(const p of M.passages(m).slice(0,500)){
      const text=clean(p.text).slice(0,500)
      if(text)return {sourceId:String(m.id||''),title:clean(m.title)||'Source',location:clean(p.location)||'Passage',text,score:1}
    }
    return null
  }
  function diverseEvidence(evidence,materials,limit,allowAny){
    const first=[],keys=new Set(),seen=new Set()
    for(const m of materials.filter(Boolean)){
      const e=evidence.find(v=>v.sourceId===String(m.id||''))||(allowAny?referenceExcerpt(m):null)
      if(e&&!keys.has(e.sourceId)&&first.length<limit){first.push(e);keys.add(e.sourceId);seen.add(e.sourceId+'|'+e.location+'|'+e.text)}
    }
    return [...first,...evidence.filter(e=>!seen.has(e.sourceId+'|'+e.location+'|'+e.text))].slice(0,limit)
  }
  function transferTurns(evidence,requested,mode,additional=false){
    const question=clean(requested).slice(0,180),target=question.replace(/[?!.]+$/,'').trim(),out=[],say=(speaker,text)=>out.push({speaker:mode==='solo'?'A':speaker,text:clean(text)})
    if(!target||!evidence.length)return out
    say('A','Our learning question is: '+question+(/[?!.]$/.test(question)?'':'.')+(additional?' The direct passages address this topic. These additional sources offer ideas to test, not extra proof.':' These materials approach a different subject. Let’s look for ideas we can borrow and test, not pretend the book gives a direct answer.'))
    const property=/\b(realtor|real estate|property agent|estate agent|selling homes|house sales)\b/i.test(target)
    const rules=[
      {re:/\b(ingredients?|prepar(e|ed|ation|ing)|recipe|chop|mix|measure|weigh|portion)\b/i,principle:'Prepare the pieces before carrying out a task.',apply:property?'Imagine arranging a house viewing: check the property description, permission for pictures, viewing time and contact details before the visitor arrives. Make a checklist and tick each item off.':'Prepare the information, materials and people you need for '+target+' before trying the first small task.'},
      {re:/\b(time|minutes?|hours?|cook|bake|heat|simmer|boil|wait|rest|schedule)\b/i,principle:'Pay attention to the order and timing of actions.',apply:property?'Imagine a buyer requests a viewing. Agree on a time, check access and set a reminder to confirm the visit the day before. After the visit, follow up when promised.':'Put the steps toward '+target+' in order. Set one realistic time and a reminder, then check whether the result was ready when needed.'},
      {re:/\b(serv(e|ed|ing)|taste|prefer|guest|diet|allerg|adjust|choice)\b/i,principle:'Adjust the result to the person who will use it.',apply:property?'Ask the buyer which area, budget and practical needs matter most before showing listings. Compare two suitable options and ask which feature actually helps them.':'Ask a person affected by '+target+' what they need. Try one small adjustment based on their answer and check whether it helps.'},
      {re:/\b(iron|vitamin|nutrient|nutrition|protein|fibre|fiber)\b/i,principle:'Plan the resources you need rather than assuming one ingredient solves everything.',apply:property?'An imagined realtor could plan adequate breaks and ordinary meals around viewings, alongside skills practice and client preparation. The passage does not establish that eating iron or any nutrient makes someone better at real estate.':'Consider ordinary planning and self-care alongside the skills you need for '+target+'. A food passage is not evidence that a nutrient improves professional performance.'}
    ]
    const chosen=[]
    for(const rule of rules){const matches=evidence.filter(v=>rule.re.test(v.text));const e=matches.find(v=>!chosen.some(item=>item.e.sourceId===v.sourceId))||matches.find(v=>!chosen.some(item=>item.e.text===v.text))||matches[0];if(e)chosen.push({e,...rule})}
    if(!chosen.length){
      const e=evidence[0]
      say('A','What the source says, from '+e.title+', '+e.location+': '+e.text)
      say('B','How might this help with '+target+'? A direct connection is not clear. Here is an exercise: pick one detail from that sentence, ask whether the same kind of observation or decision exists in your goal, and write down one difference.')
      say('A','Only use an analogy that survives that check. If the difference is important, set this example aside and look for a source that directly covers your question.')
    }else for(const item of chosen.slice(0,4)){
      say('A','What the source says, from '+item.e.title+', '+item.e.location+': '+item.e.text)
      say('B','Here is one possible principle to borrow, not a quotation: '+item.principle)
      say('A','How you could use this: '+item.apply+' This is an imagined application, not advice from the source.')
      say('B','Before using the idea, ask what is different in the new situation. What one result could you check?')
    }
    const represented=new Set(chosen.map(v=>v.e.sourceId));if(!chosen.length)represented.add(evidence[0].sourceId)
    for(const item of evidence){if(represented.size>=8)break;if(represented.has(item.sourceId))continue;represented.add(item.sourceId)
      say('A','Another selected reference, from '+item.title+', '+item.location+': '+item.text)
      say('B','Could this detail give us a new question for '+target+'? Try comparing the situation in this source with your goal, and keep only an analogy you can actually explain and test.')
    }
    if(property)say('A','For real estate, find out the actual qualifications, registration requirements and local rules from the relevant authority before representing clients. The material we just used does not establish those requirements.')
    say('A','Your next step: write one action that brings you closer to your goal and that you can test this week. Keep the source idea separate from any new facts you still need to verify.')
    return out
  }
  // A bounded worked decision from the actual notes. Extract quantities only
  // from a single scheduling passage; never combine measurements across sources.
  function deadlineDecision(evidence){
    const words={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12}
    const quantity=t=>{const m=t.match(/\b(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (?:available |remaining |more )?(hours?|minutes?|days?)\b/i);return m?{value:words[m[1].toLowerCase()]??Number(m[1]),unit:m[2].toLowerCase().replace(/s$/,'')}:null}
    for(const anchor of evidence){
      const budget=quantity(anchor.text)
      if(!budget||!/\b(?:available|remaining|left)\b/i.test(anchor.text))continue
      const context=evidence.filter(e=>e.sourceId===anchor.sourceId&&e.location===anchor.location&&e!==anchor)
      const items=context.map(e=>({e,q:quantity(e.text),name:e.text.match(/^(.+?)\s+(?:takes?|requires?|needs?)\s+/i)?.[1]})).filter(x=>x.q&&x.q.unit===budget.unit&&x.name)
      if(items.length<2)continue
      const permission=context.find(e=>/\b(?:accept|approve|allow|agree)\w*\b/i.test(e.text)&&/\bwithout\b/i.test(e.text))
      const excluded=permission&&items.find(x=>permission.text.toLowerCase().includes(x.name.toLowerCase().replace(/^the /,'')))
      const total=items.reduce((a,x)=>a+x.q.value,0)
      if(!excluded||total<=budget.value)continue
      const needed=total-excluded.q.value
      if(needed>budget.value)continue
      const measure=n=>n+' '+budget.unit+(n===1?'':'s')
      return {anchor,items,permission,question:'Given the time available, which work can be finished before the deadline?',answer:'The source’s estimates add up to '+measure(total)+', which is '+measure(total-budget.value)+' beyond the available time if the tasks are done one after another. Leaving '+excluded.name.toLowerCase()+' out for now gives '+measure(needed)+' of work and '+measure(budget.value-needed)+' left. That is a possible plan based on the supplied estimates, not a promise that the work will finish on time.'}
    }
    return null
  }
  function beginDecision(say,decision,shown){
    if(!decision)return
    const {anchor,items,permission,answer,question}=decision
    say('A',question+' In '+anchor.title+', '+anchor.location+', the notes say: '+anchor.text)
    say('B',items.map(x=>x.e.text).join(' ')+' '+permission.text)
    say('A',answer)
    say('B','What if one task takes longer than expected? Check how much spare time remains and confirm the postponed work with the client.')
    for(const item of [anchor,...items.map(x=>x.e),permission])shown.add(item.text)
  }
  function lessonResult({turns,evidence,examples,links,style,mode,n,overview=false,title,requested='',related=[]}){
    if(overview&&requested)turns.splice(1,0,...transferTurns(evidence,requested,mode))
    if(related.length&&requested)turns.splice(Math.max(1,turns.length-1),0,...transferTurns(related,requested,mode,true))
    const script=turns.map(t=>mode==='solo'?t.text:'Host '+t.speaker+': '+t.text).join('\n\n')
    const estimatedMinutes=estimate(script)
    const warning=estimatedMinutes<n?'The focused source passages and imagined practice examples support about '+estimatedMinutes+' min of audio at the default speed, not the '+n+'-min target. Create this shorter lesson or add more relevant material to the learning session.':evidence.length<3?'Only a few relevant passages were found. The lesson uses an imagined example for practice, not extra source facts.':''
    return {script,evidence:[...evidence,...related.map(e=>({...e,applicationOnly:true}))],examples,links,style,mode,warning,targetMinutes:n,estimatedMinutes,overview,title,requested,related}
  }
  function build({session={},materials=[],profile={},minutes=5,adaptation=null,sourceOnly=false,includeRelated=false,solo=false,mode=solo?'solo':'debate'}={}){
    mode=solo?'solo':validMode(mode)?mode:'debate';solo=mode==='solo'
    let title=clean(session.title)||'Your learning topic';const goal=clean(session.focus||session.goal)||'Understand and apply the idea'
    const n=Math.max(1,Math.min(30,Number(minutes)||5)),style=T.level(profile,adaptation)
    const limit=Math.min(85,Math.max(3,Math.ceil(n*2.7)))
    const chosen=sourceOnly?materials.slice(0,1):materials
    let selected=focusSelector().select(chosen,sourceOnly?'':session,limit,{context:true}),overview=false
    if(!selected.evidence.length){
      selected=focusSelector().select(chosen,'',limit)
      // A short label or long unpunctuated passage may not qualify as a full
      // sentence; preserve exact excerpts instead of dropping the material.
      if(!selected.evidence.length){
        const groups=chosen.filter(Boolean).map(m=>M.passages(m).slice(0,500).flatMap(p=>(clean(p.text).match(/.{1,500}(?:\s|$)|.{1,500}/gu)||[]).map(clean).filter(Boolean).map(text=>({sourceId:String(m.id||''),title:clean(m.title)||'Source',location:clean(p.location)||'Passage',text,score:1}))))
        selected.evidence=[];for(let i=0;selected.evidence.length<limit&&groups.some(g=>g[i]);i++)for(const g of groups)if(g[i]&&selected.evidence.length<limit)selected.evidence.push(g[i])
      }
      overview=!sourceOnly&&selected.evidence.length>0
      if(overview)title='Overview of your selected materials'
    }
    selected.evidence=diverseEvidence(selected.evidence,chosen,limit,overview||sourceOnly||!selected.scope.explicit)
    // When sentence selection found nothing, recover exact short fragments per source.
    if(!selected.evidence.length){selected.evidence=diverseEvidence([],chosen,limit,true);overview=!sourceOnly&&selected.evidence.length>0;if(overview)title='Overview of your selected materials'}
    const evidence=[]
    let evidenceWords=0,evidenceChars=0;const representedRefs=new Set()
    for(const e of selected.evidence){const w=wordCount(e.text)+14,c=e.text.length+Math.min(220,e.title.length+e.location.length)+150
      if(evidence.length&&(evidenceChars+c>26000||representedRefs.has(e.sourceId)&&evidenceWords+w>n*140*.92))continue
      evidence.push(e);representedRefs.add(e.sourceId);evidenceWords+=w;evidenceChars+=c
    }
    if(!evidence.length)return {script:'',evidence:[],examples:[],links:[],style,mode,warning:'Let’s get some words from your material. Add notes, a transcript or your own script to start.',targetMinutes:n,estimatedMinutes:0}
    // Hypothetical examples are chosen from the selected topic and selected passages only.
    const topic=sourceOnly||overview?'':selected.scope.basis||title,examples=!overview&&deadlineDecision(evidence)?[]:T.select([topic,...evidence.map(e=>e.text)].join(' '),profile,style==='foundation'?1:Math.min(3,Math.max(1,Math.floor(n/7)+1)))
    const links=T.bridges(evidence,M.comparison)
    // Exact matches keep priority. Optional extra references are borrowed as
    // separate analogies, never included in direct examples or shared claims.
    const usedSources=new Set(evidence.map(e=>e.sourceId))
    const related=includeRelated&&!sourceOnly&&!overview?chosen.filter(m=>m&&!usedSources.has(String(m.id||''))).map(referenceExcerpt).filter(Boolean).slice(0,Math.min(8,Math.max(0,85-evidence.length))):[]
    const requested=overview||related.length?(clean(session.focus||session.title)||title):''
    if(mode==='podcast'){
      const draft=podcastDraft({title,style,profile,evidence,examples,links,n,overview})
      return lessonResult({turns:draft.turns,evidence,examples,links:[...draft.used],style,mode,n,overview,title,requested,related})
    }
    const bridgesUsed=new Set(),turns=[],shown=new Set(),explanations=new Set()
    const add=(speaker,text)=>{const value=clean(text);if(value)turns.push({speaker:solo?'A':speaker,text:value})}
    const first=examples[0];let lastSource=''
    const quote=e=>{const lead=e.sourceId===lastSource?'':'In '+e.title+', '+(/\b(?:page|chapter|section|part)\b/i.test(e.location)?e.location+', ':'')+'the material says: ';lastSource=e.sourceId;return lead+e.text}
    const openings=['Follow one question through the materials: what does this idea help us decide?','Here is our plan: understand the idea, examine a real choice and finish with one action.','Imagine doing the task yourself. We will work through the first example and then test a change.','Keep the opening situation in mind. Notice how the choices change the outcome.']
    if(solo){
      add('A','Welcome. In this lesson I’ll guide you through '+title+'. We’ll look at what your material says, try it in an imagined situation, then check what you can do with it.')
      if(openings[profile.type])add('A',openings[profile.type])
      if(style==='foundation')add('A','Let’s begin with the meaning of one idea. Use ordinary words before trying to memorise the name.')
    }else{
      add('A','Welcome. Today we’re taking a closer look at '+title+'. I want to understand what the material actually supports, and which practical choice it points to.')
      add('B','I’ll test the idea from another angle. A rule that sounds good in a book might not suit every real situation. Let’s work out when it helps and what could change our choice.')
      if(openings[profile.type])add('B',openings[profile.type])
      if(style==='foundation')add('A','Start with one decision and use ordinary words. We can learn the technical name after the meaning is clear.')
      if(style==='challenge')add('B','Let’s also test the limits of the idea. When would a reasonable person choose a different approach?')
    }
    // Explain each selected source once. When two sources connect, state the
    // actual textual relationship, not an invented disagreement.
    beginDecision(add,overview?null:deadlineDecision(evidence),shown)
    const max=evidence.length
    for(let i=0;i<max;i++){
      const e=evidence[i];if(shown.has(e.text))continue
      shown.add(e.text);add('A',quote(e))
      const peer=links.find(l=>(l.a.text===e.text||l.b.text===e.text)&&!bridgesUsed.has(l))
      if(peer){
        const other=peer.a.text===e.text?peer.b:peer.a
        if(!shown.has(other.text)){add(solo?'A':'B','A second passage in '+other.title+' says: '+other.text);shown.add(other.text)}
        add('A','These are different materials. '+peer.reason.replace(/[.!?]+$/,'')+'.')
        if(solo)add('A','Read both in context. Ask which condition or example matters before you apply either point.')
        else{
          add('B',peer.relation==='difference'?'Could the two excerpts both be right in different situations? What conditions or units should we check?':peer.relation==='complementary'?'The explanation makes sense on paper. What should we check before putting the example into practice?':'Similar wording does not necessarily mean the two writers agree. What does each statement actually establish?')
          add('A','Check the situation and exact wording of both passages. Keep the common point separate from any assumption about the writers’ intentions.')
        }
        bridgesUsed.add(peer)
      }else{
        const explanation=explainSentence(e.text)
        if(!explanations.has(explanation)){
          if(!solo)add('B',/\b(?:means|refers to|is defined as)\b/i.test(e.text)?'Can you put that meaning into a practical test, rather than just repeating the definition?':/\b(?:helps|allows|causes|reduces|increases)\b/i.test(e.text)?'What would we observe if that effect really happened?':'What part of that statement do we need to verify before using it?')
          add('A',explanation);explanations.add(explanation)
        }
      }
    }
    if(evidence.some(e=>e.sourceId!==evidence[0].sourceId)&&!links.length){
      add('A','These excerpts come from different materials. We have not found a reliable shared claim, so keep their meanings separate. Use each for the point it actually supports.')
      if(!solo)add('B','That is useful to know. We do not have to make two sources agree to learn from each.')
    }

    // A solo walkthrough and a debate have separate teaching structures and text.
    // The scenarios are original illustrations, not facts quoted from a source.
    for(const [i,x] of examples.entries()){
      const c=counterpoints[x.id]
      if(solo){
        add('A',(i?'Try a second imagined example. ':'Let’s work through an imagined example together. ')+x.situation+' '+x.term)
        add('A','Here is the question to solve: '+x.question+' Take a moment to think about it.')
        add('A','Here’s how I would work it out. '+x.answer)
        if(c)add('A','A reasonable alternative is worth checking, too. '+(x.id==='contrast'?'You could try making the pale date larger first. Compare that with changing its colour, at the intended reading size.':x.id==='money'?'Compare the amount left with the time each job takes; the bigger payment may not be the better job.':x.id==='capacity'?'Check whether a second baker can actually help, rather than promising a date first.':x.harder))
        if(style!=='foundation'&&(style==='challenge'||n>=8))add('A','Change one detail and try again. '+x.harder)
        add('A','Try it yourself: '+x.action)
      }else{
        add('A',(i?'Let’s test another imagined example. ':'Here is an imagined practical choice. ')+x.situation+' '+x.question)
        if(c){
          add('B',c.challenge)
          add('A',c.response+(x.id==='contrast'?'':' '+x.term+' '+x.answer))
          add('B','So what is the fair test? I want to know which option works in practice, not simply which sounds better.')
          add('A',c.decision)
          if(style!=='foundation'&&(style==='challenge'||n>=8)){add('B','What if the starting conditions change? '+x.harder);add('A','Before deciding, check the new condition. Then revise your choice if it no longer fits.')}
        }else{add('B','My first answer would depend on the situation. What do we need to know?');add('A',x.term+' '+x.answer)}
      }
    }
    expandLesson(turns,add,examples,mode,n)
    if(!first){
      if(solo){add('A','Imagine a real situation in which you need to explain '+title+'. Write down a choice or action that fits the passage. Compare it with the exact words of the material before you act.')}
      else{
        add('A','Imagine having to use the idea in a real situation tomorrow. My preference is to start from the passage and choose a small action that it supports.')
        add('B','I would first ask whether the situation is the same as the one in the notes. If something important has changed, following the statement without checking could lead to a bad choice.')
        add('A','That is the decision to make: try a small reversible action now or check a missing condition first. Choose based on what the passage supports and what you still do not know.')
        add('B','Which option would you choose in your own example, and what would make you change your mind?')
      }
    }
    if(first){
      if(solo){
        add('A','Pause and try answering the example again without the material. '+first.question)
        add('A','Compare your reasoning with the worked example. Notice whether you reached the answer for the same reason.')
      }else{
        add('B','Pause and try answering before we wrap up: '+first.question+' Which option would you choose, and why?')
        add('A','Use the material to support your choice. '+first.action)
      }
    }else{add('A','Pause and explain the main idea in your own words. Check your answer against '+evidence[0].title+'.')}
    const goalAction=goalTeachingAction(profile);if(goalAction)add('A',goalAction)
    if(profile.shareBackground&&profile.interests)add(solo?'A':'B','Think about '+clean(profile.interests).split(',')[0]+', an interest you chose. Where could you try this idea?')
    add('A',solo?'Tomorrow, try explaining the idea without looking at your notes. Reopen the source only to check any detail you missed.':'Tomorrow, revisit the choice we discussed. Try giving a reason for your answer without looking at your notes, then check the source.')
    return lessonResult({turns,evidence,examples,links:[...bridgesUsed],style,mode,n,overview,title,requested,related})
  }
  const wordCount=s=>clean(String(s).replace(/^Host\s*[AB]\s*:/gmi,'')).split(/\s+/).filter(Boolean).length
  const estimate=(s,speed=1)=>wordCount(s)?Math.max(1,Math.ceil(wordCount(s)/(140*(Number(speed)||1)))):0
  function parseScript(script){
    const raw=String(script||'').replace(/\r/g,'').trim()
    if(!raw||raw.length>35000)throw Error('Enter a lesson script between 1 and 35,000 characters.')
    const lines=raw.split(/\n+/).map(x=>x.trim()).filter(Boolean),result=[]
    for(const line of lines){
      const m=line.match(/^Host\s*([AB])\s*:\s*(.+)$/i)
      if(m)result.push({speaker:m[1].toUpperCase(),text:clean(m[2])})
      else if(result.length)result.at(-1).text+=' '+clean(line)
      else result.push({speaker:'A',text:clean(line)})
    }
    return result.filter(t=>t.text)
  }
  function splitText(t,maxChars=250){
    const result=[],sentences=sentenceParts(t),limit=Math.max(100,Math.min(250,Number(maxChars)||250))
    let current=''
    const flush=()=>{if(current){result.push(current);current=''}}
    for(const sentence of sentences){
      if(sentence.length<=limit){
        if(current&&current.length+sentence.length+1>limit)flush()
        current+=(current?' ':'')+sentence
        continue
      }
      flush()
      // Prefer a natural clause boundary. If a sentence is very long, use a whole-word break.
      const words=sentence.split(/\s+/)
      for(const word of words){
        if(word.length>250)throw Error('A word or link in the lesson is too long to speak naturally. Shorten it.')
        if(word.length>limit){flush();result.push(word);continue}
        if(current&&current.length+word.length+1>limit)flush()
        current+=(current?' ':'')+word
        if(current.length>=Math.min(155,Math.round(limit*.6))&&/[,;:—–]$/.test(word))flush()
      }
      flush()
    }
    flush();return result
  }
  function segments(script,voiceA='af_heart',voiceB='af_bella',speed=1,mode='debate',maxChars=250){
    if(!Object.hasOwn(voices,voiceA)||!Object.hasOwn(voices,voiceB))throw Error('Select available voices.')
    speed=Number(speed)
    if(!Number.isFinite(speed)||speed<.8||speed>1.2)throw Error('Choose a speaking speed between 0.8 and 1.2.')
    const raw=parseScript(script),turns=[],out=[]
    for(const t of raw){const speaker=mode==='solo'?'A':t.speaker;const previous=turns.at(-1);if(previous?.speaker===speaker&&!/\b(?:pause and|take a moment|try answering)\b/i.test(previous.text))previous.text+=' '+t.text;else turns.push({speaker,text:t.text})}
    for(let k=0;k<turns.length;k++){
      const t=turns[k],parts=splitText(t.text,maxChars)
      for(let i=0;i<parts.length;i++){
        const text=parts[i],last=i===parts.length-1,next=turns[k+1],switchSpeaker=last&&next&&next.speaker!==t.speaker
        const recall=/\b(?:pause and|take a moment|try answering)\b/i.test(t.text)&&last
        const pause=recall?1.4:switchSpeaker?0.38:last?0.24:/[.!?]$/.test(text)?0.20:0.08
        out.push({voice:t.speaker==='B'?voiceB:voiceA,text,speed,pause,speaker:t.speaker,boundary:recall?'recall':switchSpeaker?'speaker':/[.!?]$/.test(text)?'sentence':'clause'})
      }
    }
    if(out.length>500)throw Error('The script is too long. Make two shorter lessons instead.')
    return out
  }
  function wavHeader(sampleCount,rate=24000){
    if(!Number.isSafeInteger(sampleCount)||sampleCount<=0||sampleCount>0x7ffffff0/2)throw Error('The recording is too large.')
    const bytes=sampleCount*2,buffer=new ArrayBuffer(44),v=new DataView(buffer)
    const write=(offset,s)=>[...s].forEach((c,i)=>v.setUint8(offset+i,c.charCodeAt(0)))
    write(0,'RIFF');v.setUint32(4,bytes+36,true);write(8,'WAVE');write(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);write(36,'data');v.setUint32(40,bytes,true)
    return buffer
  }
  // Actual WAV offsets: cues are stamped only after a rendered PCM chunk is received.
  // They identify sections for replay, not word-level speech alignment.
  function audioCue(segment,startSamples,count,rate=24000){
    if(!segment||typeof segment.text!=='string'||!segment.text.trim()||!Number.isSafeInteger(startSamples)||startSamples<0||!Number.isSafeInteger(count)||count<1)return null
    return {start:startSamples/rate,end:(startSamples+count)/rate,text:clean(segment.text).slice(0,380),speaker:segment.speaker==='B'?'B':'A',boundary:['recall','speaker','sentence','clause'].includes(segment.boundary)?segment.boundary:'sentence'}
  }
  function validCues(raw,runtime){
    if(!Array.isArray(raw)||!Number.isFinite(runtime)||runtime<=0)return []
    const out=[];let last=0
    for(const c of raw.slice(0,500)){
      // Imported/older data must never supply misleading or out-of-bounds jumps.
      if(!c||typeof c.text!=='string'||!c.text.trim()||!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.start<0||Math.abs(c.start-last)>.002||c.end<=c.start||c.end>runtime+.002)return []
      out.push({start:c.start,end:Math.min(runtime,c.end),text:clean(c.text).slice(0,380),speaker:c.speaker==='B'?'B':'A',boundary:c.boundary==='recall'?'recall':c.boundary==='speaker'?'speaker':'sentence'});last=c.end
    }
    return out.length&&Math.abs(last-runtime)<=.002?out:[]
  }
  function chapters(raw,runtime){
    const cues=validCues(raw,runtime),out=[];let chapter=null
    for(const cue of cues){
      if(!chapter||cue.start-chapter.start>=75||chapter.end-chapter.start>=25&&cue.boundary==='recall'){
        chapter={start:cue.start,end:cue.end,kind:cue.boundary==='recall'?'recall':'study',cues:[]};out.push(chapter)
      }
      chapter.cues.push(cue);chapter.end=cue.end
    }
    return out.map((c,i)=>({...c,label:i===0?'Start here':c.kind==='recall'?'Pause and think':c.cues[0].text.split(/\s+/).slice(0,7).join(' ').replace(/[.!?,;:]+$/,'')+(c.cues[0].text.split(/\s+/).length>7?'…':'')}))
  }
  function estimatedWavBytes(minutes){return Number.isFinite(minutes)&&minutes>0?44+Math.ceil(minutes*60*24000)*2:0}
  function studyGuide({session={},materials=[],profile={},adaptation=null}={}){
    const selected=focusSelector().select(materials,session,12)
    const evidence=selected.evidence,theme=selected.scope.basis||clean(session.focus||session.title)||'Your lesson'
    const examples=evidence.length?T.select([theme,...evidence.map(e=>e.text)].join(' '),profile,T.level(profile,adaptation)==='foundation'?1:2):[]
    const questions=evidence.slice(0,8).map(e=>{
      let question='What is the main point in this passage? Explain it in your own words.'
      const def=e.text.match(/^(.{3,90}?)\s+(?:means|refers to|is defined as)\s+(.+)/i)
      const condition=e.text.match(/^(?:If|When) (.{8,150}?),\s*(.{8,250})$/i)
      if(def)question='What does '+def[1]+' mean?'
      else if(condition)question='What does the passage say happens when '+condition[1]+'?'
      else if(/\b(?:because|so that|therefore)\b/i.test(e.text))question='What reason and result does this passage connect?'
      return {question,answer:e.text,sourceId:e.sourceId,title:e.title,location:e.location}
    })
    const scenes=evidence.slice(0,8).map((e,i)=>({number:i+1,caption:e.text,visual:i===0?'Show the central idea clearly. Use a readable title and one simple picture.':'Show the next idea with a clear example or diagram if supported by the passage.',sourceId:e.sourceId,title:e.title,location:e.location}))
    return {title:clean(session.title)||'Your lesson',theme,evidence,examples,questions,scenes,goalAction:evidence.length?goalTeachingAction(profile):'',hasEvidence:!!evidence.length,warning:evidence.length?'':selected.candidates?'No readable passage matched this lesson’s focus. Add relevant material or change the focus.':'Add readable notes, an excerpt or a transcript to make a source-based study guide.'}
  }
  function studyGuideText(guide,video=false){
    const rows=[video?'VIDEO PLAN · NOT A GENERATED VIDEO':'STUDY NOTES','Lesson: '+guide.title,'Focus: '+guide.theme,'']
    if(!guide.hasEvidence)return [...rows,guide.warning].join('\n')
    if(video){
      rows.push('Use this private plan with your chosen video tool. Narration is drawn from the selected notes. Add captions, check facts and approve every visual; no video has been created by Day Leaf.','')
      for(const scene of guide.scenes)rows.push('Scene '+scene.number,scene.visual,'Narration/caption: '+scene.caption,'Source: '+scene.title+' · '+scene.location,'')
    }else{
      rows.push('Selected source passages — exact excerpts, not a generated summary.','')
      for(const e of guide.evidence)rows.push(e.title+' · '+e.location,e.text,'')
      if(guide.examples.length){
        rows.push('Try it — imagined practice situations (not source facts)','')
        for(const x of guide.examples)rows.push(x.situation,x.question,'Try first, then compare: '+x.answer,'')
      }
      if(guide.goalAction)rows.push('Your next step',guide.goalAction,'')
      rows.push('Check yourself before looking at the answers.','')
      for(const q of guide.questions)rows.push(q.question,'Answer in source: '+q.answer,'Reference: '+q.title+' · '+q.location,'')
    }
    return rows.join('\n')
  }
  function writingBrief({session={},profile={},materials=[],minutes=10,adaptation,sourceOnly=false,includeRelated=false,mode='debate'}){
    const generated=build({session,profile,materials,minutes,adaptation,sourceOnly,includeRelated,mode}),evidence=generated.evidence,solo=mode==='solo',podcast=mode==='podcast'
    return [solo?'Write a flowing teaching explanation in one presenter’s voice using only the evidence below and clearly marked hypothetical examples.':podcast?'Write a warm, relaxed two-host learning podcast. Let Host A and Host B build on one another’s points, ask curious questions, explain useful examples together and end with a memorable practical takeaway. Use only the selected evidence below and clearly marked hypothetical examples.':'Write an engaging two-host debate using only the evidence below and clearly marked hypothetical examples. Give Host A and Host B genuinely different practical choices, with a thoughtful response and a fair test; invite the listener to choose.', generated.overview?'Goal: '+generated.requested+'. Explain what the source actually says, then offer explicitly imagined transferable principles and concrete applications. Show limits; do not claim source contains direct facts about the unrelated goal. Never infer health or professional qualification claims from analogies.':'Goal: '+clean(session.title)+' · '+clean(session.focus||session.goal),'Target: '+minutes+' minutes only if the evidence supports enough useful explanation. A shorter lesson is welcome when the material is short. Use the most useful details and a concrete worked example, ask a recall question and give an achievable action.','Start with the actual question and supporting passage. Work through the source’s quantities and agreed conditions before introducing a clearly imagined example.','Teaching level: '+clean(profile.level||'New to this')+'; tone: '+clean(profile.tone||'Warm and conversational'),adaptation?.direction?'Adapt the teaching: '+clean(adaptation.direction):'',goalDirection(profile)?'Learning aim: '+goalDirection(profile):'',profile.shareBackground&&profile.interests?'Use relatable examples from: '+clean(profile.interests):'',solo?'Write connected paragraphs for one presenter, including the demonstration and a recall pause.':'Write each spoken turn on its own line: Host A: ... or Host B: ... . Keep the exchange natural and the hypothetical examples clear.',generated.related?.length?'Separate direct topic evidence from additional application-only references. Never present an application-only reference as support for the topic.':'','Evidence:',...evidence.map(e=>(e.applicationOnly?'Application only: ':'')+e.title+' · '+e.location+': '+e.text)].filter(Boolean).join('\n')
  }
  return {voices,modes,validMode,modeLabel,MODEL_URL,extractEvidence,build,wordCount,estimate,parseScript,segments,splitText,wavHeader,writingBrief,explainSentence,audioCue,validCues,chapters,estimatedWavBytes,studyGuide,studyGuideText,goalTeachingAction}
})()
if(typeof module!=='undefined')module.exports=DayleafAudio
