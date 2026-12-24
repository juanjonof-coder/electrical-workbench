// Node, offline. Numeric comparisons to the public examples below, plus labelled
// extensions. Supporting fields unspecified in publications are QA assumptions.
// These checks are for the outputs asserted here, not validation of equipment.
const A=require('./power-tools.js'),M=require('./modes.js'),ok=require('node:assert/strict')
const run=(id,x)=>A.run(id,{nodes:[],loads:[]},x)
function near(got,expected,abs=1e-9){
 ok(Number.isFinite(got)&&Math.abs(got-expected)<=abs,got+' vs '+expected+' ±'+abs)
}

// SEL, Protecting Distribution Feeders for Simultaneous Faults, Figs. 5–6.
// https://selinc.com/api/download/7274/?lang=en#page=4
// Compare the two inverse-element operating-time pairs only. No breaker delay
// included here. With delay, available margin would shrink further.
const c=run('coord',{lo:2500,hi:3375,scale:2,down:'2500 .49\n3375 .42',up:'5000 .62\n6750 .60',margin:.3})
near(c.rows[0][4],.13);near(c.rows.at(-1)[4],.18)
near(c.metrics['Minimum interval s'],.13);ok.equal(c.metrics['Interval review'],'HOLD')
near(M.calculate('coord',[.42,.6,.3])['Above target s'],-.12)

// SEL 6110, p. 9, Eq. 1 and reported test history. Per-unit CT for
// secondary injection. The paper's breaker path and reset history are not
// inferred. The 5× and 8× runs with residual memory differ in the field.
// https://cdn.selinc.com/assets/Literature/Publications/Technical%20Papers/6110_Understanding_Web.pdf#page=9
const settings={law:'SEL U3',ctr:1,pickup:.5,dial:4.7,instant:'',definite:0,open:.066,delay:0,floor:0,loadA:0,burden:.65,limitV:100,faults:'1\n2.5\n4'}
const r=run('relay',settings)
;[6.53,1.21,.74].forEach((t,j)=>near(r.rows[j][4],t,.005))
near(r.rows[0][4],6.419,6.53*.04+1.5/60)
ok(r.notes.some(n=>n.includes('reset')))
// National Grid ST TP21AE §5.3.1. The printed lookup floors 1200/180
// to six multiples of pickup. Test that lookup point AND the exact input.
// https://commercial.nationalgrid.co.uk/downloads-view-reciteme/607423#page=11
near(M.calculate('relay',[120,1.5])['51 primary A'],180)
const si=run('relay',{...settings,law:'IEC standard',ctr:120,pickup:1.5,dial:.25,open:.12,faults:'1080\n1200'})
near(si.rows[0][4],.96,.002)
ok(si.rows[1][4]<si.rows[0][4])

// ABB REM 610 1MRS752263-MUM, §5.2.3. Contactor motor 1650 A, 6× start,
// 9 s run-up, 21 s stall, approximate 20 s cold trip. Compare thermal
// operation only first, then add explicit trial interruption times.
// https://library.e.abb.com/public/5692f43337c29fd9c1257b1300569fae/REM610_tech_752263_ENd.pdf#page=141
const point={ride:'9900 9',fast:'9900 20',slow:'9900 20',damage:'9900 21',margin:0}
const windowAt=overrides=>run('window',{...point,...overrides}).metrics
near(windowAt()['Ride-through margin s'],11)
near(windowAt()['Damage margin s'],1)
near(M.calculate('window',[20,21])['Time margin s'],1)
ok.equal(windowAt().Review,'Point only')
near(windowAt({slow:'9900 20.1'})['Damage margin s'],.9)
ok.equal(windowAt({slow:'9900 21'}).Review,'HOLD')
ok.throws(()=>windowAt({damage:'9990 21'}))
ok.throws(()=>windowAt({slow:'9900 19'}))
ok.throws(()=>windowAt({slow:'9900 20\n11000 19'}))

// M. Popov, Power System Grounding, worked example, pp. 22–23, Fig. 12.
// https://pure.tue.nl/ws/portalfiles/portal/4271800/579325.pdf#page=58
// The worked example rounds Ki/Km, Cs and Rg before subsequent steps.
// Absolute differences allowed below reflect those printed precisions.
const grid={rho:400,surface:2500,layer:.1,spacing:7,nx:10,ny:10,h:.5,dia:10,rods:0,rod:7.5,fault:3180,split:60,dec:1,shock:.5,mass:'70'}
const bare=run('earth',grid).metrics,rods=run('earth',{...grid,rods:20}).metrics
near(M.calculate('earth',[3180,60,1])['Grid injection A'],1908)
near(bare['Injection A'],1908);near(bare['Mesh V'],1002.1,.6)
near(bare['Touch limit V'],838.2,.7);near(bare['Step limit V'],2686.6,2.5)
ok.equal(bare['Mesh and step'],'HOLD')
near(rods['Grid Ω'],2.75,.005);near(rods['Rise V'],5247,6)
near(rods['Mesh V'],747.4,1.8);near(rods['Step V'],548.9,.3)
ok.equal(rods['Mesh and step'],'Within inputs')

// Plant Services 277/480 V, direct 5 A tap (printed to 0.1 ohm).
// https://www.plantservices.com/equipment/electrical-systems/article/11334877/electrical-safety-mitigate-arc-flash-risk-high-resistance-grounding-can-reduce-the-chances-of-arc-flash-hazard-and-downtime-plant-services
// HSM DCE-310 Lesson 4 charging measurement at that nominal duty.
// https://hsmuniversity.org/ca/course/dce-310-data-centre-power-distribution/lesson-4-medium-voltage-cables-duct-banks-and-system-grounding
const q=M.calculate('hrg',[480,5])
near(q['Resistance Ω'],55.4,.05)
const resistor={volts:480,hz:60,vmin:100,vmax:100,ratio:1,r:q['Resistance Ω'],tol:0,amps:5,ratingV:278,kw:1.4,service:'Continuous',ctr:10,sense:.15,max:5,margin:1,states:'0 2.2'}
const h=run('hrg',resistor)
near(h.metrics['Max primary A'],5);near(h.metrics['Max kW'],1.386,.001)
near(h.rows[0][4],5/2.2)
ok.equal(run('hrg',{...resistor,states:'0 5.1'}).metrics.Duty,'HOLD')

// HSM ELE-203, Lesson 8. Compare only the two published fault magnitudes.
// Their 7.97 kV phase voltage is rounded. Bifilar uses 13800/sqrt(3).
// https://www.hsmuniversity.org/ca/course/ele-203-circuit-analysis-ii/lesson-8-unbalanced-systems-and-symmetrical-components
const duty={volts:13800,hz:60,cycles:3,ir:35,sccr:30,peak:70,short:30,hold:.5,clear:.25,xr:12,pickup:1600,networks:'100 0 2 0 2 0 3.5 0 0'}
const d=run('duty',duty)
near(d.rows[0][2],3.985,.002);near(d.rows[2][2],3.188,.002)
ok.match(d.rows[0][7],/X\/R/)
// Eaton / IAEI 2018, Fig. 1. HVAC equipment SCCR below site duty.
// https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/published-works/bus-ele-p71-77-dan-neeser-september-october-2018.pdf#page=6
near(M.calculate('duty',[5,13.7])['Rating minus fault kA'],-8.7)
// Equivalent source constructed from that fault level. No field X/R supplied.
const z=480/Math.sqrt(3)/13700
const eq=run('duty',{...duty,volts:480,sccr:5,networks:'100 0 '+z+' 0 '+z+' 0 '+z+' 0 0'})
near(eq.rows[0][6],-8.7);ok.match(eq.rows[0][7],/SCCR/)

// IEEE 1584-2018 Annex D, D.1 and D.2. Absolute precision of published
// values, including the reduced-current case that sets the energy.
// https://standards.ieee.org/ieee/1584/5802/
const arc={volts:480,hz:60,bf:45,gap:32,distance:609.6,width:610,height:610,depth:254,timing:'Manual',config:'VCB',t1:61.3,t2:319}
const mv={...arc,volts:4160,bf:15,gap:104,width:762,height:1143,distance:914.4,t1:197,t2:223}
for(const [x,values] of [[mv,[[12.979,12.152,1606],[12.675,13.343,1704]]],[arc,[[28.793,11.585,1029],[25.244,53.156,2669]]]]){
 const res=run('flash',x),quick=M.calculate('flash',[x.volts,x.bf,x.gap,x.config])
 values.forEach(([a,e,b],j)=>{
  near(quick[j?'Reduced arc kA':'Arc kA'],a,.00051)
  near(res.rows[j][1],a,.00051);near(res.rows[j][4],e,.00051);near(res.rows[j][6],b,.51)
 })
 ok.equal(res.metrics['Governing energy'],'Reduced')
}
// §4.8.1 equivalent opening, derived boundary checks. Validate independent
// width and height caps and retain the physical gap restriction.
for(const side of ['width','height']){
 const top=run('flash',{...arc,[side]:1244.6}),large=run('flash',{...arc,[side]:1600})
 ok.deepEqual(top.rows,large.rows)
 ok(large.notes.some(n=>n.includes('1244.6')))
}
ok.throws(()=>run('flash',{...arc,width:120}))
console.log('Published protection examples passed in advanced and quick paths: coord relay window earth hrg duty flash')
