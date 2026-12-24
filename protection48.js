// Integration for SEL-751, time-current coordination and arc timing.
// Only saved settings are reused. Calculated results are never copied.
const Protection48=(()=>{
'use strict'
const S=typeof module==='undefined'?Sel48:require('./sel48.js')
const D=typeof module==='undefined'?Design:require('./engineering.js')
const mode='SEL-751 pair',timing='SEL-751',relayMode='SEL-751'
const choice=(k,t,a)=>[k,t,a[0],a]
const check=(a,s)=>{if(!a)throw Error(s)}
function number(v,name,min=1e-9,max=1e10){
 check(['number','string'].includes(typeof v)&&String(v).trim()!==''&&Number.isFinite(+v)&&+v>=min&&+v<=max,'Check '+name+'.')
 return +v
}
function loadKey(p,x){
 try{
  const ref=x.references?.[0]
  if(!ref||ref.type!=='load'||x.references.length!==1||ref.fields?.length!==1||ref.fields[0]!=='selLoad'||!S.phase(x))return ''
  const links=typeof module==='undefined'?StudyLinks:require('./reuse.js')
  const current=links.resolve('relay',p,x).selLoad,l=p.loads.find(l=>l.id===ref.key)
  return JSON.stringify([l.id,l.bus,l.voltage,l.tag,current])
 }catch{return ''}
}
function relayInputs(p,x){
 if(!x.references?.length)return x
 const key=loadKey(p,x)
 check(key,'Use one dedicated three-phase load for a phase relay. Unlink other inputs.')
 const selLoad=JSON.parse(key).at(-1)
 return {...x,references:[],selLoad,selProof:x.selLoadRecord===key?x.selProof:'Unconfirmed'}
}
function read(p,name){
 const found=p.powerStudies?.relay?.cases?.filter(c=>c.name===name)
 check(typeof name==='string'&&name.trim()&&found?.length===1,'Select one saved SEL-751 case for each device. Save named settings under Relay & CT check.')
 const a=found[0].inputs
 check(a?.relayMode===relayMode,'Check '+name+' in Relay & CT check. Use verified SEL-751 settings.')
 return relayInputs(p,a)
}
function selectCases(p,phaseOnly){
 return [['','Select saved relay'],...(p.powerStudies?.relay?.cases||[]).filter(c=>c.inputs?.relayMode===relayMode&&(!phaseOnly||S.phase(c.inputs))).map(c=>[c.name,c.name+' · '+c.inputs.selSignal+' · '+c.inputs.selCurve])]
}
const pairFields=[
 ['selDown','Downstream · latest total clearing','','selCase'],
 ['selUp','Upstream · earliest relay operation','','selCase'],
 choice('selSweep','Current basis',['Through range','Fault cases','Project bus']),
 ['selBus','Three-phase fault · active switches','','selBus'],
 choice('selSame','Both phase CTs in series at bus voltage · full sustained through fault',['Unconfirmed','Confirmed']),
 ['selDuty','Device currents','','lines']
]
function showPair(k,x){
 if(['selDown','selUp','selSweep','margin'].includes(k))return true
 if(x.selSweep==='Project bus')return ['selBus','selSame'].includes(k)
 return x.selSweep==='Fault cases'?k==='selDuty':['lo','hi','scale'].includes(k)
}
function radial(bus,net,f,B){
   let q=net.items.get(bus)
   check(f.motor===0,'Use separate device currents and clearing times for multiple sources. Resolve motor contribution.')
   check(!f.unknown?.length&&f.sccr>0&&f.sccr>=B,'Verify the faulted bus SCCR and resolve all motor data.')
   const seen=new Set()
   while(q){
    const line=q.incoming[0]
    check(!seen.has(q.id)&&q.incoming.length===1&&!line.tie&&!['ups','drive','generator'].includes(D.kind(q.n)),'Requires one radial utility path without ties, converters or generators.')
    seen.add(q.id)
    if(!line.from)break
    q=net.items.get(line.from.id)
   }
   check(q&&D.kind(q.n)==='utility','Link a single utility source.')
}
function pairKey(p,x){
 const first=arcKey(p,{selArc:x.selDown,bus:x.selBus})
 if(!first||!x.selBus)return ''
 try{return JSON.stringify([first,x.selUp,read(p,x.selUp)])}catch{return ''}
}
function shared(x,p,a){
 const b=D.ports(p).find(v=>v.id===x.selBus)
 check(b&&+b.n.phases===3&&S.phase(a)&&+a.selHz===D.frequency(p,b.n),'Select a three-phase bus and phase CTs at the same frequency.')
 const net=D.route(p),f=D.faults(p,net).get(b.id)
 check(f?.total>0&&!f.error,f?.error||'Resolve the project fault duty first.')
 radial(b.id,net,f,f.total)
 return {label:b.label,amps:1000*f.total}
}
function pair(x,p){
 check(!x.references?.length,'Unlink the previous curves or device references before selecting saved settings.')
 const a=read(p,x.selDown),b=read(p,x.selUp)
 check(x.selDown!==x.selUp,'Select two different relay cases.')
 check(a.selSignal===b.selSignal&&+a.selHz===+b.selHz,'Compare like current inputs at the same frequency.')
 const m=number(x.margin,'required coordination interval',0),sweep=x.selSweep||'Through range'
 check(['Project bus','Fault cases','Through range'].includes(sweep),'Select a current basis.')
 const linked=sweep==='Project bus'?shared(x,p,a):null
 if(linked&&!(x.selSame==='Confirmed'&&x.selPairRecord&&x.selPairRecord===pairKey(p,x)))
  return {metrics:{'Interval review':'HOLD','Bus':linked.label,'3φ duty A':linked.amps},columns:[],rows:[],notes:['Verify the relay order, source state and both CT locations. Use Fault cases if the currents differ.']}
 const discrete=sweep!=='Through range',points=[],details=new Set(),unknown=new Set()
 let worst=null,lower=Infinity,uncertain=false,checks=0
 const downstream=S.compile(a),upstream=S.compile(b)
 const sample=(down,up,keep=false)=>{
  const d=downstream.evaluate(down),u=upstream.evaluate(up);checks++
  const valid=d.ok&&u.ok&&Number.isFinite(d.clear)&&d.clear>0&&Number.isFinite(u.early)&&u.early>=0
  if(!valid){
   const reason=[d.ok?'':x.selDown+' · '+d.reason,u.ok?'':x.selUp+' · '+u.reason].filter(Boolean).join(' / ')||'Timing unavailable'
   unknown.add(reason)
  }
  if(d.reason&&d.ok)details.add(x.selDown+' · '+d.reason)
  if(u.reason&&u.ok)details.add(x.selUp+' · '+u.reason)
  const delta=valid?u.early-d.clear:null
  const z=[down,up,d.ok?d.clear:null,u.ok?u.early:null,delta,valid&&delta>0&&delta>=m?'Screen only':'HOLD',d.element||'—',u.earlyElement||'—']
  if(valid&&(!worst||delta<worst[4]))worst=z
  if(keep)points.push(z)
  return z
 }
 let l,h,r
 if(discrete){
  const faults=linked?[linked.amps+' '+linked.amps]:String(x.selDuty||'').split(/\r?\n/)
  check(faults.length<=300,'Use up to 300 fault cases.')
  for(const line of faults){
   const v=/[,;\t]/.test(line)?line.split(/[,;\t]/):line.trim().split(/\s+/)
   check(v.length===2,'Enter downstream and upstream primary A for each fault case.')
   sample(number(v[0],'downstream A'),number(v[1],'upstream A'),true)
  }
  lower=worst?.[4]
 }else{
  l=number(x.lo,'minimum through current');h=number(x.hi,'maximum through current')
  r=number(x.scale,'current ratio')
  check(h>l,'Maximum through current must exceed minimum.')
  // Split at each 50 region, timing accuracy and CT validity transition.
  // In a supported region latest clearing and earliest operation are
  // nonincreasing. On [a,b], early(b)-clear(a) bounds the interval below.
  // Never use a sampled minimum alone to pass a continuous range.
  const cuts=[l,h,...downstream.breaks,...upstream.breaks.map(v=>v/r)]
  for(let j=1;j<32;j++)cuts.push(l*(h/l)**(j/32))
  const sorted=[...new Set(cuts.filter(i=>i>=l&&i<=h))].sort((a,b)=>a-b)
  for(const i of sorted)sample(i,i*r,true)
  const todo=points.slice(1).map((q,i)=>[points[i],q,0])
  while(!unknown.size&&todo.length){
   const [s,t,n]=todo.pop()
   const bound=t[3]-s[2]
   // Refine to 0.1 ms near the minimum and also at the required margin.
   const sufficient=bound>0&&bound>=m,fail=worst[4]<=0||worst[4]<m
   if((sufficient||fail)&&bound>=worst[4]-.0001){lower=Math.min(lower,bound);continue}
   const mid=Math.sqrt(s[0]*t[0])
   if(n>=54||checks>=6000||mid<=s[0]||mid>=t[0]){
    lower=Math.min(lower,bound)
    if(!sufficient&&!fail)uncertain=true
    continue
   }
   const center=sample(mid,mid*r)
   todo.push([s,center,n+1],[center,t,n+1])
  }
  if(worst&&!points.includes(worst))points.push(worst)
  points.sort((a,b)=>a[0]-b[0])
 }
 const complete=unknown.size===0&&worst&&Number.isFinite(lower)
 const ok=complete&&!uncertain&&lower>0&&lower>=m
 const metrics={'Interval review':ok?'Screen only':'HOLD','Required s':m,'Evaluations':checks}
 if(complete){
  if(!discrete)metrics['Lower bound s']=lower
  metrics[discrete?'Minimum interval s':'Smallest observed s']=worst[4]
  metrics['Downstream A']=worst[0];metrics['Upstream A']=worst[1]
  metrics['Reserve at bound s']=lower-m
 }
 if(linked)metrics['Active bus']=linked.label
 const notes=[linked?'One three-phase bolted fault on the active topology. Check all minimum and maximum duties, fault types and switching cases separately.':'',
  'Symmetrical RMS timing. Verify transient overreach, DC offset and actual CT response independently before accepting a margin.',
  x.selDown+' → '+x.selUp+' · '+a.selSignal+'. Compare the downstream trip and breaker clearing bound with the earliest upstream element. The required interval is additional to clearing time.',
  discrete?'Checks only the specified fault pairs. Enter actual device currents for each source state.':'The current ratio is fixed over the range. The lower bound includes pickup transitions and CT uncertainty. Selected evaluation points are shown.',
  ...unknown,...details,uncertain?'The interval could not be established at this resolution. Split the range or verify the settings.':'',
  !ok&&complete&&worst[4]<=0?'Upstream operation can overlap downstream clearing. Review both instantaneous and time elements.':'',
  'Confirm that both devices see the stated fault, direction and sequence. Assumes independent fully reset elements. Verify transient CT saturation, relay logic and breaker performance separately.']
 const out={metrics,columns:['Down A','Up A','Clear by s','Earliest s','Interval s','Review','Down','Up'],rows:points,notes:notes.filter(Boolean)}
 if(complete&&!discrete&&points.every(q=>q[3]>0))out.plot=[points.map(q=>[q[0],q[2]]),points.map(q=>[q[0],q[3]]),l,h,worst,'Latest clearing','Earliest trip']
 if(complete&&!discrete&&!out.plot)out.notes.push('Zero is a conservative lower time limit for possible instantaneous operation. A logarithmic time plot cannot display zero.')
 return out
}
// SEL-751 data sheet p.39 and SEL 6909. A pickup time or a trip bit
// is not an end-to-end timing measurement. No optical credit by default.
const optFields=[
 choice('optMode','Optical comparison',['Off','50PAF + light']),
 choice('optSensor','Optical sensor',['Point','Fiber']),
 ['optPick','50PAF pickup A secondary'],
 ['optLight','Light threshold % full scale'],
 ['optMin','Verified minimum light % · both cases'],
 ['optNormal','Normal · maximum fault to contact ms'],
 ['optReduced','Reduced · maximum fault to contact ms'],
 ['optReport','Zone and test report reference','','text'],
 choice('optVerified','Both currents tested with light in this zone · complete trip logic and output measured',['Unconfirmed','Confirmed'])
]
function optical(x,a,currents){
 const n=+a.selNom,r=+a.selRatio
 check(x.optMode==='50PAF + light'&&['Point','Fiber'].includes(x.optSensor),'Select the installed optical option.')
 check(x.optVerified==='Confirmed'&&typeof x.optReport==='string'&&x.optReport.trim(),'Record the zone, repeat tests with both currents and light, and confirm the maximum contact times.')
 const pickup=number(x.optPick,'50PAF setting',.1*n,20*n)
 check(Math.abs(Math.round(pickup*100)-pickup*100)<1e-8,'Use 0.01 A steps for 50PAF.')
 const threshold=number(x.optLight,'light threshold',x.optSensor==='Point'?3:.6,80)
 check(number(x.optMin,'verified light level',0,100)>threshold,'Verify light exceeds threshold for both cases, including uncertainty.')
 const primary=(r*(1.1*pickup+.02*n)+(+a.selFloor))/(1-a.selError/100)
 const ms=currents.map((k,j)=>{
  const name=j?'Reduced':'Normal'
  check(k*1000>primary*(1+1e-12),name+' current does not guarantee steady 50PAF pickup.')
  const contact=number(j?x.optReduced:x.optNormal,name+' fault-to-contact time ms',2,600000)
  return contact+1000*(+a.selExtra+ +a.selBreaker)
 })
 return {ms,primary}
}
const flashFields=[
 ['selArc','Saved phase relay','','selPhase'],
 ...optFields,
 choice('selPath','Verified single utility source, full current through these CTs, downstream fault and breaker duty',['Unconfirmed','Confirmed'])
]
const showFlash=(k,x)=>flashFields.some(f=>f[0]===k)&&x.timing===timing&&
 (!optFields.some(f=>f[0]===k)||k==='optMode'||x.optMode==='50PAF + light')
// Include the saved settings and actual calculation basis, never the stored result.
function arcKey(p,x){
 try{
  const a=read(p,x.selArc)
  const key=[x.selArc,a,+x.hz,x.config,+x.gap,x.bus||'',x.op||'']
  if(!x.bus)return JSON.stringify([...key,+x.volts,+x.bf])
  if(x.op)p={...p,switches:x.op==='normal'?{}:p.operatingCases?.find(c=>'case:'+c.name===x.op)?.switches}
  const b=D.ports(p).find(z=>z.id===x.bus),f=D.faults(p).get(x.bus)
  return JSON.stringify([...key,b.label,b.n.volts,b.n.phases,D.frequency(p,b.n),f.total,f.xr,f.motor,
   D.circuits(p,b.n).find(r=>r.key==='local'+x.bus)?.dev,
   D.edges(p).filter(e=>e.closed).map(e=>[e.id,e.from?.id,e.to?.id]),
   p.nodes.map(n=>[n.id,n.tag,n.volts,n.spec?.reverse,n.spec?.reverseRef])])
 }catch{return ''}
}
function arcTimes(p,x,volts,B,currents,net,f){
 const info={'Trip case':x.selArc||'Select a relay'}
 try{
  check(!x.references?.length,'Unlink the previous clearing curve first.')
  const a=read(p,x.selArc)
  check(S.phase(a)&&+x.hz===+a.selHz,'Select a phase relay at the study frequency.')
  if(x.bus){
   radial(x.bus,net,f,B)
  }
  check(x.selPath==='Confirmed'&&x.selRecord&&x.selRecord===arcKey(p,x),'Verify the selected relay, CT location, protected side, source state and breaker duty. Confirm the full sustained arc current flows through these CTs at the fault voltage.')
  const relay=S.compile(a),times=currents.map(kA=>relay.evaluate(kA*1000))
  for(const [j,q] of times.entries()){
   const name=j?'Reduced':'Normal'
   check(q.ok&&Number.isFinite(q.clear)&&q.clear>0,name+' arc · '+q.reason)
   info[name+' trip']=q.element
   info[name+' clearing ms']=q.clear*1000
  }
  let opt
  if(x.optMode&&x.optMode!=='Off'){
   try{
    opt=optical(x,a,currents)
    info['Optical review']='Comparison only'
    info['50PAF requires above A']=opt.primary
   }catch(e){info['Optical review']='HOLD';info['Optical check']=e.message}
  }
  return {info,opt,ms:times.map(q=>q.clear*1000),note:'SEL-751 phase 50/51 · latest clearing includes CT uncertainty, relay timing, the selected contact, added trip path and breaker interruption. Applies only to a steady single-source fault downstream of the verified breaker. Base result excludes optical protection, parallel sources, saturation or evolving currents. Verify installed settings and measured clearing times.'}
 }catch(e){return {info,msg:e.message}}
}
const source='SEL 135603 Table IV · phase settings. Illustrative SEL-751, 500:5 CT, ideal CT accuracy, 50 ms breaker, utility only. Verify field settings.'
function demoRelays(){
 return [['R4',2.5,.5,9],['R2',3,.9,11.2]].map(([name,selPickup,selDial,selInstant])=>({name,inputs:{
 ...S.demo,selRatio:100,selPickup,selDial,selInstant,selLoad:100,selFaults:'625\n900\n1000',evidence:source}}))
}
const demoPair={coordMode:mode,selDown:'R4',selUp:'R2',lo:625,hi:1000,scale:1,margin:.1,selSweep:'Through range',selDuty:'625 625\n900 900\n1000 1000',evidence:source+' Current range and interval are examples.'}
const demoFlash={timing,selArc:'R4',selPath:'Confirmed',volts:480,bf:1.5,hz:60,config:'VCB',gap:32,distance:609.6,width:508,height:508,depth:254,evidence:source+' Fault level and geometry are illustrative.'}
demoFlash.selRecord=arcKey({powerStudies:{relay:{cases:demoRelays()}}},demoFlash)
return {pairKey,loadKey,relayInputs,mode,timing,relayMode,selectCases,pairFields,showPair,pair,flashFields,showFlash,arcTimes,arcKey,demoRelays,demoPair,demoFlash}
})()
if(typeof module!=='undefined')module.exports=Protection48
