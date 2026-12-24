// Independent published benchmarks, fixed geometry checks and fault-removal tests.
'use strict'
const ok=require('node:assert/strict'),A=require('./power-tools.js')
const run=x=>A.run('flash',{loads:[],nodes:[]},{timing:'Sequential',stageCheck:'Confirmed',...x})
const near=(a,b,tol=1e-8)=>ok(Number.isFinite(a)&&Math.abs(a-b)<=tol,`${a} vs ${b} (±${tol})`)
let tests=0
const lv={volts:480,bf:50,gap:32,distance:609.6,width:508,height:508,depth:254,config:'VCB',hz:60}
const mv={...lv,volts:4160,bf:15,gap:104,distance:914.4,width:762,height:1143}
const fixed=(x,t,u=t)=>run({...x,arcNormal:x.bf+' '+t,arcReduced:x.bf+' '+u})
// Eaton WP027022EN Tables I, II, III, V and Figure 6. Box depth
// is immaterial at these dimensions. Test the 2000 ms published time.
// https://www.eaton.com/content/dam/eaton/services/eess/eess-documents/eaton-understanding-effect-electrode-configuration-on-incident-energy-and-arc-flash-boundary-wp027022en-us.pdf
for(const [config,ka,cal,bound,inches500] of [['VCB',30.6,105,394.1,165],['VCBB',35,145.3,340.2,158],['HCB',30.1,188.6,289.9,146]]){
 const x={...lv,config},s=fixed(x,2000)
 near(s.metrics['Arc kA'],ka,.05)
 near(s.metrics['Max cal/cm²'],cal,.05)
 near(s.metrics['Boundary mm']/25.4,bound,.05)
 near(fixed(x,500).metrics['Boundary mm']/25.4,inches500,1)
 for(const t of [10,50,100,125,250,500]){
  const seq=Array.from({length:2000/t},(_,i)=>'50 '+(i+1)*t).join('\n')
  const q=run({...x,arcNormal:seq,arcReduced:seq})
  for(const k of ['Max cal/cm²','Boundary mm','Normal cal/cm²','Reduced cal/cm²','1.2 contour mm'])near(s.metrics[k],q.metrics[k])
  near(q.metrics['Boundary mm'],q.metrics['1.2 contour mm'])
  tests++
 }
}
// IEEE 1584-2018 Annex D.1 and D.2 values for both current cases.
// https://standards.ieee.org/ieee/1584/5802/
for(const [x,n,r,pairs] of [[mv,197,223,[[12.979,12.152,1606],[12.675,13.343,1704]]],
 [{...lv,bf:45,width:610,height:610},61.3,319,[[28.793,11.585,1029],[25.244,53.156,2669]]]]){
 const z=fixed(x,n,r)
 pairs.forEach(([a,e,b],j)=>{
  const label=j?'Reduced':'Normal'
  near(z.rows[j][3],a,.00051)
  near(z.metrics[label+' cal/cm²']*4.184,e,.00051)
  near(z.metrics[label+' boundary mm'],b,.51)
 })
 ok.equal(z.metrics['Governing energy'],'Reduced')
 ok.equal(z.metrics['Governing boundary'],'Reduced')
 tests++
}
// EasyPower, A Practical Solution Guide to Arc Flash Hazards, 3rd ed.
// Fig. 4.4 p. 47. Only the bolted duties are published in this figure.
// Here we independently apply the Annex D.1 geometry and illustrative
// end times. Use the direct base-10 equations, not the solver's terms.
// https://easypowerdownloads-gmfcfmaebjccfnej.z02.azurefd.net/resources/Practical_Solution_Guide_to_Arc_Flash_Hazards_3rd-Ed.pdf#page=56
const duties=[7.208,4.058,3.998],v=4.16,gap=104
const log=Math.log10,ees=(45+26+4*(v+4)/20)/2,cf=.4325+.03441*ees-.000302*ees**2
const reduced=1-.5*(.30226-.12645*v+.022366*v**2-.0019382*v**3+.000083137*v**4-.0000014269*v**5)
function energy(b,time,j,d,band){
 const k=.9729-.003191*b+5.482e-5*b**2+8.346e-7*b**3-4.186e-8*b**4+4.556e-10*b**5-1.557e-12*b**6
 const a27=10**(.0065+1.001*log(b)-.024*log(gap))*k*(j?reduced:1)
 const a143=10**(.005795+1.015*log(b)-.011*log(gap))*k*(j?reduced:1)
 const e27=10**(2.40021+.165*log(gap)+.354202*a27/(b*k)-1.569*log(d)+.9778*log(a27)-log(cf))
 const e143=10**(3.825917+.11*log(gap)-.999749*a143/(b*k)-1.568*log(d)+.99*log(a143)-log(cf))
 return .06*time*(band===0?e27:band===1?e143:e27+(e143-e27)*(v-2.7)/11.6)
}
const timeline=ends=>ends.map((end,i)=>duties[i]+' '+end).join('\n')
const ex={...mv,bf:duties[0],arcNormal:timeline([100,180,280]),arcReduced:timeline([120,215,350])}
const sample=run(ex)
near(sample.metrics.CF,cf)
near(sample.metrics['Max cal/cm²'],1.7797096084)
for(let i=0;i<30;i++){
 const t=[[100+i,180+i*2,280+i*8],[120,215,350+i]]
 const z=run({...ex,arcNormal:timeline(t[0]),arcReduced:timeline(t[1])})
 const at=(j,dist)=>duties.map((b,k)=>energy(b,t[j][k]-(t[j][k-1]||0),j,dist))
 const maxAt=dist=>Math.max(...t.map((_,j)=>at(j,dist).reduce((sum,e)=>sum+e,0)))
 near(z.metrics['Max cal/cm²'],maxAt(mv.distance))
 const radius=z.metrics['1.2 contour mm']
 near(maxAt(radius),1.2)
 for(let j=0;j<2;j++){
  let sum=0
  at(j,mv.distance).forEach((energy,k)=>{
   const row=z.rows[3*j+k]
   near(row[6],energy);sum+=energy;near(row[7],sum)
  })
  const ref=[1.569,1.568].map((r,n)=>{
   // Distance corresponding to a 1.2 cal/cm² dose at reference voltage n.
   let total=0
   for(const [k,b] of duties.entries()){
    const dt=t[j][k]-(t[j][k-1]||0)
    total+=energy(b,dt,j,mv.distance,n)
   }
   return mv.distance*(total/1.2)**(1/r)
  })
  near(z.metrics[(j?'Reduced':'Normal')+' boundary mm'],ref[0]+(ref[1]-ref[0])*(v-2.7)/11.6)
 }
 tests++
}
// Verify both time histories can use different numbers of stages.
for(const config of ['VCB','VCBB','HCB','VOA','HOA'])for(const volts of [208,480,600,601,1380,2700,4160,14300,15000]){
 const x={...lv,volts,config},z=run({...x,arcNormal:'50 10\n25 20\n10 200',arcReduced:'50 200'})
 ok.equal(z.metrics['Normal stages'],3);ok.equal(z.metrics['Reduced stages'],1)
 const sum=[50,25,10].map((bf,i)=>fixed({...x,bf},i===2?180:10).metrics['Normal cal/cm²']).reduce((a,b)=>a+b)
 near(z.metrics['Normal cal/cm²'],sum)
 near(z.metrics['Reduced cal/cm²'],fixed(x,200).metrics['Reduced cal/cm²'])
 const d=z.metrics['1.2 contour mm']
 near(run({...x,distance:d,arcNormal:'50 10\n25 20\n10 200',arcReduced:'50 200'}).metrics['Max cal/cm²'],1.2)
 tests++
}
// Pasted spreadsheet rows, plain text and project links must behave consistently.
for(const sep of ['\t',',',';','  ']){
 const paste=raw=>raw.replaceAll(' ',sep).replaceAll('\n','\r\n')+'\r\n'
 const z=run({...ex,arcNormal:paste(ex.arcNormal),arcReduced:paste(ex.arcReduced)})
 ok.deepEqual(z.rows,sample.rows);ok.deepEqual(z.metrics,sample.metrics)
}
ok.throws(()=>run({...ex,bus:'unknown'}),/bus/i)
ok.throws(()=>run({...ex,op:'unknown'}),/case|topology/i)
ok.throws(()=>run({...ex,references:[{study:'coord',fields:['tc']}]}),/project|source/i)
let holds=0
for(const key of ['arcNormal','arcReduced']){
 for(const value of ['',null,'7.208 0','7.208 -1','7.208 .1 a','7.208 1\n4 1','7.208 90\n3 70','7.208 20\n0 80','7.208 20\n.19 80','7.208 20\n9.9 80','7.208 10\n4,,200','7.208\t\t20','7.208 10\n\n3 130','7.208 ?','7.208 20\n4 NaN','7.208 Infinity','4 10',Array.from({length:301},(_,i)=>'7.208 '+(i+1)).join('\n')]){
  const z=run({...ex,[key]:value})
  ok.equal(z.metrics.Review,'HOLD');ok.equal(z.rows.length,0)
  ok(!Object.hasOwn(z.metrics,'Max cal/cm²'));ok(!Object.hasOwn(z.metrics,'Boundary mm'))
  holds++
 }
}
const pending=run({...ex,stageCheck:'Unconfirmed'})
ok.equal(pending.metrics.Review,'HOLD')
ok.equal(pending.rows.length,6);ok.equal(pending.columns.length,6)
ok(!Object.hasOwn(pending.metrics,'Max cal/cm²'));ok(!Object.hasOwn(pending.metrics,'Boundary mm'))
near(fixed(lv,3000).metrics['Max cal/cm²'],1.5*fixed(lv,2000).metrics['Max cal/cm²'])
console.log('Sequential flash · Eaton, IEEE Annex D, EasyPower-derived and timing checks passed · '+tests+' scenarios · '+(holds+1)+' holds')
