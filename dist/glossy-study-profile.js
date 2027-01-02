/* The same emerald visual identity, with a different working arrangement
 * for each learner's preferred way of studying. No data or abilities change. */
const DayleafStudyProfile=(()=>{
 const plans={
  explorer:{title:'What are you curious about?',tag:'The Explorer',art:'notebook',lead:'Pick a question and see where the ideas take you.',action:'ask',label:'Ask a question',icon:'search',steps:[['Ask','Start with one thing you want to know.'],['Connect','Find links between your books and notes.'],['Discover','Build a lesson from what you find.']]},
  planner:{title:'Plan your next lesson.',tag:'The Planner',art:'calendar',lead:'Give every lesson a place in your week.',action:'weekPlan',label:'Plan my week',icon:'schedule',steps:[['Plan','Choose a time that works for you.'],['Learn','Work through one lesson at a time.'],['Check','See what you finished in Progress.']]},
  maker:{title:'Put it into practice.',tag:'The Maker',art:'tiles',lead:'Turn a useful idea into something you can try.',action:'playLearn',label:'Play and learn',icon:'sparkle',steps:[['Learn','Open a lesson on a useful idea.'],['Try','Try a question or a learning game.'],['Improve','Check what you remembered.']]},
  storyteller:{title:'Start with a story.',tag:'The Storyteller',art:'notebook',lead:'Read or listen to a lesson and bring its ideas to life.',action:'library',label:'Open my library',icon:'book',steps:[['Read','Open a book or another source.'],['Listen','Prepare an audio lesson or a podcast.'],['Reflect','Notice how the ideas apply to your life.']]}
 };
 function render(container,p){
  if(!p||!container||container.dataset.view!=='today')return;
  const style=container.dataset.studyStyle,choice=plans[style],home=container.querySelector('.glossy-home');
  if(!choice||!home||home.querySelector('.study-profile-desk'))return;
  const panel=document.createElement('section');panel.className='study-profile-desk';panel.dataset.style=style;panel.setAttribute('aria-labelledby','study-desk-heading');
  const count=p=>I([['chat','link','book'],['schedule','book','check'],['book','edit','check'],['book','headphones','note']][['explorer','planner','maker','storyteller'].indexOf(style)][p],20);
  panel.innerHTML='<div class="study-profile-intro"><span class="study-profile-tag">'+choice.tag+'</span><h2 id="study-desk-heading">'+choice.title+'</h2><p>'+choice.lead+'</p>'+button(choice.action,choice.label,choice.icon,'outline')+'</div><figure class="study-profile-art"><img src="green/'+choice.art+'.png" alt="" loading="lazy" width="627" height="627"></figure><ol class="study-profile-steps">'+choice.steps.map((s,i)=>'<li><span class="study-profile-number" aria-hidden="true">'+count(i)+'</span><div><h3>'+s[0]+'</h3><p>'+s[1]+'</p></div></li>').join('')+'</ol>';
  const fold=home.querySelector('.glossy-fold')||home.querySelector('.glossy-today');if(fold)fold.after(panel);
 }
 return {render,plans};
})();
if(typeof module!=='undefined')module.exports=DayleafStudyProfile;
