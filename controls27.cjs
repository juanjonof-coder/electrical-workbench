const {loadRow,feederCheck}=require('./engine.js'),{necStudy}=require('./nec.js'),assert=require('node:assert/strict')
function motor(tag,kw,flc,extra={}){return loadRow({tag,kw,unit:'HP',type:'MOTOR',motorBasis:'standard',phase:3,voltage:480,bus:'M',split:100,flc,...extra})}
const pair=[motor('a',7.5,40,{phase:1,voltage:230}),motor('b',5,28,{phase:1,voltage:230})]
assert.equal(feederCheck(pair,{volts:230,phases:1}).amps,78)
const a=motor('a',75,96),b=motor('b',10,14),c=motor('c',10,14)
const staticLoad=(kw,duration)=>loadRow({tag:'L'+kw,bus:'M',duration,kw,unit:'A',voltage:480,phase:3,pf:1})
const loads=[a,b,c,staticLoad(20,'continuous'),staticLoad(11,'other')]
const scope={volts:480,phases:3}
const near=(n,r)=>assert(Math.abs(n-r)<1e-7,n+' '+r)
near(feederCheck(loads,scope).amps,184)
near(feederCheck([b,c],scope).amps,31.5)
near(feederCheck([a,b],scope).amps,134)
b.necOverride=0;near(feederCheck(loads,scope).amps,184)
delete b.necOverride
for(const overrides of [{type:'VFD'},{motorBasis:'special'},{motorBasis:null},{service:'S'},{service:'I'},{flc:0},{voltage:208},{phase:1},{description:'Design CE'},{description:'NEMA BE'},{type:'LUMPED'},{tag:'TAG-ASD'},{flc:94.625},{split:50},{type:'XFMR'}]){
 const r=feederCheck([{...a,...overrides},b],scope)
 assert(r.errors.length&&r.amps==null,JSON.stringify(overrides))
}
const {reviewLoads}=require('./import.js')
assert.equal(reviewLoads('Tag,Rating,Unit,Voltage,Phase,Static PF,Use input efficiency,Eff. %,NEC factor override\nHH,10,kW,480,3,0.95,true,90,1',{nodes:[],loads:[],factors:{C:1}}).loads[0].eff,90)
console.log('5 arithmetic cases, 15 exclusion cases and CSV conversion passed')
