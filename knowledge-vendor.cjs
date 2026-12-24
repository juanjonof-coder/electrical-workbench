// Run with node knowledge-vendor.cjs. No network access or user records required.
'use strict'
const assert=require('node:assert/strict')
const vm=require('node:vm'),fs=require('node:fs')
const catalog=require('./knowledge-vendor'),studies=require('./power-tools'),modes=require('./modes')
const sel=require('./sel48'),devices=require('./device48')
const empty={nodes:[],loads:[]}
const run=(id,x)=>studies.run(id,empty,x)
const rows=id=>catalog.find(d=>d.id==='vendor-'+id).table.rows
let checks=0
function near(actual,expected,tolerance=1e-7){
 assert(Number.isFinite(actual)&&Math.abs(actual-expected)<=tolerance,actual+' vs '+expected+' ±'+tolerance)
 checks++
}
const {sources,defaults,alternatives}=catalog
const standalone={}
vm.runInNewContext(fs.readFileSync(require.resolve('./knowledge-vendor'),'utf8'),{window:standalone})
assert.equal(JSON.stringify(standalone.BFVendorData),JSON.stringify(catalog))
assert.equal(JSON.stringify(standalone.BFVendorSources),JSON.stringify(sources))
assert.equal(JSON.stringify(standalone.BFVendorExamples),JSON.stringify({defaults,alternatives}))
assert.deepEqual(sources.relay,sel.sources)
assert.deepEqual(sources.coord.slice(0,12),devices.sources)
assert.equal(new Set(catalog.map(d=>d.id)).size,catalog.length)
assert.equal(new Set(catalog.map(d=>d.url)).size,catalog.length)
assert.deepEqual(new Set(catalog.map(d=>d.url)),new Set(Object.values(sources).flat().map(d=>d[1])))
for(const [study,refs] of Object.entries(sources)){
 for(const [label,url] of refs){
  assert(catalog.some(d=>d.topics.includes(study)&&d.url===url&&d.source===label))
 }
}
for(const d of catalog){
 for(const field of ['title','edition','source','summary','limits','kind'])assert(d[field]?.trim(),d.id+' '+field)
 assert.match(d.id,/^vendor-[a-z0-9-]+$/)
 assert.equal(new URL(d.url).protocol,'https:')
 assert(d.topics.length&&d.topics.length===new Set(d.topics).size)
 if(d.table){
  assert(d.table.rows.length&&d.table.headers.length)
  for(const row of d.table.rows)assert.equal(row.length,d.table.headers.length)
 }
 if(d.example){
  const u=new URL(d.example,'https://local/')
  assert.equal(u.href,'https://local/'+d.example)
  assert.equal(u.pathname,'/hub.html')
  assert.equal(u.hash,'#powerStudies')
  assert.equal(u.searchParams.get('vendor'),'1')
  assert(d.topics.includes(u.searchParams.get('study')))
 }
}
// Schneider Electrical Installation Guide. Compare rounded published values and the
// higher precision calculation separately. Ancillary planning inputs are illustrative.
const [[kva,lv,printed,current]]=rows('se-rating')
assert.deepEqual([kva,lv,printed],[630,410,887])
const amps=run('transformer',defaults.transformer).rows[0][4]
near(amps,printed,.5)
near(amps,current,.005)
near(amps,kva*1000/(lv*Math.sqrt(3)))
const bankInputs=[defaults.spectrum,alternatives.spectrum.industrial[1]]
for(const [i,x] of bankInputs.entries()){
 const [kw,pf,target,expected,bank]=rows('se-bank')[i]
 assert.deepEqual([x.kw,x.pf,x.target,x.bank],[kw,pf,target,bank])
 const a=run('spectrum',x).metrics
 const quick=modes.calculate('spectrum',[kw,pf,target])
 near(a['Target kvar'],expected,.005)
 near(quick['Compensation kvar'],a['Target kvar'])
 near(a['Target kvar'],i===0?59.05580424594787:243.34590722593614)
 assert(a['Corrected displacement PF']>=target)
}
for(const [key,slug,idx,cutoff,watts] of [
 ['lhr400','leoch-400',0,1.70,2363.4],['lhr400b','leoch-400',1,1.70,2302.8],
 ['lhr360','leoch-360',0,1.67,2160],['csb','csb-1234',0,1.67,213]
]){
 const m=run('battery',alternatives.battery[key][1]).metrics
 near(m['Table min'],15)
 near(m['Table V/cell'],cutoff)
 near(m['Table W/block'],watts)
 near(m['Table W/block'],rows(slug)[idx].at(-1))
}
const pair=run('coord',alternatives.coord.selectivity[1]).metrics
near(pair['Selectivity margin kA'],3.432)
near(pair['Selectivity margin kA'],rows('eaton-select')[0][2])
for(const [i,[mult,primary,nominal]] of rows('sel-u3').entries()){
 const [a,,m,seconds]=run('relay',sel.demo).rows[i]
 near(m,mult);near(a,primary);near(seconds,nominal,.005)
}
for(const [config,ka,energy] of rows('eaton-arc')){
 const {metrics}=run('flash',{config,volts:480,bf:50,gap:32,hz:60,distance:609.6,height:508,width:508,depth:254,timing:'Manual',t1:2000,t2:2000})
 near(metrics['Arc kA'],ka,.05)
 near(metrics['Max cal/cm²'],energy,.05)
}
for(const [key,mode] of [['generac-350','sd350'],['generac-300',null]]){
 const x=mode?alternatives.generator[mode][1]:{genTest:'Generac SD300',testEvent:'Motor start',start:900,startpf:.3,pre:0,der:100,units:1,dipCap:25,hz:60}
 const [dip,kva,v,t]=rows(key)[0]
 const {metrics}=run('generator',x)
 near(metrics['Selected test dip %'],dip)
 near(metrics['Published start kVA'],kva)
 const full=run('generator',{genTest:x.genTest,testEvent:'Full load on',hz:60}).metrics
 near(full['Voltage dip %'],v)
 near(full['Voltage recovery s'],t)
}
for(const key of ['cummins-125','cummins-600']){
 for(const [event,v,vt,h,ht] of rows(key)){
  const x=key==='cummins-125'?alternatives.generator.dgdk[1]:{genTest:'Cummins 600DFGB',testEvent:'Full load '+event.toLowerCase(),hz:60}
  const m=run('generator',x).metrics
  const change=event==='Off'?'rise':'dip'
  near(m['Voltage '+change+' %'],Math.abs(v))
  near(m['Voltage recovery s'],vt)
  near(m['Frequency '+change+' %'],Math.abs(h))
  near(m['Frequency recovery s'],ht)
 }
}
console.log('Manufacturer knowledge · '+catalog.length+' unique sources, '+catalog.filter(d=>d.example).length+' study links, '+checks+' numerical comparisons passed.')
