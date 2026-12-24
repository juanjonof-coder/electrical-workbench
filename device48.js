// Eaton Bussmann, Selecting Protective Devices 3002 (2017), section 4.2.5.
// The ratio table applies to fuse pairs. It supplies no operating times.
const Device48=(()=>{
'use strict'
const mode='Bussmann fuse path'
const handbook='https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/technical-literature/bus-ele-br-3002-spd-2017.pdf'
const sources=[
 ['Eaton · 3002 fuse examples',handbook+'#page=79'],
 ['Eaton · 3002 ratio table',handbook+'#page=81'],
 ['LPS-RK to 60 A · 1001','https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/data-sheets/bus-ele-ds-1001-lps-rk-0-60a.pdf'],
 ['LPS-RK 70–600 A · 1002','https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/data-sheets/bus-ele-ds-1002-lps-rk-70-600a1.pdf'],
 ['LPJ to 60 A · 1006','https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/fuses-made-simple/bus-ele-ds-1006-lpj-0-60.pdf'],
 ['LPJ 70–600 A · 1007','https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/data-sheets/bus-ele-ds-1007-lpj-70-600.pdf'],
 ['KRP-C 601–2000 A · 1008','https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/data-sheets/bus-ele-ds-1008-krp-c-601-2000.pdf'],
 ['KRP-C 2001–6000 A · 1009','https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/data-sheets/bus-ele-ds-1009-krp-c-2001-6000.pdf'],
 ['FRS-R to 60 A · 1017','https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/data-sheets/bus-ele-ds-1017-frs-r%281-10-60%29a.pdf'],
 ['FRS-R 65–600 A · 1018','https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/bussmann-series-branch-circuit-fuses/class-rk5/bus-ele-ds-1018-frs-r-65-600a.pdf'],
 ['JKS to 60 A · 1026','https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/data-sheets/bus-ele-ds-1026-jks-1-60a.pdf'],
 ['JKS 70–600 A · 1027','https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/fuses-made-simple/bus-ele-ds-1027-jks-70-600a.pdf'],
]
const K='KRP-C-SP',L='LPS-RK-SP',J='LPJ-SP',F='FRS-R',Q='JKS'
// Rows are upstream, columns downstream. Blank combinations have no published ratio.
// Figure 4.2.5.a. Only the five named non-indicating, 600 Vac families are included.
const minimum={
 [K]:{[K]:2,[J]:2,[L]:2,[F]:4,[Q]:2},
 [J]:{[J]:2,[L]:2,[F]:8,[Q]:3},
 [L]:{[J]:2,[L]:2,[F]:8,[Q]:3},
 [F]:{[J]:1.5,[L]:1.5,[F]:2,[Q]:1.5},
 [Q]:{[J]:3,[L]:3,[F]:8,[Q]:3}
}
const families=Object.keys(minimum)
const standard='70 80 90 100 110 125 150 175 200 225 250 300 350 400 450 500 600'
const data=[
 [1008,K,'601 650 700 750 800 801 900 1000 1100 1200 1350 1400 1500 1600 1800 1900 2000'],
 [1009,K,'2001 2400 2500 3000 3500 3800 4000 4500 5000 6000'],
 [1006,J,'1 1-1/4 1-6/10 1-8/10 2 2-1/4 2-1/2 2-8/10 3 3-2/10 3-1/2 4 4-1/2 5 5-6/10 6 7 8 9 10 12 15 17-1/2 20 25 30 35 40 45 50 60'],
 [1007,J,standard],
 [1001,L,'1/10 2/10 3/10 4/10 1/2 6/10 8/10 1 1-1/8 1-1/4 1-4/10 1-1/2 1-6/10 1-8/10 2 2-1/4 2-1/2 2-8/10 3 3-2/10 3-1/2 4 4-1/2 5 5-6/10 6 6-1/4 7 8 9 10 12 15 17-1/2 20 25 30 35 40 45 50 60'],
 [1002,L,standard],
 [1017,F,'1/10 1/8 15/100 2/10 1/4 3/10 4/10 1/2 6/10 8/10 1 1-1/8 1-1/4 1-4/10 1-1/2 1-6/10 1-8/10 2 2-1/4 2-1/2 2-8/10 3 3-2/10 3-1/2 4 4-1/2 5 5-6/10 6 6-1/4 7 7-1/2 8 9 10 12 15 17-1/2 20 25 30 35 40 45 50 60'],
 [1018,F,'65 70 75 80 90 100 110 125 150 175 200 225 250 300 350 400 450 500 600'],
 [1026,Q,'1 2 3 4 5 6 8 10 12 15 20 25 30 35 40 45 50 60'],
 [1027,Q,standard]
]
const classes={[K]:'L',[L]:'RK1',[J]:'J',[F]:'RK5',[Q]:'J'}
const ratings=new Map(families.map(k=>[k,new Map()]))
for(const [sheet,family,list] of data)for(const item of list.split(' ')){
 const [n,d=1]=item.split('/'),[a,b=0]=n.split('-').reverse()
 const amps=+b+(+a)/(+d)
 const part=family.endsWith('-SP')?family.slice(0,-2)+item+'SP':family+'-'+item.replace('-',' ')
 // Class RK1 and RK5 both use R-size clips. Compare the actual case groups.
 const size=(family===K?[800,1200,1600,2000,2500,3000,4000,5000,6000]:[30,60,100,200,400,600]).find(s=>s>=amps)
 const ir=[K,J,L].includes(family)?300:200
 ratings.get(family).set(amps,{amps,part,ir,sheet,family,shell:classes[family][0]+size})
}
const stages=['Main','Feed','Branch']
const fields=[
 ['fuPath','Fuse circuit','','fuPath'],
 ['fuLevels','Fuses in series','2',['2','3']],
 ['fuVolts','System V AC'],
 ...stages.flatMap((name,j)=>{
  const key='fu'+name,label=['Upstream','Feeder','Branch'][j]
  return [[key,label+' fuse','Choose family',['Choose family',...families]],[key+'A',label+' rating A'],[key+'KA',label+' fault kA RMS sym.']]
 })
]
function show(k,x){
 return k==='fuPath'||(!x.fuPath&&(!k.startsWith('fuBranch')||String(x.fuLevels)==='3'))
}
// 3002 Fig. 4.2.4.2.b. 480 V is an illustrative selection in the published range.
// 200 kA is the envelope limit in the figure, not a measured site duty.
const example={fuLevels:'3',fuVolts:480,fuMain:K,fuMainA:800,fuMainKA:200,fuFeed:L,fuFeedA:400,fuFeedKA:200,fuBranch:L,fuBranchA:200,fuBranchKA:200}
const examples=[
 ['Original path',{coordMode:mode,...example,fuFeed:F,fuBranch:F}],
 ['Partial upgrade',{coordMode:mode,...example,fuBranch:F}],
 ['Low-Peak path',{coordMode:mode,...example}]
]
const requireInput=(v,s)=>{if(!v)throw Error(s)}
function positive(v,label){
 requireInput((typeof v==='number'||typeof v==='string'&&/^\+?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v.trim()))&&Number.isFinite(+v)&&+v>0,'Check '+label+'.')
 return +v
}
function device(family,rating,duty,label){
 const list=ratings.get(family)
 requireInput(list,'Select a Bussmann family for the '+label.toLowerCase()+' fuse.')
 const a=positive(rating,label+' fuse A'),ref=list.get(a)
 if(!ref){
  const values=[...list.keys()],lo=values.findLast(v=>v<a),hi=values.find(v=>v>a)
  throw Error(family+' · '+a+' A is outside the catalog list. Nearby ratings in A include '+[lo,hi].filter(Boolean).join(' and ')+'.')
 }
 return {...ref,duty:positive(duty,label+' available fault kA RMS symmetrical')}
}
const design=()=>typeof module==='undefined'?Design:require('./engineering.js')
function pairs(p){
 const D=design(),list=[]
 for(const n of p.nodes){
  const records=D.circuits(p,n)
  for(const branch of records){
   if(branch.main||branch.tie||!branch.bus||branch.dev.type!=='Fuse')continue
   const main=records.find(r=>r.main&&r.bus.id===branch.bus.id)
   if(main?.dev.type==='Fuse')list.push({main,branch})
  }
 }
 return list
}
function options(p){
 const empty=[['','Enter fuse path']]
 if(!p?.nodes?.length||!p.devices)return empty
 try{return empty.concat(pairs(p).map(({branch:r})=>[r.key,r.bus.label+' · main → '+r.label]))}
 catch{return empty}
}
function projectPair(p,key){
 const D=design()
 requireInput(p?.nodes?.length&&p.devices&&!p.pending?.length,'Review the selected fuse circuit and pending edits.')
 const found=pairs(p).filter(t=>t.branch.key===key)
 requireInput(found.length===1,'Reselect a fused main and outgoing circuit on the same bus.')
 const {main,branch}=found[0],id=main.bus.id,n=branch.n
 const net=D.route(p),q=net.items.get(id)
 requireInput(net.valid&&q?.live&&+n.phases===3&&net.loose.length===0,'Resolve the active three-phase supply and load assignments.')
 if(branch.load){
  requireInput(+branch.x.phase===3&&+branch.x.voltage===+n.volts&&q.loads.includes(branch.x),'Use a three-phase load at bus voltage.')
 }else{
  const feeds=net.lines.filter(l=>!l.tie&&l.from?.id===id&&l.to?.n===branch.x)
  requireInput(feeds.length===1&&feeds[0].closed,'Check the feeder position or select a single outgoing circuit.')
 }
 const duty=D.faults(p,net).get(id)
 requireInput(duty?.total>0&&!duty.error&&!duty.motor,'Resolve bus fault duty and exclude additional sources. Motor contribution requires a separate study.')
 let source=q
 while(source){
  const e=source.incoming[0]
  requireInput(source.incoming.length===1&&!e.tie&&!D.electronic(source.n)&&D.kind(source.n)!=='generator','Use one radial utility path without closed ties.')
  if(e.source)break
  source=net.items.get(e.from.id)
 }
 requireInput(source&&D.kind(source.n)==='utility','Link an explicit utility source.')
 const volts=positive(n.volts,'bus V')
 const chain=[main,branch].map(({dev:d,label})=>{
  const a=positive(d.trip,label+' fuse A')
  const sku=String(d.model||'').trim().toUpperCase().replace(/^(?:EATON\s+)?(?:BUSSMANN(?:\s+SERIES)?\s+)?/,'')
  const ref=families.map(f=>ratings.get(f).get(a)).find(v=>v&&(v.part===sku||v.part.replace(' ','-')===sku))
  requireInput(ref,label+' · check Eaton Bussmann catalog number and rated amps in Protection. Use the full code, e.g. LPJ-100SP.')
  const group=String(d.fuseClass||'').toUpperCase().replace(/^(?:UL\s+)?CLASS\s*/,'').trim()
  requireInput(group===classes[ref.family]&&+d.poles===3&&+d.volts===600,label+' · verify Class '+classes[ref.family]+', 3 poles and 600 Vac fuses.')
  requireInput(+d.interrupt===ref.ir,label+' · verify the '+ref.ir+' kA interrupting rating in Protection.')
  return {...ref,duty:duty.total}
 })
 const flags=[]
 if(!Number.isFinite(+n.sccr)||!(n.sccr>0&&duty.total<=+n.sccr))flags.push('Confirm assembly SCCR at this fault level.')
 if(p.powerStudies?.sequence){
  const api=typeof module==='undefined'?BifilarStudies:require('./power-tools.js')
  const records=api.sequenceReviews(p).get(id)||[]
  if(records.some(r=>r.hold||!Number.isFinite(r.value)||r.value>200))flags.push('Resolve the linked sequence study. Check SCCR and the 200 kA table limit in every case.')
 }
 return {chain,volts,flags,note:q.label+' · active three-phase fault duty at the common bus. Both fuses use this value. Check every other fault type, source case, supply-side impedance and assembly rating independently.'}
}
function evaluate(volts,chain,flags=[],note=''){
 const rows=[]
 const checks=[]
 if(volts>600)flags.push('System exceeds the 600 Vac fuse rating.')
 for(const part of chain){
  if(part.duty>part.ir)flags.push(part.part+' interrupting duty exceeded.')
  if(part.duty>200)flags.push(part.part+' fault exceeds the 200 kA table scope.')
 }
 for(let j=1;j<chain.length;j++){
  const a=chain[j-1],b=chain[j],need=minimum[a.family][b.family],why=[]
  const ratio=a.amps/b.amps
  if(b.duty>a.duty)why.push('Check increasing fault duty or another source')
  if(need===undefined)why.push('No table cell')
  else if(Math.round(1000*a.amps)<need*Math.round(1000*b.amps))why.push('Ratio too low')
  if(a.shell===b.shell)why.push('Same case size · consult Eaton')
  if(a.duty>a.ir||b.duty>b.ir||a.duty>200||b.duty>200||volts>600)why.push('Review duty')
  checks.push(why.length===0)
  rows.push([a.part,b.part,ratio,need??'—',a.duty,b.duty,a.ir,b.ir,why.length?'HOLD · '+why.join('. '):'Within table'])
 }
 const docs=[...new Set(chain.map(d=>d.sheet))]
 return {metrics:{'Fuse review':flags.length||checks.includes(false)?'HOLD':'Screen only',
  'Pairs within table':checks.filter(Boolean).length+' / '+checks.length,'System V AC':volts,
  'Table ceiling kA':200,'Smallest IR margin kA':Math.min(...chain.map(u=>u.ir-u.duty))},
  columns:['Line fuse','Load fuse','Ratio','Minimum','Line kA','Load kA','Line IR kA','Load IR kA','Review'],rows,
  notes:[note,...flags,'Eaton Bussmann 3002 · Fig. 4.2.5.a and data sheets '+docs.join(', ')+'. Ratios are upstream A divided by downstream A. Duties are RMS symmetrical at each fuse.',
   'Use these exact 600 Vac catalog numbers in a single radial path at one voltage. No parallel feeds, transformer between fuses or additional fault contributions. Verify assembly ratings, load protection and every operating case.',
   'A hold means selectivity remains unverified. Consult Eaton for exceptions. The table supplies no clearing times for arc flash.'].filter(Boolean)}
}
function run(x,p){
 if(x.fuPath){
  const {volts,chain,flags,note}=projectPair(p,x.fuPath)
  return evaluate(volts,chain,flags,note)
 }
 requireInput(['2','3'].includes(String(x.fuLevels)),'Choose two or three fuses in series.')
 const volts=positive(x.fuVolts,'system V AC')
 const chain=stages.slice(0,+x.fuLevels).map(k=>device(x['fu'+k],x['fu'+k+'A'],x['fu'+k+'KA'],k))
 return evaluate(volts,chain)
}
return {mode,fields,show,run,example,examples,sources,options}
})()
if(typeof module!=='undefined')module.exports=Device48
