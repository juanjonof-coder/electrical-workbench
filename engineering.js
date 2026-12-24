// Equipment, operating cases and deliverables. All studies read the project without mutating it.
const Design=(()=>{
'use strict'
const {rowPower:calcRow,loadRow:normalize}=typeof module==='undefined'?{rowPower,loadRow}:require('./engine.js')
const categories={
 panel:/^(?:[elp]?pdp|panelboard|panel|distributionpanel|lightingpanel|powerdistributionpanel|lp|dp)$/,
 mcc:/^(e?mcc|motorcontrolcent(er|re))$/,gear:/^(switchgear|swgr|swg|switchboard|swbd)$/,
 transformer:/^(xfmr|transformer|tx|xfr)$/,drive:/^(vfd|asd|vsd|variablefrequencydrive)$/,
 generator:/^(generator|gen|genset)$/,utility:/^(utility|grid|utilitysource)$/,ups:/^ups$/,ats:/^(ats|automatictransferswitch)$/,motor:/^motor$/
}
function kind(n){
 const key=String(n.kind||n.type||'').toLowerCase().replace(/[\s_-]/g,'')
 return Object.keys(categories).find(k=>categories[k].test(key))||'other'
}
const labels={gear:'Switchgear / switchboard',mcc:'Motor control center',panel:'Distribution panel',transformer:'Transformer',drive:'Variable frequency drive',generator:'Generator',utility:'Utility',ups:'UPS',ats:'Transfer switch',motor:'Motor',other:'Equipment'}
const spec={
 panel:[['ways','Positions',2,240,2],['neutralV','L–N V',1],['wires','Wires',['','3','4']]],
 transformer:[['z','Z %',0.001,100],['xr','X/R',0],['vector','Vector group'],['cooling','Cooling'],['tap','Tap %',-25,25]],
 generator:[['xd','Xd″ %',.001,200],['xr','X/R',0],['kwRated','Rated kW',.001],['fuel','Prime mover']],
 utility:[['ka','3φ RMS kA',.001],['xr','X/R',0],['caseRef','Utility case']],
 drive:[['inputA','Input A',.01],['outputA','Output A',.01],['hp','Rated HP',.01],['duty','Duty']],
 ats:[['transition','Transition',['','Open','Delayed','Closed']],['poles','Poles',['','2','3','4']],['wcr','WCR kA',.01]],
 ups:[['kwRated','Output kW',.01],['minutes','Runtime min',0],['bypass','Bypass']],
 motor:[['rpm','RPM',1],['starter','Starter'],['sf','Service factor',.01],['lra','LRA A',.01]],
 gear:[['form','Construction'],['neutral','Neutral A',1],['bracing','Bracing kA',.01]],
 mcc:[['form','Construction'],['buckets','Units',1,1000,1],['starter','Starter standard']],other:[['serviceName','Service']]
}
function validate(field,value){
 if(value===''||value==null)return ''
 const [key,label,min,max=1e8,step]=field
 if(Array.isArray(min))return min.includes(String(value))?'':'Check '+label
 if(min==null)return String(value).trim().length<=100?'':'Use 100 characters or fewer'
 const x=Number(value)
 return Number.isFinite(x)&&x>=min&&x<=max&&(!step||Number.isInteger(x/step))?'':label+' · '+(step===2?'even number, ':'')+min+' to '+max
}
const positive=x=>Number.isFinite(+x)&&+x>0
const known=x=>x!=null&&String(x).trim()!==''&&Number.isFinite(+x)&&+x>=0
const num=(x,d=2)=>Number.isFinite(x)?Number(x.toFixed(d)).toLocaleString('en-US',{maximumFractionDigits:d}):'—'
const specOf=(p,n)=>p.loadSpecs?.[n.id]||n.spec||{}
function frequency(p,n){
 if(positive(n.frequency))return +n.frequency
 if(!p.factors?._workbook)return null
 const hz=typeof bookGear!=='undefined'&&kind(n)==='gear'?bookGear[n.tag]?.[1]:null
 return positive(hz)?+hz:60
}
function profile(p,n){
 const type=kind(n),s=specOf(p,n),problems=[],fields=spec[type]
 const isLoad=p.loads.includes(n)
 const volts=Number(isLoad?n.voltage:n.volts),ph=Number((isLoad?n.phase:n.phases)??3)
 const capacity=Number(n.capacity)
 const current=v=>positive(capacity)&&positive(v)&&[1,3].includes(ph)?capacity*1000/v/Math.sqrt(ph):null
 if(!positive(volts))problems.push('Missing voltage')
 if(![1,3].includes(ph))problems.push('Unsupported phases')
 if(n.ratingRole==='trip'&&+n.rating>+n.frame&&positive(n.frame))problems.push('Trip exceeds frame')
 if(positive(n.busAmps)&&+n.rating>+n.busAmps)problems.push('Limit exceeds bus')
 if(type==='transformer'&&(!positive(n.inlet)||!positive(capacity)))problems.push('Supply primary V and kVA')
 if(type==='panel'&&s.neutralV&&+s.neutralV>=volts)problems.push('Check line-to-neutral voltage')
 if(['generator','ups'].includes(type)&&positive(capacity)&&+s.kwRated>capacity)problems.push('kW exceeds kVA')
 for(const f of fields){const e=validate(f,s[f[0]]);if(e)problems.push(e)}
 return {type,fields,problems,volts,ph,isLoad,secondary:current(volts),primary:type==='transformer'?current(+n.inlet):null}
}
const targets=(p,n)=>[...p.nodes.filter(c=>c.parent===n.tag),...p.loads.filter(x=>x.bus===n.tag)]
const watts=(p,x,k)=>calcRow(normalize(x,p.v),p.factors)[k]
const cases={installed:'Connected',s:'Summer',sp:'Peak summer',w:'Winter',wp:'Peak winter'}
const root3=Math.sqrt(3)
// Model each bus section separately. Each receiving section can have only one
// closed incoming path in a radial operating case. Reference links stay inert.
function ports(p){
 return p.nodes.flatMap(n=>(n.buses?.length?n.buses:[{name:'Main',rating:n.busAmps,id:'Main'}]).map(b=>({
  id:JSON.stringify([n.id,b.id]),n,b,label:n.tag+(n.buses?.length>1?' / '+b.name:'')
 })))
}
function portFor(ports,n,target){
 const list=ports.filter(b=>b.n===n)
 return list.length===1?list[0]:list.find(b=>b.b.id===n.sections?.[target.id])
}
const circuit=(from,to)=>JSON.stringify([from.id,to.id])
function edges(p,buses=ports(p)){
 const result=[]
 for(const b of buses){
  const n=b.n,src=p.nodes.find(c=>c.tag===n.parent)
  const from=src&&portFor(buses,src,n)
  const id='main'+JSON.stringify([src?.id||n.parent||'',from?.id||'',b.id])
  const source=!n.parent&&!['transformer','ats','drive','ups'].includes(kind(n))
  result.push({id,from,to:b,source,closed:p.switches?.[id]!==false,missing:n.parent&&!from?'Missing source or bus for '+b.label:'',name:src?(from?.label||src.tag):n.parent?'Missing source':source?'Incoming':'Unassigned'})
 }
 for(const t of p.ties||[]){
  const from=buses.find(b=>b.id===t.from),to=buses.find(b=>b.id===t.to)
  result.push({id:t.id,from,to,tie:true,name:from?.label||'Removed bus',closed:!!p.switches?.[t.id],missing:!from||!to?'Tie endpoint removed':''})
 }
 return result
}
// Both steady-state engines must evaluate the same limits, using the current at their own solved voltage.
function ratingIssues(q,kw,kva,amps){
 const out=[],n=q.n
 const above=(d,r)=>positive(r)&&d!=null&&d>+r+Math.max(1e-8,+r*1e-10)
 if(above(amps,q.rating))out.push('Bus A')
 if(above(amps,n.rating))out.push(n.ratingRole==='trip'?'Trip A':'Operating A')
 if(above(kva,n.capacity))out.push('kVA')
 if(['generator','ups'].includes(kind(n))&&above(kw,n.spec?.kwRated))out.push(kind(n)==='generator'?'Engine kW':'UPS kW')
 return out
}
function route(p,season='installed'){
 const buses=ports(p),lines=edges(p,buses),errors=[],notes=[],items=new Map(),loose=[]
 const add=s=>{if(s&&!errors.includes(s))errors.push(s)}
 for(const b of buses)items.set(b.id,{...b,loads:[],children:[],incoming:[],live:false,kw:0,kvar:0,kva:0,amps:null})
 for(const line of lines){
  const {from,to,closed,tie,missing,source}=line
  if(missing){if(closed)add(missing);else notes.push(missing);continue}
  if(!closed||!from&&!source)continue
  if(from){
   const x=from.n,y=to.n,tx=!tie&&kind(y)==='transformer'
   const v=tx?y.inlet:tie?y.volts:y.inlet||y.volts
   if(!positive(v)||+x.volts!==+v||(!tie&&!tx&&+v!==+y.volts))add(from.label+' → '+to.label+' · voltage mismatch or unknown')
   if(+(x.phases||3)!==+(y.phases||3))add(to.label+' · phase mismatch')
   if(frequency(p,x)&&frequency(p,y)&&frequency(p,x)!==frequency(p,y))add(to.label+' · frequency mismatch')
   if(tie&&from.id===to.id)add('Tie returns to the same bus')
  }
  const q=items.get(to.id)
  q.incoming.push(line)
  if(q.incoming.length>1)add(q.label+' · multiple incomers closed. Open one for radial operation.')
  if(from)items.get(from.id).children.push(q)
 }
 for(const x of p.loads){
  const n=p.nodes.find(n=>n.tag===x.bus)
  if(!n){loose.push(x);continue}
  const b=portFor(buses,n,x)
  if(!b){add(x.tag+' · assign a bus section at '+n.tag);continue}
  const q=items.get(b.id)
  q.loads.push(x)
  const single=+x.phase===1&&(+n.volts!==+x.voltage||+(n.phases||3)===3)
  if(single)notes.push(x.tag+' · mixed phases, aggregate kVA only')
  if(![1,3].includes(+(x.phase??3)))add(x.tag+' · unsupported load phases')
  if(!positive(x.voltage)||(+x.voltage!==+n.volts&&!(single&&(+n.phases===1||String(n.spec?.wires)!=='3')&&+x.voltage===+n.spec?.neutralV&&+x.voltage<+n.volts)))add(x.tag+' · check supply and utilization voltage')
  if(!single&&+(x.phase||3)!==+(n.phases||3))add(x.tag+' · phase mismatch')
 }
 const ordered=[],pending=new Map()
 for(const q of items.values()){
  if(![1,3].includes(+(q.n.phases??3)))add(q.label+' · invalid phases')
  if(!positive(q.n.volts))add(q.label+' · missing output voltage')
  const parents=q.incoming.filter(e=>e.from)
  pending.set(q,parents.length)
  if(!parents.length){q.live=q.incoming.some(t=>t.source);ordered.push(q)}
 }
 for(const q of ordered){
  q.source=q.incoming[0]?.from?items.get(q.incoming[0].from.id)?.source:q.live?q.label:''
  for(const child of q.children){
   pending.set(child,pending.get(child)-1)
   if(!pending.get(child)){child.live=q.live;ordered.push(child)}
  }
 }
 if(ordered.length!==items.size)add('Closed loop detected. Open an incomer or tie.')
 if(!errors.length)for(const q of ordered.slice().reverse()){
  if(!q.live)continue
  q.mixed=false
  for(const x of q.loads){
   const w=watts(p,x,season)
   q.kw+=w.kw;q.kvar+=w.kvar
   if(+x.phase===1&&(+(q.n.phases||3)===3||+x.voltage!==+q.n.volts))q.mixed=true
  }
  for(const c of q.children){q.kw+=c.kw;q.kvar+=c.kvar;q.mixed||=c.mixed}
  q.kva=Math.hypot(q.kw,q.kvar)
  if(!Number.isFinite(q.kva))add(q.label+' · invalid load data')
  if(!q.mixed)q.amps=q.kva*1000/+q.n.volts/Math.sqrt(q.n.phases||3)
  q.rating=+q.b.rating||(q.n.buses?.length>1?0:+q.n.busAmps)
  q.limits=ratingIssues(q,q.kw,q.kva,q.amps)
  q.over=!!q.limits.length
  if(q.n.buses?.length>1&&(+q.n.rating>0||+q.n.capacity>0))notes.push(q.label+' · verify shared equipment limits across sections')
 }
 const all=[...items.values()]
 const roots=ordered.filter(q=>q.live&&q.incoming[0]?.source)
 if(loose.length)notes.push(loose.length+' unassigned loads excluded')
 const offline=all.filter(q=>!q.live).flatMap(q=>q.loads)
 return {errors,notes,items,lines,buses,all,ordered,roots,offline,loose,valid:errors.length===0}
}
function capture(p,name){
 return {name,switches:Object.fromEntries(edges(p).map(e=>[e.id,e.closed]))}
}
function compatible(p,c){
 const live=edges(p)
 return !!c&&live.length===Object.keys(c.switches).length&&live.every(e=>Object.hasOwn(c.switches,e.id))
}
const ratings=[15,20,25,30,35,40,45,50,60,70,80,90,100,110,125,150,175,200,225,250,300,350,400,450,500,600,700,800,1000,1200,1600,2000,2500,3000,4000,5000,6000]
const settings={L:['ir','tr'],S:['isd','tsd'],I:['ii'],G:['ig','tg']}
const isMotor=x=>+x.split>0||kind(x)==='motor'
const converter=x=>['drive','ups'].includes(kind(x))||/\b(ASD|VFD|VSD|inverter|drive)\b/i.test([x.tag,x.description].join(' '))
function circuits(p,n){
 const bs=ports(p),rows=targets(p,n).map(x=>{
  const bus=portFor(bs,n,x)
  const key=circuit(n,x),dev=p.devices?.[key]||{},load=p.loads.includes(x)
  const amps=load?watts(p,x,'installed').amps:null
  const links=(p.cables||[]).filter(c=>c.from===n.id&&c.to===x.id)
  return {key,n,x,bus,dev,load,amps,links,label:x.tag}
 })
 for(const b of bs.filter(b=>b.n===n)){
  const key='local'+b.id,d=p.devices?.[key]||{}
  const common=bs.filter(bb=>bb.n===n).length===1
  const trip=common&&d.type!=='Fuse'&&(n.ratingRole==='trip'||!n.ratingRole&&p.factors?._workbook&&n.frame&&n.busAmps&&kind(n)==='mcc')
  rows.unshift({key,n,x:n,bus:b,main:true,trip,frame:common&&positive(n.frame),label:'Main · '+b.label,
    dev:{...d,...trip?{trip:n.rating}:{},...d.type==='Fuse'?{frame:null}:common&&positive(n.frame)?{frame:n.frame}:{}},links:[]})
 }
 for(const t of edges(p,bs).filter(e=>e.tie&&e.from?.n===n&&e.to)){
  rows.push({key:t.id,n,x:t.to.n,bus:t.from,tie:true,label:'Tie → '+t.to.label,dev:p.devices?.[t.id]||{},links:[]})
 }
 return rows
}
function protect(rec,ka,cap){
 const {dev:d,n,x,amps,load}=rec,issues=[],hold=[]
 const issue=t=>issues.push(t),ask=t=>hold.push(t)
 const fuse=d.type==='Fuse',breaker=d.type==='Breaker',electronic=breaker&&['LI','LSI','LSIG'].includes(d.unit)
 const active=electronic?Array.from(d.unit).flatMap(k=>settings[k]):[]
 const check=(v,msg)=>{if(!positive(v))ask(msg)}
 const manual=positive(d.minimum)?+d.minimum:null
 const special=!load||isMotor(x)||converter(x)||!['STATIC','HEATER'].includes(x.type)||x.service==='WR'||/hvac|compressor|weld|fire pump|xfmr|transformer/i.test((x.tag||'')+' '+(x.description||''))
 const general=!special&&positive(amps)&&['continuous','other'].includes(x.duration)
 const current=general?amps*(x.duration==='continuous'?1.25:1):null
 const minimum=Math.max(current||0,manual||0)||null
 if(!minimum)ask('Enter required A')
 if(special)ask('Verify equipment-specific rules')
 if(load&&manual&&manual+1e-8<amps)issue('Entered basis below connected current')
 if(!breaker&&!fuse)ask('Select device')
 if(!rec.bus)ask('Assign section')
 if(breaker){
  if(!d.unit)ask('Trip unit')
  check(d.frame,'Frame A')
  if(positive(d.frame)&&+d.trip>+d.frame)issue('Trip > frame')
  for(const k of active)if(!positive(d[k])&&!(k.startsWith('t')&&known(d[k])))ask('Set '+k)
  if(electronic){
   if(+d.ir>+d.trip&&positive(d.trip))issue('Ir > trip')
   if(active.includes('isd')&&positive(d.isd)&&+d.isd<=+d.ir)issue('Isd ≤ Ir')
   if(positive(d.ii)&&+d.ii<=(active.includes('isd')?+d.isd:+d.ir))issue('Check instantaneous pickup')
  }
 }
 check(d.trip,'Rated A')
 const pickup=electronic?+d.ir:+d.trip
 if(minimum&&(positive(pickup)&&pickup+1e-8<minimum||positive(d.trip)&&+d.trip+1e-8<minimum))issue('Below required A')
 if(positive(d.max)&&+d.trip>+d.max)issue('Above maximum OCPD')
 if(positive(cap)&&+d.trip>cap+1e-8)issue('Review conductor protection')
 if(!rec.main&&!positive(cap))ask(rec.tie?'Check tie path rating':'Cable ampacity')
 if(positive(rec.bus?.b.rating)&&rec.main&&+d.trip>+rec.bus.b.rating)issue('Exceeds bus')
 const target=rec.main?n:x
 if(!rec.tie&&target.busAmps>0&&+d.trip>+target.busAmps&&kind(target)!=='transformer')issue('Review protected bus')
 check(d.volts,'Device V');check(n.volts,'Supply V')
 if(positive(d.volts)&&+d.volts<+n.volts)issue('Voltage rating low')
 check(d.interrupt,'Interrupting kA')
 if(positive(ka)){if(positive(d.interrupt)&&+d.interrupt*(1+1e-12)<ka)issue('Interrupting kA exceeded')}
 else ask('Fault duty')
 const poles=load?+(x.phase??3):+(n.phases??3)
 if(load&&+x.voltage!==+n.volts&&!(poles===1&&+x.voltage===+n.spec?.neutralV&&+x.voltage<+n.volts&&(+n.phases===1||String(n.spec?.wires)!=='3')))issue('Check circuit voltage')
 if(!positive(d.poles))ask('Poles')
 else if(poles===3&&+d.poles!==3||poles===1&&+d.poles>2)issue('Pole mismatch')
 if(load&&poles===1&&+(n.phases??3)===3&&+x.voltage===+n.volts&&+d.poles!==2)issue('Line pair requires two poles')
 if(load&&poles===1&&+x.voltage===+n.spec?.neutralV&&+d.poles!==1)issue('Check line-neutral poles')
 if(fuse&&!String(d.fuseClass||'').trim())ask('Fuse class')
 if(rec.main&&fuse&&n.ratingRole==='trip')ask('Reconcile main breaker in Equipment')
 const limitA=rec.main?rec.bus?.b.rating:!load&&!rec.tie&&kind(x)!=='transformer'?x.busAmps:null
 const suggested=(general||manual&&(!load||manual>=amps))&&minimum&&ratings.find(a=>(!positive(limitA)||a<=+limitA)&&a+1e-8>=minimum&&(!positive(d.max)||a<=+d.max)&&(!positive(cap)||a<=cap)&&(!breaker||!positive(d.frame)||a<=+d.frame))||null
 return {minimum,suggested,issues,hold,active,status:issues.concat(hold).join(' · ')||'Screen only · verify curves'}
}
// 1 MVA common base. Nominal 1 pu prefault, balanced positive sequence.
// Reduce a radial tree toward each fault. Same emf behind each impedance.
// Keep complex source and motor Norton currents separate across common trunks.
const plus=([a,b],[c,d])=>[a+c,b+d]
const times=([a,b],[c,d])=>[a*c-b*d,b*c+a*d]
const inv=([a,b])=>[a/(a*a+b*b),-b/(a*a+b*b)]
const abs=z=>Math.hypot(...z)
function splitZ(m,xr){const r=m/Math.hypot(1,xr);return [r,r*xr]}
const zBase=n=>n.volts*n.volts/1e6
const iBase=n=>1000/root3/n.volts // kA
const machines=(p,b)=>b.loads.filter(x=>isMotor(x)||converter(x)||['LUMPED','X','XFMR'].includes(x.type)||p.machines?.[x.id]?.mode==='Running')
// Optional explicit impedance basis. Never infer an installed size from Auto.
function cableZ(p,e){
 const error=reason=>({reason})
 if(!e.from||!e.to||e.tie||kind(e.to.n)==='transformer'||e.to.n.buses?.length>1)return error('Use manual impedance for this path')
 if(!(e.from.n.volts>0&&e.from.n.volts<=600&&+e.from.n.volts===+e.to.n.volts))return error('Requires matching voltages up to 600 V')
 if(frequency(p,e.from.n)!==60||frequency(p,e.to.n)!==60)return error('Confirm 60 Hz on both endpoints')
 const links=(p.cables||[]).filter(c=>c.from===e.from.n.id&&c.to===e.to.n.id)
 if(links.length!==1)return error('Link exactly one cable row with these endpoints')
 const c=links[0],sets=+c.sets
 if(!c.id||c.id!==p.impedances?.[e.id]?.cableId)return error('Cable changed. Select this path again.')
 if(!c.trial||c.trial==='Auto')return error('Set a fixed trial size in Cable sizing')
 if(!positive(c.feet)||!Number.isInteger(sets)||sets<1||c.drop==='Changed')return error('Verify cable length, sets and final connection')
 if(!['TC · Std','TC · All','1C Cu','1C Al'].includes(c.family)||!(c.family.startsWith('TC')?['Tray','Raceway']:['Tray','Tray spaced','PVC','Al','Steel']).includes(c.route))return error('Check cable type and route')
 const C=typeof module==='undefined'?CableSheet:require('./cables.js')
 const {R,X,proxy}=C.perKft(String(c.trial),c.family,c.route,c.trayZ)
 if(proxy)return error('Enter layout-specific tray R and X on the fixed cable trial or use a verified manual path')
 if(!positive(R)||!positive(X))return error('Cable impedance unavailable')
 return {r:R*c.feet/sets,x:X*c.feet/sets,tag:c.tag,size:c.trial,sets}
}
function branchZ(p,line){
 const n=line.to.n,tx=kind(n)==='transformer'&&!line.tie,s=n.spec||{}
 const z=p.impedances?.[line.id]||{}
 let series=[0,0],reason=''
 if(tx){
  if(!positive(n.capacity)||!positive(s.z)||!known(s.xr))reason='Enter transformer kVA, Z % and X/R'
  else if(+s.z>100)reason='Check transformer Z %'
  else if(+s.tap)reason='Off-nominal tap needs a separate model'
  else series=splitZ(s.z/100*1000/n.capacity,+s.xr)
  if(n.buses?.length>1)reason='Model each transformer as one winding pair'
 }
 if(z.mode==='Manual'){
  if(!known(z.r)||!known(z.x))reason='Enter both R and X'
  else series=plus(series,[z.r/1000/zBase(line.from.n),z.x/1000/zBase(line.from.n)])
 }else if(z.mode==='Fixed cable'){
  const cable=cableZ(p,line)
  if(cable.reason)reason=cable.reason
  else series=plus(series,[cable.r/1000/zBase(line.from.n),cable.x/1000/zBase(line.from.n)])
 }else if(z.mode!=='Bus link')reason=reason||'Specify series impedance or confirm a bus link'
 return {series,reason}
}
// ABB ACS880-11 hardware manual H, UL (NEC) 480 V table.
// Type, frame, nominal I1, Imax, Sn, Ild, Pld hp, Ihd, Phd hp.
const regenProfiles=Object.freeze(Object.fromEntries([
 ["07A6-5","R3",7,9.5,6.6,7.6,5,5.2,3],
 ["11A0-5","R3",9,13.8,9.5,11,7.5,7.6,5],
 ["014A-5","R3",12,18.7,12,14,10,11,7.5],
 ["021A-5","R3",17,26.3,18,21,15,14,10],
 ["027A-5","R6",24,35.7,23,27,20,21,15],
 ["034A-5","R6",29,45.9,29,34,25,27,20],
 ["040A-5","R6",34,57.8,35,40,30,34,25],
 ["052A-5","R6",44,68,45,52,40,40,30],
 ["065A-5","R6",54,88.4,56,65,50,52,40],
 ["077A-5","R6",66,110.5,67,77,60,65,50],
 ["101A-5","R8",74,148,87,96,75,77,60],
 ["124A-5","R8",100,178,107,124,100,96,75],
 ["156A-5","R8",120,247,135,156,125,124,100],
 ["180A-5","R8",147,287,156,180,150,156,125]
].map(([type,frame,i1,imax,sn,ld,ldhp,hd,hdhp])=>[type,Object.freeze({frame,i1,imax,sn,ld,ldhp,hd,hdhp})])))
function abbType(n){
 const name=String(n?.spec?.model||'').trim().toUpperCase().replace(/^ABB\s+/,'').replace(/^ACS880-11-/,'')
 return Object.hasOwn(regenProfiles,name)?name:null
}
function braking(p,x){
 const requireInput=(test,m)=>{if(!test)throw Error(m)}
 const entered=v=>v!=null&&String(v).trim()!==''
 function number(key,label,max=1e9,min=1e-9){
  const v=x[key]
  requireInput(entered(v)&&['number','string'].includes(typeof v)&&Number.isFinite(+v)&&+v>=min&&+v<=max,'Check '+label+'.')
  return +v
 }
 const n=x.asset&&p.nodes.find(a=>a.id===x.asset)
 requireInput(!x.bound?.includes('regenModel')||abbType(n),'Linked ABB model removed. Reselect equipment.')
 const key=abbType(n)||x.regenModel
 requireInput(Object.hasOwn(regenProfiles,key),'Select an ABB ACS880-11 rating at 480 V.')
 const r=regenProfiles[key],heavy=x.brakeDuty==='Heavy',shaft=x.brakeBasis==='Shaft'
 requireInput(heavy||x.brakeDuty==='Light','Select heavy or light duty.')
 requireInput(shaft||x.brakeBasis==='AC return','Select where the braking power is measured.')
 if(x.asset){
  requireInput(n&&kind(n)==='drive'&&+(n.phases||3)===3&&+n.volts===480&&(!entered(n.inlet)||+n.inlet===480),'Link a 480 V three-phase drive.')
  requireInput(!entered(n.spec?.maker)||/^abb\b/i.test(n.spec.maker.trim()),'The linked manufacturer must be ABB.')
  requireInput(!entered(n.spec?.model)||abbType(n)===key,'Check the linked model. Use the ABB ACS880-11 type code or unlink the equipment.')
 }
 if(x.load){
  const m=p.loads.find(a=>a.id===x.load)
  requireInput(m&&+m.split===100&&['hp','kw'].includes(String(m.unit).toLowerCase())&&+m.voltage===480&&+(m.phase||3)===3&&(!n||m.bus===n.tag),'Link a three-phase motor on the selected drive.')
 }
 const duty=heavy?r.hd:r.ld
 const motor=number('brakeA','motor-side RMS A'),seconds=number('brakeSec','braking duration in seconds')
 const input=number('brakeKW','positive braking power in kW')
 const elect=shaft?input*number('genEff','generating motor efficiency %',100)/100:input
 const returned=shaft?elect*number('backEff','reverse drive efficiency %',100)/100:input
 const q=number('brakeQ','signed reactive power in kvar',1e9,-1e9),pf=number('returnPF','true PF magnitude',1)
 const kva=returned/pf,amps=kva*1000/(480*Math.sqrt(3))
 requireInput(Math.hypot(returned,q)<=kva+1e-8,'Reactive power conflicts with true PF. Enter positive kvar for absorption or negative kvar for supply.')
 requireInput(elect<=Math.sqrt(3)*.48*motor+1e-8,'Motor current cannot transfer this power at ≤480 V. Check kW, current and measurement point.')
 const allowed=Math.min(duty*number('brakeDer','available motor current %',100)/100,+n?.spec?.outputA>0?+n.spec.outputA:Infinity)
 const nominal=Math.min(r.i1,+n?.spec?.inputA>0?+n.spec.inputA:Infinity)
 const sink=entered(x.sinkKW)?number('sinkKW','absorption capacity kW',1e9,0):null
 const flags=[motor>allowed+1e-8?'Continuous motor current exceeded':'',amps>nominal+1e-8?'Above nominal I1 at 480 V':'',sink===null?'Confirm AC absorption capacity':returned>sink+1e-8?'Absorption capacity exceeded':''].filter(Boolean)
 if(n&&!abbType(n))flags.push('Equipment model unconfirmed')
 const note='ABB ACS880-11-'+key+' · '+r.frame+' · '+x.brakeDuty+' duty. '+(flags.length?'HOLD · '+flags.join('. ')+'. ':'')+'Nominal I1 is a comparison only. Confirm reverse current limits, actual motor voltage, site derating and permission to export. No overload or fault contribution inferred.'
 return {kw:-returned,kvar:q,inputPF:pf,amps,allowed,nominal,key,r,motor,seconds,sink,kva,flags,note,regen:true,energy:returned*seconds/3600,loss:shaft?input-returned:null}
}
// A named braking case is a saved VFD operating point, never a second load.
// Only explicitly selected drives change sign. Other drives retain normal demand.
function brakingCase(p,mode,options={}){
 if(!mode||mode==='Motoring')return {read:(n,loads,k)=>converterDemand(p,n,loads,k),finish:()=>null}
 const saved=mode==='Saved braking',rec=p.powerStudies?.drive
 const choices=new Map(),seen=new Map()
 function bind(x,name){
  if(x?.driveMode!=='Regeneration'||!x.asset||!x.load)throw Error('Select Regeneration and link the equipment and motor in VFD selection first.')
  if(choices.has(x.asset))throw Error('Choose just one braking case for each drive.')
  if(p.nodes.filter(n=>n.id===x.asset&&kind(n)==='drive').length!==1||p.loads.filter(m=>m.id===x.load).length!==1)throw Error(name+' · braking equipment or motor changed. Check the case.')
  choices.set(x.asset,{x,name})
 }
 if(saved){
  if(!Array.isArray(options.brakeCases)||!options.brakeCases.length)throw Error('Choose one or more saved VFD braking cases.')
  for(const name of options.brakeCases){
   const list=rec?.cases?.filter(c=>c.name===name)
   if(typeof name!=='string'||!name||list?.length!==1)throw Error('Missing or ambiguous VFD case. Review the selected drives.')
   bind(list[0].inputs,name)
  }
 }else if(mode==='Linked braking')bind(rec?.inputs,'Working VFD')
 else throw Error('Select a supported drive state.')
 const hasBudget=options.groupSink!=null&&String(options.groupSink).trim()!==''
 const budget=saved&&hasBudget?+options.groupSink:null
 if(budget!==null&&(!['number','string'].includes(typeof options.groupSink)||!Number.isFinite(budget)||budget<0))throw Error('Check the combined AC absorption budget.')
 return {
  read(n,loads,k){
   const pick=choices.get(n.id)
   if(!pick)return converterDemand(p,n,loads,k)
   const {x,name}=pick
   if(seen.has(n.id)||loads.length!==1||loads[0].id!==x.load)throw Error(n.tag+' · check the linked braking motor and drive assignment.')
   const b=braking(p,x)
   if(x.savedType&&x.savedType!==b.key)throw Error(name+' · drive type has changed. Recheck the duty and save a new case.')
   const v={...b,asset:n.id,tag:n.tag,name,note:n.tag+' · '+name+' · '+b.note}
   seen.set(n.id,v)
   return v
  },
  finish(){
   for(const [id,{name}] of choices)if(!seen.has(id))throw Error(name+' · linked braking drive is unavailable in this operating case.')
   const items=[...seen.values()],kw=items.reduce((s,b)=>s+b.kw,0)
   const flags=[],metrics={'Returned kW':-kw},notes=[]
   if(saved){
    const overlap=Math.min(...items.map(b=>b.seconds))
    Object.assign(metrics,{'Braking drives':items.length,'Overlap s':overlap,'Overlap kWh':-kw*overlap/3600})
    notes.push('Simultaneous start. Power flow represents the common overlap only. Gross AC return is measured at the drive terminals before feeder losses and concurrent demand.')
    if(items.length>1||budget!==null){
     if(budget===null)flags.push('Confirm the combined AC absorption budget. Individual limits cannot be added.')
     else{
      metrics['Combined margin kW']=budget+kw
      if(budget+kw< -1e-8)flags.push('Combined absorption budget exceeded.')
     }
    }
   }
   return {items,kw,metrics,notes,flags,budget}
  }
 }
}
// Compare one shared absorption budget only within a single electrical island.
function reviewBraking(group,islandOf){
 if(!group)return
 if(group.budget!==null&&new Set(group.items.map(islandOf)).size!==1)throw Error('Separate supplies cannot share one absorption budget. Select cases on the same connected network.')
 if(group.flags.length)group.notes.push('HOLD · '+group.flags.join(' '))
 group.metrics['Braking review']=group.flags.length||group.items.some(b=>b.flags.length)?'HOLD':'Screen only'
}
// Normal converter demand. The solved terminal is the AC input.
const electronic=n=>['drive','ups'].includes(kind(n))
function converterDemand(p,n,loads,season){
 const s=specOf(p,n),drive=kind(n)==='drive',d=p.powerStudies?.drive?.inputs
 const fail=m=>{throw Error(n.tag+' · '+m+' in Equipment.')}
 if(!loads.length||loads.some(l=>+(l.phase||3)!==3||+l.voltage!==+n.volts))fail('Check assigned three-phase output loads')
 if(drive&&(loads.length!==1||!isMotor(loads[0])))fail('Select one driven motor')
 const eta=positive(s.eff)?+s.eff:drive&&d?.asset===n.id&&d.load===loads[0].id?+d.deff:NaN
 if(!(eta>0&&eta<=100))fail('Enter converter efficiency')
 if(!(s.linePF>0&&s.linePF<=1))fail('Enter lagging input displacement PF')
 if(!drive&&!known(s.chargeKW))fail('Enter AC charger kW, including zero if idle')
 const inputPF=positive(s.truepf)?+s.truepf:drive&&d?.asset===n.id&&d.load===loads[0].id&&positive(d.truepf)?+d.truepf:null
 if(inputPF>s.linePF*1+1e-9)fail('Check true input PF against displacement PF')
 const output=loads.reduce((sum,l)=>sum+watts(p,l,season).kw,0)
 const kw=output*100/eta+(drive?0:+s.chargeKW)
 if(!Number.isFinite(kw)||kw<0)fail('Review output demand')
 return {kw,eta,inputPF,pf:+s.linePF,kvar:kw*Math.sqrt(1/(s.linePF*s.linePF)-1),note:n.tag+' · AC input '+num(kw)+' kW at '+eta+'% efficiency and '+s.linePF+' lagging displacement PF. Output '+num(output)+' kW. Normal conversion only. No bypass, harmonics or output voltage solution.'}
}
function faults(p,net=route(p)){
 const results=new Map(),adj=new Map(),injections=new Map()
 for(const b of net.all){
  results.set(b.id,{error:net.valid?'Isolated':'Resolve operating case'})
  adj.set(b.id,[])
 }
 if(!net.valid)return results
 for(const root of net.roots){
  const tree=[root],missing=[],unknown=[],boundaries=[]
  for(const q of tree){
   tree.push(...q.children)
   const {n,label,id}=q,k=kind(n),s=n.spec||{},l=q.incoming[0]
   const stop=t=>missing.push(label+' · '+t)
   if(+(n.phases||3)!==3)stop('Only three-phase buses are modeled')
   if(electronic(n)){
    if(q.children.length||l.source||l.tie||n.buses?.length>1)stop('Only a terminal converter with one normal input is supported')
    if(s.reverse!=='No backfeed' || !String(s.reverseRef||'').trim())stop('Confirm no upstream fault contribution and record its basis in Equipment. Bypass or regenerative operation requires a separate model')
    if(machines(p,q).some(x=>p.machines?.[x.id]?.mode==='Running'))stop('Resolve conflicting machine contribution behind converter')
    boundaries.push(label)
    results.set(id,{error:'Converter output fault requires a separate manufacturer model.'})
    continue
   }
   if(k==='motor')stop('Motor node needs a separate model')
   const ref=p.faultInputs?.[id]||{}
   let supply=[0,0],motors=[0,0]
   if(l.source){
    if(['utility','generator'].includes(k)&&n.buses?.length>1)stop('Use one source bus and model split sections downstream')
    if(k==='generator'){
     if(!positive(n.capacity)||!positive(s.xd)||+s.xd>200||!positive(s.xr))stop('Enter kVA, Xd″ and positive X/R')
     else {const x=s.xd/100*1000/n.capacity;supply=inv([x/s.xr,x])}
    }else{
     const u=k==='utility'?s:ref
     if(!positive(u.ka)||!known(u.xr))stop('Enter incoming fault kA and X/R')
     else supply=inv(splitZ(iBase(n)/u.ka,+u.xr))
    }
   }else{
    if(['generator','utility'].includes(k))stop('Sources must be roots')
    const {series,reason}=branchZ(p,l)
    if(reason)stop(reason)
    adj.get(id).push([l.from.id,series]);adj.get(l.from.id).push([id,series])
   }
   for(const x of machines(p,q)){
    const m=p.machines?.[x.id]||{}
    if(m.busId&&m.busId!==id){unknown.push(x.tag);continue}
    if(m.mode==='Excluded'&&String(m.note||'').trim())continue
    if(m.mode!=='Running'||!positive(m.ka)||!known(m.xr)||+(x.phase||3)!==3||+x.voltage!==+n.volts){
     unknown.push(x.tag);continue
    }
    motors=plus(motors,inv(splitZ(iBase(n)/m.ka,+m.xr)))
   }
   injections.set(id,[supply,motors])
  }
  if(missing.length){
   for(const q of tree)results.set(q.id,{error:missing[0]+(missing.length>1?' · '+(missing.length-1)+' more':''),missing})
   continue
  }
  for(const q of tree){
   if(electronic(q.n))continue
   const order=[[q.id,null]],contrib=new Map()
   for(const [id,parent] of order){
    contrib.set(id,injections.get(id))
    for(const [next,z] of adj.get(id))if(next!==parent)order.push([next,id,z])
   }
   for(const [id,parent,z] of order.reverse()){
    if(!parent)continue
    const [s,m]=contrib.get(id),[ps,pm]=contrib.get(parent)
    const transfer=inv(plus([1,0],times(z,plus(s,m))))
    contrib.set(parent,[plus(ps,times(s,transfer)),plus(pm,times(m,transfer))])
   }
   const [a,b]=contrib.get(q.id),ibase=iBase(q.n),y=plus(a,b),Z=inv(y)
   const total=abs(y)*ibase
   if(!positive(total)){results.set(q.id,{error:'Check impedance data'});continue}
   const sccr=+q.n.sccr
   results.set(q.id,{boundaries,supply:abs(a)*ibase,motor:abs(b)*ibase,total:unknown.length?null:total,
    xr:unknown.length?null:Z[1]/Z[0],sccr,unknown,
    status:unknown.length?unknown.length+' machine inputs pending':!positive(sccr)?'SCCR missing':total>sccr*(1+1e-12)?'SCCR exceeded':'Within entered SCCR'})
  }
 }
 return results
}
// Schedules use normal feeder assignments and the existing load factors.
// Equal VA allocation across occupied poles is a planning approximation.
function downstream(p,n,k,seen=new Set()){
 if(seen.has(n.id))throw Error('Supply loop')
 seen.add(n.id)
 let kw=0,kvar=0
 for(const x of targets(p,n)){
  const w=p.loads.includes(x)?watts(p,x,k):downstream(p,x,k,seen)
  kw+=w.kw;kvar+=w.kvar
 }
 return {kw,kvar,kva:Math.hypot(kw,kvar)}
}
function schedule(p,n,season='installed',balance=false){
 const isPanel=kind(n)==='panel',problems=[],pos=n.positions||{},way=+n.spec?.ways
 const phases=+(n.phases||3)===3?3:2
 const count=way>=2&&way<=240&&way%2===0?way:42
 const slots=Array(count+1).fill(null),totals=Array(phases).fill(0)
 const records=circuits(p,n).filter(r=>!r.main&&!r.tie)
 const items=records.map(r=>{
  const {x,load,dev}=r
  const connected=load?watts(p,x,'installed'):downstream(p,x,'installed')
  const selected=load?watts(p,x,season):downstream(p,x,season)
  const ph=+(load?x.phase||3:x.phases||3),v=+(load?x.voltage:x.inlet||x.volts)
  const expected=ph===3?3:v===+n.volts?2:1
  const poles=+dev.poles||expected
  const match=ph===3?phases===3&&v===+n.volts:ph===1&&(v===+n.volts||v===+n.spec?.neutralV&&!(phases===3&&String(n.spec?.wires)==='3'))
  if(isPanel&&(!match||!v||expected!==poles))problems.push(x.tag+' · verify voltage, poles or phase')
  const hint=String(x.description||'').match(/\bcct\s*(\d+(?:\s*,\s*\d+)*)/i)?.[1]?.split(',').map(Number)
  const suggested=hint&&hint.length===poles&&hint.every((a,j)=>a===hint[0]+j*2)?hint[0]:null
  return {...r,poles,connected,selected,manual:+pos[x.id]||null,hint:suggested,slot:null}
 })
 if(isPanel){
  if(count!==way)problems.push('Confirm panel position count. Showing a 42-position draft.')
  for(const [k,v] of Object.entries(n.spares||{})){
   if(+k>=1&&+k<=count)slots[k]={spare:true,trip:v}
   else problems.push('Spare outside panel at '+k)
  }
  const fits=(s,r)=>s>0&&Number.isInteger(s)&&s+(r.poles-1)*2<=count&&r.poles<=phases&&r.poles>0&&Number.isInteger(r.poles)&&Array.from({length:r.poles},(_,j)=>!slots[s+2*j]).every(Boolean)
  const phase=s=>Math.floor((s-1)/2)%phases
  function place(s,r){
   if(!fits(s,r)){problems.push(r.x.tag+' · no space or position conflict'+(s?' at '+s:''));return}
   r.slot=s;r.legs=[]
   for(let j=0;j<r.poles;j++){
    const k=s+2*j,i=phase(k)
    slots[k]={r,start:j===0,phase:i,kva:r.selected.kva/r.poles}
    totals[i]+=r.selected.kva/r.poles;r.legs.push('ABC'[i])
   }
  }
  for(const r of items)if(r.manual||r.hint)place(r.manual||r.hint,r)
  const auto=items.filter(r=>!r.manual&&!r.hint)
  if(balance)auto.sort((a,b)=>b.poles-a.poles||b.selected.kva-a.selected.kva)
  for(const r of auto){
   let pick=0,score=Infinity
   for(let s=1;s<=count;s++)if(fits(s,r)){
    const test=totals.slice()
    for(let j=0;j<r.poles;j++)test[phase(s+j*2)]+=r.selected.kva/r.poles
    const cost=Math.max(...test)-Math.min(...test)
    if(cost<score){pick=s;score=cost}
    if(!balance)break
   }
   place(pick,r)
  }
 }
 const avg=totals.reduce((s,x)=>s+x,0)/phases
 const imbalance=avg?Math.max(...totals.map(x=>Math.abs(x-avg)))/avg*100:0
 const supply=route(p,season)
 const energized=supply.valid?supply.all.filter(b=>b.n===n).map(b=>({bus:b.label,source:b.live?b.source:'Offline',kw:b.kw,kvar:b.kvar,kva:b.kva,live:b.live})):null
 return {items,slots,totals,imbalance,problems,phases,count,isPanel,energized,connected:downstream(p,n,'installed'),selected:downstream(p,n,season)}
}
function escapeText(v){return String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')}
function oneLine(p,season='installed',includeLoads=false,rootId=''){
 const net=route(p,season),duty=faults(p,net),draw=[],labels=[],nodes=[]
 if(!net.valid)return {errors:net.errors}
 let y=76,width=920
 const esc=escapeText
 const txt=(x,y,s,size=12,bold=400,color='#34485e')=>labels.push('<text x="'+x+'" y="'+y+'" font-size="'+size+'" font-weight="'+bold+'" fill="'+color+'">'+esc(s)+'</text>')
 const path=(d,color='#385366',w=1.6)=>draw.push('<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+w+'"/>')
 const roots=rootId?net.all.filter(q=>q.id===rootId):net.all.filter(q=>!q.incoming.some(e=>e.from))
 function visit(q,depth,parent,leaf=null){
  const x=36+depth*94,top=y,id=leaf?.id||q.id
  nodes.push(id)
  const name=leaf?leaf.tag:q.label,line=q.incoming[0],tx=!leaf&&kind(q.n)==='transformer'&&!line?.tie
  const n=leaf||q.n,live=q.live,color=live?'#087668':'#936545'
  const source=leaf?q.n:line?.from?.n
  const d=p.devices?.[leaf?circuit(q.n,leaf):line?.tie?line.id:source?circuit(source,n):'local'+q.id]
  const linkedTrip=!leaf&&!source&&d?.type!=='Fuse'&&!(n.buses?.length>1)&&(n.ratingRole==='trip'||!n.ratingRole&&p.factors?._workbook&&n.frame&&n.busAmps&&kind(n)==='mcc')
  const dev=d?.type?(d.type==='Fuse'?'F':'CB')+' '+((linkedTrip?n.rating:d.trip)||'?')+' A':''
  const cable=source?(p.cables||[]).filter(c=>c.from===source.id&&c.to===n.id).map(c=>c.tag).join(', '):''
  if(parent){
   const [px,py]=parent
   path('M'+px+' '+(py+14)+' V'+top+' H'+(x-48),color)
   if(d?.type==='Fuse')path('M'+(x-48)+' '+top+' v-4 h18 v8 h-18 v-4 h18',color)
   else path('M'+(x-48)+' '+top+' l18 '+(live?'0':'-8'),color)
   path('M'+(x-30)+' '+top+' H'+(x-14),color)
  }
  if(tx)for(const dx of [-5,5])draw.push('<circle cx="'+(x+dx)+'" cy="'+top+'" r="9" fill="none" stroke="'+color+'" stroke-width="2"/>')
  else if(leaf||line?.source){
   draw.push('<circle cx="'+x+'" cy="'+top+'" r="14" stroke="'+color+'" stroke-width="2" fill="white"/>')
   txt(x-6,top+5,leaf?(isMotor(leaf)?'M':'L'):kind(n)==='generator'?'G':'S',14,700,color)
  }else path('M'+x+' '+(top-14)+' v28 M'+(x-14)+' '+top+' H'+x,color,3)
  const ka=duty.get(q.id)?.total
  const msg=[leaf?n.description:n.kind,(leaf?n.voltage:n.volts)+' V',!live?'ISOLATED':num(leaf?watts(p,n,season).kva:q.kva)+' kVA',!leaf&&ka?num(ka,3)+' kA':'',line?.tie&&!leaf?'TIE FEED':'',dev,cable].filter(Boolean).join('  ·  ')
  txt(x+25,top-3,name,14,700,color);txt(x+25,top+15,msg)
  width=Math.max(width,x+70+Math.max(name.length*10,msg.length*8))
  y+=60
  if(!leaf){
   for(const c of q.children)visit(c,depth+1,[x,top])
   if(includeLoads)for(const l of q.loads)visit(q,depth+1,[x,top],l)
  }
 }
 for(const q of roots)visit(q,0,null)
 const legend=net.lines.filter(e=>e.tie).map(e=>'Tie  ·  '+e.name+'  →  '+(e.to?.label||'Removed')+'  /  '+(e.closed?'CLOSED':'OPEN'))
 for(const l of legend){txt(22,y,l);width=Math.max(width,l.length*9+50);y+=20}
 txt(22,24,p.name+'   /   '+cases[season]+'   /   '+(rootId?'Selected subtree':'Single line'),16,700)
 txt(22,y+6,'Conceptual  •  Active paths in green  •  S source, G generator, M motor, L load  •  '+net.loose.length+' unassigned  •  Preliminary only',11)
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+(y+28)+'" width="'+width+'" height="'+(y+28)+'" font-family="Arial,sans-serif"><rect width="100%" height="100%" fill="white"/>'+draw.join('')+labels.join('')+'</svg>'
 return {svg,nodes,errors:[]}
}
return {regenProfiles,abbType,braking,brakingCase,reviewBraking,electronic,converterDemand,kind,frequency,ratingIssues,schedule,oneLine,downstream,faults,machines,branchZ,cableZ,circuits,protect,isMotor,converter,ratings,ports,portFor,edges,circuit,route,capture,compatible,labels,spec,validate,specOf,num,profile,targets,watts,cases}
})()
if(typeof module!=='undefined')module.exports=Design
