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
 const warnings=[]
 for(const x of rows.filter(x=>x.bus===n.tag)){
  if(n.volts&&x.voltage&&+n.volts!==+x.voltage)warnings.push(x.tag+' · check '+x.voltage+' V')
  if(+n.phases===1&&+x.phase===3)warnings.push(x.tag+' · check 3-phase load')
 }
 for(const x of p.nodes.filter(x=>x.parent===n.tag)){
  if(n.volts&&x.inlet&&+n.volts!==+x.inlet)warnings.push(x.tag+' · check input voltage')
 }
 return {rows,a,z,limit,spare,warnings}
}
function rankSupplies(p,loads){
 if(!loads.length)return []
 const moved=new Set(loads)
 const clean=v=>String(v||'').trim().toLowerCase()
 return p.nodes.flatMap(n=>{
  if(loads.some(x=>n.volts&&x.voltage&&+n.volts!==+x.voltage||+n.phases===1&&+x.phase===3||n.service&&n.service!==x.service))return []
  const next={...p,loads:p.loads.map(x=>moved.has(x)?{...x,bus:n.tag}:x)}
  const chain=ancestors(p.nodes,n.tag).map(tag=>studyNode(next,p.nodes.find(x=>x.tag===tag)))
  if(chain.some(s=>s.spare!==null&&s.spare<0))return []
  const local=loads.filter(x=>n.area&&clean(x.location)===clean(n.area)).length
  const verified=chain.every(s=>s.limit&&!s.warnings.length)&&n.volts&&loads.every(x=>x.voltage)
  const margin=Math.min(...chain.map(s=>s.limit?s.spare/s.limit:0))
  return [{tag:n.tag,local,verified:!!verified,margin,spare:chain[0].spare}]
 }).sort((a,b)=>b.verified-a.verified||b.local-a.local||b.margin-a.margin)
}
if(typeof module!=='undefined')module.exports={localAllowances,ancestors,studyNode,rankSupplies}

