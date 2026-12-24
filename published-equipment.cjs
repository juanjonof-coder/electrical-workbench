// Run with "node published-equipment.cjs". Public worked examples and independent
// reductions of published ratings. QA-only fields outside each comparison are
// expressly illustrative. These checks are not a site acceptance test.
'use strict'
const assert=require('node:assert/strict'),A=require('./power-tools'),M=require('./modes')
const p={nodes:[],loads:[]}
const run=(id,input)=>A.run(id,p,input)
const quick=(id,...x)=>M.calculate(id,x)
let checks=0
const near=(n,expected,tolerance=1e-8)=>{
 assert(Number.isFinite(n)&&Math.abs(n-expected)<=tolerance,n+' outside '+expected+' ± '+tolerance)
 checks++
}
// Schneider FA101694. The three-phase printed example uses 1.732. Compare
// rounded currents with 0.5 / 0.05 A tolerances. The catalog choices are a subset.
// https://www.se.com/us/en/faqs/FA101694/
const transformer={growth:0,spare:0,cool:100,limit:100,tap:0,ratings:'25 50 75',loadBasis:'A + V',runningA:175}
for(const [ph,v,expected,rating,amps,tol] of [[1,240,42,50,208,.5],[3,208,63.05,75,208.2,.05]]){
 const z=run('transformer',{...transformer,ph,runningV:v,lv:v})
 near(z.metrics['Required kVA'],expected,.01)
 near(z.metrics['Candidate kVA'],rating)
 near(z.rows.find(a=>a[0]===rating)[4],amps,tol)
 near(quick('transformer',expected,100)['Minimum kVA'],expected)
}
// ABB Technical guide 7, Rev D, 3.3 and 3.4 (p 13), rounded torque and the
// inverse of the published efficiency calculation. Frequency and pole count
// complete the induction model and do not influence these two comparisons.
// https://library.e.abb.com/public/e555e5106a3c44e882f48b75a44f6807/Technical_guide_No_7_3AFE64362569_RevD_EN_lowres.pdf
const motor={shaft:37,volts:380,pf:.85,eff:93.1,hz:50,poles:4,rpm:1480,method:'Direct'}
near(run('motor',{...motor,shaft:15}).metrics['Rated N·m'],96.8,.05)
near(run('motor',motor).metrics['Estimated A'],71,.05)
near(quick('motor',37,380,.85,93.1)['Current A'],71,.05)
// ABB 4.1 (p 15). Invert its 65.7 N·m rounded total torque using a 100 N·m
// reference at 1,000 rpm. Compare only the 500–1,000 rpm segment to 10 s.
const accel=run('motor',{...motor,rpm:1000,shaft:10.471975512,j:3,curve:'0 65.7 50\n50 65.7 50\n100 65.7 50'})
near(accel.rows[2][5]-accel.rows[1][5],10,.01)
// Control Techniques application note CTAN177, p 2, power-based method.
// 50 hp at 746 W/hp and effective PF 1/1.06. Compare its printed 50.565 A.
// DUTY, lead and envelope settings are QA scaffolding, not vendor limits.
// https://scigate.com.sg/images/stories/scigate/products/control/Digitax%20ST/Digitax%20ST-%20B/Option%20Modules/Unidrive%20SP/CTAN177%20-%20The%20Input%20and%20Output%20Current%20and%20Power%20Required%20for%20an%20AC%20Drive.pdf
const drive={shaft:37.3,volts:460,pf:.88,eff:95,supply:480,deff:99,truepf:1/1.06,fla:57,der:100,output:60,input:60,maxV:480,overload:150,seconds:30,period:600,cycle:'600 100',length:10,allowed:50}
near(run('drive',drive).metrics['Est. input A'],50.565,.0005)
near(quick('drive',37.3/.95/.99,480,1/1.06)['Input A'],50.565,.0005)
// ABB guide above, example 8.1 (p 33). Reuse the calculated active power
// in the guide's transformer estimate with the 1.05 and 0.95 factors.
// Rectifier control angle factor 1 is specific to the guide's estimation method.
// It does not substitute for measured true power factor in line-current sizing.
const input=run('drive',{...drive,shaft:48,deff:98.5*.97}).metrics['Est. input kW']
near(run('transformer',{...transformer,ph:3,loadBasis:'kVA',kva:input*1.05,cool:95}).metrics['Required kVA'],58.4,.05)
// Cat 3516B, 50 Hz 400 V configuration at 0.8 PF, technical sheet pp 11–12.
// Compare nameplate kW, kVA and amperes. Verify a separate 30% dip starting limit
// boundary using illustrative start PF, not a simulated generator response.
// https://emc.cat.com/n/api/pubdirect?media_string_id=SS-11504423-18331799-075.pdf
const generator={pre:0,step:2000,pf:.8,start:2500,startpf:.8,rating:2500,engine:2000,der:100,maxStep:2000,maxStart:8269,units:1,limit:100}
near(run('generator',generator).metrics['Running kVA'],2500)
near(quick('generator',2000,.8)['Running kVA'],2500)
for(const start of [8269,8270]){
 const z=run('generator',{...generator,start,startpf:.2})
 near(z.metrics['Start total kVA'],start)
 near(z.metrics['Units incl. step limits'],start===8269?1:2)
}
near(quick('stages',400,2500)['Current A'],3608,.5)
// Cat LEXE22885, Table 2 and Figure 1. Separate 2500 kVA, 50 Hz, 78.1 L
// engine load sequence. Apply 0.8 PF and 400 V for this reduction. Compare
// published cumulative fractions, not a specific ISO performance class.
// https://emc.cat.com/n/api/pubdirect?media_string_id=LEXE22885-
const stage={rated:2500,engine:2000,step:2500,line:400,path:4000,bypass:4000,steps:'740 555 0 1\n520 390 0 1\n420 315 0 1\n320 240 0 1'}
const pickup=run('stages',stage)
pickup.rows.forEach((row,i)=>near(row[3]/2500,[.37,.63,.84,1][i]))
near(pickup.metrics['Peak A'],3608,.5)
assert.equal(pickup.metrics['Peak start kVA'],'Not evaluated')
assert.throws(()=>run('stages',{...stage,engine:2600}),/bank kW/)
// Schneider Electrical Installation Guide Fig L16. The example rounds the
// target to 0.93, then rounds its tabulated multiplier and final kvar.
// Absolute 1 kvar allowance covers table rounding, not a different PF target.
// https://www.electrical-installation.org/enwiki/How_to_determine_the_optimum_level_of_compensation%3F
const spectrum={kw:500,pf:.75,target:.93,volts:400,demand:1000,bank:244,available:30,harmonics:'1 962.25'}
near(run('spectrum',spectrum).metrics['Target kvar'],244,1)
near(quick('spectrum',500,.75,.93)['Compensation kvar'],244,1)
// Eaton CA009002EN p 3, on a 100 A rated base. The winding current is not
// the measured RMS current. ABB technical paper 1TQC194900E0001 p 2 defines
// the UL base. The rest of this example supplies a consistent illustrative load.
// https://www.eaton.com/content/dam/eaton/products/design-guides---consultant-audience/eaton-dtdt-specialty-design-guide-ca009002en.pdf
// https://library.e.abb.com/public/2295aa5d540245579548281bb4d8c77c/1.31GD_20230429_ABB_1TQC194900E0001_K-factor%20ELSB%20LVDTT%20Tech%20Paper.pdf
const currents={...spectrum,kw:46.765,demand:100,bank:20,harmonics:'1 90\n3 30\n5 20'}
const harmonic=run('spectrum',{...currents,ratedA:100})
near(harmonic.metrics['K factor'],2.62)
near(harmonic.rows.reduce((a,r)=>a+r[3],0),2.62)
near(harmonic.metrics['Harmonic loss factor'],262/94)
near(run('spectrum',currents).metrics['K factor'],262/94)
assert.throws(()=>run('spectrum',{...currents,ratedA:0}),/winding rated/)
// The linked transformer secondary must be on the same base as the spectrum.
const tx={id:'T',tag:'TX-1',kind:'Transformer',volts:400,phases:3,capacity:69.2820323}
const linked={...currents,references:[{type:'record',key:'T',fields:['ratedA']}]}
const fromTransformer=()=>A.run('spectrum',{...p,nodes:[tx]},linked)
near(fromTransformer().metrics['K factor'],2.62)
tx.capacity*=2
near(fromTransformer().metrics['K factor'],.655)
tx.volts=480
assert.throws(fromTransformer,/secondary voltage/)
// Udangudi UPS tender CE/416/UDANGUDI/UPSB/BSC pp 62–63. Independent DC
// current calculations use the procurement formula for rated 120 min duty.
// Product discharge curves and temperature correction were unspecified. Ah
// below is the constant-end-voltage budget, not a battery nameplate selection.
// Charger, capacity and ambient factors are QA-only inputs.
// https://cgispburg.gov.in/pdf/Tenderdocument-30-05-2023.pdf
const battery={eff:90,age:1,temp:1,reserve:10,charge:200,standing:0,hours:8,returnFactor:1.1,capacity:1500}
for(const [kva,cells,expected] of [[5,55,43.68],[75,180,200.20],[180,180,480.48]]){
 const kw=kva*.8,dc=1.85*cells
 const b={...battery,kw,kva,dc,dutyCycle:'120 '+kw+' .8 0'}
 const z=run('battery',b)
 near(z.metrics['Max DC A'],expected,.005)
 near(z.metrics['Raw Ah'],expected*2,.01)
 near(quick('battery',kw,90,dc)['DC current A'],expected,.005)
 assert.throws(()=>run('battery',{...b,kw:kva+1}),/UPS kW/)
}
console.log(checks+' published-example and derived comparisons passed across seven full and seven quick studies')
