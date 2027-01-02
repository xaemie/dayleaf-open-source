function profileVideoPlayer(type,kind){
 const t=DayleafThemes.resolve({type}),key=t.id+'-'+kind
 if(typeof DayleafVideoAssets==='undefined'||!DayleafVideoAssets.includes(key))return ''
 const title=kind==='intro'?'Watch your introduction':'Watch how to use your studio'
 const desc=kind==='intro'?'Meet your learning style and its personal space.':'Follow a guided tour of the real controls and learning steps.'
 return '<section class="studio-video"><h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p><button type="button" class="studio-preview" data-act="playGuideVideo" aria-label="'+esc(title)+'"><img src="'+esc(kind==='intro'?'artwork/material-video.webp':'artwork/material-notes.webp')+'" alt="" width="160" height="160"><span>Play video</span></button><video hidden controls preload="none" playsinline aria-label="'+esc(title)+'"><source src="'+esc(key)+'.mp4" type="video/mp4"><track kind="captions" src="'+esc(key)+'.vtt" srclang="en" label="English captions">Your browser can download this video instead.</video><a class="btn text" href="'+esc(key)+'.mp4" download="'+esc(key)+'.mp4">'+I('download',16)+' Download video</a></section>'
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
function playGuideVideo(trigger){
 const player=trigger.nextElementSibling
 if(!player||player.tagName!=='VIDEO')return
 for(const item of document.querySelectorAll('.studio-video video'))if(item!==player)item.pause()
 trigger.hidden=true
 player.hidden=false
 player.focus({preventScroll:true})
 player.play().catch(()=>{ /* Leave native controls and the download link available. */ })
}
Object.assign(actions,{profileStudioGuide,playGuideVideo})
