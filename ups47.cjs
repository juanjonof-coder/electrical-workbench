// node ups47.cjs. Independent row checks, boundary probes and project changes.
'use strict'
const assert=require('node:assert/strict'),A=require('./power-tools.js')
const [,,fields,example]=A.extra.forms.battery
const L400='Leoch LHR12400W',L360='Leoch LHR12360W',CSB='CSB HRL1234W'
const prev='2025-03-26 · V3.0',next='2026-06-11 · V1.0',variable='Variable load',peak='Peak throughout'
const bypass='Galaxy VS bypass · 480 V'
const project={nodes:[],loads:[]}
const setup={kw:500,kva:500,eff:100,dc:204,age:1,temp:1,reserve:0,charge:3.4,standing:0,hours:5000,returnFactor:1,
 batteryModel:L400,lhrSheet:next,blocks:20,strings:1,dropV:0,dutyCycle:'15 0 1 1',dischargeMode:variable}
const run=(x={},p=project)=>A.run('battery',p,{...setup,...x})
const m=(x,p)=>run(x,p).metrics
const near=(actual,expected)=>assert(Math.abs(actual-expected)<1e-10*Math.max(1,Math.abs(expected)),actual+' expected '+expected)
const choices=k=>fields.find(f=>f[0]===k)[3]
assert.deepEqual(choices('lhrSheet'),['Confirm revision',prev,next])
const show=A.extra.show.battery
for(const k of ['dutyCycle','evidence','upsCheck']){
 assert.equal(show(k,{upsCheck:bypass}),true)
 assert.equal(show(k,{}),true)
}
for(const k of ['galaxyKW','bypassV','upsBand','upsNomHz','bypassHz','bypassSync','bypassKA','bypassSystem']){
 assert.equal(show(k,{upsCheck:bypass}),true)
 assert.equal(show(k,{}),false)
}
assert.equal(show('bypassNeutralA',{upsCheck:bypass,bypassSystem:'3-wire WYE'}),false)
assert.equal(show('bypassNeutralA',{upsCheck:bypass,bypassSystem:'4-wire WYE'}),true)
for(const k of ['blocks','lhrSheet','batteryModel','dischargeMode','age','capacity','kw','eff'])assert.equal(show(k,{upsCheck:bypass}),false)
assert.equal(show('lhrSheet',setup),true)
assert.equal(show('lhrSheet',{batteryModel:L360}),false)
assert.equal(show('dischargeMode',{batteryModel:'Ah budget'}),false)
assert.equal(show('dischargeMode',{batteryModel:CSB}),true)

// Legacy saved LHR12400W duty is ambiguous. Never silently choose one sheet.
const legacy={kw:500,kva:500,eff:100,dc:204,age:1,temp:1,reserve:0,charge:3.4,standing:0,hours:100,returnFactor:1,
 batteryModel:L400,blocks:20,strings:1,dropV:0,dutyCycle:'15 47 1 0'}
const before=JSON.stringify(legacy)
assert.throws(()=>A.run('battery',project,legacy),/revision/)
assert.equal(JSON.stringify(legacy),before)
for(const lhrSheet of ['',null,'Confirm revision','V3.0','Unknown'])assert.throws(()=>m({lhrSheet}),/revision/)
assert.equal(A.run('battery',project,{...legacy,lhrSheet:prev}).metrics.Review,'Within inputs')
assert.equal(A.run('battery',project,{...legacy,lhrSheet:next}).metrics.Review,'HOLD')
for(const key of ['upsCheck','dischargeMode'])assert.throws(()=>m({[key]:'Unknown'}))
assert.equal(m({batteryModel:'Ah budget',capacity:300})['Table min'],undefined)
assert.equal(m({batteryModel:L360,lhrSheet:'Unknown'})['Battery sheet'],prev)
assert.equal(m({batteryModel:CSB,lhrSheet:'Unknown'})['Battery sheet'],'RA260131')

// Current ratings (A/block) and newer Leoch power sheet (W/cell), in hundredths.
// Row sums and one-based column-weighted sums from manufacturer tables.
// Leoch LHR12400W pp. 1 v3.0 20250326 & v1.0 20260611, LHR12360W p.1 v3.0 20250326.
// CSB HRL1234W p. 2 RA260131.
const leoch=[5,10,15,20,30,45,60,90,120,180,240,300,480,600]
const csb=[2,4,5,6,8,10,15,20,30,45,60,90]
const sums=[
 [[152870,574000],[149260,560700],[145520,547800],[141590,534580],[134600,513190],[122370,475620]],
 [[143770,555660],[139630,541590],[135340,527770],[127980,503690],[119240,475840],[107423,439482]],
 [[139160,539820],[136260,527620],[132880,512500],[129250,495100],[122670,469420],[112186,437274]],
 [[31366,127815],[29060,121874],[27016,115692]],
 [[257580,1022740],[254050,1007870],[249280,990160],[239100,953340],[224010,907020],[204200,844950]]
]
let points=0
for(const [n,[batteryModel,lhrSheet,dischargeMode]] of [[L400,prev,variable],[L400,next,variable],[L360,null,variable],[CSB,null,variable],[L400,next,peak]].entries()){
 const amps=dischargeMode===variable
 const durations=batteryModel===CSB?csb:leoch
 const ends=batteryModel===CSB?[1.67,1.75,1.8]:[1.60,1.67,1.70,1.75,1.80,1.85]
 for(const [j,v] of ends.entries()){
  let sum=0,indexed=0,last=Infinity
  for(const [i,t] of durations.entries()){
   const config={batteryModel,lhrSheet,dischargeMode,blocks:1,dc:v*6}
   const z=m({...config,dutyCycle:t+' 0 1 1'})
   assert.equal(z['Table min'],t)
   assert.equal(z['Table V/cell'],v)
   const value=amps?z['Table A/string']:z['Table W/block']/6
   assert(value>0&&value<last);last=value
   if(amps)near(z['Required strings'],1/value)
   sum+=value*100
   indexed+=value*100*(i+1)
   const at=extra=>m({...config,dutyCycle:t+(amps?' 0 1 '+(value+extra):' '+(value+extra)*6/1000+' 1 0')})
   assert.equal(at(0)['Min strings for discharge'],1)
   assert.equal(at(.001)['Min strings for discharge'],2)
   assert.equal(at(.001).Review,'HOLD')
   points++
  }
  near(sum,sums[n][j][0]);near(indexed,sums[n][j][1])
 }
}
assert.equal(points,372)

// Independent interval calculations at 1.70 V/cell, 20260611 LHR12400W.
const seq=s=>s.map(([t,a])=>t+' 0 1 '+a).join('\n')
for(const [steps,expected,limiting] of [
 [[[5,90],[10,140]],90/210.4+50/244.5,2],
 [[[5,140],[10,90]],140/210.4-50/244.5,2],
 [[[10,230],[5,10]],230/244.5,1],
 [[[5,0],[5,90],[5,90]],90/244.5,3],
 [[[5,90],[10,90]],90/210.4,2],
 [[[5,90],[5,140],[5,70]],90/244.5+50/308.1,2],
 [[[5,90],[6,140]],90/210.4+50/244.5,2],
 [[[5,140],[6,90]],140/210.4-50/308.1,2],
 [[[6,200],[6,0]],200/244.5,1],
]){
 const data=run({dutyCycle:seq(steps)})
 near(data.metrics['Required strings'],expected)
 assert.equal(data.metrics['Limiting section'],limiting)
 assert.equal(data.metrics.Review,'Screen only')
 near(data.rows[limiting-1][6],expected)
}
const one={dutyCycle:'5 40 .9 5\n10 20 .9 2',age:1.25,temp:1.1,reserve:20,dc:203,dropV:1,eff:92}
const i1=40000/.92/203+5,i2=20000/.92/203+2
const need=Math.max(i1/308.1,i1/210.4+(i2-i1)/244.5)*1.25*1.10*1.20
near(m(one)['Required strings'],need)
assert.equal(m(one)['Min strings for discharge'],Math.ceil(need))
assert.equal(m(one).Review,'HOLD')
assert.equal(m({...one,strings:2}).Review,'Screen only')
assert.equal(m({...one,strings:2,charge:51}).Review,'HOLD')
assert.equal(m({...one,strings:2,charge:.01,hours:1}).Review,'HOLD')
assert.equal(m({...one,strings:2,kw:39}).Review,'HOLD')
assert.equal(m({...one,strings:2,kw:40,kva:41}).Review,'HOLD')
assert.equal(m({...one,strings:2,dropV:1.01})['Table V/cell'],1.75)
assert.equal(run({dutyCycle:seq([[5,140],[6,90]])}).notes.some(s=>s.includes('decreases round down')),true)
assert.equal(m({dutyCycle:seq([[10,140],[5,90]])})['Longest supported table min'],undefined)
assert.throws(()=>m({dutyCycle:seq([[4,90],[11,80]])}),/each interval/)
assert.throws(()=>m({dutyCycle:'601 0 1 1'}),/No extrapolation/)
assert.throws(()=>m({dutyCycle:'5 0 1 0'}),/nonzero/)
assert.throws(()=>m({dutyCycle:'5 0 1 -1'}))
assert.throws(()=>m({batteryModel:CSB,dutyCycle:seq([[1,1],[5,5]])}),/each interval/)
assert.equal(m({...example,batteryModel:L400})['Min strings for discharge'],4)
near(m({...example,batteryModel:L400})['Required strings'],3.1418014698705234)

// Galaxy VS 480 V WYE external batteries, Schneider 990-91140F-001 pp. 37–38.
const ac={...example,upsCheck:bypass,dc:'',eff:'',lhrSheet:''}
const b=(x={},p)=>m({...ac,...x},p)
const screen=x=>b(x)['Bypass review']
for(const [kw,neutral] of [[20,42],[30,62],[40,83],[50,104],[60,125],[80,166],[100,208],[120,208],[150,208]]){
 const system={galaxyKW:String(kw),bypassSystem:'4-wire WYE',dutyCycle:'10 5 1 0'}
 const z=b({...system,bypassNeutralA:neutral})
 assert.equal(z['Nominal neutral A'],neutral)
 assert.equal(z['Neutral margin A'],0)
 assert.equal(z['Bypass review'],kw>100?'HOLD':'Screen only')
 assert.equal(screen({...system,bypassNeutralA:0}),'Screen only')
 assert.equal(screen({...system,bypassNeutralA:neutral+.01}),'HOLD')
}
for(const v of [{bypassSystem:'Delta'},{bypassSystem:'4-wire WYE'},{bypassSystem:'4-wire WYE',bypassNeutralA:-1}])assert.throws(()=>b(v))
assert.equal(screen({bypassSystem:'4-wire WYE',bypassNeutralA:0}),'HOLD')
for(const [kw,current] of [[20,25],[30,37],[40,50],[50,62],[60,74],[80,99],[100,123],[120,148],[150,185]]){
 const low={galaxyKW:String(kw),dutyCycle:'10 '+kw+' 1 0'}
 const z=b(low)
 assert.equal(z['Nominal bypass A'],current)
 near(z['Peak demand A'],1000*kw/Math.sqrt(3)/480)
 assert.equal(z['Bypass review'],'Screen only')
 assert.equal(screen({...low,dutyCycle:'5 '+(1.251*kw)+' 1 0'}),'HOLD')
 assert.equal(screen({...low,dutyCycle:'5 '+(1.21*kw)+' 1 0',bypassV:432}),'HOLD')
}
for(const upsBand of [1,3,10])for(const upsNomHz of [50,60])for(const dir of [-1,1]){
 assert.equal(screen({upsBand,upsNomHz,bypassHz:upsNomHz+dir*upsBand}),'Screen only')
 assert.equal(screen({upsBand,upsNomHz,bypassHz:upsNomHz+dir*(upsBand+.01)}),'HOLD')
}
for(const values of [{bypassV:431.99},{bypassV:528.01},{bypassKA:65.01},{bypassSync:'Out of sync'},{bypassSync:''},{dutyCycle:'5 1 .699 0'}]){
 assert.equal(screen(values),'HOLD')
}
for(const values of [{bypassV:432},{bypassV:528},{bypassKA:65},{dutyCycle:'5 1 .70 20'}])assert.equal(screen(values),'Screen only')
for(const values of [{galaxyKW:75},{galaxyKW:'toString'},{upsBand:2},{upsNomHz:55},{bypassKA:0},{bypassV:''},{dutyCycle:'10 0 1 10'}])assert.throws(()=>b(values))
const p={nodes:[{id:'UPS1',tag:'UPS-1',kind:'UPS',capacity:150,volts:480,phases:3,frequency:60,spec:{kwRated:150,maker:'Schneider Electric',model:'Galaxy VS',eff:95}}],loads:[]}
const linked={references:[{type:'record',key:'UPS1',fields:['eff']}]}
assert.equal(b(linked,p)['Bypass review'],'Screen only')
assert.equal(b({...linked,galaxyKW:'Linked or select'},p)['Nameplate kW'],150)
assert.throws(()=>b({galaxyKW:'Linked or select'}))
assert.throws(()=>b(linked,{...p,nodes:[{...p.nodes[0],spec:{...p.nodes[0].spec,bypass:'None'}}]}))
for(const diff of [{phases:1},{volts:400},{frequency:50},{capacity:120},{spec:{...p.nodes[0].spec,model:'Galaxy VL'}},{spec:{...p.nodes[0].spec,maker:'Other'}}]){
 assert.throws(()=>b(linked,{...p,nodes:[{...p.nodes[0],...diff}]}))
}
assert.throws(()=>b({...linked,galaxyKW:'120'},p))
assert.throws(()=>b(linked,project))
console.log('UPS 47 passed. 288 current and 84 revised power points with both string boundaries, stepped loads, revision checks, nine Galaxy VS ratings, operating limits and project bindings.')

// A UPS duty can also be taken from a live project. Keep the previous
// manual table for later edits and never substitute it when a link fails.
const active={...structuredClone(p),factors:{C:1},v:480,loads:[]}
active.nodes[0].spec.minutes=15
const sampleLoad={bus:'UPS-1',phase:3,voltage:480,service:'C',type:'STATIC',split:0,km:100,w:100,s:50}
active.loads.push({...sampleLoad,id:'A',tag:'A',kw:40,unit:'kW',pf:.8},{...sampleLoad,id:'B',tag:'B',kw:10,unit:'kVA',pf:1})
const direct={upsFrom:'UPS1',kw:150,kva:150,upsDirect:2,dutyCycle:'bad table'}
near(m(direct,active)['Output kW'],50)
near(m(direct,active)['Output PF'],50/Math.hypot(50,30))
near(m(direct,active)['Interval min'],15)
near(m({...direct,upsMinutes:10},active)['Raw Ah'],(50000/204+2)/6)
near(m({...direct,upsSeason:'s'},active)['Output kW'],25)
const automated={...ac,...direct,galaxyKW:'Linked or select',upsNomHz:'60',upsBand:'3'}
automated.syncRecord=A.extra.syncKey(active,automated)
assert.ok(automated.syncRecord)
assert.equal(m(automated,active)['Bypass review'],'Screen only')
active.loads[0].kw=45
assert.equal(m(automated,active)['Bypass review'],'HOLD')
near(m(automated,active)['Output kW'],55)
for(const x of [{kw:151},{kva:151},{upsFrom:'X'},{upsMinutes:0},{upsDirect:''},{upsSeason:'gone'}])assert.throws(()=>m({...direct,...x},active))
for(const x of [{phase:1},{voltage:400},{pf:''},{split:120}]){
 const other=structuredClone(active);Object.assign(other.loads[0],x);assert.throws(()=>m(direct,other))
}
active.nodes.push({id:'Y',kind:'Panel',parent:'UPS-1',tag:'Y'})
assert.throws(()=>m(direct,active),/direct loads/)
console.log('Project UPS direct load, vector PF, seasonal output, duration and stale confirmation checks passed')
