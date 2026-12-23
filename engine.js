// PF is positive, lagging or unity. All demand factors are applied once.
const serviceDefaults={C:1,I:.3,S:0,WR:.1}
function loadRow(x,v){
 return {rev:'',old:'',bus:'Unassigned',description:'',location:'',group:'N',type:'STATIC',
  su:1,wu:1,s:100,w:100,pf:1,service:'C',unit:'kW',voltage:v,phase:3,mpf:.9,eff:95,split:0,km:100,notes:'',...x}
}
function power(kw,kvar,voltage,phase=3){
 const kva=Math.hypot(kw,kvar)
 return {kw,kvar,kva,amps:voltage?kva*1000/voltage/Math.sqrt(phase):null}
}
function rowPower(r,factors=serviceDefaults){
 if(r.unit==='A'&&!r.voltage)throw Error('An ampere rating requires utilization voltage.')
 const fraction=r.split/100
 if(r.unit==='HP'&&fraction!==1)throw Error('HP is a shaft rating. Set motor share to 100%.')
 if(fraction>0&&!['HP','kW'].includes(r.unit))throw Error('For a motor, use HP or shaft kW. Electrical ratings in A, kVA and kvar currently require 0% motor share.')
 if(r.unit==='kvar'&&r.pf>=1)throw Error('A nonzero reactive rating requires a lagging static PF below 1.')
 const tan=pf=>Math.sqrt(1/(pf*pf)-1)
 const ratedShaft=r.kw*(r.unit==='HP'?(factors._workbook ? .746 : .74569987):1)*fraction
 const shaft=ratedShaft*r.km/100
 const motor=shaft/(r.eff/100)
 const stat=r.kw*(1-fraction)/(r.workbookEfficiency?r.eff/100:1)*({'kW':1,'HP':0,'kVA':r.pf,'A':Math.sqrt(r.phase)*r.voltage*r.pf/1000,'kvar':1/tan(r.pf)})[r.unit]
 const p=motor+stat,q=motor*tan(r.mpf)+stat*tan(r.pf)
 const md=factors[r.service]
 const scale=k=>power(p*k,q*k,r.voltage,r.phase)
 const fullMotor=ratedShaft/(r.eff/100)
 const installed=power(fullMotor+stat,fullMotor*tan(r.mpf)+stat*tan(r.pf),r.voltage,r.phase)
 const season=(k,duty)=>scale(md*k*duty/100)
 return {shaft,motor,stat,total:p,md,c:scale(1),installed,
  w:season(r.w,r.wu??1),s:season(r.s,r.su??1),
  wp:season(r.w,Number((r.wu??1)>0)),sp:season(r.s,Number((r.su??1)>0))}

}
function demand(loads,season,rating,limit,factors=serviceDefaults,voltage){
 let p=0,q=0
 for(const x of loads){
  const z=rowPower(loadRow(x,voltage),factors)[season]
  p+=z.kw;q+=z.kvar
 }
 const a=power(p,q,voltage)
 return {...a,pct:rating?a.kva/rating*100:null,spare:rating?rating-a.kva:null,margin:rating&&limit?rating*limit/100-a.kva:null}
}
if(typeof module!=='undefined')module.exports=Object.assign(demand,{rowPower,loadRow,power})
function registerRow(x,factors,i){
 return {...x,i,winter:x.w,summer:x.s,...rowPower(x,factors)}
}
if(typeof module!=='undefined')module.exports.registerRow=registerRow

// Independent entered-FLC screen. Keep project multipliers out of this check.
function feederCheck(rows,scope=null,factors={}){
 const errors=[],motors=[]
 let other=0
 for(const r of rows){
  const problem=message=>errors.push(r.tag+' · '+message)
  if(!r.bus)problem('Assign a supply')
  if(r.service==='WR'||r.type==='X'||r.type==='LUMPED'){problem('Special or lumped load requires review');continue}
  if(r.service==='S'){problem('Standby interlock and simultaneous operation require review');continue}
  if(/\b(VFD|ASD|VSD|DRIVE|INVERTER)\b/i.test([r.type,r.tag,r.description].join(' '))){problem('Drive input rating and configuration required · 430.122');continue}
  if(/\b(HVAC|WELDING|WELDER|COMPRESSOR|FIRE PUMP|UPS|XFMR|TRANSFORMER)\b/i.test([r.type,r.tag,r.description].join(' '))){problem('Special equipment requires its own rule review');continue}
  if(!r.voltage||![1,3].includes(+r.phase))problem('Requires voltage and phase')
  if(r.split===100){
   if(r.motorBasis!=='standard'||/\b(?:DESIGN\s+|NEMA\s+)(?:BE|CE)\b/i.test(r.description||''))problem('Confirm standard motor design · BE/CE and special cases need review')
   const lookup=typeof suggestedFLC==='function'?suggestedFLC(r):typeof require==='function'?require('./nec.js').suggestedFLC(r):null
   if(lookup&&r.flc&&Math.abs(r.flc-lookup)>0.00001)problem('Entered FLC differs from standard table reference '+lookup+' A')
   if(r.service!=='C'||r.type!=='MOTOR')problem('Check motor duty and classification')
   if(!(r.flc>0))problem('Enter verified motor FLC')
   else motors.push(r)
  }else if(r.split)problem('Separate motor and static portions')
  else if(!['STATIC','HEATER'].includes(r.type))problem('Confirm a general nonmotor load')
  else if(!['continuous','other'].includes(r.duration))problem('Set continuous or noncontinuous')
  else other+=(rowPower(r,factors).installed.amps||0)*(r.duration==='continuous'?1.25:1)
 }
 if(new Set(rows.map(r=>r.voltage)).size>1)errors.push('Mixed voltages')
 if(scope&&rows.some(r=>+r.voltage!==+scope.volts))errors.push('Different voltage bases')
 if(!scope&&new Set(rows.map(r=>r.bus)).size>1)errors.push('Separate supplies')
 if(scope&&/transformer|xfmr|ups|ats|inverter/i.test(scope.kind||''))errors.push('Special supply configuration requires review')
 if(new Set(rows.map(r=>+r.phase)).size>1||scope&&rows.some(r=>+r.phase!==+(scope.phases||3)))errors.push('Mixed phases require a phase assignment study')
 if(!rows.length)errors.push('No loads')
 if(!motors.length)errors.push('No qualifying motor · review nonmotor feeder rules separately')
 if(errors.length)return {errors}
 const largest=motors.reduce((a,b)=>a&&(a.flc>b.flc||a.flc===b.flc&&a.tag<b.tag)?a:b,null)
 const sum=motors.reduce((s,x)=>s+x.flc,0)
 return {errors,largest,sum,other,amps:sum+0.25*(largest?.flc||0)+other}
}
function scenarios(p,rows=p.loads){
 const totals={}
 for(const key of ['installed','c','s','sp','w','wp'])totals[key]=demand(rows,key,p.kva,p.limit,p.factors)
 const peak=['s','sp','w','wp'].reduce((a,b)=>totals[b].kva>totals[a].kva?b:a)
 const design=totals[peak].kva*(1+(p.growth||0)/100)*(1+(p.spare||0)/100)
 return {totals,peak,design}
}
if(typeof module!=='undefined')Object.assign(module.exports,{feederCheck,scenarios})
function calculatedPF(z){return z.kva?z.kw/z.kva:null}
if(typeof module!=='undefined')module.exports.calculatedPF=calculatedPF


