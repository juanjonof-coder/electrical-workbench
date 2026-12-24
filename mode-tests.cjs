// Run with Node. All project records are synthetic.
const M=require('./modes.js'),A=require('./power-tools.js'),L=require('./reuse.js'),D=require('./engineering.js'),ok=require('node:assert/strict')
const near=(a,b)=>ok(Number.isFinite(a)&&Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(b)),a+' vs '+b)
const initial=id=>{const [,,d,s]=A.extra.forms[id];return {...Object.fromEntries(d.map(([k,,v])=>[k,v??''])),...s}}
ok.equal(Object.keys(M.scoped).length,27)
for(const [id,[,,example]] of Object.entries(M.scoped)){
 const cases=new Set()
 for(let i=0;i<20;i++){
  const args=example.slice()
  args[0]=['security','raceway'].includes(id)?2+i:args[0]*(.91+i*.01)
  const result=M.calculate(id,args)
  cases.add(JSON.stringify(result))
  if(id==='flash'){
   const m=A.run('flash',{nodes:[],loads:[]},{...initial(id),volts:args[0],bf:args[1],gap:args[2],config:args[3]}).metrics
   for(const k of Object.keys(result))near(result[k],m[k])
  }
 }
 ok.equal(cases.size,20,id)
 for(const invalid of ['',NaN,-1,Infinity])ok.throws(()=>M.calculate(id,[invalid,...example.slice(1)]),Error,id)
}
ok.throws(()=>M.calculate('motor',[75,480,1.1,95]))
near(M.calculate('mesh',[80,.8,480])['Demand kVA'],100)
near(M.calculate('hrg',[480,5])['Resistance Ω'],480/Math.sqrt(3)/5)
console.log('27 Quick checks × 20 varying examples, 108 rejection probes and selected reference comparisons passed')
const p={nodes:[{id:'U',tag:'U',kind:'Utility',volts:480,phases:3,frequency:60,spec:{ka:20,xr:10}},
 {id:'B',tag:'Board',kind:'MCC',volts:480,phases:3,frequency:60,parent:'U',sccr:25}],
 loads:[{id:'M',tag:'Motor',bus:'Board',kw:72,split:100,unit:'kW',voltage:480,phase:3,type:'MOTOR',eff:90,mpf:.8,km:100,service:'C',w:90,s:100}],factors:{C:1,S:0,I:.3},growth:10,spare:5,limit:80}
p.impedances={[D.edges(p)[1].id]:{mode:'Manual',r:3,x:4}}
const m=L.mesh(p,'installed')
near(+m.branches.split(' ')[2],3)
near(+m.branches.split(' ')[3],4)
near(+m.demands.split(' ')[1],80)
near(+m.demands.split(' ')[2],60)
const ref=(type,key,fields,extra={})=>({references:[{type,key,fields,...extra}]})
const linked=ref('mesh','',Object.keys(m),{season:'installed'})
const calc=inputs=>A.run('mesh',p,{volts:'',low:95,high:105,...inputs})
ok.deepEqual(calc(linked),calc(m))
p.loads[0].kw=90
ok.notDeepEqual(calc(linked),calc(m))
p.loads[0].kw=72
ok.throws(()=>L.mesh({...p,pending:[{}]},'installed'))
ok.throws(()=>L.mesh({...p,impedances:{}},'installed'))
ok.throws(()=>L.mesh(p,'bad'))
const h={...initial('hrg'),...ref('record','B',['volts','hz'])}
for(let i=0;i<20;i++){
 p.nodes[1].volts=470+i
 const plain=initial('hrg')
 ok.deepEqual(A.run('hrg',p,h),A.run('hrg',p,{...plain,volts:470+i,hz:60}))
}
ok.throws(()=>A.run('hrg',{...p,nodes:[p.nodes[0]]},h))
ok.throws(()=>A.run('hrg',{...p,nodes:[...p.nodes,p.nodes[1]]},h))
p.nodes[1].volts=480
const mc=A.focus('motor',p,{load:'M'})
near(mc.shaft,72);near(mc.pf,.8);near(mc.eff,90)
const dv=A.focus('drive',p,{load:'M',deff:98})
near(dv.inputKW,80/.98)
near(L.resolve('relay',p,ref('load','M',['loadA']),A).loadA,100000/(480*Math.sqrt(3)))
p.powerStudies={drive:{inputs:ref('study','',['shaft'],{study:'motor'})},motor:{inputs:ref('study','',['shaft'],{study:'drive'})}}
ok.throws(()=>L.resolve('motor',p,p.powerStudies.motor.inputs,A),/Circular/)
p.powerStudies.coord={cases:[{name:'QA',inputs:{down:'100 3\n200 1'}}]}
const w=ref('study','QA',['slow'],{study:'coord'})
ok.equal(L.resolve('window',p,w,A).slow,'100 3\n200 1')
p.powerStudies.coord.cases=[]
ok.throws(()=>L.resolve('window',p,w,A))
console.log('Linked project network, edits, operating cases, missing and duplicate records, motor, relay and cycle checks passed')
