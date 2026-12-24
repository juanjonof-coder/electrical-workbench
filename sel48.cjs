'use strict'
const S=require('./sel48.js'), assert=require('node:assert/strict')
let tests=0,evaluations=0
function test(name,f){try{f();tests++}catch(e){e.message=name+' · '+e.message;throw e}}
function close(actual,want){assert.ok(Number.isFinite(actual)&&Math.abs(actual-want)<1e-10*Math.max(1,Math.abs(want)),actual+' != '+want)}
function hold(p,why){assert.equal(p.ok,false);assert.equal(p.early,null);assert.equal(p.clear,null);assert.match(p.reason,why)}
const x=S.demo, P=(settings,amps)=>{evaluations++;return S.point({...x,...settings},amps)}
// Case 1. SEL 6110, p. 9. Compare the published ideal results to the
// precision of the source. The primary ratio and trip chain are illustrative.
for(const [m,t] of [[2,6.53],[5,1.21],[8,.74]])test('SEL 6110 U3 ×'+m,()=>{
 const p=P(x,m*60)
 assert.equal(p.ok,true);assert.equal(p.mult,m);assert.equal(+p.nominal.toFixed(2),t)
})
// Case 2. SEL 135603, Table IV. Reuse the paper's pickup settings, not
// the system fault levels. Assume 100:1, 5 A, 60 Hz, 50 ms breaker time.
const data=[
 ['B1/B2','Phase',500,.6,2900],['R2/R3','Phase',300,.9,1120],['R4','Phase',250,.5,900],
 ['B1/B2','Residual',250,1.2,1900],['R2/R3','Residual',200,.8,830],['R4','Residual',175,.5,550]
]
const cases=data.map(([device,selSignal,pu,selDial,ip])=>({...x,selSignal,selRatio:100,selPickup:pu/100,selDial,selInstant:ip/100}))
for(const [k,[device,signal,pu,dial,ip]] of data.entries())test('Table IV '+device+' '+signal,()=>{
 const z=cases[k],suffix=signal==='Phase'?'P':'G',s=S.compile(z)
 const possible=ip*95/100-10,certain=ip*105/100+10
 close(s.near(s.min50),possible);close(s.far(s.max50),certain)
 const t=I=>dial*(.0963+3.88/((I/pu)**2-1))
 let prev
 for(let I=2*pu;I<=Math.max(1000,Math.ceil(1.2*ip));I++){
  const p=P(z,I)
  assert.equal(p.ok,true);close(p.nominal,t(I))
  close(p.early,I>=possible?0:Math.max(0,.96*t(I)-.025))
  assert.equal(p.earlyElement,(I>=possible?'50':'51')+suffix)
  close(p.late,I>certain?Math.min(1.04*t(I)+.033,2/60+.008):1.04*t(I)+.033)
  close(p.clear,p.late+.05);assert.equal(p.element,(I>certain?'50':'51')+suffix)
  if(prev){assert.ok(p.early<=prev.early&&p.clear<=prev.clear)}
  prev=p
 }
 assert.match(P(z,certain).reason,/uncertain/)
})
const r4=cases[2],r2=cases[1]
test('R4 and R2/R3 comparison, every ampere',()=>{
 let min=Infinity
 for(let I=625;I<=1000;I++)min=Math.min(min,P(r2,I).early-P(r4,I).clear)
 close(min,.4252343730178522-.28151189064477206)
})
// Direct expressions from SEL-751 Tables 4.20–4.22, evaluated independently
// with ordinary powers and a common setting valid in all three curve families.
const laws={
 U1:m=>.0226+.0104/(m**.02-1),U2:m=>.18+5.95/(m*m-1),U3:m=>.0963+3.88/(m*m-1),
 U4:m=>.0352+5.67/(m*m-1),U5:m=>.00262+.00342/(m**.02-1),
 C1:m=>.14/(m**.02-1),C2:m=>13.5/(m-1),C3:m=>80/(m*m-1),C4:m=>120/(m-1),C5:m=>.05/(m**.04-1),
 E1:m=>.114+.0515/(m**.02-1),E2:m=>.491+19.61/(m*m-1),E3:m=>.1217+28.2/(m*m-1)
}
for(const [selCurve,f] of Object.entries(laws))test('SEL-751 '+selCurve,()=>{
 for(const selHz of [50,60])for(const selNom of [1,5])for(const selOutput of ['Fast hybrid','Standard'])for(const m of [2,2.25,6,15,29.99,30]){
  const z={selHz,selNom,selOutput,selCurve,selDial:1.12,selBreaker:.072,selExtra:.013}
  const p=P(z,m*60),t=1.12*f(m)
  assert.equal(p.ok,true);close(p.nominal,t)
  close(p.early,Math.max(0,.96*t-1.5/selHz))
  close(p.clear,1.04*t+1.5/selHz+(selOutput==='Standard'?.008:.00005)+.085)
 }
})
test('CT envelope and minimum response',()=>{
 const setting={...r4,selError:5,selFloor:3},p=P(setting,720)
 close(p.early,.96*P(r4,720*1.05+3).nominal-.025)
 close(p.clear,1.04*P(r4,720*.95-3).nominal+.083)
 assert.equal(P(setting,810).early,0)
 assert.equal(P(setting,1000).element,'51P')
 assert.equal(P(setting,1010).element,'50P')
 hold(P(setting,520),/accuracy/)
})
const just50={...r4,selCurve:'Off',selDelay:.13,selSignal:'Neutral'}
test('50N delay and closing path',()=>{
 hold(P(just50,800),/No pickup/);hold(P(just50,955),/unconfirmed/)
 const p=P(just50,955.01)
 assert.equal(p.element,'50N');assert.equal(p.earlyElement,'50N');assert.equal(p.nominal,null)
 close(p.early,.13*.995-.25/60);close(p.clear,.13*1.005+2/60+.008+.05)
 close(P({...just50,selOutput:'Fast hybrid',selHz:50},960).clear,.13*1.005+2/50+.05)
 assert.equal(S.phase(just50),false);assert.equal(S.phase(r4),true)
})
test('linear range, CT ratio and CT proof',()=>{
 hold(P({...r4,selNom:1},1920.01),/linear/)
 assert.ok(P({...r4,selNom:1},1920).ok)
 hold(P(r4,9600.01),/linear/);assert.ok(P(r4,9600).ok)
 hold(P({selMax:999},1000),/CT range/)
 hold(P({selProof:'Unconfirmed'},300),/Confirm/)
 hold(P({selLoad:45},300),/pickup/)
 hold(P({selLoad:1900},300),/continuous/)
 assert.ok(P({selRatio:5000},5000).ok)
})
test('51 timing edges and crossing above 30 multiples',()=>{
 hold(P(x,119.99),/accuracy/);hold(P(x,1800.01),/accuracy/)
 assert.ok(P(x,1800).ok);assert.ok(P(r4,7500.01).ok)
 hold(P({...r4,selDelay:.2},7501),/continuous/)
 hold(P({...r4,selInstant:80},9000),/continuous/)
 hold(P({...r4,selInstant:1},400),/below/)
 hold(P({selCurve:'C3',selDial:.01,selPickup:.49},300),/IEC/)
 assert.ok(P({selCurve:'C3',selDial:.01,selPickup:.50},300).ok)
})
test('study formatting and partial results',()=>{
 assert.ok(S.show('selDial',r4));assert.ok(!S.show('selDial',just50))
 const s=S.study({...r4,selFaults:'450\r\n6.25e2\r\n1000\r\n'})
 assert.equal(s.metrics.Review,'HOLD');assert.equal(s.metrics['Held rows'],1)
 assert.equal(s.rows[0][6],null);close(s.rows[1][6],.5173807619047619)
 close(s.metrics['Possible 50 from A'],845);close(s.metrics['Certain 50 above A'],955)
 assert.match(S.study(cases[3]).notes[1],/spill/)
 assert.match(S.study(just50).notes[1],/neutral/)
 assert.match(S.study({...r2,evidence:''}).notes.at(-1),/Record/)
})
for(const [k,v] of Object.entries({relayMode:'generic',selNom:.2,selOutput:'unknown',selRatio:100.1,selBreaker:0,selExtra:-1,selHz:55,selDial:15.01,selPickup:24.01,selDelay:.001,selInstant:100.01,selLoad:' ',selMax:NaN,selSignal:'Q',selCurve:'__proto__',selError:100,selFloor:-1,references:['x']}))
 test('reject '+k,()=>assert.throws(()=>P({...r4,[k]:v},625)))
test('reject disabled, malformed or unsupported settings',()=>{
 for(const fields of [{selCurve:'Off'},{selDelay:.1},{selCurve:'C2',selDial:1.51},{selNom:1,selPickup:4.81},{selNom:1,selInstant:20.01},{selDial:.49},{selPickup:.251},{selRatio:5001}])assert.throws(()=>P(fields,625))
 for(const raw of ['1,000','1\n\n2','3 0','4\n-2','0','1e999','','1\n'.repeat(301)])assert.throws(()=>S.study({...r4,selFaults:raw}))
})
console.log('SEL-751 · '+tests+' tests passed · '+evaluations+' relay evaluations')
