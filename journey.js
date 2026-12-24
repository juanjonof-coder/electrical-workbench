// Store a validated project and section pointer only. Project records remain in the project store.
const Journey=(()=>{
 'use strict'
 const sections={home:'Dashboard',studies:'Power studies',loads:'Load list',equipment:'Equipment',distribution:'Distribution',overview:'Demand',cables:'Cable sizing',protection:'Protection',faults:'Short circuit',calculations:'Calculations',single:'Single-line diagram',deliverables:'Deliverables'}
 const key='bifilar.resume.1'
 function remember(id,section){
  if(window.self!==window.top||!id||!Object.hasOwn(sections,section))return
  const data=JSON.stringify({id,section})
  for(const name of ['sessionStorage','localStorage']){
   try{if(window[name].getItem(key)!==data)window[name].setItem(key,data)}catch{}
  }
 }
 function last(){
  let projects
  try{projects=JSON.parse(localStorage.getItem('eew.projects.1'))?.items}catch{return}
  if(!Array.isArray(projects))return
  for(const name of ['sessionStorage','localStorage']){
   try{
    const {id,section}=JSON.parse(window[name].getItem(key))
    const p=projects.find(p=>p.id===id)
    if(typeof section==='string'&&Object.hasOwn(sections,section)&&p?.name&&Array.isArray(p.loads))
     return {id,name:p.name,label:sections[section],href:'app.html?v=42&project='+encodeURIComponent(id)+'#'+section}
   }catch{}
  }
 }
 function refresh(){
  const a=document.getElementById('resume')
  if(!a)return
  const item=last()
  a.hidden=!item
  if(!item){a.removeAttribute('href');a.textContent='';return}
  a.href=item.href
  a.textContent='Resume  ·  '+item.name+'  /  '+item.label+'   →'
  a.title=a.textContent
 }
 window.addEventListener('pageshow',refresh)
 window.addEventListener('storage',refresh)
 refresh()
 return {last,remember,refresh}
})()
