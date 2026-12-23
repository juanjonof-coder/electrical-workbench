// Local project checkpoints are independent of the working localStorage record.
(()=>{
 const openDB=()=>new Promise((resolve,reject)=>{
  const req=indexedDB.open('workbench.archive',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('projects',{autoIncrement:true})
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>resolve(req.result)
 })
 const status=$('archiveStatus'),list=$('checkpoints')
 async function transaction(mode,run){
  const db=await openDB()
  try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction('projects',mode),req=run(tx.objectStore('projects'))
   tx.oncomplete=()=>resolve(req.result)
   tx.onabort=()=>reject(tx.error)
  })}finally{db.close()}
 }
 async function refresh(){
  try{
   const keys=await transaction('readonly',s=>s.getAllKeys())
   list.replaceChildren(new Option('Open a checkpoint as a new project…',''))
   for(const key of keys.reverse()){
    const v=await transaction('readonly',s=>s.get(key))
    list.add(new Option(v.project.name+' · '+new Date(v.created).toLocaleString(),key))
   }
   list.hidden=!keys.length
  }catch{status.textContent='Checkpoint database unavailable in this browser.'}
 }
 $('checkpoint').onclick=async()=>{
  if(hasDraft())return
  const v={project:structuredClone(project()),created:Date.now()}
  try{
   await transaction('readwrite',s=>s.add(v))
   status.textContent='Checkpoint saved on this device.'
   await refresh()
  }catch{status.textContent='Could not save checkpoint. Check browser storage.'}
 }
 list.onchange=async()=>{
  if(!list.value)return
  try{
   const v=await transaction('readonly',s=>s.get(Number(list.value)))
   const q=v.project;q.id=crypto.randomUUID()
   let i=1
   while(data.items.some(x=>x.name===q.name+' · Copy '+i))i++
   q.name+=' · Copy '+i
   $('busFilter').value='';change(()=>{data.idx=data.items.push(q)-1})
   list.value='';location.hash='loads'
  }catch{status.textContent='Could not open checkpoint.'}
 }
 refresh()
 const registry=document.modelContext||navigator.modelContext
 if(!registry?.registerTool)return
 const controller=new AbortController()
 window.addEventListener('pagehide',e=>{if(!e.persisted)controller.abort()})
 try{
  Promise.resolve(registry.registerTool({
   name:'review_distribution',description:'Read active project equipment demand, supply hierarchy and capacity flags. No edits.',
   inputSchema:{type:'object',properties:{},additionalProperties:false},
   execute(){
    if(hasDraft())return {pending:true}
    const p=project()
    return {unassigned:p.loads.filter(x=>!x.bus).length,equipment:p.nodes.map(n=>{
     const s=equipmentStudy(p,n).study
     return {tag:n.tag,parent:n.parent||null,count:s.rows.length,designKVA:s.z.kva,spareKVA:s.spare,issues:s.warnings}
    })}
   }
  },{signal:controller.signal})).catch(()=>{})
 }catch{}
})()
