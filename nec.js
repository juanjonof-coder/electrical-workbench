// Preliminary direct-supply check. Use the same current sum as Calculations.
const induction460=new Map([[.5,1.1],[.75,1.6],[1,2.1],[1.5,3],[2,3.4],[3,4.8],[5,7.6],[7.5,11],[10,14],[15,21],[20,27],[25,34],[30,40],[40,52],[50,65],[60,77],[75,96],[100,124],[125,156],[150,180],[200,240],[250,302],[300,361],[350,414],[400,477],[450,515],[500,590]])
function suggestedFLC(r){
 if(r.unit==='HP' && +r.phase===3 && [460,480].includes(+r.voltage) && String(r.type).toUpperCase()==='MOTOR')return induction460.get(+r.kw)
}
function necStudy(rows){
 const groups=new Map(),values=[]
 for(const [i,r] of rows.entries()){
  if(!r)continue
  const bus=r.bus||''
  if(!groups.has(bus))groups.set(bus,{bus,items:[]})
  groups.get(bus).items.push({r,i})
 }
 for(const g of groups.values()){
  const list=g.items.map(t=>t.r)
  const check=feederCheck(list)
  const unknown=list.some(r=>r.split>0&&(r.split!==100||!r.flc))
  const largest=list.reduce((best,r)=>r.split===100&&(!best||best.flc<r.flc)?r:best,null)
  let kw=0,kvar=0
  for(const {r,i} of g.items){
   const motor=r.split===100,base=rowPower(r).installed
   const issue=!r.voltage||r.phase!==3?'Check 3φ voltage':
    r.split&&!motor?'Separate loads':
    motor&&!r.flc?'Enter motor FLC':
    motor&&!g.bus?'Assign supply':
    motor&&unknown?'Check other motors':
    motor&&list.some(x=>x.voltage!==r.voltage||x.phase!==3)?'Check supply':
    !motor&&!['continuous','other'].includes(r.duration)?'Set nonmotor duty':''
   if(issue){values[i]={issue};continue}
   const factor=(motor?r===largest:r.duration==='continuous')?1.25:1
   const current=motor?r.flc:base.amps,amps=current*factor
   const adj=motor?(base.amps?current/base.amps:null):1
   const kva=amps*r.voltage*Math.sqrt(3)/1000,pf=motor?r.mpf:r.pf
   const v={factor,adj,amps,kva,kw:kva*pf,kvar:kva*Math.sqrt(1-pf*pf),current,base:base.amps,
    basis:motor?(factor>1?'Largest motor':'Other motor'):factor>1?'Continuous nonmotor':'Noncontinuous nonmotor'}
   values[i]=v;kw+=v.kw;kvar+=v.kvar
  }
  g.errors=check.errors
  if(!g.errors.length)g.total={kw,kvar,kva:Math.hypot(kw,kvar),amps:check.amps}
 }
 return {groups:[...groups.values()],values}
}
if(typeof module!=='undefined'){
 var {rowPower,feederCheck}=require('./engine.js')
 module.exports={necStudy,suggestedFLC}
}
