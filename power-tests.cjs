// Run from the repository root with node power-tests.cjs [1..12]. Deterministic, no project files required.
const D=require('./engineering.js'),assert=require('node:assert/strict')
const {equal:eq,ok}=assert
function near(a,b){ok(Number.isFinite(a)&&Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(b)),a+' vs '+b)}
const factors={C:1,S:0,I:.3,WR:.1}
const node=(tag,kind='Panelboard',extra={})=>({id:tag+'-id',tag,kind,volts:480,phases:3,...extra})
const load=(tag,bus,kw,extra={})=>({id:tag+'-id',tag,bus,kw,pf:1,unit:'kW',phase:3,voltage:480,type:'STATIC',...extra})
const project=(nodes=[],loads=[])=>({id:'P',v:480,nodes,loads,links:[],factors})
const A=require('./power-tools.js'),C=require('./cables.js')
const test=(n,fn)=>{
 if(process.argv[2]&&Number(process.argv[2])!==n)return
 for(let i=1;i<=20;i++){
  try{fn(i)}catch(e){console.error('Failed module',n,'case',i);throw e}
 }
 console.log(n,'· 20/20 passed')
}
const bad=(f,pattern)=>assert.throws(f,pattern)

test(1,i=>{
 const n=node('A'+i,['Motor','Transformer','Utility','VFD','Panel'][i%5],{frequency:60,inlet:13800,capacity:200+i,spec:{maker:'OEM',model:'Q'+i,sheet:'D'+i,revision:'A',verified:'Vendor'}})
 const p=project([n],[load('L',n.tag,55)])
 ok(A.assets(p).rows[0][9].includes('Missing'))
 Object.assign(n,{busAmps:800,sccr:35})
 Object.assign(n.spec,{noLoad:2,loadLoss:10,nameA:125,rpm:1780,lra:600,z:5,xr:8,ka:20,vector:'Dyn1',cooling:'ONAN',inputA:180,outputA:175,overload:150,seconds:60,ways:42})
 const a=A.assets(p),f=A.fields(D.kind(n))
 eq(a.metrics.Review,1);eq(a.rows[0][9],'—');ok(f.length>6)
 eq(A.assets(p,{filter:'q'+i}).rows.length,1)
 p.loads[0].tag=' '+n.tag.toLowerCase()
 eq(A.assets(p).metrics.Review,2)
 n.spec={...n.spec,nameA:100,lra:50,minKa:30,ka:5,fanKva:10,overload:75,verified:'bad'}
 ok(A.assets(p).rows[0][9].includes('Data source'))
})
test(2,i=>{
 const a=node('U','Utility'),b=node('G','Generator'),m=node('M','MCC',{parent:'U',rating:600,busAmps:5})
 const p=project([a,b,m],[load('P','M',100+i,{pf:.8}),load('F','G',i)])
 const [u,g,z]=D.ports(p),id=D.edges(p).find(e=>e.to.id===z.id).id
 p.ties=[{id:'T',from:g.id,to:z.id}]
 p.operatingCases=[D.capture(p,'Transfer')]
 Object.assign(p.operatingCases[0].switches,{[id]:false,T:true})
 const saved=JSON.stringify(p),x={season:'installed',outages:'All paths'},r=A.security(p,x)
 near(r.metrics['Worst lost kW'],100+i);eq(r.rows[2][3],0);near(r.rows[2][2],100+2*i)
 eq(r.rows[0][5],'M');eq(r.rows.length,6);eq(JSON.stringify(p),saved)
 p.switches={T:true};bad(()=>A.security(p,x),/multiple incomers/)
 p.switches={T:true,[id]:false};near(A.security(p,x).metrics['Worst lost kW'],100+2*i)
})
test(3,i=>{
 const p=project([node('SW','SWG'),node('M','MCC',{parent:'SW'})],[load('P','M',10*i,{pf:.8,s:80,w:40,su:.6}),load('L','M',20,{service:'I',w:15,s:100}),load('O','SW',i*100),load('X','?',i)])
 const x={bus:D.ports(p)[1].id,growth:i,spare:10},copy=JSON.stringify(p)
 const z=A.demand(p,x)
 near(z.rows[1][2],4.8*i+6);near(z.rows[1][3],3.6*i);near(z.rows[0][6],12.5*i+20)
 near(z.metrics['Planning kVA'],Math.sqrt((8*i+6)**2+(6*i)**2)*(100+i)*.011)
 near(A.demand(p,{...x,factorI:50}).rows[1][2],4.8*i+10)
 bad(()=>A.demand(p,{...x,factorC:101}),/demand/)
 eq(z.metrics.Governing,'Peak summer');ok(z.notes.length);eq(copy,JSON.stringify(p))
 near(A.demand(p,{...x,bus:''}).rows[0][2],110*i+20)
 p.powerStudies={demand:{cases:[{name:'high',inputs:{factorI:100}}]}}
 const opts={...x,limit:100,cool:100,ratings:'1000 2000',ph:3,tap:0,serviceCase:'high'}
 near(A.run('transformer',p,opts).metrics['Required kVA'],A.demand(p,{...x,factorI:100}).metrics['Planning kVA'])
 bad(()=>A.run('transformer',p,{...opts,serviceCase:'removed'}),/saved load/)
 bad(()=>A.demand(p,{...x,bus:'gone'}),/live bus/)
})
test(4,i=>{
 const x={hv:13800,lv:480,feed:13800,kva:900+i*10,pf:.8,rated:1500,ph:i%2?1:3,growth:15,spare:10,limit:85,cool:90,ratings:'2000, 1000,1500, 2000',tap:i-10,z:5,xr:4/3,core:2,cu:15}
 const z=A.transformer(null,x),k=x.kva/1500
 near(z.metrics['Required kVA'],x.kva*1.265/.765)
 near(z.metrics['Approx. loaded V'],48000/(90+i)-480*k*.048)
 near(z.metrics['Running loss kW'],2+15*k*k);eq(z.rows.length,3)
 eq(z.metrics['Candidate kVA'],2000);near(z.rows[1][4],1500000/(480*Math.sqrt(x.ph)))
 const y=A.transformer(null,{...x,hv:'',rated:'',pf:'',core:'',z:''})
 near(y.metrics['Required kVA'],z.metrics['Required kVA'])
 eq(y.metrics['Approx. loaded V'],undefined)
 bad(()=>A.transformer(null,{...x,kva:''}),/Enter running kVA/)
 bad(()=>A.transformer(null,{...x,z:0}),/Z %/)
 const p=project([node('SW')],[load('L','SW',x.kva*.8,{pf:.8})])
 near(A.transformer(p,{...x,bus:D.ports(p)[0].id}).metrics['Required kVA'],z.metrics['Required kVA'])
})
test(5,i=>{
 const x={pre:100*i,prepf:.8,step:100,pf:1,start:500,startpf:.6,rating:800,engine:600,der:80,units:i%5+1,maxStart:200,maxStep:140,limit:80}
 const z=A.generator(null,x)
 near(z.metrics['Start total kVA'],Math.sqrt((i*100+300)**2+(75*i+400)**2))
 eq(z.metrics['Units for steady load'],Math.ceil(Math.max((100*i+100)/384,Math.sqrt((100*i+100)**2+(75*i)**2)/512)))
 eq(z.metrics['With one spare'],1+Math.max(3,z.metrics['Units for steady load']))
 near(z.rows[0][2],(100*i+100)/4.8/x.units);eq(z.rows[0][6].includes('Step kW'),x.units<=2)
 if(x.units===1)eq(z.rows[1][6],'No supply')
 const p=project([node('A')],[load('M','A',i*100,{pf:.8})])
 near(A.generator(p,{...x,season:'installed',bus:D.ports(p)[0].id}).metrics['Running kVA'],z.metrics['Running kVA'])
 const y=A.generator(p,{...x,bus:D.ports(p)[0].id,season:'installed',exclude:p.loads[0].id,hz:60,vband:5,fband:1,trace:'0 100 60\n1 84 56\n2 100 60\n3 105.1 60\n'+(4+i)+' 100 60'})
 near(y.metrics['Both back in band s'],4+i);near(y.metrics['Running kW'],100)
 bad(()=>A.generator(null,{...x,units:2.5}),/whole/)
})
test(6,i=>{
 const type=i%3,method=['Direct','Star / delta','Reduced voltage'][type],f=[1,1/3,.64][type],x={shaft:i*10,volts:460,pf:.85,eff:92,hz:60,poles:4,rpm:1760,j:1+i,lra:550,method,startV:80,curve:'0 120 10\n50 140  '+(10+20*f)+'\n90 140 '+(10+20*f)}
 const z=A.motor(null,x),omega=176*Math.PI/3
 near(z.metrics['Time to last point s'],x.j*omega**2*.9/(10000*i*(1.2*f-.1)))
 near(z.metrics['Starting line A'],550*[1,1/3,.8][type])
 eq(A.motor(null,{...x,curve:'0 120 0\n90 110 120'}).rows[1][5],'Stall')
 const p=project([],[load('M','F',i*10,{unit:'HP',split:100,mpf:.85,eff:92})])
 near(A.motor(p,{...x,load:p.loads[0].id}).metrics['Rated input kW'],i*10*.74569987/.92)
 const size=A.motor(null,{...x,curve:'',lra:'',j:'',required:i*5,der:80,ratings:'30 55 75 110 132'})
 near(size.metrics['Min shaft rating kW'],6.25*i)
 eq(size.metrics['Time to last point s'],undefined)
 bad(()=>A.motor(null,{...x,poles:3}),/even/)
})
test(7,i=>{
 const x={shaft:30+i,volts:460,pf:.85,eff:92,supply:480,deff:97,truepf:.96,fla:100,der:80,output:125,input:120,maxV:480,overload:150,seconds:25,period:110,cycle:'10 140\n70 50\n20 130',length:i*5,allowed:60}
 const z=A.drive(null,x)
 near(z.metrics['Cycle RMS A'],Math.sqrt((19600+7*2500+2*16900)/10))
 near(z.metrics['Worst overload s'],40);near(A.drive(null,{...x,period:30}).metrics['Worst overload s'],30)
 ok(z.notes.includes('Overload duration exceeded.'));eq(z.notes.some(l=>l.includes('Lead exceeds')),i>12)
 near(z.metrics['Est. input A'],(30+i)*1000/(Math.sqrt(3)*480*.97*.96*.92))
 const steps=Array.from({length:7},(_,j)=>[1+(13*j+i)%11,70+(7*i+23*j)%85])
 const values=steps.flatMap(([n,v])=>Array(n).fill(v)),window=25+i*3
 const brute=limit=>Math.max(...values.map((_,j)=>Array.from({length:window},(_,k)=>+(values[(j+k)%values.length]>limit)).reduce((a,b)=>a+b)))
 const a=A.drive(null,{...x,cycle:steps.map(r=>r.join(' ')).join('\n'),period:window,spectrum:'5 3\n7 4',hz:60,choke:3})
 near(a.metrics['THDi %'],5);near(a.metrics['Worst overload s'],brute(100))
 near(a.metrics['Reactor mH/phase'],480*.03*1000/(Math.sqrt(3)*120*120*Math.PI))
 const needed=Math.max(...[100,a.metrics['Cycle RMS A'],Math.max(...values)/1.5,values.filter(v=>brute(v)<=25).sort((a,b)=>a-b)[0]])
 near(a.metrics['Min catalog output A'],needed/.8)
 bad(()=>A.drive(null,{...x,cycle:'-1 40'}),/duration/)
})
test(8,i=>{
 const x={volts:480,amps:70+i,pf:.8,mult:1.25,feet:200,family:'TC · All',route:'Tray',sets:1,air:30,base:90,fromT:75,toT:75,cover:'Open',solid:0,vd:3,der:90,ka:2+i,time:.25,k:143,start:550,startpf:.35,max:12}
 const r=A.cable(null,x),a=r.rows.find(t=>t[0]==='1/0')
 near(a[2],150);near(a[3],Math.sqrt(3)*(70+i)*(.127*.8+.044*.6)*.2/4.8)
 near(r.metrics['Thermal minimum mm²'],(i+2)*500/143);ok(Math.abs(a[1]-53.475)<.01)
 const c={...C.make([]),voltage:480,load:70+i,pf:.8,multiplier:1.25,feet:200,family:'TC · All'}
 const y=A.cable({nodes:[],loads:[],cables:[c]},{...x,cable:c.id})
 assert.deepEqual(y.rows,r.rows)
 const u=A.cable(null,{...x,energy:'Let-through I²t',i2t:((i+2)*500)**2,peEnergy:(100*i)**2,peK:100,peArea:10})
 near(u.metrics['PE area margin mm²'],10-i)
 near(u.metrics['Thermal minimum mm²'],r.metrics['Thermal minimum mm²'])
 eq(u.metrics['Minimum screened size'],r.metrics['Minimum screened size'])
 eq(A.cable(null,{...x,amps:10000}).metrics['Minimum screened size'],'None')
 bad(()=>A.cable(null,{...x,time:.03}),/let-through/)
})
test(9,i=>{
 const x={kind:'Tray',bundle:'2 20 1.2\n'+i+' 10 .4',depth:45,gap:5,fill:40,reserve:20,mass:12,sizes:'50 100 150 300 450'}
 const a=A.raceway(null,x),b=A.raceway(null,{...x,kind:'Conduit'})
 near(a.metrics['Width needed mm'],45+15*i);near(a.metrics['Mass kg/m'],2.4+.4*i)
 near(b.metrics['Area-based ID mm'],Math.sqrt((800+i*100)/.32))
 near(b.rows[1][2],8+i)
 eq(A.raceway(null,{...x,mass:2}).metrics['First candidate mm'],'None')
 eq(A.raceway(null,{...x,depth:15}).metrics['First candidate mm'],'None')
 const lane=A.raceway(null,{...x,between:5+i,barrier:3})
 near(lane.metrics['Width needed mm'],48+16*i)
 near(lane.rows[1][1],97*45)
 bad(()=>A.raceway(null,{...x,reserve:100}),/unused/)
})
test(10,i=>{
 const x={mode:'Resistance',volts:4160,ratio:i,hz:i%2?60:50,cap:2+i/10,target:i,time:10,resistors:'1 5 10'}
 const a=A.ground(null,x),r=a.metrics['Resistor Ω'],v=4160/Math.sqrt(3)
 near(r*i**2,v/i);near(a.metrics['Thermal kW'],(i*i)**2*r/1000)
 near(a.rows[1][6],a.rows[1][4]*10)
 near(a.rows[1][4],(v/i)**2/5000)
 near(A.ground(null,{...x,mode:'Ungrounded'}).metrics['Charging A'],2*Math.PI*x.hz*x.cap*1e-6*4160*Math.sqrt(3))
 near(A.ground(null,{...x,mode:'Solid',rsum:3,xsum:4}).metrics['Bolted SLG A'],3*v/5)
 const g=A.ground(null,{mode:'Grid',rho:100+i,area:2000,length:500,depth:1,grid:500})
 near(g.metrics['Ground rise V'],500*(100+i)*(.002+(1+10/11)/200))
 bad(()=>A.ground(null,{...x,ratio:0}),/ratio/)
})
test(11,i=>{
 const hv=node('U','Utility',{volts:13800}),t=node('TX','Transformer',{parent:'U',inlet:13800,capacity:1000,spec:{tap:i-10,z:5,xr:4/3}}),d=node('F','Panel',{parent:'TX'})
 const p=project([hv,t,d],[load('A','F',10*i,{pf:.8}),load('B','F',5*i,{pf:1})])
 const [src,tx,fd]=D.edges(p)
 p.impedances={[tx.id]:{mode:'Manual',r:190.44,x:380.88},[fd.id]:{mode:'Manual',r:2.304,x:4.608}}
 const x={season:'installed',slack:100,low:95,high:105},a=A.flow(p,x)
 // Independent two-bus solution of the quadratic for squared receiving voltage.
 const tap=1+(i-10)/100,E=1/tap,R=.04+.001/tap**2,X=.06+.002/tap**2,P=.015*i,Q=.0075*i
 const B=E*E-2*(R*P+X*Q),sq=.5*(B+Math.sqrt(B*B-4*(R*R+X*X)*(P*P+Q*Q)))
 near(a.rows[2][1],480*Math.sqrt(sq));near(a.metrics['Source kW'],P*1000+1000*R*(P*P+Q*Q)/sq)
 near(a.metrics['Loss kvar'],1000*X*(P*P+Q*Q)/sq)
 ok(a.metrics['Balance error VA']<.001)
 const v=A.flow(p,{...x,sources:'U, '+(98+i/5)}).rows[0][2]
 near(v,98+i/5)
 bad(()=>A.flow(p,{...x,sources:'UNKNOWN, 100'}),/label/)
 p.impedances[fd.id].r=100000;bad(()=>A.flow(p,x),/unstable|converge/)
 delete p.impedances[fd.id];bad(()=>A.flow(p,x),/impedance/)
})
test(12,i=>{
 const k=.01*i,x={volts:480,r1:k,x1:2*k,r2:k,x2:2*k,r0:3*k,x0:6*k,rn:k,xn:2*k,rf:0,xf:0,pre:100,hz:60,cycles:.5,sccr:5}
 const a=A.sequence(null,x),r=a.rows,v=.48/Math.sqrt(3),z=Math.sqrt(5)*k
 near(r[0][5],v/z);near(r[1][2],.48/(2*z));near(r[1][1],0)
 near(r[2][4],3*v/(8*z));near(r[2][3],0)
 near(r[3][1],0);near(r[3][4],3*v/(13*z));near(r[3][2],v/z*Math.sqrt(3*(1+6+36))/13)
 near(a.metrics['3φ asym. estimate kA'],v/z*Math.sqrt(1+2*Math.exp(-Math.PI)))
 const p=project([node('U','Utility',{spec:{ka:v/z,xr:2}})])
 const b=A.sequence(p,{...x,season:'installed',bus:D.ports(p)[0].id})
 near(b.rows[3][4],r[3][4])
 Object.assign(p.nodes[0].spec,{minKa:v/(2*z),minXR:1+i*.1})
 const weak=A.sequence(p,{...x,season:'installed',bus:D.ports(p)[0].id,sourceCase:'Minimum utility'})
 near(weak.metrics['3φ kA'],v/(2*z));near(weak.metrics['3φ X/R'],1+i*.1)
 near(p.nodes[0].spec.ka,v/z)
 const peaks=Array.from({length:8001},(_,j)=>{const theta=j*Math.PI/8000;return Math.hypot(Math.sin(theta),Math.cos(theta)-Math.exp(-theta/(1+i*.1)))})
 ok(Math.abs(weak.metrics['3φ R–L peak kA']/(v/(2*z)*Math.SQRT2)-Math.max(...peaks))<1e-7)
 near(A.sequence(null,{...x,rf:k,xf:2*k}).rows[2][1],3*v/(11*z))
 bad(()=>A.sequence(null,{...x,x2:'',r2:0}),/X₂/)
})

if(!process.argv[2]){
 for(let i=1;i<=20;i++){
  const v=i%2?480:600,a=node('U','Utility',{volts:v,frequency:60,spec:{ka:50,xr:9}}),b=node('B','Panel',{parent:'U',volts:v,frequency:60})
  const p=project([a,b],[load('D','B',75+i,{voltage:v,pf:.89})])
  const e=D.edges(p)[1],feet=i*75,sets=1+i%4
  const row={...C.make([],a.id,b.id),family:'TC · All',trial:'1/0',feet,sets}
  p.cables=[row]
  const run=x=>A.run(x,p,{season:'installed',slack:100,low:95,high:105,bus:e.to.id,r2:.01,x2:.02,r0:.02,x0:.02,rn:0,xn:0,rf:0,xf:0,pre:100,hz:60,cycles:.5})
  p.impedances={[e.id]:{mode:'Manual',r:.127*feet/sets,x:.044*feet/sets}}
  const flow=run('flow'),seq=run('sequence')
  p.impedances[e.id]={mode:'Fixed cable',cableId:row.id}
  assert.deepEqual(run('flow').rows,flow.rows)
  assert.deepEqual(run('sequence').rows,seq.rows)
  row.feet*=2
  ok(run('flow').metrics['Loss kW']>flow.metrics['Loss kW'])
  ok(run('sequence').metrics['3φ kA']<seq.metrics['3φ kA'])
  row.trial='Auto'
  bad(()=>run('flow'),/fixed trial/)
  b.frequency=a.frequency=50
  bad(()=>run('flow'),/60 Hz/)
  b.frequency=a.frequency=60
  row.id='replaced'
  bad(()=>run('sequence'),/Cable changed/)
 }
 console.log('20/20 fixed cable paths passed')
}
