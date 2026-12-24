'use strict'
const ok=require('node:assert/strict'),A=require('./power-tools.js'),S=require('./sel48.js'),D=require('./engineering.js'),P=require('./protection48.js'),F=require('./device48.js')
const near=(a,b,t=1e-8)=>ok(Number.isFinite(a)&&Math.abs(a-b)<=t*Math.max(1,Math.abs(b)),a+' vs '+b)
const sample=()=>({nodes:[],loads:[],powerStudies:{relay:{cases:P.demoRelays()}}})
const p=sample(),cases=p=>p.powerStudies.relay.cases,relay=(p,i=0)=>cases(p)[i].inputs
let n=0
function run(id,x,model=p){const z=A.run(id,model,x);n++;return z}
const pair=(x={},q=p)=>run('coord',{...P.demoPair,...x},q)
const flash=(x={},q=p)=>run('flash',{...P.demoFlash,...x},q)
const hold=z=>{ok.equal(z.metrics.Review,'HOLD');ok(!('Max cal/cm²' in z.metrics))}
ok.equal(run('relay',S.demo).metrics['51 primary A'],60)
for(const [i,[label,x]] of F.examples.entries())ok.equal(run('coord',x).metrics['Fuse review'],i===2?'Screen only':'HOLD',label)
ok.deepEqual(P.selectCases(p,true).map(c=>c[0]),['','R4','R2'])
// SEL 135603 Table IV settings. Case geometry, ratios and required interval are test assumptions.
const z=pair(),low=z.metrics['Lower bound s'],observed=z.metrics['Smallest observed s']
near(observed,.14372248237308)
ok(low<=observed&&observed-low<=.0001)
ok.equal(z.metrics['Interval review'],'Screen only')
ok.equal(pair({margin:.15}).metrics['Interval review'],'HOLD')
ok.equal(pair({hi:1054}).metrics['Interval review'],'HOLD')
ok.equal(pair({hi:1054}).rows.at(-1)[7],'50P')
ok.equal(pair({lo:599}).metrics['Interval review'],'HOLD')
ok.equal(pair({lo:599}).metrics['Lower bound s'],undefined)
for(const x of [{selDown:''},{selUp:'R4'},{selDown:'retired'},{scale:0},{margin:''},{hi:625},{selSweep:'abc'},{selSweep:'Fault cases',selDuty:'12 22 34'},{selSweep:'Fault cases',selDuty:'12 22\n0 150'}])ok.throws(()=>pair(x))
const discrete=pair({selSweep:'Fault cases',selDuty:'900 650\n925 935\n1060 1120'})
near(discrete.rows[0][4],S.point(relay(p,1),650).early-S.point(relay(p),900).clear)
ok.equal(discrete.rows[2][3],0);ok.equal(discrete.metrics['Interval review'],'HOLD')
for(const override of [{selLoad:480},{selProof:'Unconfirmed'},{selMax:995},{selError:15},{selBreaker:.16}]){
 const q=sample();Object.assign(relay(q),override)
 ok.equal(pair({},q).metrics['Interval review'],'HOLD')
}
for(const override of [{selSignal:'Neutral'},{selSignal:'Residual'},{selHz:50},{relayMode:'Generic'}]){
 const q=sample();Object.assign(relay(q),override)
 ok.throws(()=>pair({},q))
 hold(flash({selRecord:P.arcKey(q,P.demoFlash)},q))
}
for(const c of ['U1','U2','U3','U4','U5','C1','C2','C3','C4','C5','E1','E2','E3']){
 const q=sample()
 for(const r of cases(q))Object.assign(r.inputs,{selCurve:c,selError:.5,selFloor:1})
 const a=S.compile(relay(q)),b=S.compile(relay(q,1))
 for(const scale of [.98,1,1.02]){
  const out=pair({scale},q).metrics
  let minimum=Infinity
  for(let i=625;i<=1000;i+=.125)minimum=Math.min(minimum,b.evaluate(i*scale).early-a.evaluate(i).clear)
  ok(out['Lower bound s']<=minimum+1e-9)
  if(out['Interval review']==='Screen only')ok(minimum>=.1)
 }
}
const ref=flash()
ok.equal(ref.metrics['Normal trip'],'50P')
ok.equal(ref.metrics['Reduced trip'],'51P')
ok.equal(ref.metrics['Governing energy'],'Reduced')
near(ref.rows[0][3],91.3333333333)
near(ref.rows[1][3],305.1556959043)
for(const bf of [1.1,1.25,1.42,1.5,1.6,1.8,2,2.5,3,5,6,7,8,9,10]){
 const x={...P.demoFlash,bf};x.selRecord=P.arcKey(p,x)
 const a=flash(x)
 ok.equal(a.metrics.Review,'Screen only')
 const times=a.rows.map(r=>{
  const amps=r[1]*1000
  const t51=.5*(.0963+3.88/((amps/250)**2-1))*1.04+.025+.008
  return 1000*(.05+Math.min(amps>955?2/60+.008:Infinity,t51))
 })
 const manual=flash({...x,timing:'Manual',t1:times[0],t2:times[1]})
 near(a.metrics['Max cal/cm²'],manual.metrics['Max cal/cm²'])
 near(a.metrics['Boundary mm'],manual.metrics['Boundary mm'])
}
for(const x of [{bf:1.49},{selArc:'R2'},{selPath:'Unconfirmed'},{selRecord:''},{config:'VCBB'},{gap:31},{hz:50}])hold(flash({...x,t1:20,t2:20}))
for(const edit of [{selMax:1000},{selProof:'Unconfirmed'},{selLoad:390},{selInstant:12,selBreaker:.12}]){
 const q=sample();Object.assign(relay(q),edit)
 hold(flash({},q))
 if(!edit.selBreaker)hold(flash({selRecord:P.arcKey(q,P.demoFlash)},q))
}
const node=(id,kind,parent,spec={})=>({id,tag:id,kind,parent,spec,volts:480,phases:3,frequency:60,sccr:65})
const q={...sample(),nodes:[node('U','Utility','',{ka:1.5,xr:10}),node('B','MCC','U')],impedances:{},factors:{C:1}}
const edge=D.edges(q)[1],bus=edge.to.id
q.impedances[edge.id]={mode:'Manual',r:1,x:1}
const linked={...P.demoFlash,bus,op:'normal'}
linked.selRecord=P.arcKey(q,linked)
const busResult=flash(linked,q)
ok.equal(busResult.metrics.Review,'Screen only')
near(busResult.metrics['3φ bolted kA'],D.faults(q).get(bus).total)
for(const mutate of [r=>r.nodes[0].spec.ka=2,r=>r.nodes[1].tag='Other',r=>r.impedances[edge.id].r=5,r=>relay(r).selBreaker=.1,r=>cases(r).shift()]){
 const copy=structuredClone(q);mutate(copy);hold(flash(linked,copy))
}
const line={selSweep:'Project bus',selBus:bus,selSame:'Confirmed'}
line.selPairRecord=P.pairKey(q,{...P.demoPair,...line})
const automatic=pair(line,q)
ok.equal(automatic.rows.length,1)
near(automatic.rows[0][0],busResult.metrics['3φ bolted kA']*1000)
ok.equal(automatic.rows[0][1],automatic.rows[0][0])
ok.equal(automatic.rows[0][7],'50P')
ok.equal(automatic.metrics['Interval review'],'HOLD')
for(const edit of [{selSame:'Unconfirmed'},{selPairRecord:''}]){
 const y=pair({...line,...edit},q);ok.equal(y.rows.length,0);ok.equal(y.metrics['Interval review'],'HOLD')
}
const other=structuredClone(q)
other.nodes[0].spec.ka=.82
ok.equal(pair(line,other).rows.length,0)
const reviewed=pair({...line,selPairRecord:P.pairKey(other,{...P.demoPair,...line})},other)
ok.equal(reviewed.metrics['Interval review'],'Screen only')
other.nodes[1].sccr=.5
ok.throws(()=>pair(line,other),/SCCR/)
const converter={items:new Map([[bus,{id:bus,n:{kind:'UPS'},incoming:[{tie:false}]}]])}
for(const f of [{motor:0},{motor:.5}]){
 const r=P.arcTimes(q,linked,480,1.491,[1,.86],converter,{sccr:65,...f})
 ok.match(r.msg,/converters|motor|SCCR/);ok(!r.ms)
}
// The published 2-5 ms is element pickup, not total clearing. Timing examples
// here are varied synthetic bounds for a local hardwired zone, not field data.
const optics={optMode:'50PAF + light',optSensor:'Point',optPick:4,optLight:3,optMin:9,
 optNormal:12,optReduced:16,optReport:'Synthetic calculation only',optVerified:'Confirmed'}
for(const optSensor of ['Point','Fiber'])for(const optPick of [.5,3,4,7.99])for(const optReduced of [12,25,500]){
 const f=flash({...optics,optSensor,optPick,optReduced})
 const manual=flash({timing:'Manual',t1:62,t2:Math.min(optReduced+50,ref.rows[1][3])})
 near(f.metrics['With AFD cal/cm²'],manual.metrics['Max cal/cm²'])
 near(f.metrics['With AFD boundary mm'],manual.metrics['Boundary mm'])
 near(f.metrics['Max cal/cm²'],ref.metrics['Max cal/cm²'])
}
for(const diff of [{optPick:.49},{optPick:4.002},{optPick:8.05},{optSensor:'X'},{optLight:2.99},{optLight:.59,optSensor:'Fiber'},
 {optLight:80.01},{optMin:2},{optMin:3},{optMin:101},{optNormal:1.5},{optNormal:''},{optReduced:''},{optReport:''},{optVerified:'Unconfirmed'}]){
 const z=flash({...optics,...diff})
 ok.equal(z.metrics['Optical review'],'HOLD')
 ok(!('With AFD cal/cm²' in z.metrics))
 near(z.metrics['Max cal/cm²'],ref.metrics['Max cal/cm²'])
}
const r=sample()
r.loads=[{id:'L',tag:'Test',bus:'B',unit:'kW',type:'STATIC',voltage:480,phase:3,km:100,service:'C',w:100,s:100,mpf:.9,pf:.95,kw:40,split:0}]
r.nodes=q.nodes
r.factors=q.factors
const a=relay(r)
a.references=[{key:'L',type:'load',fields:['selLoad']}]
delete a.selLoad
a.selLoadRecord=P.loadKey(r,a)
ok(a.selLoadRecord)
ok.equal(run('relay',a,r).metrics.Review,'Screen only')
ok.equal(pair({},r).metrics['Interval review'],'Screen only')
const testKey=P.arcKey(r,P.demoFlash)
ok.equal(flash({selRecord:testKey},r).metrics.Review,'Screen only')
r.loads[0].kw=60
ok.equal(run('relay',a,r).metrics.Review,'HOLD')
ok.equal(pair({},r).metrics['Interval review'],'HOLD')
hold(flash({selRecord:testKey},r))
r.loads=[]
ok.throws(()=>pair({},r))
console.log(n,'integrated calculations · SEL and Eaton regressions, 117039 interval checks, independent arc timing, optical supervision, project load and topology guards')
