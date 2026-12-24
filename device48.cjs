'use strict'
const assert=require('node:assert/strict')
const D=require('./engineering.js'),V=require('./device48.js')
const [K,L,J,F,Q]=['KRP-C-SP','LPS-RK-SP','LPJ-SP','FRS-R','JKS']
const screen='Screen only',hold='HOLD'
let cases=0
function check(x,expected,p){
 cases++
 if(expected instanceof RegExp)return assert.throws(()=>V.run(x,p),expected)
 const z=V.run(x,p)
 assert.equal(z.metrics['Fuse review'],expected,JSON.stringify([x,z]))
 return z
}
// Eaton 3002 Fig. 4.2.4.1.b and Fig. 4.2.4.2.b. Test at the 200 kA limit.
const path1={...V.example,fuMainA:1200,fuFeed:J,fuBranch:J,fuBranchA:100}
const initial=check(path1,screen)
assert.deepEqual(initial.rows.map(r=>r.slice(0,4)),[['KRP-C-1200SP','LPJ-400SP',3,2],['LPJ-400SP','LPJ-100SP',4,2]])
for(const [i,[,x]] of V.examples.entries()){
 const z=check(x,i<2?hold:screen)
 assert.deepEqual(z.rows.map(r=>r.slice(2,4)),[[[2,4],[2,2]],[[2,2],[2,8]],[[2,2],[2,2]]][i])
 assert.equal(z.metrics['Pairs within table'],i<2?'1 / 2':'2 / 2')
}
// Check every ordered combination including blanks. Nonalphabetical order catches transpositions.
const base={...V.example,fuLevels:'2',fuMainKA:100,fuFeedKA:50}
const order=[K,L,F,Q,J],matrix=[[2,2,4,2,2],[null,2,8,3,2],[null,1.5,2,1.5,1.5],[null,3,8,3,3],[null,2,8,3,2]]
for(const [i,line] of order.entries())for(const [j,load] of order.entries()){
 const m=matrix[i][j]
 const z=check({...base,fuMain:line,fuMainA:i===0?2000:400,fuFeed:load,fuFeedA:j===0?1000:50},m?screen:hold)
 assert.equal(z.rows[0][3],m??'—')
 assert.deepEqual(z.rows[0].slice(6,8),[line,load].map(f=>[F,Q].includes(f)?200:300))
}
for(const [a,b,c,d,result] of [
 [K,800,F,200,screen],[K,750,F,200,hold],[J,400,F,50,screen],[J,350,F,50,hold],
 [F,150,L,100,screen],[F,125,L,100,hold],[Q,300,Q,100,screen],[Q,250,Q,100,hold],
 [L,400,L,200,screen],[L,350,L,200,hold],[L,30,L,10,hold],[Q,30,J,5,hold],
 [F,30,L,10,hold],[L,60,L,30,screen],[J,60,J,1.25,screen],[F,60,F,.15,screen]
 ])check({...base,fuMain:a,fuMainA:b,fuFeed:c,fuFeedA:d},result)
for(const x of [{fuMainKA:200.001},{fuMainKA:301},{fuVolts:600.01},{fuFeedKA:101},{fuMain:F,fuMainA:600,fuMainKA:201}])check({...base,...x},hold)
for(const x of [{fuMainKA:'200'},{fuVolts:600},{fuLevels:2,fuBranch:'Unknown',fuBranchKA:null}])check({...base,...x},screen)
for(const x of [{fuMainKA:0},{fuMainKA:undefined},{fuFeedKA:''},{fuFeedKA:NaN},{fuVolts:-1},{fuVolts:Infinity},{fuFeed:'Other'},{fuLevels:'4'},{fuMain:'Class L'},{fuMainA:600},{fuFeedA:405},{fuFeedA:59.99999},{fuFeedA:null},{fuMainA:true},{fuMainA:6500}])check({...base,...x},/./)
assert.equal(V.show('fuBranch',base),false)
assert.equal(V.show('fuBranch',V.example),true)
assert.equal(V.show('fuLevels',{fuPath:'A'}),false)
assert.deepEqual(V.options(),[['','Enter fuse path']])
// End-to-end radial utility fixture. Reuse branch, main, and bus duty without user overrides.
const node=(id,kind,parent='',spec={})=>({id,tag:id,kind,parent,spec,volts:480,phases:3,frequency:60,sccr:65})
const p={loads:[{unit:'kW',voltage:480,phase:3,km:100,service:'C',w:100,s:100,mpf:.9,pf:.95,id:'H',tag:'H',bus:'B',kw:40,type:'STATIC',split:0}],nodes:[node('U','Utility','',{ka:45,xr:10}),node('B','MCC','U')],impedances:{},factors:{C:1}}
const edge=D.edges(p)[1],bus=edge.to.id,key='local'+bus
p.impedances[edge.id]={mode:'Manual',r:1,x:1}
const main={type:'Fuse',poles:3,fuseClass:'J',model:'Eaton Bussmann LPJ-400SP',interrupt:300,trip:400,volts:600}
const branch={...main,model:'LPJ-100SP',trip:100}
const fuPath=D.circuit(p.nodes[1],p.loads[0])
p.devices={[key]:main,[fuPath]:branch}
const linked={...V.example,fuPath}
assert.equal(V.options(p)[1][0],fuPath)
const z=check(linked,screen,p)
assert.equal(z.rows.length,1)
assert.deepEqual(z.rows[0].slice(0,4),['LPJ-400SP','LPJ-100SP',4,2])
assert.equal(z.rows[0][4],D.faults(p).get(bus).total)
assert.equal(z.rows[0][5],z.rows[0][4])
for(const edit of [{model:'Generic'},{model:'LPJ-100SPI'},{model:'LPJ-200SP'},{fuseClass:'RK5'},{type:'Breaker'},{poles:1},{interrupt:0},{interrupt:200},{interrupt:undefined},{volts:480},{trip:200}]){
 check(linked,/./,{...p,devices:{...p.devices,[fuPath]:{...branch,...edit}}})
}
check(linked,/./,{...p,pending:['A']})
check(linked,/./,{...p,impedances:{}})
check({...linked,fuPath:'stale'},/./,p)
check(linked,hold,{...p,nodes:[p.nodes[0],{...p.nodes[1],sccr:25}]})
const motor={...p.loads[0],type:'MOTOR',eff:94,split:100}
check(linked,/Motor/,{...p,loads:[motor],machines:{H:{mode:'Running',ka:2,xr:8}}})
check(linked,/three-phase load/,{...p,loads:[{...p.loads[0],phase:1}]})
check(linked,/active three-phase/,{...p,switches:{[edge.id]:false}})
const reviews=inputs=>({...p,powerStudies:{sequence:{inputs}}})
check(linked,hold,reviews({bus}))
check(linked,screen,reviews({bus,season:'installed',r2:.001,x2:.009,r0:.001,x0:.020,rn:0,xn:0,rf:0,xf:0,pre:100,cycles:3,hz:60}))
assert.equal(check({...base,fuFeed:F,fuFeedA:1.8},screen).rows[0][1],'FRS-R-1 8/10')
check({...base,fuMainA:'0x320'},/Check/)
console.log('Device48 · '+cases+' cases passed (Eaton examples, all 25 pair cells, boundaries and project linkage).')
