// Run with Node. All project records are synthetic.
const M=require('./modes.js'),A=require('./power-tools.js'),L=require('./reuse.js'),D=require('./engineering.js'),ok=require('node:assert/strict')
const near=(a,b)=>ok(Number.isFinite(a)&&Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(b)),a+' vs '+b)
const initial=id=>{const [,,d,s]=A.extra.forms[id];return {...Object.fromEntries(d.map(([k,,v])=>[k,v??''])),...s}}
const node=(tag,kind,parent,spec={})=>({id:tag,tag,kind,parent,spec,volts:480,phases:3,frequency:60,sccr:65})
const spec={linePF:.98,eff:95,reverse:'No backfeed',reverseRef:'Synthetic test case only'}
const load={unit:'kW',voltage:480,phase:3,km:100,service:'C',w:100,s:100,mpf:.9,pf:.95}
const p={nodes:[{...node('U','Utility','',{ka:15,xr:12}),volts:13800},
 {...node('T','Transformer','U',{z:5.75,xr:8,tap:0}),inlet:13800,capacity:1500},
 node('B','MCC','T'),node('V','VFD','B',{...spec,eff:97}),node('P','UPS','B',{...spec,chargeKW:2})],
 loads:[{...load,id:'M',tag:'M',bus:'V',kw:75,type:'MOTOR',eff:94,split:100},
 {...load,id:'D',tag:'D',bus:'P',kw:40,type:'STATIC',split:0}],impedances:{},factors:{C:1,S:0,I:.3}}
const edges=D.edges(p)
for(const e of edges.slice(1))p.impedances[e.id]={mode:'Manual',r:2,x:3}
const bus=edges[2].to.id
const flow=()=>A.run('flow',p,{season:'installed',slack:100,low:95,high:105})
const mesh=()=>A.run('mesh',p,{low:95,high:105,references:[{type:'mesh',key:'',season:'installed',fields:['volts','sources','branches','demands']}]})
const fault=()=>A.run('sequence',p,{bus,season:'installed',sourceCase:'Normal',r2:.003,x2:.012,r0:.007,x0:.018,rn:55,xn:0,rf:0,xf:0,pre:100,hz:60,cycles:3})
const arc=k=>A.run('flash',p,{...initial('flash'),bus,hz:60,config:'VCB',gap:32,distance:610,width:610,height:610,depth:254,timing:'Manual',basisKA:k,basisV:480,t1:150,t2:250})
for(let j=1;j<=20;j++){
 p.loads[0].kw=40+j
 p.loads[1].kw=10+j
 p.impedances[edges[2].id].r=j/5
 const f=flow(),m=mesh(),k=fault().metrics['3φ kA']
 near(f.metrics['Source kW']-f.metrics['Loss kW'],(40+j)/.94/.97+(10+j)/.95+2)
 ok(f.metrics['Balance error VA']<.001)
 ok(m.metrics['Residual A']<.0001)
 near(m.rows[5][3]*13800,m.rows[7][3]*480)
 near(arc(k).metrics['3φ bolted kA'],k)
 ok(arc(k).metrics['Max cal/cm²']>0)
 ok.equal(arc(k+1).metrics.Review,'HOLD')
}
const k=fault().metrics['3φ kA']
for(const n of p.nodes.slice(3)){
 n.spec.reverseRef=''
 ok.throws(fault,/contribution/)
 ok.throws(()=>arc(k))
 flow();mesh()
 n.spec.reverseRef='QA'
 n.spec.linePF=0
 ok.throws(flow,/displacement/);ok.throws(mesh,/displacement/)
 near(fault().metrics['3φ kA'],k)
 n.spec.linePF=.98
 ok.match(D.faults(p).get(edges.find(e=>e.to.n===n).to.id).error,/manufacturer/)
}
delete p.nodes.at(-1).spec.chargeKW
ok.throws(flow,/charger/);ok.throws(mesh,/charger/)
p.nodes.at(-1).spec.chargeKW=0
p.switches={[edges[3].id]:false}
near(fault().metrics['3φ kA'],k)
const f=flow().metrics
near(f['Source kW']-f['Loss kW'],30/.95)
console.log('20 linked converter scenarios × four studies, stale timing, missing inputs, output boundaries and open feeder checks passed')
// Coupled converter regression. Match lossless source demand to load-flow input.
p.switches={}
const v=p.nodes[3],m=p.loads[0]
v.spec.eff=88;v.spec.inputA=110;m.kw=75
p.powerStudies={drive:{inputs:{asset:v.id,load:m.id,deff:97,truepf:.80}}}
const drive=p.powerStudies.drive.inputs
const kw=75/.94/.88
near(A.focus('drive',p,drive).inputKW,kw)
near(A.links('drive',p,drive).deff,88)
const result=flow()
assertWarning(result.rows.find(r=>r[0].startsWith('V ·')).at(-1))
function assertWarning(s){ok.match(s,/Input A/)}
const live=A.run('security',p,{season:'installed',outages:'All paths'})
ok.match(live.rows[0][5],/V/)
near(live.rows[0][2],kw+30/.95)
near(A.run('demand',p,{growth:0,spare:0}).rows[0][2],live.rows[0][2])
near(result.metrics['Source kW']-result.metrics['Loss kW'],live.rows[0][2])
ok.equal(arc('invalid').metrics.Review,'HOLD')
delete drive.truepf
ok.match(flow().rows.find(r=>r[0].startsWith('V ·')).at(-1),/RMS input unverified/)
