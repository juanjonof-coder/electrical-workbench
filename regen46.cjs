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
// ABB ACS880-11 HW H pp 165–166. Check the UL columns, not the IEC continuous duty column.
const types=['07A6','11A0','014A','021A','027A','034A','040A','052A','065A','077A','101A','124A','156A','180A']
const hd=[5.2,7.6,11,14,21,27,34,40,52,65,77,96,124,156]
const ld=[7.6,11,14,21,27,34,40,52,65,77,96,124,156,180]
const i1=[7,9,12,17,24,29,34,44,54,66,74,100,120,147]
const x={driveMode:'Regeneration',regenModel:'124A-5',brakeDuty:'Heavy',brakeBasis:'Shaft',brakeKW:60,brakeA:85,genEff:95,backEff:97,brakeSec:30,returnPF:.98,brakeQ:0,sinkKW:60,brakeDer:100}
const z=o=>A.run('drive',p,{...x,...o}).metrics
near(z()['Returned kW'],55.29)
near(z()['Returned kWh'],.46075)
near(z()['Conversion loss kW'],4.71)
near(z()['Line RMS A at 480 V'],55290/(Math.sqrt(3)*480*.98))
ok.equal(Object.keys(D.regenProfiles).length,14)
types.forEach((type,i)=>{
 for(const brakeDuty of ['Heavy','Light']){
  const amps=(brakeDuty==='Heavy'?hd:ld)[i]
  const q={brakeDuty,regenModel:type+'-5',brakeA:amps,brakeKW:i1[i]*.45,sinkKW:100}
  near(z(q)['Motor limit A'],amps)
  near(z(q)['Nominal line A'],i1[i])
  ok.equal(z(q).Review,'Screen only')
  for(const a of [{brakeA:amps+.01},{brakeDer:99.5},{sinkKW:''},{sinkKW:0},{returnPF:.4}])ok.equal(z({...q,...a}).Review,'HOLD')
 }
})
for(const a of [{brakeKW:0},{brakeSec:0},{brakeKW:-1},{returnPF:2},{genEff:''},{backEff:101},{brakeA:1},{brakeDer:0},{brakeDuty:'Rated'},{brakeBasis:'dc'},{regenModel:'toString'},{brakeQ:24},{sinkKW:-1}])ok.throws(()=>z(a))
const drive=p.nodes[3],m=p.loads[0],u=p.nodes[0]
Object.assign(drive.spec,{model:'ACS880-11-124A-5',maker:'ABB',outputA:96,inputA:100})
const y={...x,brakeBasis:'AC return',asset:'V',load:'M',bound:['regenModel']}
p.powerStudies={drive:{inputs:y}}
const flow=(driveCase='Linked braking')=>A.run('flow',p,{season:'installed',slack:100,low:95,high:105,driveCase})
const mesh=(driveCase='Linked braking')=>A.run('mesh',p,{low:95,high:105,driveCase,references:[{type:'mesh',key:'',season:'installed',fields:['volts','sources','branches','demands']}]})
near(A.focus('drive',p,y).inputKW,60)
for(const [record,key,bad] of [[drive.spec,'model',''],[drive.spec,'maker','Other'],[m,'split',35],[m,'voltage',400],[m,'phase',1],[m,'unit','kVA'],[m,'bus','P'],[y,'load','deleted']]){
 const old=record[key]
 record[key]=bad
 ok.throws(()=>flow());ok.throws(()=>mesh());ok.throws(()=>A.focus('drive',p,y))
 record[key]=old
}
for(const [key,bad] of [['load',''],['driveMode','Motoring'],['asset','']]){
 const old=y[key]
 y[key]=bad
 ok.throws(()=>flow());ok.throws(()=>mesh())
 y[key]=old
}
u.spec.ka=1e6
for(let j=1;j<=100;j++){
 p.loads[1].kw=5+j*.52
 y.brakeKW=30+j*.25
 y.brakeQ=j%3===0?3:j%3===1?-2:0
 p.impedances[edges[2].id].r=j/15+.1
 const a=flow(),b=mesh()
 const net=p.loads[1].kw/.95+2-y.brakeKW
 near(a.metrics['Source kW']-a.metrics['Loss kW'],net)
 near(a.metrics['Returned kW'],y.brakeKW)
 near(b.metrics['Returned kW'],y.brakeKW)
 ok(Math.abs(a.metrics['Source kW']-b.metrics['Source 1 kW'])<.0001)
 ok.equal(a.notes.some(t=>t.includes('returned to source')),a.metrics['Source kW']<0)
 ok.equal(b.notes.some(t=>t.includes('grid export')),b.metrics['Source 1 kW']<0)
 const normal=flow('Motoring')
 near(normal.metrics['Source kW']-normal.metrics['Loss kW'],net+y.brakeKW+75/.94/.97)
}
y.brakeKW=55;p.loads[1].kw=3
u.kind='Generator';Object.assign(u.spec,{studyR:5,studyX:10,kwRated:500})
ok.match(flow().rows[0].at(-1),/HOLD/)
ok(mesh().notes.some(t=>t.includes('generator reverse power')))
console.log('14 ABB types × both duties, power, energy, invalid links, current and sink bounds, 100 VFD + UPS paired flow cases and reverse generator checks passed')
