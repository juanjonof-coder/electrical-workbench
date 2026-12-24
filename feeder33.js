// Numerical feeder parameters from Baran & Wu (1989), doi:10.1109/61.25627.
// Cross-reference https://github.com/MATPOWER/matpower/blob/master/data/case33bw.m
// Switch sets from DTU, report_reconfiguration_networks_final.pdf, Table 4.2.
const Feeder33=(()=>{
'use strict'
const loads=[[0, 0], [100, 60], [90, 40], [120, 80], [60, 30], [60, 20], [200, 100], [200, 100], [60, 20], [60, 20], [45, 30], [60, 35], [60, 35], [120, 80], [60, 10], [60, 20], [60, 20], [90, 40], [90, 40], [90, 40], [90, 40], [90, 40], [90, 50], [420, 200], [420, 200], [60, 25], [60, 25], [60, 20], [120, 70], [200, 600], [150, 70], [210, 100], [60, 40]] // kW, kvar
const lines=[[1, 2, 92.2, 47.0], [2, 3, 493.0, 251.1], [3, 4, 366.0, 186.4], [4, 5, 381.1, 194.1], [5, 6, 819.0, 707.0], [6, 7, 187.2, 618.8], [7, 8, 711.4, 235.1], [8, 9, 1030.0, 740.0], [9, 10, 1044.0, 740.0], [10, 11, 196.6, 65.0], [11, 12, 374.4, 123.8], [12, 13, 1468.0, 1155.0], [13, 14, 541.6, 712.9], [14, 15, 591.0, 526.0], [15, 16, 746.3, 545.0], [16, 17, 1289.0, 1721.0], [17, 18, 732.0, 574.0], [2, 19, 164.0, 156.5], [19, 20, 1504.2, 1355.4], [20, 21, 409.5, 478.4], [21, 22, 708.9, 937.3], [3, 23, 451.2, 308.3], [23, 24, 898.0, 709.1], [24, 25, 896.0, 701.1], [6, 26, 203.0, 103.4], [26, 27, 284.2, 144.7], [27, 28, 1059.0, 933.7], [28, 29, 804.2, 700.6], [29, 30, 507.5, 258.5], [30, 31, 974.4, 963.0], [31, 32, 310.5, 361.9], [32, 33, 341.0, 530.2], [21, 8, 2000.0, 2000.0], [9, 15, 2000.0, 2000.0], [12, 22, 2000.0, 2000.0], [18, 33, 500.0, 500.0], [25, 29, 500.0, 500.0]] // endpoints, milliohms
const layouts=[[33,34,35,36,37],[7,9,14,32,37],[7,9,14,28,32],[]]
const join=t=>t.map(a=>a.join(' ')).join('\n')
function inputs(index){
 const open=layouts[index]
 if(!open)throw Error('Choose a feeder layout.')
 return {volts:12660,low:95,high:105,sources:'1 100 0 0 0 -',
  branches:join(lines.flatMap((line,i)=>open.includes(i+1)?[]:[[...line,'-']])),
  demands:join(loads.map(([p,q],i)=>[i+1,p,q]))}
}
function solve(A,index){
 const result=A.run('mesh',{nodes:[],loads:[]},inputs(index))
 const volts=result.rows.slice(0,33).map(r=>r[1]*.1266)
 const min=Math.min(...volts)
 return {min,at:volts.indexOf(min)+1,volts,loss:result.metrics['Loss kW incl. sources'],open:layouts[index]}
}
return {loads,lines,layouts,inputs,solve}
})()
if(typeof module!=='undefined')module.exports=Feeder33
