(()=>{
 const root=document.getElementById('entries'),search=document.getElementById('find')
 function add(parent,tag,t,cls){
  const e=document.createElement(tag)
  if(t)e.textContent=t
  if(cls)e.className=cls
  parent.append(e)
  return e
 }
 function link(parent,t,url){
  const a=add(parent,'a',t)
  a.href=url
  if(url.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer'}
 }
 const rows=evidence.map(({id,title,kind,check,source,url,scope},i)=>{
  const article=add(root,'article');article.id=id
  const left=add(article,'div'),right=add(article,'div')
  add(left,'div',String(i+1).padStart(2,'0')+'   /   '+kind,'label')
  add(left,'h2',title)
  add(right,'p',check,'value')
  add(right,'p',scope)
  link(right,source+' ↗',url)
  if(id==='mesh'){
   link(right,'Alternative solution · EP, 0.9413 pu ↗','https://scispace.com/pdf/fast-optimal-network-reconfiguration-with-guided-4c2gzik2xh.pdf#page=8')
   add(right,'p','With all five ties closed, the same feeder gives 123.291 kW of losses and a minimum of 0.95328 pu. The source numbers buses from zero. This calculation does not assess whether closing ties is safe.','value')
   link(right,'Vargas · Meshed case, Table 2 ↗','https://es.scribd.com/document/366247445/Reconfiguracion-de-Red-Radial-Minimizando-Perdidas-Walter-Vargas')
   link(right,'Edit the meshed case →','hub.html?study=mesh&feeder=3#powerStudies')
  }
  if(id==='flow'||id==='mesh')link(right,'Compare the three radial layouts →','index.html#demo')
  const actions=add(right,'div',null,'links')
  link(actions,'Open study →','hub.html?study='+id+'#powerStudies')
  const file=i<3||['flow','sequence','mesh'].includes(id)?'network':['transformer','generator','motor','drive','spectrum','stages','battery'].includes(id)?'equipment':['cable','raceway','ground','segments','bond','branch','supports'].includes(id)?'wiring':'protection'
  link(actions,'Test inputs and tolerances ↗','https://github.com/juanjonof-coder/electrical-workbench/blob/gh-pages/published-'+file+'.cjs')
  return article
 })
 function filter(){
  const q=search.value.toLowerCase().trim()
  let n=0
  rows.forEach(r=>{r.hidden=!!q&&!(r.id+' '+r.textContent.toLowerCase()).includes(q);if(!r.hidden)n++})
  document.getElementById('count').textContent=n+' of '+rows.length+' studies'
 }
 search.oninput=filter
 filter()
 if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView()
})()
