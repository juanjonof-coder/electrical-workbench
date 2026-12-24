// Bifilar project studies. SI units unless explicitly indicated. No project writes.
const BifilarStudies=(()=>{
'use strict'
const D=typeof module==='undefined'?Design:require('./engineering.js')
const C=typeof module==='undefined'?CableSheet:require('./cables.js')
const reuse=typeof module==='undefined'?(typeof StudyLinks==='undefined'?null:StudyLinks):require('./reuse.js')
const api={},rt=Math.sqrt(3),hyp=Math.hypot
const check=(ok,message)=>{if(!ok)throw Error(message)}
const filled=x=>x!=null&&String(x).trim()!==''
function val(x,name,min=0,max=1e12){
 check(filled(x),'Enter '+name+'.')
 check(['number','string'].includes(typeof x)&&Number.isFinite(+x),'Enter a number for '+name+'.')
 if(+x<min)throw Error('Check '+name+'. '+(min===1e-10?'Use a positive value.':'Minimum '+min+'.'))
 if(+x>max)throw Error('Check '+name+'. '+(max>=1e12?'Value outside the supported range.':'Maximum '+max+'.'))
 return +x
}
const pos=(x,name,max)=>val(x,name,1e-10,max)
const pct=(x,name)=>pos(x,name,100)/100
function count(x,name,max=100000){
 const n=pos(x,name,max);check(Number.isInteger(n),'Use a whole number for '+name);return n
}
function out(metrics,columns=[],rows=[],notes=[]){
 for(const x of [...Object.values(metrics),...rows.flat()])if(typeof x==='number')check(Number.isFinite(x),'Result outside numeric range')
 return {metrics,columns,rows,notes:notes.filter(Boolean)}
}
function net(p,k){
 check(!p.pending?.length,'Finish the pending load edits first.')
 check(Object.hasOwn(D.cases,k),'Select a load case.')
 const tags=new Set(),ids=new Set()
 for(const n of p.nodes){
  const key=String(n.tag||'').trim().toLowerCase()
  check(key&&!tags.has(key)&&n.id&&!ids.has(n.id),'Check missing or duplicate equipment names and identifiers.')
  tags.add(key);ids.add(n.id)
 }
 for(const l of p.loads){
  check(l.id&&!ids.has(l.id),'Check missing or duplicate load identifiers.')
  ids.add(l.id)
  for(const key of ['pf','mpf'])if(l[key]!=null)pos(l[key],l.tag+' '+key,1)
  if(l.eff!=null)pct(l.eff,l.tag+' efficiency')
  if(l.split!=null)val(l.split,l.tag+' motor %',0,100)
  val(l.kw,l.tag+' load')
 }
 const a=D.route(p,k)
 check(a.valid,a.errors.slice(0,3).join(' · '));return a
}
function bank(s){
 const list=String(s??'').split(/[,;\s]+/).filter(Boolean).map(v=>pos(v,'candidate rating'))
 check(list.length,'Enter one or more available ratings.')
 return [...new Set(list)].sort((a,b)=>a-b)
}
const list=x=>[...x.nodes,...x.loads]
// 01  Nameplate register. The same definitions drive the equipment editor.
const shared=[['sheet','Data sheet / drawing'],['revision','Data revision'],['serial','Serial number'],['enclosure','Enclosure rating'],['standard','Basis / standard'],['verified','Data source',['','Assumed','Vendor','As built']]]
const acInput=[['truepf','True input PF · optional RMS check',.001,1],['linePF','Input displacement PF · lagging',.001,1],['reverse','Upstream fault contribution',['','No backfeed','Possible / unknown']],['reverseRef','No-backfeed basis · document and mode']]
const extra={
 transformer:[['hvBIL','HV BIL kV',.1],['lvBIL','LV BIL kV',.1],['rise','Rise °C',1],['noLoad','Core loss kW',0],['loadLoss','Rated copper loss kW',0],['fanKva','Forced cooling kVA',.01],['ground','Neutral grounding']],
 generator:[['studyR','Load flow source R mΩ',0],['studyX','Load flow source X mΩ',0],['x2','X₂ %',.001],['x0','X₀ %',.001],['xdp','Xd′ %',.001],['ratingClass','Duty'],['ground','Neutral grounding']],
 drive:[...acInput,['eff','Drive efficiency % · overrides study',.01,100],['overload','Overload %',100],['seconds','Overload s',.01],['length','Permitted lead m',.01],['filter','Output filter'],['reactor','Input reactor %',0]],
 motor:[['nameA','Nameplate A',.001],['code','NEMA code'],['insulation','Insulation class'],['duty','Duty'],['poles','Poles',2,120,2],['inertia','Rotor kg·m²',0]],
 utility:[['minKa','Minimum fault kA',.001],['minXR','Minimum case X/R',0],['neutral','Grounding']],
 gear:[['shortTime','Short-time kA',.01],['duration','Duration s',.01]],
 mcc:[['busRating','Short-time kA',.01],['arcClass','Arc classification']],
 panel:[['main','Main type'],['mounting','Mounting']],
 ups:[...acInput,['inputA','Input rating A',.01],['chargeKW','AC charger kW · 0 if idle',0],['battery','DC link V',.01],['eff','Efficiency %',.01,100]],
 ats:[['withstand','Withstand s',.001]]}
api.fields=kind=>shared.concat(extra[kind]||[])
api.assets=(p,x={})=>{
 const ids=new Set(),tags=new Set(),dups=new Set(),items=list(p)
 const norm=n=>String(n.tag||'').trim().toLowerCase()
 for(const n of items){if(tags.has(norm(n)))dups.add(norm(n));tags.add(norm(n))}
 const rows=[]
 for(const n of items){
  const a=D.profile(p,n),s=D.specOf(p,n),notes=a.problems.slice()
  if(!n.id||ids.has(n.id))notes.push('Check identifier')
  ids.add(n.id)
  if(!norm(n)||dups.has(norm(n)))notes.push('Missing or duplicate tag')
  for(const f of api.fields(a.type)){const problem=D.validate(f,s[f[0]]);if(problem)notes.push(problem)}
  const must={utility:['ka','xr'],transformer:['z','xr','vector','cooling'],generator:['kwRated','xd','xr'],drive:['inputA','outputA','overload','seconds'],motor:['nameA','rpm','lra'],panel:['ways'],ats:['transition','wcr'],ups:['kwRated','minutes']}
  const missing=[...a.fields,...api.fields(a.type)].filter(([k])=>must[a.type]?.includes(k)&&!filled(s[k])).map(f=>f[1])
  if(!a.isLoad&&['gear','panel','mcc'].includes(a.type)){
   if(!(+n.busAmps>0)&&!(n.buses?.length&&n.buses.every(b=>+b.rating>0)))missing.push('Bus A')
   if(!(+n.sccr>0))missing.push('SCCR')
  }
  if(a.type==='transformer'){
   if(!D.frequency(p,n))missing.push('Hz')
   if(!filled(s.noLoad)||!filled(s.loadLoss))missing.push('performance loss data')
   if(+s.tap)notes.push('Off-nominal tap · fault model unavailable')
  }
  if(!a.isLoad&&['generator','ups'].includes(a.type)&&!(+n.capacity>0))missing.push('kVA')
  if(missing.length)notes.push('Missing '+missing.join(', '))
  if(!filled(s.maker)||!filled(s.model))notes.push('Manufacturer / model missing')
  if(!filled(s.sheet)||!filled(s.revision))notes.push('Source / revision missing')
  if(!['Vendor','As built'].includes(s.verified))notes.push('Unverified data')
  if(s.fanKva&&+s.fanKva<+n.capacity)notes.push('Forced cooling below base')
  if(s.minKa&&+s.minKa>+s.ka)notes.push('Check source fault range')
  if(s.lra&&s.nameA&&+s.lra<+s.nameA)notes.push('Check locked rotor current')
  const row=[n.tag,D.labels[a.type],a.volts||'—',a.ph,s.maker,s.model,s.sheet,s.revision,s.verified,notes.join(' · ')||'—']
  if(x.filter&&!row.join(' ').toLowerCase().includes(x.filter.toLowerCase()))continue
  rows.push(row)
 }
 return out({'Assets':rows.length,'Review':rows.filter(r=>r.at(-1)!=='—').length},['Tag','Class','V','Ph','Manufacturer','Model','Source','Rev','Basis','Review'],rows)
}
// Keep converter output nameplate checks on the load side. Propagate AC input
// to ancestors once. No cable losses in demand or availability screens.
function acTotals(p,a,k,scope=null){
 const tree=scope?[scope]:[...a.roots]
 for(const b of tree)tree.push(...b.children)
 for(const b of tree.reverse()){
  if(D.electronic(b.n)){
   check(!b.children.length&&b.incoming[0]?.from&&!b.incoming[0].tie&&!(b.n.buses?.length>1),b.label+' requires a single normal converter feeder.')
   b.input=D.converterDemand(p,b.n,b.loads,k)
   if(!b.input.inputPF||!(b.n.spec?.inputA>0))a.notes.push(b.label+' · RMS input unverified. Supply true PF and input rating.')
   if(b.n.spec?.inputA>0&&b.input.kw*1000/(rt*b.n.volts*(b.input.inputPF||b.input.pf))>b.n.spec.inputA){b.over=true;b.limits.push('Input A')}
  }else if(b.children.some(c=>c.input||c.converted)){
   b.converted=true
   const parts=[...b.children.map(c=>c.input||c),...b.loads.map(l=>D.watts(p,l,k))]
   b.kw=parts.reduce((s,y)=>s+y.kw,0);b.kvar=parts.reduce((s,y)=>s+y.kvar,0)
   b.kva=hyp(b.kw,b.kvar)
   b.amps=b.mixed?null:b.kva*1000/(+b.n.volts*Math.sqrt(b.n.phases||3))
   b.limits=D.ratingIssues(b,b.kw,b.kva,b.amps);b.over=!!b.limits.length
  }
 }
 if(tree.some(b=>b.input))a.notes.push('Normal AC converter inputs include conversion losses and entered charger demand. No feeder losses. Converter ratings apply to output unless marked input.')
 return a
}
// 02  Contingencies are non-mutating overlays on the user's switch positions.
api.security=(p,x)=>{
 const k=x.season,base=acTotals(p,net(p,k),k),rows=[],notes=[...base.notes]
 check(base.roots.length,'No live incoming source.')
 check(!base.loose.length,'Assign all loads before evaluating outages.')
 const converters=base.all.some(b=>D.electronic(b.n))
 if(converters)notes.push('Lost kW is disconnected end use. Live kW is source demand. No battery ride-through or automatic bypass simulated.')
 const known=new Set(base.all.filter(b=>b.live).flatMap(b=>b.loads))
 const kw=new Map([...known].map(l=>[l,D.watts(p,l,k).kw]))
 const run=(label,v)=>{
  const a=D.route(v,k)
  if(!a.valid){rows.push([label,'—','—','—','—','—',a.errors.join(' · ')]);return}
  if(converters){
   try{acTotals(v,a,k)}catch(error){rows.push([label,'—','—','—','—','—',error.message]);return}
  }
  const lost=a.offline.filter(l=>known.has(l))
  const loss=lost.reduce((sum,l)=>sum+kw.get(l),0)
  const overloaded=a.all.filter(b=>b.live&&b.over).map(b=>b.label)
  const unrated=a.all.filter(b=>b.live&&b.kva>0&&!(b.rating||+b.n.capacity>0)).length
  const warnings=[...a.all.filter(b=>b.over).map(b=>b.label+' · '+b.limits.join(', ')),unrated?unrated+' buses without limits':'',a.all.some(q=>q.live&&q.mixed)?'Mixed phases':'',lost.slice(0,6).map(l=>l.tag).join(', ')]
  rows.push([label,a.roots.length,a.roots.reduce((s,b)=>s+b.kw,0),lost.length,loss,overloaded.join(', ')||'—',warnings.filter(Boolean).join(' · ')||'—'])
 }
 run('Active',p)
 run('Normal',{...p,switches:{}})
 for(const c of p.operatingCases||[]){
  if(D.compatible(p,c))run(c.name,{...p,switches:c.switches})
  else notes.push(c.name+' · network changed, resave this case')
 }
 const live=base.lines.filter(e=>e.closed&&e.to&&base.items.get(e.to.id)?.live)
 const groups=new Map()
 for(const l of live){
  if(!l.source&&x.outages!=='All paths')continue
  const id=l.source?'source:'+l.to.n.id:'line:'+l.id
  if(!groups.has(id))groups.set(id,[])
  groups.get(id).push(l)
 }
 // A single open edge disconnects exactly one subtree in a valid radial forest.
 // Reuse the checked tree. Only ancestors of the opening retain partial demand.
 const rootsKW=base.roots.reduce((w,q)=>w+q.kw,0)
 const candidates=base.all.filter(b=>b.live&&(b.over||b.mixed||b.kva>0&&!(b.rating||+b.n.capacity>0)))
 for(const g of groups.values()){
  if(converters||base.roots.some(r=>r.mixed)){
   const switches={...p.switches}
   for(const l of g)switches[l.id]=false
   run('Out · '+(g[0].source?g[0].to.n.tag:g[0].to.label),{...p,switches})
   continue
  }
  const cut=g.map(e=>base.items.get(e.to.id)),off=new Set(cut),lost=[],up=new Set()
  for(const b of off){
   for(const l of b.loads)lost.push(l)
   for(const c of b.children)off.add(c)
  }
  let a=cut[0]
  while(a.incoming[0]?.from){a=base.items.get(a.incoming[0].from.id);up.add(a)}
  const loss=cut.reduce((s,b)=>s+b.kw,0),reactive=cut.reduce((s,b)=>s+b.kvar,0)
  const overloaded=[]
  let unrated=0,mixed=false
  for(const b of candidates)if(!off.has(b)){
   const kva=up.has(b)?hyp(b.kw-loss,b.kvar-reactive):b.kva
   mixed||=b.mixed
   if(kva>1e-9&&!(b.rating||+b.n.capacity>0))unrated++
   const remainingKW=up.has(b)?b.kw-loss:b.kw
   if(D.ratingIssues(b,remainingKW,kva,b.mixed?null:kva*1000/(+b.n.volts*Math.sqrt(b.n.phases||3))).length)overloaded.push(b.label)
  }
  const label=g[0].source?g[0].to.n.tag:g[0].to.label
  const flags=[unrated?unrated+' buses without limits':'',mixed?'Mixed phases. Recheck feeder current.':'',lost.slice(0,6).map(l=>l.tag).join(', ')]
  rows.push(['Out · '+label,base.roots.length-(g[0].source?cut.length:0),Math.max(0,rootsKW-loss),lost.length,loss,overloaded.join(', ')||'—',flags.filter(Boolean).join(' · ')||'—'])
 }
 const loss=rows.slice(rows.length-groups.size).map(r=>r[4]).filter(Number.isFinite)
 return out({'Live sources':base.roots.length,'Base offline':base.offline.length,'Outage cases':groups.size,'Worst lost kW':Math.max(...loss,0)},['Case','Incomers','Live kW','Lost loads','Lost kW','Above rating','Review / affected tags'],rows,notes)
}
// 03  Scope the simultaneous load to an energized subtree, or to the whole project.
function demandCase(p,x){
 const rows=[],notes=new Set()
 let excluded=0,looseCount=0
 const growth=val(x.growth,'growth',0,1000)/100,reserve=val(x.spare,'additive spare',0,1000)/100
 const multiplier=(1+growth)*(1+reserve)
 const factors={C:1,S:0,I:.3,WR:.1,...p.factors}
 let change=false
 for(const code of ['C','I','S','WR'])if(filled(x['factor'+code])){
  factors[code]=val(x['factor'+code],code+' demand %',0,100)/100
  change=true
 }
 if(change){p={...p,factors};notes.add('Study service factors override project values for seasonal cases only.')}
 for(const [key,title] of Object.entries(D.cases)){
  const a=net(p,key),b=x.bus?a.items.get(x.bus):null
  check(!x.bus||b?.live,'Select a live bus.')
  if(key==='installed'){
   looseCount=a.loose.length
   excluded=a.loose.reduce((s,l)=>s+D.watts(p,l,key).kw,0)
   if(looseCount)notes.add('HOLD · unassigned loads excluded from totals. Resolve before sizing equipment.')
  }
  const tree=b?[b]:[...a.roots]
  check(tree.length,'No energized bus.')
  acTotals(p,a,key,b)
  let w=0,q=0,scalar=0,n=0
  for(const z of tree){
   tree.push(...z.children)
   if(z.input){
    w+=z.input.kw;q+=z.input.kvar;scalar+=hyp(z.input.kw,z.input.kvar);n+=z.loads.length
    continue
   }
   for(const l of z.loads){
    const y=D.watts(p,l,key)
    w+=y.kw;q+=y.kvar;scalar+=y.kva;n++
   }
  }
  for(const t of a.notes)notes.add(t)
  if(a.offline.length)notes.add(a.offline.length+' offline loads excluded')
  check(n,'No supplied loads in this scope.')
  const kva=hyp(w,q)
  rows.push([title,n,w,q,kva,kva?w/kva:'—',scalar,key==='installed'?'—':kva*multiplier])
 }
 if(rows[0][4]===0)notes.add('Zero connected demand. Check load data.')
 const peak=rows.slice(1).reduce((a,b)=>a[4]>=b[4]?a:b)
 return out({...(looseCount?{'Unassigned loads':looseCount,'Excluded installed kW':excluded,'Scope':'HOLD · subtotal'}:{}),'Governing':peak[0],'Peak kVA':peak[4],'Peak / connected %':rows[0][4]?peak[4]/rows[0][4]*100:'—','Planning kVA':peak[7]},['Load case','Loads','kW','kvar','kVA','PF','Σ |kVA|','Planning kVA'],rows,[...notes,peak[4]===0?'No seasonal demand. Check duty and service assignments.':''])
}
api.demand=demandCase
// 04 Planning, terminal currents, operating losses, tap ratio and regulation.
api.transformer=(p,x)=>{
 const linked=x.bus?demandCase(p,x):null
 check(linked||!x.loadBasis||['kVA','kW + PF','A + V'].includes(x.loadBasis),'Unknown transformer load basis.')
 const base=linked?linked.metrics['Peak kVA']:x.loadBasis==='kW + PF'?pos(x.runningKw,'running kW')/pos(x.pf,'load PF',1):x.loadBasis==='A + V'?pos(x.runningA,'running current')*pos(x.runningV,'load voltage')*Math.sqrt(+x.ph)/1000:pos(x.kva,'running kVA')
 const design=linked?linked.metrics['Planning kVA']:base*(1+val(x.growth,'growth',0,1000)/100)*(1+val(x.spare,'spare',0,1000)/100)
 check(design>0,'Verify seasonal demand or use a manual study.')
 const limit=pct(x.limit,'utilization limit'),cool=pct(x.cool,'site availability')
 const needed=design/(limit*cool),ratings=filled(x.ratings)?bank(x.ratings):[],chosen=ratings.find(y=>y>=needed-1e-9)
 const optional=(k,label)=>filled(x[k])?pos(x[k],label):null
 const hv=optional('hv','primary winding V'),lv=optional('lv','secondary V'),v=optional('feed','supply V')
 const ph=val(x.ph,'phase count',1,3);check([1,3].includes(ph),'Select 1 or 3 phases.')
 const tap=1+val(x.tap,'primary tap',-25,25)/100
 const z=filled(x.z)?pct(x.z,'Z %'):null,xr=filled(x.xr)?val(x.xr,'X/R'):null
 const pf=linked?linked.rows.find(a=>a[0]===linked.metrics.Governing)[5]:filled(x.pf)?pos(x.pf,'load PF',1):null
 const rows=ratings.map(y=>[y,y*cool*limit,design/y*100,hv?1000*y/hv/Math.sqrt(ph):'—',lv?1000*y/lv/Math.sqrt(ph):'—',y>=needed-1e-9?'Meets kVA target':'Below target'])
 const rated=optional('rated','studied nameplate kVA')
 const notes=[...(linked?.notes||[]),+x.tap?'Off-nominal tap · check fault duty separately.':'',!ratings.length?'Add available kVA ratings to compare units.':!chosen?'No candidate meets the target.':'']
 const partial=linked?.metrics['Unassigned loads']
 const m={'Running kVA':base,'Required kVA':needed,'Candidate kVA':partial?'HOLD · incomplete':chosen||'—','Planning kVA':design}
 if(partial)for(const row of rows)row[5]='Subtotal only · assign loads'
 if(rated){
  const pu=base/rated
  m['Studied load %']=pu*100
  if(rated<needed-1e-9)notes.push('Studied unit falls below planning target.')
  if(pu>cool)notes.push('Running demand exceeds available rating.')
  if(hv&&lv&&v){
   const noLoad=m['No-load V']=v*lv/(hv*tap)
   if(z&&xr!=null&&pf){
    const r=z/hyp(1,xr),j=xr*r
    const reg=noLoad-lv*pu*(r*pf+j*Math.sqrt(1-pf*pf))
    if(reg>0)m['Approx. loaded V']=reg
    else notes.push('Outside regulation approximation.')
   }
  }
  const core=filled(x.core)?val(x.core,'core loss'):null,cu=filled(x.cu)?val(x.cu,'rated copper loss'):null
  if(core!=null&&cu!=null){
   const loss=m['Running loss kW']=core+cu*pu*pu
   if(pf)m['Efficiency %']=100*base*pf/(base*pf+loss)
   if(z&&xr!=null&&Math.abs(cu-rated*z/hyp(1,xr))>Math.max(.1,cu*.1))notes.push('Check rated copper loss against impedance and X/R on the same temperature base.')
  }else notes.push('Enter both rated copper and core losses to estimate running losses.')
  if(ph===3&&lv&&z)m['Infinite bus 3φ kA at rated ratio']=rated/(rt*lv*z)
  if(!m['Approx. loaded V'])notes.push('Loaded voltage needs both windings, supply voltage, PF, impedance and X/R.')
 }else notes.push('Sizing only. Enter the studied kVA and winding data for operating results.')
 return out(m,['Unit kVA','Planning limit kVA','Design %','Primary A','Secondary A','Screen'],rows,notes)
}
// 05  Identical paralleled units. Preload excludes the incoming step.
const reactive=(kw,pf)=>kw*Math.sqrt(1/(pf*pf)-1)
// Manufacturer prototype measurements, not continuous response curves or site guarantees.
// Generac reports give starting kVA at 0.3 lagging PF and, separately, a unity-PF load step.
// https://legacy.genconnect.generac.com/Media/vwDoc.axd?d=77fb0efd-d292-44b9-91b7-0988470d0b8e
// https://legacy.genconnect.generac.com/Media/vwDoc.axd?d=2bbfa6e6-0455-4c30-80a9-13a485cdc9e3
// https://incal.cummins.com/www/Commercial/Datasheets/Prototype/pts-149.pdf
// Standby nameplates, p.1. SD350 and DGDK kVA are rounded on these sheets.
// https://www.generac.com/globalassets/products/business/stationary-generators/diesel-industrial-generators/spec-sheets/sd0300-300kw-diesel-generator-specsheet.pdf
// https://www.generac.com/globalassets/products/business/stationary-generators/diesel-industrial-generators/spec-sheets/md350-350kw-diesel-generator-mps-specsheet.pdf
// https://incal.cummins.com/www/common/templatehtml/technicaldocument/SpecSheets/Diesel/na/s-1577.pdf
// Event arrays contain voltage deviation %, recovery s, frequency deviation %, recovery s.
const generatorTests={
 'Generac SD300':{doc:'0184370SSD Rev B',set:'10.3 L FPT, 350 kW 520 mm alternator',kw:300,kva:375,starts:[767,958,1150,1342],on:[16,4.6]},
 'Generac SD350':{doc:'0184380SSD Rev B',set:'12.9 L FPT, 400 kW 520 mm alternator',kw:350,kva:438,starts:[775,968,1162,1356],on:[33,4]},
 // https://incal.cummins.com/www/Commercial/Datasheets/Prototype/pts-110.pdf
 // https://incal.cummins.com/www/common/templatehtml/technicaldocument/SpecSheets/Diesel/na/d-3405.pdf
 'Cummins 600DFGB':{doc:'PTS-110C',set:'VTA28-G5, HC6G alternator',kw:600,kva:750,motor:2944,on:[20,3.7,7.2,8.8],off:[17.7,1.1,3.1,1.8]},
 'Cummins 125DGDK':{doc:'PTS-149a',motor:422,set:'6BTA5.9-G3, UC3E alternator',kw:125,kva:156,on:[20.58,3,17.33,3.6],off:[23.3,.8,4.67,.9]}
}
function generatorPrototype(p,x,w,q,notes){
 const model=x.genTest,event=x.testEvent||'Motor start'
 check(Object.hasOwn(generatorTests,model),'Choose a published generator test.')
 check(['Motor start','Full load on','Full load off'].includes(event),'Choose a prototype event.')
 const g=generatorTests[model],metrics={'Prototype':model,'Test event':event},result={metrics,columns:[],rows:[],hold:false}
 const asset=x.asset&&p?.nodes?.find(n=>n.id===x.asset)
 if(asset){
  const spec=D.specOf(p,asset)
  const clean=t=>String(t).toUpperCase().replace(/[^A-Z0-9]/g,'')
  const [maker,tag]=model.split(' ')
  check(!filled(spec.model)||[clean(tag),clean(model)].includes(clean(spec.model)),'Linked generator model differs from the selected prototype.')
  check(!filled(spec.maker)||clean(spec.maker).startsWith(clean(maker)),'Linked generator manufacturer differs from the selected prototype.')
  check(!g.starts||(+asset.volts===480&&+asset.phases===3),'Generac prototype requires a 480 V three-phase nameplate.')
  if(!filled(spec.model)||!filled(spec.maker)){result.hold=true;notes.push('HOLD · linked manufacturer or model is missing.')}
 }
 check(!filled(x.hz)||pos(x.hz,'rated Hz')===60,'Published generator tests are at 60 Hz only.')
 metrics['Catalog standby kW']=g.kw
 metrics['Catalog standby kVA']=g.kva
 if((filled(x.engine)&&pos(x.engine,'unit kW')!==g.kw)||
    (filled(x.rating)&&![g.kva,g.kw/.8].includes(pos(x.rating,'unit kVA')))){
  notes.push('HOLD · entered ratings differ from the catalog standby unit. Verify duty and alternator selection.')
  result.hold=true
 }
 notes.push(model+' · '+g.doc+' · '+g.set+' · 60 Hz'+(g.starts?' · 277/480 V three-phase.':'.'))
 notes.push('Prototype reference only. Confirm configuration, excitation, site conditions and starting duty. No site waveform or bank capacity is inferred.')
 if(event==='Motor start'){
  const start=filled(x.start)?pos(x.start,'starting kVA'):null
  const pf=filled(x.startpf)?pos(x.startpf,'starting PF',1):null
  if(!g.starts){
   metrics['Test start kVA']=g.motor
   metrics['Recovered voltage ≥ %']=90
   metrics['Peak dip']='Unreported'
   notes.push('Cummins used a lagging PF of 0.4 or lower. The 90% figure is recovered voltage. Peak dip and recovery time were not reported for this start.')
   if(start!==null){metrics['Start vs test kVA']=start-g.motor;metrics['Motor comparison']=start>g.motor?'Above test':'Reference only';result.hold=true}
   return result
  }
  const caps=[20,25,30,35]
  result.columns=['Instantaneous dip %','Published start kVA']
  result.rows=caps.map((v,i)=>[v,g.starts[i]])
  notes.push('Inductive load bank at 0.3 PF. Published starting kVA at 20 / 25 / 30 / 35% instantaneous dip · '+g.starts.join(' / ')+'. No recovery trace or frequency limits for this event.')
  if(!filled(x.dipCap)){metrics['Motor comparison']='Enter 20–35% ceiling';result.hold=true;return result}
  const cap=val(x.dipCap,'motor start dip ceiling %',20,35)
  const i=caps.findLastIndex(v=>v<=cap),point=g.starts[i]
  metrics['Selected test dip %']=caps[i];metrics['Published start kVA']=point
  if(cap!==caps[i])notes.push('Using the next lower published dip. Intermediate points are unverified.')
  const reasons=[]
  if(start===null)reasons.push('starting kVA')
  if(pf!==.3)reasons.push('0.3 lagging PF')
  if(w!==0||q!==0)reasons.push('zero preload')
  if(!filled(x.units)||count(x.units,'units',100)!==1)reasons.push('single unit')
  if(!filled(x.der)||pct(x.der,'site factor')!==1)reasons.push('100% site rating')
  if(reasons.length||result.hold){
   result.hold=true;metrics['Motor comparison']='Reference only'
   if(reasons.length)notes.push('HOLD · point comparison requires '+reasons.join(', ')+'.')
  }else{
   metrics['Point margin kVA']=point-start
   metrics['Motor comparison']=start>point?'Above selected point':'At or below point'
   result.hold=start>point
  }
  return result
 }
 const off=event==='Full load off',record=off?g.off:g.on
 check(record,'No load rejection test published in this report. Choose full load on or a different model.')
 const [volt,vtime,freq,ftime]=record
 const excursion=off?'rise':'dip'
 const hz=freq==null?null:60*freq/100
 metrics['Voltage '+excursion+' %']=volt;metrics['Voltage recovery s']=vtime
 if(hz!=null){
  metrics['Frequency '+excursion+' %']=freq
  metrics['Frequency '+excursion+' Hz']=hz
  metrics['Frequency recovery s']=ftime
 }else metrics['Frequency response']='Unreported'
 notes.push((g.starts?'Full load applied at unity PF.':'Full load '+(off?'rejection':'acceptance')+'. Test PF and voltage unspecified.')+' Recovery bands are unspecified. These times use the manufacturer’s recovery criteria.')
 result.columns=['Prototype measure','Recorded','User limit','Comparison']
 const assess=(key,value,limit)=>{
  const status=limit===null?'No limit':value==null?'Unreported':value>limit+1e-10?'Above':'Within'
  result.rows.push([key,value??'—',limit??'—',status])
  if(limit!==null)metrics[key+' check']=status
  if(status==='Above'||status==='Unreported')result.hold=true
 }
 const seconds=filled(x.testSec)?val(x.testSec,'recovery ceiling s'):null
 assess('Voltage '+excursion+' %',volt,filled(x.testDip)?val(x.testDip,'voltage excursion %',0,100):null)
 assess('Voltage time s',vtime,seconds)
 assess('Frequency '+excursion+' Hz',hz,filled(x.testHz)?val(x.testHz,'frequency excursion Hz',0,60):null)
 assess('Frequency time s',ftime,seconds)
 return result
}
function generatorTrace(x,notes){
 const trace={}
 if(filled(x.trace)){
  const samples=lines(x.trace).map((r,i)=>{
   check(r.length===3,'Expected seconds, voltage % and frequency Hz at row '+(1+i))
   return [val(r[0],'sample time'),val(r[1],'voltage %'),val(r[2],'frequency Hz')]
  })
  check(samples.length>=2&&samples[0][0]===0&&samples.every((r,i)=>!i||samples[i-1][0]<r[0]),'Enter increasing sample times starting at zero.')
  const hz=pos(x.hz,'rated Hz'),vt=pos(x.vband,'voltage band %',100),ft=pos(x.fband,'frequency band Hz',hz)
  const last=samples.findLastIndex(([,v,f])=>Math.abs(v-100)>vt||Math.abs(f-hz)>ft)
  trace['Trace min V %']=Math.min(...samples.map(r=>r[1]))
  trace['Trace max V %']=Math.max(...samples.map(r=>r[1]))
  trace['Trace min Hz']=Math.min(...samples.map(r=>r[2]))
  trace['Trace max Hz']=Math.max(...samples.map(r=>r[2]))
  trace['Both back in band s']=samples[last+1]?.[0]??'Not recovered'
  trace['Trace ends s']=samples.at(-1)[0]
  notes.push('Recovery is the first sample after the last excursion. It holds only through the supplied record. Check sample rate and observation duration.')
 }
 return trace
}
// Recorded load changes. Cummins 5544386, Table 2, "Typical customer
// operating limit values" (diesel). These are comparison presets only.
// https://mart.cummins.com/imagelibrary/data/assetfiles/0058623.pdf#page=8
// https://www.cat.com/en_CA/by-industry/electric-power/Articles/White-papers/transient-performance-specifications-for-diesel-generator-sets.html
// Each channel: steady ±%, dip %, rise %, recovery ±%, seconds.
const dieselScreens={
 'G1-like':[[5,25,35,10,10],[2.5,15,18,3.5,10]],
 'G2-like':[[2.5,20,25,5,6],[1.5,10,12,2,5]],
 'G3-like':[[1,15,20,2,4],[.5,7,10,2,3]]
}
function generatorReplay(p,x){
 check(!x.bus&&!x.op&&!x.exclude&&!x.references?.length,'Remove the sizing links or select Sizing. Measured steps use a recorded load history.')
 check(Object.hasOwn(dieselScreens,x.genLimits),'Choose a diesel comparison profile.')
 const hz=pos(x.hz,'rated Hz')
 check(hz===50||hz===60,'Use a 50 or 60 Hz generator.')
 const gap=pos(x.genGap,'permitted sample gap in seconds'),dwell=pos(x.genDwell,'settled record duration in seconds')
 const eps=1e-9
 const table=(raw,name)=>{
  check(filled(raw),'Enter '+name+'.')
  const table=String(raw).replace(/(?:\r?\n)+$/,'').split(/\r?\n/)
  check(table.length<=300,'Use at most 300 rows of '+name+' per record.')
  return table.map((s,i)=>{
   const row=/[,;\t]/.test(s)?s.split(/[,;\t]/):s.trim().split(/\s+/)
   const what=name+' row '+(i+1)
   check(row.length===3,what+' needs three values.')
   return row.map((n,k)=>val(n,what+' column '+(k+1),0,1e7))
  })
 }
 const samples=table(x.genRecord,'record'),events=table(x.genSteps,'load changes')
 check(samples.length>=3&&samples[0][0]===0,'Begin at 0 s and include steady samples before the first step and after the last.')
 let worstGap=0
 for(let i=1;i<samples.length;i++){
  const dt=samples[i][0]-samples[i-1][0]
  check(dt>0,'Record times must increase.')
  worstGap=Math.max(worstGap,dt)
 }
 check(worstGap<=gap+eps,'Record gap of '+worstGap.toFixed(5)+' s exceeds the specified maximum. Check sample coverage.')
 for(let i=0;i<events.length;i++){
  const [time,from,to]=events[i]
  check(time>0&&time<samples.at(-1)[0],'Place each step after the baseline and before the end of the record.')
  check(from!==to,'Step '+(i+1)+' must change the kW load.')
  if(i){
   check(events[i-1][0]<time,'Load change times must increase.')
   check(events[i-1][2]===from,'Step '+(i+1)+' must start at the preceding final kW. Include intermediate changes.')
  }
 }
 const limits=dieselScreens[x.genLimits],labels=['V','Frequency']
 let start=0,holds=0
 const rows=events.map(([time,from,to],i)=>{
  const end=events[i+1]?.[0]??Infinity,previous=start
  while(start<samples.length&&samples[start][0]<time)start++
  const base=samples.slice(previous,start)
  let stop=start
  while(stop<samples.length&&samples[stop][0]<end)stop++
  const record=samples.slice(start,stop)
  check(base.length&&record.length,'Include samples on both sides of step '+(i+1)+'.')
  // Use samples strictly before the change for the baseline and require
  // a full dwell interval through the final pre-event sample.
  const flags=[],last=base.at(-1),pre=last[0]-dwell
  const before=base.slice(Math.max(0,base.findLastIndex(r=>r[0]<=pre+eps)))
  if(base[0][0]>pre+eps)flags.push('Short baseline')
  const columns=[]
  for(const [j,[steady,dip,rise,band,seconds]] of limits.entries()){
   const label=labels[j],dev=s=>j?(s[2]-hz)*100/hz:s[1]-100
   if(before.some(s=>Math.abs(dev(s))>steady+eps))flags.push(label+' initial band')
   const initial=dev(last),values=record.map(dev)
   const down=Math.max(initial,0)-Math.min(...values)
   const up=Math.max(...values)-Math.min(initial,0)
   if(down>dip+eps)flags.push(label+' dip')
   if(up>rise+eps)flags.push(label+' rise')
   const k=values.findLastIndex(z=>Math.abs(z)>band+eps)+1
   const recovered=record[k]
   // If all observations were in band, conservatively report the first
   // observed post-event timestamp instead of assuming immediate response.
   const recovery=recovered?recovered[0]-time:null
   if(!recovered)flags.push(label+' unrecovered')
   else{
    if(recovery>seconds+eps)flags.push(label+' time')
    if(record.at(-1)[0]-recovered[0]+eps<dwell||k===record.length-1)flags.push(label+' short record')
   }
   if(Math.abs(values.at(-1))>steady+eps)flags.push(label+' final band')
   columns.push(Math.max(0,down),Math.max(0,up),recovery??'Unrecovered')
  }
  if(flags.length)holds++
  return [time,from,to,...columns,flags.length?'HOLD · '+flags.join(', '):'Screen only']
 })
 const peak=Math.max(...events.flatMap(e=>e.slice(1)))
 const unit=p.nodes?.find(n=>n.id===x.asset)
 const notes=[
  'Cummins 5544386, Table 2 · diesel customer targets. This sampled screen cannot certify an ISO 8528 class or predict other load steps.',
  ...limits.map(([steady,dip,rise,band,sec],j)=>labels[j]+' · steady ±'+steady+'%, dip ≤'+dip+'%, rise ≤'+rise+'%, return to ±'+band+'% by '+sec+' s.'),
  'Dips and rises use the larger excursion from nominal or the last pre-step reading, relative to rating. Both directions are screened on every step. Recovery runs from the event to the first sample after the final out-of-band reading.',
  'A return must persist through the remaining samples for at least '+dwell+' s. The pre-step record must be steady for that interval. Gaps between samples can hide excursions. Confirm recording resolution, rated values, actual load, excitation, governor settings and contractual limits.',
  unit?'The linked unit supplies frequency only. Recorded kW describes the tested system.':'',
  !filled(x.evidence)?'Record the test source, unit, load conditions and revision.':''
 ]
 return out({'Trace review':holds?'HOLD':'Screen only','Targets':x.genLimits,'Steps':rows.length,'Steps on hold':holds,'Peak load kW':peak,'Worst gap s':worstGap,'Samples':samples.length},
  ['Step s','From kW','To kW','V dip %','V rise %','V return s','Hz dip %','Hz rise %','Hz return s','Review'],rows,notes)
}
api.generator=(p,x)=>{
 if(x.genMode==='Measured steps')return generatorReplay(p,x)
 check(!x.genMode||x.genMode==='Sizing','Select a generator calculation.')
 const network=x.bus?net(p,x.season):null,a=network?.items.get(x.bus)
 if(a?.live)acTotals(p,network,x.season,a)
 const notes=[...(network?.notes||[])]
 if(network?.offline.length)notes.push(network.offline.length+' offline loads excluded.')
 check(!x.bus||a?.live,'Select an energized bus.')
 let removed=null
 if(a?.input)notes.push('Selected converter uses AC input demand.')
 const prototype=filled(x.genTest)&&x.genTest!=='Manual'
 let w=a?(a.input||a).kw:prototype&&!filled(x.pre)?null:val(x.pre,'preload kW')
 let q=a?(a.input||a).kvar:w===null?null:w?prototype&&!filled(x.prepf)?null:reactive(w,pos(x.prepf,'preload PF',1)):0
 if(a&&x.exclude){
  const tree=[a]
  for(const q of tree)tree.push(...q.children)
  const l=tree.flatMap(b=>b.loads).find(l=>l.id===x.exclude)
  check(l,'The new step must be a supplied load in the chosen preload scope.')
  const c=tree.find(b=>b.loads.includes(l))?.input
  let y=D.watts(p,l,x.season)
  if(c){
   const kw=y.kw*100/c.eta
   y={kw,kvar:reactive(kw,c.pf)}
   notes.push('Step exclusion removes the AC input share. Charger demand remains in preload. Enter the new step on the input side.')
  }
  removed=y
  w=Math.max(0,w-y.kw);q=Math.max(0,q-y.kvar)
  notes.push(l.tag+' removed from preload. Its new duty uses the entered step.')
 }
 const trace=generatorTrace(x,notes)
 if(network?.loose.length)notes.push('HOLD · assign missing loads before generator selection.')
 const demo=prototype?generatorPrototype(p,x,w,q,notes):null
 if(demo){
  const required=['step','pf','start','startpf','units','rating','engine','der','limit'].filter(k=>!filled(x[k]))
  if(w===null)required.push('pre')
  if(q===null&&w)required.push('prepf')
  if(required.length){
   const labels={pre:'existing kW',prepf:'existing PF',step:'added kW',pf:'added PF',start:'starting kVA',startpf:'starting PF',units:'units',rating:'unit kVA',engine:'unit kW',der:'site %',limit:'running target'}
   notes.push('Sizing withheld. Still needed for the bank calculation · '+required.map(k=>labels[k]).join(', ')+'.')
   return out({...demo.metrics,...trace,'Bank sizing':'Incomplete'},demo.columns,demo.rows,notes)
  }
 }
 const step=pos(x.step,'added running kW'),sq=reactive(step,pos(x.pf,'step PF',1))
 const changed=removed&&(Math.abs(removed.kw-step)>1e-6||Math.abs(removed.kvar-sq)>1e-6)
 if(changed)notes.push('Check replacement duty · excluded '+removed.kw.toFixed(2)+' kW / '+removed.kvar.toFixed(2)+' kvar, added '+step.toFixed(2)+' kW / '+sq.toFixed(2)+' kvar.')
 const start=pos(x.start,'starting kVA'),startPF=pos(x.startpf,'starting PF',1)
 const rating=pos(x.rating,'unit kVA'),engine=pos(x.engine,'engine kW',rating),der=pct(x.der,'site factor')
 const maxStep=prototype&&!filled(x.maxStep)?null:pos(x.maxStep,'per-unit step limit kW')
 const maxStart=prototype&&!filled(x.maxStart)?null:pos(x.maxStart,'per-unit starting limit kVA')
 // Published single-unit prototype points are not site limits and cannot be added across units.
 if(!maxStep||!maxStart)notes.push('HOLD · enter site-specific '+[!maxStep?'step kW':'',!maxStart?'start kVA':''].filter(Boolean).join(' and ')+' per unit for transient unit counts.')
 const num=count(x.units,'units',100),target=pct(x.limit,'running target')
 const kw=w+step,kva=hyp(kw,q+sq),sKw=start*startPF,sKva=hyp(w+sKw,q+start*Math.sqrt(1-startPF**2))
 const required=Math.ceil(Math.max(kw/(engine*der*target),kva/(rating*der*target))-1e-12)
 const withStep=maxStep&&maxStart?Math.max(1,required,Math.ceil(Math.max(Math.max(sKw,step)/maxStep,start/maxStart)-1e-12)):null
 const rows=[num,num-1].map(n=>{
  if(!n)return ['N−1',0,'—','—','—','—','No supply']
  const k=n*der,flags=[]
  if(kw>engine*k*target+1e-9)flags.push('Engine')
  if(kva>rating*k*target+1e-9)flags.push('Alternator')
  if(!maxStep||!maxStart)flags.push('HOLD · limits missing')
  if(demo?.hold)flags.push('HOLD · review prototype')
  if(maxStep&&Math.max(sKw,step)>n*maxStep)flags.push('Step kW')
  if(maxStart&&start>n*maxStart)flags.push('Starting kVA')
  return [n===num?'All units':'N−1',n,kw*100/(engine*k),kva*100/(rating*k),Math.max(sKw,step)/n,start/n,[...flags,changed?'Review replacement':'',network?.loose.length?'HOLD · unassigned loads':''].filter(Boolean).join(' · ')||'Within entered limits']
 })
 return out({...demo?.metrics,...trace,'Preload kW':w,'Running kW':kw,'Running kVA':kva,'Start total kVA':sKva,'Start total kW':w+sKw,'Units for steady load':Math.max(1,required),'Units incl. step limits':withStep??'Withheld','With one spare':withStep?withStep+1:'Withheld'},['Case','Units','Engine %','Alternator %','Step kW/unit','Start kVA/unit','Review'],rows,[...notes,a&&!x.exclude?'Bus demand is the preload. Exclude the new step from that bus.':'',a?.mixed?'Mixed-phase demand. Check individual phases.':'','Verify voltage and frequency recovery with manufacturer transient curves at this preload.'])
}
// 06  Motor mechanical model. Linear interpolation of net torque between speed stations.
const lines=s=>String(s||'').trim().split(/\n/).map(r=>r.trim().split(/[,;\t ]+/))
function shaftData(p,x){
 if(!x.load)return {kw:pos(x.shaft,'shaft kW'),v:pos(x.volts,'voltage'),pf:pos(x.pf,'PF',1),eff:pct(x.eff,'motor efficiency')}
 const l=p.loads.find(l=>l.id===x.load)
 check(l&&+l.split===100&&['HP','kW'].includes(l.unit)&&+(l.phase||3)===3,'Choose a three-phase motor with a pure shaft rating.')
 return {kw:pos(l.kw,'motor rating')*(l.unit==='HP'?(p.factors?._workbook ? .746 : .74569987):1),v:pos(l.voltage,'motor V'),pf:pos(l.mpf,'motor PF',1),eff:pct(l.eff,'motor efficiency')}
}
api.motor=(p,x)=>{
 const {kw,v,pf,eff}=shaftData(p,x)
 const hz=pos(x.hz,'frequency'),poles=count(x.poles,'poles',200)
 check(poles%2===0,'Enter an even pole count.')
 const sync=120*hz/poles,rpm=pos(x.rpm,'rated speed')
 check(rpm<sync,'Induction motor speed must be below synchronous speed.')
 const omega=rpm*Math.PI/30,t=kw*1000/omega
 const amps=kw*1000/(rt*v*pf*eff),lra=filled(x.lra)?pos(x.lra,'locked rotor current'):null
 const method=x.method
 const k=method==='Star / delta'?1/3:method==='Reduced voltage'?pct(x.startV,'starting voltage')**2:method==='Direct'?1:0
 check(k,'Choose the starting method.')
 const sizing={},notes=[]
 if(filled(x.required)||filled(x.ratings)||filled(x.der)){
  const duty=pos(x.required,'mechanical duty kW'),available=pct(x.der,'motor site %')
  const min=duty/available,candidates=bank(x.ratings)
  sizing['Min shaft rating kW']=min
  sizing['Candidate kW']=candidates.find(v=>v>=min-1e-9)||'None'
  sizing['Studied shaft margin kW']=kw*available-duty
  if(kw*available<duty-1e-9)notes.push('Mechanical demand exceeds the derated motor rating.')
  notes.push('Selected size uses steady mechanical demand only. Acceleration and starting checks use the studied motor.')
 }
 const base={...sizing,'Rated input kW':kw/eff,'Estimated A':amps,'Starting line A':lra?lra*(method==='Reduced voltage'?Math.sqrt(k):k):'—','Rated N·m':t,'Sync rpm':sync,'Slip %':100*(1-rpm/sync)}
 if(!filled(x.curve))return out(base,[],[],[...notes,'Acceleration not evaluated. Enter the torque curve and inertia for a start check.'])
 const j=pos(x.j,'combined inertia')
 const rows=lines(x.curve).map((r,i)=>{
  check(r.length===3,'Use speed %, motor torque %, load torque % on row '+(i+1))
  const speed=val(r[0],'speed',0,100)
  const drive=t*val(r[1],'motor torque')*k/100,load=t*val(r[2],'load torque')/100
  return [speed,speed*rpm/100,drive,load,drive-load]
 })
 check(rows.length>1&&rows[0][0]===0,'Start at zero speed and enter at least two points.')
 let time=0,stall=false
 rows.forEach((r,i)=>{
  const b=rows[i-1]
  if(i)check(r[0]>b[0],'Use increasing speed points.')
  if(r[4]<=0)stall=true
  if(i&&!stall){
   const delta=r[4]-b[4]
   time+=j*(r[1]-b[1])*Math.PI/30*(Math.abs(delta)<1e-12*b[4]?1/b[4]:Math.log(r[4]/b[4])/delta)
  }
  r.push(stall?'Stall':time)
 })
 if(filled(x.stallTime)&&time>=pos(x.stallTime,'hot stall time'))notes.push('Acceleration time reaches the entered stall limit. Review thermal duty.')
 return out({...base,'Time to last point s':stall?'—':time},['Speed %','rpm','Motor N·m','Load N·m','Net N·m','Elapsed s'],rows,[...notes,stall?'Nonpositive accelerating torque. Target speed is not established.':'',method==='Direct'?'':'Reduced starting condition held through the last point. Transition requires separate evaluation.'])
}
// 07  Compare an entered drive against cyclic motor current and manufacturer limits.
// Ideal DC-bus energy balance. ABB Technical guide 8, section 3, Eq. 3.3.
// Power must be specified on the DC side of each converter.
function dcLink(x){
 const c=pos(x.dcMF,'DC link capacitance mF')*.001
 const v0=pos(x.dcStart,'initial DC V'),limit=pos(x.dcMax,'DC ceiling V')
 check(v0<limit,'The initial DC voltage must be below the ceiling.')
 const delta=.5*c*(limit-v0)*(limit+v0)
 // Keep empty spreadsheet cells visible to validation.
 const data=String(x.dcSteps??'').replace(/(?:\r?\n)+$/,'').split(/\r?\n/).map(r=>/[,;\t]/.test(r)?r.split(/[,;\t]/):r.trim().split(/\s+/))
 check(data.length>0&&data.length<=300,'Enter 1–300 DC intervals.')
 const intervals=data.map((r,j)=>{
  check(r.length===4,'DC interval '+(j+1)+' needs ms, braking kW, export kW and dissipation kW.')
  return [pos(r[0],'interval ms'),...r.slice(1).map(v=>val(v,'DC power kW'))]
 })
 let elapsed=0,stored=0,high=v0,hit=null
 const rows=[]
 for(const [dt,generated,exported,dumped] of intervals){
  const net=generated-exported-dumped
  const toLimit=net>0?(delta-stored)/net:Infinity
  const stop=toLimit<=dt+1e-12*Math.max(1,dt)
  const span=stop?Math.min(dt,toLimit):dt
  stored+=net*span
  check(.5*c*v0*v0+stored>0,'Withdrawn energy would deplete the DC link. Check the DC-side powers.')
  elapsed+=span
  const end=stop?limit:Math.sqrt(v0*v0+2*stored/c)
  high=Math.max(high,end)
  rows.push([rows.length+1,span,net,stored,end,stop?'HOLD':'Below ceiling'])
  if(stop){hit=elapsed;break}
 }
 return out({'Review':hit===null?'Screen only':'HOLD','Headroom J':delta,'Peak DC V':high,'Time to ceiling ms':hit??'Not reached','Evaluated ms':elapsed},
 ['Interval','Used ms','Net kW','Energy change J','End V','Review'],rows,[
 hit===null?'':'Calculation stopped at the first ceiling crossing. Subsequent intervals are excluded.',
 'Sum constant DC powers over each interval using ½C(V² − V₀²). Use effective capacitance and verified voltage limits for the installed drive. Export and dissipation are actual DC withdrawals after controls and losses. No prediction of chopper switching, controls, protection or fault current.'])
}
api.drive=(p,x)=>{
 if(x.driveMode==='DC link')return dcLink(x)
 if(x.driveMode==='Regeneration'){
  const b=D.braking(p,x)
  return out({'Review':b.flags.length?'HOLD':'Screen only','Returned kW':-b.kw,'Returned kWh':b.energy,'Line RMS A at 480 V':b.amps,'Line kVA':b.kva,'Motor limit A':b.allowed,'Nominal line A':b.nominal,
   'Sink margin kW':b.sink===null?'Unverified':b.sink+b.kw,...(b.loss===null?{}:{'Conversion loss kW':b.loss})},
   ['Case','Grid kW','Grid kvar','Braking A','Seconds'],[['ACS880-11-'+b.key,b.kw,b.kvar,b.motor,b.seconds]],
   [b.note,'Negative grid kW denotes returned power. Positive kvar denotes absorption. Constant duty without voltage boost. Use Linked braking for this drive or save a case for simultaneous braking in either load flow study.'])
 }
 check(!x.driveMode||x.driveMode==='Motoring','Select a drive operating state.')
 const m=shaftData(p,x),v=pos(x.supply,'input V'),eff=pct(x.deff,'drive efficiency')
 const dpf=pos(x.truepf,'true input PF',1),amps=pos(x.fla,'nameplate motor A')
 const disp=x.asset&&p?.nodes?.find(n=>n.id===x.asset)?.spec?.linePF
 check(!disp||dpf<=+disp+1e-9,'True PF exceeds the linked displacement PF. Check both values.')
 const inputKW=m.kw/(m.eff*eff),input=inputKW*1000/(rt*v*dpf)
 const quality={'Est. input kW':inputKW,'Est. input kVA':inputKW/dpf},warnings=[]
 if(filled(x.spectrum)){
  const orders=new Set()
  let h2=0
  for(const row of lines(x.spectrum)){
   check(row.length===2,'Enter order and percent of fundamental current.')
   const order=count(row[0],'harmonic order',10000)
   check(order>1&&!orders.has(order),'Enter each harmonic order above 1 once.')
   orders.add(order)
   h2+=val(row[1],'harmonic current %',0,1000)**2
  }
  const distortion=1/Math.sqrt(1+h2/10000)
  quality['THDi %']=Math.sqrt(h2)
  quality['Fundamental A']=input*distortion
  quality['Implied displacement PF']=dpf/distortion
  if(dpf>distortion+1e-8)warnings.push('True PF conflicts with harmonic spectrum for sinusoidal voltage. Check the input data.')
 }
 if(filled(x.choke)){
  const reactance=v*pct(x.choke,'reactor %')/(rt*pos(x.input,'rated input A'))
  quality['Reactor Ω/phase']=reactance
  quality['Reactor mH/phase']=1000*reactance/(2*Math.PI*pos(x.hz,'line Hz'))
 }
 const der=pct(x.der,'output availability'),rated=pos(x.output,'continuous output A')*der
 const peak=rated*val(x.overload,'drive peak %',100,1000)/100
 const maxTime=pos(x.seconds,'overload duration'),period=pos(x.period,'manufacturer window')
 check(maxTime<=period,'Overload duration exceeds window.')
 const cycle=lines(x.cycle).map((r,i)=>{
  check(r.length===2,'Enter seconds and motor current % at step '+(i+1))
  const t=pos(r[0],'duration'),a=amps*val(r[1],'motor current %')/100
  return [i+1,t,a,100*a/rated,a>peak?'Above peak':a>rated?'Overload':'Continuous']
 })
 const sum=f=>cycle.reduce((s,r)=>s+f(r),0)
 const seconds=sum(r=>r[1]),rms=Math.sqrt(sum(r=>r[1]*r[2]**2)/seconds),max=Math.max(...cycle.map(r=>r[2]))
 // Exact worst sliding window for piecewise-constant repeating duty.
 check(cycle.length<=300,'Limit the cycle to 300 segments.')
 const whole=Math.floor(period/seconds)
 const rem=Math.max(0,period-whole*seconds)
 function duration(limit){
  let extra=0
  const full=whole*sum(r=>r[2]>limit?r[1]:0)
  if(rem>0)for(let i=0;i<cycle.length;i++){
   let left=rem,used=0
   for(let k=0;k<cycle.length&&left>0;k++){
    const r=cycle[(i+k)%cycle.length]
    if(r[2]>limit)used+=Math.min(r[1],left)
    left-=r[1]
   }
   extra=Math.max(extra,used)
  }
  return full+extra
 }
 const over=duration(rated)
 const steps=[...new Set([0,...cycle.map(r=>r[2])])].sort((a,b)=>a-b)
 let lo=0,hi=steps.length-1
 while(lo<hi){
  const mid=(hi+lo)>>1
  if(duration(steps[mid])<=maxTime+1e-8)hi=mid
  else lo=mid+1
 }
 const required=Math.max(steps[lo],amps,rms,max*100/+x.overload)/der
 const motorA=m.kw*1000/(m.eff*m.pf*m.v*rt)
 if(Math.abs(amps-motorA)>.1*amps)warnings.push('Motor current and shaft data differ by over 10%. Check nameplate values.')
 const notes=[...warnings,Math.max(rms,amps)>rated?'Continuous rating below motor or cycle requirement.':'',max>peak?'Instantaneous load exceeds peak limit.':'',over>maxTime+1e-8?'Overload duration exceeded.':'',input>pos(x.input,'drive input A')?'Estimated input exceeds input nameplate.':'',m.v>pos(x.maxV,'drive output V')?'Insufficient output voltage.':'',pos(x.length,'installed lead')>pos(x.allowed,'approved lead')?'Lead exceeds limit for the selected filter and cable.':'',!filled(x.filter)||!filled(x.reactor)?'Confirm reactor and filter selection.':'','Check manufacturer thermal curves, harmonic spectrum and reflected-wave limits.']
 return out({...quality,'Est. input A':input,'Effective output A':rated,'Peak limit A':peak,'Cycle RMS A':rms,'Peak demand A':max,'Worst overload s':over,'Cycle length s':seconds,'Min catalog output A':required,'Est. motor A':motorA},['Step','Time s','Motor A','Drive %','Duty'],cycle,notes)
}
// 08  Supplement the project worksheet with per-conductor fault energy and second duty.
api.cable=(p,x)=>{
 const link=x.cable&&(p.cables||[]).find(c=>c.id===x.cable)
 check(!x.cable||link,'Cable removed. Select another run.')
 const entry=link?C.evaluate(C.registry(p),link,p.cables):null
 check(!entry||!entry.issue,entry?.issue)
 const v=entry?entry.v.slice():['Run','','',x.volts,x.amps,'',x.pf,'A',x.mult,'',x.feet,x.family,x.route,x.sets,x.air,x.base,x.fromT,x.toT,x.cover,x.solid,'None',x.vd,'Auto']
 if(!entry&&C.isSingleTray(x.family,x.route)){
  v[22]=x.traySize||'Auto'
  if(filled(x.trayR)||filled(x.trayX)){
   check(v[22]!=='Auto','Choose the trial size for these R and X values.')
   v[23]={family:x.family,route:x.route,size:v[22],r:x.trayR,x:x.trayX}
  }
 }
 const first=entry?.result||C.calc(v)
 check(!first.error||first.error==='Outside range',first.error+' · check cable inputs')
 const der=pct(x.der,'additional thermal factor')
 check(!x.energy||['Fault current','Let-through I²t'].includes(x.energy),'Select fault duty basis.')
 const limited=x.energy==='Let-through I²t'
 const t=limited?null:pos(x.time,'fault time',5)
 if(!limited)check(t>=.1,'Below 0.1 s use verified let-through energy instead.')
 const energy=limited?pos(x.i2t,'let-through I²t',1e18):(1000*pos(x.ka,'per-conductor kA'))**2*t
 const k=pos(x.k,'material constant'),required=Math.sqrt(energy)/k
 const ground={}
 if(filled(x.peEnergy)||filled(x.peK)||filled(x.peArea)){
  const min=Math.sqrt(pos(x.peEnergy,'PE I²t',1e18))/pos(x.peK,'PE material constant')
  ground['PE thermal min mm²']=min
  ground['PE area margin mm²']=pos(x.peArea,'installed PE mm²')-min
 }
 const start=val(x.start,'starting A (0 if inapplicable)'),pf=start?pos(x.startpf,'starting PF',1):1,max=start?pos(x.max,'starting drop %',100):100
 let need=null
 const requestedTrial=v[22]
 const rows=[]
 for(const [size] of C.reference().amps){
  if(v[23]&&size!==v[23].size)continue
  v[22]=size
  const z=C.calc(v)
  if(z.error)continue
  need=z.need
  const each=Math.min(z.term,z.correct*der,z.singleTray?z.ceiling*der:z.ceiling)
  const cap=each*z.sets,area=C.thermalArea(size)
  const drop=100*rt*start*(z.R*pf+z.X*Math.sqrt(1-pf*pf))*v[10]/(1000*z.sets*v[3])
  const issues=[cap+1e-8<z.need?'Ampacity':'',!z.okV?'Run VD':'',drop>max+1e-10?'Start VD':'',required>area+1e-8?'Fault':'']
  rows.push([size,area,cap,z.pct,drop,limited?(k*area)**2:k*area/Math.sqrt(t)/1000,issues.filter(Boolean).join(' · ')||'Within inputs'])
 }
 check(rows.length,'No applicable size in cable dataset.')
 const best=rows.find(r=>r[6]==='Within inputs')
 const tray=C.isSingleTray(v[11],v[12]),peFail=ground['PE area margin mm²']<0
 return out({'Circuit review':peFail?'HOLD · PE area':!best?'HOLD · phase':requestedTrial!=='Auto'&&(first.error||rows.find(r=>r[0]===requestedTrial)?.[6]!=='Within inputs')?'HOLD · selected trial':tray&&!v[23]?'Verify tray R/X':'Verify protection',...ground,'Worksheet size':first.size||'None','Minimum screened size':v[23]?'Fixed trial only':best?.[0]||'None','Required A':need,'Thermal minimum mm²':required,'Per-conductor I²t A²s':energy},['AWG / kcmil','Area mm²','Total A','Run VD %','Start VD %',limited?'Withstand A²s':'Withstand kA','Review'],rows,[tray?C.trayNote:'',tray&&!v[23]?'Voltage drop uses a nonmagnetic PVC impedance proxy. Verify R and X with a fixed worksheet trial.':'',!best?'No candidate meets all entered limits.':'',!start?'Starting duty excluded.':'',ground['PE area margin mm²']<0?'PE area below thermal minimum.':'',first.review?'Verify route, cover and parallel set conditions in Cable sizing.':'',best?.[0]!==first.size?'Worksheet selection differs from the combined screen. Review before changing the project.':'','Use the maximum fault current in one conductor. Verify protective device, termination, grounding, short-time data and circuit rules separately.'])
}
// 09  Physical fit check against entered, project-specific fill and loading limits.
api.raceway=(p,x)=>{
 const tray=x.kind==='Tray';check(tray||x.kind==='Conduit','Select the raceway type.')
 const rows=lines(x.bundle).map((r,i)=>{
  check(r.length===3,'Enter quantity, outside diameter and mass per metre for group '+(i+1))
  const n=count(r[0],'quantity'),d=pos(r[1],'cable OD'),w=val(r[2],'mass')
  return [i+1,n,d,n*Math.PI*d*d/4,n*d,n*w]
 })
 const sum=i=>rows.reduce((s,r)=>s+r[i],0)
 const n=sum(1),area=sum(3),mass=sum(5),largest=Math.max(...rows.map(r=>r[2]))
 const fraction=pct(x.fill,'permitted fill'),reserve=val(x.reserve,'unused allowance %',0,99)/100
 const avail=fraction*(1-reserve),required=area/avail
 const candidates=bank(x.sizes),depth=tray?pos(x.depth,'usable depth'):null
 const gap=tray?val(x.gap,'spacing'):0
 const between=tray&&filled(x.between)?val(x.between,'group separation',gap):gap
 const barrier=tray&&filled(x.barrier)?val(x.barrier,'divider thickness'):0
 const blocked=barrier*(rows.length-1)
 const space=sum(4)+(n-rows.length)*gap+(rows.length-1)*between
 const target=tray?blocked+Math.max(required/depth,space):Math.max(largest,Math.sqrt(required*4/Math.PI))
 const limit=tray?pos(x.mass,'allowable cable load'):0
 const pair=rows.flatMap(r=>r[1]>1?[r[2],r[2]]:[r[2]]).sort((a,b)=>b-a).slice(0,2).reduce((a,b)=>a+b,0)
 const options=candidates.map(d=>{
  const a=tray?(d-blocked)*depth:Math.PI*d*d/4
  if(a<=0)return [d,0,'—','—','Dividers exceed width']
  const flags=[area>a*avail+1e-8?'Fill':'',tray&&depth<largest?'Depth':'',tray&&space+blocked>d+1e-8?'Spacing':'',tray&&mass>limit?'Weight':'',!tray&&largest>d?'OD':'',!tray&&n>=2&&d<pair-1e-8?'Two largest ODs':'']
  return [d,a,area*100/a,a*avail-area,flags.filter(Boolean).join(' · ')||'Within inputs']
 })
 const best=options.find(r=>r[4]==='Within inputs')
 return out({'Cables':n,'Cable area mm²':area,'Mass kg/m':mass,[tray?'Width needed mm':'Area-based ID mm']:target,'First candidate mm':best?.[0]||'None'},[tray?'Inside width mm':'Inside diameter mm','Usable mm²','Actual fill %','Remaining mm²','Review'],options,[tray?'Single layer. Each input row is a separate group. Group clearance is in addition to divider thickness. Check individual compartment limits. Confirm applicable tray rule, cable arrangement and load rating at actual support span.':'Use actual inside diameters. Area and two-cable checks cannot verify packing, bend radius, jamming or pulling tension.'])
}
// 10  Balanced charging current, neutral resistor duty or uniform-soil estimate.
api.ground=(p,x)=>{
 if(x.mode==='Grid'){
  const rho=pos(x.rho,'resistivity'),h=pos(x.depth,'depth'),a=pos(x.area,'field area')
  const len=pos(x.length,'buried conductor length'),ig=pos(x.grid,'grid injection')
  const rows=[.8,1,1.2].map(f=>{
   const rg=f*rho*(1/len+(1+1/(1+h*Math.sqrt(20/a)))/Math.sqrt(20*a))
   return [rho*f,rg,rg*ig]
  })
  return out({'Estimated Ω':rows[1][1],'Ground rise V':rows[1][2]},['Soil Ω·m','Grid Ω','Rise V'],rows,['Uniform-soil sensitivity only. Grid current must include current division and decrement. Step, touch, transferred potentials and layered soil need a separate study.'])
 }
 const v=pos(x.volts,'line V')/rt
 if(x.mode==='Solid'){
  const r=val(x.rsum,'R sum'),z=hyp(r,val(x.xsum,'X sum'))
  check(z>0,'Enter the full sequence loop.')
  return out({'Phase V':v,'Bolted SLG A':3*v/z},[],[],['Requires Z₁ + Z₂ + Z₀ at the fault point. Include all return paths.'])
 }
 const hz=pos(x.hz,'Hz'),cap=val(x.cap,'phase capacitance')
 const ic=6*Math.PI*hz*cap*1e-6*v
 if(x.mode==='Ungrounded')return out({'Phase V':v,'Charging A':ic,'Ideal healthy phase to earth V':v*rt},[],[],['Balanced shunt capacitance only. Verify insulation, monitoring and transient overvoltage.'])
 check(x.mode==='Resistance','Select a grounding method.')
 const ratio=pos(x.ratio,'neutral transformer ratio')
 const target=pos(x.target,'resistive fault current'),sec=v/ratio,current=target*ratio
 const r=v/target,kw=v*target/1000,t=pos(x.time,'duration')
 const rows=(filled(x.resistors)?bank(x.resistors):[]).map(y=>{
  const pri=v/(y*ratio**2)
  return [y,pri,pri*ratio,hyp(ic,pri),v*pri/1000,pri>=ic?'At or above charging':'Below charging',v*pri*t/1000]
 })
 return out({'Phase V':v,'Charging A':ic,'Target primary Ω':r,'Secondary V':sec,'Resistor Ω':r/ratio**2,'Resistor A':current,'Thermal kW':kw,'Duty kJ':kw*t,'Combined A':hyp(target,ic)},['Trial Ω at resistor','Primary A','Resistor A','Total A','kW','Charging comparison','Duty kJ'],rows,[target<ic?'Target below calculated charging current.':'',!ic?'No charging capacitance entered. Confirm measured current.':'','Assumes a stiff balanced source and negligible series impedance. Check actual charging current, duty class, monitoring and fault clearing.'])
}
// 11  Backward/forward sweep, 1 MVA base, nominal L-L voltages. Complex pairs are rectangular.
const add=([r,x],[s,t])=>[r+s,x+t],mul=([r,x],[s,t])=>[r*s-x*t,r*t+x*s]
const conj=([r,x])=>[r,-x],mag=z=>hyp(...z),scale=(z,a)=>z.map(v=>v*a)
function div(z,y){const d=mag(y);check(d>1e-14,'Zero impedance or collapsed voltage.');return scale(mul(z,conj(y)),1/(d*d))}
const sub=(a,b)=>add(a,scale(b,-1))
api.flow=(p,x)=>{
 const driveCase=D.brakingCase(p,x.driveCase,x)
 const a=net(p,x.season),live=a.ordered.filter(q=>q.live)
 check(live.length,'No live buses.')
 const ref=val(x.slack,'slack %',50,150)/100,low=val(x.low,'lower voltage %',1,150),high=val(x.high,'upper voltage %',1,200)
 check(low<high,'Lower limit must be below upper limit.')
 const notes=[...a.notes],buses=new Map(),setpoints=new Map()
 if(filled(x.sources)){
  for(const row of String(x.sources).trim().split(/\n/)){
   const pivot=row.lastIndexOf(','),label=row.slice(0,pivot).trim()
   check(pivot>0&&a.roots.filter(q=>q.label===label).length===1&&!setpoints.has(label),'Enter each live source label once, followed by a comma and voltage %. Check '+label+'.')
   setpoints.set(label,val(row.slice(pivot+1),'source voltage %',50,150)/100)
  }
 }
 if(a.offline.length)notes.push(a.offline.length+' offline loads excluded.')
 check(!a.loose.length,'Assign all loads before solving.')
 for(const q of live){
  const n=q.n,l=q.incoming[0],kind=D.kind(n)
  check(!q.mixed&&+(n.phases||3)===3,q.label+' · use balanced three-phase data.')
  check(kind!=='motor',q.label+' · model motor equipment as a bus load.')
  if(D.electronic(n))check(l.from&&!l.tie&&!q.children.length&&!(n.buses?.length>1),q.label+' · requires a terminal converter on its normal feeder.')
  check(!l.from||!['generator','utility'].includes(kind),q.label+' · source must be a root.')
  const b={q,v:[setpoints.get(q.label)??ref,0],s:[0,0],z:[0,0],tap:1,parent:l.from?buses.get(l.from.id):null}
  if(b.parent){
   const tx=kind==='transformer'&&!l.tie
   const tap=tx?val(n.spec?.tap??0,'tap',-25,25):0
   const edge=tap?{...l,to:{...l.to,n:{...n,spec:{...n.spec,tap:0}}}}:l
   if(p.impedances?.[l.id]?.mode==='Fixed cable')notes.push(q.label+' uses a fixed cable at 75 °C and 60 Hz. Check conductor temperature and equal current sharing.')
   const branch=D.branchZ(p,edge)
   check(!branch.reason,q.label+' · '+branch.reason+' (Short circuit → Feeder impedances)')
   b.z=branch.series
   if(tap){
    b.tap=1+tap/100
    const wire=D.branchZ(p,{...l,tie:true}).series
    b.z=add(b.z,scale(wire,1/b.tap**2-1))
   }
  }else if(!['generator','utility'].includes(kind))notes.push(q.label+' assumed to be a regulated incoming source.')
  if(D.electronic(n)){
   const c=driveCase.read(n,q.loads,x.season)
   b.input=c;b.s=[c.kw/1000,c.kvar/1000];notes.push(c.note)
  }else for(const l of q.loads){const z=D.watts(p,l,x.season);b.s=add(b.s,[z.kw/1000,z.kvar/1000])}
  buses.set(q.id,b)
 }
 const braking=driveCase.finish()
 if(braking){
  const roots=new Map(live.map(q=>[q.n.id,q.source]))
  D.reviewBraking(braking,b=>roots.get(b.asset))
  notes.push(...braking.notes)
 }
 const order=[...buses.values()],reverse=order.slice().reverse()
 function currents(){
  for(const b of order)b.i=conj(div(b.s,b.v))
  for(const b of reverse)if(b.parent)b.parent.i=add(b.parent.i,scale(b.i,1/b.tap))
 }
 let iteration=0,residual=Infinity
 while(residual>1e-10&&iteration<120){
  iteration++;currents();residual=0
  for(const b of order)if(b.parent){
   const v=sub(scale(b.parent.v,1/b.tap),mul(b.z,b.i))
   check(Number.isFinite(mag(v))&&mag(v)>.1&&mag(v)<2,b.q.label+' · unstable voltage. Check network and impedances.')
   residual=Math.max(residual,mag(sub(v,b.v)))
   b.v=v
  }
 }
 check(residual<=1e-10,'Power flow did not converge. Results withheld.')
 currents()
 let source=[0,0],loads=[0,0],loss=[0,0],flags=0
 const rows=order.map(b=>{
  const {v,i,z,q}=b,volts=mag(v)*q.n.volts,amps=mag(i)*1e6/(rt*q.n.volts)
  const flow=scale(mul(v,conj(i)),1000),heat=scale(z,mag(i)**2*1000)
  loads=add(loads,scale(b.s,1000));loss=add(loss,heat)
  if(!b.parent)source=add(source,flow)
  const issues=[100*mag(v)<low-1e-7?'Low V':'',100*mag(v)>high+1e-7?'High V':'',...D.ratingIssues(q,flow[0],mag(flow),amps)].filter(Boolean)
  if(D.electronic(q.n)){
   issues.splice(0,issues.length,...issues.filter(t=>t==='Low V'||t==='High V'))
   let rms=amps
   if(b.input.inputPF){
    rms=Math.abs(b.input.kw)*1000/(rt*volts*b.input.inputPF)
    notes.push(q.label+' · estimated input RMS '+rms.toFixed(2)+' A at true PF '+b.input.inputPF+'. Bus current and feeder losses use fundamental current only.')
   }else issues.push('RMS input unverified')
   if(b.input.regen){
    if(b.input.flags.length||braking.flags.length)issues.push('HOLD · review braking limits')
    if(rms>b.input.nominal+1e-8){issues.push('Above nominal I1');braking.metrics['Braking review']='HOLD'}
   }
   if(+q.n.spec?.inputA>0&&rms>+q.n.spec.inputA)issues.push('Input A')
   if(!(q.n.spec?.inputA>0))issues.push('Input rating unchecked')
  }
  if(braking&&!b.parent&&flow[0]<-1e-7){
   braking.metrics['Braking review']='HOLD'
   issues.push(D.kind(q.n)==='utility'?'Verify grid export':'HOLD · reverse power')
   notes.push(q.label+' · '+(-flow[0]).toFixed(2)+' kW returned to source. Check reverse power protection and the permitted export at this source.')
  }
  if(issues.length)flags++
  return [q.label+(D.electronic(q.n)?' · input':''),volts,mag(v)*100,Math.atan2(v[1],v[0])*180/Math.PI,amps,flow[0],flow[1],heat[0],heat[1],issues.join(' · ')||'—']
 })
 for(const b of order){
  if(D.kind(b.q.n)==='generator'&&!(b.q.n.spec?.kwRated>0))notes.push(b.q.label+' · engine kW unverified')
  if(+b.q.n.spec?.tap&&D.kind(b.q.n)==='transformer')notes.push(b.q.label+' · off-nominal tap used here. Linked fault duty unavailable.')
 }
 if(order.every(b=>!b.parent))notes.push('Incoming buses only. No downstream voltage drops modeled.')
 if(order.every(b=>!mag(b.s)))notes.push('No live demand in this load case.')
 const error=mag(sub(source,add(loads,loss)))
 check(error<1e-6*Math.max(1,mag(source)),'Power balance outside tolerance.')
 return out({...braking?.metrics,'Source kW':source[0],'Source kvar':source[1],'Loss kW':loss[0],'Loss kvar':loss[1],'Lowest V %':Math.min(...rows.map(r=>r[2])),'Flags':flags,'Iterations':iteration,'Balance error VA':error*1000},['Bus','V L–L','V %','Angle °','Bus A','Received kW','kvar','Incomer loss kW','Incomer kvar','Limits'],rows,notes)
}
// 12  Positive, negative and zero sequence Thevenin equivalents at the study point.
// Currents are symmetrical RMS kA, impedances in ohms. Z0 excludes separately entered neutral.
api.sequence=(p,x,focus=false)=>{
 let volts,z1,sccr
 const notes=[]
 if(x.bus){
  const a=net(p,x.season),q=a.items.get(x.bus)
  check(q?.live,'Select an energized bus.')
  check(!a.loose.length,'Assign unconnected loads first.')
  if(x.sourceCase==='Minimum utility'){
   const root=a.roots.find(b=>b.label===q.source)
   check(root&&D.kind(root.n)==='utility','Minimum utility requires an energized utility source.')
   const s=root.n.spec||{}
   const ka=pos(s.minKa,'minimum utility kA',pos(s.ka,'normal utility kA'))
   const xr=val(s.minXR,'minimum case X/R')
   const alt={...p,nodes:p.nodes.map(n=>n===root.n?{...n,spec:{...s,ka,xr}}:n)}
   const network=net(alt,x.season)
   return api.sequence(alt,{...x,sourceCase:'Applied minimum',sourceName:root.label},focus)
  }
  if(x.sourceCase==='Applied minimum')notes.push(x.sourceName+' minimum utility input used. Machine contributions unchanged. Review minimum duty separately.')
  const f=D.faults(p,a).get(x.bus)
  check(f&&!f.error,f?.error||'Check the fault model.')
  check(f.total>0,'Complete all machine contributions in Short circuit.')
  if(f.boundaries?.length)notes.push('No upstream fault injection from '+f.boundaries.join(', ')+'. Verify this state and the supplied sequence and grounding paths.')
  volts=+q.n.volts
  const m=volts/(rt*1000*f.total)
  z1=f.xr===Infinity?[0,m]:[m/hyp(1,f.xr),m*f.xr/hyp(1,f.xr)]
  sccr=f.sccr
  if(a.lines.some(l=>l.closed&&p.impedances?.[l.id]?.mode==='Fixed cable'))notes.push('Fixed cable resistance uses 75 °C. Check minimum and maximum fault temperatures before using this result.')
  notes.push('Z₁ from the project fault model. Verify machine contributions and supply data for the active topology.')
 }else{
  volts=pos(x.volts,'line voltage')
  z1=[val(x.r1,'R₁'),val(x.x1,'X₁')]
  sccr=filled(x.sccr)?pos(x.sccr,'SCCR'):null
 }
 if(focus)return {volts,zmag:mag(z1)}
 const z2=[val(x.r2,'R₂'),val(x.x2,'X₂')],z0=[val(x.r0,'R₀')+3*val(x.rn,'neutral R'),val(x.x0,'X₀')+3*val(x.xn,'neutral X')]
 check([z1,z2,z0].every(z=>mag(z)>0),'Each sequence must have a nonzero impedance.')
 const f=[val(x.rf,'fault R'),val(x.xf,'fault X')],e=[volts*val(x.pre,'prefault %',50,150)/100000/rt,0],zero=[0,0]
 const three=div(e,add(z1,f)),ll=div(e,add(add(z1,z2),f)),ground=add(z0,scale(f,3))
 const lg=div(e,add(add(z1,z2),ground)),par=add(z2,ground)
 const both=div(e,add(z1,div(mul(z2,ground),par)))
 const a=[-.5,rt/2],aa=conj(a)
 const rows=[['3φ',three,zero,zero],['B–C',ll,scale(ll,-1),zero],['A–G',lg,lg,lg],['B–C–G',both,scale(div(mul(ground,both),par),-1),scale(div(mul(z2,both),par),-1)]].map(([label,i1,i2,i0])=>{
  const phase=(u,v)=>mag(add(i0,add(mul(u,i1),mul(v,i2))))
  const currents=[mag(add(i0,add(i1,i2))),phase(aa,a),phase(a,aa)]
  return [label,...currents,3*mag(i0),Math.max(...currents),mag(i1),mag(i2),mag(i0)]
 })
 const z=add(z1,f),cycles=pos(x.cycles,'cycles'),hz=pos(x.hz,'frequency')
 const dc=n=>z[1]===0?0:Math.exp(-2*Math.PI*n*z[0]/z[1])
 const rms=mag(three),dcAt=Math.SQRT2*rms*dc(cycles)
 // Worst inception angle at each instant for a constant AC Thevenin R-L source.
 // The first half cycle contains the global maximum. Solve sin(u)+R/X*(cos(u)-exp(-Ru/X))=0.
 let lo=Math.PI/2,hi=Math.PI
 if(z[1]>0){
  const ratio=z[0]/z[1]
  for(let step=0;step<55;step++){
   const u=(lo+hi)/2
   if(Math.sin(u)+ratio*(Math.cos(u)-Math.exp(-ratio*u))>0)lo=u
   else hi=u
  }
 }
 const peak=Math.SQRT2*rms*hyp(Math.sin(lo),Math.cos(lo)-dc(lo/(2*Math.PI)))
 const max=Math.max(...rows.map(r=>r[5]))
 if(mag(f)>0)notes.push('Nonzero fault impedance. Equipment rating comparison withheld.')
 else if(!sccr)notes.push('Equipment short-circuit rating missing.')
 else if(max>sccr*(1+1e-10))notes.push('Entered SCCR exceeded by a symmetrical phase current.')
 return out({'SCCR review':mag(f)>0?'Withheld · fault Z':!sccr?'Missing':max>sccr*(1+1e-10)?'HOLD · phase duty':'Check device basis','3φ kA':rms,'R₁ Ω':z1[0],'X₁ Ω':z1[1],'Max phase kA':max,'Equipment SCCR kA':sccr||'—','3φ X/R':z[0]===0?'∞':z[1]/z[0],'3φ DC offset at t kA':dcAt,'3φ asym. estimate kA':hyp(rms,dcAt),'Elapsed ms':1000*cycles/hz,'3φ R–L peak kA':peak},['Fault','A kA','B kA','C kA','Residual kA','Largest kA','I₁ kA','I₂ kA','I₀ kA'],rows,notes)
}
// Resolve linked records on every run, without writing derived values into the project.
const mapping={
 transformer:{hv:'inlet',lv:'volts',ph:'phases',rated:'capacity',tap:'spec.tap',z:'spec.z',xr:'spec.xr',core:'spec.noLoad',cu:'spec.loadLoss'},
 generator:{rating:'capacity',engine:'spec.kwRated'},
 drive:{truepf:'spec.truepf',deff:'spec.eff',supply:'inlet',maxV:'volts',input:'spec.inputA',output:'spec.outputA',overload:'spec.overload',seconds:'spec.seconds',allowed:'spec.length',filter:'spec.filter',choke:'spec.reactor'},
 motor:{rpm:'spec.rpm',lra:'spec.lra',poles:'spec.poles',hz:'frequency'},
 ground:{volts:'volts',hz:'frequency'}
}
api.links=(id,p,x)=>{
 const n=p.nodes.find(o=>o.id===x.asset)
 const values={}
 if(x.bus&&['flash','sequence'].includes(id)){
  const port=D.ports(p).find(q=>q.id===x.bus)
  const hz=port&&D.frequency(p,port.n)
  if(hz)values.hz=String(hz)
 }
 const load=p.loads.find(o=>o.id===x.load)
 if(load){
  const spec=D.specOf(p,load)
  const supply=p.nodes.find(b=>b.tag===load.bus)
  if(id==='motor'&&supply&&D.frequency(p,supply))values.hz=D.frequency(p,supply)
  if(id==='drive'&&filled(spec.nameA))values.fla=spec.nameA
  if(id==='motor'&&!n)for(const key of ['rpm','lra','poles'])if(filled(spec[key]))values[key]=spec[key]
 }
 if(!n)return values
 if(id==='drive'&&D.abbType(n))values.regenModel=D.abbType(n)
 if(['generator','ground','drive','motor'].includes(id)&&D.frequency(p,n))values.hz=D.frequency(p,n)
 for(const [key,path] of Object.entries(mapping[id]||{})){
  const value=path.startsWith('spec.')?n.spec?.[path.slice(5)]:n[path]
  if(filled(value)&&(key!=='choke'||Number(value)>0))values[key]=value
 }
 return values
}
// Re-evaluate the linked sequence inputs on the current project. Never merge unlike protection ratings.
api.sequenceReviews=p=>{
 const study=p.powerStudies?.sequence,byBus=new Map()
 for(const c of [...(study?.cases||[]),{name:'Working',inputs:study?.inputs}]){
  const x=c.inputs
  if(!x?.bus)continue
  if(!byBus.has(x.bus))byBus.set(x.bus,[])
  const records=byBus.get(x.bus)
  try{
   const z=api.run('sequence',p,x),value=z.metrics['Max phase kA'],status=z.metrics['SCCR review']
   records.push({label:c.name+' · '+(x.op||'active')+' · '+value.toFixed(2)+' kA · '+status,value,hold:status.startsWith('HOLD')})
  }catch(e){records.push({label:c.name+' · unresolved sequence inputs',hold:true})}
 }
 return byBus
}
// Quick estimates use the selected equipment basis without writing back.
api.focus=(id,p,inputs)=>{
 const x={...inputs}
 if(p.pending?.length)throw Error('Review pending edits.')
 if(x.op){
  const c=p.operatingCases?.find(c=>'case:'+c.name===x.op)
  check(x.op==='normal'||D.compatible(p,c),'Check the operating case.')
  p={...p,switches:x.op==='normal'?{}:c.switches}
 }
 if(id==='drive'&&x.driveMode==='DC link')throw Error('Use Advanced for DC link energy.')
 if(id==='drive'&&x.driveMode==='Regeneration'){
  const b=D.braking(p,x)
  return {...x,inputKW:-b.kw,truepf:b.inputPF,supply:480}
 }
 if(x.load&&['motor','drive'].includes(id)){
  const m=shaftData(p,x)
  Object.assign(x,{shaft:m.kw,eff:100*m.eff,volts:m.v,pf:m.pf})
 }
 if(id==='drive'&&x.asset)Object.assign(x,api.links(id,p,x))
 if(id==='drive'&&x.shaft>0&&x.eff>0&&x.deff>0)x.inputKW=x.shaft*1e4/(x.eff*x.deff)
 if(id==='segments'&&x.cable){
  const {v,z}=reuse.cable(p,x.cable)
  Object.assign(x,{volts:v[3],amps:z.I,pf:v[6]})
 }
 if(id==='transformer'){
  if(x.bus){
   if(x.serviceCase){
    const src=p.powerStudies?.demand?.cases?.find(c=>c.name===x.serviceCase)
    check(src,'Missing service case.')
    for(const k of ['factorC','factorS','factorI','factorWR'])x[k]=src.inputs[k]
   }
   const d=demandCase(p,x)
   check(!d.metrics['Unassigned loads'],'Review assignments.')
   x.kva=d.metrics['Peak kVA']
  }else if(x.loadBasis==='kW + PF')x.kva=+x.runningKw/+x.pf
  else if(x.loadBasis==='A + V')x.kva=x.runningA*x.runningV*Math.sqrt(+x.ph)/1000
 }
 if(x.bus&&id==='flash'){
  const b=D.ports(p).find(q=>q.id===x.bus)
  const f=D.faults(p).get(x.bus)
  check(b&&+b.n.phases===3&&f?.total&&!f.error,'Review bus fault current.')
  x.volts=b.n.volts;x.bf=f.total
 }
 if(id==='sequence'&&!x.bus&&filled(x.r1)&&filled(x.x1))x.zmag=hyp(+x.r1,+x.x1)
 if(id==='sequence'&&x.bus){
  Object.assign(x,api.sequence(p,x,true))
 }
 return x
}
api.run=(id,p,x)=>{
 if(id==='mesh'&&x.driveCase&&x.driveCase!=='Motoring')check(x.references?.filter(r=>r.type==='mesh').length===1,'Link the complete project network to apply braking.')
 if(x.references?.length||x.inheritPlanning?.length){
  check(reuse,'Linked inputs require the current version.')
  x=reuse.resolve(id,p,x,api)
 }
 if(id==='flash'&&x.timing==='Curve'&&x.tcCase){
  const entry=p.powerStudies?.coord?.cases?.find(c=>c.name===x.tcCase)
  check([undefined,'','Manual envelopes'].includes(entry?.inputs?.coordMode),'Use verified total clearing curves for arc flash. Relay and breaker screens cannot supply clearing times.')
  if(entry?.inputs.references?.length){
   x={...x,curveOrigin:x.tcCase,tc:reuse.resolve('coord',p,entry.inputs,api).down,tcCase:''}
  }
 }
 check(!p.pending?.length,'Finish the pending load edits first.')
 if(x.serviceCase&&id==='transformer'&&x.bus){
  const saved=p.powerStudies?.demand?.cases?.find(c=>c.name===x.serviceCase)
  check(saved,'Select a saved load management case.')
  x={...x,...Object.fromEntries(['factorC','factorS','factorI','factorWR'].map(k=>[k,saved.inputs[k]]))}
 }
 if(x.op){
  const c=p.operatingCases?.find(c=>'case:'+c.name===x.op)
  check(x.op==='normal'||D.compatible(p,c),'Operating case unavailable or changed. Reselect the topology.')
  p={...p,switches:x.op==='normal'?{}:c.switches}
 }
 if(x.asset){
  const n=p.nodes.find(o=>o.id===x.asset)
  check(n&&(id==='ground'||D.kind(n)===id),'Equipment changed. Select a matching nameplate.')
  if(['motor','drive','ground'].includes(id)&&x.mode!=='Grid')check(+(n.phases||3)===3,'Select three-phase equipment.')
 }
 if(x.asset||x.load||x.bus){
  const linked=api.links(id,p,x)
  if(x.bound)for(const key of x.bound)check(Object.hasOwn(linked,key),'Linked field removed. Reselect equipment and check '+key+'.')
  x={...x,...linked}
 }
 if(id==='assets')check(p.nodes.length||p.loads.length,'Add equipment or loads in a project first.')
 const result=api[id](p,x)
 if(x.references?.some(r=>r.type==='ratedOutput'))result.notes.push('Using confirmed nameplate output as usable capacity. Review site derating if conditions change.')
 if(id==='coord'&&x.references?.some(r=>r.type==='circuit'&&!r.settings))result.notes.push('Older device link. Reselect the device and check the curve against its settings.')
 if(x.asset){
  const n=p.nodes.find(o=>o.id===x.asset)
  const spec=D.specOf(p,n)
  if(!filled(spec.sheet)||!filled(spec.revision)||!['Vendor','As built'].includes(spec.verified))result.notes.push('Verify equipment source, revision and ratings in Equipment.')
  if(id==='motor'&&x.load&&+n.volts!==+p.loads.find(o=>o.id===x.load)?.voltage)result.notes.push('Review motor voltage against the selected load.')
 }
 if(x.serviceCase&&id==='transformer'&&x.bus)result.notes.push('Service factors from '+x.serviceCase+'. Switch case, scope, growth and spare come from this study.')
 if(x.asset&&id==='transformer'&&x.bus){
  const b=D.ports(p).find(b=>b.id===x.bus)
  if(b?.n.id!==x.asset)result.notes.push('Load scope differs from the studied transformer. Confirm the intended load transfer.')
 }
 return result
}
const ext=typeof module!=='undefined'?require('./advanced.js'):typeof advancedStudies==='function'?advancedStudies:null
if(ext){
 const more=ext(C,D,api)
 Object.assign(api,more.math)
 api.extra=more
}
return api
})()
if(typeof module!=='undefined')module.exports=BifilarStudies
