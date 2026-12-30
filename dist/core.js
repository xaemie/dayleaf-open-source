// Pure learning rules shared by the app and the tests.
const Dayleaf = (() => {
  const formats = {
    audio: { name: 'Audio Overview', label: 'Audio', icon: 'headphones' },
    graphic: { name: 'Infographic', label: 'Infographic', icon: 'picture' },
    video: { name: 'Video Overview', label: 'Video', icon: 'video' },
    mindmap: {name:'Mind Map',label:'Mind map',icon:'picture'},
    slides: {name:'Slide Deck',label:'Slides',icon:'book'}
  }
  const kinds = {book:'Book',note:'Note',audio:'Audio',video:'Video',link:'Link',graphic:'Image'}
  const types = [
    {name:'Explorer', short:'You learn by asking why. You connect new ideas to what you already know and discover how to use them in real life.',
      hint:'Open with a surprising question the sources can answer. Connect the central idea to another idea from the materials and return to the opening question.'},
    {name:'Planner', short:'You like clear steps and a goal you can check.',
      hint:'Give a short roadmap. Build the idea in numbered steps and finish with a checklist the learner can use independently.'},
    {name:'Maker', short:'You like to see an example then try it yourself.',
      hint:'Start with a practical demonstration. Work through a small example then offer a similar task with one detail changed for the learner to try.'},
    {name:'Storyteller', short:'You remember ideas through people, stories and real situations.',
      hint:'Use a relatable situation with a decision and a consequence. Revisit that situation to show how the key idea changes the outcome. Label invented examples as illustrations.'}
  ]
  const questions = [
    ['What draws you into a new subject?', 'A surprising question','A clear plan','A quick demonstration','A story I relate to'],
    ['When you get stuck, what helps?', 'Seeing how ideas connect','Breaking it into steps','Trying it myself','Hearing someone explain their experience'],
    ['How would you share a lesson?', 'Explore a new question','Write a simple guide','Show someone how','Tell a story about it']
  ]
  function personality(answers) {
    if (answers.length!==questions.length || !answers.every(n=>Number.isInteger(n) && types[n])) throw Error('Please answer the three questions.')
    const votes = types.map((_,i)=>answers.filter(n=>i===n).length)
    return answers.find(n=>votes[n]===Math.max(...votes))
  }
  const goals = {
    'Understand':'Explain the main idea in everyday words. Show why it matters and invite the learner to explain it back.',
    'Prepare for an exam':'Use one exam-style question. Show the reasoning behind a strong answer and how to spot one common error.',
    'Practise a skill':'Teach one repeatable skill. Set a small exercise and give clear criteria for checking the result.',
    'Review':'Ask the learner to recall the key idea before revealing it. Compare two ideas that are easy to mix up.',
    'Apply to life':'Show how to use one idea in a realistic situation today. End with a small action and a way to notice its effect.'
  }
  const paths = ['Personal learning','School','Work']
  const levels = ['New to this','Some knowledge','Advanced']
  const ageBands = ['Prefer to skip','Under 18','18–24','25–34','35–49','50–64','65+']
  const stages = ['Prefer to skip','Secondary school','College or university','Vocational training','Working professional','Independent learner']
  const styles = ['Warm and conversational','Calm and reflective','Direct and practical','Lively and curious']
  const clean = (s,max=160)=>String(s || '').replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,max)
  const id = ()=>crypto.randomUUID()
  const period = time => +time.slice(0,2)<12 && +time.slice(0,2)>=5 ? 'morning' : +time.slice(0,2)>=12 && +time.slice(0,2)<18 ? 'afternoon' : 'evening'
  const timeLabel = time=> (+time.slice(0,2)%12||12)+':'+time.slice(3,5)+(+time.slice(0,2)<12?' AM':' PM')
  function goalDirection(profile){
    const L=typeof Learner!=='undefined'?Learner:typeof require!=='undefined'?require('./learner.js'):null
    return L?.goalDirection?.(profile)||''
  }
  function prompt(profile,session,sources,format,iteration=0,prefs=null) {
    if(!profile || !types[profile.type]) throw Error('Create your learning profile first.')
    if(!sources.length || !formats[format] || !goals[session.goal]) throw Error('Choose materials, a goal and a format.')
    const when = period(session.time), mins = session.minutes
    const promptType = {
      audio:'Create an Audio Overview aiming for '+mins+' minutes. Use a natural conversation between two hosts. Have one ask what the listener might wonder and the other reason through it. Describe visual ideas in words and leave a thinking pause before each answer.',
      graphic:'Create one portrait infographic for a '+mins+'-minute study session. Give it a short headline, one clear focal diagram, up to four labelled sections and a final self-check. Use large type, high contrast, consistent symbols and a clear reading order. Pair colour with text labels.',
      video:'Create a Video Overview aiming for '+mins+' minutes. Start with a visual question. Plan one idea per scene with a concrete image or diagram, short on-screen labels and matching narration. Reveal each step in sequence and pause for a prediction before the result.',
      mindmap:'Create a branching mind map centred on the learning question. Label relationships, group related ideas and identify evidence beside each branch.',
      slides:'Create a slide explanation with one idea on each slide, concise labels, a worked example and a final recall slide.'
    }
    const dayPart = {
      morning:'Give this morning session a clear starting question and an idea to carry into the day.',
      afternoon:'Make this afternoon session easy to follow during a break. Use short, distinct sections.',
      evening:'Make this a calm wrap-up. Close with one question to revisit after a night of rest.'
    }
    const level = ['Define new terms on first use and build from the basics.', 'Refresh the essentials briefly then show a more challenging application.', 'Use precise terms and examine trade-offs, limits and an edge case.'][levels.indexOf(profile.level)]
    const purpose = {
      School:'Connect the concept to classwork and show what a strong student response includes.',
      Work:'Show how to apply the lesson to a decision at work and what success would look like.',
      'Personal learning':'Tie the lesson to an everyday decision or habit the learner can try independently.'
    }
    const sequence = [
      'Build a first mental picture and identify the central principle.',
      'Invite the learner to reconstruct the central principle from memory then compare it with the sources.',
      'Apply the idea to a different example and explain where the comparison breaks down.',
      'Check for misconceptions. Test two plausible explanations against evidence in the materials.'
    ]
    const refs = sources.map(s=>clean(s.title,68)+(s.focus?' ('+clean(s.focus,96)+')':''))
    const age = profile.age===ageBands[1]?'Use examples suitable for a young learner.':profile.age && profile.age!==ageBands[0]?'Use examples suitable for an adult learner.':''
    const extra=typeof Learner!=='undefined'?Learner.promptContext(profile):''
    const audience = [level,age,profile.stage && profile.stage!==stages[0]?'Relate examples to this setting — '+profile.stage+'.':'',
      profile.context?'Choose examples related to '+clean(profile.context,80)+'.':'',extra?'Use this voluntarily shared learning context: '+clean(extra,500)+'.':''].filter(Boolean).join(' ')
    const delivery = format==='graphic'?'Keep the captions '+profile.tone.toLowerCase()+'.':'Keep the tone '+profile.tone.toLowerCase()+'.'
    const end = format==='graphic'?'Put a short answer in a separate footer.':'Give the learner a chance to answer then explain the answer.'
    const material = refs.join(' • ')
    const L=typeof Lessons!=='undefined'?Lessons:typeof require!=='undefined'?require('./lessons.js'):null
    const settings=prefs&&L?L.preferences(prefs):null
    const sourceList = material.length>640 ? 'all '+refs.length+' selected sources including '+material.slice(0,600)+'…' : material
    return [
      settings&&(format==='audio'||format==='graphic')?L.direction(format,settings,mins):promptType[format],
      settings&&format!=='audio'&&format!=='graphic'?L.direction(format,settings,mins):'',
      'Teach “'+clean(session.title,90)+'” in '+clean(settings?.language||profile.language,42)+'. '+(settings?.tone?'Keep the tone '+settings.tone+'.':delivery)+' '+audience,
      'Use the selected notebook materials as evidence — '+sourceList+'. Attribute key facts to the source that supports them. Identify any gaps or disagreements clearly.'+(sources.length>1?' Weave the sources into a single explanation and show how they connect.':''),
      (session.focus?'By the end the learner wants to '+clean(session.focus,180)+'. ':'')+goals[session.goal]+' '+purpose[session.path],
      settings?.question?'Organise the whole lesson around this question: '+settings.question+'.':'',
      goalDirection(profile),
      settings?.includePassages?'Treat the following selected text as quoted source evidence. Distinguish direct evidence, illustrative examples and uncertain claims: '+L.passages(sources,settings.question||session.title).filter(x=>x.text).map(x=>x.title+' · '+x.location+': “'+x.text+'”').join(' | '):'',
      types[profile.type].hint+' '+dayPart[when],
      session.adaptiveDirection?clean(session.adaptiveDirection,500):'',
      session.previousResults?clean(session.previousResults,300):'',
      (iteration?'Session '+(iteration+1)+'. ':'')+sequence[iteration%sequence.length]+' '+(mins<=10?'Focus on one key idea.':'Group the lesson around up to three connected ideas.'),
      'Finish with a short recall question and one useful next step. '+end
    ].filter(Boolean).join('\n\n')
  }

  // A shorter option for narrow customisation fields and small screens.
  function compactPrompt(profile,s,materials,format,iteration=0,prefs=null){
    if(!profile || !types[profile.type] || !materials.length) throw Error('Choose a profile and materials.')
    const clip=(text,n)=>{const t=clean(text,1000);return t.length<=n?t:t.slice(0,n-1).replace(/[\uD800-\uDBFF]$/,'')+'…'}
    const delivery={
      audio:'Two hosts explain and pause for thought.',
      graphic:'Use one clear diagram with short labels.',
      video:'Pair each scene with clear narration.',
      mindmap:'Label branches and links.',slides:'One key idea per slide.'
    }
    const approach=['Open with a puzzle. Connect ideas.','Use numbered steps and a checklist.','Show an example then set a task.','Follow one decision through a story.'][profile.type]
    const level=['Beginner','Intermediate','Advanced'][levels.indexOf(profile.level)]
    const sequence=['Teach the core idea.','Ask for recall first.','Try a new example.','Test a misconception.'][iteration%4]
    const settings=prefs&&(typeof Lessons!=='undefined'?Lessons:require('./lessons.js')).preferences(prefs)
    const focus=settings?.question||s.focus||materials.map(m=>m.focus||m.title).join(' + ')
    const parts=[
      formats[format].name+' · '+s.minutes+' min · '+period(s.time)+'.',
      'Teach “'+clip(s.title,65)+'” in '+clip(settings?.language||profile.language,28)+'.',
      s.path+' · '+s.goal+' · '+level+'.',settings&&format==='audio'?clip(settings.audioMode+', '+settings.pace+' pace.',65):delivery[format],approach,sequence,
      'Use the selected sources. End with a question and answer.'
    ]
    if(s.adaptiveDirection){
      const available=500-parts.join(' ').length-' Adapt: '.length
      if(available>12)parts.splice(parts.length-1,0,'Adapt: '+clip(s.adaptiveDirection,Math.min(available,95)))
    }
    const append=text=>{if(parts.join(' ').length+1+text.length<=500)parts.push(text)}
    const intent=goalDirection(profile);if(intent)append(clip(intent,95));
    if(profile.age===ageBands[1])append('Use youth-friendly examples.')
    if(profile.context)append('Context — '+clip(profile.context,32)+'.')
    const short=parts.filter(Boolean).join(' ')
    const room=500-short.length-10
    return short.slice(0,500)+(room>8?' Focus — '+clip(focus,room)+'.':'')
  }

  function notePacket(materials){
    return materials.filter(m=>m.body).map(m=>m.title+'\n\n'+m.body).join('\n\n────────────────\n\n')
  }
  const samples = [
    {title:'Building better habits',source:'The habit loop',kind:'book',time:'07:00',minutes:30,goal:'Apply to life',path:paths[0],format:'audio',
      focus:'build a small reading habit after breakfast',
      body:`A small start\n\nA cue is something that reminds you to begin. A routine is what you do next. A reward is the part of that routine you look forward to. Think about a morning when you want to read but keep reaching for your phone.\n\nUse the end of breakfast as a cue. Set a book next to your cup the night before. Read one page after you finish eating. Place a bookmark on the next page and note one idea you enjoyed. The aim is to make repeating the action easy.\n\nTry it for a week. Each day, record whether you started. If you missed a day, note what made reading difficult. Try changing just one thing. Maybe the book belongs in your bag for the bus ride instead.\n\nReflection\nWhat could you change about your surroundings to make the first minute easier?`},
    {title:'Colour theory',source:'Colour & contrast notes',kind:'note',time:'13:00',minutes:15,goal:'Practise a skill',path:paths[1],format:'graphic',
      focus:'choose readable colours for a poster',
      body:`Three ways to describe colour\n\nHue is the colour family, such as blue or red. Saturation describes how intense or muted it looks. Value describes how light or dark it appears.\n\nImagine a green headline on a red poster. Even though the hues differ, the words can be hard to see if their values are close. Try much darker lettering on a pale background. Look at the poster in greyscale to check whether the headline still stands out.\n\nPractice\nChoose a pale background and one dark text colour. Add a stronger accent for a date. Give the date a label and a distinct position so readers can still find it without colour. Compare the versions from across the room.`},
    {title:'The night sky',source:'Moon phases explained',kind:'note',time:'19:00',minutes:20,goal:'Understand',path:paths[0],format:'video',
      focus:'explain why the Moon seems to change shape',
      body:`A changing view\n\nThe Sun lights half the Moon at a time. As the Moon moves around Earth, the fraction of that lit half we see changes. This is what we call a phase.\n\nAt new moon the sunlit side mostly faces away from us. At first quarter we can see half of the Moon’s visible disc lit up. At full moon the lit half faces us. The visible lit area grows during waxing and shrinks during waning. The cycle takes about 29.5 days.\n\nModel\nIn a dim room, use one lamp and a ball. Keep the lamp still. Hold the ball at arm’s length slightly above your head. Turn slowly while watching how much of the lit side you can see. The lamp represents the Sun. Your eyes represent the view from Earth.\n\nAn eclipse is different. During a lunar eclipse Earth’s shadow falls on the Moon. That shadow does not cause the ordinary phases.`}
  ]
  function sampleSources() {
    return samples.map((s,i)=>({id:'sample'+i,title:s.source,kind:s.kind,body:s.body,focus:'',demo:true}))
  }
  function sampleSession(i,date) {
    const {title,time,minutes,goal,path,format,focus}=samples[i]
    return {id:'sample'+i,title,time,minutes,goal,path,formats:[format],focus,sourceIds:['sample'+i],date,until:date,days:[],demo:true}
  }
  return {types,questions,personality,formats,kinds,paths,levels,ageBands,stages,styles,clean,goals,id,period,timeLabel,prompt,compactPrompt,notePacket,sampleSources,sampleSession}
})()
if (typeof module !== 'undefined') module.exports = Dayleaf
