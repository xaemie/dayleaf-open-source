const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(require.resolve('../dist/'+f),'utf8');
test('tactile planner wraps every existing wizard step without changing callback or wide flag',()=>{
 const source=read('editor.js'),section=source.slice(source.indexOf('function planningShow('),source.indexOf('function slot('));
 let result;const ctx=vm.createContext({show:(title,html,callback,wide)=>result={title,html,callback,wide}});
 vm.runInContext(section,ctx);
 const cb=()=>42;
 for(const [title,klass] of [['Learn now','references'],['New session','references'],['Edit plan','references'],['Start learning now','immediate'],['Times and goals','timing'],['Plan your week','manage']]){
   ctx.planningShow(title,'<input name="real-field"><button data-act="real-action">Continue</button>',cb,true);
   assert.equal(result.callback,cb);assert.equal(result.wide,true);assert.equal(result.title,title);
   assert.match(result.html,new RegExp('tactile-plan-'+klass));assert.match(result.html,/name="real-field"/);assert.match(result.html,/data-act="real-action"/);
   assert.equal(result.html.includes('plan-step-rail'),klass!=='manage');
 }
});
test('calendar uses 55/45 desktop, one-column mobile, selected/current date states, visible focus and reduced visual clutter',()=>{
 const css=read('tactile-planning-v076.css');
 assert.match(css,/schedule-refined\{grid-template-columns:minmax\(0,1\.1fr\) minmax\(0,\.9fr\)/);
 assert.match(css,/@media\(max-width:760px\)[\s\S]*?schedule-refined\{grid-template-columns:1fr/);
 assert.match(css,/schedule-refined>\.schedule-selected,#main \.schedule-refined>\.schedule-month\{grid-column:1;grid-row:auto/);
 assert.match(css,/\.day\.chosen\{/);assert.match(css,/\.day\.current:not\(\.chosen\)/);assert.match(css,/focus-visible\{outline:2px solid/);
 assert.match(css,/forced-colors:active/);
});
test('reference picker stays hidden for unmatched rows, chosen formats have tactile edges and duration controls keep usable targets',()=>{
 const css=read('tactile-planning-v076.css');
 assert.match(css,/\.material-option\[hidden\]\{display:none!important\}/);
 assert.match(css,/\.choice\):has\(input:checked\)/);
 assert.match(css,/quick-duration \.btn\[aria-pressed=true\]/);
 assert.match(css,/quick-duration \.btn\{justify-content:center;min-height:45px/);
 assert.match(css,/\.actions \.btn\{min-height:46px/);
 assert.match(css,/\.material-options\{grid-template-columns:1fr\}/);
});
