// Project navigation adapter. The project selector is rebuilt on every workspace render.
;(()=>{
'use strict'
function guardWorkspace(){
 let latest
 try{latest=localStorage.getItem('eew.projects.1')}catch{return}
 if(readFailed||latest===stored||$('workspaceConflict'))return
 const note=document.createElement('div'),refresh=document.createElement('button')
 note.id='workspaceConflict';note.className='bfSource';note.setAttribute('role','alert')
 note.textContent='Projects changed in another tab. Results here are out of date. Copy any unsaved changes before reloading.'
 refresh.textContent='Reload';refresh.onclick=()=>location.reload()
 note.append(refresh);document.body.prepend(note)
 for(const field of document.querySelectorAll('button,input,select,textarea')){
  if(field===refresh)continue
  if(field.tagName==='INPUT'||field.tagName==='TEXTAREA')field.readOnly=true
  else field.disabled=true
 }
 for(const ev of ['click','keydown','change','input'])document.addEventListener(ev,e=>{
  if(note.contains(e.target)||ev==='keydown'&&(e.ctrlKey||e.metaKey))return
  e.preventDefault();e.stopImmediatePropagation()
 },true)
 refresh.focus()
}
window.addEventListener('storage',e=>{if(e.key==='eew.projects.1'||e.key===null)guardWorkspace()})
window.addEventListener('pageshow',e=>{if(e.persisted)guardWorkspace()})
function syncStudyModes(){
 const p=project()
 if(typeof Modes!=='undefined'){
  try{sessionStorage.setItem('bifilar.calculator.project',p.id)}catch{}
  let modes=$('workspaceModes')
  if(!modes){modes=$el('div');modes.id='workspaceModes';$('warning').after(modes)}
  modes.replaceChildren()
  // Shared reminders are available even on read-only reports. No topology,
  // fault or protection values can be filled from these surfaces.
  if(!['cables','studies'].includes(page)&&globalThis.BFLearn){
   const topic={loads:'load',equipment:'equipment',home:'project'}[page]||page
   globalThis.BFLearn.mount(modes,{domain:topic,title:sections[page],summary:'Review reminders',context:{},projectId:p.id,fields:()=>[]})
  }
  const targets={overview:'demand',protection:'branch',faults:'sequence',calculations:'transformer',cables:'cable',equipment:'assets',distribution:'flow'}
  if(page!=='studies')globalThis.BFKnowledge?.inline(modes,targets[page]||({loads:'demand',mcc:'motor',gear:'duty',feeders:'segments',schedule:'branch',criteria:'nec'}[page]||'project'))
  if(Object.hasOwn(targets,page)){
   modes.append(Modes.strip('Project',mode=>{
    try{sessionStorage.setItem('bifilar.study.'+p.id,targets[page])}catch{}
    $('studies').dataset.enterMode=mode
    location.hash='studies'
   }))
  }
 }
}
if($('projects')&&typeof MutationObserver!=='undefined'&&typeof project==='function'){
 new MutationObserver(syncStudyModes).observe($('projects'),{childList:true})
 syncStudyModes()
}
})()
