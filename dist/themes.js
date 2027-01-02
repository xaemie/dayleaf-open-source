// Learning preferences suggest a theme; they never restrict access or ability.
const DayleafThemes=(()=>{
 const themes=[
 {id:'explorer',type:0,name:'Discovery',tag:'Explorer',tone:'Deep teal • sea glass',title:'Follow your curiosity',description:'A calm space to follow your curiosity, discover links between your materials and turn those ideas into something useful.',action:'Explore connections',act:'connectionPick',icon:'search',picture:'artwork/explorer-gallery.webp',cutout:'artwork/explorer-gallery.webp',sessionPicture:'artwork/explorer-gallery.webp',pictureAlt:'A glossy sculpted green leaf',setupTitle:'Start with a question',setupCopy:'Choose two materials and find how their ideas connect. Turn what you discover into a lesson.',intro:'Follow your curiosity. Make connections that matter.',colors:['#071614','#245653','#9eeadc']},
 {id:'planner',type:1,name:'Still Garden',tag:'Planner',tone:'Forest green • fresh jade',title:'One clear step at a time',description:'A grounded green space for making a plan and seeing your progress.',action:'Plan my week',act:'weekPlan',icon:'schedule',picture:'artwork/planner-gallery.webp',cutout:'artwork/planner-gallery.webp',sessionPicture:'artwork/planner-gallery.webp',pictureAlt:'A closed cream planner with gold rings and a green ribbon',setupTitle:'Make a plan that fits your day',setupCopy:'Choose your study times, see your next session and check your progress.',intro:'A little progress, every day.',colors:['#07120b','#315a34','#b2ed9e']},
 {id:'maker',type:2,name:'The Workshop',tag:'Maker',tone:'Warm amber • olive leaves',title:'Learn by doing',description:'A warm studio for working through examples and trying ideas yourself.',action:'Make a lesson',act:'new',icon:'edit',picture:'maker-raised.webp',cutout:'maker-raised.webp',sessionPicture:'maker-raised.webp',pictureAlt:'A crafted paper prototype, ruler, pencil, amber glass and olive leaves',setupTitle:'Try one thing for yourself',setupCopy:'Work through an example, answer a practice question and see what you can use today.',intro:'Learn something. Put it to work.',colors:['#1a120a','#604426','#ffe0a0']},
 {id:'storyteller',type:3,name:'Moonlit Library',tag:'Storyteller',tone:'Soft plum • lilac',title:'Every idea has a story',description:'A soft, low-lit library for learning through real situations and stories.',action:'Explore my library',act:'library',icon:'book',picture:'artwork/storyteller-gallery.webp',cutout:'artwork/storyteller-gallery.webp',sessionPicture:'artwork/storyteller-gallery.webp',pictureAlt:'Plum headphones beside a closed book and lilac petals',setupTitle:'Pick up where your story left off',setupCopy:'Open your reading or a saved lesson and connect the ideas to everyday situations.',intro:'Find the story inside every idea.',colors:['#170e1b','#5b3f62','#e7c5fa']},
 {id:'original',type:null,name:'Original Day Leaf',tag:'Day Leaf',tone:'Black • natural green',title:'Make learning yours',description:'The original glossy black and green Day Leaf.',action:'View my profile',act:'profile',icon:'leaf',colors:['#060807','#2e4d2c','#a6ef82']}
 ]
 // The appearance world is separate from the learner's teaching style. The base
 // theme still supplies the original artwork, guide, actions and learning identity.
 const glossyArt=['ask','study','paint','audio','walk']
 const glossyPalette=['#142720','#0d5a3b','#dfeadb']
 themes.forEach((theme,i)=>Object.assign(theme,{picture:'green/'+glossyArt[i]+'.png',cutout:'green/'+glossyArt[i]+'.png',sessionPicture:'green/'+glossyArt[i]+'.png',pictureAlt:'',tone:'Glossy emerald · warm white',colors:[...glossyPalette]}))
 const worlds=[
  {id:'emerald-glass',base:'explorer',name:'Emerald Glass',texture:'Raised green glass with glossy reflections',mood:'Rich green · clear glass'},
  {id:'light-prism',base:'explorer',name:'Light Prism',texture:'Layered glass with soft beams of colour',mood:'Crystal · emerald light'},
  {id:'obsidian-observatory',base:'explorer',name:'Obsidian Observatory',texture:'Smooth black stone with tiny highlights',mood:'Polished black · deep green'},
  {id:'jade-dominoes',base:'planner',name:'Jade Dominoes',texture:'Neat raised jade tiles in a simple rhythm',mood:'Jade · soft green'},
  {id:'magnetic-desk',base:'planner',name:'Magnetic Desk',texture:'Smooth metal and softly raised desk pieces',mood:'Brushed metal · leafy green'},
  {id:'secret-drawer',base:'planner',name:'Secret Drawer',texture:'Carved wood with rounded edges and hidden details',mood:'Dark wood · warm cream'},
  {id:'ink-garden',base:'maker',name:'Ink Garden',texture:'Rich ink strokes on textured paper',mood:'Ink black · fresh green'},
  {id:'leaf-leather',base:'maker',name:'Leaf Leather',texture:'Soft leather with the raised veins of a leaf',mood:'Deep olive · leather'},
  {id:'paper-theatre',base:'maker',name:'Paper Theatre',texture:'Layered paper cutouts with gently lifted edges',mood:'Cream paper · leafy green'},
  {id:'living-book',base:'storyteller',name:'Living Book',texture:'Raised book pages and flowing paper textures',mood:'Warm paper · forest green'},
  {id:'silk-current',base:'storyteller',name:'Silk Current',texture:'Smooth silk folds that catch the light',mood:'Soft silk · green sheen'},
  {id:'emerald-stitch',base:'storyteller',name:'Emerald Stitch',texture:'Woven cloth with neat raised green stitches',mood:'Emerald thread · dark cloth'},
  {id:'pearl-garden',base:'original',name:'Pearl Garden',texture:'Soft raised pearls and glossy leaf details',mood:'Ivory · emerald'},
  {id:'botanical-porcelain',base:'original',name:'Botanical Porcelain',texture:'Smooth glazed ceramic with raised leaf shapes',mood:'White glaze · green'},
  {id:'pressed-nature',base:'original',name:'Pressed Nature',texture:'Real leaf textures pressed into soft paper',mood:'Natural paper · leafy green'}
 ]
 const themeKeys=new Set(themes.map(x=>x.id)),worldKeys=new Set(worlds.map(x=>x.id))
 const primary=base=>worlds.find(w=>w.base===base)||worlds.find(w=>w.base==='original')
 function preference(value){return value==='auto'||themeKeys.has(value)||worldKeys.has(value)?value:'auto'}
 function automaticBase(profile){return themes.find(t=>Number.isInteger(profile?.type)&&t.type===profile.type)?.id||'original'}
 // Design worlds are restricted to the learner's own profile. Old cross-profile
 // preferences resolve to the primary world without changing the learning result.
 function profilePreference(type,value){
  const pref=preference(value),base=automaticBase({type})
  if(pref==='auto')return pref
  if(themeKeys.has(pref))return pref===base?pref:'auto'
  return worlds.find(w=>w.id===pref)?.base===base?pref:'auto'
 }
 function resolveWorld(profile){
  const base=automaticBase(profile),pref=profilePreference(profile?.type,profile?.visualTheme)
  return worldKeys.has(pref)?worlds.find(w=>w.id===pref):primary(base)
 }
 function choicePreference(value,type){
  const pref=profilePreference(type,value)
  return themeKeys.has(pref)?primary(pref).id:pref
 }
 function resolve(profile){
  const world=resolveWorld(profile),base=themes.find(t=>t.id===world.base)||themes[4]
  return {...base,world,worldId:world.id}
 }
 function choices(type){
  const match=resolve({type}),group=match.type===null?'Original Day Leaf':match.tag
  return [{id:'auto',label:'Match my learning style · '+match.world.name,group:null},...worlds.filter(w=>w.base===match.id).map(w=>({id:w.id,label:w.name,group,texture:w.texture,base:w.base}))]
 }
 function apply(profile,remember=false){
   const t=resolve(profile)
   if(typeof document!=='undefined'){
     document.documentElement.classList?.add('glossy')
     document.documentElement.dataset.learningTheme='glossy'
     document.documentElement.dataset.designWorld='glossy-emerald'
   }
   if(remember&&typeof localStorage!=='undefined'){try{
     if(profile){localStorage.setItem('dayleaf-theme',t.id);localStorage.setItem('dayleaf-world',t.worldId);localStorage.setItem('dayleaf-learning-group',t.id)}
     else{localStorage.removeItem('dayleaf-theme');localStorage.removeItem('dayleaf-world');localStorage.removeItem('dayleaf-learning-group')}
   }catch{}}
   return t
 }
 return {themes,worlds,resolve,resolveWorld,preference,profilePreference,choicePreference,choices,apply}
})()
if(typeof module!=='undefined')module.exports=DayleafThemes
