// Synthetic independent checks plus rounded engineering benchmarks. No job records.
const A=require('./power-tools.js'),ok=require('node:assert/strict')
const empty={nodes:[],loads:[]}
const initial=id=>{const [,,d,s]=A.extra.forms[id];return {...Object.fromEntries(d.map(([k,,v])=>[k,v??''])),...s}}
const run=(id,args={},p=empty)=>A.run(id,p,{...initial(id),...args})
const near=(x,y,e=1e-8)=>ok(Number.isFinite(x)&&Math.abs(x-y)<=e*Math.max(1,Math.abs(y)),x+' vs '+y)
const cases={
 window(n){
  const z=run('window',{fast:'1 20\n10 2',slow:'1 30\n10 3',ride:'1 '+n+'\n10 '+n/10,damage:'1 38\n10 3.8'})
  near(z.metrics['Ride-through margin s'],(20-n)/10)
  ok.equal(z.metrics.Review,n===20?'HOLD':'Within inputs')
 },
 supports(n){
  const z=run('supports',{application:'Conduit',groups:n+' 20 1 0 0',idmm:100})
  near(z.metrics['Actual %'],n*4);near(z.metrics['Limit %'],n===1?53:n===2?31:40)
  near(run('supports',{dead:n}).metrics['Support kN'],(n+18.8)*3*9.80665/1000)
 },
 mesh(n){
  const kw=20*n
  const z=run('mesh',{sources:'1 100 0 5 0 1000\n1 100 0 10 0 1000',branches:'1 2 2 0 1000\n2 3 2 0 1000\n1 3 4 0 1000',demands:'3 '+kw+' 0'})
  const v=480/Math.sqrt(3),r=(10/3+2)*.001,U=(v+Math.sqrt(v*v-4*r*kw*1000/3))/2,I=kw*1000/(3*U)
  near(z.rows[2][1],100*U/v);near(z.rows[3][3],I*2/3);near(z.rows[4][3],I/3)
  near(z.rows[5][3],I/2);near(z.metrics['Loss kW incl. sources'],3*I*I*r/1000)
 },
 coord(n){
  // t downstream = a/i, upstream = b/i² + zero. Also exercise a minimum strictly between knots below.
  const a=20+n,b=9000+500*n
  const z=run('coord',{lo:100,hi:1000,down:'100 '+a/100+'\n1000 '+a/1000,up:'100 '+b/1e4+'\n1000 '+b/1e6})
  let min=1e9
  for(let i=100;i<=1000;i+=.1)min=Math.min(min,b/i/i-a/i)
  near(z.metrics['Minimum interval s'],min,1e-6)
  ok.equal(z.metrics['Interval review'],'HOLD')
 },
 relay(n){
  const r=40+n,td=1+n/20,M=1.2+n/3
  const z=run('relay',{ctr:r,dial:td,faults:String(4*r*M),instant:'',open:.05,loadA:50}).rows[0]
  near(z[6],.05+td*(.0963+3.88/(M*M-1)))
 },
 segments(n){
  const l=25*n,t=n%2?30:40,k=n%2?3:7
  const z=run('segments',{sections:'tray 10 30 3 .05 .05\nconduit '+l+' '+t+' '+k+' .07 .06',pf:1})
  near(z.metrics['Run drop %'],100*Math.sqrt(3)*175*(.5+.07*l)/480000)
  near(z.metrics['Total available A'],n%2?230:260*.91*.7)
 },
 bond(n){
  const amps=[15,20,30,60,75,100,150,200,225,350,450,600,700,900,1100,1500,1800,2250,3000,6000]
  const target='14 12 10 10 8 8 6 6 4 3 2 1 1/0 2/0 3/0 4/0 250 350 400 800'.split(' ')
  ok.equal(run('bond',{oc:amps[n-1],energy:'',k:''}).metrics['Screened size'],target[n-1])
 },
 earth(n){
  const z=run('earth',{split:3*n}).metrics
  near(z['Grid Ω'],2.75,.002);near(z['Mesh V'],747.4*n/20,.004);near(z['Step V'],548.9*n/20,.002)
  near(z['Touch limit V'],838.2,.004);near(z['Step limit V'],2686.6,.004)
 },
 hrg(n){
  const ratio=n,ohm=50/n**2
  const z=run('hrg',{ratio,r:ohm,tol:0,vmin:100,vmax:100,states:'5 0'})
  const V=480/Math.sqrt(3)
  near(z.metrics['Max primary A'],V/50);near(z.metrics['Max resistor A'],V*n/50)
  near(z.rows[0][3],Math.sqrt(3)*480*2*Math.PI*60*5e-6)
  near(z.metrics['Max kW'],480*480/3/50000)
 },
 flash(n){
  const config=['VCB','VCBB','HCB','VOA','HOA'][n%5]
  const volts=[208,600,1250,13800][Math.floor((n-1)/5)]
  const z=run('flash',{config,volts,t1:100,t2:100}),w=run('flash',{config,volts,t1:200,t2:200})
  for(let i=0;i<2;i++){
   near(w.rows[i][4],z.rows[i][4]*2);ok(w.rows[i][6]>z.rows[i][6])
   ok(z.rows[i][1]>0)
  }
  ok(z.rows[0][1]>z.rows[1][1])
 },
 duty(n){
  const v=480,r=.001*n
  const z=run('duty',{networks:'100 '+[r,0,r,0,r,0,0,0].join(' ')})
  near(z.rows[0][2],v/(Math.sqrt(3)*r*1000))
  near(z.rows[1][2],v/(2*r*1000));near(z.rows[2][2],z.rows[0][2])
 },
 branch(n){
  const z=run('branch',{series:'Tested series',ir:10,mark:'Synthetic',parentIR:65,parentKA:32,pair:35,motors:10*n})
  ok.equal(z.metrics.Limits,n<=10?'Within inputs':'HOLD')
 },
 spectrum(n){
  const z=run('spectrum',{harmonics:'1 100\n5 '+n})
  near(z.metrics['THD I %'],n);near(z.metrics['K factor'],(1+25*(n/100)**2)/(1+(n/100)**2))
 },
 stages(n){
  const z=run('stages',{steps:n+' 10 0 1\n'+(2*n)+' 20 50 1'})
  near(z.metrics['Peak kVA'],3*Math.sqrt(n*n+100));near(z.rows[1][5],Math.hypot(n+50,10))
 },
 battery(n){
  const z=run('battery',{dutyCycle:'60 '+n+' 1 5',eff:100,dc:100})
  near(z.metrics['Raw Ah'],10*n+5);near(z.metrics['Minimum charger A'],10+(10*n+5)*1.15/10)
 }
}
for(const id of Object.keys(A.extra.forms)){
 run(id)
 for(let n=1;n<=20;n++)cases[id](n)
 console.log(id,'20/20')
}
// IEEE 1584-2018 Annex D. Match arcing kA, energy in J/cm² and boundary in mm.
for(const [o,values] of [[{},[[28.793,11.585,1029],[25.244,53.156,2669]]],[{volts:4160,bf:15,gap:104,width:762,height:1143,distance:914.4,t1:197,t2:223},[[12.979,12.152,1606],[12.675,13.343,1704]]]]){
 const rows=run('flash',o).rows
 values.forEach(([i,e,d],j)=>{near(rows[j][1],i,.00005);near(rows[j][4],e,.00005);near(rows[j][6],d,.0005)})
}
near(run('earth',{rods:0}).metrics['Mesh V'],1002.1,.002)
ok.equal(run('earth',{rods:0}).metrics['Mesh and step'],'HOLD')
const c=run('coord',{lo:1,hi:10,down:'1 1\n10 .1',up:'1 2\n10 .02'})
near(c.metrics['At downstream A'],4);near(c.metrics['Minimum interval s'],-.125)
const link=run('flash',{timing:'Curve',tcCase:'Trip',portion:1},{...empty,powerStudies:{coord:{cases:[{name:'Trip',inputs:{down:'1000 1\n50000 .02'}}]}}})
near(link.rows[0][3],1000/link.rows[0][1])
for(const [id,x] of [['coord',{lo:50}],['coord',{up:'10 1\n10 .1'}],['relay',{ctr:0}],['segments',{sections:'tray 20 30 8 .02 .05'}],['segments',{sections:'flex 10 30 3 .01'}],['bond',{oc:6001}],['earth',{shock:10}],['hrg',{states:'0 0'}],['flash',{bf:107}],['flash',{distance:300}],['flash',{gap:3}],['flash',{volts:15001}],['flash',{volts:4160,bf:66}],['flash',{hz:55}],['flash',{timing:'Curve',tc:'5 1\n500 .5'}],['duty',{networks:'10 20 30'}],['branch',{series:'Tested series'}],['spectrum',{harmonics:'1 90\n1 88'}],['stages',{steps:'-1 2 3 1'}],['battery',{eff:0}]])ok.throws(()=>run(id,x),Error,id)
console.log('Reference examples, cross-study coupling and rejection tests passed')

// Entry format compatibility. Signed kvar and equivalent PF must give equal phasors.
for(let n=1;n<=20;n++){
 const args={sources:'1 100 0 3 14 -',branches:''}
 for(const [prefix,sign] of [['L',1],['C',-1]]){
  const a=run('mesh',{...args,demands:'1 '+4*n+' '+prefix+'0.8'})
  const b=run('mesh',{...args,demands:'1 '+4*n+' '+3*n*sign})
  near(a.rows[0][1],b.rows[0][1]);near(a.rows[1][3],b.rows[1][3])
  ok.equal(a.rows[1][4],null);ok.equal(a.rows[1][6],'Rating missing')
  ok.equal(a.metrics['Ratings unchecked'],1)
 }
}
for(const demands of ['1 10 L0','1 1 L','1 1 C1.5','1 ? 11','1 -5 C0.9','1 1 ?','1 2 3 4'])ok.throws(()=>run('mesh',{demands}))
console.log('40 PF equivalences, omitted ratings and invalid entry checks passed')
