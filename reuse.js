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
const brakingData=Symbol('solved braking inputs')
function mesh(p,season,mode,options){
 const drives=D.brakingCase(p,mode,options)
 requireValue(!p.pending?.length,'Finish pending load edits.')
 requireValue(Object.hasOwn(D.cases,season),'Select an existing load case.')
 const ports=D.ports(p),edges=D.edges(p,ports).filter(e=>e.closed)
 const V=Math.min(...ports.map(b=>+b.n.volts))
 requireValue(V>0&&ports.length<=40&&new Set(ports.map(q=>q.id)).size===ports.length,'Use 1–40 unique buses.')
 const src=[],branches=[],demands=[]
 requireValue(new Set(p.nodes.map(n=>String(n.tag).trim().toLowerCase())).size===p.nodes.length,'Review duplicate equipment tags.')
 requireValue(new Set(p.loads.map(l=>l.id)).size===p.loads.length,'Review duplicate load IDs.')
 const idx=b=>ports.findIndex(z=>z.id===b?.id)+1
 for(const b of ports){
  requireValue(+b.n.volts>0&&+b.n.phases===3,'Select three-phase buses with nominal voltage.')
  if(D.electronic(b.n))requireValue(!(b.n.buses?.length>1)&&edges.filter(e=>e.to===b&&!e.tie&&!e.source).length===1&&!edges.some(e=>e.from===b||e.tie&&e.to===b),b.label+' requires one normal input and no downstream buses.')
 }
 requireValue(new Set(ports.map(q=>D.frequency(p,q.n))).size===1&&D.frequency(p,ports[0].n),'Confirm matching frequencies.')
 for(const e of edges){
  const n=e.to?.n,s=n?.spec||{}
  requireValue(e.to&&!e.missing,'Resolve missing network connections.')
  if(e.source){
   if(D.kind(n)==='generator'){
    requireValue([s.studyR,s.studyX].every(v=>present(v)&&v>=0)&&Math.hypot(+s.studyR,+s.studyX)>0,n.tag+' · enter load flow source R and X in Equipment. Do not substitute subtransient impedance.')
    src.push([idx(e.to),100,0,s.studyR*(V/n.volts)**2,s.studyX*(V/n.volts)**2,'-'])
    continue
   }
   requireValue(D.kind(n)==='utility'&&s.ka>0&&present(s.xr)&&s.xr>=0&&ports.filter(b=>b.n===n).length===1,'Enter utility kA and X/R at each source. Use one bus per utility.')
   const r=V*V/n.volts/(Math.sqrt(3)*s.ka*Math.hypot(1,+s.xr))
   src.push([idx(e.to),100,0,r,r*s.xr,'-'])
  }else{
   requireValue(e.from,'Select a supply for '+e.to.label)
   const tx=D.kind(n)==='transformer'&&!e.tie
   requireValue(+e.from.n.volts===+(tx?n.inlet:n.volts),'Check supply voltage at '+n.tag)
   if(tx){
    const seen=new Set([e.to])
    for(const b of seen)for(const l of edges)if(l!==e&&l.from&&(l.from===b||l.to===b))seen.add(l.from===b?l.to:l.from)
    requireValue(!seen.has(e.from)&&!edges.some(l=>l.source&&seen.has(l.to)),n.tag+' · parallel transformer paths require phase-shift modeling.')
   }
   const z=D.branchZ(p,e)
   requireValue(!z.reason&&Math.hypot(...z.series)>0,e.to.label+' · '+(z.reason||'Enter a nonzero line impedance.'))
   branches.push([idx(e.from),idx(e.to),...z.series.map(v=>v*V*V/1000),'-'])
  }
 }
 for(const b of ports.filter(b=>D.electronic(b.n))){
  const c=drives.read(b.n,p.loads.filter(l=>l.bus===b.n.tag),season)
  demands.push([idx(b),c.kw,c.kvar])
 }
 for(const l of p.loads){
  const ns=p.nodes.filter(n=>n.tag===l.bus),b=ns.length===1&&D.portFor(ports,ns[0],l)
  requireValue(b&&+l.voltage===+b.n.volts&&+(l.phase??3)===3,'Check bus and phases for '+l.tag)
  if(D.electronic(b.n))continue
  const z=D.watts(p,l,season)
  requireValue(Number.isFinite(z.kw)&&Number.isFinite(z.kvar),'Check '+l.tag)
  demands.push([idx(b),z.kw,z.kvar])
 }
 const group=drives.finish()
 requireValue(src.length&&demands.length,'The active network needs a source and assigned loads.')
 const rows=r=>r.map(a=>a.join(' ')).join('\n')
 const network={volts:V,sources:rows(src),branches:rows(branches),demands:rows(demands)}
 if(group){
  const island=ports.map((_,i)=>i)
  for(const [a,b] of branches){
   const left=island[a-1],right=island[b-1]
   for(let j=0;j<island.length;j++)if(island[j]===right)island[j]=left
  }
  for(const b of group.items)b.index=ports.findIndex(q=>q.n.id===b.asset)
  D.reviewBraking(group,b=>island[b.index])
  Object.defineProperty(network,brakingData,{value:group})
 }
 return network
}
const cross={
 hrg:{ground:{volts:'volts',hz:'hz',ratio:'ratio',states:'cap'}},
 ground:{earth:{rho:'rho',depth:'h'},hrg:{volts:'volts',hz:'hz',ratio:'ratio'}},
 earth:{ground:{rho:'rho',h:'depth'}},
 drive:{motor:{shaft:'shaft',eff:'eff',pf:'pf',volts:'volts'}},
 motor:{drive:{shaft:'shaft',eff:'eff',pf:'pf',volts:'volts'}},
 supports:{raceway:{reserve:'reserve',barrier:'barrier',limit:'mass'}},
 raceway:{supports:{reserve:'reserve',bundle:'groups',barrier:'barrier',mass:'limit'}},
 coord:{relay:{}},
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
// Applying rated output as usable capacity is an explicit decision for this case.
// Expire that decision if the rating or nameplate identity changes.
function rating(p,id,key){
 const n=one(p.nodes,key),s=D.specOf(p,n),ups=id==='battery'
 requireValue((ups||id==='stages')&&D.kind(n)===(ups?'ups':'generator'),'Check the equipment type.')
 if(!ups)requireValue(+n.phases===3,'Verify three-phase equipment.')
 const kw=+s.kwRated,kva=+n.capacity
 requireValue(Number.isFinite(kva)&&kw>0&&kw<=kva,'Check rated kW and kVA.')
 const basis=JSON.stringify([kw,kva,n.volts,s.maker,s.model,s.sheet,s.revision,s.verified,s.ratingClass])
 return {basis,values:ups?{kw,kva}:{rated:kva,engine:kw}}
}
const paired=(id,study)=>id==='segments'&&study==='cable'||id==='cable'&&study==='segments'
const runBasis=row=>JSON.stringify([row.from,row.to,row.family,row.trial,+row.insulation,+row.sets])
function sharedDuty(p,id,x,a,ref){
 requireValue(x.cable&&x.cable===a.cable&&(!ref.runId||x.cable===ref.runId),'Choose the same saved run in both cable studies or unlink its duty.')
 const run=one(p.cables,x.cable)
 requireValue(run.trial&&run.trial!=='Auto'&&['1C Cu','1C Al'].includes(run.family),'Use a fixed single-core trial for section checks.')
 if(ref.runBasis)requireValue(ref.runBasis===runBasis(run),'Conductor or endpoints changed. Relink after reviewing the cable duty.')
 const dst=id==='segments',thermal=dst?a:x
 const values=dst?{limit:run.dropLimit}:{}
 // Hidden fields in linked forms can still contain an old standalone trial.
 // Only share common duty, never the hidden installation or load values.
 const mapping=dst?{start:'start',spf:'startpf',smax:'max'}:{start:'start',startpf:'spf',max:'smax'}
 if(thermal.energy!=='Let-through I²t')Object.assign(mapping,dst?{ka:'ka',duration:'time',k:'k'}:{ka:'ka',time:'duration',k:'k'})
 for(const [out,k] of Object.entries(mapping)){
  if(['spf','smax','startpf','max'].includes(out)&&!(a.start>0))continue
  if(present(a[k]))values[out]=a[k]
 }
 return values
}
// A device label and LSI settings alone do not define a clearing envelope.
function deviceBasis(r){
 const fields=Object.keys(r.dev).sort().map(k=>[k,r.dev[k]])
 return JSON.stringify([r.n.volts,fields])
}
function caseCurve(p,ref){
 const cases=p.powerStudies?.coord?.cases?.filter(c=>c.name===ref.curveCase)
 const src=cases?.length===1&&cases[0].inputs
 requireValue([undefined,'','Manual envelopes'].includes(src?.coordMode),'Select a manual device envelope. The saved case now uses a different method.')
 const name=ref.side+'Name'
 const origin=src?.references?.find(b=>b.type==='circuit'&&b.side===ref.side&&b.fields.includes(name))
 requireValue(origin&&origin.key===ref.key&&origin.settings===ref.settings&&present(src[ref.side]),
  'Review the original device, settings and saved curve.')
 return src[ref.side]
}
// Linked settings form one unit. Check the live source, then the full
// comparison range, even when the relay case was tested at fewer points.
function relaySettings(p,id,ref,x,A,a){
 requireValue(!a.relayMode||a.relayMode==='Generic','Choose SEL-751 pair for a saved SEL-751 case.')
 const side=ref.side
 requireValue(id==='coord'&&['up','down'].includes(side)&&ref.key&&x.coordMode==='Relay pair','Select Relay pair to compare saved relay cases, or unlink the relay.')
 const out=A.relay(p,a)
 requireValue(out.metrics.Review==='Within inputs','Review the linked relay, load and CT checks first.')
 requireValue(+a.delay===0&&+a.floor===0,'A 51 adder or minimum time requires manual envelopes.')
 const high=x.hi*(side==='down'?1:x.scale)
 requireValue(Number.isFinite(high)&&high>0,'Enter maximum through current and the upstream ratio before linking.')
 requireValue(!present(a.instant)||high<a.ctr*a.instant,'The 50 element can operate within the comparison range. Use manual envelopes.')
 requireValue(high*a.burden/a.ctr<=a.limitV,'The linked CT burden exceeds its excitation limit in this range.')
 const values={[side+'Name']:ref.key,[side+'Law']:a.law,[side+'Pickup']:a.ctr*a.pickup,[side+'Dial']:a.dial}
 if(a.law.startsWith('Sepam 20 '))values[side+'In']=a.sepamIn
 if(side==='down')values.downOpen=a.open
 return values
}
function source(p,id,ref,x,A,path){
 const {type,key,study}=ref
 if(type==='project'){
  requireValue(['demand','transformer'].includes(id),'Invalid project reference.')
  return {growth:p.growth??0,spare:p.spare??0,limit:id==='transformer'?p.limit:null}
 }
 if(type==='mesh'&&id==='mesh')return mesh(p,ref.season,x.driveCase,x)
 if(type==='ratedOutput'){
  const r=rating(p,id,key)
  requireValue(ref.basis===r.basis,'Nameplate changed. Review usable capacity and link the ratings again.')
  return r.values
 }
 if(type==='record'){
  const n=one(p.nodes,key),s=D.specOf(p,n),hz=D.frequency(p,n)
  const data={hrg:{volts:n.volts,hz},duty:{volts:n.volts,hz,sccr:n.sccr,short:s.shortTime,hold:s.duration},branch:{system:n.volts,sccr:n.sccr},battery:{eff:s.eff},spectrum:{volts:n.volts},stages:{line:n.volts},generator:{hz},motor:{hz},sequence:{hz},flash:{hz}}
  if(id==='spectrum'&&D.kind(n)==='transformer'&&n.capacity>0&&n.volts>0){
   data.spectrum.ratedA=1000*n.capacity/(Math.sqrt(3)*n.volts)
  }
  if(id==='battery')requireValue(D.kind(n)==='ups','Select a UPS.')
  if(['duty','hrg','spectrum','flash','sequence','stages'].includes(id))requireValue(+n.phases===3,'Verify three-phase equipment.')
  return data[id]||{}
 }
 if(type==='load'){
  const l=one(p.loads,key),s=D.specOf(p,l),w=power(p,l)
  requireValue(w.ph==='Three-phase','Choose a three-phase load.')
  return ({cable:{volts:w.v,amps:w.a,pf:w.pf},segments:{volts:w.v,amps:w.a,pf:w.pf},spectrum:{kw:w.kw,volts:w.v},relay:x.relayMode==='SEL-751'?(x.selSignal==='Phase'?{selLoad:w.a}:{}):{loadA:w.a},generator:{step:w.kw,pf:w.pf},branch:{system:w.v,rated:x.application==='VFD'?s.inputA:null},stages:{line:w.v}})[id]||{}
 }
 if(type==='circuit'){
  const rec=p.nodes.flatMap(n=>D.circuits(p,n)).filter(r=>r.key===key)
  requireValue(rec.length===1,'Circuit has changed. Select the protective device again.')
  const {dev:d,n,x:to,main,bus}=rec[0]
  if(id==='bond')return {oc:d.trip}
  if(id==='relay')return {}
  if(id==='coord'){
   requireValue(['up','down'].includes(ref.side),'Select upstream or downstream.')
   if(ref.settings)requireValue(ref.settings===deviceBasis(rec[0]),'Device settings changed. Confirm the curve and relink '+ref.side+' device.')
   const values={[ref.side+'Name']:n.tag+' → '+rec[0].label}
   if(ref.curveCase)values[ref.side]=caseCurve(p,ref)
   return values
  }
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
  if(study==='coord')requireValue([undefined,'','Manual envelopes'].includes(origin.coordMode),'Use a verified total clearing envelope. Relay and breaker screens cannot supply clearing times.')
  requireValue(!path.includes(study),'Circular study link. Remove one reference.')
  const a=resolve(study,p,origin,A,[...path,study])
  const live=A.links(study,p,a)
  for(const k of a.bound||[])requireValue(Object.hasOwn(live,k),'Linked nameplate data changed. Review '+study+'.')
  Object.assign(a,live)
  if(study==='relay')return relaySettings(p,id,ref,x,A,a)
  if(study==='ground')requireValue(a.mode===(id==='earth'?'Grid':'Resistance'),'Check the grounding method in the source study.')
  if(study==='earth'&&x.mode!=='Grid'||study==='hrg'&&x.mode!=='Resistance')return {}
  if(paired(id,study)){
   if(a.cable||x.cable||ref.runId)return sharedDuty(p,id,x,a,ref)
   if((id==='segments'?a:x).energy==='Let-through I²t')return {}
  }
  if(['drive','motor'].includes(study)&&a.load){
   const l=one(p.loads,a.load)
   requireValue(+l.split===100&&['kW','HP'].includes(l.unit),'Check linked motor shaft basis.')
   Object.assign(a,{shaft:l.kw*(l.unit==='HP'?(p.factors?._workbook ? .746:.74569987):1),volts:l.voltage,eff:l.eff,pf:l.mpf})
  }
  const data={}
  for(const [out,k] of Object.entries(cross[id]?.[study]||{})){
   if(!present(a[k]))continue
   if(['barrier','mass','limit'].includes(out)&&['supports','raceway'].includes(id)){
    if((id==='supports'?x:a).application!=='Tray'||(id==='raceway'?x:a).kind!=='Tray')continue
   }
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
 delete y.networkBase
 delete y.regen
 const cap=x.references?.find(b=>b.type==='ratedOutput')
 if(cap){
  const pair=id==='battery'?['kw','kva']:['rated','engine']
  requireValue(pair.every(k=>cap.fields?.includes(k)),'Confirm both usable ratings together.')
  requireValue(x.references.every(b=>!['record','ratedOutput'].includes(b.type)||b.key===cap.key),'Ratings and equipment links disagree. Unlink the previous equipment first.')
 }
 for(const k of x.inheritPlanning||[]){
  requireValue(['demand','transformer'].includes(id)&&['growth','spare','limit'].includes(k)&&present(p[k]),'Review project planning defaults.')
  y[k]=p[k]
 }
 for(const b of x.references||[]){
  requireValue(Array.isArray(b.fields),'Check linked fields.')
  if(id==='coord'&&b.curveCase)requireValue(b.fields.includes(b.side+'Name')&&b.fields.includes(b.side),'Unlink the old curve before changing the device.')
  const data=source(p,id,b,x,A,path)
  if(id==='coord'&&b.study==='relay'){
   requireValue(Object.keys(data).every(k=>b.fields.includes(k)),'Relay inputs changed. Relink the complete relay settings.')
   requireValue(x.references.every(q=>q===b||q.study!=='relay'||q.side!==b.side&&q.key!==b.key),'Use distinct relay cases for the two devices.')
  }
  if(b.type==='mesh'){
   requireValue(Object.keys(data).every(k=>b.fields.includes(k)),'Relink the complete network.')
   const ports=D.ports(p)
   if(data[brakingData])y.regen=data[brakingData]
   if(ports.some(q=>+q.n.volts!==data.volts||D.electronic(q.n)||D.kind(q.n)==='generator'))y.networkBase=ports.map(q=>({label:q.label,v:+q.n.volts,input:D.electronic(q.n),generator:D.kind(q.n)==='generator'}))
  }
  for(const k of b.fields){
   requireValue(Object.hasOwn(data,k)&&(present(data[k])||k==='branches'&&b.type==='mesh'),'Missing linked '+k+' from '+b.label+'. Review the source or unlink it.')
   y[k]=data[k]
  }
 }
 if(id==='spectrum')for(const b of x.references||[])if(b.type==='record'&&b.fields.includes('ratedA')){
  requireValue(+one(p.nodes,b.key).volts===+y.volts,'Transformer secondary voltage differs from the spectrum. Relink both voltage and winding current.')
 }
 return y
}
function choices(p,id){
 const list=[],put=(type,key,label,extra={})=>list.push({type,key,label,...extra})
 if(['transformer','demand'].includes(id))put('project','','Project growth and reserve')
 if(id==='mesh')for(const [season,t] of Object.entries(D.cases))put('mesh','',(p.nodes.some(n=>D.electronic(n)||['transformer','generator'].includes(D.kind(n)))?'Project network · ':'Active utility network · ')+t,{season})
 if(follow.has(id))for(const study of Object.keys(cross[id]||{})){
  const r=p.powerStudies?.[study]
  const add=(key,label,inputs)=>{
   if(study==='coord'&&![undefined,'','Manual envelopes'].includes(inputs?.coordMode))return
   if(study==='relay'){
    if(inputs?.relayMode&&inputs.relayMode!=='Generic')return
    if(key)for(const side of ['down','up'])put('study',key,(side==='down'?'Downstream':'Upstream')+' relay · '+label,{study,side})
    return
   }
   const runId=paired(id,study)&&inputs?.cable
   const run=runId&&p.cables?.find(c=>c.id===runId)
   put('study',key,study+' · '+label+(run?' · '+run.tag:''),runId?{study,runId,runBasis:run&&runBasis(run)}:{study})
  }
  if(r?.inputs)add('','working inputs',r.inputs)
  for(const c of r?.cases||[])add(c.name,c.name,c.inputs)
 }
 for(const n of p.nodes){
  if(['hrg','duty','branch','spectrum','stages'].includes(id)||id==='battery'&&D.kind(n)==='ups')put('record',n.id,'Equipment · '+n.tag)
  if(id==='battery'&&D.kind(n)==='ups'||id==='stages'&&D.kind(n)==='generator'){
   try{
    const {basis}=rating(p,id,n.id)
    put('ratedOutput',n.id,'Use nameplate kW and kVA · '+n.tag,{basis})
   }catch{/* Incomplete ratings can still supply voltage or efficiency. */}
  }
  if(['branch','bond','coord'].includes(id))for(const r of D.circuits(p,n)){
   if(id==='coord')for(const side of ['down','up']){
    const settings=deviceBasis(r),title=side+' · '+n.tag+' → '+r.label
    put('circuit',r.key,title,{side,settings})
    if(present(r.dev.model)&&present(r.dev.curve))for(const c of p.powerStudies?.coord?.cases||[]){
     const src=c.inputs
     if([undefined,'','Manual envelopes'].includes(src?.coordMode)&&present(src?.[side])&&src.references?.some(b=>b.type==='circuit'&&b.key===r.key&&b.side===side&&b.settings===settings&&b.fields.includes(side+'Name')))
      put('circuit',r.key,'Saved curve · '+c.name+' · '+title,{side,settings,curveCase:c.name})
    }
   }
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
