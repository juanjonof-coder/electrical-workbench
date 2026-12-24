// Public worked examples only. Run node published-wiring.cjs. Tolerances are absolute.
// Where a reference isolates one calculation, supplementary inputs exercise the UI defaults
// or other checks only. These are not end-to-end installation approvals.
'use strict'
const A=require('./power-tools'),M=require('./modes'),C=require('./cables'),ok=require('node:assert/strict')
const p={nodes:[],loads:[]}
const run=(id,x)=>A.run(id,p,{...Object.fromEntries((A.extra.forms[id]?.[2]||[]).map(([k,,v])=>[k,v??''])),...x})
const quick=(id,...v)=>M.calculate(id,v)
const near=(a,b,t=1e-8)=>ok(Number.isFinite(a)&&Math.abs(a-b)<=t,a+' vs '+b+' ± '+t)
let failures=0
function test(name,f){try{f();console.log('PASS',name)}catch(e){console.error('FAIL',name,e.message);failures++}}
// Schneider Electric G53, 4 mm² Cu XLPE, iC60N. Check withstand by inversion using
// rounded energy and screen the breaker's published upper bound on let-through.
// https://files.electrosviat.com/TechInfo/DesingerZone/Tutorial-Installation-SCHNEIDER-EN.pdf#page=249
// Snyder E426 Example 11, pp. 51–52. The thermal inputs and routing below are separate
// references and are not a claim that the cited MCB can protect this feeder.
// https://electrical-engineering-portal.com/res/res4/Voltage-drop-calculations-guidance.pdf#page=51
const feeder={volts:480,amps:150,pf:.8,mult:1.25,feet:500,family:'1C Cu',route:'Steel',sets:1,air:40,base:90,fromT:75,toT:75,cover:'Open',solid:0,vd:2.5,der:100,start:0,energy:'Let-through I²t',i2t:327200,k:143}
const route={wire:'3/0',volts:480,amps:150,need:187.5,pf:.8,limit:2.5,start:0,ka:1,duration:.5,k:143,sections:'conduit 500 40 3 .079 .052'}
test('Schneider G53 | cable and bond thermal limits',()=>{
 for(const e of [327200,100000]){
  const t=quick('cable',e,143)['Thermal minimum mm²']
  near(t,quick('bond',e,143)['Thermal minimum mm²'])
  near(run('cable',{...feeder,i2t:e}).metrics['Thermal minimum mm²'],t)
  near(run('bond',{oc:200,actual:'6',energy:e,k:143}).metrics['Thermal min mm²'],t)
  if(e===327200)near(t,4,.0001)
  else ok(t<4)
 }
})
test('Snyder E426 | 150 A feeder, voltage drop and proportional equipment ground',()=>{
 const z=run('cable',feeder)
 ok.equal(z.metrics['Minimum screened size'],'4/0')
 for(const [wire,r,x,drop] of [['3/0',.079,.052,12.26],['4/0',.063,.051,10.52]]){
  const t=run('segments',{...route,wire,sections:'conduit 500 40 3 '+r+' '+x})
  near(z.rows.find(a=>a[0]===wire)[3]*4.8,drop,.0051)
  near(t.metrics['Run drop %']*4.8,drop,.0051)
  near(quick('segments',480,150,.8,r/2,x/2)['Approx. drop V'],drop,.0051)
  ok.equal(t.metrics.Review,wire==='3/0'?'HOLD':'Within inputs')
 }
 ok.equal(run('bond',{oc:200,increase:211600/167800,actual:'4'}).metrics['Screened size'],'4')
})
// Mike Holt EC&M. Inverse-time protection limit is supplied, not inferred.
// https://www.ecmweb.com/national-electrical-code/qa/article/21143458/code-qa-sizing-circuit-conductors-for-a-single-continuous-duty-motor
test('EC&M | 7.5 hp motor, FLC 22 A, 60 °C terminals',()=>{
 const b={rated:22,factor:1.25,amp:30,minTrip:1,maxTrip:60,marked:60,trip:60,system:230,device:240,duty:5,ir:10,sccr:10}
 const r=run('branch',b)
 near(r.metrics['Required A'],27.5)
 near(quick('branch',27.5,30)['Capacity margin A'],2.5)
 ok.equal(r.metrics.Limits,'Within inputs')
 ok.equal(run('branch',{...b,trip:70}).metrics.Limits,'HOLD')
 const c=run('cable',{...feeder,volts:230,amps:22,fromT:60,toT:60,feet:20,air:30})
 ok.equal(c.metrics['Worksheet size'],'10')
 near(c.rows.find(r=>r[0]==='10')[2],30)
})
// EC&M mixed THHN conductors. Equivalent circular ODs preserve listed area for the fill test.
// https://www.ecmweb.com/national-electrical-code/qa/article/20900934/code-qa-sizing-a-raceway
test('EC&M | mixed THHN in trade size 3 Schedule 40 PVC',()=>{
 const d=a=>25.4*Math.sqrt(4*a/Math.PI),id=d(2.907/.4)
 const groups=[[3,d(.7073)],[1,d(.3970)],[1,d(.0973)]]
 const area=2.6162*25.4**2
 near(groups.reduce((s,g)=>s+quick('raceway',...g)['Cable area mm²'],0),area)
 const r=run('raceway',{kind:'Conduit',fill:40,reserve:0,sizes:'60 '+id,bundle:groups.map(g=>g.join(' ')+' 0').join('\n')})
 near(r.metrics['Cable area mm²'],area);near(r.metrics['First candidate mm'],id)
 const s=run('supports',{application:'Conduit',idmm:id,groups:groups.map(g=>g.join(' ')+' 0 0 0').join('\n')})
 near(s.metrics['Actual %'],2.6162/2.907*40)
 ok.equal(s.metrics.Review,'Within inputs')
})
// OBO RKSM 60x300. Published 0.5 kN/m or about 50 kg/m. Use a unit span to check
// distributed load conversion only. Synthetic bundle and support geometry.
// https://www.obo-bettermann.com/en-xi/know-how/guide/kts-guide/system-selection
test('OBO | 50 kg/m applied to a one-metre tributary span',()=>{
 near(quick('supports',50,1)['Weight kN'],.5,.01)
 const z=run('supports',{application:'Tray',width:300,barrier:0,span:1,maxspan:1,limit:50,dead:0,point:.5,groups:'10 25 5 0 300'})
 near(z.metrics['Support kN'],.5,.01)
 ok.equal(z.metrics.Review,'Within inputs')
})
// IEEE 80-2000 Annex B.2, steps 5–7. Printed GPR uses the rounded 2.75 Ω.
// https://standards.ieee.org/ieee/80/225/
test('IEEE 80 B.2 | 70 m square grid with 20 rods',()=>{
 const z=run('ground',{mode:'Grid',rho:400,depth:.5,area:4900,length:1690,grid:1908})
 near(z.metrics['Estimated Ω'],2.75,.005)
 near(z.metrics['Ground rise V'],5247,9.54)
 near(quick('ground',1908,2.75)['Rise V'],5247)
})
// Mike Holt 2026 NEC vol 1, p.376, figure 310-44. This example ends at the insulation
// limit. Bifilar then enforces the entered 75 °C terminals as a separate constraint.
// https://www.mikeholt.com/instructor2/img/product/pdf/1769018196.pdf#page=16
test('Holt | independent 24 in raceway with five 3/0 THWN-2 copper conductors',()=>{
 const t=run('segments',{...route,sections:'nipple 2 30 5 .079 .052'})
 near(t.rows[0][6],1)
 near(t.rows[0][8],225)
 near(t.metrics['Total available A'],200)
 near(run('segments',{...route,sections:'conduit 2.1 30 5 .079 .052'}).metrics['Total available A'],180)
 ok.throws(()=>run('segments',{...route,sections:'nipple 2.1 30 5 .079 .052'}))
 ok.throws(()=>run('segments',{...route,sections:'nipple 2 30 5 .079 .052\nflex 2 30 5 .079 .052'}))
})
// Regression: same fixed phase size must use the same thermal area in both studies.
// This is an internal consistency check, not a separate external reference.
test('Boundary | AWG area and hold status agree across studies',()=>{
 const c=run('cable',feeder)
 for(const row of c.rows){
  const t=run('segments',{...route,wire:row[0],sections:'conduit 500 40 3 .079 .052'})
  near(t.metrics['Area mm²'],row[1])
 }
})
// ABB Cable Tray Technical Guide, p.44. Check published adjustment percentages at
// both ends of the size boundary. This is not an installation or cable listing check.
// https://library.e.abb.com/public/3d71fb96ede6403da4863aa740f133c8/Cable_Tray_Technical_Guide_2020_EN_web.pdf#page=44
test('ABB | single-core industrial tray cover and 500/600 kcmil boundary',()=>{
 for(const [size,open,solid] of [['1/0',.65,.60],['500',.65,.60],['600',.75,.70]]){
  for(const feet of [0,6,6.01]){
   const v=['','','',480,100,125,.9,'A','','',100,'1C Cu','Tray',1,30,90,75,75,feet?'Solid':'Open',feet,'None',3,size]
   near(C.calc(v).trayFactor,feet>6?solid:open)
  }
  const m=run('segments',{...route,wire:size,sections:'tray 100 30 3 .1 .04\ncovered 7 30 3 .1 .04\nflex 2 30 3 .1 .05'})
  near(m.rows[0][5],open);near(m.rows[1][5],solid);near(m.rows[2][5],1)
 }
})
test('Thermal boundary | 14 AWG must fail at 2.082 mm² across all screens',()=>{
 const i2t=(2.082*143)**2
 const phase=run('cable',{...feeder,amps:1,i2t}).rows.find(r=>r[0]==='14')
 ok.match(phase.at(-1),/Fault/)
 const section=run('segments',{...route,wire:'14',need:1,amps:1,ka:Math.sqrt(i2t)/1000,duration:1,sections:'conduit 10 30 3 3.1 .073'})
 ok.equal(section.metrics.Review,'HOLD')
 const pe=run('bond',{oc:15,actual:'14',energy:i2t,k:143})
 ok.equal(pe.metrics.Proposed,'HOLD');ok.equal(pe.metrics['Screened size'],'12')
})
if(failures)process.exitCode=1
