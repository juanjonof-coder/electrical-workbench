// Manufacturer data regression tests. Inputs beyond the prototype data are synthetic edge cases.
// This tests lookups and algebra, not validation of any site transient response.
'use strict'
const {equal:eq,deepEqual:deep,throws,match,ok}=require('node:assert/strict')
const A=require('./power-tools.js'),D=require('./engineering.js')
const empty={nodes:[],loads:[]},sd='Generac SD300',big='Generac SD350',cum='Cummins 125DGDK'
let calls=0
const run=(x,p=empty)=>{calls++;return A.run('generator',p,x)}
const base={genTest:sd,testEvent:'Motor start',pre:0,startpf:.3,units:1,der:100,hz:60,start:958,dipCap:25}
const bank={...base,step:110,pf:.9,limit:80,rating:375,engine:300}
const near=(x,y)=>ok(Math.abs(x-y)<1e-9,x+' vs '+y)
for(const [genTest,expected] of [[sd,[767,958,1150,1342]],[big,[775,968,1162,1356]]]){
 for(const [i,start] of expected.entries()){
  const dipCap=20+i*5
  const input={...base,genTest,dipCap,start}
  const z=run(input)
  eq(z.metrics['Selected test dip %'],dipCap)
  eq(z.metrics['Published start kVA'],start)
  eq(z.metrics['Point margin kVA'],0)
  eq(z.metrics['Motor comparison'],'At or below point')
  deep(z.rows,expected.map((v,j)=>[20+j*5,v]))
  eq(run({...input,start:start+.1}).metrics['Motor comparison'],'Above selected point')
  eq(run({...input,start:start-5}).metrics['Point margin kVA'],5)
 }
}
eq(run({...base,dipCap:29.99}).metrics['Published start kVA'],958)
for (const [genTest,kw,kva] of [[sd,300,375],[big,350,438],[cum,125,156]]){
 const z=run({genTest})
 eq(z.metrics['Catalog standby kW'],kw)
 eq(z.metrics['Catalog standby kVA'],kva)
}
eq(run({...bank,genTest:big,rating:437.5,engine:350}).metrics['Point margin kVA'],10)
eq(run({...bank,genTest:big,rating:438,engine:350}).metrics['Point margin kVA'],10)
eq(run({...bank,genTest:big}).metrics['Motor comparison'],'Reference only')
eq(run({...bank,rating:450}).metrics['Motor comparison'],'Reference only')
eq(run({genTest:sd}).rows.length,4)
for(const input of [{startpf:.4},{startpf:''},{pre:15,prepf:1},{pre:''},{der:99},{units:2},{start:''}]){
 const s=run({...base,...input})
 eq(s.metrics['Point margin kVA'],undefined)
 eq(s.metrics['Motor comparison'],'Reference only')
}
for(const input of [{dipCap:19.99},{dipCap:35.01},{start:-1},{der:-10},{genTest:'toString'},{testEvent:'Step'},{testEvent:'Full load off'},{hz:50},{units:1.5},{startpf:2}]){
 throws(()=>run({...base,...input}))
}
for(const [genTest,testEvent,v,t,f,ft,expectedHz] of [
 [sd,'Full load on',16,4.6],[big,'Full load on',33,4],
 [cum,'Full load on',20.58,3,17.33,3.6,10.398],[cum,'Full load off',23.3,.8,4.67,.9,2.802]
]){
 const k=testEvent==='Full load on'?'dip':'rise'
 const input={genTest,testEvent,testDip:v,testSec:t,testHz:expectedHz??2}
 const z=run(input)
 eq(z.metrics['Voltage '+k+' %'],v)
 eq(z.metrics['Voltage recovery s'],t)
 eq(z.rows[0][3],'Within')
 eq(z.rows[1][3],'Within')
 eq(z.rows[2][3],f?'Within':'Unreported')
 eq(z.rows[3][3],f?'Above':'Unreported')
 eq(z.metrics['Frequency '+k+' %'],f)
 eq(z.metrics['Frequency recovery s'],ft)
 if(f)near(z.metrics['Frequency '+k+' Hz'],expectedHz)
 const tighter=run({...input,testSec:t-.01,testDip:v-.01,testHz:2})
 eq(tighter.rows[0][3],'Above')
 eq(tighter.rows[1][3],'Above')
 eq(tighter.rows[2][3],f?'Above':'Unreported')
}
const c=run({...base,genTest:cum,start:422})
eq(c.metrics['Recovered voltage ≥ %'],90)
eq(c.metrics['Peak dip'],'Unreported')
eq(c.metrics['Start vs test kVA'],0)
eq(c.metrics['Selected test dip %'],undefined)
const missing=run(bank)
eq(missing.metrics['Units incl. step limits'],'Withheld')
eq(missing.metrics['With one spare'],'Withheld')
eq(missing.metrics['Running kW'],110)
eq(missing.metrics['Point margin kVA'],0)
match(missing.rows[0][6],/HOLD/)
const rated={...bank,maxStep:300,maxStart:960}
eq(run(rated).metrics['Units incl. step limits'],1)
match(run({...rated,start:959}).rows[0][6],/HOLD/)
const trace={trace:'0 100 60\n1 84 57\n2 100 60',vband:5,fband:1}
eq(run({...rated,...trace}).metrics['Both back in band s'],2)
eq(run({...base,...trace}).metrics['Both back in band s'],2)
throws(()=>run({...base,...trace,trace:'0 100 60\n0 100 60'}),/increasing/)
const spec={maker:'Generac Power Systems',model:'SD300',kwRated:300}
const n={id:'G1',kind:'Generator',tag:'GEN',phases:3,volts:480,frequency:60,capacity:375,spec}
const linked={...rated,asset:n.id}
const project={nodes:[n],loads:[],links:[],factors:{C:1,S:0,I:.3,WR:.1}}
eq(run(linked,project).metrics['Point margin kVA'],0)
for (const override of [{volts:600},{phases:1},{frequency:50},{spec:{...spec,model:'SD350'}},{spec:{...spec,maker:'Test'}}]){
 throws(()=>run(linked,{...project,nodes:[{...n,...override}]}))
}
eq(run(linked,{...project,nodes:[{...n,spec:{}}]}).metrics['Motor comparison'],'Reference only')
const load={id:'L',tag:'Pump',bus:'GEN',kw:110,pf:.9,unit:'kW',phase:3,voltage:480,type:'STATIC'}
const lp={...project,loads:[load]},caseInput={...linked,season:'installed',bus:D.ports(lp)[0].id}
const before=JSON.stringify(lp)
eq(run(caseInput,lp).metrics['Motor comparison'],'Reference only')
eq(run({...caseInput,exclude:'L'},lp).metrics['Point margin kVA'],0)
eq(JSON.stringify(lp),before)
eq(run({...rated,genTest:'Manual'}).metrics['Published start kVA'],undefined)
throws(()=>run({...bank,genTest:'Manual'}),/step limit/)
console.log(calls+' generator scenarios passed including unsupported cases and linked project reruns')
