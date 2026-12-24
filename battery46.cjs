// Run with node battery46.cjs. Published curve checks and synthetic operating cases.
const assert=require('node:assert/strict'),A=require('./power-tools.js')
const [,,fields,example]=A.extra.forms.battery
const [budget,L400,L360,CSB]=fields.find(([k])=>k==='batteryModel')[3]
assert.deepEqual([budget,L400,L360,CSB],['Ah budget','Leoch LHR12400W','Leoch LHR12360W','CSB HRL1234W'])
const base={kw:500,kva:500,eff:100,dc:200.4,age:1,temp:1,reserve:0,charge:3.4,standing:0,hours:100,returnFactor:1,
 batteryModel:L400,lhrSheet:'2025-03-26 · V3.0',blocks:20,strings:1,dropV:0,dutyCycle:'15 48 1 0'}
const run=x=>A.run('battery',{nodes:[],loads:[]},{...base,...x})
const metrics=x=>run(x).metrics
const near=(x,y)=>assert(Math.abs(x-y)<=1e-10*Math.max(1,Math.abs(y)),x+' expected '+y)
const ok='Within inputs',hold='HOLD'

// Independent checksums of published rows in tenths of the source watt unit.
// Columns are V/cell, row sum and sum weighted by one-based column index.
// https://www.leoch.com/pdf/reserve-power/agm-vrla/LHR/12V/LHR12400W.pdf p. 1
// https://www.leoch.com/pdf/reserve-power/agm-vrla/LHR/12V/LHR12360W.pdf p. 1
// https://csb-battery.com/wp-content/uploads/2026/03/CSB-Datasheet-HRL1234W-01312026.pdf p. 2
const lhr=[5,10,15,20,30,45,60,90,120,180,240,300,480,600]
const checks=[
 [L400,6,lhr,[[1.85,23029,92415],[1.8,25257,99242],[1.75,26499,103205],[1.7,27256,105554],[1.67,27856,107563],[1.6,28301,109268]]],
 [L360,6,lhr,[[1.85,20754,84933],[1.8,22677,90826],[1.75,24018,95618],[1.7,24911,98837],[1.67,25592,101394],[1.6,26010,103004]]],
 [CSB,1,[2,4,5,6,8,10,15,20,30,45,60,90],[[1.67,34079,143397],[1.75,32292,138306],[1.8,30430,132513]]]
]
let points=0
for(const [batteryModel,scale,times,rows] of checks){
 for(const [endpoint,sum,weighted] of rows){
  let total=0,indexed=0,last=Infinity
  for(const [j,t] of times.entries()){
   const probe={batteryModel,blocks:1,dc:6*endpoint,dutyCycle:t+' 0.01 1 0'}
   const z=metrics(probe)
   assert.equal(z['Table min'],t)
   assert.equal(z['Table V/cell'],endpoint)
   const w=z['Table W/block']
   assert(w<last)
   last=w
   total+=w*10/scale
   indexed+=w*10*(j+1)/scale
   // Exercise each manufacturer's boundary in both directions.
   const at=metrics({...probe,dutyCycle:t+' '+w/1000+' 1 0'})
   assert.equal(at['Longest supported table min'],t)
   assert.equal(at['Min strings for discharge'],1)
   assert.equal(at['Discharge review'],ok)
   const above=metrics({...probe,dutyCycle:t+' '+(w+.01)/1000+' 1 0'})
   assert.equal(above['Longest supported table min'],times[j-1]??'None')
   assert.equal(above['Min strings for discharge'],2)
   assert.equal(above.Review,hold)
   points++
  }
  near(total,sum)
  near(indexed,weighted)
 }
}
assert.equal(points,204)
// Anchor independently to watts per 12 V block, not watts per cell.
for(const [batteryModel,w] of [[L400,2400],[L360,2160],[CSB,213]]){
 const z=metrics({batteryModel,dutyCycle:'15 '+20*w/1000+' 1 0'})
 near(z['Table W/block'],w)
 near(z['Bank kW at table point'],20*w/1000)
 assert.equal(z.Review,ok)
 assert.equal(z['Longest supported table min'],15)
}
const ceiling=metrics({dc:204,dropV:1,dutyCycle:'5 10 .9 0\n5.01 30 .8 0',eff:90,age:1.2,temp:1.1,reserve:10})
near(ceiling['Peak battery kW'],30/.9*205/204)
near(ceiling['Adjusted peak kW'],30/.9*205/204*1.2*1.1*1.1)
near(ceiling['Bank kW at table point'],389.1*120/1000)
near(ceiling['Required V/cell'],205/120)
assert.equal(ceiling['Table V/cell'],1.75)
assert.equal(ceiling['Table min'],15)
assert.equal(ceiling.Review,hold)
assert.equal(metrics({strings:2,dutyCycle:'15 96 1 0'}).Review,ok)
assert.equal(metrics({strings:2,dutyCycle:'15 96.001 1 0'}).Review,hold)
assert.equal(metrics({dutyCycle:'5 0 1 1'} )['Longest supported table min'],600)
assert.equal(metrics({dutyCycle:'1 100 1 0\n14 1 1 0'})['Longest supported table min'],'None')
near(metrics({dutyCycle:'15 0 1 1'})['Peak battery kW'],.288)
near(metrics({batteryModel:CSB,dutyCycle:'15 0 1 1'})['Peak battery kW'],.3)
assert.equal(metrics({charge:27,standing:2}).Review,ok)
assert.equal(metrics({charge:27.01,standing:2}).Review,hold)
assert.equal(metrics({charge:.01}).Review,hold)
assert.equal(metrics({kw:47}).Review,hold)
assert.equal(metrics({kw:48,kva:50,dutyCycle:'15 48 .8 0'}).Review,hold)
assert.equal(metrics({batteryModel:CSB,charge:3.41,dutyCycle:'15 1 1 0'}).Review,hold)
assert.equal(metrics({batteryModel:CSB,dutyCycle:'15 1 1 0'}).Review,ok)
for(const x of [{blocks:0},{blocks:1.1},{strings:0},{strings:'2.2'},{dropV:-1},{dropV:''},{dutyCycle:'10 0 1 0'},
 {dutyCycle:'5 1 0 0'},{batteryModel:'toString'},{batteryModel:'generic'},{eff:101},{age:.999},{temp:.9}])
 assert.throws(()=>run(x))
for(const x of [{dc:191.999},{dc:222.001},{dc:222,dropV:.01},{dutyCycle:'4.9999 1 1 0'},{dutyCycle:'600.001 1 1 0'},
 {batteryModel:CSB,dc:200.39},{batteryModel:CSB,dc:216.01},{batteryModel:CSB,dutyCycle:'90.01 1 1 0'},{batteryModel:CSB,dutyCycle:'1.99 1 1 0'}])
 assert.throws(()=>run(x),/No extrapolation/)
for(const batteryModel of [budget,undefined,'']){
 const z=metrics({...example,batteryModel,strings:0,dropV:''})
 near(z['Raw Ah'],(5*(120000/.94/220+5)+10*(85000/.94/220+2))/60)
 assert.equal(z['Table min'],undefined)
 assert.equal(A.extra.show.battery('capacity',{batteryModel}),true)
 for(const k of ['blocks','strings','dropV'])assert.equal(A.extra.show.battery(k,{batteryModel}),false)
}
assert.equal(A.extra.show.battery('capacity',base),false)
for(const k of ['blocks','strings','dropV'])assert.equal(A.extra.show.battery(k,base),true)
const ex=metrics({...example,batteryModel:L400})
assert.equal(ex['Min strings for discharge'],4)
assert.equal(ex['Longest supported table min'],15)
near(ex['Bank kW at table point'],207.9792)
assert.equal(ex.Review,ok)
console.log('UPS discharge passed across 3 model tables, 204 points, exact and overload boundaries, duty, recharge, limits and legacy mode.')
