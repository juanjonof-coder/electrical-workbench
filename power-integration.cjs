const fs=require('fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const read=f=>fs.readFileSync(f+'.js','utf8')
class E{
 constructor(t='div',text='',cls=''){
 Object.assign(this,{tagName:t.toUpperCase(),textContent:text,className:cls,children:[],dataset:{},style:{},value:'',classList:{add(){},toggle(){}}})}
 append(...c){for(const x of c){this.children.push(x);if(x&&typeof x==='object')x.parentNode=this}}
 prepend(c){this.children.unshift(c)}
 add(c){this.append(c)}
 replaceChildren(...c){this.children=[];this.append(...c)}
 setAttribute(k,v){this[k]=v}
 removeAttribute(k){delete this[k]}
 getAttribute(k){return this[k]}
 get all(){return [this,...this.children.flatMap(x=>x?.all||[])]}
 createTHead(){return this.new('thead')}createTBody(){return this.new('tbody')}createTFoot(){return this.new('tfoot')}new(t){let e=new E(t);this.append(e);return e}
 insertRow(){return this.new('tr')}insertCell(){return this.new('td')}
 get cells(){return this.children}
 get options(){return this.children}
 get text(){return [this.textContent,...this.children.map(c=>c?.text??c)].join(' ')}
 get childElementCount(){return this.children.length}
 querySelector(){return null}querySelectorAll(){return []}
 addEventListener(k,v){this['listen'+k]=v}
 focus(){this.onfocus?.();this.listenfocus?.();env.document.activeElement=this}
 closest(){return new E()}
 select(){}
}
const els={},$=id=>els[id]??=new E()
const store={}
const env={matchMedia:()=>({matches:!!process.env.COMPACT,addEventListener(){}}),console,crypto,structuredClone,$el:(...a)=>new E(...a),Option:class extends E{constructor(t,v){super('option',t);this.value=v}},window:{addEventListener(){},scrollTo(){}},location:{hash:'#studies'},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v},document:{body:new E('body'),getElementById:$,addEventListener(){},activeElement:null,querySelectorAll:()=>[],createElement:t=>new E(t)},newLoadRow(){},exportCSV(){},filterRows(){},edit(){},renderRows(){},assert}
env.sessionStorage=env.localStorage;env.window.sessionStorage=env.window.localStorage=env.localStorage
vm.createContext(env)
function run(s,f){return vm.runInContext(s,env,{filename:f||'test'})}
for(let f of ['engine','worksheet','register','topology','network','revisions','nec','equipment','feeders','schedules','mcc','distribution','gear','cables','engineering','desk','sel48','device48','protection48','advanced','power-tools','power-desk','workspace','journey','studio'])run(read(f),f)
const host=$('studies'),from=label=>host.all.find(e=>e['aria-label']===label)
const button=name=>host.all.find(e=>e.textContent===name&&e.tagName==='BUTTON')
const type=(item,v)=>{assert(item);item.value=v;item.oninput?.();item.onchange?.()}
const field=k=>host.all.find(e=>e.dataset?.parameter===k)
const original=run("JSON.stringify(project())")
for(const k of run("Object.keys(PowerDesk.forms)")){
 type(from('Study module'),k)
 button('Try example').onclick()
 const metrics=host.all.find(e=>e.className==='pwMetrics')
 assert(metrics,k+' '+host.text.slice(-350))
 console.log(k,metrics.text.slice(0,84))
 button('Exit example').onclick()
 assert.equal(run("JSON.stringify(project())"),original)
}
type(from("Study module"),"ground");type(field('mode'),'Solid');type(field('volts'),'480')
type(field('rsum'),'3');type(field('xsum'),'4')
assert(host.text.includes('166.27'))
type(from('Case name'),'Ground');button('Save case').onclick()
type(field('volts'),600);run("render()");assert.equal(field('volts').value,600)
type(from("Saved inputs"),'0');assert.equal(field('volts').value,'480')
assert.equal(run("project().powerStudies.ground.cases.length"),1)
run("location.hash='#home';render();location.hash='#studies';render()")
assert.equal(field('volts').value,'480')
assert.equal(JSON.parse(store['eew.projects.1']).items[0].powerStudies.ground.cases[0].name,'Ground')
console.log('Examples isolated and saved inputs persist')


// Twenty synthetic facilities. Each exercises all twelve studies through the same
// project path as the browser, changing ratings, feed topology and load mix.
const A=run('BifilarStudies'),PW=run('PowerDesk'),D=run('Design')
const close=(x,y)=>assert(Math.abs(x-y)<1e-7*Math.max(1,Math.abs(y)),x+' vs '+y)
for(let i=1;i<=20;i++){
 const p=PW.example(),[grid,tx,mcc,gen]=p.nodes
 const [a,b,h]=p.loads,tf=D.ports(p)[1].id,bus=D.ports(p)[2].id
 const pf=.78+i*.01,eff=90+i*.3
 Object.assign(a,{kw:100+i*7,mpf:pf,eff,km:85+i%10})
 Object.assign(b,{kw:85+i,service:'I',mpf:pf,eff})
 h.kw=100+i*5
 Object.assign(grid.spec,{minKa:4+i/3,minXR:5+i/7})
 Object.assign(tx.spec,{z:4+i/10,noLoad:i/6,loadLoss:i/2+6,vector:'Dyn1',cooling:'ONAN',maker:'Synthetic',model:'T',sheet:'T1',revision:'A',verified:'Vendor'})
 tx.capacity=i%3?1500:750
 p.loadSpecs={[a.id]:{nameA:200+i,rpm:1750+i,poles:4,lra:900+i*20}}
 const op=i%2?'case:Generator transfer':'normal'
 const snapshot=JSON.stringify(p)
 const inputs=(key,args={})=>{
  const row=PW.forms[key]
  return {...Object.fromEntries(row[2].map(([k,,v])=>[k,v??''])),...row[3],...args}
 }
 const calc=(key,args)=>A.run(key,p,inputs(key,args))
 const reg=calc('assets',{filter:'Synthetic'})
 assert.equal(reg.rows.length,1);assert.equal(reg.metrics.Review,0)
 const motorKW=(a.kw+b.kw)/(eff/100)
 const sec=calc('security',{op,season:'installed'})
 close(sec.rows[0][2],motorKW+h.kw)
 close(sec.metrics['Worst lost kW'],i%2?Math.max(motorKW,h.kw):motorKW+h.kw)
 // All outaged radial paths compared with a fresh solve of the switched network.
 const switched={...p,switches:i%2?p.operatingCases[0].switches:{}}
 const net=D.route(switched)
 for(const path of net.lines.filter(l=>l.closed&&net.items.get(l.to.id)?.live)){
  const exact=D.route({...p,switches:{...switched.switches,[path.id]:false}})
  const row=sec.rows.find(r=>r[0]==='Out · '+path.to.label)
  close(row[2],exact.roots.reduce((s,b)=>s+b.kw,0))
  assert.equal(row[3],exact.offline.length)
 }
 const dem=calc('demand',{bus:tf,op,growth:i,spare:7})
 const tr=calc('transformer',{asset:tx.id,bus:tf,op,growth:i,spare:7})
 close(tr.metrics['Required kVA'],dem.metrics['Peak kVA']*(1+i/100)*1.07/.8)
 close(tr.metrics['Studied load %'],dem.metrics['Peak kVA']*100/tx.capacity)
 close(tr.metrics['Running loss kW'],tx.spec.noLoad+tx.spec.loadLoss*(dem.metrics['Peak kVA']/tx.capacity)**2)
 const g=calc('generator',{asset:gen.id,bus,op,exclude:a.id,step:a.kw*100/eff,pf})
 close(g.metrics['Running kVA'],motorKW/pf)
 close(g.metrics['Both back in band s'],1)
 const m=calc('motor',{load:a.id})
 close(m.metrics['Rated N·m'],a.kw*30000/Math.PI/(1750+i))
 close(m.metrics['Starting line A'],900+i*20)
 const v=calc('drive',{load:a.id})
 close(v.metrics['Peak demand A'],1.45*(200+i))
 close(v.metrics['Est. input A'],m.metrics['Rated input kW']*1000/(Math.sqrt(3)*480*.97*.96))
 const cable=calc('cable',{amps:v.metrics['Est. input A'],start:0,feet:50+i*7,ka:2+i/4})
 const size=cable.metrics['Minimum screened size']
 assert.notEqual(size,'None')
 assert(cable.rows.find(r=>r[0]===size)[2]>=v.metrics['Est. input A']*1.25-1e-6)
 const tray=calc('raceway',{bundle:'2 '+(i+20)+' 2.1\n3 22 1',gap:2,between:12,barrier:4})
 close(tray.metrics['Width needed mm'],128+2*i)
 const ground=calc('ground',{asset:tx.id,ratio:1,target:5+i*.2})
 close(ground.metrics['Phase V'],480/Math.sqrt(3))
 const flow=calc('flow',{op})
 close(flow.metrics['Source kW']-flow.metrics['Loss kW'],motorKW+h.kw)
 const seq=calc('sequence',{bus,op,rn:ground.metrics['Target primary Ω']})
 const z=D.faults(switched,net).get(bus)
 close(seq.metrics['3φ kA'],z.total)
 assert(seq.rows[2][1]*1000<5+i*.2)
 const weak=calc('sequence',{bus,op:'normal',sourceCase:'Minimum utility'})
 assert(weak.metrics['3φ kA']<calc('sequence',{bus,op:'normal'}).metrics['3φ kA'])
 assert.equal(JSON.stringify(p),snapshot)
 assert.throws(()=>calc('flow',{op:'case:removed'}),/Operating case/)
 assert.throws(()=>calc('drive',{load:'absent'}),/Choose/)
 assert.throws(()=>calc('motor',{load:a.id,bound:['rpm','missing']}),/Linked field/)
 assert.throws(()=>calc('sequence',{bus,op:'case:Generator transfer',sourceCase:'Minimum utility'}),/utility source/)
 p.pending=[{}]
 assert.throws(()=>calc('flow'),/pending/)
}
console.log('20/20 linked plant studies across all twelve modules passed')
