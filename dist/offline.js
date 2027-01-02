/* Device-only backup merging and the optional, encrypted progress relay. */
const Offline=(()=>{
  const clone=v=>structuredClone(v), equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
  function merge(local,incoming,policy='local'){
    if(!['local','incoming'].includes(policy))throw Error('Choose which version wins a conflict.')
    const result=clone(local), conflicts=[], useIncoming=new Set()
    for(const key of ['materials','sessions','outputs']){
      const list=result[key], byId=new Map(list.map((r,i)=>[r.id,i]))
      for(const rec of incoming[key]){
        if(!byId.has(rec.id)){list.push(clone(rec));useIncoming.add(rec.id);continue}
        const idx=byId.get(rec.id)
        if(!equal(list[idx],rec)){
          conflicts.push({area:key,title:rec.title,id:rec.id})
          if(policy==='incoming'){list[idx]=clone(rec);useIncoming.add(rec.id)}
        }
      }
    }
    result.done=[...new Set([...local.done,...incoming.done])]
    if(incoming.askChats){
      result.askChats=result.askChats||[]
      for(const chat of incoming.askChats){
        const at=result.askChats.findIndex(c=>c.id===chat.id)
        if(at<0){if(result.askChats.length>=100)throw Error('Combining these backups would exceed 100 chats. Delete an unneeded chat or keep a separate backup.');result.askChats.push(clone(chat))}
        else if(!equal(result.askChats[at],chat)){conflicts.push({area:'Ask chats',title:chat.title,id:chat.id});if(policy==='incoming')result.askChats[at]=clone(chat)}
      }
    }
    // The optional model is a receiving-device preference, never imported consent.
    for(const key of Object.keys(incoming)){
      if(['version','revision','materials','sessions','outputs','done','askChats','askLocalModel'].includes(key))continue
      if(result[key]==null)result[key]=clone(incoming[key])
      else if(incoming[key]!=null&&!equal(result[key],incoming[key])){
        conflicts.push({area:key,title:key})
        if(policy==='incoming')result[key]=clone(incoming[key])
      }
    }
    return {result,conflicts,useIncoming}
  }
  const total=state=>[...state.materials,...state.outputs].reduce((n,x)=>n+(x.file&&Number.isFinite(x.bytes)?x.bytes:0),0)
  return {merge,total}
})();
if(typeof module!=='undefined')module.exports=Offline
if(typeof document!=='undefined'){
  let installPrompt=null, pendingImport=null
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e})
  window.addEventListener('appinstalled',()=>{installPrompt=null;toast('Dayleaf installed')})
  const stateText=()=>navigator.onLine?'Online':'Offline · saved materials available'
  const syncStorage='dayleaf-progress-pair-v1'
  let syncBusy=false,syncConnecting=false,syncProblem='',pairingDraft=''
  function syncConfig(){try{const x=JSON.parse(localStorage.getItem(syncStorage)||'null');return x&&typeof x.secret==='string'&&typeof x.device==='string'?x:null}catch{return null}}
  function persistSync(config){try{localStorage.setItem(syncStorage,JSON.stringify(config))}catch{throw Error('Device storage is full or blocked. Sync stopped; your saved library stays on this device.')}}
  function forgetSync(){localStorage.removeItem(syncStorage);syncProblem='';pairingDraft=''}
  async function syncAvailable(){
    const result=await SyncProgress.request(null,{base:SyncProgress.path+'/status'})
    if(!result.enabled)throw Error('The optional sync relay is not configured. You can still move your library using a backup.')
  }
  function syncSection(){
    const c=syncConfig()
    if(!c)return '<h3>Sync learning progress</h3>'+hint('Optional: share completion dates, numeric reading and playback positions, recall results and recorded minutes with a paired device. Materials, personal profile, questions, notes, answers and lesson files stay local.')+
      '<p id="sync-status" class="hint">Checking optional sync service…</p>'+foot(button('syncCreate','Make a pairing code','lock'),button('syncJoin','Use a pairing code','upload'))
    const m=c.meta||{}
    return '<h3>Sync learning progress</h3>'+note(esc(syncProblem||(m.lastSync?'Last sync: '+new Date(m.lastSync).toLocaleString():'Paired; waiting for first sync.')))+
      hint(c.auto&&navigator.locks?'Automatic sync while Dayleaf is open and connected.':c.auto?'This browser needs Sync now; automatic sync requires tab coordination.':'Automatic sync paused. Use Sync now when you are ready.')+
      (m.pending?hint(plural(m.pending,'progress record')+' waiting for matching materials, plans or practice cards. Import the same private backup on this device.'):'')+
      (m.conflicts?hint(plural(m.conflicts,'difference')+' compared. The higher saved logical revision wins; simultaneous changes have a stable device tie-break.'):'')+
      foot(button('syncNow','Sync my progress','catchup'),button('syncShowCode','Show my pairing code','lock'),button('syncToggle',c.auto?'Pause auto-sync':'Resume auto-sync'))+
      foot(button('syncDisconnect','Disconnect this device'),button('syncRetire','Delete shared progress','trash','danger'))
  }
  async function currentShelfRevision(){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('dayleaf-study',1)
      req.onerror=()=>reject(Error('Could not check changes from other tabs.'))
      req.onsuccess=()=>{
        const db=req.result
        try{
          const get=db.transaction('data').objectStore('data').get('shelf')
          get.onsuccess=()=>{db.close();resolve(get.result?.revision||0)}
          get.onerror=()=>{db.close();reject(Error('Could not check changes from other tabs.'))}
        }catch(e){db.close();reject(e)}
      }
    })
  }
  async function assertCurrentShelf(){
    if(await currentShelfRevision()!==data.revision)throw Error('Another tab changed your library. Reload this tab before syncing.')
  }
  async function runDeviceSync(quiet=false){
    if(syncBusy||saving||!data?.profile)return false
    if(!syncConfig()||!navigator.onLine)return false
    if(quiet&&!navigator.locks)return false
    syncBusy=true
    try{
      if(navigator.locks)return await navigator.locks.request('dayleaf-progress-sync',{ifAvailable:true},async lock=>{
        if(!lock){if(!quiet)toast('Another tab is syncing. Try again in a moment.');return false}
        return executeDeviceSync(quiet)
      })
      return await executeDeviceSync(quiet)
    }finally{syncBusy=false}
  }
  async function executeDeviceSync(quiet=false){
    const c=syncConfig()
    if(!c)return false
    try{
      await assertCurrentShelf()
      const meta=await SyncProgress.exchange({secret:c.secret,device:c.device,meta:c.meta,read:()=>data,
        saveMeta:async m=>{
          await assertCurrentShelf()
          const latest=syncConfig()
          if(!latest||latest.secret!==c.secret||latest.device!==c.device||latest.generation!==c.generation)throw Error('The sync pair changed or a backup was restored.')
          persistSync({...latest,meta:m})
        },
        applyLocal:async(next,revision)=>{
          await assertCurrentShelf()
          if(data.revision!==revision||syncConfig()?.generation!==c.generation)throw Error('Library changed during sync; retrying is safe.')
          if(!SyncProgress.equal(data,next)){S.validate(next);await update(d=>Object.assign(d,next))}
        }})
      syncProblem=''
      if(!quiet)toast(meta.pending?'Progress synced. Some records need matching materials.':'Learning progress synced.')
      return true
    }catch(e){syncProblem=e.message||'Progress could not be synced. Your local copy is safe.';if(!quiet)fail(e);return false}
  }
  async function connectSync(secret){
    if(!data.profile)throw Error('Set up your learner profile first.')
    if(syncConfig())throw Error('Disconnect the current pair first.')
    if(syncConnecting)return
    syncConnecting=true
    try{
      await syncAvailable()
      await SyncProgress.credentials(secret)
      persistSync({secret,device:crypto.randomUUID(),generation:crypto.randomUUID(),auto:true,meta:null})
      const ok=await runDeviceSync(false)
      pairingDraft=''
      syncGallery()
      toast(ok?'Device paired and progress synced.':'Device paired locally. '+(syncProblem||'Sync later when connected.'))
    }finally{syncConnecting=false}
  }
  function explainPairing(){return hint('Pair only your own trusted devices. Keep this secret code private. The relay stores encrypted progress and cannot read it. Anyone with the pairing code can read the progress. For matching lesson IDs, first restore the same private Dayleaf backup on the other device. This does not upload source files or personal profile information.') }
  function makePair(){
    if(syncConfig())return syncGallery()
    pairingDraft=SyncProgress.code()
    show('Create a private sync pair',explainPairing()+field('pair','Pairing code',pairingDraft,'readonly')+foot(button('syncCopyDraft','Copy code'),button('syncGallery','Cancel'),submit('Connect and sync')),async()=>connectSync(pairingDraft))
  }
  function joinPair(){
    if(syncConfig())return syncGallery()
    show('Join your private sync pair',explainPairing()+hint('The existing shared progress wins where dates or positions already exist. New local progress is added. Later edits are resolved by saved logical revisions.')+field('pair','Pairing code','','required autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="43"')+foot(button('syncGallery','Cancel'),submit('Connect and sync')),async fd=>connectSync(String(fd.get('pair')||'').trim()))
  }
  function showPair(){
    const c=syncConfig();if(!c)return syncGallery()
    show('Your private pairing code',explainPairing()+field('pair','Pairing code',c.secret,'readonly')+foot(button('syncCopyCode','Copy code'),button('syncGallery','Done')))
  }
  function pauseProgressSyncForRestore(){
    const c=syncConfig()
    if(c){try{persistSync({...c,generation:crypto.randomUUID(),auto:false,meta:null})}catch{forgetSync()}syncProblem='Library restored. Review your saved data before syncing; shared progress will take priority on reconnection.'}
  }
  window.pauseProgressSyncForRestore=pauseProgressSyncForRestore
  setInterval(()=>{const c=syncConfig();if(c?.auto&&navigator.onLine&&!modal.open&&!saving)runDeviceSync(true)},30000)

  function checkOfflineReady(){
    if('caches'in window)caches.keys().then(keys=>{const el=$('#offline-ready');if(el)el.textContent=keys.some(k=>k.startsWith('dayleaf-shell-'))?'Offline app files are saved on this device.':'Offline files are not ready yet. Open Dayleaf online once.'}).catch(()=>{})
    else if($('#offline-ready'))$('#offline-ready').textContent='This browser does not support the offline app shell. Local files still work while Dayleaf is open.'
    navigator.storage?.estimate?.().then(q=>{
      const c=$('#capacity');if(c)c.textContent=bytes(Offline.total(data))+' in Dayleaf files. Browser reports '+bytes(q.usage||0)+' used of '+bytes(q.quota||0)+' available quota.'
    }).catch(()=>{})
  }
  function deviceSettings(){
    const theme=DayleafThemes.resolve(data.profile)
    show('Settings',accountPage('Settings','Your device','Choose how the app looks, sounds and works on this device.',
      '<div class="gallery-account-rows">'+
      accountRow(data.profile?'appearanceGallery':'profile','Appearance',data.profile?theme.world.name:'Find your study style first','picture')+
      accountRow('accessibilityGallery','Accessibility','Text size and movement','person')+
      accountRow('studyReminders','Reminders','Choose when Dayleaf reminds you','clock')+
      accountRow('audioHelpGallery','Audio and voices','Playback and voice files','audio')+
      accountRow('installGallery','Install and offline access','Use Dayleaf from this device','download')+
      accountRow('data','Storage and backups','Review your local files','lock')+'</div>',
      {section:'Preferences',back:data.profile?'profile':'close',backLabel:data.profile?'My account':'Today'}),null,true)
    if(typeof setProfileDialog==='function')setProfileDialog('profile-device-dialog')
  }
  function accessibilityGallery(){
    show('Accessibility',accountPage('Make it comfortable.','My account / Device','Choose what makes reading and listening easier on this device.',
      '<div class="gallery-setting-controls">'+select('textSize','Text size',['Normal','Large','Extra large'],data.settings?.textSize||'Normal')+
      '<label class="choice"><input name="reduceMotion" type="checkbox" '+(data.settings?.reduceMotion?'checked':'')+'><span><strong>Reduce motion</strong><small>Keep moving details still</small></span></label>'+
      '<label class="choice"><input name="highContrast" type="checkbox" '+(data.settings?.highContrast?'checked':'')+'><span><strong>Higher contrast</strong><small>Make words and controls stand out.</small></span></label>'+
      '<label class="choice"><input name="showCaptions" type="checkbox" '+(data.settings?.showCaptions?'checked':'')+'><span><strong>Show captions</strong><small>Use captions when a video includes them.</small></span></label></div>'+
      '<div class="gallery-readable-example"><strong>Reading preview</strong><p>One clear idea at a time. Choose words that make sense to you.</p></div>',
      {art:'green/read.png',section:'Display options',back:'device',backLabel:'Settings',actionsHtml:foot(submit('Save changes','check'),button('resetAccessibility','Reset to defaults','','text'))}),async fd=>{
      const textSize=fd.get('textSize')
      if(!['Normal','Large','Extra large'].includes(textSize))throw Error('Choose a text size.')
      await update(d=>{d.settings={...(d.settings||{}),textSize,reduceMotion:fd.has('reduceMotion'),highContrast:fd.has('highContrast'),showCaptions:fd.has('showCaptions')}})
      accessibilityGallery();toast('Device settings saved')
    },true)
    if(typeof setProfileDialog==='function')setProfileDialog('profile-accessibility-dialog')
    const size=$('[name="textSize"]'),preview=$('.gallery-readable-example')
    if(size&&preview){const refresh=()=>{preview.dataset.size=size.value};size.addEventListener('change',refresh);refresh()}
  }
  function installGallery(){
    show('Offline access',accountPage('Study offline.','This device','Keep learning when you have no internet. Your saved source files stay here.',
      '<div class="gallery-install-status"><p id="offline-ready">Checking offline app files…</p><p id="capacity">'+esc(bytes(Offline.total(data)))+' of your saved files.</p></div>'+
      '<div class="gallery-account-rows"><div class="device-status-row"><span><strong>Books and notes</strong><small>Saved on this device</small></span><span class="device-status">'+esc(plural(data.materials.filter(m=>m.kind==='book'||m.kind==='note').length,'source'))+'</span></div><div class="device-status-row"><span><strong>Saved audio</strong><small>Available recordings</small></span><span class="device-status">'+esc(plural(data.outputs.filter(o=>o.format==='audio'&&o.file).length,'lesson'))+'</span></div><div class="device-status-row"><span><strong>Voice tools</strong><small>Natural voice engine download, 92.4 MB</small></span><span class="device-status" id="offline-voice-status">Checking…</span></div>'+accountRow('installApp','Add to Home Screen','Install from your browser, if supported','download')+
      accountRow('keepStorage','Keep files offline','Ask this browser to preserve local files','lock')+
      accountRow('backup','Save a backup','Keep your own private copy','download')+'</div>'+
      hint('Use your browser’s Install app or Add to Home Screen option when the install prompt is not offered. NotebookLM and web links still need internet.'),
      {art:'green/read.png',section:stateText(),back:'device',backLabel:'Settings',actionsHtml:foot(button('installApp','Install Dayleaf','download','primary'))}),null,true)
    if(typeof setProfileDialog==='function')setProfileDialog('profile-install-dialog')
    checkOfflineReady();const voice=$('#offline-voice-status');if(voice){if(typeof VoiceModel!=='undefined'&&VoiceModel.has){VoiceModel.has().then(v=>{if(voice.isConnected)voice.textContent=v?'Available':'Not downloaded'}).catch(()=>{if(voice.isConnected)voice.textContent='Check in Audio studio'})}else voice.textContent='Check in Audio studio'}
  }
  function syncGallery(){
    show('Sync progress',accountPage('Connect another device.','My account / My data','Pair your own devices to keep your place. Your books stay on this device.',
      '<div class="gallery-sync-controls">'+syncSection()+'</div>'+accountRow('backup','Use a backup instead','Move files yourself','download'),
      {art:'green/privacy.png',section:syncConfig()?'Paired device':'Connection status',back:'data',backLabel:'My data'}),null,true)
    if(typeof setProfileDialog==='function')setProfileDialog('profile-sync-dialog')
    if(!syncConfig()){
      const el=$('#sync-status')
      if(el)syncAvailable().then(()=>{if(el.isConnected)el.textContent='Optional encrypted sync service is ready.'}).catch(()=>{if(el.isConnected)el.textContent='The optional sync server is not connected on this copy. Private backups remain available.'})
    }
  }
  function applyPreferredCaptions(video){
    if(!data?.settings?.showCaptions||video?.tagName!=='VIDEO'||video.dataset.dayleafCaptionApplied)return
    const track=Array.from(video.textTracks||[]).find(t=>t.kind==='captions'||t.kind==='subtitles')
    if(track){video.dataset.dayleafCaptionApplied='true';track.mode='showing'}
  }
  document.addEventListener('loadedmetadata',e=>applyPreferredCaptions(e.target),true)
  function applyDeviceSettings(){
    document.documentElement.dataset.textSize=data.settings?.textSize||'Normal'
    document.documentElement.classList.toggle('reduce-motion',!!data.settings?.reduceMotion)
    document.documentElement.classList.toggle('high-contrast',data.settings?.highContrast??(window.matchMedia?.('(prefers-contrast: more)').matches||false))
    if(data.settings?.showCaptions)for(const video of document.querySelectorAll('video'))applyPreferredCaptions(video)
  }
  function openMerge(){
    show('Combine two private backups',hint('Keep both libraries by adding new records. Review any differences first. If the same record changed on both devices, choose which copy to keep.')+'<label>Dayleaf backup<input type="file" name="backup" accept=".dayleaf,application/octet-stream" required></label>'+foot(button('device','Cancel'),submit('Compare the two copies')),async fd=>{
      const f=fd.get('backup');if(!f?.size)throw Error('Choose a backup file.')
      pendingImport=await S.readBackup(f)
      const m=Offline.merge(data,pendingImport.state)
      show('Compare the two copies',hint(plural(m.conflicts.length,'difference')+' found. Your library stays unchanged until you save the merged copy.')+
        (m.conflicts.length?'<div class="reading">'+m.conflicts.map(c=>esc(c.area+': '+c.title)).join('<br>')+'</div>':'')+
        select('policy','If a record differs',['Keep this device','Use backup version'],'Keep this device')+
        note('Download a backup first if you need to undo this merge. Your device settings and any other conflicting progress section follow the selected version.')+
        foot(button('backup','Back up first','download'),button('device','Cancel'),submit('Save combined library')),async f2=>{
          const m2=Offline.merge(data,pendingImport.state,f2.get('policy')==='Use backup version'?'incoming':'local')
          const files=pendingImport.files.filter(([id])=>m2.useIncoming.has(id))
          S.validate(m2.result)
          await update(d=>{Object.assign(d,m2.result)},files)
          pendingImport=null;hide();toast('Backups merged')
        },true)
    })
  }
  Object.assign(actions,{
    device:deviceSettings,accessibilityGallery,installGallery,syncGallery,
    resetAccessibility:async()=>{await update(d=>{d.settings={...(d.settings||{}),textSize:'Normal',reduceMotion:false,showCaptions:false};delete d.settings.highContrast});accessibilityGallery();toast('Accessibility settings reset.')},
    mergeBackup:openMerge,
    syncCreate:makePair,syncJoin:joinPair,syncShowCode:showPair,
    syncCopyDraft:()=>copy(pairingDraft),syncCopyCode:()=>{const c=syncConfig();if(c)return copy(c.secret)},
    syncNow:async()=>{if(syncBusy)return toast('Sync is already running.');if(!navigator.onLine)return toast('Offline. Your saved progress is safe.');const ok=await runDeviceSync();if(ok)syncGallery()},
    syncToggle:()=>{const c=syncConfig();if(c){if(syncBusy)return toast('Wait for sync to finish.');persistSync({...c,auto:!c.auto});syncGallery();toast(c.auto?'Automatic sync paused.':'Automatic sync resumed.')}},
    syncDisconnect:()=>{if(syncBusy)return toast('Wait for sync to finish.');show('Disconnect this device?',hint('Your local progress stays here. The encrypted shared copy stays available to other paired devices. This removes the pairing code from this browser.')+foot(button('syncGallery','Cancel'),submit('Disconnect')),async()=>{forgetSync();syncGallery();toast('Device disconnected.')})},
    syncRetire:()=>{if(syncBusy)return toast('Wait for sync to finish.');show('Delete the shared copy?',note('This retires the pairing code for every paired device. Other devices keep their own local progress. To sync again, make a new pairing code.')+foot(button('syncGallery','Cancel'),submit('Delete shared progress')),async()=>{const c=syncConfig();if(!c)return syncGallery();const {auth}=await SyncProgress.credentials(c.secret);const r=await SyncProgress.request(auth,{method:'DELETE'});if(!r.retired)throw Error('Could not verify shared progress was deleted.');forgetSync();syncGallery();toast('Shared progress deleted; local files kept.')})},

    installApp:async()=>{
      if(installPrompt){await installPrompt.prompt();await installPrompt.userChoice;installPrompt=null}
      else toast('Use your browser menu: Install app or Add to Home Screen, if supported.')
    },
    keepStorage:async()=>{
      if(!navigator.storage?.persist)return toast('This browser cannot request persistent storage.')
      const ok=await navigator.storage.persist()
      toast(ok?'Browser will try to retain Dayleaf storage.':'Storage protection not granted. Keep backups.')
    }
  })
  window.addEventListener('online',()=>{if(data)render();if(syncConfig()?.auto&&!modal.open)runDeviceSync(true)})
  window.addEventListener('offline',()=>{if(data)render()})
  if('serviceWorker'in navigator&&location.protocol!=='file:')window.addEventListener('load',()=>{
    navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(e=>console.warn('Offline app shell not installed:',e.message))
  })
}
