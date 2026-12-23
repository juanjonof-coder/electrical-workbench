// A single assigned source per item. Reference links never energize an item.
if(typeof module!=='undefined')var {scenarios,power}=require('./engine.js')
function ancestors(nodes,start){
 const path=[]
 while(start){
  if(path.includes(start))throw Error('This connection would create a supply loop.')
  path.push(start)
  start=nodes.find(n=>n.tag===start)?.parent
 }
 return path
}
function localAllowances(p,n){
 const mode=n.allowanceMode||'auto'
 if(mode==='off'||(mode==='auto'&&n.parent))return {growth:0,spare:0}
 const source=mode==='custom'?n:p
 return {growth:Number(source.growth||0),spare:Number(source.spare||0)}
}
function studyNode(p,n){
 const rows=p.loads.filter(x=>ancestors(p.nodes,x.bus).includes(n.tag))
 const a=scenarios({...p,...localAllowances(p,n)},rows),base=a.totals[a.peak]
 const f=base.kva?a.design/base.kva:0
 const z=power(base.kw*f,base.kvar*f,Number(n.volts),Number(n.phases)||3)
 const limit=Number(n.capacity)||(n.volts&&n.rating?Number(n.volts)*Number(n.rating)*Math.sqrt(Number(n.phases)||3)/1000:0)
 const spare=limit?limit-z.kva:null
 // Check every edge in the selected subtree at its own voltage. A transformer
 // can have different input and output voltages. Never compare a secondary load
 // directly to a primary bus or let a failed child produce a valid parent current.
 const warnings=new Set(),byTag=new Map(p.nodes.map(x=>[x.tag,x]))
 function check(from,x,feed){
  const transformer=feed&&/transformer|xfmr/i.test(x.kind||'')
  const input=feed?(x.inlet||(transformer?null:x.volts)):x.voltage
  const label=from.tag+' → '+x.tag
  if(!(from.volts>0)||!(input>0))warnings.add(label+' · missing '+(feed?'input ':'')+'voltage')
  else if(+from.volts!==+input)warnings.add(label+' · '+from.volts+' V supply / '+input+' V input')
  const phase=feed?x.phases:x.phase
  if(feed&&!transformer&&x.inlet&&+x.volts!==+x.inlet)warnings.add(label+' · unmodelled voltage conversion')
  if(+(from.phases||3)!==+(phase||3))warnings.add(label+' · phase mismatch')
 }
 for(const x of rows)check(byTag.get(x.bus)||n,x,false)
 for(const x of p.nodes){
  if(x===n||!x.parent||!ancestors(p.nodes,x.parent).includes(n.tag))continue
  const parent=byTag.get(x.parent)
  if(parent)check(parent,x,true)
  if(!(x.volts>0))warnings.add(x.tag+' · missing output voltage')
 }
 for(const parent of p.nodes){
  if(parent.buses?.length>1&&ancestors(p.nodes,parent.tag).includes(n.tag)){
   const assigned=[...p.nodes.filter(t=>t.parent===parent.tag),...rows.filter(t=>t.bus===parent.tag)]
   if(assigned.some(t=>!parent.buses.some(b=>b.id===parent.sections?.[t.id])))warnings.add(parent.tag+' · assign remaining bus sections')
  }
 }
 if(warnings.size){
  z.amps=null
  for(const t of Object.values(a.totals))t.amps=null
 }
 return {rows,a,z,limit,spare,warnings:[...warnings]}
}
function rankSupplies(p,loads){
 if(!loads.length)return []
 const moved=new Set(loads)
 const clean=v=>String(v||'').trim().toLowerCase()
 return p.nodes.flatMap(n=>{
  if(loads.some(x=>n.volts&&x.voltage&&+n.volts!==+x.voltage||+n.phases===1&&+x.phase===3))return []
  const next={...p,loads:p.loads.map(x=>moved.has(x)?{...x,bus:n.tag}:x)}
  const chain=ancestors(p.nodes,n.tag).map(tag=>typeof equipmentStudy==="function"?equipmentStudy(next,p.nodes.find(x=>x.tag===tag)).study:studyNode(next,p.nodes.find(x=>x.tag===tag)))
  if(chain.some(s=>s.warnings.length||s.spare!==null&&s.spare<0))return []
  const local=loads.filter(x=>n.area&&clean(x.location)===clean(n.area)).length
  const verified=chain.every(s=>s.limit&&!s.warnings.length)&&n.volts&&loads.every(x=>x.voltage)
  const margin=Math.min(...chain.map(s=>s.limit?s.spare/s.limit:0))
  return [{tag:n.tag,local,verified:!!verified,margin,spare:chain[0].spare}]
 }).sort((a,b)=>b.verified-a.verified||b.local-a.local||b.margin-a.margin)
}
if(typeof module!=='undefined')module.exports={localAllowances,ancestors,studyNode,rankSupplies}


