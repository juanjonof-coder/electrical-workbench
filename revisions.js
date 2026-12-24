const methodVersion='Demand 2.2'
function identify(p){
 for(const item of [p,...p.nodes,...p.loads,...p.links])item.id??=crypto.randomUUID()
}
function revisionTotals(p,calc){
 const d=k=>calc(p.loads,k,p.kva,p.limit,p.factors,p.v).kva
 return {Connected:d('installed'),Winter:d('w'),Summer:d('s')}
}
function snapshot(p,label,calc){
 return {label,created:new Date().toISOString(),method:methodVersion,totals:revisionTotals(p,calc),project:structuredClone(p)}
}
function compareProjects(before,after){
 const changes=[]
 const describe=x=>x.tag||[x.from,x.to].join(' → ')
 const comparable=v=>v&&typeof v==='object'?JSON.stringify(v,(_,item)=>
  item&&typeof item==='object'&&!Array.isArray(item)?Object.fromEntries(Object.entries(item).sort(([a],[b])=>a.localeCompare(b))):item):v??''
 const fields=(label,x,y)=>{
  const keys=[...new Set([...Object.keys(x),...Object.keys(y)])].filter(k=>k!=='id'&&comparable(x[k])!==comparable(y[k]))
  if(!keys.length)return
  const names={necOverride:'NEC factor override',kw:'Rating',split:'Motor %',eff:'Efficiency %',km:'Motor loading %',bus:'Supply',w:'Winter %',s:'Summer %',v:'Default V',kva:'Capacity kVA',limit:'Limit %',mpf:'Motor PF',pf:'Static PF'}
  const display=v=>v==null||v===''?'—':String(comparable(v))
  changes.push([label,keys.map(k=>(names[k]||k)+' '+display(x[k])+' → '+display(y[k])).join(' · ')])
 }
 const criteria=({loads,nodes,links,cables,factors,comparison,pending,...rest})=>rest
 fields('Project',criteria(before),criteria(after))

 fields('Service factors',before.factors,after.factors)
 for(const [key,label] of [['loads','Load'],['nodes','Equipment'],['links','Link'],['cables','Cable']]){
  const index=p=>new Map((p[key]||[]).map(x=>[x.id,x]))
  const a=index(before),b=index(after)
  for(const [id,x] of a){
   if(!b.has(id))changes.push([describe(x),label+' removed'])
   else fields(describe(x),x,b.get(id))
  }
  for(const [id,x] of b)if(!a.has(id))changes.push([describe(x),label+' added'])
 }
 return changes
}
if(typeof module!=='undefined')module.exports={snapshot,compareProjects,identify,revisionTotals}
else document.addEventListener('DOMContentLoaded',()=>{
 const dialog=$('historyBox'),select=$('savedList'),title=$('revisionLabel')
 const records=()=>data.revisions?.[project().id]||[]
 const selected=()=>records()[Number(select.value)]
 function compare(){
  const saved=selected(),p=project(),box=$('differences')
  box.replaceChildren()
  $('savedReview').hidden=!saved
  $('emptyHistory').hidden=!!saved
  if(!saved)return
  const diffs=compareProjects(saved.project,p),current=revisionTotals(p,demand)
  $('historyMeta').textContent=new Date(saved.created).toLocaleString()+' · '+saved.method+(saved.method===methodVersion?'':saved.method==='Demand 2.0'?' · Earlier NEC factor rules':' · Earlier connected value used motor loading')+' · '+saved.project.loads.length+' saved loads'
  $('revisionStats').replaceChildren()
  for(const k of ['Connected','Winter','Summer']){
   const diff=current[k]-saved.totals[k],tile=$el('div')
   tile.append($el('small',k+' · kVA'),$el('strong',fmt(saved.totals[k])+' → '+fmt(current[k])),$el('span',Math.abs(diff)<.005?'Unchanged':(diff>0?'+':'')+fmt(diff)+' kVA'))
   $('revisionStats').append(tile)
  }
  $('changeCount').textContent=diffs.length?diffs.length+' changed record'+(diffs.length===1?'':'s'):'No changes since this revision'
  for(const [name,detail] of diffs){
   const row=$el('div');row.append($el('b',name),$el('span',detail));box.append(row)
  }
  $('restoreCopy').disabled=false
 }
 function refresh(){
  select.replaceChildren(...records().map((r,i)=>new Option('R'+String(i+1).padStart(2,'0')+' · '+r.label,i)).reverse())
  select.value=String(records().length-1);compare()
 }
 $('historyButton').onclick=()=>{
  title.value='';$('historyStatus').textContent='';$('historyTitle').textContent=project().name
  refresh();dialog.showModal()
 }
 $('historyClose').onclick=()=>dialog.close()
 select.onchange=compare
 function commit(next){
  try{localStorage.setItem('eew.projects.1',JSON.stringify(next))}
  catch{$('historyStatus').textContent='Save failed. Browser storage is unavailable or full. Your working project is unchanged.';return false}
  data=next;prev=null;$('storage').textContent='Saved in this browser';render();return true
 }
 $('revisionForm').onsubmit=e=>{
  e.preventDefault()
  const label=title.value.trim()
  if(!label){$('historyStatus').textContent='Enter a revision name.';return}
  const next=structuredClone(data)
  next.revisions??={}
  const list=next.revisions[project().id]??=[]
  list.push(snapshot(project(),label,demand))
  if(commit(next)){
   title.value='';refresh();$('historyStatus').textContent='Revision saved in this browser.'
  }
 }
 $('restoreCopy').onclick=()=>{
  const next=structuredClone(data),r=selected(),copy=structuredClone(r.project)
  const base=copy.name+' · '+r.label
  let suffix='',n=1
  while(next.items.some(p=>p.name.toLowerCase()===(base+suffix).toLowerCase()))suffix=' ('+(++n)+')'
  copy.name=base+suffix;copy.id=crypto.randomUUID()
  next.idx=next.items.push(copy)-1
  if(commit(next)){
   $('find').value='';$('busFilter').value='';focusTag='';render();dialog.close()
  }
 }
})

