// Run from the repository root with node qa29.cjs [1..5]. Deterministic, no project files required.
const D=require('./engineering.js'),assert=require('node:assert/strict')
const {equal:eq,ok}=assert
function near(a,b){ok(Number.isFinite(a)&&Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(b)),a+' vs '+b)}
const factors={C:1,S:0,I:.3,WR:.1}
const node=(tag,kind='Panelboard',extra={})=>({id:tag+'-id',tag,kind,volts:480,phases:3,...extra})
const load=(tag,bus,kw,extra={})=>({id:tag+'-id',tag,bus,kw,pf:1,unit:'kW',phase:3,voltage:480,type:'STATIC',...extra})
const project=(nodes=[],loads=[])=>({id:'P',v:480,nodes,loads,links:[],factors})
function equipment(r,i){
 const cap=100+17*r+i, v=208+r*12,ph=r%2?1:3
 const [key,name]=[
 ['gear','SWGR'],['gear','Switch board'],['mcc','EMCC'],['mcc','motor control centre'],['panel','Panelboard'],['panel','Power Distribution Panel'],['panel','EPDP'],['drive','VFD'],['drive','Variable-Frequency Drive'],['ats','ATS'],['generator','GENSET'],['utility','Grid'],['ups','UPS'],['motor','Motor'],['other','custom'],['transformer','TX'],['transformer','XFMR'],['transformer','Transformer'],['panel','Lighting Panel'],['panel','DP']][i]
 const n=node('T'+r,name,{capacity:cap,volts:v,inlet:13800+r,phases:ph})
 const p=project([n],[load('L',n.tag,cap),load('K','Z',v)])
 const copy=JSON.stringify(p),a=D.profile(p,n)
 eq(a.type,key);ok(a.fields.length);eq(a.problems.length,0)
 near(a.secondary,cap*1000/v/(ph===3?Math.sqrt(3):1))
 if(key==='transformer')near(a.primary,cap*1000/(13800+r)/Math.sqrt(ph))
 else eq(a.primary,null)
 eq(D.targets(p,n).length,1);eq(copy,JSON.stringify(p))
 n.frame=r;n.rating=r+1;n.ratingRole='trip';ok(D.profile(p,n).problems.length)
 n.phases=0;eq(D.profile(p,n).secondary,null);n.phases=ph;n.volts=0;eq(D.profile(p,n).secondary,null)
 ok(D.validate(['ways','Positions',2,240,2],2*r+1));eq(D.validate(['ways','Positions',2,240,2],2*r),'')
 ok(D.validate(['bad','V',1],'Infinity'))
 p.loadSpecs={[p.loads[0].id]:{model:'m'+r}};eq(D.specOf(p,p.loads[0]).model,'m'+r)
}
function hierarchy(r,i){
 const a=node('A','Utility'),b=node('B','Generator'),c=node('C','Switchgear',{parent:'A'}),d=node('D','MCC',{parent:'C'})
 const y=load('Z','D',r*2,{pf:.8,s:50,su:.5}),x=load('Y','C',2)
 const p=project([a,b,c,d],[x,y])
 const port=n=>D.ports(p).find(v=>v.n===n).id
 const main=n=>D.edges(p).find(l=>l.to.n===n).id
 const run=k=>D.route(p,k),bus=(n,k)=>run(k).items.get(port(n))
 const tie=(m,n,on=true)=>{p.ties=[{id:'T',from:port(m),to:port(n)}];(p.switches??={}).T=on}
 const cut=n=>(p.switches??={})[main(n)]=false
 const saved=D.capture(p,'base')
 switch(i){
 case 0:near(bus(a).kw,2+2*r);near(bus(a).kvar,1.5*r);break
 case 1:near(bus(c,'s').kw,2+.5*r);break
 case 2:near(bus(c,'sp').kw,2+r);break
 case 3:cut(c);eq(run().offline.length,2);eq(bus(a).kw,0);break
 case 4:cut(c);tie(b,c);near(bus(b).kw,2+2*r);eq(bus(a).kw,0);eq(bus(d).source,'B');break
 case 5:tie(b,c);ok(!run().valid);break
 case 6:cut(c);tie(d,c);ok(run().errors.some(e=>e.includes('loop')));break
 case 7:tie(b,c,false);near(bus(a).kw,2+2*r);eq(bus(b).kw,0);break
 case 8:y.bus='';eq(run().loose.length,1);near(bus(a).kw,2);break
 case 9:d.volts=600;ok(!run().valid);break
 case 10:d.kind='Transformer';d.inlet=480;d.volts=y.voltage=208;ok(run().valid);near(bus(d).amps,2.5*r*1000/208/Math.sqrt(3));break
 case 11:{
  const f=node('S','Panelboard',{volts:240,phases:1,spec:{neutralV:120,wires:'3'}})
  const one=project([f],[load('L','S',r,{phase:1,voltage:120})])
  ok(D.route(one).valid);eq(D.route(one).all[0].amps,null)
 }cut(c);ok(D.compatible(p,saved));tie(b,c);ok(!D.compatible(p,saved));break
 case 12:c.buses=[{id:'L',name:'L'},{id:'R',name:'R'}];ok(!run().valid);break
 case 13:c.buses=[{id:'L',name:'L'},{id:'R',name:'R'}];c.sections={[x.id]:'L',[d.id]:'R'};near(bus(c).kw,2);near(bus(a).kw,2+2*r);break
 case 14:b.volts=208;cut(c);tie(b,c);ok(!run().valid);break
 case 15:y.phase=0;ok(!run().valid);y.phase=1;eq(bus(c).amps,null);y.voltage=120;c.spec={neutralV:120};d.spec={neutralV:120};ok(run().valid);d.spec.wires='3';ok(!run().valid);break
 case 16:c.busAmps=1;ok(bus(c).over);break
 case 17:c.parent='missing';ok(!run().valid);break
 case 18:p.links=[{from:'B',to:'C'}];eq(bus(c).source,'A');break
 case 19:cut(c);tie(b,c);b.frequency=50;c.frequency=60;ok(!run().valid);delete c.frequency;p.factors={...p.factors,_workbook:true};ok(!run().valid);break
 }
 const untouched=JSON.stringify(p);run();eq(JSON.stringify(p),untouched)
}
function protection(r,i){
 const a=node('P'),x=load('L','P',r*10,{duration:'continuous',unit:'A'})
 const p=project([a],[x]),key=D.circuit(a,x),nominal=r*12.5
 const d={type:'Breaker',frame:400,trip:250,poles:3,volts:480,unit:'Fixed',interrupt:65}
 p.devices={[key]:d}
 const rec=()=>D.circuits(p,a).find(c=>c.x===x),check=(ka=65,cap=300)=>D.protect(rec(),ka,cap)
 const has=s=>ok(check().issues.some(v=>v.includes(s)),s)
 near(check().minimum,nominal);eq(check().issues.length,0)
 switch(i){
 case 0:d.trip=nominal-.1;has('Below');break
 case 1:d.trip=d.frame+1;has('frame');break
 case 2:d.max=249;has('maximum');break
 case 3:d.volts=477;has('Voltage');break
 case 4:d.interrupt=64.999;has('Interrupting');break
 case 5:d.type='Fuse';d.frame=1;eq(check().issues.length,0);break
 case 6:d.unit='LSIG';eq(check().active.length,7);ok(check().hold.includes('Set ig'));break
 case 7:d.unit='LI';d.ir=251;has('Ir');break
 case 8:d.unit='LSI';d.ir=d.isd=nominal;has('Isd');break
 case 9:d.unit='LSIG';d.ii=nominal;d.isd=nominal+1;has('instantaneous');break
 case 10:d.minimum=nominal-.1;near(check().minimum,nominal);break
 case 11:d.poles=1;has('Pole');break
 case 12:ok(check(10,249).issues.includes('Review conductor protection'));break
 case 13:d.type='Fuse';ok(check(undefined,nominal-.01).suggested===null);break
 case 14:x.duration='other';near(check().minimum,r*10);break
 case 15:x.type='VFD';eq(check().suggested,null);break
 case 16:x.type='MOTOR';d.minimum=r*5;near(check().minimum,r*5);eq(check().suggested,null);ok(check().hold.length);break
 case 17:a.ratingRole='trip';a.rating=225;p.devices['local'+D.ports(p)[0].id]={type:'Fuse',trip:100};eq(D.circuits(p,a)[0].dev.trip,100);x.tag='L2';eq(rec().dev,d);break
 case 18:eq(check(0).hold.includes('Fault duty'),true);break
 case 19:d.unit='LSIG';d.ir=nominal;d.trip=nominal-1;has('Below');d.trip=250;d.type='Fuse';d.ir=1;eq(check().active.length,0);eq(check().issues.length,0);break
 }
}
function shortCircuit(r,i){
 const k=10+r,ratio=(r+1)/3,v=480,ka=2+r*.1
 const a=node('U','Utility',{spec:{ka:k,xr:ratio},sccr:65}),b=node('B','Switchgear',{parent:'U',sccr:k-.1})
 const p=project([a,b]),port=n=>D.ports(p).find(q=>q.n===n).id
 const line=D.edges(p)[1],z={mode:'Bus link'}
 p.impedances={[line.id]:z}
 const get=(n=b)=>D.faults(p).get(port(n))
 const x=load('Motor','B',r,{type:'MOTOR'})
 function motor(){p.loads.push(x);p.machines={[x.id]:{mode:'Running',ka,xr:ratio}}}
 const ohm=v/Math.sqrt(3)/k/1000,rs=ohm/Math.sqrt(1+ratio**2),xs=rs*ratio
 const expected=(res,react)=>v/Math.sqrt(3)/Math.hypot(res,react)/1000
 near(get().total,k);near(get().xr,ratio)
 switch(i){
 case 0:near(get(a).total,k);eq(get().status,'SCCR exceeded');break
 case 1:Object.assign(z,{mode:'Manual',r,x:2*r});near(get().total,expected(rs+r/1000,xs+2*r/1000));break
 case 2:a.spec.ka='';ok(get().error);break
 case 3:delete a.spec.xr;ok(get().error);break
 case 4:a.spec.xr=0;near(get().total,k);near(get().xr,0);break
 case 5:z.mode='Manual';z.r=0;ok(get().error);break
 case 6:motor();near(get().total,k+ka);near(get().motor,ka);p.machines[x.id].busId=port(b);x.bus='U';eq(get().total,null);break
 case 7:motor();delete p.machines[x.id];eq(get().total,null);x.type='X';eq(get().total,null);near(get(a).supply,k);break
 case 8:motor();p.machines[x.id]={mode:'Excluded'};eq(get().total,null);p.machines[x.id].note='Disconnected';near(get().total,k);break
 case 9:motor();p.machines[x.id].xr=0;near(get().total,Math.hypot(k/Math.hypot(1,ratio)+ka,k*ratio/Math.hypot(1,ratio)));break
 case 10:a.kind='Generator';a.capacity=1000;a.spec.xd=r+5;near(get().total,expected(.2304*a.spec.xd/100/ratio,.2304*a.spec.xd/100));break
 case 11:a.volts=13800;b.kind='Transformer';b.inlet=13800;b.spec={z:5,xr:ratio};b.capacity=500+r*50;near(get().total,480/Math.sqrt(3)/1000/(ohm*v/13800+.05*v*v/(1000*b.capacity)));break
 case 12:b.kind='Transformer';b.inlet=480;b.capacity=1000;ok(get().error);break
 case 13:p.switches={[line.id]:false};eq(get().error,'Isolated');near(get(a).total,k);break
 case 14:b.kind='VFD';ok(get().error);break
 case 15:motor();Object.assign(z,{mode:'Manual',r,x:r*ratio});near(get().total,ka+expected(rs+r/1000,xs+r*ratio/1000));near(get(a).total,k+v/Math.sqrt(3)/1000/(v/Math.sqrt(3)/ka/1000+Math.hypot(r,r*ratio)/1000));break
 case 16:{
  p.nodes.push(node('Q','Utility'));near(get().total,k)
  // Independent scalar nodal solve for a branched network with a common X/R.
  // U--B--C (motor), B--F (bolted fault). Solve for B voltage by KCL.
  const c=node('C','MCC',{parent:'B'}),f=node('F','PDP',{parent:'B'})
  p.nodes.push(c,f);motor();x.bus='C'
  const bridge=(child,R)=>{
   const e=D.edges(p).find(t=>t.to.n===child)
   p.impedances[e.id]={mode:'Manual',r:R,x:R*ratio}
   return R/1000*Math.hypot(1,ratio)
  }
  const su=ohm+bridge(b,r+1),sm=v/Math.sqrt(3)/ka/1000+bridge(c,2*r+1),sf=bridge(f,3+r)
  const emf=v/Math.sqrt(3),vb=emf*(1/su+1/sm)/(1/su+1/sm+1/sf)
  near(get(f).total,vb/sf/1000)
  near(get(f).supply,(emf-vb)/su/1000)
  near(get(f).motor,(emf-vb)/sm/1000)
  break
 }
 case 17:b.sccr=0;eq(get().status,'SCCR missing');break
 case 18:b.phases=1;ok(get().error);break
 case 19:b.sccr=k;eq(get().status,'Within entered SCCR');break
 }
}
function deliverables(r,i){
 const p1=node('P','PDP',{spec:{ways:12,neutralV:277,wires:'4'}})
 const a=load('A','P',r,{phase:1,voltage:277}),b=load('B','P',2*r,{phase:1}),c=load('C','P',3*r,{s:50})
 const p=project([p1],[a,b,c]);p.name='A <B> & Co.'
 const get=(bal=false,k='installed')=>D.schedule(p,p1,k,bal),diag=(loads=true)=>D.oneLine(p,'installed',loads)
 const first=get()
 eq(first.problems.length,0);eq(first.items.length,3);near(first.connected.kva,6*r)
 near(first.totals.reduce((x,y)=>x+y,0),6*r)
 switch(i){
 case 0:eq(first.slots[1].r.x,a);eq(first.slots[4].r.x,b);break
 case 1:eq(first.items[2].legs.length,3);break
 case 2:p1.positions={[a.id]:3,[b.id]:3};ok(get().problems.length>0);break
 case 3:p1.positions={[b.id]:12};ok(get().problems.length>0);break
 case 4:p1.spares={1:20};eq(get().slots[1].spare,true);near(get().connected.kva,6*r);break
 case 5:p1.spec.ways=4;ok(get().problems.length>0);break
 case 6:p.devices={[D.circuit(p1,c)]:{poles:1}};ok(get().problems.length);break
 case 7:near(get(false,'s').selected.kva,4.5*r);break
 case 8:c.description='Test (cct 8,10,12)';eq(get().items[2].slot,8);break
 case 9:ok(get(true).imbalance<=first.imbalance+1e-8);break
 case 10:eq(diag().nodes.length,4);eq(diag(false).nodes.length,1);break
 case 11:p1.kind='EMCC';eq(get().isPanel,false);eq(get().items.length,3);break
 case 12:p1.tag='<script>';a.bus=b.bus=c.bus=p1.tag;ok(!diag().svg.includes('<script>'));ok(diag().svg.includes('&#60;script'));break
 case 13:p.switches={[D.edges(p)[0].id]:false};ok(diag().svg.includes('ISOLATED'));break
 case 14:p1.spec.wires='3';ok(get().problems.length);break
 case 15:p1.positions={[c.id]:5};eq(get(true).items[2].slot,5);break
 case 16:p.nodes.push(node('M','MCC',{parent:'P'}));a.bus='M';ok(diag().errors.length);a.voltage=480;near(get().connected.kva,6*r);eq(diag().nodes.length,5);break
 case 17:p1.spares={13:50};ok(get().problems.length);break
 case 18:p1.kind='Switchboard';p.cables=[{from:p1.id,to:a.id,tag:'Cable 1'}];ok(diag().svg.includes('Cable 1'));break
 case 19:p.nodes.push(node('M','MCC',{parent:'P'}));a.bus='M';ok(diag().errors.length);a.voltage=480;eq(D.oneLine(p,'installed',true,D.ports(p)[1].id).nodes.length,2);break
 }
 const before=JSON.stringify(p);get();diag();eq(JSON.stringify(p),before)
}
const suites=[equipment,hierarchy,protection,shortCircuit,deliverables]
let fail=0,total=0
for(const [ix,fn] of suites.entries()){
 if(process.argv[2]&&+process.argv[2]!==ix+1)continue
 let count=0,errors=0
 for(let round=1;round<=20;round++){
  const start=count
  for(let scenario=0;scenario<20;scenario++){
  try{fn(round,scenario);count++}catch(e){if(errors++<3)console.error(fn.name,round,scenario+1,e.stack.split('\n').slice(0,8).join('\n'));fail++}total++
  }
  if(process.env.ROUNDS)console.log(fn.name,'round',round,count-start+'/20')
 }
 console.log(fn.name,count+'/400 · '+errors+' discrepancies')
}
if(!total||fail)process.exitCode=1
