const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
class Element {
 constructor(type,text,cls){Object.assign(this,{type,textContent:text??'',className:cls||'',children:[],attrs:{},style:{},classList:{add:()=>{},toggle:()=>{}}})}
 append(...kids){this.children.push(...kids)}
 prepend(...kids){this.children.unshift(...kids)}
 add(o){this.append(o)}
 replaceChildren(...kids){this.children=kids}
 node(type){const x=new Element(type);this.append(x);return x}
 createTHead(){return this.node('thead')}createTBody(){return this.node('tbody')}createTFoot(){return this.node('tfoot')}
 insertRow(){return this.node('tr')} insertCell(){return this.node('td')}
 setAttribute(k,v){this.attrs[k]=v}
 get text(){return [this.textContent,...this.children.map(x=>x.text??x)].join(' ')}
 get all(){return [this,...this.children.flatMap(x=>x.all??[])]}
 querySelector(){return null}
 get cells(){return this.children}
 querySelectorAll(s){return this.all.filter(x=>x.type==='tr'&&s==='tr')}
}
function run(dir){
 let box=new Element('div'),env={box,console,structuredClone,Option:class {constructor(text,value){Object.assign(this,{text,value})}},$:k=>box,$el:(...args)=>new Element(...args),fmt:x=>x.toFixed(2),hasDraft:()=>false,window:{scrollTo(){}},tableFor:()=>new Element('table'),pfText:()=>'-',page:'equipment',change:fn=>{fn();env.setup(env.p)}}
 vm.createContext(env)
 for(const f of ['engine','topology','network','nec','equipment','feeders','schedules','mcc','distribution','gear'])vm.runInContext(fs.readFileSync(dir+f+'.js','utf8'),env,{filename:f})
 env.book=vm.runInContext("structuredClone(publishedGear)",env)
 env.project=()=>env.p
 env.draw=(p,n)=>{env.p=p;env.page='equipment';env.openRecord(n,false);return box}
 return env
}
const w=run('./'),saved=[],src=fs.readFileSync('workspace.js','utf8')
vm.runInContext("const names={installed:'Connected',c:'Operating base',w:'Winter',s:'Summer',wp:'Peak winter',sp:'Peak summer'};"+src.slice(src.indexOf('function results('),src.indexOf('function render()')),w)
function calc(p,step){
 w.p=p;w.setup(p)
 const results={},m=z=>[z.kw,z.kvar,z.kva,z.amps]
 for(const n of p.nodes){
  const a=w.equipmentStudy(p,n)
  assert(a.valid,JSON.stringify(a.issues))
  const z=a.parent?w.gearScheduleData(p,n):w.mccData(p,n)
  assert.equal(z.design.kva,a.adjusted.kva)
  assert.equal(a.study.z.kva,a.adjusted.kva)
  if(a.parent){
   assert.equal(a.sizing,null)
   const ids=z.groups.flatMap(g=>g.items.flatMap(i=>i.rows.map(x=>x.id)))
   assert.equal(new Set(ids).size,a.study.rows.length)
   assert.equal(new Set(ids).size,ids.length)
  }
  results[n.tag]=[...z.cases,z.design].map(m)
  if(step==='initial'){
   const b=w.draw(p,n)
   assert(!/NaN|Infinity|undefined/.test(b.text),n.tag+' '+b.text.slice(-450))
   if(a.parent)assert(!b.text.includes('NEC estimate · from kVA'))
  }
 }
 assert.equal(w.results(p).a.design,results.G.at(-1)[2])
 if(step==='initial'){
  w.buildResults(new Element('div'),true)
  w.page='distribution'
  w.studyTable(p,true)
  w.page='equipment'
 }
 saved.push(structuredClone({p,step,results}))
}
for(let p of JSON.parse(fs.readFileSync('projects.json'))){
 calc(p,'initial')
 const x=p.loads.find(x=>x.tag==='A0')
 x.necOverride=1.35
 calc(p,'override')
 p=JSON.parse(JSON.stringify(p))
 const y=p.loads.find(x=>x.tag==='A0');assert.equal(y.necOverride,1.35)
 delete y.necOverride;y.bus='C';y.kw=60;y.flc=77
 calc(p,'reassigned')
 y.service='S';y.necOverride=2
 assert.equal(w.equipmentStudy(p,p.nodes.find(n=>n.tag==='C')).factors.get(y.tag).factor,0)
 calc(p,'standby')
 const root=p.nodes[0],c=p.nodes.find(n=>n.tag==='C')
 const bad=()=>{const a=w.equipmentStudy(p,root);assert(!a.valid);assert.equal(a.adjusted.amps,null)}
 y.voltage=115;bad();y.voltage=c.volts
 y.phase=1;bad();y.phase=3
 const t=p.nodes.find(n=>n.tag==='T');t.inlet=null;bad();t.inlet=root.volts
 delete root.sections.C;bad();root.sections.C='L'
 root.sections.B='R';p.growth+=10;p.spare+=5
 calc(p,'bus change')
 c.parent='B';calc(p,'reparent')
 assert.throws(()=>w.ancestors([{tag:'A',parent:'C'},{tag:'C',parent:'A'}],'A'))
}
fs.writeFileSync('runs.json',JSON.stringify(saved))
console.log('20 projects, 120 snapshots, rendering, rollups, topology guards OK')
