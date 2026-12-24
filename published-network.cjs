// Node, offline. These are reproducible reference checks, not field certifications.
'use strict'
const A=require('./power-tools'),M=require('./modes'),D=require('./engineering'),F=require('./feeder33'),assert=require('node:assert/strict')
const near=(a,b,tol=1e-7)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=tol,a+' vs '+b+' +/- '+tol)
// EE75T3H. Manufacturer nameplate facts. Check omissions instead of inventing loss data.
// https://www.se.com/us/en/faqs/FA274413/
// https://www.se.com/ca/en/product/EE75T3H/transformer-dry-type-75kva-3-phase-480v-delta-primary-208y-120v-secondary-20d-150c-rise/
const tx={id:'T',tag:'T',kind:'Transformer',capacity:75,inlet:480,phases:3,volts:208,frequency:60,spec:{maker:'Schneider Electric',model:'EE75T3H',z:3.7,sheet:'FA274413',revision:'2026-04-20',verified:'Vendor'}}
const one={nodes:[tx],loads:[]}
const asset=A.run('assets',one,{filter:'EE75T3H'})
assert.equal(asset.metrics.Assets,1);assert.match(asset.rows[0].at(-1),/performance loss data/)
near(D.profile(one,tx).secondary,208.18,.01)
near(D.profile(one,tx).primary,90.21,.01)
// Riello, white paper 06-2020, p. 4, redundant 500 kVA bank and 200 kVA pair.
// https://www.riello-ups.com/uploads/file/393/3393/Riello_UPS_WhitePaper_UPS_for_DataCenter_06-20_EN_.pdf#page=4
for(const [n,size,total] of [[3,500,1000],[2,200,200]]){
 const a=M.calculate('security',[n,size,total])
 near(a['Remaining kVA'],total);near(a['Headroom kVA'],0)
 near(M.calculate('assets',[total,(n-1)*size])['Loading %'],100)
}
// Schneider Electrical Installation Guide Fig. A12. Aggregate balanced representation
// for the supply, with equal PF. No assertion about individual apartment phases.
// https://www.electrical-installation.org/enwiki/Diversity_factor
const p={nodes:[{id:'U',tag:'U',kind:'Utility',phases:3,volts:400}],loads:[],factors:{C:.46}}
for(const [i,count] of [6,4,5,6,4].entries()){
 const tag='F'+i
 p.nodes.push({id:tag,tag,kind:'Panel',volts:400,phases:3,parent:'U'})
 for(let j=0;j<count;j++)p.loads.push({id:tag+j,tag:tag+j,bus:tag,kw:6,unit:'kVA',pf:1,voltage:400})
}
const demand=A.run('demand',p,{growth:0,spare:0})
near(demand.rows[0][4],150);near(demand.metrics['Peak kVA'],69)
near(M.calculate('demand',[69,1])['Demand kVA'],69)
near(M.calculate('mesh',[69,1,400])['Line current A'],100,.5)
// Additional contingencies derived from published floor data, not reported outages.
const outage=A.run('security',p,{season:'s',outages:'All paths'})
near(outage.metrics['Worst lost kW'],69)
for(const [i,installed] of [36,24,30,36,24].entries())near(outage.rows.find(r=>r[0]==='Out · F'+i)[4],.46*installed)
// Grainger & Stevenson Power System Analysis pp. 486–487. 100 MVA, 345 kV.
// https://uodiyala.edu.iq/uploads/PDF%20ELIBRARY%20UODIYALA/EL23/power_system_analysis_stevenson.pdf#page=511
const seq={volts:345000,r1:0,x1:.1696*345**2/100,r2:0,x2:.1696*345**2/100,r0:0,x0:.1999*345**2/100,rn:0,xn:0,rf:0,xf:0,pre:100,cycles:3,hz:60}
near(A.run('sequence',{},seq).rows[2][1],.931,.0005)
// Schneider 2010 G37, 420 V. Test published total R, X and formula. Kiloampere
// captions are coarse estimates (up to 2.6% different), not exact solver targets.
// https://fr.electrical-installation.org/frw/images/0/0a/G-Sizing-and-protection-of-conductors.pdf#page=28
for(const [r,x,caption,expected] of [[2.41,8.85,26,26.43697],[2.41,10.5,22,22.50873],[26.1,18.5,7.4,7.57972],[71.1,20.1,3.2,3.28189]]){
 const a=A.run('sequence',{},{...seq,volts:420,r1:r/1000,x1:x/1000})
 near(a.metrics['3φ kA'],expected,.00001)
 near(M.calculate('sequence',[420,Math.hypot(r,x)/1000])['Symmetrical kA'],expected,.00001)
 console.log('G37 published',caption,'calculated',expected,'kA')
}
// DTU Table 4.2 plus cross-check of layout 3 against published EP row 0.9413 pu.
// https://backend.orbit.dtu.dk/ws/portalfiles/portal/127819197/report_reconfiguration_networks_final.pdf#page=37
// https://scispace.com/pdf/fast-optimal-network-reconfiguration-with-guided-4c2gzik2xh.pdf#page=8
// DTU lists 11.897 kV in its final row. This remains a reference discrepancy.
for(const [i,[loss,min]] of [[202.683,11.559],[139.554,11.873],[139.981,.9413*12.66]].entries()){
 const m=F.solve(A,i)
 near(m.min,min,.001);near(m.loss,loss,.01)
 const nodes=F.loads.map((_,j)=>({id:'B'+(j+1),tag:'B'+(j+1),volts:12660,kind:j?'Panel':'Utility',phases:3}))
 const loads=F.loads.map(([kw,q],j)=>({id:'L'+j,tag:'L'+j,bus:nodes[j].tag,kw,pf:kw/Math.hypot(kw,q),voltage:12660})).slice(1)
 const grid={nodes,loads,impedances:{}},seen=new Set([1])
 const imp={}
 for(const a of seen)F.lines.forEach(([u,v,r,x],j)=>{
  if(m.open.includes(j+1)||a!==u&&a!==v)return
  const b=a===u?v:u
  if(seen.has(b))return
  nodes[b-1].parent=nodes[a-1].tag;seen.add(b);imp[b]={mode:'Manual',r,x}
 })
 assert.equal(seen.size,33)
 D.edges(grid).forEach((e,j)=>{if(j)grid.impedances[e.id]=imp[j+1]})
 const f=A.run('flow',grid,{season:'installed',slack:100,low:95,high:105})
 near(f.metrics['Loss kW'],m.loss,1e-5)
 for(const r of f.rows)near(r[1]/1000,m.volts[+r[0].slice(1)-1],1e-6)
 near(M.calculate('flow',[12660,1000*m.min])['Bus voltage %'],f.metrics['Lowest V %'],1e-5)
 console.log('Layout',i+1,'kW',m.loss,'minimum kV',m.min,'bus',m.at)
}
assert.throws(()=>A.mesh({},{...F.inputs(0),sources:'1 100 0 0 0 -\n1 100 0 0 0 -'}),/single ideal/)
const fixed=A.mesh({},{...F.inputs(0),volts:400,demands:'1 69 0',branches:''})
near(fixed.rows.at(-1)[3],100,.5)
console.log('Asset, security, demand, sequence, radial and loop reference checks complete')
// Vargas Table 2, all five ties closed, numbering starts at 0 in the paper.
// https://es.scribd.com/document/366247445/Reconfiguracion-de-Red-Radial-Minimizando-Perdidas-Walter-Vargas
const closed=F.solve(A,3)
near(closed.loss,123.29,.005);near(closed.min/12.66,.953,.0005);assert.equal(closed.at,32)
console.log('Fully meshed',closed.loss,'kW',closed.min/12.66,'pu')
const linked=A.mesh({},{...F.inputs(0),volts:480,sources:'1 100 0 0 0 100',branches:'1 2 1 2 100',demands:'2 480 0',networkBase:[{label:'HV',v:13800},{label:'LV',v:480}]})
near(linked.rows[2][3],linked.rows[3][3]);near(linked.metrics.Flags,0)
