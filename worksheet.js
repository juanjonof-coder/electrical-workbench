if(typeof module!=="undefined")var {loadRow,rowPower}=require("./engine.js")
// Grid factors are per unit. The existing calculation engine stores percentages.
const puFields=['eff','split','km','w','s']
function sheetInputs(x,v){
 const r=loadRow({bus:'',pf:1,s:100,w:100,...x},v)
 for(const k of puFields)r[k]=Number((r[k]/100).toPrecision(14))
 return r
}
function cellError(field,message){throw Object.assign(Error(message),{field})}
function checkInputs(raw,p){
 const r={su:1,wu:1,...raw}
 for(const k in r)if(typeof r[k]==='string')r[k]=r[k].trim()
 if(!r.tag||r.tag.toLowerCase()==='unassigned')cellError('tag','Enter a unique tag')
 const number=(k,name,min,max)=>{
  const s=String(r[k]??'').trim(),pct=s.endsWith('%')&&puFields.includes(k)
  const t=pct?s.slice(0,-1):s
  const n=Number(t)/(pct?100:1)
  if(!/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(t)||!Number.isFinite(n)||n<min||n>max)cellError(k,name+' must be '+min+' to '+max)
  r[k]=n
 }
 number('kw','Rating',0,1e6)
 if(r.voltage==null||r.voltage==='')r.voltage=null
 else number('voltage','Voltage',1,1e5)
 if(!['1','3'].includes(String(r.phase)))cellError('phase','Use 1 or 3 phases')
 r.phase=Number(r.phase)
 r.unit=['kW','HP','kVA','kvar','A'].find(u=>u.toLowerCase()===String(r.unit).toLowerCase())
 if(!r.unit)cellError('unit','Use HP, kW, A, kVA or kvar')
 r.service=r.service.toUpperCase()
 if(!Object.hasOwn(p.factors,r.service))cellError('service','Check service code')
 number('split','Motor share',0,1)
 if(r.unit==='A'&&!r.voltage)cellError('voltage','Enter voltage for an ampere rating')
 if(r.unit==='HP'&&r.split!==1)cellError('split','HP requires a motor share of 1')
 if(r.split>0&&!['HP','kW'].includes(r.unit))cellError('split',r.unit+' with motor share above 0 needs review. Use 0 for a static load or enter motor shaft HP or kW.')
 if(r.unit==='kvar'&&Number(r.pf)>=1)cellError('pf','A kvar rating requires a static PF below 1')
 if(!r.split&&r.type.toUpperCase()==='MOTOR')cellError('split','Set motor share above 0 for a motor')
 if(r.split>0){
  number('mpf','Motor PF',.001,1);number('eff','Efficiency',.0001,1);number('km','Motor loading',0,1)
 }else Object.assign(r,{mpf:.9,eff: r.eff>0&&r.eff<=1?Number(r.eff):.95,km:1})
 if(raw.workbookEfficiency)number('eff','Efficiency',.0001,1)
 if(r.split<1)number('pf','Static PF',.001,1)
 else r.pf=1
 for(const k of ['su','wu'])number(k,k==='su'?'Summer duty':'Winter duty',0,1)
 if(r.flc===''||r.flc==null)r.flc=null
 else number('flc','Motor full-load current',.001,1e6)
 if(r.necFactor==null||r.necFactor==='')delete r.necFactor
 else{
  const factor=String(r.necFactor)
  if(!/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(factor)||!Number.isFinite(Number(factor)))cellError('necFactor','Enter a nonnegative NEC factor or clear for Auto')
  r.necFactor=Number(factor)
 }
 number('w','Winter factor',0,1);number('s','Summer factor',0,1)
 for(const k of puFields)r[k]=Number((r[k]*100).toPrecision(14))
 if(r.bus.toLowerCase()==='unassigned')r.bus=''
 rowPower(r,p.factors)
 return r
}
function gridCheck(items,p){
 const used=new Map(),equipment=new Map(p.nodes.map(n=>[n.tag.toLowerCase(),n.tag]))
 const results=items.map((raw,i)=>{
  if(!raw)return {}
  try{
   const x=checkInputs(raw,p),key=x.tag.toLowerCase()
   if(equipment.has(key)||used.has(key))cellError('tag','Duplicate equipment or load tag')
   used.set(key,i)
   return {x}
  }catch(e){return {error:e.message,field:e.field||'tag'}}
 })
 for(const z of results)if(z.x?.bus){
  const k=z.x.bus.toLowerCase()
  if(used.has(k))Object.assign(z,{error:'Supply matches a load tag. Check panel totals.',field:'bus'})
  else {if(!equipment.has(k))equipment.set(k,z.x.bus);z.x.bus=equipment.get(k)}
 }
 return results
}
function draftChanges(rows){
 return rows.flatMap((line,index)=>line.modified?[{index,base:structuredClone(line.source||null),raw:structuredClone(line.raw)}]:[])
}
function draftRows(draft,p){
 let next=p.loads.length
 return draft.map(entry=>{
  if(!entry.base)return {...entry,index:next++}
  const index=p.loads.findIndex(x=>x.id===entry.base.id)
  if(index<0||JSON.stringify(entry.base)!==JSON.stringify(p.loads[index]))throw Error('The saved load '+entry.base.tag+' changed after this draft. Restore its original values before resuming.')
  return {...entry,index}
 })
}
function applySheet(p,loads){
 const tags=new Map(loads.filter(x=>x.id).map(x=>[x.id,x.tag]))
 const changes=new Map(p.loads.map(x=>[x.tag,tags.get(x.id)]))
 for(const link of p.links)for(const k of ['from','to'])link[k]=changes.get(link[k])||link[k]
 p.loads=loads
}
if(typeof module!=='undefined')module.exports={sheetInputs,gridCheck,applySheet,draftChanges,draftRows}


