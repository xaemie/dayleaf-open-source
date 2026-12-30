const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const D=require('../dist/core.js'),P=require('../dist/calendar.js'),Learner=require('../dist/learner.js'),DayleafThemes=require('../dist/themes.js')
const source=fs.readFileSync(require.resolve('../dist/profile.js'),'utf8')
const harness=(type=1)=>{
  let view={};const actions={},data={profile:{name:'Test <Learner>',type,visualTheme:'auto',language:'English',studyMinutes:20},materials:[],sessions:[],outputs:[],done:[]}
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
  const ctx={D,P,Learner,DayleafThemes,data,actions,esc,$:()=>null,I:()=>'',today:()=> '2026-12-30',modal:{classList:{add(){}}},show:(title,html,submit)=>view={title,html,submit},hint:x=>x,note:x=>x,button:(act,label)=>'<button data-act="'+act+'">'+label+'</button>',submit:t=>t,foot:(...x)=>x.join(''),update:async fn=>fn(data),toast:()=>{}}
  vm.createContext(ctx);vm.runInContext(source,ctx);return{ctx,data,actions,view:()=>view}
}
test('gallery account rows use live learner state, escape name, and retain functional navigation',()=>{
  const h=harness();vm.runInContext('profile()',h.ctx)
  const {html}=h.view()
  assert.match(html,/Test &lt;Learner&gt;/)
  for(const act of ['studyStyleGallery','profileSupportGallery','device','installGallery','data','help'])assert.match(html,new RegExp('data-act="'+act+'"'))
  assert.match(html,/Planner · Jade Dominoes/)
  assert.match(html,/gallery-account-art[^>]+raised-hero-leaf.webp/)
})
test('new appearance page keeps cosmetic styles within the current learning group',async()=>{
  const h=harness(1);h.actions.appearanceGallery()
  const {html,submit}=h.view()
  assert.match(html,/magnetic-desk/)
  assert.match(html,/secret-drawer/)
  assert.doesNotMatch(html,/name="visualTheme" value="emerald-glass"/)
  await assert.rejects(submit({get:()=> 'emerald-glass'}),/Choose an appearance from your learning style/)
  await submit({get:()=> 'magnetic-desk'})
  assert.equal(h.data.profile.visualTheme,'magnetic-desk')
  assert.equal(h.data.profile.type,1)
  assert.match(h.view().html,/Retake the learning quiz/)
})
test('style gallery includes four explanatory personalities, but does not manually change the tested profile',()=>{
  const h=harness(3);h.actions.studyStyleGallery()
  const {html}=h.view()
  assert.equal((html.match(/class="gallery-style-card/g)||[]).length,4)
  assert.equal((html.match(/gallery-style-card is-current/g)||[]).length,1)
  assert.doesNotMatch(html,/name="type"/)
  assert.ok(html.includes(DayleafThemes.resolve({type:3}).cutout))
  assert.match(html,/Retake the learning quiz/)
})
