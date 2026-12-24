// Offline. Published operating points and independent regression calculations.
// Example CTs, breaker delays and time bands are test fixtures only.
const ok=require('node:assert/strict'),A=require('./power-tools.js'),L=require('./reuse.js')
const p={loads:[],nodes:[]}
const initial=id=>{const [,,d,s]=A.extra.forms[id];return {...Object.fromEntries(d.map(([k,,v])=>[k,v??''])),...s}}
const near=(a,b,e=1e-8)=>ok(Number.isFinite(a)&&Math.abs(a-b)<=e,a+' vs '+b)
const relay=x=>A.run('relay',p,{...initial('relay'),ctr:100,pickup:1,dial:1,loadA:0,instant:'',sepamIn:100,faults:'200\n500\n1000',...x})
const coord=x=>A.run('coord',p,{...initial('coord'),coordMode:'Relay pair',...x})

// SEL RTAC PowerSystemProtection, 20180920, p. 9, Tables 1 and 2.
// https://cdn.selinc.com/assets/Literature/Miscellaneous/RTAC%20Library%20Extension%20Manuals/PowerSystemProtection.pdf?v=20181019-202244#page=9
// Independent numeric evaluations at M=2, 5 and 10 with a time dial of one.
const expected={
 U1:[.76761344,.34052206,.24327304],U2:[2.16333333,.42791667,.24010101],
 U3:[1.38963333,.25796667,.13549192],U4:[1.9252,.27145,.09247273],
 U5:[.2476148,.10716745,.07518748],C1:[10.02902702,4.27972007,2.97059862],
 C2:[13.5,3.375,1.5],C3:[26.66666667,3.33333333,.80808081],
 C4:[120,30,13.33333333],C5:[1.77848432,.75193689,.51825181]
}
for(const [code,values] of Object.entries(expected)){
 const law='SEL '+code
 const z=relay({law})
 values.forEach((v,j)=>near(z.rows[j][4],v))
 ok(z.notes.some(n=>n.includes('SEL RTAC')))
 ok.equal(relay({law,faults:'100'}).rows[0][4],null)
}
// Schneider Sepam series 20, PCRED301005EN, tripping time example and
// K factors at 2, 5 and 6 times Is. VIT, T=.8 s, 6 Is -> 1.44 s.
// https://download.se.com/files?p_Doc_Ref=PCRED301005EN&p_File_Name=PCRED301005EN_14.pdf&p_enDocType=User+guide#page=78
for(const [code,values] of Object.entries({SIT:[3.376,1.441,1.292],VIT:[9,2.25,1.80],EIT:[33,4.125,2.829]})){
 const law='Sepam 20 '+code
 const z=relay({law,dial:.8,faults:'200\n500\n600\n1000\n2000\n5000'})
 values.forEach((v,j)=>near(z.rows[j][4],.8*v,.00041))
 near(z.rows[3][4],.8)
 near(z.rows[4][4],z.rows[5][4])
 if(code==='VIT')near(z.rows[2][4],1.44)
 ok.equal(relay({law,faults:'119'}).rows[0][4],null)
 ok(relay({law,faults:'120'}).rows[0][4]>0)
 near(relay({law,sepamIn:50,ctr:120,faults:'2500'}).rows[0][4],relay({law,sepamIn:50,ctr:120,faults:'2000'}).rows[0][4])
 for(const probe of [{dial:0.099},{dial:12.501},{sepamIn:40},{sepamIn:1001},{sepamIn:''}])ok.throws(()=>relay({law,...probe}),/Sepam/)
}
ok.equal(relay({law:'Sepam 20 SIT',instant:3,definite:.03}).rows[1][7],'50')

// Independent sweep against exact stationary points, including differing
// exponents and multiple plateaus. Verify the plotted points independently.
const laws={
 'SEL U1':m=>.0226+.0104/(m**.02-1),
 'SEL U3':m=>.0963+3.88/(m*m-1),
 'SEL C5':m=>.05/(m**.04-1),
 'SEL C4':m=>120/(m-1),
 'Sepam 20 VIT':m=>9/(Math.min(20,m)-1),
 'Sepam 20 EIT':m=>99/(Math.min(20,m)**2-1)
}
let count=0,inside=0
for(const downLaw in laws)for(const upLaw in laws)for(const k of [1,2,3]){
 const lo=250,hi=10525,scale=.65*k,dial=k*.38,upDial=1.65/k,upPickup=120,downPickup=160
 const z=coord({lo,hi,scale,downPickup,upPickup,downLaw,upLaw,downDial:dial,upDial,downOpen:.084,upTol:4,downTol:6})
 const d=i=>1.06*dial*laws[downLaw](i/downPickup)+.084,u=i=>.96*upDial*laws[upLaw](i*scale/upPickup)
 let min=Math.min(...[20*downPickup,20*upPickup/scale].filter(i=>i>lo&&i<hi).map(i=>u(i)-d(i)))
 for(let j=0;j<=40000;j++){
  const i=lo*(hi/lo)**(j/40000)
  min=Math.min(min,u(i)-d(i))
 }
 near(z.metrics['Minimum interval s'],min,1e-6*Math.max(1,Math.abs(min)))
 const at=z.metrics['At downstream A']
 if(at>lo&&at<hi)inside++
 for(const [i,j,s,t,delta] of z.rows){
  near(j,i*scale);near(s,d(i));near(t,u(i));near(delta,u(i)-d(i))
 }
 count++
}
ok(inside>0)
for(const probe of [{downLaw:'invalid'},{upPickup:250},{downOpen:0},{downTol:-1},{upTol:100},{coordMode:'invalid'},{downLaw:'Sepam 20 EIT',downIn:''}])ok.throws(()=>coord(probe))
ok.equal(coord({upDial:10}).metrics['Interval review'],'Screen only')
ok.equal(coord({upDial:.5}).metrics['Interval review'],'HOLD')
const inputs={...initial('coord'),coordMode:'Relay pair'}
const project={...p,powerStudies:{coord:{cases:[{name:'pair',inputs}]}}}
const flash={...initial('flash'),tcCase:'pair',timing:'Curve',portion:1}
ok.throws(()=>A.run('flash',project,flash),/total clearing/)
ok.throws(()=>A.flash(project,flash),/total clearing/)
for(const [id,k] of [['flash','tc'],['window','slow']]){
 const ref={type:'study',key:'pair',fields:[k],study:'coord'}
 ok.throws(()=>L.resolve(id,project,{references:[ref]},A),/total clearing/)
}
console.log('SEL U1–U5 and C1–C5, Sepam 20 SIT/VIT/EIT, '+count+' coordination sweeps ('+inside+' interior minima), invalid settings and unsafe reuse guards passed')
// Two independently saved Relay & CT cases. The comparison must use the
// current relay values on each run, and refuse incompatible case edits.
const down={...initial('relay'),law:'Sepam 20 VIT',dial:.8},up={...initial('relay'),law:'SEL U1',dial:5}
const live={...p,powerStudies:{relay:{cases:[{name:'R1',inputs:down},{name:'R2',inputs:up}]}}}
const pair={...inputs,lo:1000,hi:5000,downTol:0,upTol:0}
const refs=L.choices(live,'coord').filter(q=>q.study==='relay')
ok.equal(refs.length,4)
const link=q=>({...q,fields:Object.keys(L.source(live,'coord',q,pair,A,['coord']))})
pair.references=[link(refs[0]),link(refs[3])]
const solve=patch=>A.run('coord',live,{...pair,...patch})
const row=()=>solve().rows[0]
near(row()[2],.8*9/(1000/480-1)+.066)
near(row()[3],5*(.0226+.0104/((1000/480)**.02-1)))
down.ctr=110;down.open=.08;up.dial=6
near(row()[2],.8*9/(1000/440-1)+.08)
near(row()[3],6*(.0226+.0104/((1000/480)**.02-1)))
ok.throws(()=>solve({coordMode:'Manual envelopes'}),/Relay pair/)
ok.throws(()=>solve({scale:2}),/50 element/)
ok.throws(()=>solve({references:[link(refs[0]),link(refs[1])]}),/distinct/)
ok.throws(()=>solve({references:[{...link(refs[0]),fields:['downLaw']}]}),/complete/)
for(const change of [{floor:.05},{delay:.10},{dial:-1},{instant:40},{loadA:500},{law:'unknown'}]){
 const before={...down}
 Object.assign(down,change)
 ok.throws(()=>solve())
 Object.assign(down,before)
}
down.instant='';up.instant=''
ok.throws(()=>solve({hi:25000}),/burden/)
live.powerStudies.relay.cases.pop()
ok.throws(()=>solve(),/unavailable/)
console.log('Two linked relay cases, live CT and timing changes, partial-link and invalidation checks passed')
// Schneider 48049-137-05, 9 dial positions × 23 published points per column.
const micro='MicroLogic 5.0P / 6.0P',eaton='Eaton LGS + QBHW'
const microCase={coordMode:micro,mlSensor:400,mlPickup:.8,mlShort:'No'}
// Check all tabulated multipliers, allowable settings and special delay bands.
const dial=['Minimum',1,2,4,8,12,16,20,24]
let points=0
for(const mlCurve of ['Standard I²t','DT','SIT','VIT','EIT','HVF']){
 for(const [i,mlDelay] of dial.entries()){
  const o=coord({...microCase,mlCurve,mlDelay})
  near(o.metrics['Ir A'],320)
  const standard=mlCurve==='Standard I²t'
  ok.equal(o.rows.length,standard?3:4)
  near(o.rows[1][3],i?mlDelay:standard?.5:mlCurve==='DT'?.52:.7)
  for(const [j,[m,a,lo,hi,pct]] of o.rows.entries()){
   near(a,320*[1.5,6,7.2,10][j])
   near(lo,hi*(1-pct/100))
   ok(hi>0&&lo>0&&hi>lo)
   points++
  }
  if(standard)near(o.rows[0][3],i?mlDelay*25:12.5)
 }
}
ok.equal(points,207)
const min=(mlCurve,mlDelay='Minimum',mlShort='No')=>coord({...microCase,mlCurve,mlDelay,mlShort}).rows
near(min('Standard I²t')[2][3],.34)
near(min('Standard I²t','Minimum','Yes')[2][3],.5)
near(min('SIT',24)[0][2],63.7)
near(min('EIT',2)[3][2],.42)
near(min('HVF',1)[3][2],.28)
near(min('HVF',1)[2][2],.42)
near(min('HVF',24)[0][2],5530)
near(min('DT',24)[3][3],16.6)
ok.throws(()=>min('Standard I²t','Minimum','Check setting'))
ok.throws(()=>min('Standard I²t',3))
const pairTest={coordMode:eaton,branchFault:10.968,lineFault:67}
const examplePair=coord(pairTest)
near(examplePair.metrics['Selectivity margin kA'],3.432)
near(examplePair.rows[0][3],18);near(examplePair.rows[1][3],11.032)
ok.equal(coord({...pairTest,branchFault:14.4}).metrics['Table review'],'Screen only')
for(const more of [{branchFault:14.401},{lineFault:85.1},{branchFault:22.001}])ok.equal(coord({...pairTest,...more}).metrics['Table review'],'HOLD')
ok.throws(()=>coord({...pairTest,lineFault:6}))
for(const mode of [micro,eaton]){
 inputs.coordMode=mode
 ok.throws(()=>A.run('flash',project,flash),/total clearing/)
 ok.throws(()=>A.flash(project,flash),/total clearing/)
 ok.throws(()=>L.resolve('window',project,{references:[{type:'study',key:'pair',fields:['slow'],study:'coord'}]},A),/total clearing/)
}
console.log(points+' Schneider point calculations, timer exceptions, Eaton Table 2 and clearing time guards passed')
