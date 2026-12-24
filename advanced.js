// Supplemental Bifilar studies. Model inputs stay in the local study case.
function advancedStudies(C,D,base){
'use strict'
const S=typeof module==='undefined'?Sel48:require('./sel48.js')
const DV=typeof module==='undefined'?Device48:require('./device48.js')
const P=typeof module==='undefined'?Protection48:require('./protection48.js')
const forms={},math={},show={},sections={}
const check=(v,msg)=>{if(!v)throw Error(msg)}
const filled=v=>v!=null&&String(v).trim()!==''
const num=(v,k,min=1e-12,max=1e12)=>{
 check(['string','number'].includes(typeof v)&&filled(v)&&Number.isFinite(+v)&&+v>=min&&+v<=max,'Check '+k+' ('+(min===1e-12?'positive':'≥ '+min)+(max<1e12?' to '+max:'')+').')
 return +v
}
const exact=(v,k,a,b)=>{const n=num(v,k,a,b);check(Number.isInteger(n),'Use whole numbers for '+k+'.');return n}
const lines=(s,n,label,min=0)=>{
 const rows=String(s||'').trim().split(/\r?\n/)
 check(filled(s)&&rows.length<=300,'Enter 1–300 rows for '+label+'.')
 return rows.map((s,i)=>{
  const a=s.trim().split(/\s+/)
  check(a.length===n,label+' row '+(i+1)+' needs '+n+' values separated by spaces.')
  return a.map(v=>num(v,label+' row '+(i+1),min))
 })
}
const result=(metrics,columns=[],rows=[],notes=[],extra={})=>{
 check([...Object.values(metrics),...rows.flat()].every(x=>typeof x!=='number'||Number.isFinite(x)),'Outside numerical range.')
 return {metrics,columns,rows,notes:notes.filter(Boolean),...extra}
}
const status=b=>b?'Within inputs':'HOLD'
const sel=(k,label,list)=>[k,label,list[0],list]
const txt=(k,label)=>[k,label,'','text'],list=(k,label)=>[k,label,'','lines']
function add(id,title,intro,defs,example,basis,fn,groups={},visible=()=>true){
 const ref=txt('evidence','Source, equipment tag, operating case and revision')
 forms[id]=[title,intro,[...defs,ref],example,basis]
 sections[id]=groups;show[id]=visible
 math[id]=(p,x)=>{
  const z=fn(x,p)
  if(!filled(x.evidence))z.notes.push('Record the source and revision before relying on this case.')
  return z
 }
}
const sqrt=Math.sqrt,pi=Math.PI,rt=sqrt(3),sq=a=>a*a
// Primary current in A and seconds. The interpolation is defined only on the entered domain.
function curve(raw,name){
 const a=lines(raw,2,name,1e-12)
 check(a.length>1,'At least two points required for '+name+'.')
 a.forEach(([i,t],j)=>{if(j)check(i>a[j-1][0]&&t<=a[j-1][1],name+' needs increasing current and non-increasing time. Split vertical transitions into separate cases.')})
 return a
}
function at(a,i){
 check(i>=a[0][0]*(1-1e-12)&&i<=a.at(-1)[0]*(1+1e-12),'Time curve does not cover '+i.toFixed(2)+' A. No extrapolation.')
 const j=Math.max(1,a.findIndex(t=>t[0]>=Math.min(i,a.at(-1)[0])))
 const [u,t]=a[j-1],[v,s]=a[j]
 return t*(i/u)**(Math.log(s/t)/Math.log(v/u))
}
const lower='200 10\n500 1.2\n1200 .24\n3000 .07\n20000 .035'
const upper='100 50\n600 4\n1500 .8\n5000 .37\n20000 .28'
// SEL RTAC PowerSystemProtection, date code 20180920, Tables 1–2, p. 9.
// https://cdn.selinc.com/assets/Literature/Miscellaneous/RTAC%20Library%20Extension%20Manuals/PowerSystemProtection.pdf?v=20181019-202244#page=9
// Schneider Sepam series 20, PCRED301005EN, Phase overcurrent and Tripping curves.
// https://download.se.com/files?p_Doc_Ref=PCRED301005EN&p_File_Name=PCRED301005EN_14.pdf&p_enDocType=User+guide#page=78
// [A,B,p] for TD (A/(M^p-1)+B). Sepam type 1.2 is normalized to T at 10 Is.
const curves={
 'SEL U3':[3.88,.0963,2],'SEL U1':[.0104,.0226,.02],'SEL U2':[5.95,.180,2],
 'SEL U4':[5.67,.0352,2],'SEL U5':[.00342,.00262,.02],
 'SEL C1':[.14,0,.02],'SEL C2':[13.5,0,1],'SEL C3':[80,0,2],'SEL C4':[120,0,1],'SEL C5':[.05,0,.04],
 'Sepam 20 SIT':[10**.02-1,0,.02],'Sepam 20 VIT':[9,0,1],'Sepam 20 EIT':[99,0,2],
 'IEC standard':[.14,0,.02],'IEC very':[13.5,0,1],'IEC extreme':[80,0,2],
 'IEEE moderate':[.0515,.114,.02],'IEEE very':[19.61,.491,2],'IEEE extreme':[28.2,.1217,2]
}
const laws=Object.keys(curves),sepam=v=>String(v).startsWith('Sepam 20 ')
function lawNotes(...names){
 return [names.some(v=>v.startsWith('SEL '))&&'SEL RTAC PowerSystemProtection, 20180920, p. 9, Tables 1–2. Confirm the selected law and dial range on your relay.',
 names.some(sepam)&&'Schneider Sepam series 20, PCRED301005EN, type 1.2 phase IDMT. T in seconds at 10 Is. Timing flattens at the lower of 20 Is and 40 In. Verify setting resolution and tolerances.']
}
function inverse(law,pickup,dial,rated,ratio=1,factor=1){
 check(laws.includes(law),'Select the inverse law.')
 const [a,b,p]=curves[law],ref=pickup/ratio
 let cap=Infinity
 if(sepam(law)){
  const In=num(rated,'Sepam CT primary rating In')
  check(pickup/In>=.1-1e-12&&pickup/In<=2.4+1e-12,'Sepam 20 requires Is between 0.1 and 2.4 times In.')
  check(dial>=.1&&dial<=12.5,'Enter Sepam T at 10 Is in seconds (0.1–12.5).')
  cap=Math.min(20*pickup,40*In)/ratio
 }
 const active=i=>sepam(law)?i>=1.2*ref:i>ref
 const time=i=>active(i)?factor*dial*(a/Math.expm1(p*Math.log(Math.min(i,cap)/ref))+b):Infinity
 const half=i=>p*Math.log(i/ref)/2
 return {active,cap,time,
  logSlope:i=>Math.log(factor*dial*a*p)-2*Math.log(2*Math.sinh(half(i))),
  curvature:i=>p/Math.tanh(half(i))}
}
// dT/d(log I) = -TD A p / (4 sinh²(p log M / 2)). Compare slope
// magnitudes for the two relays up to the first plateau. The derivative
// of their log ratio can cross zero only once: at every zero its derivative
// has sign p_up²-p_down². Equal powers give a monotone or constant ratio.
function pairPoints(d,u,l,h){
 const end=Math.min(d.cap,u.cap,h),points=new Set([l,h])
 for(const i of [d.cap,u.cap])if(i>l&&i<h)points.add(i)
 const root=(a,b,f)=>{
  const va=f(a),vb=f(b)
  if(!(va*vb<0))return
  for(let j=0;j<62;j++){
   const c=Math.sqrt(a*b),v=f(c)
   if(!v||a===c||b===c)return c
   if(v*va<0)b=c
   else a=c
  }
  return Math.sqrt(a*b)
 }
 if(end>l){
  const mid=root(l,end,i=>u.curvature(i)-d.curvature(i))
  const split=mid?[l,mid,end]:[l,end]
  if(mid)points.add(mid)
  for(let j=1;j<split.length;j++){
   const x=root(split[j-1],split[j],i=>d.logSlope(i)-u.logSlope(i))
   if(x)points.add(x)
  }
 }
 // Extra samples for the log-log plot, independent of the extrema search.
 for(let j=1;j<32;j++)points.add(l*(h/l)**(j/32))
 return [...points].sort((a,b)=>a-b)
}
function relayPair(x,l,h,m,r){
 check(!x.references?.some(b=>b.curveCase||b.fields?.some(k=>['up','down'].includes(k))),'Unlink manual curves before comparing relay settings.')
 const br=num(x.downOpen,'downstream trip path and breaker time')
 const d=inverse(x.downLaw,num(x.downPickup,'downstream pickup'),num(x.downDial,'downstream dial'),x.downIn,1,1+num(x.downTol,'downstream added time %',0)/100)
 const u=inverse(x.upLaw,num(x.upPickup,'upstream pickup'),num(x.upDial,'upstream dial'),x.upIn,r,1-num(x.upTol,'upstream deduction %',0,99.999)/100)
 check(d.active(l)&&u.active(l),'Both 51 elements must operate at minimum through current. Check pickups, ratio and fault range. Sepam type 1.2 starts at 1.2 Is.')
 const rows=pairPoints(d,u,l,h).map(i=>{
  const s=d.time(i)+br,t=u.time(i),delta=t-s
  return [i,i*r,s,t,delta,delta>0&&delta+1e-12>=m?'Screen only':'HOLD']
 })
 const w=rows.reduce((a,b)=>a[4]<=b[4]?a:b)
 return result({'Interval review':w[5],'Minimum interval s':w[4],'At downstream A':w[0],'Reserve s':w[4]-m},
 ['Through A','Upstream A','Clears s','Operates s','Interval s','Review'],rows,
 [(x.downName||'Downstream')+' ('+x.downLaw+') → '+(x.upName||'Upstream')+' ('+x.upLaw+'). Fully reset 51 elements only. Time adjustments apply to relay time before downstream breaker delay.',
  'Verify actual device bands, CT errors, minimum operating time, instantaneous elements and logic. Use verified total clearing envelopes for damage or arc flash studies.',...lawNotes(x.downLaw,x.upLaw)],
 {plot:[rows.map(q=>[q[0],q[2]]),rows.map(q=>[q[0],q[3]]),l,h,w,'51 clearing','51 operating']})
}
const pairFields=[sel('downLaw','Downstream curve',laws),['downPickup','51 pickup · primary A'],['downDial','Dial or Sepam T at 10 Is (s)'],['downIn','Sepam In · CT primary A'],['downTol','Add to relay time (%)',0],['downOpen','Trip path + breaker (s)'],
 sel('upLaw','Upstream curve',laws),['upPickup','51 pickup · primary A'],['upDial','Dial or Sepam T at 10 Is (s)'],['upIn','Sepam In · CT primary A'],['upTol','Deduct from relay time (%)',0]]
// Schneider Electric 48049-137-05, long-time protection. Use only published
// current multiples. Preserve nonlinear limits and special minimum delays.
// https://productinfo.se.com/micrologic_literature/48049-137-05-micrologic-5.0p-and-6.0p-electronic-trip-units-instruction-bulletin/English/48049-137-05-Eng%20%28bookmap%29_0000407232.xml/%24/Long-TimeProtection-BA615E23
const longDelay={
 'Standard I²t':[[12.5,25,50,100,200,300,400,500,600],
      [.5,1,2,4,8,12,16,20,24],
      [.34,.69,1.38,2.7,5.5,8.3,11,13.8,16.6]],
 DT:[[0.52,1,2,4,8,12,16,20,24],
      [0.52,1,2,4,8,12,16,20,24],
      [0.52,1,2,4,8,12,16,16.6,16.6],
      [0.52,1,2,4,8,12,16,16.6,16.6]],
 SIT:[[1.9,3.8,7.6,15.2,30.4,45.5,60.7,75.8,91],
      [0.7,1,2,4,8,12,16,20,24],
      [0.7,0.88,1.77,3.54,7.08,10.6,14.16,17.7,21.2],
      [0.7,0.8,1.43,2.86,5.73,8.59,11.46,14.33,17.19]],
 VIT:[[1.9,7.2,14.4,28.8,57.7,86.5,115.4,144.2,173.1],
      [0.7,1,2,4,8,12,16,20,24],
      [0.7,0.81,1.63,3.26,6.52,9.8,13.1,16.34,19.61],
      [0.7,0.75,1.14,2.28,4.57,6.86,9.13,11.42,13.7]],
 EIT:[[12.5,25,50,100,200,300,400,500,600],
      [0.7,1,2,4,8,12,16,20,24],
      [0.7,0.69,1.38,2.7,5.5,8.3,11,13.8,16.6],
      [0.7,0.7,0.7,1.41,2.82,4.24,5.45,7.06,8.48]],
 HVF:[[164.5,329,658,1316,2632,3950,5265,6581,7900],
      [0.7,1,2,4,8,12,16,20,24],
      [0.7,0.7,1.1,1.42,3.85,5.78,7.71,9.64,11.57],
      [0.7,0.7,0.7,0.7,1.02,1.53,2.04,2.56,3.07]]
}
const ml='MicroLogic 5.0P / 6.0P',et='Eaton LGS + QBHW'
const mlFields=[sel('mlCurve','Long-time curve',Object.keys(longDelay)),['mlSensor','Sensor In (A)'],['mlPickup','Ir / In · 0.4 to 1.0'],
 sel('mlDelay','Delay at 6 Ir (s)',['Select setting','Minimum','1','2','4','8','12','16','20','24']),
 sel('mlShort','tsd = 0.4 off?',['Check setting','Yes','No'])]
const etFields=[['lineFault','LGS340032GC · available kA'],['branchFault','QBHW2035 · available kA']]
function mlPoints(x){
 const curve=x.mlCurve,tab=longDelay[curve]
 check(Object.hasOwn(longDelay,curve),'Select a published curve.')
 const standard=curve==='Standard I²t',j=mlFields[3][3].indexOf(String(x.mlDelay))-1
 check(j>=0,'Choose the delay at 6 Ir. Minimum selects the leftmost published setting.')
 const ir=num(x.mlSensor,'sensor A')*num(x.mlPickup,'Ir / In',.4,1)
 if(standard&&!j)check(['Yes','No'].includes(x.mlShort),'Confirm the short-time setting for the minimum I²t delay.')
 const rows=tab.map((row,i)=>{
  const multiple=[1.5,6,7.2,10][i]
  const t=standard&&!j&&i===2&&x.mlShort==='Yes'?.5:row[j]
  let minus=!i&&!standard&&curve!=='DT'?30:20
  if(!j&&i===3&&['SIT','VIT'].includes(curve))minus=60
  if(['EIT','HVF'].includes(curve)){
   if(!j&&i===1)minus=40
   if(!j&&i>=2)minus=60
   if(curve==='EIT'&&i===3&&[1,2].includes(j))minus=40
   if(curve==='HVF'&&i===2&&[1,2].includes(j))minus=40
   if(curve==='HVF'&&i===3&&[1,2,3].includes(j))minus=j===1?60:40
  }
  return [multiple,ir*multiple,t*(1-minus/100),t,minus]
 })
 return result({'Element':'Long time only','Ir A':ir,'Lower pickup A':ir*1.05,'Upper pickup A':ir*1.2,'Delay at 6 Ir s':tab[1][j]},
  ['× Ir','Primary A','Earliest s','Latest s','Negative tolerance %'],rows,
  ['Schneider Electric 48049-137-05 · '+ml+' · '+curve+'. Verify the actual sensor, rating plug and available dial positions.',
   'Tabulated points with reset thermal memory. Short-time or instantaneous pickup may override this element. Excludes interruption time. Do not use these points as total clearing times.'])
}
// Eaton IA01200002E, p. 5, Table 2. Specific 208Y/120 V worked pair.
// LGS340032GC (400 A sensor at C) and QBHW2035 are matching product selections.
function eatonPair(x){
 const line=num(x.lineFault,'line fault kA'),branch=num(x.branchFault,'branch fault kA')
 check(branch<=line,'This radial example excludes downstream fault sources. Review both fault levels.')
 const rows=[['LGS at 225 A · interrupting',line,85],['QBHW 35 A · interrupting',branch,22],['Table 2 · selectivity',branch,14.4]].map(([k,a,b])=>[k,a,b,b-a,status(a<=b)])
 return result({'System':'208Y/120 V only','Table review':rows.every(r=>r[3]>=0)?'Screen only':'HOLD','Selectivity margin kA':14.4-branch},
  ['Limit','Available kA','Limit kA','Margin kA','Review'],rows,
  ['Eaton IA01200002E · Example 1. Compare RMS symmetrical duty with the 400 A LG electronic frame set to 225 A and two-pole 35 A QBHW. Eaton uses the next 40 A row for this branch.',
   'Use only on the stated grounded wye system. Review low-current magnetic and short-delay coordination separately. Verify exact devices, settings, voltage and individual interrupting ratings. No series rating inferred.'])
}
add('coord','Protection coordination','Compare relay settings and clearing envelopes or check published breaker limits.',
 [sel('coordMode','Comparison',['Manual envelopes','Relay pair',P.mode,DV.mode,ml,et]),...DV.fields,...P.pairFields,...mlFields,...etFields,txt('downName','Downstream device'),txt('upName','Upstream device'),['lo','Minimum through A'],['hi','Maximum through A'],['margin','Required interval s'],['scale','Upstream A per downstream A',1],...pairFields,list('down','Downstream max · A and total s'),list('up','Upstream min · A and operate s')],
 {...DV.example,selDuty:P.demoPair.selDuty,mlSensor:400,mlPickup:.8,mlDelay:'4',lineFault:67,branchFault:10.968,downName:'Feeder',upName:'Main',lo:250,hi:15000,margin:.2,down:lower,up:upper,downPickup:100,downIn:100,downDial:1,downOpen:.066,upPickup:200,upIn:200,upDial:4,downTol:5,upTol:5},
 'Relay pair uses primary amperes, a fixed current ratio and fully reset inverse laws. Enter SEL dial, IEC multiplier or Sepam T in seconds at 10 Is. Set both time adjustments to zero for nominal comparison. Manual envelopes use one current and time per row. Include tolerances, CT and breaker delays. Split changes of slope at each knee. Log–log interpolation tests all breakpoints and internal extrema. Current-limiting performance, simultaneous sources, transfer logic and instantaneous overlap need manufacturer data.',
 (x,p)=>{
 if(x.coordMode===DV.mode){
  check(!x.references?.length,'Unlink previous device references first.')
  return DV.run(x,p)
 }
 if(x.coordMode===P.mode)return P.pair(x,p)
 if(x.coordMode===ml)return mlPoints(x)
 if(x.coordMode===et)return eatonPair(x)
 const l=num(x.lo,'minimum'),h=num(x.hi,'maximum'),m=num(x.margin,'interval',0),r=num(x.scale,'ratio')
 check(h>l,'Maximum through current must exceed minimum.')
 if(x.coordMode==='Relay pair')return relayPair(x,l,h,m,r)
 check(!x.coordMode||x.coordMode==='Manual envelopes','Select the coordination method.')
 const a=curve(x.down,'downstream'),b=curve(x.up,'upstream').map(([i,t])=>[i/r,t])
 const k=[...new Set([l,h,...a.map(t=>t[0]),...b.map(t=>t[0])].filter(i=>i>=l&&i<=h))].sort((u,v)=>u-v)
 const all=k.slice()
 for(let j=1;j<k.length;j++){
  const u=k[j-1],v=k[j],s=at(a,u),t=at(b,u)
  const f=Math.log(at(a,v)/s)/Math.log(v/u),g=Math.log(at(b,v)/t)/Math.log(v/u)
  if(f*g>0&&f!==g){const y=u*(f*s/(g*t))**(1/(g-f));if(y>u&&y<v)all.push(y)}
 }
 const rows=all.sort((a,b)=>a-b).map(i=>{
  const s=at(a,i),t=at(b,i),d=t-s
  return [i,i*r,s,t,d,status(d+1e-12>=m&&d>0)]
 })
 const w=rows.reduce((a,b)=>a[4]<b[4]?a:b)
 return result({'Interval review':w[5],'Minimum interval s':w[4],'At downstream A':w[0],'Reserve s':w[4]-m},['Through A','Upstream A','Clears s','Operates s','Interval s','Review'],rows,
 [(x.downName||'Downstream')+' → '+(x.upName||'Upstream')+'. Envelope comparison only. Verify selectivity tables and high-current limits separately.'],{plot:[a,b,l,h,w]})
},{lineFault:'208Y/120 V · 225 A LG electronic → 35 A QBHW · RMS symmetrical',mlCurve:'Schneider Electric · published long-time points',downLaw:'Downstream · clearing',upLaw:'Upstream · operation'},(k,x)=>{
 if(k==='coordMode'||k==='evidence')return true
 if(x.coordMode===DV.mode||DV.fields.some(f=>f[0]===k))return x.coordMode===DV.mode&&DV.show(k,x)
 if(x.coordMode===P.mode||P.pairFields.some(f=>f[0]===k))return x.coordMode===P.mode&&P.showPair(k,x)
 if(k==='mlShort')return x.coordMode===ml&&x.mlCurve==='Standard I²t'&&x.mlDelay==='Minimum'
 if(mlFields.some(f=>f[0]===k))return x.coordMode===ml
 if(etFields.some(f=>f[0]===k))return x.coordMode===et
 if([ml,et].includes(x.coordMode))return false
 const pair=x.coordMode==='Relay pair'
 if(k==='up'||k==='down')return !pair
 if(k==='downIn'||k==='upIn')return pair&&sepam(x[k.slice(0,-2)+'Law'])
 return pair||!pairFields.some(f=>f[0]===k)
})
add('relay','Relay & CT check','Convert relay pickups to primary amps and calculate 50/51 operation and clearing times.',
 [sel('relayMode','Relay model',['Generic',P.relayMode]),...S.fields,sel('law','Inverse curve',laws),['sepamIn','Sepam In · CT primary A'],['ctr','CT ratio primary ÷ secondary'],['pickup','51 pickup secondary A'],['dial','Dial, multiplier or Sepam T at 10 Is (s)'],['delay','51 adder s',0],['floor','51 minimum s',0],['instant','50 pickup secondary A · optional'],['definite','50 delay s',0],['open','Trip path + breaker s'],['loadA','Maximum load primary A'],['burden','Loop burden Ω incl. CT'],['limitV','Available CT excitation V'],list('faults','Primary fault A · one per line')],
 {ctr:120,sepamIn:600,pickup:4,dial:1,instant:80,definite:.04,open:.066,loadA:385,burden:.65,limitV:100,faults:'1200\n3500\n12500'},
 '51 time = dial × [A / (M^p − 1) + B], with M = current / pickup. Add the entered constant after the minimum. Earliest of 50 and 51 plus output and interruption time. CT voltage is a steady-state burden screen only. Separately verify transient saturation, allowable curve range, relay firmware, logic, wiring and tolerances.',
 (x,p)=>{
 if(x.relayMode===P.relayMode)return S.study(P.relayInputs(p,x))
 check(!x.relayMode||x.relayMode==='Generic','Select the relay model.')
 const r=num(x.ctr,'CT ratio'),i=r*num(x.pickup,'51 pickup'),td=num(x.dial,'time dial'),ins=filled(x.instant)?r*num(x.instant,'50 pickup'):Infinity
 const device=inverse(x.law,i,td,x.sepamIn)
 const br=num(x.open,'trip and breaker time'),load=num(x.loadA,'maximum load',0)
 const burden=num(x.burden,'burden'),cap=num(x.limitV,'excitation voltage'),delay=num(x.delay,'adder',0),floor=num(x.floor,'minimum',0),d=num(x.definite,'50 delay',0)
 check(!filled(x.instant)||ins>i,'Check instantaneous versus inverse pickup.')
 const rows=lines(x.faults,1,'primary A',1e-9).map(([f])=>{
  const M=f/i,v=f*burden/r
  const t=Math.max(floor,device.time(f))+delay
  const z=f>=ins?d:Infinity,s=Math.min(t,z)
  return [f,f/r,M,v,t===Infinity?null:t,z===Infinity?null:z,s===Infinity?null:s+br,s===Infinity?'No pickup':v>cap?'CT burden':z<=t?'50':'51']
 })
 return result({'Review':status(load<Math.min(ins,i)&&rows.every(q=>q[6]!=null&&q[3]<=cap)),'51 primary A':i,'50 primary A':ins===Infinity?'Off':ins,'Load / 51 %':100*load/i},['Fault A','CT A','51 ×','CT V','51 s','50 s','Clear s','Governs'],rows,['Each row starts with a fully reset relay. Prior trips, thermal memory and delayed reset can shorten actual operating times. Check CT performance before using clearing times.',...lawNotes(x.law)])
},{selRatio:'CT ratio and pickup',selOutput:'Trip circuit',selError:'Current and CT limits'},(k,x)=>x.relayMode===P.relayMode?S.show(k,x):!S.fields.some(f=>f[0]===k)&&(k!=='sepamIn'||sepam(x.law)))


const metals=['Cu','Al'], sizes=C.reference().amps.map(a=>a[0]).filter(s=>s!=='16')
const areas={'14':4110,'12':6530,'10':10380,'8':16510,'6':26240,'4':41740,'3':52620,'2':66360,'1':83690,'1/0':105600,'2/0':133100,'3/0':167800,'4/0':211600}
function cm(s){check(sizes.includes(s),'Select a supported conductor size.');return areas[s]||1000*(+s)}
const dims=(k,label)=>sel(k,label,['',...sizes])
const ccc=n=>n<=3?1:n<=6?.8:n<=9?.7:n<=20?.5:n<=30?.45:n<=40?.4:.35
add('segments','Cable route sections','Verify one fixed conductor through changing tray, conduit and flexible sections. Compare with a linked worksheet trial.',
 [['cable','Project trial','','cable'],dims('wire','Trial AWG / kcmil'),sel('metal','Metal',metals),['volts','Line V'],['amps','Running A'],['need','Required A'],['pf','Running PF'],['sets','Equal parallel sets',1],sel('ins','Insulation °C',['90','75']),sel('end','Lower terminal °C',['75','60']),['limit','Run drop limit %'],['start','Start A',0],['spf','Start PF'],['smax','Start drop limit %'],['ka','Fault kA per conductor'],['duration','Worst clearing s'],['k','Verified k · A√s/mm²'],list('sections','Path  ·  ft  ·  °C  ·  CCC  ·  R  ·  X')],
 {wire:'4/0',volts:480,amps:175,need:219,pf:.88,limit:3,start:680,spf:.34,smax:10,ka:12,duration:.2,k:143,sections:'tray 220 35 3 .063 .052\nconduit 35 40 3 .063 .048\nflex 6 40 3 .065 .056'},
 'Single conductors, balanced 60 Hz up to 600 V. One row per section. Enter tray, spaced, covered, conduit, flex or nipple followed by length in feet, ambient °C, current-carrying conductors per raceway (enter 3 for tray), actual R and X per conductor in Ω/kft. Use covered for continuous solid unventilated cover over 6 ft. Spaced requires a single uncovered layer with one diameter clear. The lowest section limit applies. Nipple is for a complete, separate raceway ≤24 in only, with no grouping adjustment. Never split one raceway into short sections to omit adjustment. Verify installation eligibility, physical spacing, termination ratings, equal sharing and fault division.',
 (x,p)=>{
 let s=x.wire,f='1C '+x.metal,V=x.volts,i=x.amps,need=x.need,pf=x.pf,n=x.sets,b=x.ins,e=x.end,length=null
 if(x.cable){
  const link=p.cables?.find(t=>t.id===x.cable)
  check(link,'Cable unavailable.')
  const {v,issue}=C.evaluate(C.registry(p),link,p.cables)
  check(!issue,issue);s=v[22];f=v[11];V=v[3];n=v[13];b=v[15];e=Math.min(v[16],v[17]);pf=v[6];length=+v[10]
  const z=C.calc(v)
  check(!z.error,z.error);i=z.I;need=z.need
 }
 check(['1C Cu','1C Al'].includes(f)&&sizes.includes(s),'Use a fixed single-core trial.')
 i=num(i,'current');V=num(V,'volts',1,600);n=exact(n,'sets',1,100);need=num(need,'required A',i);pf=num(pf,'PF',.00001,1)
 const start=num(x.start,'starting A',0),spf=start?num(x.spf,'start PF',.00001,1):1
 const lim=num(x.limit,'drop limit'),slim=start?num(x.smax,'start limit'):1
 const area=C.thermalArea(s),req=1000*num(x.ka,'kA')*sqrt(num(x.duration,'time',.1,5))/num(x.k,'material constant')
 let ft=0,R=0,X=0
 const rows=String(x.sections||'').trim().split(/\r?\n/).map((line,j,sections)=>{
  const a=line.trim().split(/\s+/),path=a.shift().toLowerCase(),name='section '+(j+1)
  check(j<100&&a.length===5&&['tray','spaced','covered','conduit','flex','nipple'].includes(path),'Use path, ft, °C, CCC, R and X for '+name+'.')
  const [l,t,k,r,y]=a.map((v,h)=>num(v,name,h===1?0:1e-12))
  const nipple=path==='nipple',race=path==='conduit'||path==='flex'||nipple,cover=path==='covered'
  if(nipple){
   check(l<=2,name+' · independent raceway exceeds 24 in. Use conduit or flex.')
   check(![sections[j-1],sections[j+1]].some(row=>row&&/^\s*(nipple|conduit|flex)\s/i.test(row)),name+' · enter the full raceway length as one section.')
  }
  check(Number.isInteger(k)&&(race?k>=3:k===3),name+' · check current-carrying conductors.')
  check(!cover||l>6,'Use tray for a standalone solid cover of 6 ft or less.')
  const rx=race?null:{size:s,family:f,route:path==='spaced'?'Tray spaced':'Tray',r,x:y}
  const z=C.calc(['','','',V,i,need,pf,'A','','',l,f,race?'PVC':path==='spaced'?'Tray spaced':'Tray',n,t,b,e,e,cover?'Solid':'Open',cover?l:0,'None',3,s,rx])
  check(!z.error,name+' · '+z.error)
  const adj=race&&!nipple?ccc(k):1,insulated=z.correct*adj,amp=Math.min(z.term,insulated)*n
  ft+=l;R+=r*l/1000;X+=y*l/1000
  return [j+1,path,l,t,z.corr,z.trayFactor,adj,amp,insulated,status(amp>=need)]
 })
 check(length===null||Math.abs(length-ft)<.01,'Sections must total '+length+' ft.')
 const worst=rows.reduce((a,b)=>a[7]<b[7]?a:b)
 const vd=(a,f)=>100*rt*a*(R*f+X*sqrt(1-f*f))/n/V
 const v=vd(i,pf),vs=vd(start,spf)
 return result({'Review':status(worst[7]>=need&&v<=lim&&vs<=slim&&area>=req),'Governing section':worst[0],'Total available A':worst[7],'Required A':need,'Run drop %':v,'Start drop %':start?vs:null,'Area mm²':area,'Fault minimum mm²':req,'Route ft':ft,'Net mΩ R':R*1000/n,'Net mΩ X':X*1000/n},['#','Path','ft','°C','Ambient ×','Tray ×','CCC ×','Total A','Before terminals A/set','Review'],rows,[rows.some(r=>r[1]==='nipple')?'Separate raceway ≤24 in. NEC 310.15(C)(1) grouping adjustment omitted. Ambient and terminal limits still apply.':'',C.trayNote,'Thermal check uses constant symmetrical current. Verify actual let-through and PE separately.'])
 },{sections:'Route in order · R and X in Ω/kft'},(k,x)=>!x.cable||!['wire','metal','volts','amps','need','pf','sets','ins','end'].includes(k))
const eg=[[15,'14','12'],[20,'12','10'],[60,'10','8'],[100,'8','6'],[200,'6','4'],[300,'4','2'],[400,'3','1'],[500,'2','1/0'],[600,'1','2/0'],[800,'1/0','3/0'],[1000,'2/0','4/0'],[1200,'3/0','250'],[1600,'4/0','350'],[2000,'250','400'],[2500,'350','600'],[3000,'400','600'],[4000,'500','750'],[5000,'700','1250'],[6000,'800','1250']]
add('bond','Grounding conductors','Screen equipment grounding, grounding electrode or common supply-side bonding sizes.',
 [sel('basis','Function',['Equipment ground','Electrode conductor','Main or supply bond']),sel('metal','Ground conductor',metals),['oc','Protective rating A'],['increase','Applicable area multiplier',1],sel('phaseMetal','Phase conductor',metals),dims('phaseSize','Largest phase AWG / kcmil'),['runs','Identical sets',1],dims('actual','Proposed AWG / kcmil'),['energy','Optional fault I²t A²s'],['k','Material k · A√s/mm²']],
 {oc:400,actual:'2',phaseSize:'500',energy:4e6,k:143},
 'General NEC table screens 250.122, 250.66 and 250.102(C)(1). Apply the EGC area multiplier only where required. Verify special electrodes, parallel paths, motor exceptions, conductor caps, routing, effective fault path and bonding. Large dissimilar-metal bonds require separate equivalent sizing.',
 x=>{
 check(['Equipment ground','Electrode conductor','Main or supply bond'].includes(x.basis)&&metals.includes(x.metal),'Select the grounding function and metal.')
 if(x.basis!=='Equipment ground')check(metals.includes(x.phaseMetal),'Select phase conductor metal.')
 const al=x.metal==='Al',idx=al?2:1
 let s,req,basis,thermal=0
 if(x.basis==='Equipment ground'){
  const oc=num(x.oc,'OCPD',1,6000)
  s=eg.find(q=>q[0]>=oc)[idx];req=cm(s)*num(x.increase,'multiplier',1)
  basis='250.122'
 }else{
  const phase=cm(x.phaseSize)*exact(x.runs,'sets',1,100)
  const j=(x.phaseMetal==='Al'?[105600,167800,250000,500000,900000,1750000,Infinity]:[66360,105600,167800,350000,600000,1100000,Infinity]).findIndex(a=>a>=phase)
  s=(al?['6','4','2','1/0','3/0','4/0','250']:['8','6','4','2','1/0','2/0','3/0'])[j]
  basis=x.basis==='Electrode conductor'?'250.66':'250.102(C)(1)'
  if(j===6&&basis!=='250.66'){check(x.phaseMetal===x.metal,'Large bond · verify the equivalent phase area in the bonding material.');req=.125*phase;s='12.5%'}else req=cm(s)
 }
 if(filled(x.energy)||filled(x.k))thermal=sqrt(num(x.energy,'fault energy'))/num(x.k,'material constant')
 // Use table cmil for code sizing, nominal geometry for thermal withstand.
 const min=Math.max(req,thermal/(Math.PI*.0254**2/4))
 const meets=a=>cm(a)>=req&&C.thermalArea(a)+1e-8>=thermal,candidate=sizes.find(meets)
 return result({'Table':basis,'Base':s,'Required cmil':min,'Thermal min mm²':thermal||null,'Screened size':candidate||'Outside range','Proposed':status(meets(x.actual))},[],[],['Sizes through 4/0 are AWG. Larger sizes are kcmil. Confirm installation-specific minimums.'])
 },{},(k,x)=>['oc','increase'].includes(k)?x.basis==='Equipment ground':['phaseMetal','phaseSize','runs'].includes(k)?x.basis!=='Equipment ground':true)


add('earth','Grid touch & step','Estimate grid rise, mesh and step voltage against tolerable limits for a uniform rectangular grid.',
 [['rho','Soil Ω·m'],['surface','Surface Ω·m'],['layer','Surface thickness m'],['spacing','Equal spacing m'],['nx','Mesh count X'],['ny','Mesh count Y'],['h','Burial depth m'],['dia','Conductor diameter mm'],['rods','Perimeter rod count',0],['rod','Length per rod m'],['fault','Ground fault A'],['split','Grid current share %'],['dec','Decrement factor'],['shock','Shock duration s'],sel('mass','Body mass kg',['50','70'])],
 {rho:400,surface:2500,layer:.102,spacing:7,nx:10,ny:10,h:.5,dia:10,rods:20,rod:7.5,fault:3180,split:60,dec:1,shock:.5,mass:'70'},
 'IEEE 80 simplified mesh and step screen. Uniform soil, equally spaced rectangular grid with no rods or rods at corners and perimeter. Use a separately justified split and decrement for each source case. Zero surface depth uses native soil. Do not infer safety outside the grid or at fences, transferred potentials or layered sites.',
 x=>{
 const r=num(x.rho,'soil'),hs=num(x.layer,'surface layer',0),rs=hs?num(x.surface,'surface',r):r
 check(['50','70'].includes(String(x.mass)),'Choose the body weight basis.')
 const d=num(x.spacing,'spacing',2.5,22.5),nx=exact(x.nx,'mesh count X',2,100),ny=exact(x.ny,'mesh count Y',2,100)
 const h=num(x.h,'depth',.25,2.5),dia=num(x.dia,'diameter',1,100)/1000
 const rods=exact(x.rods,'rods',0,2*(nx+ny)),len=rods?num(x.rod,'rod length'):0
 check(!rods||rods>=4,'Include all four corners in a perimeter-rod design.')
 const ig=num(x.fault,'fault')*num(x.split,'split',.001,100)/100*num(x.dec,'decrement',1)
 const t=num(x.shock,'shock duration',.03,3),cs=1-.09*(1-r/rs)/(2*hs+.09),ib=(+x.mass===50?.116:.157)/sqrt(t)
 const touch=ib*(1000+1.5*cs*rs),step=ib*(1000+6*cs*rs)
 const l=d*nx,w=d*ny,a=l*w,per=2*(l+w),lc=(nx+1)*w+(ny+1)*l,lr=rods*len
 const rg=r*(1/(lc+lr)+(1+1/(1+h*sqrt(20/a)))/sqrt(20*a))
 const n=2*lc/per*sqrt(per/(4*sqrt(a))),ki=.644+.148*n,kii=rods?1:(2*n)**(-2/n)
 const km=(Math.log(d*d/(16*h*dia)+sq(d+2*h)/(8*d*dia)-h/(4*dia))+kii/sqrt(1+h)*Math.log(8/(pi*(2*n-1))))/(2*pi)
 const ks=(.5/h+1/(d+h)+(1-.5**(n-2))/d)/pi
 const em=r*km*ki*ig/(lc+(1.55+1.22*len/Math.hypot(l,w))*lr),es=r*ks*ki*ig/(.75*lc+.85*lr)
 check(km>0,'Geometry outside simplified model.')
 return result({'Mesh and step':status(em<touch&&es<step),'Injection A':ig,'Grid Ω':rg,'Rise V':rg*ig,'Mesh V':em,'Touch limit V':touch,'Step V':es,'Step limit V':step,'Surface factor':cs,'Buried m':lc+lr},['Exposure','Calculated V','Limit V','Margin V'],[['Mesh vs touch',em,touch,touch-em],['Step',es,step,step-es]],['Screen only. Confirm resistivity measurements, transferred potentials, conductor thermal duty and field validation.'])
})
add('hrg','HRG & resistor duty','Check a neutral grounding resistor, detection and charging margin in each operating state.',
 [['volts','Nominal line V'],sel('hz','Frequency Hz',['60','50']),['vmin','Minimum voltage %'],['vmax','Maximum voltage %'],['ratio','Neutral transformer Vp/Vs',1],['r','Resistor Ω at terminals'],['tol','Resistance tolerance %'],['amps','Resistor rated A'],['ratingV','Resistor rated V'],['kw','Rated kW at duty'],sel('service','Nameplate duty',['Continuous','Timed']),['ratedS','Rated seconds'],['clear','Worst duration s'],['ctr','Neutral CT ratio'],['sense','Pickup secondary A'],['max','Allowed primary A'],['margin','Required resistive / charging ratio'],list('states','Each state · μF/phase  ·  measured charging A at nominal V')],
 {volts:480,vmin:95,vmax:105,r:55,tol:5,amps:6,ratingV:305,kw:1.8,ctr:10,sense:.15,max:6,margin:1.1,states:'6 2.1\n9 3.0'},
 'Stiff balanced system. For direct connection set ratio to 1. Enter 0 for an unavailable charging estimate, never both. The higher charging estimate governs. The measured value must represent total system charging at nominal voltage. Check neutral topology, insulation ratings, temporary overvoltage, monitoring, pickup sensitivity, alarm response, second faults and transformer duty separately.',
 x=>{
 check(['Timed','Continuous'].includes(x.service)&&[50,60].includes(+x.hz),'Verify HRG service and frequency.')
 const v=num(x.volts,'volts')/rt,lo=num(x.vmin,'low voltage',1,100)/100,hi=num(x.vmax,'high voltage',100,150)/100,N=num(x.ratio,'ratio')
 const r=num(x.r,'ohms'),tol=num(x.tol,'tolerance',0,99)/100,hz=num(x.hz,'frequency',50,60)
 const min=v*lo/(r*(1+tol)*N*N),max=v*hi/(r*(1-tol)*N*N),kw=v*hi*max/1000
 const pickup=num(x.ctr,'CT ratio')*num(x.sense,'pickup'),margin=num(x.margin,'required ratio',1)
 const timed=x.service==='Timed',t=timed?num(x.clear,'duration'):0
 const issues=[]
 if(max*N>num(x.amps,'rated A')||kw>num(x.kw,'kW rating')||v*hi/N>num(x.ratingV,'voltage rating'))issues.push('Resistor duty')
 if(max>num(x.max,'primary current limit'))issues.push('Primary A')
 if(timed&&t>num(x.ratedS,'rated duration'))issues.push('Duration')
 if(min<=pickup)issues.push('Pickup')
 const rows=lines(x.states,2,'states').map(([c,m],j)=>{
  const calc=6*pi*hz*v*c*1e-6,ic=Math.max(calc,m)
  check(ic>0,'Enter capacitance or measured charging A for every case.')
  const ratio=min/(lo*ic)
  if(ratio<margin)issues.push('Charging margin '+(j+1))
  return [j+1,calc,m||null,ic*hi,ratio,Math.hypot(max,ic*hi),status(ratio>=margin)]
 })
 return result({'Duty':issues.length?'HOLD':'Within inputs','Min primary A':min,'Max primary A':max,'Pickup primary A':pickup,'Max resistor A':max*N,'Max resistor V':v*hi/N,'Max kW':kw,'Energy kJ':timed?t*kw:null},['State','Calculated A','Measured A','Max charging A','Min ratio','Max fault A','Margin'],rows,[issues.join(' · '),'Pickup comparison assumes a bolted fault. Confirm minimum detectable fault, CT and monitor continuity in the field.'])
 },{},(k,x)=>!['clear','ratedS'].includes(k)||x.service==='Timed')

// Derived numerical fits in exponential form. kV, kA, mm, ms and J/cm². Ascending powers.
const model={"VCB":[[0.84887,0.063225,-0.011183,0.0009691,-4.15685e-05,7.1345e-07,-0.0],[[0.9060037599100695,1.035,-0.083,[1.092,0.003141,-0.000229,1.962e-06,-4.783e-09,0.0,0.0],1.4226790172161883,0.566,4.035593527044713,0.0,-1.598,0.957,null],[1.0150793665726912,1.001,-0.024,[0.9729,-0.003191,5.482e-05,8.346e-07,-4.186e-08,4.556e-10,-1.557e-12],63.08889578798557,0.165,0.8155802451086771,0.0,-1.569,0.9778,null],[1.0134329021401616,1.015,-0.011,[0.9729,-0.003191,5.482e-05,8.346e-07,-4.186e-08,4.556e-10,-1.557e-12],1681.3569609713286,0.11,-2.3020071441357044,0.0,-1.568,0.99,null]]],"VCBB":[[0.83238,0.12033,-0.0401085,0.006889,-0.0006379,3.01435e-05,-5.69e-07],[[0.9606562221149967,0.98,-0.05,[1.013,0.01187,-0.00034,2.524e-06,-5.767e-09,0.0,0.0],293.9015836671148,0.26,-0.22589971571836687,-0.06,-1.809,1.19,null],[1.0065213698521993,0.995,-0.0125,[0.9825,-0.004003,0.0001569,-3.262e-06,2.901e-08,-9.204e-11,0.0],1863.5237250129567,0.185,-1.6961256260310882,0.0,-1.742,1.09,null],[1.0347299027913548,1.01,-0.01,[0.9825,-0.004003,0.0001569,-3.262e-06,2.901e-08,-9.204e-11,0.0],1106.7561049100138,0.215,-1.3482142288200598,0.0,-1.677,1.06,null]]],"HCB":[[0.826865,0.08091,-0.016654,0.00168045,-8.2025e-05,1.5485e-06,-0.0],[[1.1348069841763029,0.988,-0.11,[0.9725,0.0091,-0.000302,2.316e-06,-5.382e-09,0.0,0.0],2975.006550010813,0.344,-0.8525528539468824,0.0,-2.03,1.036,null],[1.0023306252235047,1.003,-0.0249,[0.9881,-0.0007,-9.128e-06,-1.814e-07,4.859e-10,0.0,0.0],769.3676586683703,0.177,-0.44463148404224323,0.027,-1.723,1.055,null],[1.0202180431175358,0.999,-0.02,[0.9839,-0.001145,0.000116,-3.046e-06,2.233e-08,-5.043e-11,0.0],278.1371026123484,0.125,0.5643774218033986,0.0,-1.655,1.084,null]]],"VOA":[[0.83152,0.11792,-0.0375625,0.00621,-0.00055805,2.57715e-05,-4.7803e-07],[[1.106076079043967,1.04,-0.18,[1.092,0.003141,-0.000229,1.962e-06,-4.783e-09,0.0,0.0],1.1996012958927906,0.746,2.8152234277578683,0.0,-1.598,0.997,null],[0.9463461072162098,1.006,-0.0188,[0.9729,-0.003191,5.482e-05,8.346e-07,-4.186e-08,4.556e-10,-1.557e-12],1907.5104517327213,0.105,-4.38880317255472,0.0,-1.515,1.115,null],[1.0124439743927285,1.0102,-0.029,[0.9729,-0.003191,5.482e-05,8.346e-07,-4.186e-08,4.556e-10,-1.557e-12],638.5529656484439,0.12,-2.1470454699622983,0.0,-1.534,0.979,null]]],"HOA":[[0.826855,0.07995,-0.017062,0.00173035,-8.41e-05,1.57775e-06,-0.0],[[1.2916563994994752,1.008,-0.24,[1.1,0.002615,-0.000197,1.641e-06,-3.895e-09,0.0,0.0],741.5832744566916,0.465,-0.6029618402066999,0.0,-1.99,1.04,null],[1.0010021263088096,1.006,-0.038,[0.9981,-0.0007,-9.128e-06,-1.914e-07,7.859e-10,0.0,0.0],1037.5497408087201,0.149,-1.7535590060056387,0.0,-1.639,1.078,null],[1.002083704825978,0.999,-0.02,[0.9981,-0.0007,-9.128e-06,-1.914e-07,7.859e-10,0.0,0.0],27.557062818905486,0.177,2.3143098562875717,-0.05,-1.633,1.151,null]]]}

function poly(coeff,z){return coeff.reduceRight((a,b)=>a*z+b,0)}
function arcFit(v,B,G,ec){
 const lv=v<=.6
 const [variation,fits]=model[ec],bands=lv?fits.slice(0,1):fits
 const ref=bands.map(([a,b,c,z])=>a*B**b*G**c*poly(z,B))
 function blend([a,b,c]){
  if(lv)return a
  const high=b+(c-b)*(v-2.7)/11.6
  if(v>=2.7)return high
  const t=(v-.6)/2.1,low=a+(b-a)*t
  return low*(1-t)+high*t
 }
 const nominal=lv?1/sqrt(sq(.6/v)*(1/sq(ref[0])-(.36-v*v)/(.36*B*B))):blend(ref)
 const reduced=poly(variation,v)
 check(reduced>0&&reduced<=1&&nominal>0,'Arc current outside model.')
 return {nominal,reduced,blend,bands,ref}
}
function arcCurrent(volts,bf,gap,ec){
 const v=num(volts,'line V',208,15000)/1000,lv=v<=.6
 check(Object.hasOwn(model,ec),'Choose electrodes.')
 const r=arcFit(v,num(bf,'bolted kA',lv?.5:.2,lv?106:65),num(gap,'gap mm',lv?6.35:19.05,lv?76.2:254),ec)
 return {'Arc kA':r.nominal,'Reduced arc kA':r.nominal*r.reduced}
}
// Schneider DOCA0102EN-12 pp.114–115 (Ii) and 0614CT1701 (ANSI MTZ2 H1).
// This is an instantaneous-region screen only. Never extend the plateau below the screen floor.
const mtzSizes=['800','1600','2000','3200','4000']
const mtzFields=[
 sel('mtzUnit','MicroLogic',['Choose unit','3.0 X','5.0 X','6.0 X']),
 sel('mtzSensor','Frame = sensor In (A)',['Choose rating',...mtzSizes]),
 ['mtzIi','Instantaneous Ii × In'],
 sel('mtzSpeed','Active Ii mode',['Choose mode','Standard','Fast']),
 sel('mtzPath','ANSI 3P · Ii on · full sustained utility current through main · fault on load side',['Unconfirmed','Confirmed'])
]
function mtzSignature(p,x,b,f,dev){
 return JSON.stringify([x.bus,x.op||'',x.mtzSpeed,b.label,b.n.volts,b.n.phases,D.frequency(p,b.n),f.total,f.xr,dev,
  D.edges(p).filter(e=>e.closed).map(e=>[e.id,e.from?.id,e.to?.id]),
  p.nodes.filter(n=>D.electronic(n)).map(n=>[n.id,n.spec?.reverse,n.spec?.reverseRef])])
}
function mtzKey(p,x){
 if(!x.bus)return ''
 try{
  if(x.op)p={...p,switches:x.op==='normal'?{}:p.operatingCases?.find(c=>'case:'+c.name===x.op)?.switches}
  const b=D.ports(p).find(q=>q.id===x.bus)
  const f=D.faults(p).get(x.bus)
  const dev=D.circuits(p,b.n).find(r=>r.key==='local'+x.bus)?.dev
  return mtzSignature(p,x,b,f,dev)
 }catch{return ''}
}
function mtzBound(p,x,volts,B,currents,net,f){
 const info={}
 const hold=msg=>({info,msg})
 if(volts>600||B>65)return hold('Outside this ANSI MTZ2 H1 screen. Use at most 600 Vac and 65 kA symmetrical bolted duty. Check actual breaker duty and X/R separately.')
 // LV unfused power breaker duty only (Schneider 0100DB0501, Eaton DG081001EN p.49).
 // Unknown X/R is bounded by the infinite-X/R limit. Never scale the IEEE arc current.
 const xr=f?.xr,known=Number.isFinite(xr)&&xr>=0
 const factor=known&&xr<=6.6?1:Math.max(1,Math.SQRT2*(1+(known?Math.exp(-Math.PI/xr):1))/2.29)
 Object.assign(info,{'Bus X/R':known?xr:'Unknown · upper bound','Duty factor':factor,'Adjusted duty kA':B*factor})
 if(B*factor>65)return hold('Adjusted breaker duty exceeds 65 kA. '+(known?'Verify actual line-side X/R and interrupting capability.':'Without a linked X/R, the peak factor uses its upper limit. Link the bus or supply verified clearing times.'))
 let unit=x.mtzUnit,sensor=String(x.mtzSensor),mult=x.mtzIi
 let signature
 if(x.bus){
  let q=net.items.get(x.bus)
  const dev=D.circuits(p,q.n).find(r=>r.key==='local'+x.bus)?.dev
  signature=mtzSignature(p,x,q,f,dev)
  if(f.motor>0)return hold('Additional motor contribution. Establish actual device currents and clearing times separately.')
  const seen=new Set()
  while(q){
   const line=q.incoming[0]
   if(seen.has(q.id)||q.incoming.length!==1||line.tie||['ups','drive','generator'].includes(D.kind(q.n)))return hold('Use a single radial utility path without ties, converters or generators.')
   seen.add(q.id)
   if(!line.from)break
   q=net.items.get(line.from.id)
  }
  if(!q||D.kind(q.n)!=='utility')return hold('Link an explicit utility source to verify the path.')
  const model=String(dev?.model||'').toUpperCase().replace(/[ .-]/g,'')
  if(dev?.type!=='Breaker'||!/^(?:SCHNEIDER(?:ELECTRIC)?)?(?:MASTERPACT)?MTZ2H1$/.test(model)||+dev.poles!==3||+dev.interrupt!==65||!(+dev.volts>=volts&&+dev.volts<=635))
   return hold('Set the bus main in Protection to Breaker, model MTZ2 H1, 3 poles, 65 kA IR and applicable rated voltage. Verify the ANSI nameplate.')
  sensor=String(+dev.frame)
  if(+dev.trip!==+dev.frame)return hold('This screen requires equal frame, rated and sensor amperes. Review the bus main.')
  unit=({LI:'3.0 X',LSI:'5.0 X',LSIG:'6.0 X'})[dev.unit]
  mult=+dev.ii/+dev.trip
 }
 if(!['3.0 X','5.0 X','6.0 X'].includes(unit)||!mtzSizes.includes(sensor))
  return hold('Use a MicroLogic 3.0 X (LI), 5.0 X (LSI) or 6.0 X (LSIG) with a matching 800, 1600, 2000, 3200 or 4000 A frame and sensor.')
 const [lo,hi]=unit==='3.0 X'?[1.5,12]:[2,15]
 if(!['number','string'].includes(typeof mult)||!Number.isInteger(mult*2)||mult<lo||mult>hi)
  return hold('Set Ii to '+lo+'–'+hi+' × In in 0.5 increments.'+(x.bus?' Enter primary amperes in Protection.':''))
 const ii=+sensor*mult,floor=ii*22/10
 Object.assign(info,{'MicroLogic':unit,'Sensor A':+sensor,'Ii A':ii,'Upper pickup A':floor/2,'Screen floor A':floor})
 if(currents.some(i=>i*1000<floor||i>65))return hold('Both arcing currents must reach '+floor+' A and stay within 65 kA. Obtain verified total clearing times for both cases. No instantaneous assumption applied.')
 if(!['Standard','Fast'].includes(x.mtzSpeed))return hold('Verify and select the active instantaneous tripping mode.')
 if(x.mtzPath!=='Confirmed')return hold('Verify ANSI MTZ2 H1, matching sensor and frame, active MicroLogic X settings and Ii enabled. Confirm a sustained single utility source through this main at the fault voltage, with no bypass, backfeed or additional sources.')
 if(x.bus&&(!x.mtzRecord||x.mtzRecord!==signature))return hold('The main breaker, mode or fault basis has changed. Review the linked settings and reconfirm the path.')
 return {info,ms:x.mtzSpeed==='Fast'?30:50}
}
// IEEE 1584-2018, §4.6–4.10. Each term is energy at distance D as k D^r.
// At fixed voltage, electrodes, geometry and location the exponents do
// not depend on current. Accumulate k at each reference voltage before
// interpolating a boundary, never sum or average distances.
function arcTerms(fit,B,G,lv,cf,j,time){
 const {bands,ref,reduced,nominal}=fit
 const current=nominal*(j?reduced:1)
 return bands.map((z,i)=>{
  const [,,,coeff,scale,g,k,b,r,exp]=z
  const m=ref[i]*(lv||!j?1:reduced)
  const base=scale*time*G**g*Math.exp(k*m/(B*poly(coeff,B)))*B**b*(lv?current:m)**exp/cf
  check(Number.isFinite(base)&&base>0&&r<0,'Review inputs outside empirical fit.')
  return [base,r]
 })
}
const atDistance=(terms,blend,d)=>blend(terms.map(([k,r])=>k*d**r))
const arcBoundary=(terms,blend)=>blend(terms.map(([k,r])=>(k/5.0208)**(-1/r)))
// Independent distance check for the cumulative 1.2 cal/cm² contour.
// Interpolation of distances differs from solving the interpolated
// energy function, particularly between reference voltages.
function arcContour(terms,blend){
 const energy=d=>atDistance(terms,blend,d)
 let hi=305,lo=0
 while(energy(hi)>5.0208){
  lo=hi;hi*=2
  check(Number.isFinite(hi),'Boundary outside numerical range.')
 }
 for(let step=0;step<96;step++){
  const d=(lo+hi)/2
  if(energy(d)>5.0208)lo=d
  else hi=d
 }
 check(Math.abs(energy(hi)-5.0208)<1e-7,'Could not bracket the cumulative contour.')
 return hi
}
// For method and an example of changing bolted duties see EasyPower,
// Practical Solution Guide to Arc Flash Hazards, 3rd ed. pp. 46–47,
// Fig 4.4. See also S&C, article 2000-R158, eq. 1. End times represent
// completed interruptions, including operating memory and opening time.
function sequentialArc(x,v,B,G,ec,cf,d,prelim,sizeNote){
 const lv=v<=.6,hold=(msg,cols=[],rows=[])=>result({...prelim,Review:'HOLD'},cols,rows,[msg])
 if(x.bus||x.op||x.references?.length)return hold('Use manual voltage and initial duty for sequential clearing. Unlink the bus, switch case and other study data first.')
 const columns=['Case','Stage','Bolted kA','Arc kA','End ms','Interval ms']
 try{
  const rows=[],summary=[],visible=[]
  for(const [j,key] of ['arcNormal','arcReduced'].entries()){
   const name=j?'Reduced':'Normal'
   const raw=String(x[key]??'').replace(/(?:\r?\n)+$/,'').split(/\r?\n/)
   check(filled(x[key])&&raw.length<=300,name+' · enter 1–300 clearing stages.')
   let last=0,prior=B,terms,blend
   for(const [i,line] of raw.entries()){
    const tag=name+' stage '+(i+1)
    const pair=/[\t;,]/.test(line)?line.split(/[\t;,]/):line.trim().split(/\s+/)
    check(pair.length===2&&pair.every(v=>/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v.trim())),tag+' · enter the remaining total bolted kA and the cumulative end time in ms.')
    const duty=num(pair[0],tag+' bolted kA',lv?.5:.2,lv?106:65),end=num(pair[1],tag+' end ms')
    check(i||duty===B,tag+' · first duty must match initial 3φ bolted kA.')
    check(duty<=prior,tag+' · identify total remaining duty at each removal. Increasing duty requires a separate study.')
    check(end>last,tag+' · end times from arc initiation must increase.')
    const fit=arcFit(v,duty,G,ec),dt=end-last
    blend=fit.blend
    const current=fit.nominal*(j?fit.reduced:1)
    const entry=[name,i+1,duty,current,end,dt]
    visible.push(entry)
    const interval=arcTerms(fit,duty,G,lv,cf,j,dt)
    terms=terms?terms.map(([k,r],h)=>[k+interval[h][0],r]):interval
    const added=atDistance(interval,blend,d),total=atDistance(terms,blend,d)
    check(Number.isFinite(total)&&added>0&&total>0,tag+' · outside the energy fit.')
    rows.push([...entry,added/4.184,total/4.184])
    last=end;prior=duty
   }
   const energy=atDistance(terms,blend,d)/4.184
   const boundary=arcBoundary(terms,blend),contour=arcContour(terms,blend)
   check(Number.isFinite(boundary)&&boundary>0,'Boundary outside model.')
   summary.push({name,energy,boundary,contour,count:raw.length})
  }
  if(x.stageCheck!=='Confirmed')return hold('Verify both sequences through final interruption. Account for actual device current, operating memory and breaker time at every stage.',columns,visible)
  const [n,r]=summary,boundary=Math.max(n.boundary,r.boundary),contour=Math.max(n.contour,r.contour)
  return result({'Max cal/cm²':Math.max(n.energy,r.energy),'Boundary mm':boundary,
   'Governing energy':n.energy>=r.energy?'Normal':'Reduced','Governing boundary':n.boundary>=r.boundary?'Normal':'Reduced',
   'Normal cal/cm²':n.energy,'Reduced cal/cm²':r.energy,'Normal boundary mm':n.boundary,'Reduced boundary mm':r.boundary,
   '1.2 contour mm':contour,'Normal stages':n.count,'Reduced stages':r.count,...prelim,Review:'Screen only'},
   [...columns,'Added cal/cm²','Cumulative cal/cm²'],rows,[
    sizeNote,
    'At each supplied duty, the study recalculates arc current and adds energy only for the elapsed interval. Normal and reduced histories are independent. No automatic time cap.',
    'Boundary uses accumulated reference energies and IEEE 1584-2018 distance interpolation. The 1.2 contour independently solves the summed energy at 1.2 cal/cm². Review the larger distance where they differ.',
    Math.min(boundary,contour)<305?'A calculated distance is below the minimum 305 mm working distance. Verify applicability.':'',
    'Assumes unchanged fault location, voltage and geometry, a sustained arc and final interruption at the last end time. Supply verified total RMS bolted duties for each topology. No automatic source splitting, current decay, trip simulation or reclosure. Do not issue labels or choose PPE from this screen.'])
 }catch(e){return hold(e.message)}
}
function arc(x,p){
 let volts=x.volts,bf=x.bf,boundary='',net,f
 if(x.bus){
  const b=D.ports(p).find(q=>q.id===x.bus)
  check(b&&+b.n.phases===3,'Choose a three-phase bus.')
  net=D.route(p)
  f=D.faults(p,net).get(x.bus)
  check(f?.total&&!f.error,f?.error||'Resolve three-phase fault duty first.')
  check(D.frequency(p,b.n)===+x.hz,'Check bus frequency.')
  volts=b.n.volts;bf=f.total
  if(f.boundaries?.length)boundary=' No reverse fault contribution from '+f.boundaries.join(', ')+'.'
  if(x.timing==='Curve'){
   const ref=x.references?.find(r=>r.study==='coord'&&r.fields.includes('tc'))
   const key=x.curveOrigin||x.tcCase||ref?.key
   const coord=key?p.powerStudies?.coord?.cases?.find(c=>c.name===key)?.inputs:ref?p.powerStudies?.coord?.inputs:null
   const device=coord?.references?.find(r=>r.side==='down'&&r.type==='circuit')
   if(device&&device.key!=='local'+x.bus){
    const path=net.items.get(x.bus)?.incoming?.[0]
    check(path?.from&&!path.tie&&D.circuit(path.from.n,b.n)===device.key&&+path.from.n.volts===+b.n.volts,'Confirm the device protecting this bus. Select the bus main or incoming feeder curve, or supply verified total clearing times.')
   }
  }
 }
 const v=num(volts,'3φ voltage V',208,15000)/1000,lv=v<=.6,B=num(bf,'bolted fault kA',lv?.5:.2,lv?106:65)
 const G=num(x.gap,'gap mm',lv?6.35:19.05,lv?76.2:254),d=num(x.distance,'distance mm',305)
 const ec=x.config,open=['VOA','HOA'].includes(ec)
 check(Object.hasOwn(model,ec)&&[50,60].includes(+x.hz),'Select the electrode arrangement and frequency.')
 let cf=1,box='Open air',sizeNote=''
 if(!open){
  const w=num(x.width,'width mm',1),h=num(x.height,'height mm',1),depth=num(x.depth,'depth')
  // IEEE 1584-2018 §4.8.1 limits correction dimensions independently.
  if(w>1244.6||h>1244.6)sizeNote='Enclosure opening exceeds the test range. Correction uses '+Math.min(w,1244.6)+' × '+Math.min(h,1244.6)+' mm per IEEE 1584-2018 §4.8.1. Verify applicability.'
  check(w>4*G,'Enclosure width must exceed four gaps.')
  const shallow=w<508&&h<508&&v<.6&&depth<=203.2
  box=shallow?'Shallow':'Typical'
  const k=ec==='VCB'?(v+4)/20:(v+10)/(ec==='VCBB'?24:22)
  const eq=(z,height)=>z<508&&!shallow?20:z<=660.4||height&&ec==='VCB'?z/25.4:26+(z-660.4)*k/25.4
  const size=(eq(Math.min(w,1244.6),false)+eq(Math.min(h,1244.6),true))/2
  const arrays={VCB:[[.4325,.03441,-.000302],[.6222,-.02556,.002222]],VCBB:[[.479,.032,-.0002976],[-.2778,.1194,-.002778]],HCB:[[.6899,.01935,-.0001923],[.4778,.03722,-.0005556]]}
  cf=shallow?1/poly(arrays[ec][1],size):poly(arrays[ec][0],size)
  check(cf>0,'Enclosure correction outside model.')
 }
 const fit=arcFit(v,B,G,ec),{nominal,reduced,blend}=fit
 check(['Manual','Curve','MTZ2 H1',P.timing,'Sequential'].includes(x.timing),'Select the clearing time basis.')
 const tt=x.timing==='Curve',saved=x.tcCase&&tt?p.powerStudies?.coord?.cases?.find(c=>c.name===x.tcCase):null
 if(x.tcCase&&tt)check(saved,'Select a current coordination case.')
 check([undefined,'','Manual envelopes'].includes(saved?.inputs?.coordMode),'Use verified total clearing curves for arc flash. Relay and breaker screens cannot supply clearing times.')
 const a=tt?curve(saved?saved.inputs.down:x.tc,'maximum total clearing'):null
 const ratio=tt?num(x.portion,'clearing-device A per bus A'):1
 const currents=[nominal,nominal*reduced]
 const prelim={'3φ bolted kA':B,'Arc kA':nominal,'Reduced arc kA':currents[1],'Enclosure':box,'CF':cf}
 if(x.timing==='Sequential')return sequentialArc(x,v,B,G,ec,cf,d,prelim,sizeNote)
 const selTrip=x.timing===P.timing?P.arcTimes(p,x,+volts,B,currents,net,f):null
 if(selTrip){
  Object.assign(prelim,selTrip.info,{Review:selTrip.msg?'HOLD':'Screen only'})
  if(selTrip.msg)return result(prelim,[],[],[selTrip.msg])
 }
 const mtz=x.timing==='MTZ2 H1'?mtzBound(p,x,+volts,B,currents,net,f):null
 if(mtz){
  Object.assign(prelim,mtz.info,{Review:mtz.msg?'HOLD':'Screen only'})
  if(mtz.msg)return result(prelim,[],[],[mtz.msg])
  prelim['Maximum break ms']=mtz.ms
 }
 if(!selTrip&&!mtz&&!tt&&x.bus&&(![x.basisKA,x.basisV].every(t=>['string','number'].includes(typeof t)&&Number.isFinite(+t)&&+t>0)||Math.abs(+x.basisKA-B)>Math.max(.000005,B*1e-7)||+x.basisV!==+volts))return result({...prelim,'Line V':volts,Review:'HOLD'},[],[],['Confirm the displayed fault kA and voltage in the timing inputs. Recheck both times for this operating case.'])
 if(!selTrip&&!mtz&&!tt&&(!filled(x.t1)||!filled(x.t2)))return result({...prelim,Review:'HOLD'},[],[],['Enter both total clearing times for the displayed arcing currents.'])
 const rows=currents.map((current,j)=>{
  const time=selTrip?selTrip.ms[j]:mtz?mtz.ms:tt?at(a,current*1000*ratio)*1000:num(j?x.t2:x.t1,'arc duration ms')
  const terms=arcTerms(fit,B,G,lv,cf,j,time)
  const e=atDistance(terms,blend,d),boundary=arcBoundary(terms,blend)
  check(e>0&&boundary>0,'Review inputs outside empirical fit.')
  return [j?'Reduced':'Normal',current,tt||mtz||selTrip?current*ratio:null,time,e,e/4.184,boundary]
 })
 const worst=rows[0][4]>=rows[1][4]?rows[0]:rows[1]
 let opticalNote=''
 if(selTrip?.opt){
  const estimates=currents.map((current,j)=>{
   // Both paths must use the same breaker. Preserve the unmitigated
   // result and compare each arcing current against its own fallback.
   const ms=Math.min(rows[j][3],selTrip.opt.ms[j])
   const terms=arcTerms(fit,B,G,lv,cf,j,ms)
   const energy=atDistance(terms,blend,d)/4.184,boundary=arcBoundary(terms,blend)
   check(energy>0&&boundary>0,'Optical result outside fit.')
   prelim[(j?'Reduced':'Normal')+' with AFD ms']=ms
   return [energy,boundary]
  })
  prelim['With AFD cal/cm²']=Math.max(...estimates.map(z=>z[0]))
  prelim['With AFD boundary mm']=Math.max(...estimates.map(z=>z[1]))
  opticalNote='Optical comparison · '+x.optReport+'. Requires independent phase 50PAF and light supervision in the same zone. Uses the faster verified trip path with the same breaker. Maximum energy and the main table retain the 50/51 backup. Verify coverage, trip matrix and field test timing separately.'
 }
 return result({'Max cal/cm²':worst[5],'Boundary mm':Math.max(...rows.map(r=>r[6])),'Governing energy':worst[0],...prelim},
 ['Case','Arc kA','Device kA','Total ms','J/cm²','cal/cm²','Boundary mm'],rows,
 [sizeNote,opticalNote,x.bus?'Linked initial fault current. Review every source contribution and operating state.'+boundary:'',selTrip?selTrip.note:mtz?'Schneider MasterPacT MTZ2 H1 ANSI · MicroLogic '+mtz.info.MicroLogic+' · '+x.mtzSpeed+'. DOCA0102EN-12 pp. 114–115 lists maximum break time at 2 × threshold and ±10% pickup. Bifilar restricts the instantaneous plateau to at least twice the upper pickup in both cases. Assume full sustained current through the main. Verify X/R, temperature, active settings and actual line-side interrupting duty. See catalog 0614CT1701. Duty check only per Schneider 0100DB0501 and Eaton DG081001EN p. 49. Unknown X/R uses the upper limit of the peak correction.':tt?'Uses the downstream maximum clearing envelope. Confirm current division remains constant.':'Times entered independently. Recheck both times after any input change.', 'No time cap. Single-stage AC model only. Verify field geometry, work location, upstream device and arc duration. Do not issue labels or choose PPE from this screen.'])
}
add('flash','Arc flash','Evaluate normal and reduced arcing current, clearing time, incident energy and boundary.',
 [['op','Switch case','','op'],['bus','Faulted bus','','bus'],['volts','Line V'],['bf','3φ bolted kA'],sel('hz','Frequency Hz',['60','50']),sel('config','Electrodes',['VCB','VCBB','HCB','VOA','HOA']),['gap','Conductor gap mm'],['distance','Working distance mm'],['width','Box width mm'],['height','Box height mm'],['depth','Box depth mm'],sel('timing','Timing',['Manual','Curve','MTZ2 H1',P.timing,'Sequential']),list('arcNormal','Normal clearing'),list('arcReduced','Reduced clearing'),sel('stageCheck','Stage duties and end times verified',['Unconfirmed','Confirmed']),...P.flashFields,...mtzFields,['basisKA','Timing basis · bolted kA'],['basisV','Timing basis · V'],['t1','Normal total ms'],['t2','Reduced total ms'],['tcCase','Saved coordination inputs','','tcCase'],['portion','Device A per bus A'],list('tc','Device A and total clearing seconds')],
 {volts:480,bf:45,gap:32,distance:609.6,width:610,height:610,depth:254,t1:61.3,t2:319,portion:1,tc:'5000 .65\n26000 .315\n28500 .063\n45000 .04'},
 'IEEE 1584-2018 empirical screen, three-phase AC only. VCB vertical, VCBB vertical terminating at a barrier and HCB horizontal inside a box. VOA vertical and HOA horizontal in open air. Enter the actual gap and distance to the worker. In curve mode use one primary A and maximum total seconds pair per row or a saved downstream envelope. Include breaker interruption. For sequential clearing, use standalone inputs. Enter each stage with total bolted kA remaining during the interval and the end time from arc initiation in ms. Both first duties must match the initial fault. Verify the last interruption clears all sources. Use separate normal and reduced sequences. MTZ2 H1 uses the linked bus main or the entered ANSI 3-pole unit. Match frame to sensor In. Verify the active trip unit and instantaneous mode, site conditions and installed ratings. Only for steady utility faults downstream of the breaker with no other contribution. Both currents must reach 2.2 × Ii. Duty correction uses linked bus X/R, or a bounding factor of 2√2 / 2.29 when unavailable. Repeat for all credible fault levels and topologies. Never assume a two-second cutoff.',
 arc,{timing:'Clearing device'},(k,x)=>{
 if(['arcNormal','arcReduced','stageCheck'].includes(k))return x.timing==='Sequential'
 if(P.flashFields.some(f=>f[0]===k))return P.showFlash(k,x)
 if(mtzFields.some(([name])=>name===k))return x.timing==='MTZ2 H1'&&(!x.bus||['mtzSpeed','mtzPath'].includes(k))
 if(['width','height','depth'].includes(k))return !['VOA','HOA'].includes(x.config)
 if(['volts','bf'].includes(k))return !x.bus
 if(k==='op')return !!x.bus
 if(['basisV','basisKA'].includes(k))return !!x.bus&&x.timing==='Manual'
 if(['t1','t2'].includes(k))return x.timing==='Manual'
 if(['portion','tcCase','tc'].includes(k))return x.timing==='Curve'&&(k!=='tc'||!x.tcCase)
 return true
})


add('duty','Fault range & equipment duty','Solve all four faults for each supplied sequence network and compare ratings on the same voltage base.',
 [['volts','Line V'],sel('hz','Frequency Hz',['60','50']),['cycles','Contact parting cycles'],['ir','Interrupting kA RMS'],['sccr','Assembly SCCR kA'],['peak','Peak withstand kA'],['short','Short-time kA RMS'],['hold','Short-time rating s'],['clear','Maximum clearing s'],['xr','Verified X/R limit'],['pickup','Primary phase pickup A'],list('networks','V % · R1 X1 R2 X2 R0 X0 Rn Xn in Ω')],
 {volts:480,cycles:3,ir:35,sccr:30,peak:70,short:30,hold:.5,clear:.25,xr:12,pickup:1600,networks:'105 .002 .012 .002 .012 .001 .009 0 0\n95 .004 .022 .004 .022 .006 .028 0 0'},
 'One Thevenin case per line. Exclude neutral impedance from Z0 if entered separately. Enter ohms referred to the faulted bus. Use verified duty limits for this voltage, frequency, X/R and device class. Peak and X/R use only the three-phase R–L equivalent. Review decrement, actual through-current, test basis and all poles separately. This is not a certification of ANSI or IEC duty.',
 (x,p)=>{
 const ir=num(x.ir,'interrupting'),sccr=num(x.sccr,'SCCR'),pk=num(x.peak,'peak'),short=num(x.short,'short time'),time=num(x.hold,'time'),clear=num(x.clear,'clearing'),xr=num(x.xr,'X/R basis'),pickup=num(x.pickup,'pickup')
 const rows=lines(x.networks,9,'network').flatMap(([pre,r1,x1,r2,x2,r0,x0,rn,xn],j)=>{
  const z=base.sequence(p,{...x,pre,r1,x1,r2,x2,r0,x0,rn,xn,rf:0,xf:0,bus:''})
  return z.rows.map((r,k)=>{
   const i=r[5],a=k?null:z.metrics['3φ R–L peak kA']
   const flags=[i>ir?'IR':'',i>sccr?'SCCR':'',i>short||clear>time?'Short-time':'',a>pk?'Peak':'',!k&&x1>xr*r1?'X/R':'',i*1000<=pickup?'Phase pickup':''].filter(Boolean)
   return [j+1,r[0],i,r[4],a,ir-i,sccr-i,flags.join(' · ')||'Screen only']
  })
 })
 return result({'Cases':rows.length/4,'Max RMS kA':Math.max(...rows.map(r=>r[2])),'Min phase duty kA':Math.min(...rows.map(r=>r[2])),'Flagged rows':rows.filter(r=>r[7]!=='Screen only').length},['Case','Fault','Largest kA','Residual kA','3φ peak','IR margin','SCCR margin','Verify'],rows,['Check ground-element sensitivity independently. Include both strongest and weakest source, temperature, tap and machine cases.'])
})
add('branch','Branch & assembly limits','Check conductor, protection and assembly ratings against the selected equipment basis.',
 [sel('application','Branch',['Motor','VFD','HVAC','Feeder / tie','Transformer','Busway']),['rated','Verified full-load or input A'],['factor','Applicable conductor multiplier'],['mca','Marked MCA or minimum A'],['required','Required design A'],['amp','Adjusted conductor / bus A'],['minTrip','Minimum device A'],['maxTrip','Code maximum A'],['marked','Manufacturer maximum A'],['trip','Applied protection A'],['system','Applied V'],['device','Applicable rated V'],['duty','Available kA'],['ir','Device IR kA'],['sccr','Assembly SCCR kA'],sel('series','Protection basis',['Fully rated','Tested series']),['parentIR','Line-side IR kA'],['parentKA','Line-side duty kA'],['pair','Listed combination kA'],['motors','Intervening motor FLA'],txt('mark','Tested combination and marking reference')],
 {rated:160,factor:1.25,mca:200,required:200,amp:230,minTrip:180,maxTrip:400,marked:300,trip:225,system:480,device:480,duty:21,ir:25,sccr:25},
 'Use verified motor FLC or drive input current, marked HVAC limits, or engineering minimum for the remaining applications. Enter the governing rules and maximums for the exact installation. For tested series combinations verify the listed pair, markings, line-side rating, device class and intervening motors. Do not use a series rating as an assembly rating. Confirm inrush, damage curves, overload protection, voltage configuration and manufacturer conditions separately.',
 x=>{
 check(['Motor','VFD','HVAC','Feeder / tie','Transformer','Busway'].includes(x.application)&&['Fully rated','Tested series'].includes(x.series),'Choose a branch application and protection basis.')
 const special=['Motor','VFD'].includes(x.application)
 const need=special?num(x.rated,'current')*num(x.factor,'multiplier',1):x.application==='HVAC'?num(x.mca,'MCA'):num(x.required,'required A')
 const cap=num(x.amp,'capacity'),trip=num(x.trip,'protection'),ir=num(x.ir,'IR'),duty=num(x.duty,'duty')
 const limits=[['Conductor or bus A',need,cap],['Device minimum A',num(x.minTrip,'minimum A'),trip],['Device maximum A',trip,Math.min(num(x.maxTrip,'code limit'),num(x.marked,'marked maximum'))],['Rated V',num(x.system,'system voltage'),num(x.device,'device voltage')],['Assembly kA',duty,num(x.sccr,'assembly')]]
 if(['Feeder / tie','Busway'].includes(x.application))limits.push(['Protection vs ampacity',trip,cap])
 if(x.series==='Tested series'){
  check(filled(x.mark),'Enter the tested pair reference.')
  limits.push(['Line-side IR kA',num(x.parentKA,'line-side duty'),num(x.parentIR,'line-side rating')],['Listed pair kA',duty,num(x.pair,'series rating')],['Motor contribution A',num(x.motors,'motor A',0),ir*10])
 }else limits.push(['Device IR kA',duty,ir])
 return result({'Limits':status(limits.every(([,a,b])=>a<=b)),'Required A':need,'Conductor margin A':cap-need},['Item','Demand','Limit','Margin','Review'],limits.map(([k,a,b])=>[k,a,b,b-a,status(a<=b)]),['User-entered limits. Verify equipment-specific protection and listing conditions.'])
 },{},(k,x)=>['rated','factor'].includes(k)?['Motor','VFD'].includes(x.application):k==='mca'?x.application==='HVAC':k==='required'?!['Motor','VFD','HVAC'].includes(x.application):['pair','motors','mark','parentIR','parentKA'].includes(k)?x.series==='Tested series':true)
add('spectrum','Harmonics & compensation','Compare transformer harmonic duty and power factor correction at the selected load.',
 [['kw','Active input kW'],['pf','Lagging displacement PF'],['target','Target displacement PF'],['volts','Line voltage V'],['demand','Maximum demand A'],['bank','Proposed capacitor kvar'],['available','Short circuit MVA'],['ratedA','Winding rated A · optional · links use secondary'],list('harmonics','Harmonic order and line RMS A')],
 {kw:300,pf:.8,target:.96,volts:480,demand:540,bank:130,available:22,harmonics:'1 451.055\n5 31\n7 22\n11 8'},
 'Balanced 3φ, sinusoidal supply voltage. Enter the complete load current spectrum, including the fundamental. Enter transformer rated amps on the measured winding for a rated-current K factor. With that field blank, K uses the measured RMS base and describes the spectrum only. TDD uses the maximum demand current. Resonance is a first-order estimate for a plain bank on an inductive system. Verify frequency response and manufacturer losses before selecting a bank or transformer.',
 x=>{
 const p=num(x.kw,'kW'),v=num(x.volts,'volts'),pf=num(x.pf,'displacement PF',.001,1),target=num(x.target,'target PF',pf,1),q=num(x.bank,'bank'),sc=num(x.available,'MVA')
 const a=lines(x.harmonics,2,'spectrum'),seen=new Set()
 let sum=0,h2=0,i1=0
 for(const [h,i] of a){exact(h,'harmonic order',1,100);check(!seen.has(h),'Repeated order.');seen.add(h);sum+=i*i;h2+=sq(h*i);if(h===1)i1=i}
 check(i1>0,'Enter the fundamental current.')
 const total=sqrt(sum),dist=Math.hypot(...a.filter(([h])=>h!==1).map(([,i])=>i)),kvar=p*Math.tan(Math.acos(pf)),need=kvar-p*Math.tan(Math.acos(target))
 const rated=filled(x.ratedA)?num(x.ratedA,'winding rated A'):null,base2=rated?sq(rated):sum
 const expected=p*1000/(rt*v*pf),match=Math.abs(expected-i1)<=.01*expected
 return result({'Input match':status(match),'Fundamental expected A':expected,'Total RMS A':total,'K factor':h2/base2,'K basis':rated?'Rated winding current':'Measured RMS only',...(rated?{'Winding load %':100*total/rated,'Harmonic loss factor':h2/sum}:{}),'THD I %':100*dist/i1,'TDD %':100*dist/num(x.demand,'demand'),'Target kvar':need,'Corrected displacement PF':p/Math.hypot(p,kvar-q),'Parallel resonance order':sqrt(1000*sc/q)},['Order','A','% fundamental','K contribution'],a.map(([h,i])=>[h,i,100*i/i1,sq(h*i)/base2]),[!rated?'Enter rated winding amps before comparing K with a transformer rating.':total>rated?'Winding RMS current exceeds rating.':'',!match?'Fundamental differs from the kW and PF basis by over 1%.':'',q>kvar?'Bank produces leading PF.':'','Check partial loading, switching, detuning and PCC measurements.'])
})
add('stages','Load pickup & transfers','Follow running demand and short starting steps across an ordered transfer or restart sequence.',
 [['rated','Usable bank kVA'],['engine','Usable bank kW'],['step','Total transient capacity kVA'],['line','Bus V'],['path','Path or ATS A'],['bypass','Alternate path A'],list('steps','Each step · change kW · change kvar · inrush kVA · start PF')],
 {rated:1000,engine:800,step:1350,line:480,path:1200,bypass:1000,steps:'250 140 0 1\n220 130 980 .3\n180 75 0 1'},
 'Enter preload first. For starting steps the incoming inrush replaces the new load during starting. Signed changes permit shedding. Enter site-derated capacity and the transient limit at the allowed dip. This is a vector load sequence, excluding motor dynamics, regulation and automatic switching logic.',
 x=>{
 const rated=num(x.rated,'bank kVA'),power=num(x.engine,'bank kW'),step=num(x.step,'transient capacity'),v=num(x.line,'V'),amp=num(x.path,'path A'),alt=num(x.bypass,'alternate A')
 check(power<=rated,'Usable bank kW cannot exceed usable bank kVA.')
 let P=0,Q=0
 const rows=lines(x.steps,4,'steps',-1e9).map(([p,q,s,f],j)=>{
  num(s,'start',0);num(f,'start PF',0,1)
  const transient=s?Math.hypot(P+s*f,Q+s*sqrt(1-f*f)):null
  P+=p;Q+=q;check(P>=0,'Net kW below zero.')
  const kva=Math.hypot(P,Q),i=kva*1000/(rt*v)
  return [j+1,P,Q,kva,i,transient,[P>power?'Engine':'',kva>rated?'Bank':'',i>amp?'Normal':'',i>alt?'Alternate':'',transient>step?'Starting':''].filter(Boolean).join(' · ')||'Within inputs']
 })
 const starts=rows.map(a=>a[5]).filter(s=>s!==null)
 return result({'Peak kVA':Math.max(...rows.map(a=>a[3])),'Peak kW':Math.max(...rows.map(a=>a[1])),'Peak A':Math.max(...rows.map(a=>a[4])),'Peak start kVA':starts.length?Math.max(...starts):'Not evaluated','Flagged':rows.filter(a=>a[6]!=='Within inputs').length},['Stage','kW','kvar','kVA','A','Start kVA','Review'],rows,['Transient checks use total starting kVA, including preload, only on rows with inrush. Path currents are steady-state. Check transfer withstand and closing ratings, synchronization, frequency and recovery records.'])
})
// Manufacturer constant-power discharge data at 25 °C. Rows are final V/cell, ascending.
// Leoch p. 1 uses W/cell and C10 = 100 Ah, max charge 0.25C. CSB RA260131 p. 2
// uses W per 12 V battery. Keep source units until conversion at the lookup.
const leoch=(name,watts)=>({
 url:'https://www.leoch.com/pdf/reserve-power/agm-vrla/LHR/12V/'+name+'.pdf#page=1',
 minutes:[5,10,15,20,30,45,60,90,120,180,240,300,480,600],ends:[1.60,1.67,1.70,1.75,1.80,1.85],
 perCell:true,chargeA:25,upperV:14.4,watts
})
const batteries={
 'Leoch LHR12400W':leoch('LHR12400W',[
  [689.7,510.5,408.3,332.3,236,168.5,131.5,94.6,74.7,55,44.6,37.6,25.6,21.2],
  [680,502.8,400,327.3,232.6,165,129.8,92.8,73.4,54.5,44.1,37,25.4,20.9],
  [655.9,495.2,393.9,322.4,227.1,161.9,127.6,90.6,72.1,53.1,43.3,36.6,25.1,20.8],
  [617.2,489.1,389.1,318.4,219.2,157.7,124.8,88.4,70.3,51.8,42.4,36,24.9,20.6],
  [572.6,468.7,372.8,305.1,209.9,151.8,120.1,85.5,68.1,50.1,41,35,24.5,20.5],
  [506.7,420.6,334.5,273.8,198.9,143.8,113.4,81.1,64.9,48,39.5,33.7,24,20]
 ]),
 'Leoch LHR12360W':leoch('LHR12360W',[
  [620.8,459.4,365.5,299,219,159.7,128.2,91.7,73.9,55,44.6,37.4,25.6,21.2],
  [612,452.5,360,292.3,214,157.1,125.7,90.1,73.4,54.5,44.2,37,25.5,20.9],
  [590.3,445.7,354.5,280.4,206.6,153.3,122.3,87.7,71.5,53.1,43.3,36.4,25.2,20.8],
  [555.5,440.2,350.2,264.9,198.6,145.5,117.6,84.4,69.3,51.6,42.5,36,24.9,20.6],
  [515.4,421.8,335.6,243.9,184.9,137.6,111.3,79.9,66.5,49.9,41,34.9,24.5,20.5],
  [456,378.5,301.1,227.4,172.5,130.1,105.6,76,63.3,48,39.3,33.7,23.9,20]
 ]),
 'CSB HRL1234W':{
  url:'https://csb-battery.com/wp-content/uploads/2026/03/CSB-Datasheet-HRL1234W-01312026.pdf#page=2',
  minutes:[2,4,5,6,8,10,15,20,30,45,60,90],ends:[1.67,1.75,1.80],
  perCell:false,chargeA:3.4,upperV:15,watts:[
   [699,514,452,404,334,287,213,170,124,89.2,70.7,51],
   [639,477,424,383,321,278,209,167,122,88.3,70.2,50.7],
   [582,441,397,359,306,266,203,163,120,86.8,69.1,50.1]
  ]
 }
}
// Two different Leoch LHR12400W sheets have shared the same URL.
// Store both tables. A saved case must positively identify its revision.
// These data are per 12 V block in A at 25 °C, on the same V/cell and time
// axes as the corresponding constant-power ratings above.
const model400='Leoch LHR12400W',old400='2025-03-26 · V3.0',new400='2026-06-11 · V1.0'
const currentRates={
 [old400]:[
  [383.6,281.4,228.6,179.1,125,86.5,67.7,47.7,37.8,27.6,22.1,18.6,12.6,10.4],
  [375,277.3,220.4,173.7,121.7,84.8,66.3,46.8,37.1,26.9,21.6,18.2,12.5,10.3],
  [361.9,273.1,217.9,166.8,117.7,82.7,64.7,45.8,36.3,26.4,21.3,18,12.4,10.2],
  [343.4,269.8,215.2,165.7,112.7,80.1,62.9,44.4,35.2,25.8,20.8,17.6,12.2,10.1],
  [315.9,258.7,206.4,159.6,107.2,76.8,60.3,42.8,34,24.9,20.2,17.1,12.1,10],
  [280.5,232.4,185.5,141.2,101,72.4,56.7,40.5,32.3,23.8,19.4,16.5,11.8,9.7]
 ],
 [new400]:[
  [330.1,260.8,229,173.2,118.7,84.7,63.6,47.9,38.8,27.8,22.1,18.6,12.1,10.3],
  [318.8,252.2,222.1,168.8,115.8,82.6,62.5,46.3,38.1,27.1,21.6,18.2,12,10.2],
  [308.1,244.5,210.4,164.4,113.1,80.8,61.8,45.2,37.2,26.5,21.4,18,11.9,10.1],
  [288.5,229.5,198.3,155.2,106.8,76.5,59.2,43.3,36.3,26,20.9,17.6,11.7,10],
  [265.3,211.4,183,143.6,99.2,72.1,56.9,41.6,35,25.4,20.2,17.1,11.6,10],
  [233.3,186.3,161.5,127,88,67.9,55,40.4,33.1,24.6,19.5,16.5,11.4,9.73]
 ],
 'Leoch LHR12360W':[
  [338.1,250.6,199.3,162.3,116,83.2,66,46.3,37.7,27.8,22.4,18.7,12.7,10.5],
  [333,246.8,196.4,156.3,112,80.9,64.2,45.2,37.1,27.3,22.1,18.4,12.6,10.3],
  [328,243.1,193.4,148.2,107.2,78.4,62,43.7,36,26.5,21.6,18.1,12.4,10.2],
  [323.9,240.1,191,138.6,102.2,74,59.3,41.8,34.7,25.7,21.1,17.8,12.2,10.1],
  [310.4,230.1,183,126.3,94.4,69.6,55.9,39.5,33.2,24.8,20.3,17.2,12,10],
  [278.5,206.5,164.2,116.7,87.6,65.5,52.8,37.3,31.5,23.8,19.4,16.6,11.7,9.76]
 ],
 'CSB HRL1234W':[
  [69.6,48,41.7,36.9,30.2,25.6,18.6,14.7,10.6,7.56,5.95,4.25],
  [60,43.6,38.5,34.6,28.7,24.6,18.2,14.4,10.4,7.48,5.9,4.22],
  [53.2,39.8,35.5,32.3,27,23.4,17.5,14,10.19,7.32,5.79,4.16]
 ]
}
// LB-LHR12400W-PD-EN-V1.0-20260611 p. 1, W/cell at 25 °C.
const updated400=[
  [569.8,453.2,405.6,312.4,217.5,157.4,119.7,90.4,73.8,53.2,42.6,36,23.8,20.4],
  [563.5,446.9,400,308.1,214.5,154.8,118.4,88.1,72.8,52.2,41.8,35.4,23.7,20.3],
  [555.8,439.8,383.8,303.2,211.1,152.3,117.8,86.3,71.4,51.3,41.4,35.1,23.5,20],
  [536.9,418.8,365.4,288.7,201,145.2,113.4,83.2,70,50.4,40.6,34.4,23.1,19.9],
  [487.4,392,342,270.2,188.1,137.7,109.4,80.3,67.7,49.5,39.4,33.6,23,19.8],
  [435.7,350.4,305.8,241.6,168.2,130.6,106.5,78.3,64.3,48.1,38.2,32.4,22.6,19.3]
 ]
const bypass='Galaxy VS bypass · 480 V',upsBattery='Battery duty'
const steady='Peak throughout',changing='Variable load'
// Schneider Electric 990-91140F-001, Galaxy VS UL for external batteries,
// pp. 37–38. This is an independent AC envelope, never a transfer command.
// https://www.productinfo.schneider-electric.com/galaxyvs_ul/990-91140_master-galaxy-vs-technical-specifications-ul/English/990-91140F_EN.pdf#page=37
const bypassA={20:25,30:37,40:50,50:62,60:74,80:99,100:123,120:148,150:185}
const neutralA={20:42,30:62,40:83,50:104,60:125,80:166,100:208,120:208,150:208}
const wye3='3-wire WYE',wye4='4-wire WYE',linkKW='Linked or select'
const byFields=[
 sel('galaxyKW','Galaxy VS nameplate kW',[linkKW,...Object.keys(bypassA)]),
 sel('bypassSystem','Bypass connection',['Confirm connection',wye3,wye4]),
 ['bypassNeutralA','Peak neutral A RMS'],
 ['bypassV','Bypass L–L V'],sel('upsNomHz','Nominal frequency Hz',['60','50']),
 sel('upsBand','Configured tolerance ±Hz',['Select band','1','3','10']),
 ['bypassHz','Bypass frequency Hz'],['bypassKA','Available bypass fault kA RMS'],
 sel('bypassSync','Synchronization',['Unconfirmed','In sync','Out of sync'])
]
// Direct, balanced output loads only. Upstream conversion losses and
// charger demand do not belong on the AC output of the UPS.
function upsSnapshot(p,x){
 const matches=p.nodes.filter(n=>n.id===x.upsFrom)
 const n=matches[0]
 check(matches.length===1&&D.kind(n)==='ups'&&n.tag&&p.nodes.filter(t=>t.tag===n.tag).length===1,'Reselect a unique project UPS.')
 check((x.references||[]).every(r=>!['record','ratedOutput'].includes(r.type)||r.key===n.id),'Unlink the other UPS before selecting these loads.')
 check(+n.phases===3&&n.volts>0&&!p.nodes.some(t=>t.parent===n.tag)&&!(n.buses?.length>1),'Select a single three-phase UPS with direct loads only. Enter a duty table for a downstream distribution system.')
 const ports=D.ports(p).filter(port=>port.n===n)
 check(ports.length===1&&!D.edges(p).some(e=>e.tie&&(e.to?.n===n||e.from?.n===n)),'Use the duty table for UPS bus ties or multiple sections.')
 const loads=p.loads.filter(l=>l.bus===n.tag)
 check(loads.length&&new Set(loads.map(l=>l.id)).size===loads.length,'Check assigned UPS loads.')
 const season=x.upsSeason||'installed'
 check(Object.hasOwn(D.cases,season),'Choose a UPS demand case.')
 let kw=0,q=0
 for(const l of loads){
  check(+l.phase===3&&+l.voltage===+n.volts&&l.kw>=0&&l.split>=0&&l.split<=100,'Check balanced three-phase loads and output voltage at '+n.tag+'.')
  check((+l.split===100||l.pf>0&&l.pf<=1)&&(+l.split===0||l.mpf>0&&l.mpf<=1&&l.eff>0&&l.eff<=100),'Check power factor and efficiency for '+l.tag+'.')
  const z=D.watts(p,l,season)
  kw+=num(z.kw,'AC kW for '+l.tag,0);q+=num(z.kvar,'AC kvar for '+l.tag,0)
 }
 check(kw>0,'No active demand in this UPS load case.')
 const spec=D.specOf(p,n),fromSheet=!filled(x.upsMinutes)
 const minutes=num(fromSheet?spec.minutes:x.upsMinutes,'duration in minutes or equipment runtime')
 const amps=x.upsCheck===bypass?0:num(x.upsDirect,'additional DC A including zero',0)
 const pf=kw/Math.hypot(kw,q)
 return {n,spec,minutes,season,kw,q,pf,dutyCycle:[minutes,kw,pf,amps].join(' '),fromSheet}
}
function syncKey(p,x){
 try{
  const {n,spec,minutes,season,kw,q}=upsSnapshot(p,x)
  return JSON.stringify([n.id,n.tag,n.volts,n.capacity,D.frequency(p,n),spec,minutes,season,kw,q,x.bypassSystem,x.bypassV,x.bypassKA,x.bypassHz,x.upsNomHz,x.upsBand])
 }catch{return ''}
}
function byScreen(x,project,duty){
 let k=String(x.galaxyKW||linkKW)
 const linked=k===linkKW
 for(const link of x.references||[]){
  if(!['record','ratedOutput'].includes(link.type))continue
  const n=project.nodes.find(n=>n.id===link.key),spec=n&&D.specOf(project,n)
  check(n&&D.kind(n)==='ups'&&+n.volts===480&&+n.phases===3,'Use a 480 V three-phase UPS for this bypass study.')
  check(/^Schneider\b/i.test(String(spec.maker).trim())&&/\bGalaxy[ -]?VS\b/i.test(spec.model),'Check linked Schneider Galaxy VS manufacturer and model, or unlink the UPS.')
  if(k===linkKW)k=String(+spec.kwRated)
  check(+spec.kwRated===+k&&+n.capacity===+k,'Linked UPS nameplate conflicts with the selected Galaxy VS rating.')
  const hz=D.frequency(project,n)
  check(hz==null||hz===+x.upsNomHz,'Check linked UPS frequency.')
  check(!/^(?:no|none|absent|unavailable|disabled|not installed|no bypass)$/i.test(String(spec.bypass).trim()),'Linked equipment has no available bypass.')
 }
 check(Object.hasOwn(bypassA,k),'Link a Galaxy VS or select its nameplate rating.')
 const nameplate=+k
 check([wye3,wye4].includes(x.bypassSystem),'Confirm a supported three-wire or four-wire WYE connection.')
 const neutral=x.bypassSystem===wye4?num(x.bypassNeutralA,'maximum neutral A RMS',0):null
 const volts=num(x.bypassV,'bypass voltage'),hz=num(x.bypassHz,'bypass frequency'),ka=num(x.bypassKA,'available fault kA')
 const nom=num(x.upsNomHz,'nominal Hz'),band=num(x.upsBand,'configured frequency band')
 check([50,60].includes(nom)&&[1,3,10].includes(band),'Check nominal frequency and the configured bypass band.')
 const maxA=bypassA[k]*1.25
 const flags=[volts<432||volts>528?'Bypass voltage outside 432–528 V.':'',
  Math.abs(hz-nom)>band?'Outside configured frequency band.':'',ka>65?'Above the 65 kA RMS bypass rating.':'',
  neutral!==null&&neutral>neutralA[k]?'Above nominal neutral current.':'',
  neutral!==null&&nameplate>100&&(neutral>0||duty.some(row=>row[1]>0&&row[2]!==1))?'Above 100 kW the published neutral basis is resistive loads only. Verify neutral duty with Schneider.':'',
  x.bypassSync!=='In sync'?'Synchronized transfer unconfirmed.':''].filter(Boolean)
 const rows=duty.map(([t,kw,f,dc],j)=>{
  const kva=kw/num(f,'PF',.001,1),amps=kva*1000/(rt*volts)
  const limits=[kva>nameplate*1.25+1e-9?'kVA':'',amps>maxA+1e-9?'Bypass A':'',f<.7?'PF below 0.7':''].filter(Boolean)
  return [j+1,num(t,'minutes'),kw,kva,amps,limits.length?'HOLD · '+limits.join(', '):'Within load limits']
 })
 check(rows.some(r=>r[2]>0),'Enter a nonzero AC bypass duty.')
 if(rows.some(r=>r[5].startsWith('HOLD')))flags.push('Check flagged AC loads.')
 return result({'Bypass review':flags.length?'HOLD':'Screen only','Nameplate kW':nameplate,'Nominal bypass A':bypassA[k],
  ...(neutral!==null?{'Nominal neutral A':neutralA[k],'Neutral margin A':neutralA[k]-neutral}:{}),
  'Peak demand A':Math.max(...rows.map(r=>r[4])),'125% bypass A':maxA,'Bypass fault margin kA':65-ka,'Frequency margin Hz':band-Math.abs(hz-nom)},
  ['Interval','min','AC kW','kVA','Line A','Load checks'],rows,[...flags,
  linked?'Rating taken from linked UPS nameplate. Confirm the external battery configuration.':'',
  neutral!==null?'Neutral checked at nominal rating only. Include harmonics in the entered RMS current. Confirm the published load assumptions with the manufacturer.':'',
  'Schneider Galaxy VS for external batteries · 990-91140F-001 pp. 37–38. Balanced 480 V wye only. Constant AC power at entered bypass voltage. Uses 125% continuous bypass current and a 125% nameplate kVA ceiling. No short pulse allowance.',
  'Check source wiring, crest factor, neutral loading, upstream protection, actual phase tracking, transfer permissives and load ride-through separately. This screen cannot establish transfer time.',
  duty.some(q=>q[3]>0)?'The separate DC amperes in the duty table are excluded from AC bypass. Check DC service independently.':''])
}
// Section method for a fixed candidate block, based on EPRI Stationary Battery
// Guide §6.2.5. The reciprocal of the rated current gives strings per A.
// https://www.esamtac-training.org/wp-content/uploads/2021/10/EPRI_Stnry_Batt_Guide.pdf
// Positive increments round duration UP, negative increments round DOWN.
// Subtracting a credit evaluated over a longer period can undersize a bank.
function dutySections(rows,axis,rating,factor,strings,le){
 let worst=0,limiting=0,rounded=false
 const extended=rows.map((row,i)=>{
  check(le(axis[0],row[0]),'Variable load requires each interval to be at least '+axis[0]+' min. No extrapolation.')
  let duration=0,need=0
  for(let j=i;j>=0;j--){
   duration+=rows[j][0]
   const delta=rows[j][3]-(j?rows[j-1][3]:0)
   if(!delta)continue
   const col=delta>0?axis.findIndex(t=>le(duration,t)):axis.findLastIndex(t=>le(t,duration))
   check(col>=0&&le(duration,axis.at(-1)),'Section duration outside the published table.')
   if(!le(duration,axis[col])||!le(axis[col],duration))rounded=true
   need+=delta/rating[col]
  }
  need*=factor
  check(Number.isFinite(need)&&need<=Number.MAX_SAFE_INTEGER&&need>=-1e-10,'Check battery duty values.')
  if(need>worst){worst=need;limiting=i+1}
  return [...row,need,status(le(need,strings))]
 })
 const whole=le(worst,Math.floor(worst))?Math.floor(worst):Math.ceil(worst)
 return {extended,limiting,whole,rounded,worst}
}

const budget='Ah budget',useBatteryTable=x=>filled(x.batteryModel)&&x.batteryModel!==budget
add('battery','UPS & battery duty','Check battery duty and recharge, or screen a Galaxy VS bypass supply against the connected loads.',
 [sel('upsCheck','Study',[upsBattery,bypass]),['upsFrom','Output loads','','upsFrom'],
 ['upsSeason','Load case','installed','season'],['upsMinutes','Minutes · blank uses equipment runtime'],['upsDirect','Additional DC A · enter 0 if none'],...byFields,['kw','UPS usable kW'],['kva','UPS usable kVA'],['eff','Minimum inverter efficiency %'],['dc','Minimum bus V at UPS'],
 sel('batteryModel','Battery data',[budget,...Object.keys(batteries)]),
 sel('lhrSheet','Leoch sheet',['Confirm revision',old400,new400]),sel('dischargeMode','Discharge method',[steady,changing]),
 ['capacity','Available battery Ah at duty'],
 ['blocks','12 V blocks in series per string'],['strings','Available parallel strings'],['dropV','Maximum DC circuit drop V'],
 ['age','Aging multiplier'],['temp','Temperature multiplier'],['reserve','Design reserve %'],['charge','Charger current limit A'],['standing','Persistent DC A during recharge'],['hours','Recharge hours'],['returnFactor','Charge return multiplier'],list('dutyCycle','Minutes · UPS kW · PF · additional DC A')],
 {galaxyKW:'150',bypassSystem:wye3,bypassV:480,upsNomHz:'60',upsBand:'3',bypassHz:60,bypassKA:35,bypassSync:'In sync',kw:160,kva:200,eff:94,dc:220,blocks:22,strings:4,dropV:1,age:1.25,temp:1.1,reserve:10,charge:45,standing:10,hours:10,returnFactor:1.15,capacity:240,dutyCycle:'5 120 .9 5\n10 85 .85 2'},
 'Enter sequential intervals. Include all direct DC loads during discharge in the last column. Ah budget requires verified capacity at this duty and cutoff. Peak throughout holds maximum power across the duty. Variable load uses current steps at 25 °C with a minimum duration of 5 min per step for Leoch and 2 min for CSB. Galaxy VS bypass uses only AC loads. Confirm the bypass is 480 V wye, the unit uses external batteries and all source settings match the site. Enter the worst battery-to-UPS circuit drop at load and count only available, equally loaded strings. Use validated aging, temperature and reserve factors. Recharge uses raw Ah and the charge return factor.',
 (x,project)=>{
 check(!filled(x.upsCheck)||x.upsCheck===upsBattery||x.upsCheck===bypass,'Choose battery duty or Galaxy VS bypass.')
 if(x.upsCheck===bypass)return byScreen(x,project,lines(x.dutyCycle,4,'duty'))
 const v=num(x.dc,'minimum DC'),eta=num(x.eff,'efficiency',1,100)/100,p=num(x.kw,'kW'),s=num(x.kva,'kVA')
 check(p<=s,'Usable UPS kW cannot exceed usable UPS kVA.')
 const duty=lines(x.dutyCycle,4,'duty')
 let ah=0,minutes=0
 const rows=duty.map(([t,w,f,a])=>{
  const kva=w/num(f,'PF',.001,1),i=w*1000/(eta*v)+a
  minutes+=num(t,'minutes')
  ah+=i*t/60
  return [t,w,kva,i,ah,status(w<=p&&kva<=s)]
 })
 const factor=num(x.age,'age',1)*num(x.temp,'temperature',1)*(1+num(x.reserve,'reserve',0)/100)
 const standing=num(x.standing,'steady DC A',0),limit=num(x.charge,'charger')
 const charger=standing+ah*num(x.returnFactor,'charge return',1)/num(x.hours,'recharge hours')
 const supplyOK=charger<=limit&&rows.every(r=>r[5]!=='HOLD')
 const metrics={'Raw Ah':ah,'Adjusted Ah':ah*factor,'Minimum charger A':charger,'Max DC A':Math.max(...rows.map(r=>r[3]))}
 const columns=['min','kW','kVA','DC A','Ah cumulative','UPS review']
 if(!useBatteryTable(x)){
  const capacity=num(x.capacity,'capacity')
  return result({Review:status(supplyOK&&ah*factor<=capacity),...metrics},columns,rows,['Energy budget only. Confirm against the manufacturer discharge tables.'])
 }
 check(typeof x.batteryModel==='string'&&Object.hasOwn(batteries,x.batteryModel),'Choose a supported battery model.')
 check(!filled(x.dischargeMode)||[steady,changing].includes(x.dischargeMode),'Select a supported discharge method.')
 if(x.batteryModel===model400)check([old400,new400].includes(x.lhrSheet),'Confirm the Leoch LHR12400W sheet revision before calculating. Older cases did not record this field.')
 const sheet=x.batteryModel===model400?x.lhrSheet:x.batteryModel
 const b=sheet===new400?{...batteries[model400],watts:updated400}:batteries[x.batteryModel]
 const blocks=exact(x.blocks,'series block count',1,1000),strings=exact(x.strings,'available parallel strings',1,1000)
 const drop=num(x.dropV,'maximum circuit drop V',0),cutoff=(v+drop)/(6*blocks)
 // Ceiling at each axis. Tolerate only arithmetic noise from summing intervals.
 const le=(a,b)=>a<=b*(1+1e-13)
 function index(axis,value,label){
  const j=axis.findIndex(n=>le(value,n))
  check(j>=0&&le(axis[0],value),x.batteryModel+' requires '+label+' within '+axis[0]+'–'+axis.at(-1)+'. No extrapolation.')
  return j
 }
 const r=index(b.ends,cutoff,'(minimum bus V + drop V) / (6 × series blocks) in V/cell')
 const c=index(b.minutes,minutes,'total duty in minutes')
 // The inverter draws maximum current at minimum bus voltage. Bound direct
 // DC loads independently at maximum published charge voltage per block.
 const peak=Math.max(...duty.map(([,kw,,dcA])=>kw*1000/eta*(1+drop/v)+dcA*b.upperV*blocks))
 check(peak>0,'Enter at least one nonzero discharge load.')
 const design=peak*factor,perBlock=b.watts[r].map(w=>w*(b.perCell?6:1))
 const need=design/(perBlock[c]*blocks)
 check(need<=Number.MAX_SAFE_INTEGER,'Required string count exceeds numerical range.')
 const count=le(need,Math.floor(need))?Math.floor(need):Math.ceil(need)
 const bankW=perBlock.map(w=>w*blocks*strings)
 const last=b.minutes.filter((_,j)=>le(design,bankW[j])).at(-1)
 const discharge=count<=strings,maxCharge=b.chargeA*strings
 const chargeOK=le(limit-standing,maxCharge)
 const revision=x.batteryModel===model400?sheet:b.perCell?old400:'RA260131'
 const sharedNotes=[
  !chargeOK?'Charger limit less persistent DC load exceeds the battery charge limit. Verify current limiting.':'',
  charger>limit?'Insufficient charger current for the requested recharge interval.':'',
  'Verify UPS voltage range, string limits, protection, battery condition, temperature and recharge taper separately. The charger check assumes continuous standing load and '+b.chargeA+' A maximum per string at 25 °C.',
  x.batteryModel===model400?'Leoch has issued different discharge tables for this model. Confirm the installed battery matches the selected revision. The online sheet may change.':''
 ]
 if(x.dischargeMode===changing){
  const rating=currentRates[sheet][r]
  const z=dutySections(rows,b.minutes,rating,factor,strings,le)
  const meets=z.whole<=strings
  return result({Review:supplyOK&&meets&&chargeOK?'Screen only':'HOLD','Limiting section':z.limiting,
   'Min strings for discharge':z.whole,'Required strings':z.worst,'Available strings':strings,'Discharge review':status(meets),
   'Battery model':x.batteryModel,'Battery sheet':revision,'Duty min':minutes,'Table min':b.minutes[c],
   'Required V/cell':cutoff,'Table V/cell':b.ends[r],'Table A/string':rating[c],'Max battery charge A':maxCharge,...metrics},
   [...columns,'Required strings','String check'],z.extended,[
   !meets?'Insufficient available strings for the limiting section.':'',
   'Variable load estimate only. Each row ends a section beginning at the start of the duty. The maximum adjusted section sets minimum strings. No runtime or transfer prediction.',
   'EPRI Stationary Battery Guide §6.2.5. Sum changes in DC amperes divided by the published amperes for the duration remaining in that section. Multiply by aging, temperature and reserve factors. AC demand uses minimum UPS bus voltage and minimum inverter efficiency.',
   x.batteryModel+' · '+revision+' · 25 °C constant-current table. The displayed A/string corresponds to total duty rounded up. '+b.url,
   z.rounded?'For in-between durations, load increases round up in time and decreases round down, limiting credit for load shedding.':'',
   'Cutoff rounds up to the next available voltage. Assumes fully charged, matched strings sharing equally. Confirm actual step response, transient voltage dips and battery-specific correction factors with the manufacturer.',
   ...sharedNotes])
 }
 return result({Review:status(supplyOK&&discharge&&chargeOK),'Battery model':x.batteryModel,'Battery sheet':revision,
  'Discharge review':status(discharge),'Min strings for discharge':count,'Longest supported table min':last??'None',
  'Duty min':minutes,'Table min':b.minutes[c],'Required V/cell':cutoff,'Table V/cell':b.ends[r],
  'Table W/block':perBlock[c],'Bank kW at table point':bankW[c]/1000,'Peak battery kW':peak/1000,
  'Adjusted peak kW':design/1000,'Max battery charge A':maxCharge,...metrics},columns,rows,[
  !discharge?'The available strings cannot support the adjusted peak for the full duty at the selected table point.':'',
  ...sharedNotes,
  x.batteryModel+' · 25 °C · '+b.watts[r][c]+(b.perCell?' W/cell × 6':' W per battery')+' · '+b.url,
  'Screening only. Duration and cutoff round up to published points. Supported minutes assume adjusted peak power throughout, fully charged identical strings and equal sharing. Actual runtime may differ.',
  duty.some(row=>row[3]>0)?'Direct DC loads are bounded at '+b.upperV+' V/block. Verify the actual battery voltage stays within that limit.':'',
 ])
},{batteryModel:'Discharge basis',charge:'Recharge'},(k,x)=>{
 if(['upsCheck','upsFrom','evidence'].includes(k))return true
 if(k==='dutyCycle')return !x.upsFrom
 if(k==='upsSeason'||k==='upsMinutes')return !!x.upsFrom
 if(k==='upsDirect')return !!x.upsFrom&&x.upsCheck!==bypass
 if(k==='galaxyKW'&&x.upsFrom)return false
 const forBypass=byFields.some(f=>f[0]===k)
 if(x.upsCheck===bypass)return forBypass&&(k!=='bypassNeutralA'||x.bypassSystem===wye4)
 if(forBypass)return false
 if(k==='lhrSheet')return x.batteryModel===model400
 return k==='capacity'?!useBatteryTable(x):!['blocks','strings','dropV','dischargeMode'].includes(k)||useBatteryTable(x)
})


const manualBattery=math.battery
math.battery=(project,x)=>{
 if(!x.upsFrom)return manualBattery(project,x)
 const {n,kw,pf,dutyCycle,season,fromSheet,minutes,spec}=upsSnapshot(project,x)
 const y={...x,dutyCycle}
 if(x.upsCheck===bypass){
  y.references=[...(x.references||[]),{type:'record',key:n.id}]
  y.galaxyKW=linkKW
  if(!x.syncRecord||x.syncRecord!==syncKey(project,x))y.bypassSync='Unconfirmed'
 }else{
  check(!(spec.kwRated>0&&+x.kw>+spec.kwRated)&&!(n.capacity>0&&+x.kva>+n.capacity),'Usable capacity exceeds the selected UPS nameplate.')
 }
 const z=manualBattery(project,y)
 Object.assign(z.metrics,{'Output loads':n.tag+' · '+D.cases[season],'Output kW':kw,'Output PF':pf,'Interval min':minutes})
 z.notes.unshift('One steady interval using directly assigned output loads only. '+(fromSheet?'Time comes from the equipment runtime field. ':'')+'Verify ride-through duration, actual PF, harmonics and phase balance. Switch to a duty table for changes over time.')
 return z
}

add('window','Protection operating window','Check a breaker, relay or fuse against an inrush or starting envelope and a damage limit on one current base.',
 [list('fast','Earliest operation · A and s'),list('slow','Latest total clearing · A and s'),list('ride','Inrush / starting limit · A and s'),list('damage','Equipment withstand · A and s'),['margin','Required additive margin s',0]],
 {fast:'100 20\n500 2\n2500 .1\n20000 .02',slow:'100 40\n500 5\n2500 .2\n20000 .06',ride:'200 4\n500 1\n1300 .1',damage:'500 9\n2500 .5\n20000 .12'},
 'All envelopes must be on the same primary RMS ampere base. Enter one A and seconds pair per row. Use a single row at the same current in all four tables for a point check, or two or more rows per curve for log–log interpolation. Starting must end before earliest operation. Latest total clearing must precede the withstand limit. Verify damage limits and inrush envelopes. Dynamic simulation and instantaneous energy selectivity remain separate.',
 x=>{
 const sets=[x.fast,x.slow,x.ride,x.damage]
 if(sets.some(v=>!String(v).trim().includes('\n'))){
  const points=sets.map(v=>lines(v,2,'point check',1e-12))
  check(points.every(a=>a.length===1&&a[0][0]===points[0][0][0]),'Use one matching current in all four tables, or at least two points per curve.')
  const i=points[0][0][0],[operate,clear,start,limit]=points.map(v=>v[0][1]),margin=num(x.margin,'margin',0)
  check(operate<=clear,'Earliest operation exceeds latest clearing.')
  const rows=[['Start',i,start,operate],['Damage',i,clear,limit]].map(row=>{
   const d=row[3]-row[2]
   return [...row,d,status(d>0&&d+1e-12>=margin)]
  })
  return result({'Review':rows.every(q=>q[5]==='Within inputs')?'Point only':'HOLD','Ride-through margin s':rows[0][4],'Damage margin s':rows[1][4]},['Check','A','Earlier s','Later s','Margin s','Review'],rows,['Only the supplied current was checked. Include interruption time in total clearing. Check the full operating range separately.'])
 }
 const f=curve(x.fast,'operate'),s=curve(x.slow,'clear'),a=curve(x.ride,'start'),d=curve(x.damage,'damage')
 const cross=(u,v,lo,hi,margin)=>math.coord({}, {down:u,up:v,lo,hi,margin,scale:1})
 check(f[0][0]===s[0][0]&&f.at(-1)[0]===s.at(-1)[0],'Match the device curves’ first and last currents.')
 const order=cross(x.fast,x.slow,f[0][0],f.at(-1)[0],0)
 check(order.metrics['Minimum interval s']>=-1e-10,'Earliest operation exceeds latest clearing.')
 const pairs=[cross(x.ride,x.fast,a[0][0],a.at(-1)[0],x.margin),cross(x.slow,x.damage,d[0][0],d.at(-1)[0],x.margin)]
 return result({'Review':status(pairs.every(z=>z.metrics['Interval review']==='Within inputs')),'Ride-through margin s':pairs[0].metrics['Minimum interval s'],'Damage margin s':pairs[1].metrics['Minimum interval s']},['Check','A','Earlier s','Later s','Margin s','Review'],pairs.flatMap((z,j)=>z.rows.map(([i,,t,u,m,b])=>[j?'Damage':'Start',i,t,u,m,b])),['Comparison covers only the supplied starting and damage domains.'])
})
add('supports','Tray support & raceway fill','Check compartment widths, support loading or ordinary conduit fill.',
 [sel('application','Application',['Tray','Conduit']),['idmm','Actual inside Ø mm'],['width','Usable tray width mm'],['barrier','Divider thickness mm'],['span','Actual span m'],['maxspan','Rated span m'],['limit','Cable load kg/m at span'],['dead','Tray plus added loads kg/m'],['point','Support rating kN'],['reserve','Reserve % of allowance',0],list('groups','Each group · quantity, OD mm, kg/m each, clear gap mm, compartment mm')],
 {width:600,barrier:5,span:3,maxspan:3,limit:60,dead:14,point:2,reserve:10,idmm:140,groups:'5 28 2 15 300\n8 20 1.1 8 280'},
 'Tray assumes one rectangular compartment per group and one layer. Gap is between adjacent cables only. Enter an approved cable load for the span, and an interior support with one full tributary span, static distributed loading. Conduit uses the ordinary NEC Chapter 9 count screen for circular conductors or cables. Include grounds and use 0 for both trailing inputs in conduit. Check count rules and actual products. No special nipple relief.',
 x=>{
 check(['Tray','Conduit'].includes(x.application),'Choose a support or conduit application.')
 const tray=x.application==='Tray',f=1-num(x.reserve,'reserve',0,99)/100
 const a=lines(x.groups,5,'group'),rows=[]
 let w=0,mass=0,area=0,n=0,largest=[]
 for(const [q,d,m,g,w0] of a){
  exact(q,'count',1,5000);num(d,'diameter');n+=q;mass+=q*m;area+=q*pi*sq(d)/4
  largest.push(d);if(q>1)largest.push(d)
  if(tray){
   w+=num(w0,'compartment width');const s=q*d+(q-1)*g
   rows.push([rows.length+1,s,w0*f,q*m,status(s<=w0*f)])
  }
 }
 if(!tray){
  const id=num(x.idmm,'conduit ID'),fill=n===1?53:n===2?31:40,used=400*area/(pi*id*id)
  const pair=largest.sort((a,b)=>b-a).slice(0,2).reduce((a,b)=>a+b,0)
  return result({Review:status(used<=fill*f&&pair<=id),'Count':n,'Limit %':fill,'Actual %':used,'Minimum ID mm':Math.max(pair,sqrt(400*area/(pi*fill*f)))},[],[],['Ordinary fill screen. Verify packing, jamming, pulling tension, bends and derating.'])
 }
 const width=num(x.width,'tray width'),span=num(x.span,'span'),kg=num(x.dead,'dead load',0)+mass,reaction=kg*span*.00980665
 w+=(a.length-1)*num(x.barrier,'divider',0)
 const valid=span<=num(x.maxspan,'rated span')&&mass<=num(x.limit,'allowable payload')*f&&reaction<=num(x.point,'support kN')&&width>=w&&rows.every(r=>r.at(-1)==='Within inputs')
 return result({Review:status(valid),'Support kN':reaction,'Payload kg/m':mass,'Occupied width mm':w,'Unused width mm':width-w},['Group','Required mm','Budget mm','kg/m','Spacing'],rows,['Check cover loads, fittings, support geometry, environmental loads and compartment fill under the applicable tray rules.'])
 },{},(k,x)=>k==='idmm'?x.application==='Conduit':!['width','barrier','span','maxspan','limit','dead','point'].includes(k)||x.application==='Tray')
// Balanced constant-PQ nodal study. Each voltage source has a finite positive-sequence impedance.
add('mesh','Parallel sources & loops','Link the connected network or enter one common voltage base manually.',
 [sel('driveCase','Drive state',['Motoring','Linked braking','Saved braking']),['brakeCases','Braking cases',[]],['groupSink','Combined AC absorption kW'],['volts','Nominal line V'],['low','Low alert %',95],['high','High alert %',105],list('sources','Sources · bus, V %, angle °, R mΩ, X mΩ, rating A'),list('branches','Lines · from bus, to bus, R mΩ, X mΩ, rating A'),list('demands','Loads · bus, kW, kvar')],
 {volts:480,low:95,high:105,sources:'1 100 0 3 14 1200\n2 100 0 5 16 1200',branches:'1 3 2 3 700\n2 3 3 4 700\n1 2 2 2 900',demands:'3 480 230\n2 120 45'},
 'Project import refers impedances to the lowest voltage at nominal ratios. Manual rows use one voltage level. Number buses consecutively from 1. Use signed kvar or a lagging or leading displacement power factor for consuming loads. Use kvar for export. Blank current ratings skip only the utilization check. The editable 95% and 105% alerts are study assumptions. Enter 0 for both source R and X only for a fixed ideal voltage bus. Leave unknown values blank. Enter positive-sequence impedance per phase and lump source impedance behind each fixed internal voltage. Enter a zero load for an unloaded case. Omit the branch list for parallel sources on one bus. No AVR, droop, transient stability or synchronism check. Verify phasing and switching feasibility separately.',
 x=>{
 const V=num(x.volts,'volts')/rt,low=num(x.low,'low',10,100),high=num(x.high,'high',100,150)
 // A dash explicitly omits the rating. Never use a placeholder ampacity.
 const parse=(raw,n,label)=>String(raw??'').trim().split(/\r?\n/).map((r,j)=>{
  const a=r.trim().split(/\s+/),name=label+' '+(j+1)
  check(j<300&&a.length===n,'Complete '+name+'.')
  const tail=a.pop(),values=a.map((v,h)=>num(v,name+' '+(label==='load'?['bus','kW']:label==='source'?['bus','voltage %','angle','R','X']:['from bus','to bus','R','X'])[h],-1e8))
  if(label!=='load')return [...values,tail==='-'?null:num(tail,name+' rating')]
  if(!/^[LC]/.test(tail))return [...values,num(tail,name+' kvar',-1e8)]
  const pf=num(tail.slice(1),name+' PF',1e-8,1)
  check(values[1]>0,'Enter positive kW for '+name+' or use signed kvar.')
  const q=values[1]*Math.sqrt((1-pf)*(1+pf))/pf
  return [...values,num(tail[0]==='C'?-q:q,name+' calculated kvar',-1e8)]
 })
 const src=parse(x.sources,6,'source'),branches=filled(x.branches)?parse(x.branches,5,'line'):[],loads=parse(x.demands,3,'load')
 const index=i=>exact(i,'bus',1,40)-1
 const n=Math.max(...src.map(a=>index(a[0])),...branches.flatMap(a=>[index(a[0]),index(a[1])]),...loads.map(a=>index(a[0])))+1
 const zero=()=>[0,0],vec=()=>Array.from({length:n},zero),Y=Array.from({length:n},vec),rhs=vec(),S=vec()
 const sum=([a,b],[c,d],k=1)=>[a+k*c,b+k*d],mul=([a,b],[c,d])=>[a*c-b*d,b*c+a*d],mag=([a,b])=>Math.hypot(a,b)
 const inv=([a,b])=>{const k=a*a+b*b;check(k>1e-18,'Isolated bus or invalid impedance.');return [a/k,-b/k]}
 const lineset=[],ideal=new Map()
 function link(i,j,r,z,cap,e){
  const a=index(i),b=e?null:index(j),y=inv([num(r,'R',0)/1000,num(z,'X',0)/1000])
  check(a!==b,'Choose two different buses for the line at bus '+i+'.')
  Y[a][a]=sum(Y[a][a],y)
  if(e)rhs[a]=sum(rhs[a],mul(e,y))
  else{Y[b][b]=sum(Y[b][b],y);Y[a][b]=sum(Y[a][b],y,-1);Y[b][a]=sum(Y[b][a],y,-1)}
  lineset.push({a,b,e,y,cap,r})
 }
 src.forEach(([i,v,t,r,z,c])=>{const u=V*num(v,'source %',50,150)/100,deg=num(t,'angle',-180,180)*pi/180;const e=[u*Math.cos(deg),u*Math.sin(deg)]
  if(r===0&&z===0){
   const a=index(i)
   check(!ideal.has(a),'Use a single ideal voltage source per bus.')
   ideal.set(a,{a,e,cap:c})
  }else link(i,0,r,z,c,e)
 })
 branches.forEach(q=>link(...q))
 loads.forEach(([i,P,Q])=>{S[index(i)]=sum(S[index(i)],[P*1000/3,Q*1000/3])})
 const live=new Set(src.map(r=>r[0]))
 for(let j=0;j<n;j++)for(const [a,b] of branches)if(live.has(a)||live.has(b)){live.add(a);live.add(b)}
 for(let j=1;j<=n;j++)check(live.has(j),'Bus '+j+' has no path to a source. Connect it or number buses consecutively from 1.')
 // Fixed voltage boundary. Retain its original current balance for the source current.
 for(const [a,d] of ideal){
  d.row=Y[a];d.rhs=rhs[a];d.load=S[a]
  Y[a]=vec();Y[a][a]=[1,0];rhs[a]=d.e;S[a]=zero()
 }
 // Solve with a pivoted inverse, then check residuals against the original circuit.
 const M=Y.map((row,i)=>row.concat(vec().map((_,j)=>[+(j===i),0])))
 for(let i=0;i<n;i++){
  let b=i
  for(let j=i+1;j<n;j++)if(mag(M[j][i])>mag(M[b][i]))b=j
  ;[M[i],M[b]]=[M[b],M[i]]
  check(mag(M[i][i])>1e-9,'Verify bus numbering and source connectivity.')
  const t=inv(M[i][i]);M[i]=M[i].map(z=>mul(z,t))
  for(let j=0;j<n;j++)if(j!==i){const k=M[j][i];M[j]=M[j].map((z,l)=>sum(z,mul(k,M[i][l]),-1))}
 }
 const dot=(row,v)=>row.reduce((a,z,j)=>sum(a,mul(z,v[j])),zero())
 let u=vec().map(()=>[V,0]),iterations=0
 function injection(i){const [a,b]=mul(S[i],inv(u[i]));return sum(rhs[i],[a,-b],-1)}
 for(;iterations<100;iterations++){
  const J=rhs.map((_,i)=>injection(i)),next=M.map(q=>dot(q.slice(n),J))
  const delta=Math.max(...next.map((z,i)=>mag(sum(z,u[i],-1))))
  u=next
  if(delta<1e-10*V)break
 }
 const err=Math.max(...Y.map((r,i)=>mag(sum(dot(r,u),injection(i),-1))))
 check(iterations<100&&err<.0001,'No converged solution. Check loading, sources and impedances.')
 const usesBrakes=x.driveCase&&x.driveCase!=='Motoring',brake=usesBrakes?x.regen:null
 check(!usesBrakes||brake?.items?.length&&brake.items.every(b=>x.networkBase?.[b.index]?.input),'Relink the project network for braking.')
 const regenNotes=brake?[...brake.notes,...brake.items.map(b=>b.note),'Fundamental power flow. Check reverse power and export restrictions separately.']:[]
 const rows=u.map(([a,b],j)=>{
  const v=Math.hypot(a,b)*100/V
  const meta=x.networkBase?.[j]
  return ['Bus '+(j+1)+(meta?' · '+meta.label+(meta.input?' input':'')+' · '+meta.v+' V':''),v,Math.atan2(b,a)*180/pi,null,null,null,status(v>=low&&v<=high)]
 })
 const recovered={...brake?.metrics}
 for(const b of brake?.items||[]){
  const rms=b.amps*100/rows[b.index][1]
  const key=brake.items.length===1?'Return RMS A':'Return RMS A · '+b.tag
  recovered[key]=rms
  if(brake.flags.length||b.flags.length||rms>b.nominal+1e-8){
   rows[b.index][6]='HOLD'
   recovered['Braking review']='HOLD'
  }
  if(rms>b.nominal+1e-8)regenNotes.push(b.tag+' · above nominal I1 at solved voltage.')
 }
 let loss=0
 for(const {a,b,e,y,cap,r} of lineset){
  const cur=mag(mul(sum(e||u[a],e?u[a]:u[b],-1),y)),kw=3*cur*cur*r/1e6
  loss+=kw
  const amps=x.networkBase?cur*x.volts/x.networkBase[a].v:cur
  if(brake&&e){
   const [ir,ii]=mul(sum(e,u[a],-1),y)
   const pw=3*(u[a][0]*ir+u[a][1]*ii)/1000
   recovered['Source '+(a+1)+' kW']=pw
   if(pw< -1e-7){
    regenNotes.push(x.networkBase[a].label+' · '+(x.networkBase[a].generator?'HOLD · generator reverse power.':'Verify grid export.'))
    rows[a][6]='HOLD';recovered['Braking review']='HOLD'
   }
  }
  rows.push([e?'Source → '+(a+1):(a+1)+' → '+(b+1),null,null,amps,cap==null?null:100*amps/cap,kw,cap==null?'Rating missing':status(amps<=cap)])
 }
 for(const {a,row,rhs:infeed,load,cap} of ideal.values()){
  const [re,im]=mul(load,inv(u[a]))
  const amps=mag(sum(sum(dot(row,u),infeed,-1),[re,-im]))*(x.networkBase?x.volts/x.networkBase[a].v:1)
  rows.push(['Ideal source → '+(a+1),null,null,amps,cap==null?null:100*amps/cap,0,cap==null?'Rating missing':status(amps<=cap)])
 }
 const missing=lineset.filter(l=>l.cap==null).length+[...ideal.values()].filter(d=>d.cap==null).length
 return result({...recovered,...(missing?{'Ratings unchecked':missing}:{}),'Flags':rows.filter(r=>r.at(-1)==='HOLD').length,'Loss kW incl. sources':loss,'Residual A':err,'Iterations':iterations+1},['Item','V %','Angle °','A','Utilization %','Loss kW','Review'],rows,[...regenNotes,ideal.size?'Fixed ideal voltage at bus '+[...ideal.keys()].map(a=>a+1).join(', ')+'. Source impedance and internal losses excluded there.':'',missing?'Voltage and current only where ratings are blank. Add amp ratings to check utilization.':'',x.networkBase?'Nominal ratios, local phase references, sending-side amps. Fixed internal voltages at 100%. Converters represented at their AC inputs. No bypass, harmonics or converter output solution.':'Independent network. Project switch cases and fault duty remain separate.'])
})

return {forms,math,show,sections,arcCurrent,mtzKey,syncKey}
}
if(typeof module!=='undefined')module.exports=advancedStudies
