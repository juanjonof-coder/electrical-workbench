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
const x={driveMode:'Regeneration',regenModel:'124A-5',brakeDuty:'Heavy',brakeBasis:'Shaft',brakeKW:60,brakeA:85,genEff:95,backEff:97,brakeSec:30,returnPF:.98,brakeQ:0,sinkKW:60,brakeDer:100}
const drive=p.nodes[3],m=p.loads[0],u=p.nodes[0]
Object.assign(drive.spec,{model:'ACS880-11-124A-5',maker:'ABB',outputA:96,inputA:100})
const y={...x,brakeBasis:'AC return',asset:'V',load:'M',bound:['regenModel']}
p.nodes.push({...structuredClone(drive),id:'V2',tag:'V2'})
p.loads.push({...structuredClone(m),bus:'V2',id:'M2',tag:'M2'})
p.impedances[D.edges(p).at(-1).id]={mode:'Manual',r:2,x:3}
u.spec.ka=1e6
const a={...y,savedType:'124A-5',brakeKW:40,brakeSec:12}
const b={...y,asset:'V2',load:'M2',savedType:'124A-5',brakeKW:45,brakeSec:10}
p.powerStudies={drive:{inputs:y,cases:[{name:'A',inputs:a},{name:'B',inputs:b}]}}
const flow={season:'installed',slack:100,low:95,high:105}
const mesh={low:95,high:105,references:[{type:'mesh',key:'',season:'installed',fields:['volts','sources','branches','demands']}]}
const study=(id,options={})=>A.run(id,p,{...(id==='mesh'?mesh:flow),driveCase:'Saved braking',brakeCases:['A','B'],groupSink:85,...options})
const netKW=q=>q['Source kW']-q['Loss kW']
for(let i=0;i<120;i++){
 p.loads[1].kw=10+i*.95
 a.brakeKW=25+.2*i;b.brakeKW=35+i*.1
 a.brakeQ=i%2?-3:3;b.brakeQ=i%3?2:-1
 b.brakeSec=1+i*.33
 const f=study('flow').metrics,z=study('mesh').metrics
 const total=a.brakeKW+b.brakeKW,common=Math.min(a.brakeSec,b.brakeSec)
 near(netKW(f),p.loads[1].kw/.95+2-total)
 ok(Math.abs(f['Source kW']-z['Source 1 kW'])<.0001)
 for(const q of [f,z]){
  near(q['Braking drives'],2);near(q['Overlap s'],common);near(q['Overlap kWh'],total*common/3600)
  near(q['Returned kW'],total);near(q['Combined margin kW'],85-total)
  if(total>85||f['Source kW']<0)ok.equal(q['Braking review'],'HOLD')
 }
}
a.brakeKW=40;b.brakeKW=45
near(netKW(study('flow',{brakeCases:['A']}).metrics),p.loads[1].kw/.95+2-40+75/.94/.97)
for(const id of ['flow','mesh']){
 ok.equal(study(id).metrics['Braking review'],'Screen only')
 for(const opt of [{groupSink:0},{groupSink:''},{groupSink:84.999}])ok.equal(study(id,opt).metrics['Braking review'],'HOLD')
 for(const opt of [{groupSink:-2},{groupSink:'?'},{brakeCases:[]},{brakeCases:['unknown']},{brakeCases:['A','A']},{driveCase:'unknown'}])ok.throws(()=>study(id,opt))
 for(const [obj,k,v] of [[b,'savedType','101A-5'],[b,'asset','V'],[b,'asset',''],[a,'load','M2'],[a,'load',''],[b,'driveMode','Motoring'],[b,'brakeA',1],[p.loads[2],'bus','P'],[p.powerStudies.drive.cases[1],'name','A']]){
  const before=obj[k];obj[k]=v;ok.throws(()=>study(id));obj[k]=before
 }
}
p.nodes.push({...structuredClone(u),id:'U2',tag:'U2',volts:480})
p.nodes[5].parent='U2'
for(const e of D.edges(p))p.impedances[e.id]??={mode:'Manual',r:2,x:3}
for(const id of ['flow','mesh'])ok.throws(()=>study(id),/Separate supplies/)
const dc=(o={})=>A.run('drive',p,{driveMode:'DC link',dcMF:5,dcStart:565,dcMax:735,dcSteps:'10 90 0 0',...o})
near(dc().metrics['Headroom J'],552.5)
near(dc().metrics['Time to ceiling ms'],552.5/90)
for(let i=1;i<=80;i++){
 const q=dc({dcSteps:'2 45 5 15\n3 0 4 6\n10 '+i+' 0 0\n1 0 0 0'})
 const hit=20+10*i>=552.5
 ok.equal(q.metrics.Review,hit?'HOLD':'Screen only')
 near(q.metrics['Peak DC V'],Math.min(735,Math.sqrt(565**2+2*Math.max(50,20+10*i)/.005)))
 near(q.metrics['Evaluated ms'],hit?5+532.5/i:16)
 ok.equal(q.rows.length,hit?3:4)
}
for(const opt of [{dcStart:735},{dcMax:500},{dcMF:0},{dcSteps:''},{dcSteps:'1 0 1'},{dcSteps:'1 0 0 -1'},{dcSteps:'100 0 10 10'},{dcSteps:'10 90 0 0\n2 3'}])ok.throws(()=>dc(opt))
for(const dcSteps of ['4\t90\t\t0\t0','4,90,,0,0','4;90;0;0;'])ok.throws(()=>dc({dcSteps}))
console.log('120 paired two-drive + UPS flows, hold, island, stale linkage and ABB DC energy + 80 staged cases passed')
