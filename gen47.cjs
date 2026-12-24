// Generator record checks. Test curves are synthetic unless named as manufacturer points.
'use strict'
const {equal:eq,throws,ok,match,deepEqual:deep}=require('node:assert/strict')
const A=require('./power-tools.js'),p={nodes:[],loads:[]},near=(a,b)=>ok(Math.abs(a-b)<1e-8,a+' vs '+b)
const demo={genMode:'Measured steps',genGap:.25,genDwell:.25,hz:60,genLimits:'G3-like',genSteps:'0.5 0 180\n2 180 0',genRecord:'0 100 60\n.25 100 60\n.5 90 57\n.75 93 58\n1 99 59.2\n1.25 100 60\n1.5 100 60\n1.75 100 60\n2 112 64\n2.25 106 62\n2.5 101 60.7\n2.75 100 60\n3 100 60'}
let calls=0
const run=(x={},proj=p)=>{calls++;return A.run('generator',proj,{...demo,...x})}
const hold=(x,reason)=>{const z=run(x);eq(z.metrics['Trace review'],'HOLD');ok(z.rows.some(r=>r.at(-1).includes(reason)),JSON.stringify(z.rows))}
const first=run()
eq(first.metrics['Trace review'],'Screen only')
eq(first.metrics['Steps'],2)
eq(first.metrics['Peak load kW'],180)
eq(first.metrics['Samples'],13)
eq(first.metrics['Worst gap s'],.25)
for(const [row,expect] of [[0,[.5,0,180,10,0,.5,5,0,.5]],[1,[2,180,0,0,12,.5,0,20/3,.5]]])expect.forEach((v,j)=>near(first.rows[row][j],v))
// Cummins 5544386, Table 2. Each channel tested on, within and beyond every limit.
// A measured trace with these peaks is not a class test.
const change=(a,b)=>({genRecord:demo.genRecord.replace(a,b)})
for(const [genLimits,dv,rv,df,rf,tv,tf,vb,fb] of [
 ['G1-like',25,35,15,18,10,10,10,3.5],['G2-like',20,25,10,12,6,5,5,2],['G3-like',15,20,7,10,4,3,2,2]
]){
 for(const hz of [50,60]){
  const mock=(v,f)=>({genLimits,hz,genSteps:'.5 10 50',genRecord:[[0,100,hz],[.25,100,hz],[.5,v,f*hz/100],[.75,100,hz],[1,100,hz]].map(r=>r.join(' ')).join('\n')})
  for(const [dir,v,f,key] of [[-1,dv,df,'dip'],[1,rv,rf,'rise']]){
   const x=mock(100+dir*v,100+dir*f)
   eq(run(x).metrics['Trace review'],'Screen only')
   hold(mock(100+dir*(v+.001),100),'V '+key)
   hold(mock(100,100+dir*(f+.001)),'Frequency '+key)
  }
  for(const [ch,t,b] of [[0,tv,vb],[1,tf,fb]]){
   const curve=(delay,extra=0)=>{
    const q=[]
    for(let i=0;i<=Math.round((1+t+.25)*4);i++){
     const d=i/4-.5
     const sig=(d>=0&&d<delay?b+.01:d===delay?b+extra:0)
     q.push([i/4,100-(ch===0?sig:0),hz*(1-(ch===1?sig:0)/100)])
    }
    return {genLimits,hz,genSteps:'.5 0 200',genRecord:q.map(r=>r.join(' ')).join('\n')}
   }
   const z=run(curve(t))
   eq(z.metrics['Trace review'],'Screen only')
   near(z.rows[0][5+3*ch],t)
   hold(curve(t,.01),ch?'Frequency time':'V time')
   hold(curve(t+.25),ch?'Frequency time':'V time')
  }
 }
}
// Initial deviation matters even when a dip from nominal would appear acceptable.
hold(change('.25 100 60','.25 102 60'),'V initial band')
hold({...change('.25 100 60','.25 101 60'),genRecord:demo.genRecord.replace('.25 100 60','.25 101 60').replace('.5 90 57','.5 85 57')},'V dip')
hold(change('3 100 60','3 100 57'),'Frequency unrecovered')
hold(change('3 100 60','3 97 60'),'V unrecovered')
hold(change('3 100 60','3 98.5 60'),'V final band')
hold(change('2.75 100 60','2.75 97 60'),'V short record')
hold({genDwell:.3},'Short baseline')
near(run(change('1.25 100 60','1.25 95 60')).rows[0][5],1)
near(run(change('1.25 100 60','1.25 100 58')).rows[0][8],1)
near(run({genSteps:'.4 0 180\n2 180 0',genDwell:.2}).rows[0][5],.6)
eq(run({genRecord:demo.genRecord.replaceAll(' ','\t')}).metrics['Steps on hold'],0)
eq(run({genRecord:demo.genRecord.replaceAll(' ',',')}).metrics['Steps on hold'],0)
eq(run({genRecord:demo.genRecord.replaceAll(' ',';')}).metrics['Steps on hold'],0)
for(const bad of [{hz:400},{genMode:'Unknown'},{genLimits:'toString'},{genLimits:''},{genGap:''},{genGap:.2499},{genDwell:0},
 {genSteps:''},{genSteps:'.5 -1 200'},{genSteps:'.5 0 0'},{genSteps:'0 0 1'},{genSteps:'.5 1 200\n.5 200 1'},
 {genSteps:'.5 0 180\n1 179 0'},{genSteps:'3 0 10'},{genSteps:'.5 0 1\n.50001 1 2\n.6 2 3'},{genSteps:'.5 1'},
 {genRecord:''},change('.25 100 60','0 100 60'),change('.25 100 60','.25,,100,60'),change('3 100 60','3 100 Infinity'),change('3 100 60','3 100 ?'),change('3 100 60','3 100 -2'),
 {genRecord:'0 100 60\n.25 90 57'}, {genRecord:'0 100 60\n'.repeat(301)}, {exclude:'Q'}, {bus:'Q'}, {asset:'stale'}
])throws(()=>run(bad))
const unit={id:'G',kind:'Generator',tag:'G',phases:3,volts:480,frequency:60,capacity:750,spec:{model:'600DFGB',maker:'Cummins',kwRated:600}}
const project={nodes:[unit],loads:[]}
eq(run({asset:'G',hz:''},project).metrics['Trace review'],'Screen only')
unit.frequency=50
eq(run({asset:'G',hz:60},project).metrics['Trace review'],'HOLD')
unit.frequency=60
// Cummins PTS-110C, D-3405. Test conditions apply to this prototype alone.
const proto=x=>{calls++;return A.run('generator',project,{genTest:'Cummins 600DFGB',asset:'G',...x})}
const start=proto({start:2944,startpf:.4})
eq(start.metrics['Catalog standby kW'],600)
eq(start.metrics['Catalog standby kVA'],750)
eq(start.metrics['Test start kVA'],2944)
eq(start.metrics['Start vs test kVA'],0)
eq(start.metrics['Peak dip'],'Unreported')
eq(proto({start:2945}).metrics['Motor comparison'],'Above test')
for (const [testEvent,values] of [['Full load on',[20,3.7,4.32,8.8]],['Full load off',[17.7,1.1,1.86,1.8]]]){
 const input={testEvent,testDip:values[0],testSec:values[3],testHz:values[2]}
 const z=proto(input)
 values.forEach((v,i)=>{near(z.rows[i][1],v);eq(z.rows[i][3],'Within')})
 deep(proto({...input,testDip:values[0]-.001,testSec:values[1]-.001,testHz:values[2]-.001}).rows.map(r=>r[3]),Array(4).fill('Above'))
}
unit.spec.model='500DFGA'
throws(()=>proto({}),/model/)
console.log(calls+' generator checks passed including repeated events, sample gaps, rebound, thresholds at 50 and 60 Hz and Cummins 600DFGB prototype.')
