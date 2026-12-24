// SEL-751 conventional CT inputs. Time is in seconds and AC current in RMS A.
// One definite and one inverse element on the SAME measured quantity.
// See the source list for the exact scope. No output is a device setting.
const Sel48=(()=>{
'use strict'
const sources=[
 ['SEL-751 · 20260910, inputs, contacts and p. 39','https://selinc.com/api/download/10734?id=10734any#page=39'],
 ['SEL-751 · 20240329 manual, Tables 4.20–4.22 (mirror)','https://globalpowerinc.com/assets/library-tech/inst-manuals/relays/sel/sel-relay-im/sel-751_im_20240329.pdf#page=169'],
 ['SEL-751 · current manufacturer documentation','https://selinc.com/products/751/docs/'],
 ['SEL · U3 injection example, p. 9','https://cdn.selinc.com/assets/Literature/Publications/Technical%20Papers/6110_Understanding_Web.pdf#page=9'],
 ['SEL · current settings, Table IV','https://selinc.com/api/download/135603/?lang=en#page=5']
]
// [A,B,p] for TD * ( A/(M^p - 1) + B ). Firmware settings 51_CT = 51_MR = 0.
const laws={
 U1:[.0104,.0226,.02],U2:[5.95,.180,2],U3:[3.88,.0963,2],U4:[5.67,.0352,2],U5:[.00342,.00262,.02],
 C1:[.14,0,.02],C2:[13.5,0,1],C3:[80,0,2],C4:[120,0,1],C5:[.05,0,.04],
 E1:[.0515,.114,.02],E2:[19.61,.491,2],E3:[28.2,.1217,2]
}
const signals={Phase:'P',Residual:'G',Neutral:'N'}
const fields=[
 ['selSignal','Relay quantity','Phase',Object.keys(signals)],
 ['selNom','CT secondary A','5',['5','1']],['selHz','Frequency Hz','60',['60','50']],
 ['selRatio','CT primary ÷ secondary'],['selCurve','51 curve','U3',[...Object.keys(laws),'Off']],
 ['selPickup','51 secondary pickup A'],['selDial','51 time dial'],
 ['selInstant','50 secondary pickup A · blank if off'],['selDelay','50 delay s',0],
 ['selOutput','Closing output','Standard',['Standard','Fast hybrid']],
 ['selExtra','Additional trip path s · enter 0 if none'],['selBreaker','Maximum breaker clearing s'],
 ['selError','CT error ±%'],['selFloor','Additional error ±A primary'],
 ['selMax','Verified CT range up to A primary'],['selLoad','Maximum normal A primary'],
 ['selFaults','Primary test currents A','','lines'],
 ['selProof','Verified CTs, thermal duty, reset, settings and trip path','Unconfirmed',['Unconfirmed','Confirmed']]
]
const show=(k,x)=>k==='relayMode'||k==='evidence'||fields.some(f=>f[0]===k)&&!(x.selCurve==='Off'&&['selPickup','selDial'].includes(k))
const phase=x=>x.selSignal==='Phase'
// SEL paper 6110, published equation example for U3. CT and trip path are illustrative.
// The example is not an assertion that the paper tested an SEL-751.
const demo={
 relayMode:'SEL-751',selSignal:'Phase',selNom:'5',selHz:'60',selRatio:120,selCurve:'U3',selPickup:.5,
 selDial:4.7,selInstant:'',selDelay:0,selOutput:'Standard',selExtra:0,selBreaker:.05,
 selError:0,selFloor:0,selMax:11000,selLoad:24,selProof:'Confirmed',selFaults:'120\n300\n480',
 evidence:'SEL 6110 p. 9 · published U3 equation example. CT, load, breaker and path assumptions are illustrative.'
}
const check=(condition,msg)=>{if(!condition)throw Error(msg)}
const entered=n=>n!=null&&String(n).trim()!==''
const number=(x,name,min=1e-10,max=1e10,step=false)=>{
 check(entered(x)&&['string','number'].includes(typeof x)&&Number.isFinite(+x),'Enter '+name+'.')
 check(+x>=min&&+x<=max,'Check '+name+(max<1e10?' ('+min+'–'+max+')':min?' (positive)':' (zero or higher)')+'.')
 if(step)check(Math.abs(x*100-Math.round(x*100))<1e-8,'Use 0.01 steps for '+name+'.')
 return +x
}
function compile(x){
 check(x.relayMode==='SEL-751','Choose an SEL-751 case.')
 check(!x.references?.length,'Unlink generic inputs before checking an SEL-751 case.')
 check(Object.hasOwn(signals,x.selSignal),'Select the element quantity.')
 const suffix=signals[x.selSignal],has51=x.selCurve!=='Off',has50=entered(x.selInstant)
 check(has51||has50,'Enable a 50 or 51 element.')
 const n=number(x.selNom,'CT secondary A'),hz=number(x.selHz,'frequency')
 check([1,5].includes(n)&&[50,60].includes(hz),'Use a 1 or 5 A model at 50 or 60 Hz.')
 const r=number(x.selRatio,'CT ratio',1,5000)
 check(Number.isInteger(r),'Use a whole-number SEL CT ratio.')
 const iec=String(x.selCurve).startsWith('C')
 check(!has51||Object.hasOwn(laws,x.selCurve),'Choose a supported SEL curve.')
 const i=has51?number(x.selPickup,'51 pickup A',n===1?.05:.25,n===1?4.8:24,true):Infinity
 const td=has51?number(x.selDial,'time dial',iec?.01:.5,iec?1.5:15,true):0
 const j=has50?number(x.selInstant,'50 pickup A',n===1?.05:.25,20*n,true):Infinity
 const d=number(x.selDelay,'50 delay s',0,400,true)
 check(has50||!d,'Clear the 50 delay or enter a pickup.')
 check(['Fast hybrid','Standard'].includes(x.selOutput),'Choose the installed closing output.')
 const contact=x.selOutput==='Standard'?.008:.00005
 const path=number(x.selExtra,'additional trip path s',0)+number(x.selBreaker,'maximum breaker clearing s')
 const error=number(x.selError,'CT error %',0,99.99)/100
 const offset=number(x.selFloor,'absolute CT error A',0)
 const max=number(x.selMax,'verified CT range A'),load=number(x.selLoad,'maximum normal current A',0)
 const lower=a=>Math.max(0,a*(1-error)-offset)/r
 const upper=a=>(a*(1+error)+offset)/r
 const near=a=>(a*r-offset)/(1+error),far=a=>(a*r+offset)/(1-error)
 const linear=n===1?19.2:96
 // Use transient pickup uncertainty for 50. Standard output is already
 // included in the published 50 time. Add its delay only once.
 // Form exact decimal pickup bounds from the 0.01 A setting ticks.
 const min50=has50?(95*Math.round(j*100)-200*n)/10000:Infinity
 const max50=has50?(105*Math.round(j*100)+200*n)/10000:Infinity
 const min51=has51?(95*Math.round(i*100)-200*n)/10000:Infinity
 const first50=Math.max(0,.995*d-.25/hz)
 const last50=1.005*d+.25/hz+1.75/hz+(x.selOutput==='Standard'?.008:0)
 const curve=M=>{
  const [a,b,p]=laws[x.selCurve]
  return td*(b+a/Math.expm1(p*Math.log(M)))
 }
 const issues=[]
 if(x.selProof!=='Confirmed')issues.push('Confirm CT range, thermal duty, settings, full reset and trip path.')
 if(load>max||upper(load)>3*n)issues.push('Check normal current against CT and continuous input limits.')
 if(upper(load)>=Math.min(min50,min51))issues.push('Normal current can reach a pickup band.')
 // The IEC effective range is narrower than the supported setting range.
 if(iec&&(i<.1*n||i>(n===1?1.03:5.165)))issues.push('Outside the IEC effective pickup range.')
 const breaks=[max,near(linear),near(min50),far(max50),near(min51),far(1.2*i),far(2*i),near(30*i),r*i,r*j]
  .filter(a=>Number.isFinite(a)&&a>0).sort((a,b)=>a-b)
 function evaluate(current){
  const a=number(current,'primary test current A')
  const lo=lower(a),hi=upper(a),mult=has51?a/r/i:null
  const nominal=has51&&mult>1&&mult<=30?curve(mult):null
  const raw={amps:a,secondary:a/r,mult,nominal}
  const hold=reason=>({...raw,ok:false,early:null,late:null,clear:null,element:'HOLD',earlyElement:'HOLD',reason})
  if(issues.length)return hold(issues.join(' '))
  if(a>max)return hold('Beyond verified CT range.')
  if(hi>linear)return hold('Above the SEL linear input limit.')
  const possible50=hi>=min50*(1-1e-12),guaranteed50=lo>max50*(1+1e-12)
  // The published 51 operating tolerance uses multiples of the *set*
  // pickup. Check the entire CT envelope, without extrapolating it.
  const top=has51?Math.round(i*100)*30/100:Infinity
  const timed51=has51&&lo>=2*i&&hi<=top
  if(!timed51&&!guaranteed50){
   if(hi<Math.min(min50,min51))return hold('No pickup.')
   return hold((has51?'51 accuracy needs 2–30 × pickup. ':'')+(has50?'50 pickup unconfirmed.':''))
  }
  // Only extend a 51 curve above 30× using 50 if there is no timing gap
  // and the clearing envelope cannot increase at the transition. This
  // also makes endpoint bounding safe for the continuous interval study.
  if(has51&&!timed51){
   if(lo<2*i)return hold('51 timing unbounded below 2 × pickup.')
   if(lower(near(top))<=max50*(1+1e-12)||last50>1.04*curve(30)+1.5/hz+contact)
    return hold('51 above 30 × without a continuous faster 50 bound.')
  }
  // Outside the 51 timing envelope a guaranteed 50 can still clear.
  // An unbounded parallel element prevents claiming a positive minimum.
  const early51=timed51?Math.max(0,.96*curve(hi/i)-1.5/hz):has51&&hi>=min51?0:Infinity
  const late51=timed51?1.04*curve(lo/i)+1.5/hz+contact:Infinity
  const early=Math.min(possible50?first50:Infinity,early51)
  const late=Math.min(guaranteed50?last50:Infinity,late51),clear=late+path
  if(!Number.isFinite(clear)||early>late)return hold('No finite clearing bound.')
  const element=(late===late51?'51':'50')+suffix
  const earlyElement=(possible50&&first50<=early51?'50':'51')+suffix
  const reason=possible50&&!guaranteed50?'50 uncertain · 51 backup':!timed51&&has51?'50 alone bounds clearing':''
  return {...raw,ok:true,early,late,clear,element,earlyElement,reason}
 }
 return {evaluate,breaks:[...new Set(breaks)],issues,r,i,j,n,linear,suffix,near,far,min50,max50,path}
}
function point(x,current){return compile(x).evaluate(current)}
function breaks(x){return compile(x).breaks}
function study(x){
 const cfg=compile(x)
 const raw=String(x.selFaults??'').replace(/(?:\r?\n)+$/,'').split(/\r?\n/)
 check(raw.length<=300&&raw.every(s=>/^ *[+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)? *$/i.test(s)),'Enter one positive primary current per row, up to 300 rows.')
 const points=raw.map(cfg.evaluate)
 const status=points.every(z=>z.ok)?'Screen only':'HOLD'
 const {i,j,r,linear,suffix,near,far,min50,max50}=cfg
 const metrics={Review:status,'Signal':x.selSignal,'51 primary A':Number.isFinite(i)?i*r:'Off','50 primary A':Number.isFinite(j)?j*r:'Off',
  ...(Number.isFinite(j)?{'Possible 50 from A':Math.max(0,near(min50)),'Certain 50 above A':far(max50)}:{}),
  'SEL linear limit A secondary':linear,'Held rows':points.filter(p=>!p.ok).length}
 const columns=['Primary A','Secondary A','51 ×','51 ideal s','Earliest relay s','Latest contact s','Latest clear s','Bounds from','Review']
 const rows=points.map(p=>[p.amps,p.secondary,p.mult,p.nominal,p.early,p.late,p.clear,p.element,p.reason||(p.ok?'Screen only':'HOLD')])
 const notes=[
  'SEL-751 · 50'+suffix+' / 51'+suffix+'. The ideal curve excludes all tolerances. Each current is a separate fully reset test. Verify enabled elements, unblocked torque control, zero 51 time adder and minimum response, direct trip and correct firmware.',
  x.selSignal==='Residual'?'Use primary residual 3I₀ and the phase CT ratio. Include phase CT mismatch and spill in the absolute error. Verify each phase channel separately.':x.selSignal==='Neutral'?'Use current through the separate neutral CT and its ratio.':'Use the maximum phase current through this relay.',
  'Confirm CT limits and error at the actual burden, asymmetry and fault duration. Standard 1 or 5 A inputs only. Check input thermal duty, clipping, CT saturation, transient overreach and actual output burden separately.',
  '51 uses the full CT interval within 2–30 × pickup, adding 4% and 1.5 cycles. 50 uses ±5% plus 0.02 In, timer tolerance and the published contact-inclusive response. Earliest operation credits no contact or breaker delay. A zero lower bound prevents a positive coordination claim.',
  'Latest clear includes the external trip path and breaker. Fast hybrid contact data apply to closing into resistive loads. Include any verified additional delay in the trip path. Excludes reset memory, interlocking and evolving currents.'
 ]
 if(!entered(x.evidence))notes.push('Record settings source and revision before relying on the study.')
 return {metrics,columns,rows,notes}
}
return {fields,show,phase,sources,demo,compile,point,breaks,study}
})()
if(typeof module!=='undefined')module.exports=Sel48
