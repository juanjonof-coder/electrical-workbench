// Worksheet estimates. The separate feeder check still requires verified inputs.
const induction460=new Map([[.5,1.1],[.75,1.6],[1,2.1],[1.5,3],[2,3.4],[3,4.8],[5,7.6],[7.5,11],[10,14],[15,21],[20,27],[25,34],[30,40],[40,52],[50,65],[60,77],[75,96],[100,124],[125,156],[150,180],[200,240],[250,302],[300,361],[350,414],[400,477],[450,515],[500,590]])
function suggestedFLC(r){
 if(r.unit==='HP' && +r.phase===3 && [460,480].includes(+r.voltage) && String(r.type).toUpperCase()==='MOTOR')return induction460.get(+r.kw)
}
// An equipment estimate has one scope across all of its primary descendants.
// Without a scope (e.g. a load register), keep independent direct supplies.
function necStudy(rows,factors,scope){
 const groups=new Map(),values=[]
 for(const [i,r] of rows.entries()){
  if(!r)continue
  const bus=scope?.tag||r.bus||'',base=rowPower(r,factors).installed,motor=r.split===100
  const bookA=factors?._workbook&&motor&&r.unit==='HP'&&+r.phase===3&&+r.voltage===480&&(factors._currents||typeof bookMotorA!=='undefined')?(factors._currents||bookMotorA)[r.kw]:null
  const table=bookA||(motor?suggestedFLC(r):null)
  const workbookBase=factors?._workbook&&!r.flc&&!table&&r.phase===3&&r.voltage===480
  const current=workbookBase?base.amps*Math.sqrt(3)/1.732:motor?(r.flc||table||base.amps):base.amps
  const source=motor&&r.flc?'Entered FLC':bookA?'Workbook motor current':table?'Table 430.250 · 460 V induction assumption':'Connected load'
  const excluded=r.service==='S'&&(motor||!!factors?._workbook)
  const fixed=String(r.type).toUpperCase()==='X'
  // Rank on a common voltage basis across transformers, without adding losses.
  const rank=factors?._workbook&&r.unit==='HP'&&r.voltage===480?r.kw:scope&&r.voltage?current*r.voltage*Math.sqrt(r.phase):current
  if(!groups.has(bus))groups.set(bus,{bus,items:[]})
  groups.get(bus).items.push({r,i,motor,current,base,source,rank,excluded,fixed})
 }
 for(const g of groups.values()){
  const candidates=g.items.filter(t=>t.motor&&(!factors?._workbook||t.r.service==='C')&&!t.excluded&&!t.fixed&&t.rank>0)
  const largest=candidates.reduce((a,b)=>!a||b.rank>a.rank||b.rank===a.rank&&(factors?._workbook?(b.r.sourceRow??b.i)<(a.r.sourceRow??a.i):b.r.tag<a.r.tag)?b:a,null)
  const tied=largest&&candidates.some(t=>t!==largest&&t.rank===largest.rank)
  let kw=0,kvar=0,amps=0
  const supplies=new Set()
  for(const t of g.items){
   const {r,i,motor,current,base,source,excluded,fixed}=t
   const continuous=r.duration==='continuous'||(!r.duration&&r.service==='C')
   const auto=excluded?0:fixed?1:motor?(t===largest?1.25:1):continuous?1.25:1
   // A manual value replaces that row's result, never transfers the uplift.
   const manual=!excluded&&Number.isFinite(r.necOverride)&&r.necOverride>=0
   const factor=manual?r.necOverride:auto
   const adj=base.amps?current/base.amps:1
   const scale=adj*factor
   const basis=excluded?'Standby excluded from the project estimate. Confirm noncoincident operation before sizing.':
    fixed?'Type X defaults to 1.00.':motor?
    (t===largest?factors?._workbook?'Highest eligible workbook motor rating':'Highest motor current referred to this supply': 'Other motor on this supply')+
    (tied&&t.rank===largest.rank?' · Tied rating, selected '+largest.r.tag:'')+' · '+source:
    (continuous?'Continuous':'Noncontinuous')+(r.duration?' · Entered duty':' · Based on service '+r.service)
   const v=values[i]={auto,factor,manual,excluded,scope:g.bus,basis,current,base:base.amps,
    adj:excluded?null:factors?._workbook&&r.phase===3?adj*1.732/Math.sqrt(3):adj,
    amps:excluded?0:current==null?null:current*factor,
    kw:base.kw*scale,kvar:base.kvar*scale,kva:base.kva*scale}
   kw+=v.kw;kvar+=v.kvar;amps+=v.amps??0
   supplies.add(r.voltage+':'+r.phase)
  }
  g.largest=largest?.r.tag
  g.total={kw,kvar,kva:Math.hypot(kw,kvar),amps:supplies.size===1&&g.items.every(t=>t.r.voltage)&&g.bus?amps:null}
 }
 return {groups:[...groups.values()],values}
}
if(typeof module!=='undefined'){
 var {rowPower}=require('./engine.js')
 module.exports={necStudy,suggestedFLC}
}

