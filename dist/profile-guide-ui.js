function profileVideoPlayer(type,kind){
 const t=DayleafThemes.resolve({type}),key=t.id+'-'+kind
 if(typeof DayleafVideoAssets==='undefined'||!DayleafVideoAssets.includes(key))return ''
 const title=kind==='intro'?'Watch your introduction':'Watch how to use your studio'
 const desc=kind==='intro'?'Meet your learning style and its personal space.':'Follow a guided tour of the real controls and learning steps.'
 return '<section class="studio-video"><h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p><video controls preload="none" playsinline poster="'+esc(key)+'-poster.jpg" aria-label="'+esc(title)+'"><source src="'+esc(key)+'.mp4" type="video/mp4"><track kind="captions" src="'+esc(key)+'.vtt" srclang="en" label="English captions">Your browser can download this video instead.</video><a class="btn text" href="'+esc(key)+'.mp4" download="'+esc(key)+'.mp4">'+I('download',16)+' Download video</a></section>'
}
function profileVideos(type){
 const intro=profileVideoPlayer(type,'intro'),nav=profileVideoPlayer(type,'navigation')
 return intro||nav?'<div class="studio-video-section"><h3>Little videos to help you get started</h3><div class="studio-video-grid">'+intro+nav+'</div></div>':''
}
function profileStudioGuide(){
 const p=data.profile
 if(!p)return quiz()
 const g=DayleafGuides.get(p.type),t=DayleafThemes.resolve({type:p.type})
 show('Your '+g.brief.split(' · ')[1]+' studio guide',
   '<div class="guide-hero raised-guide"><img src="'+esc(t.cutout||t.picture)+'" alt="'+esc(t.pictureAlt)+'" width="960" height="640"><div><div class="kicker">'+esc(g.brief)+'</div><h3>'+esc(g.caption)+'</h3><p>'+esc(g.hello)+'</p></div></div>'+
   profileVideos(p.type)+
   '<h3>Find your way around</h3>'+
   '<div class="studio-guide-steps">'+g.steps.map(([title,copyText])=>'<section><h3>'+esc(title)+'</h3><p>'+esc(copyText)+'</p></section>').join('')+'</div>'+
   foot(button('close','Back to Today'),button(g.act,({connectionPick:'Find connections',weekPlan:'Plan my week',new:'Make my first lesson',library:'Open my library'})[g.act]||g.action,'sparkle','primary')),null,true)
}
Object.assign(actions,{profileStudioGuide})
