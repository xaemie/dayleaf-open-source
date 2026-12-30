const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const Dayleaf = require('../dist/core.js')
const Planner = require('../dist/calendar.js')
const Shelf = require('../dist/storage.js')
const Materials = require('../dist/materials.js')
const read = name => fs.readFileSync(path.join(__dirname, '../dist', name), 'utf8')

const day = '2026-12-29'
function todayView(state) {
  const root = {}
  const context = vm.createContext({
    Dayleaf, Planner: { ...Planner, today: () => day }, Shelf, Materials, state,
    document: { querySelector: selector => selector === '#main' ? root : {} }
  })
  for (const file of ['themes.js','art.js', 'app.js','profile.js']) vm.runInContext(read(file), context)
  vm.runInContext('data = state; overview()', context)
  return root.innerHTML
}

test('Example sessions show three different times of day and decorative button leaves', () => {
  const html = todayView(Shelf.empty())
  for (const period of ['morning', 'afternoon', 'evening']) {
    assert.ok(html.includes('class="session ' + period + '"'))
  }
  const actions = [...html.matchAll(/<button [^>]*data-act="([^"]+)"[^>]*>(.*?)<\/button>/gs)]
  const decorated = actions.filter(([, , body]) => body.includes('class="sprig"'))
  assert.deepEqual(decorated.map(m => m[1]), ['new', 'session', 'session', 'session', 'profile'])
  for (const [, , body] of decorated) {
    assert.match(body, /<span class="sprig" aria-hidden="true">(<i><\/i>){3}<\/span>/)
  }
})

test('A saved session still offers a next action, a lesson and the calendar', () => {
  const state = Shelf.empty()
  const item = { ...Dayleaf.sampleSession(0, day), demo:false, id:'real' }
  state.sessions.push(item)
  state.outputs.push({ session:item.id, day })
  const html = todayView(state)
  for (const text of ['Start or carry on', 'Open lesson', 'Save to calendar', '30 min']) {
    assert.ok(html.includes(text), text)
  }
  assert.doesNotMatch(html, /Sample day|Try this lesson/)
})

test('The offline installer includes each image used by the dashboard and its styles', async () => {
  let install, ready, files
  vm.runInNewContext(read('sw.js'), {
    URL, Request,
    self: {
      registration:{scope:'https://dayleaf.test/'},
      addEventListener(name, handler) { if (name === 'install') install = handler },
      skipWaiting() {}
    },
    caches:{ open: async () => ({ addAll: async list => { files = new Set(list.map(request=>'.'+new URL(request.url).pathname)) } }) }
  })
  install({ waitUntil: promise => { ready = promise } })
  await ready
  const ui = todayView(Shelf.empty()) + read('style.css') + read('review.css')
  const images = new Set([...ui.matchAll(/(?:src=|url\()["']?([\w-]+\.(?:webp|svg|png))/g)].map(m => m[1]))
  assert.ok(images.size > 0)
  for (const image of images) {
    assert.ok(files.has('./' + image), image + ' missing from cache')
    assert.ok(fs.statSync(path.join(__dirname, '../dist', image)).size > 0, image)
  }
})

test('Explorer card explains the learning style and offers the right next action',()=>{
  const state=Shelf.empty()
  state.profile={type:0,answers:[0,0,0]}
  let ui=todayView(state)
  assert.match(ui,/The Explorer/)
  assert.match(ui,/You learn by asking why/)
  assert.match(ui,/Explore my library/)
  state.materials=[{id:'a',title:'First note',kind:'note',body:'A useful learning passage.'},{id:'b',title:'Second note',kind:'note',body:'Another readable study passage.'}]
  ui=todayView(state)
  assert.match(ui,/data-act="connectionPick"[^>]*>[^<]*<svg/)
  assert.match(ui,/Find shared ideas/)
  assert.match(ui,/How am I doing\?/)
})

test('each learner receives a different home setup, hero picture and useful first action',()=>{
  const expected=[
    ['explorer','explorer-path','Start with a question','Add to library'],
    ['planner','planner-path','Make a plan that fits your day','Minutes planned'],
    ['maker','maker-path','Try one thing for yourself','Quiz me'],
    ['storyteller','storyteller-path','Pick up where your story left off','Find your next story']
  ]
  for(let i=0;i<4;i++){
    const state=Shelf.empty();state.profile={type:i,answers:[i,i,i]}
    const html=todayView(state), [id,pathClass,title,action]=expected[i]
    assert.ok(html.includes(({explorer:'artwork/explorer-gallery.webp',planner:'artwork/planner-gallery.webp',maker:'maker-raised.webp',storyteller:'artwork/storyteller-gallery.webp'})[id]),id)
    assert.ok(html.includes(pathClass),id);assert.ok(html.includes(title),id);assert.ok(html.includes(action),id)
    assert.ok(html.includes('How am I doing?'),id)
    assert.ok(html.indexOf('returning-hero')<html.indexOf('Study sessions'))
    assert.ok(html.indexOf('Study sessions')<html.indexOf('Recent materials'))
  }
  const original=Shelf.empty();original.profile={type:2,visualTheme:'planner',answers:[2,2,2]}
  assert.match(todayView(original),/maker-raised.webp/)
  assert.match(todayView(original),/maker-path/)
})

test('Returning learners see one real lesson first then actual lesson times and quiet tools',()=>{
  const state=Shelf.empty()
  state.profile={type:3,answers:[3,3,3]}
  for(let i=0;i<3;i++)state.sessions.push({...Dayleaf.sampleSession(i,day),demo:false,id:'lesson'+i})
  let html=todayView(state)
  assert.match(html,/Up next today/)
  assert.match(html,/data-act="session"[^>]*data-id="lesson0"/)
  assert.equal((html.match(/data-act="session"[^>]*data-id="lesson0"/g)||[]).length,1)
  assert.match(html,/1:00 PM/)
  assert.match(html,/7:00 PM/)
  assert.equal((html.match(/data-act="weekPlan"/g)||[]).length,0)
  assert.ok(html.indexOf('returning-hero')<html.indexOf('Study sessions'))
  state.done.push('lesson0/'+day)
  html=todayView(state)
  assert.match(html,/7:00 AM/)
  assert.match(html,/Finished/)
})
test('Saved audio uses its actual runtime and continuation rather than pretending to be ready',()=>{
  const state=Shelf.empty();state.profile={type:0,answers:[0,0,0]}
  state.sessions.push({...Dayleaf.sampleSession(0,day),demo:false,id:'saved'})
  state.outputs.push({id:'a',session:'saved',day,format:'audio',file:true,runtimeSeconds:170,resume:{seconds:72}})
  const html=todayView(state)
  assert.match(html,/Continue at 1:12/)
  assert.match(html,/3 min saved/)
  assert.match(html,/data-act="output"[^>]*data-id="a"/)
  assert.doesNotMatch(html,/Prepare lesson/)
})
test('Completed days and future lessons report the true date, without demo lessons before add',()=>{
  const state=Shelf.empty();state.profile={type:2,answers:[2,2,2]}
  assert.match(todayView(state),/Add to library/)
  assert.doesNotMatch(todayView(state),/Sample day/)
  const first={...Dayleaf.sampleSession(0,day),demo:false,id:'done'}
  state.sessions.push(first);state.done.push('done/'+day)
  assert.match(todayView(state),/All done for today/)
  const tomorrow=Planner.plus(day,1)
  state.sessions.push({...Dayleaf.sampleSession(1,tomorrow),demo:false,id:'future'})
  const html=todayView(state)
  assert.match(html,/Next planned lesson/)
  assert.match(html,/data-id="future" data-day="2026-12-30"/)
  assert.doesNotMatch(html,/Up next today/)
})
