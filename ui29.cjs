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
const env={matchMedia:()=>({matches:!!process.env.COMPACT}),console,crypto,structuredClone,$el:(...a)=>new E(...a),Option:class extends E{constructor(t,v){super('option',t);this.value=v}},window:{addEventListener(){},scrollTo(){}},location:{hash:'#cables'},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v},document:{getElementById:$,addEventListener(){},activeElement:null,querySelectorAll:()=>[],createElement:t=>new E(t)},newLoadRow(){},exportCSV(){},filterRows(){},edit(){},renderRows(){},assert}
vm.createContext(env)
function run(s,f){return vm.runInContext(s,env,{filename:f||'test'})}
for(let f of ['engine','worksheet','register','topology','network','revisions','nec','equipment','feeders','schedules','mcc','distribution','gear','cables','engineering','desk','reuse','sel48','device48','protection48','advanced','power-tools','workspace'])run(read(f),f)
const C=run('CableSheet'),p=run('project()')
assert.equal(p.loads.length,265)
const query=(k,i=0)=>$('cables').all.filter(e=>e.dataset.key===k)[i]
const type=(k,val,i=0)=>{let e=query(k,i);assert(e,k);assert(!e.disabled,k);e.focus();e.value=String(val);(e.onchange||e.oninput)()}
const action=t=>$('cables').all.find(e=>e.textContent===t).onclick()
const result=(i=0)=>{let q=run('project()');return C.evaluate(C.registry(q),q.cables[i],q.cables).result}
assert.equal($('nav').children.length,10)
assert.equal(p.cables,undefined)
const initial=JSON.stringify(p.loads)
for(const [k,v] of Object.entries({voltage:600,load:100,pf:.99,multiplier:1.25,feet:200}))type(k,v)
assert.equal(result().size,'1/0')
type('family','TC · All');assert.equal(result().size,'1')
type('family','TC · Std')
action('Copy row');type('voltage',480,1);type('load',52,1);type('pf',.88,1);type('ambient',40,1);type('feet',150,1)
assert.equal(result(1).cap,65);assert.equal(result(1).size,'6');assert.equal(result(1).correct,68.25)
type('drop','LFMC',1);assert.equal(result(1).size,'6')
type('cover','Solid',1);type('solidFeet',6,1);assert(!result(1).covered)
type('solidFeet',25,1);assert.equal(result(1).ceiling,71.25)
type('ambient',50,1);type('trial','6',1);assert.equal(result(1).reason,'Low ampacity');assert.equal(result(1).auto,'4')
type('trial','Auto',1);type('drop','Changed',1);assert.equal(result(1).error,'Review drop')
action('Delete row');assert.equal(p.cables.length,1)
let x=p.loads[0],n=p.nodes.find(a=>a.tag===x.bus)
C.open(n,x);env.location.hash='#cables';run('render()')
type('feet','180',1);type('multiplier',1.25,1)
assert(result(1).size);assert.equal(p.cables[1].to,x.id);assert(query('load',1).disabled)
assert.equal(initial,JSON.stringify(p.loads))
console.log(Object.keys(store),run("readFailed"),$("storage").textContent)
assert.deepEqual(JSON.parse(store['eew.projects.1']).items[run('data.idx')].cables[1].from,n.id)
const saved=run('snapshot(project(),"test",demand)')
let z=result(1),standalone=result()
x.kw*=1.1;assert(result(1).I>z.I);assert.deepEqual(result(),standalone)
x.kw/=1.1;x.tag='renamed'
assert(result(1).size)
x.bus='other';assert.equal(result(1).error,'Supply changed');x.bus=n.tag
p.loads.shift();assert.equal(result(1).error,'Missing link');p.loads.unshift(x)
p.pending=[{}];assert.equal(result(1).error,'Load edits pending');assert.deepEqual(result(),standalone);delete p.pending
C.open(n,x);env.location.hash='#cables';assert.equal(p.cables.length,2)
action('＋ Row')
type('from',p.nodes[0].id,2);type('to',n.id,2);type('sets',3,2);type('feet',100,2);type('multiplier',1.25,2)
assert(result(2).I>0,JSON.stringify(result(2)))
assert(run('compareProjects') (saved.project,p).some(a=>a[1]==='Cable added'))
assert.equal(saved.project.cables.length,2)
let db=C.registry(p),count=0
for(const load of p.loads){
 const from=p.nodes.find(a=>a.tag===load.bus)
 if(!from)continue
 const r=Object.assign(C.make([],from.id,load.id),{feet:'100',multiplier:'1.25'})
 const out=C.evaluate(db,r,[r]).result
 if(out.size)count++
 else assert(out.error)
}
assert(count>200)
run("$('undo').onclick()")
assert.equal(run('project().cables[2].multiplier'),'')
run("data.idx=data.items.push({name:'Another',id:'another',nodes:[],loads:[],links:[],factors:{...serviceDefaults}})-1;render()")
assert.equal(query('tag').value,'CBL-001')
query('tag').onpaste({clipboardData:{getData:()=> 'C1\t\t\t480\t52\tA\t.88\t\t65\t\t150\t3\nC2\t\t\t480\t52\tA\t.88\t\t65\t\t150\t3'},preventDefault(){}})
assert.equal(result().size,'6');assert.equal(result(1).size,'6')
assert.equal(run('project().cables.length'),2)
console.log('PASS native project, linked feeders, '+count+' load screens, standalone sizing, exact limits, route, overrides, revision, persistence, undo, paste and isolation')

const page=name=>{env.location.hash='#'+name;run('render()')}
run('data.idx=0')
const real=run('project()'),D=run('Design')
const baseline=JSON.stringify(real)
assert.equal(D.frequency(real,real.nodes[0]),60)
const inspect=(id,selector)=>{const s=$(id).text;console.log(id,s.slice(0,98));assert(s.includes(selector),selector)}
for(const name of ['equipment','distribution','faults','protection','deliverables','single','overview','calculations']){
 page(name)
 if(name==='equipment')inspect('network','Protection')
 if(name==='distribution')inspect('network','Operating case')
 if(name==='faults')inspect('faults','Machine contributions')
 if(name==='protection')inspect('protection','Device register')
 if(name==='deliverables')inspect('edSchedules','Feeder schedule')
 if(name==='single')inspect('single','Operating single line')
}
console.log(D.route(real).errors.slice(0,3))
assert.equal(JSON.stringify(real),baseline)
for(const n of real.nodes){
 page('equipment')
 run('openRecord')(n,false)
 const text=$('network').text
 assert(text.includes('Fault duty'),n.tag)
 const kind=D.kind(n)
 if(kind==='panel'||kind==='mcc'){
  const button=kind==='panel'?'View panel schedule':'View MCC schedule'
  $('network').all.find(e=>e.textContent===button).onclick()
  page('deliverables')
  assert($('edSchedules').text.includes(n.tag))
  if(kind==='panel')console.log('Schedule checks',D.schedule(real,n).problems.slice(0,4))
 }
}
console.log('UI: equipment navigation and schedules passed')

run("data.idx=data.items.push({id:'integration',name:'Study',v:480,kva:1000,limit:80,nodes:[{id:'u',tag:'U',kind:'Utility',volts:480,phases:3},{id:'d',tag:'P',kind:'Panelboard',parent:'U',volts:480,phases:3,sccr:25,ratingRole:'trip',rating:225,frame:250}],loads:[loadRow({id:'l',tag:'LED',bus:'P',voltage:480,kw:4,duration:'continuous'},480)],factors:{...serviceDefaults},links:[]})-1; setup(project()); identify(project()); activeParent='';activeSupply=''")
const enter=(box,label,v)=>{let w=$(box).all.find(t=>t['aria-label']===label);assert(w,label);w.value=String(v);w.onchange()}
const current=()=>run('project()')
page('faults')
enter('faults','U · Duty kA',20);enter('faults','U · X/R',5);enter('faults','P · Path','Bus link')
const duty=()=>D.faults(current()).get(D.ports(current())[1].id)
assert(Math.abs(duty().total-20)<1e-8)
page('protection');enter('protection','Equipment','d');enter('protection','LED · Device','Breaker')
enter('protection','LED · Trip unit','LSIG');enter('protection','LED · ir',12)
enter('protection','LED · Rated A',20)
enter('protection','Main · P · Device','Fuse')
enter('protection','Main · P · Rated A',175)
assert.equal(current().nodes[1].rating,225)
const savedProject=JSON.parse(store['eew.projects.1']).items[run('data.idx')]
assert.equal(D.circuits(savedProject,savedProject.nodes[1])[0].dev.trip,175)
assert.equal(D.circuits(savedProject,savedProject.nodes[1])[1].dev.ir,12)
page('deliverables');enter('edSchedules','Equipment','d');enter('edSchedules','P · Positions',30);enter('edSchedules','LED · Position',2)
assert.equal(D.schedule(current(),current().nodes[1]).items[0].slot,2)
page('distribution');enter('network','P incomer','Open')
assert.equal(duty().error,'Isolated');assert.equal(D.route(current()).offline.length,1)
run("$('undo').onclick()")
assert(Math.abs(duty().total-20)<1e-8)
page('single');assert($('single').all.some(e=>e.innerHTML?.includes('20 kA')))
current().nodes[1].volts=600;page('single');assert($('single').text.includes('normal connections only'))
console.log('PASS integration | source input, fault, main fuse isolation, LSIG, position, switching, undo, SVG, fallback')
