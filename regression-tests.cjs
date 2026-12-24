// Bifilar release 39. Synthetic engineering cases only. Run with node regression-tests.cjs
const A=require('./power-tools.js'),D=require('./engineering.js'),C=require('./cables.js')
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const src=fs.readFileSync(__dirname+'/hub.js','utf8')
const balance=vm.runInNewContext(src.slice(src.indexOf('const modes='),src.indexOf('function quickCalc'))+';powerBalance')
function close(x,y){assert(Number.isFinite(x)&&Math.abs(x-y)<1e-9*Math.max(1,Math.abs(y)),x+' vs '+y)}
for(let i=0;i<20;i++){
 const ph=i%2?'Three-phase':'Single-phase',v=[208,480,240,13800][i%4],hv=34500
 const f=.55+i*.023,p=30.2+42.1*i,q=p*Math.tan(Math.acos(f)),s=p/f,m=i%2?Math.sqrt(3):1
 const a=1000*s/v/m,eff=80+.9*i,shaft=p*eff/100
 const inputs={ph,v,hv,pf:f,kw:p,kva:s,q,a,eff,shaft,hp:shaft/.7457,wave:i%3?'Leading':'Lagging'}
 for(const mode of ['kw','kva','amps','ratio','measured','pq','sq','qf','hp','motor','transformer']){
  const z=balance(mode,inputs)
  assert(!z.error,z.error)
  close(z.P,p);close(z.Q,i%3?-q:q);close(z.F,f);close(z.S,s);close(z.amps,a)
  if(mode==='transformer')close(z.primary,s*1000/hv/m)
 }
}
const input={ph:'Three-phase',kw:800,pf:.8,v:'',wave:'Lagging'}
const z0=balance('kw',input)
close(z0.S,1000);close(z0.Q,600);assert.equal(z0.amps,null)
assert.equal(balance('kw',{...input,wave:'Distorted'}).Q,null)
assert.equal(balance('kva',{...input,pf:'',kva:1000}).P,null)
assert.equal(balance('amps',{...input,v:480,a:100,pf:''}).F,null)
assert.equal(balance('pq',{...input,kw:0,q:100}).F,0)
for (const [m,x] of [['kw',{pf:0}],['kw',{pf:1.03}],['ratio',{kva:799}],['measured',{a:5,v:480}],['sq',{kva:10,q:20}],['qf',{q:10,pf:1}],['motor',{eff:101,shaft:80}],['pq',{q:600,wave:'Distorted'}]])assert(balance(m,{...input,...x}).error,m)
console.log('220 power comparisons and input boundaries passed')
for(const ph of [1,3])for(const loadBasis of ['kVA','kW + PF','A + V']){
 const z=A.transformer(null,{ph,tap:0,limit:80,cool:100,growth:0,spare:0,ratings:'750 1000 1500',pf:.8,loadBasis,runningKw:800,kva:1000,runningV:480,runningA:1e6/480/Math.sqrt(ph)}).metrics
 close(z['Running kVA'],1000);close(z['Required kVA'],1250);close(z['Candidate kVA'],1500)
}
const run=['','','',480,80,'',.9,'A',1,'',100,'1C Cu','Tray',1,30,90,75,75,'Open',0,'None',3,'1/0']
const size=o=>C.calc(Object.assign(run.slice(),o))
const rx={size:'1/0',family:'1C Cu',route:'Tray',r:.1,x:.05}
for(const [s,cu,al] of [['1/0',260,205],['500',700,545],['600',780,615]]){
 for(const [family,base] of [['1C Cu',cu],['1C Al',al]]){
  for(const feet of [0,6,6.01])for(const sets of [1,2]){
   const a=size({11:family,13:sets,18:feet?'Solid':'Open',19:feet,22:s})
   const factor=s==='600'?(feet>6?.70:.75):(feet>6?.60:.65)
   close(a.raw,base);close(a.correct,factor*base);close(a.cap,sets*Math.min(a.term,factor*base));assert(a.proxy)
  }
  close(size({11:family,12:'Tray spaced',22:s}).correct,base)
 }
}
close(size({}).cap,150);close(size({11:'1C Al'}).cap,120);close(size({17:60}).cap,125)
close(size({15:75}).correct,230*.65)
close(size({14:50}).correct,260*.82*.65)
close(size({14:50,12:'Tray spaced',20:'LFMC'}).cap,170*.82)
close(size({23:rx}).volts,Math.sqrt(3)*80*(.09+.05*Math.sqrt(.19))*.1)
assert(!size({23:rx}).proxy);assert(!size({4:151}).okA);assert(size({4:151,13:2}).okA)
assert.equal(size({22:'Auto',4:5}).size,'1/0')
for(const bad of [{22:'1'},{18:'Vented'},{12:'Tray spaced',18:'Solid',19:10},{23:{...rx,r:0}},{23:rx,11:'1C Al'},{23:rx,22:'Auto'},{23:rx,12:'Tray spaced'},{19:101,18:'Solid'}])assert(size(bad).error)
console.log('Transformer equivalence, 42 tray configurations, thermal, R/X and entry boundaries passed')

const node=(tag,kind='Panel',ex={})=>({tag,kind,volts:480,id:tag,phases:3,frequency:60,...ex})
const load=(bus,kw,ex={})=>({tag:'L'+bus,bus,kw,unit:'kW',phase:3,voltage:480,id:'L'+bus,pf:1,type:'STATIC',duration:'other',...ex})
const study={season:'installed',slack:100,low:95,high:105}
let p={nodes:[node('GEN','Generator',{capacity:1000,spec:{kwRated:800}})],loads:[load('GEN',950)]}
probe('01',A.flow(p,study).metrics,A.security(p,study).rows[0])
p.nodes=[node('GEN','Panel',{rating:100,ratingRole:'limit',busAmps:600})];p.loads=[load('GEN',250)];probe('02',A.flow(p,study).rows,A.security(p,study).rows[0])
let q={nodes:[node('U','Utility',{sccr:22,spec:{ka:20,xr:10}})],loads:[load('U',35)]}
const net=D.route(q),b=net.roots[0],Z=.48/(Math.sqrt(3)*20)
const r=Z/Math.hypot(1,10),sx={...study,bus:b.id,r2:r,x2:r*10,r0:r*.1,x0:r,rn:0,xn:0,rf:0,xf:0,pre:100,hz:60,cycles:.5}
let a=A.sequence(q,sx),f=D.faults(q,net).get(b.id)
const c=D.circuits(q,q.nodes[0]).find(r=>r.load)
c.dev={type:'Breaker',unit:'TM',trip:60,frame:100,interrupt:22,volts:480,poles:3}
probe('03',a.rows.map(v=>v[5]),a.notes,f.status,D.protect(c,f.total,80).status)
let cable={volts:480,amps:80,pf:.9,mult:1.25,feet:150,family:'TC · All',route:'Tray',sets:1,air:30,base:90,fromT:75,toT:75,cover:'Open',solid:0,vd:3,der:100,ka:2,time:.25,k:100,start:0,peEnergy:25000000,peK:100,peArea:16}
let z=A.cable(null,cable);probe('04',z.metrics,z.notes[0])
let source=node('U','Utility',{spec:{ka:20,xr:10}}),tx=node('T','Transformer',{parent:'U',capacity:1000,inlet:480,volts:208,spec:{tap:2.5,z:5,xr:4}}),d={nodes:[source,tx],loads:[load('T',200,{voltage:208})]};const e=D.edges(d)[1];d.impedances={[e.id]:{mode:'Bus link'}}
probe('05',A.flow(d,study).rows[1][1],D.faults(d).get(e.to.id).error)
const g={nodes:[node('P')],loads:[load('P',200),load('?',300)]}
probe('06',A.demand(g,{growth:0,spare:0}).metrics,A.demand(g,{growth:0,spare:0}).notes)
try{A.flow(g,study)}catch(e){probe('06',e.message)}
const unt={nodes:[node('J')],loads:[load('J',100,{phase:1})]};probe('07',A.demand(unt,{growth:0,spare:0}).notes)
try{A.flow(unt,study)}catch(e){probe('07',e.message)}
let link={...q,cables:[{...C.make([]),from:'U',to:'LU',multiplier:1.25,feet:80}]}
probe('08',A.assets({nodes:[node('T','Transformer',{spec:{z:5,xr:10,vector:'Y',cooling:'AA',maker:'Test',model:'Test',sheet:'01',verified:'Vendor',revision:'a'},capacity:1500,inlet:13800})],loads:[]}))
let tr={nodes:[node('T','Transformer',{spec:{z:5,xr:10,tap:0},capacity:1500,inlet:13800})],loads:[]}
probe('09',A.run('transformer',tr,{asset:'T',feed:13800,kva:900,pf:.9,limit:80,cool:100,growth:0,spare:0,ratings:'1000 1500',ph:3,core:12,cu:2}).notes)
const dual={nodes:[node('U','Utility',{busAmps:600,spec:{ka:10,xr:5}}),node('V','Utility',{busAmps:600,spec:{ka:25,xr:5}}),node('P','Panel',{parent:'U'})],loads:[load('P',100)]}
const ed=D.edges(dual);dual.ties=[{id:'TIE',from:ed[1].to.id,to:ed[2].to.id}];dual.switches={[ed[2].id]:false,TIE:true}
probe('10',D.route(dual).items.get(ed[2].to.id).source,D.schedule(dual,dual.nodes[0]).connected.kw,D.schedule(dual,dual.nodes[1]).connected.kw)
const high={nodes:[node('G','Generator',{capacity:500,spec:{kwRated:400}})],loads:[load('G',400)]}
const x={bus:D.ports(high)[0].id,season:'installed',step:5,pf:1,start:20,startpf:.3,rating:500,engine:400,der:100,units:1,maxStart:100,maxStep:50,limit:100}
probe('11',A.generator(high,x).rows[0],A.generator(high,{...x,exclude:'LG'}).rows[0])


function probe(id,a,b,c,d){
 switch(id){
 case '01':assert.equal(a.Flags,1);assert.match(b.at(-1),/Engine kW/);break
 case '02':assert.match(a[0].at(-1),/Operating A/);assert.match(b.at(-1),/Operating A/);break
 case '03':close(a[0],20);assert(a[3]>30);assert.match(b.join(' '),/SCCR exceeded/);break
 case '04':assert.match(a['Circuit review'],/HOLD/);close(a['PE area margin mm²'],-34);break
 case '05':assert(a>202&&a<208/1.025);assert.match(b,/Off-nominal/);break
 case '06':if(typeof a==='string')assert.match(a,/Assign/);else{close(a['Excluded installed kW'],300);assert.match(a.Scope,/HOLD/)}break
 case '07':assert.match(String(a),/mixed phases|balanced/);break
 case '08':assert.equal(a.metrics.Review,1);assert.match(a.rows[0].at(-1),/loss/);break
 case '09':assert.match(a.join(' '),/copper loss/);break
 case '10':assert.equal(a,'V');close(b,100);close(c,0);break
 case '11':assert.match(a.at(-1),/Engine/);assert.match(b.at(-1),/replacement/);break
 default:assert.fail(id)
 }
}
assert.throws(()=>A.flow(g,study),/Assign/)
assert.throws(()=>A.flow(unt,study),/balanced/)
q.powerStudies={sequence:{inputs:sx,cases:[{name:'missing',inputs:{bus:b.id}}]}}
const checks=A.sequenceReviews(q).get(b.id)
assert.equal(checks.length,2);assert(checks.every(r=>r.hold));close(checks[1].value,a.rows[3][5])
close(D.schedule(dual,dual.nodes[1]).energized[0].kw,100)
close(D.schedule(dual,dual.nodes[0]).energized[0].kw,0)
const edge=ed[2]
dual.impedances={[edge.id]:{cableId:'run'}}
dual.cables=[{id:'run',trial:'1/0',family:'1C Cu',route:'Tray',from:'U',to:'P',feet:100,sets:1}]
assert.match(D.cableZ(dual,edge).reason,/layout-specific/)
dual.cables[0].trayZ=rx
close(D.cableZ(dual,edge).r,10);close(D.cableZ(dual,edge).x,5)
dual.cables[0].trial='2/0'
assert.match(D.cableZ(dual,edge).reason,/layout-specific/)
console.log('Study regression probes and impedance coupling passed')
const E=require('./engine.js')
const pumpSource=fs.readFileSync(__dirname+'/app.js','utf8')
const pump=vm.runInNewContext(pumpSource.slice(pumpSource.indexOf('function calculate('),pumpSource.indexOf('function parse('))+';calculate')
for(let i=1;i<=20;i++){
 const v=i%2?480:600,pf=.75+i*.01,p=48+30*i,q=p*Math.tan(Math.acos(pf)),s=p/pf,amps=1000*s/v/Math.sqrt(3)
 const pumpInput={hp:25*i,v,load:60+i,motor:89+i/4,drive:95+i/5,pf}
 close(pump(pumpInput).amps,pumpInput.hp*746*pumpInput.load*100/(pumpInput.motor*pumpInput.drive*pf*v*Math.sqrt(3)))
 for(const [unit,kw] of [['kW',p],['kVA',s],['kvar',q],['A',amps]]){
  const one=E.rowPower(E.loadRow({unit,kw,pf},v)).installed
  close(one.kw,p);close(one.kva,s);close(one.kvar,q);close(one.amps,amps)
 }
 const total=E([{unit:'kW',kw:p,pf},{unit:'kW',kw:80,pf:1}],'installed',null,null,undefined,v)
 close(total.kva,Math.hypot(80+p,q))
}
const trial={...cable,peArea:60,family:'1C Cu',traySize:'1/0',trayR:.1,trayX:.05}
const reviewed=A.cable(null,trial)
assert.equal(reviewed.rows.length,1);assert.equal(reviewed.metrics['Minimum screened size'],'Fixed trial only')
assert.throws(()=>A.cable(null,{...trial,trayX:''}),/Verify trial/)
console.log('20 pump examples, 80 equipment inputs and 20 aggregate demand comparisons passed')
