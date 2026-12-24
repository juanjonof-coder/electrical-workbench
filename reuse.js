// Explicit project bindings are stored as record IDs and field names only.
// Resolve again for every working, saved, or comparison calculation.
const StudyLinks=(()=>{
'use strict'
const D=typeof module==='undefined'?Design:require('./engineering.js'),C=typeof module==='undefined'?CableSheet:require('./cables.js')
const present=v=>v!=null&&String(v).trim()!==''
const requireValue=(ok,message)=>{if(!ok)throw Error(message)}
function one(items,key){
 const list=(items||[]).filter(a=>a.id===key)
 requireValue(list.length===1,'Linked record missing or ambiguous. Review the project source.')
 return list[0]
}
function power(p,l,k='installed'){
 requireValue(!p.pending?.length,'Finish pending load edits.')
 const y=D.watts(p,l,k)
 requireValue(y.kw>0&&y.kva>0&&y.amps>0&&Number.isFinite(y.amps)&&y.kvar>=0,'Check load data and the selected operating case.')
 return {kw:y.kw,q:y.kvar,kva:y.kva,pf:Math.min(1,y.kw/y.kva),a:y.amps,v:l.voltage,ph:+(l.phase||3)===1?'Single-phase':'Three-phase',wave:'Lagging'}
}
function cable(p,id){
 const row=one(p.cables,id),{issue,result:z,v}=C.evaluate(C.registry(p),row,p.cables)
 requireValue(!issue&&!z.error,issue||z.error)
 return {row,z,v}
}
function mesh(p,season){
 requireValue(!p.pending?.length,'Finish pending load edits.')
 requireValue(Object.hasOwn(D.cases,season),'Select an existing load case.')
 const ports=D.ports(p),edges=D.edges(p,ports).filter(e=>e.closed)
 const V=+ports[0]?.n.volts
 requireValue(V>0&&ports.length<=40&&new Set(ports.map(q=>q.id)).size===ports.length,'Use 1–40 unique buses.')
 const src=[],branches=[],demands=[]
 requireValue(new Set(p.nodes.map(n=>String(n.tag).trim().toLowerCase())).size===p.nodes.length,'Review duplicate equipment tags.')
 requireValue(new Set(p.loads.map(l=>l.id)).size===p.loads.length,'Review duplicate load IDs.')
 const idx=b=>ports.findIndex(z=>z.id===b?.id)+1
 for(const b of ports){
  requireValue(+b.n.volts===V&&+b.n.phases===3&&!['transformer','drive','ups','generator'].includes(D.kind(b.n)),'Automatic loop import needs a single voltage level with three-phase utility sources and passive buses.')
 }
 requireValue(new Set(ports.map(q=>D.frequency(p,q.n))).size===1&&D.frequency(p,ports[0].n),'Confirm matching frequencies.')
 for(const e of edges){
  const n=e.to?.n,s=n?.spec||{}
  requireValue(e.to&&!e.missing,'Resolve missing network connections.')
  if(e.source){
   requireValue(D.kind(n)==='utility'&&s.ka>0&&present(s.xr)&&s.xr>=0&&ports.filter(b=>b.n===n).length===1,'Enter utility kA and X/R at each source. Use one bus per utility.')
   const r=V/(Math.sqrt(3)*s.ka*Math.hypot(1,+s.xr))
   src.push([idx(e.to),100,0,r,r*s.xr,'-'])
  }else{
   requireValue(e.from,'Select a supply for '+e.to.label)
   const z=D.branchZ(p,e)
   requireValue(!z.reason&&Math.hypot(...z.series)>0,e.to.label+' · '+(z.reason||'Enter a nonzero line impedance.'))
   branches.push([idx(e.from),idx(e.to),...z.series.map(v=>v*V*V/1000),'-'])
  }
 }
 for(const l of p.loads){
  const ns=p.nodes.filter(n=>n.tag===l.bus),b=ns.length===1&&D.portFor(ports,ns[0],l)
  requireValue(b&&+l.voltage===V&&+(l.phase??3)===3,'Check bus and phases for '+l.tag)
  const z=D.watts(p,l,season)
  requireValue(Number.isFinite(z.kw)&&Number.isFinite(z.kvar),'Check '+l.tag)
  demands.push([idx(b),z.kw,z.kvar])
 }
 requireValue(src.length&&demands.length,'The active network needs a utility and assigned loads.')
 const rows=r=>r.map(a=>a.join(' ')).join('\n')
 return {volts:V,sources:rows(src),branches:rows(branches),demands:rows(demands)}
}
const cross={
 hrg:{ground:{volts:'volts',hz:'hz',ratio:'ratio',states:'cap'}},
 ground:{earth:{rho:'rho',depth:'h'},hrg:{volts:'volts',hz:'hz',ratio:'ratio'}},
 earth:{ground:{rho:'rho',h:'depth'}},
 drive:{motor:{shaft:'shaft',eff:'eff',pf:'pf',volts:'volts'}},
 motor:{drive:{shaft:'shaft',eff:'eff',pf:'pf',volts:'volts'}},
 supports:{raceway:{reserve:'reserve'}},
 raceway:{supports:{reserve:'reserve',bundle:'groups'}},
 window:{coord:{slow:'down'}},
 segments:{cable:{volts:'volts',amps:'amps',pf:'pf',sets:'sets',start:'start',spf:'startpf',smax:'max',limit:'vd',ka:'ka',duration:'time',k:'k'}},
 cable:{segments:{volts:'volts',amps:'amps',pf:'pf',sets:'sets',start:'start',startpf:'spf',max:'smax',vd:'limit',ka:'ka',time:'duration',k:'k'}},
 transformer:{demand:{growth:'growth',spare:'spare'}},
 duty:{sequence:{volts:'volts',hz:'hz',sccr:'sccr'}},
 sequence:{duty:{volts:'volts',hz:'hz',sccr:'sccr'}},
 flash:{coord:{tc:'down'},window:{tc:'slow'}},
 bond:{cable:{energy:'peEnergy',k:'peK'}}
}
// Earliest and latest bounds on one device must never be treated as a protection pair.
const follow=new Set(['demand','transformer','generator','motor','drive','cable','segments','ground','earth','hrg','duty','sequence','window','coord','flash','raceway','supports','bond'])
function source(p,id,ref,x,A,path){
 const {type,key,study}=ref
 if(type==='project'){
  requireValue(['demand','transformer'].includes(id),'Invalid project reference.')
  return {growth:p.growth??0,spare:p.spare??0,limit:id==='transformer'?p.limit:null}
 }
 if(type==='mesh'&&id==='mesh')return mesh(p,ref.season)
 if(type==='record'){
  const n=one(p.nodes,key),s=D.specOf(p,n),hz=D.frequency(p,n)
  const data={hrg:{volts:n.volts,hz},duty:{volts:n.volts,hz,sccr:n.sccr,short:s.shortTime,hold:s.duration},branch:{system:n.volts,sccr:n.sccr},battery:{eff:s.eff},spectrum:{volts:n.volts},stages:{line:n.volts},generator:{hz},motor:{hz},sequence:{hz},flash:{hz}}
  if(id==='battery')requireValue(D.kind(n)==='ups','Select a UPS.')
  if(['duty','hrg','spectrum','flash','sequence','stages'].includes(id))requireValue(+n.phases===3,'Verify three-phase equipment.')
  return data[id]||{}
 }
 if(type==='load'){
  const l=one(p.loads,key),s=D.specOf(p,l),w=power(p,l)
  requireValue(w.ph==='Three-phase','Choose a three-phase load.')
  return ({cable:{volts:w.v,amps:w.a,pf:w.pf},segments:{volts:w.v,amps:w.a,pf:w.pf},spectrum:{kw:w.kw,volts:w.v},relay:{loadA:w.a},generator:{step:w.kw,pf:w.pf},branch:{system:w.v,rated:x.application==='VFD'?s.inputA:null},stages:{line:w.v}})[id]||{}
 }
 if(type==='circuit'){
  const rec=p.nodes.flatMap(n=>D.circuits(p,n)).filter(r=>r.key===key)
  requireValue(rec.length===1,'Circuit has changed. Select the protective device again.')
  const {dev:d,n,x:to,main,bus}=rec[0]
  if(id==='bond')return {oc:d.trip}
  if(id==='relay')return {}
  if(id==='coord')return {[ref.side==='up'?'upName':'downName']:n.tag+' → '+rec[0].label}
  if(id==='branch')return {system:n.volts,device:d.volts,trip:d.trip,ir:d.interrupt,required:d.minimum,maxTrip:d.max,sccr:main?n.sccr:to.sccr,amp:main?bus?.b?.rating:null}
 }
 if(type==='cable'){
  const {row,z,v}=cable(p,key)
  const metal=v[11]==='1C Al'?'Al':v[11]==='1C Cu'?'Cu':null
  return ({branch:{system:v[3],required:z.need,amp:z.cap},bond:{phaseMetal:metal,phaseSize:metal&&row.trial!=='Auto'?row.trial:null,runs:v[13]},drive:{length:row.feet*.3048},segments:{cable:key},cable:{cable:key}})[id]||{}
 }
 if(type==='study'){
  const rec=p.powerStudies?.[study],cases=key?rec?.cases?.filter(c=>c.name===key):null
  const origin=key?(cases?.length===1&&cases[0].inputs):rec?.inputs
  requireValue(origin,'Linked study unavailable. Reselect the case.')
  requireValue(!path.includes(study),'Circular study link. Remove one reference.')
  const a=resolve(study,p,origin,A,[...path,study])
  const live=A.links(study,p,a)
  for(const k of a.bound||[])requireValue(Object.hasOwn(live,k),'Linked nameplate data changed. Review '+study+'.')
  Object.assign(a,live)
  if(study==='ground')requireValue(a.mode===(id==='earth'?'Grid':'Resistance'),'Check the grounding method in the source study.')
  if(study==='earth'&&x.mode!=='Grid'||study==='hrg'&&x.mode!=='Resistance')return {}
  if(study==='cable'&&id==='segments'&&(a.energy==='Let-through I²t'||a.cable))return {}
  if(study==='segments'&&a.cable)return {}
  if(['drive','motor'].includes(study)&&a.load){
   const l=one(p.loads,a.load)
   requireValue(+l.split===100&&['kW','HP'].includes(l.unit),'Check linked motor shaft basis.')
   Object.assign(a,{shaft:l.kw*(l.unit==='HP'?(p.factors?._workbook ? .746:.74569987):1),volts:l.voltage,eff:l.eff,pf:l.mpf})
  }
  const data={}
  for(const [out,k] of Object.entries(cross[id]?.[study]||{})){
   if(!present(a[k]))continue
   if(out==='bundle'){
    requireValue(a.application===x.kind,'Use the same tray or conduit method.')
    data.bundle=String(a[k]).trim().split(/\r?\n/).map(line=>{
     const v=line.trim().split(/\s+/)
     requireValue(v.length===5,'Review the support groups.')
     return v.slice(0,3).join(' ')
    }).join('\n')
   }else data[out]=out==='states'?a[k]+' 0':a[k]
  }
  return data
 }
 throw Error('Unsupported project source.')
}
function resolve(id,p,x,A,path=[id]){
 const y={...x}
 for(const k of x.inheritPlanning||[]){
  requireValue(['demand','transformer'].includes(id)&&['growth','spare','limit'].includes(k)&&present(p[k]),'Review project planning defaults.')
  y[k]=p[k]
 }
 for(const b of x.references||[]){
  requireValue(Array.isArray(b.fields),'Check linked fields.')
  const data=source(p,id,b,x,A,path)
  for(const k of b.fields){
   requireValue(Object.hasOwn(data,k)&&(present(data[k])||k==='branches'&&b.type==='mesh'),'Missing linked '+k+' from '+b.label+'. Review the source or unlink it.')
   y[k]=data[k]
  }
 }
 return y
}
function choices(p,id){
 const list=[],put=(type,key,label,extra={})=>list.push({type,key,label,...extra})
 if(['transformer','demand'].includes(id))put('project','','Project growth and reserve')
 if(id==='mesh')for(const [season,t] of Object.entries(D.cases))put('mesh','','Active utility network · '+t,{season})
 if(follow.has(id))for(const study of Object.keys(cross[id]||{})){
  const r=p.powerStudies?.[study]
  if(r?.inputs)put('study','',study+' · working inputs',{study})
  for(const c of r?.cases||[])put('study',c.name,study+' · '+c.name,{study})
 }
 for(const n of p.nodes){
  if(['hrg','duty','branch','spectrum','stages'].includes(id)||id==='battery'&&D.kind(n)==='ups')put('record',n.id,'Equipment · '+n.tag)
  if(['branch','bond','coord'].includes(id))for(const r of D.circuits(p,n)){
   if(id==='coord')for(const side of ['down','up'])put('circuit',r.key,side+' · '+n.tag+' → '+r.label,{side})
   else put('circuit',r.key,'Device · '+n.tag+' → '+r.label)
  }
 }
 if(['segments','cable','spectrum','generator','branch','stages','relay'].includes(id))for(const l of p.loads)if(+(l.phase||3)===3)put('load',l.id,(id==='relay'?'Use connected current as maximum · ':'Connected · ')+l.tag)
 if(['branch','bond','drive'].includes(id))for(const c of p.cables||[])put('cable',c.id,(id==='drive'?'Motor lead · ':'Cable · ')+c.tag)
 return list
}
return {source,resolve,choices,mesh,power,cable}
})()
if(typeof module!=='undefined')module.exports=StudyLinks
