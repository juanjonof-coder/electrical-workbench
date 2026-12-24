// Synthetic project checks. Published data points: DOCA0102EN-12 pp. 114–115,
// Schneider ANSI MTZ2 selection data, IEEE 1584-2018 Annex D rounded benchmark.
const A=require('./power-tools.js'),D=require('./engineering.js'),ok=require('node:assert/strict')
const [,,defs,sample]=A.extra.forms.flash
const base={...Object.fromEntries(defs.map(([k,,v])=>[k,v??''])),...sample,timing:'MTZ2 H1',mtzUnit:'5.0 X',mtzSensor:'800',mtzIi:5,mtzSpeed:'Standard',mtzPath:'Confirmed'}
const empty={nodes:[],loads:[]},run=(x={},p=empty)=>A.run('flash',p,{...base,...x})
const near=(a,b,tol=1e-8)=>ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' vs '+b)
let n=0,m=0
function verify(x,p=empty){
 const z=run(x,p),ms=x.mtzSpeed==='Fast'?30:50
 ok.equal(z.metrics.Review,'Screen only',z.notes.join(' '))
 ok.equal(z.metrics['Maximum break ms'],ms)
 ok.equal(z.rows.length,2)
 for(const r of z.rows){ok.equal(r[2],r[1]);ok.equal(r[3],ms)}
 const ref=run({...x,bus:'',op:'',volts:p.nodes.length?480:x.volts||480,bf:z.metrics['3φ bolted kA'],timing:'Manual',t1:ms,t2:ms})
 for(const [j,r] of z.rows.entries())for(const k of [4,5,6])near(r[k],ref.rows[j][k])
 n++
 return z
}
function held(x,p=empty,reason){
 const z=run(x,p)
 ok.equal(z.metrics.Review,'HOLD',JSON.stringify(x));ok.equal(z.rows.length,0)
 for(const key of ['Max cal/cm²','Boundary mm','Maximum break ms'])ok(!(key in z.metrics))
 if(reason)ok.match(z.notes[0],reason)
 m++
 return z
}
for(const mtzSpeed of ['Standard','Fast'])for(const hz of ['50','60'])for(const config of ['VCB','VCBB','HCB','VOA','HOA']){
 const ms=mtzSpeed==='Fast'?30:50
 const z=verify({mtzSpeed,hz,config,t1:'',t2:'',tc:'',portion:''})
 ok.equal(z.metrics['Screen floor A'],8800)
 if(config==='VCB'){
  near(z.rows[0][4],11.585*ms/61.3,.0001)
  near(z.rows[1][4],53.156*ms/319,.0001)
 }
}
for(const mtzUnit of ['3.0 X','5.0 X','6.0 X'])for(const mtzSensor of ['800','1600','2000','3200','4000']){
 const min=mtzUnit==='3.0 X'?1.5:2
 const z=verify({mtzUnit,mtzSensor,mtzIi:min})
 near(z.metrics['Upper pickup A'],mtzSensor*min*1.1)
}
verify({mtzUnit:'3.0 X',mtzIi:12})
verify({mtzIi:15,bf:52,volts:600})
const limiting=held({bf:53},empty,/Adjusted breaker duty/)
near(limiting.metrics['Duty factor'],2*Math.SQRT2/2.29)
verify({mtzIi:14})
const split=held({mtzIi:14.5})
ok(split.metrics['Arc kA']>25.52&&split.metrics['Reduced arc kA']<25.52)
for(const x of [{mtzPath:''},{mtzPath:'Unconfirmed'},{mtzUnit:'2.0 X'},{mtzUnit:'7.0 X'},{mtzUnit:''},{mtzSensor:1000},{mtzSensor:null},{mtzSpeed:'Instant'},{mtzSpeed:''},{mtzIi:1.5},{mtzIi:2.01},{mtzIi:15.5},{mtzIi:'Off'},{mtzIi:''},{mtzUnit:'3.0 X',mtzIi:12.5},{mtzUnit:'3.0 X',mtzIi:1},{volts:601},{bf:65.001},{bf:1},{bf:5}])held(x)
const node=(id,kind,parent='',spec={})=>({id,tag:id,kind,parent,spec,volts:480,phases:3,frequency:60,sccr:65})
const p={loads:[],nodes:[node('U','Utility','',{ka:45,xr:10}),node('B','MCC','U')],impedances:{},factors:{C:1}}
const edge=D.edges(p)[1],bus=edge.to.id,key='local'+bus
p.impedances[edge.id]={mode:'Manual',r:1,x:1}
const device={type:'Breaker',unit:'LSI',poles:3,model:'Schneider Electric MasterPacT MTZ2 H1',interrupt:65,frame:800,trip:800,ii:4000,volts:480}
p.devices={[key]:{...device}}
const confirmed=(p,x={})=>{const a={...base,bus,...x};return {...a,mtzRecord:A.extra.mtzKey(p,a)}}
const original=confirmed(p)
const linked=verify({...original,mtzUnit:'2.0 X',mtzSensor:'1000',mtzIi:0},p)
ok.equal(linked.metrics.MicroLogic,'5.0 X');ok.equal(linked.metrics['Ii A'],4000)
held({bus},p,/reconfirm/)
held({...original,mtzSpeed:'Fast'},p,/reconfirm/)
p.devices[key].ii=4400
held(original,p,/reconfirm/)
verify(confirmed(p),p)
for(const x of [{type:'Fuse'},{unit:'Fixed'},{interrupt:66},{interrupt:42},{volts:277},{poles:2},{frame:1600},{trip:400},{ii:0},{ii:4001},{model:'MTZ2 H2'},{model:'MTZ2 H1F'},{model:'MTZ2 H1 extra'},{model:'MTZ1 H1'}]){
 p.devices[key]={...device,...x}
 held(confirmed(p),p)
}
p.devices[key]={...device,model:'MTZ2 H1',unit:'LI',ii:1200}
verify(confirmed(p),p)
p.devices[key]={...device,unit:'LSIG'}
verify(confirmed(p),p)
p.devices[key]={...device}
p.nodes[0].spec.ka=40
held(original,p,/reconfirm/)
verify(confirmed(p),p)
p.nodes[0].spec.ka=45
const high=structuredClone(p)
high.nodes.length=1
const hu=high.nodes[0],hb=D.ports(high)[0].id
high.devices={['local'+hb]:{...device}}
hu.spec={ka:65,xr:6}
const baseDuty=verify(confirmed(high,{bus:hb}),high)
near(baseDuty.metrics['Adjusted duty kA'],65)
hu.spec={ka:62,xr:12}
const over=held(confirmed(high,{bus:hb}),high,/Adjusted breaker duty/)
near(over.metrics['Adjusted duty kA'],62*Math.SQRT2*(1+Math.exp(-Math.PI/12))/2.29)
hu.spec.ka=50
const derated=verify(confirmed(high,{bus:hb}),high)
near(derated.metrics['Duty factor'],over.metrics['Duty factor'])
near(derated.metrics['3φ bolted kA'],50)
const gen=structuredClone(p)
gen.nodes[0]={...node('U','Generator','',{xd:15,xr:12}),capacity:4000}
held(confirmed(gen),gen,/utility/)
const load={unit:'kW',voltage:480,phase:3,km:100,service:'C',w:100,s:100,mpf:.9,pf:.95}
p.loads=[{...load,id:'M',tag:'M',bus:'B',kw:75,type:'MOTOR',eff:94,split:100}]
p.machines={M:{mode:'Running',ka:2,xr:8}}
held(confirmed(p),p,/motor/)
p.machines={};p.loads[0].bus='V'
const spec={linePF:.98,eff:95,reverse:'No backfeed',reverseRef:'Synthetic test only'}
p.nodes.push(node('V','VFD','B',{...spec}),node('P','UPS','B',{...spec,chargeKW:2}))
p.loads.push({...load,id:'D',tag:'D',bus:'P',kw:40,type:'STATIC',split:0})
const withLoads=confirmed(p)
ok(verify(withLoads,p).notes.some(n=>n.includes('No reverse fault contribution')))
p.nodes[2].spec.reverseRef='New evidence'
held(withLoads,p,/reconfirm/)
delete p.nodes[2].spec.reverseRef
ok.throws(()=>run(withLoads,p),/upstream fault contribution/)
for(const k of ['mtzUnit','mtzIi','mtzSensor','mtzSpeed','mtzPath']){
 ok.equal(A.extra.show.flash(k,base),true)
 ok.equal(A.extra.show.flash(k,{...base,timing:'Curve'}),false)
 ok.equal(A.extra.show.flash(k,{...base,bus}),['mtzSpeed','mtzPath'].includes(k))
}
console.log('MTZ2 H1 · '+n+' screens checked · '+m+' holds checked · invalid converter path rejected')
