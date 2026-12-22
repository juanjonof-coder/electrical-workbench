// Worksheet estimates. The separate feeder check still requires verified inputs.
const induction460=new Map([[.5,1.1],[.75,1.6],[1,2.1],[1.5,3],[2,3.4],[3,4.8],[5,7.6],[7.5,11],[10,14],[15,21],[20,27],[25,34],[30,40],[40,52],[50,65],[60,77],[75,96],[100,124],[125,156],[150,180],[200,240],[250,302],[300,361],[350,414],[400,477],[450,515],[500,590]])
function suggestedFLC(r){
 if(r.unit==='HP' && +r.phase===3 && [460,480].includes(+r.voltage) && String(r.type).toUpperCase()==='MOTOR')return induction460.get(+r.kw)
}
function necStudy(rows,factors){
 const groups=new Map(),values=[]
 for(const [i,r] of rows.entries()){
  if(!r)continue
  const bus=r.bus||'',base=rowPower(r,factors).installed,motor=r.split===100
  const table=motor?suggestedFLC(r):null
  const current=motor?(r.flc||table||base.amps):base.amps
  const source=motor&&r.flc?'Entered FLC':table?'Table 430.250 · 460 V induction assumption':'Connected load'
  if(!groups.has(bus))groups.set(bus,{bus,items:[]})
  groups.get(bus).items.push({r,i,motor,current,base,source})
 }
 for(const g of groups.values()){
  // Workbook AK ranks active horsepower, first row wins ties.
  const byHP=factors?._workbook&&g.items.some(t=>t.motor&&t.r.workbookMotorAuto)&&g.items.every(t=>!t.motor||t.r.unit==='HP')
  const excluded=t=>t.motor&&t.r.workbookMotorAuto&&t.r.service!=='C'
  const rank=t=>byHP?Number(t.r.kw):t.current
  const largest=g.items.reduce((best,t)=>t.motor&&!excluded(t)&&t.r.necFactor==null&&(!best||rank(t)>rank(best))?t:best,null)
  const hasAllowance=g.items.some(t=>t.motor&&t.r.necFactor>1)
  let kw=0,kvar=0,amps=0
  const supplies=new Set()
  for(const t of g.items){
   const {r,i,motor,current,base,source}=t
   const continuous=r.duration==='continuous'||(!r.duration&&r.service==='C')
   const auto=excluded(t)?0:motor?(!hasAllowance&&t===largest?1.25:1):continuous?1.25:1
   const factor=r.necFactor??auto
   const adj=base.amps?current/base.amps:1
   const scale=adj*factor
   const v=values[i]={auto,factor,adj:factors?._workbook&&motor&&r.phase===3?adj*1.732/Math.sqrt(3):adj,current,base:base.amps,amps:current==null?null:current*factor,
    kw:base.kw*scale,kvar:base.kvar*scale,kva:base.kva*scale,
    basis:(r.necFactor!=null?'Manual factor':motor?(excluded(t)?'Excluded by workbook service':auto>1?'Largest automatic motor':'Motor'):r.duration?'Nonmotor duty':'Service '+r.service+' assumption')+' · '+source}
   kw+=v.kw;kvar+=v.kvar;amps+=v.amps??0
   supplies.add(r.voltage+':'+r.phase)
  }
  g.total={kw,kvar,kva:Math.hypot(kw,kvar),amps:supplies.size===1&&g.items.every(t=>t.r.voltage)&&g.bus?amps:null}
 }
 return {groups:[...groups.values()],values}
}
if(typeof module!=='undefined'){
 var {rowPower}=require('./engine.js')
 module.exports={necStudy,suggestedFLC}
}
