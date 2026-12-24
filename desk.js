// Inline equipment editors. Use the existing single project transaction for each change.
const Desk=(()=>{
'use strict'
const D=Design,el=$el,{num}=D
let focus='',season='installed',sheetId='',filter='',selectedLoad='',selectedBoard='',detail='overview'
function panel(box,title,caption=''){
 const area=el('section',null,'ed'),bar=el('div',null,'edBar')
 bar.append(el('h3',title));area.append(bar);if(caption)area.append(el('p',caption));box.append(area)
 return {area,bar}
}
function note(box,s,bad=false){box.append(el('p',s,bad?'edWarn':'edNote'))}
function table(box,labels){
 const wrap=el('div',null,'edScroll'),t=el('table',null,'edTable')
 const h=t.createTHead().insertRow()
 for(const label of labels)h.append(el('th',label))
 const body=t.createTBody()
 wrap.append(t);box.append(wrap)
 return (...items)=>{
  const r=body.insertRow()
  for(const v of items){
   const cell=r.insertCell()
   if(v!=null&&typeof v==='object')cell.append(v)
   else cell.textContent=v??'—'
  }
  return r
 }
}
function save(fn){
 const offsets=Array.from(document.querySelectorAll('.edScroll'),w=>[w.scrollLeft,w.scrollTop])
 change(fn)
 document.querySelectorAll('.edScroll').forEach((w,i)=>{if(offsets[i])[w.scrollLeft,w.scrollTop]=offsets[i]})
}
function select(label,choices,value,cb){
 const s=el('select');s.setAttribute('aria-label',label);s.title=label
 for(const item of choices){const [v,l]=Array.isArray(item)?item:[item,item];s.add(new Option(l||'—',v,false,String(value??'')===String(v)))}
 s.onchange=()=>cb(s.value);return s
}
function input(name,f,value,cb){
 const [,label,min,max=1e8,step]=f,id=name+' · '+label
 if(Array.isArray(min))return select(id,min,value,cb)
 const x=el('input');x.setAttribute('aria-label',id);x.title=id
 if(min!=null){x.type='number';x.min=min;x.max=max;x.step=step||'any';x.inputMode='decimal'}
 else {x.type='text';x.maxLength=100}
 x.value=value??'';x.placeholder='—'
 x.onkeydown=e=>{
  if(e.key!=='Tab'&&e.key!=='Enter'||x.value===String(value??''))return
  const inputs=()=>Array.from(document.querySelectorAll('.ed input,.ed select')).filter(a=>a.getClientRects().length&&!a.disabled)
  const prev=inputs(),pos=prev.indexOf(x),next=prev[pos+(e.shiftKey?-1:1)]
  if(!next||pos<0)return
  e.preventDefault()
  const saveChange=x.onchange
  x.onchange=null
  saveChange()
  if(x.isConnected){x.onchange=saveChange;return}
  const fields=inputs(),name=next.getAttribute('aria-label')
  const target=fields.find(t=>t.getAttribute('aria-label')===name)||fields[pos]
  target?.focus()
  if(target?.tagName==='INPUT')target.select()
 }
 x.onchange=()=>{
  const v=x.value.trim(),msg=D.validate(f,v)
  if(msg||x.validity?.badInput){x.setCustomValidity(msg||'Check input');x.reportValidity();x.value=value??'';x.setCustomValidity('');return}
  cb(min==null||!v?v:Number(v))
 }
 return x
}
function fields(box,n,defs,values,apply,collect){

 const grid=el('div',null,'edFields')
 for(const f of defs){
  const l=el('label',f[1])
  const control=input(n.tag,f,values[f[0]],v=>save(()=>apply(f[0],v)))
  l.append(control)
  if(collect&&typeof f[2]==='number'){
   const key=f[0]==='rating'?(f[1]==='Trip A'?'trip':'limit'):f[0]
   collect.push({key,label:f[1],control,valid:v=>!D.validate(f,v),apply(v){
    control.value=v;control.dispatchEvent(new Event('change',{bubbles:true}))
   }})
  }
  grid.append(l)
 }
 box.append(grid)
}
// Nameplate comparison only. Keep network faults, relay settings, operation
// states, generic text fields and vendor verification entirely outside recall.
const comparable=new Set(['ways','neutralV','kwRated','inputA','outputA','hp','minutes','rpm','sf','neutral','buckets'])
function specContext(n){
 const kind=D.kind(n)
 if(kind==='other'||![1,3].includes(+n.phases)||!n.volts)return null
 return {kind,phases:+n.phases,volts:+n.volts,kva:+n.capacity||'',frequency:+n.frequency||''}
}
if(typeof window!=='undefined')window.BFSpecHistory=(p,emit)=>{
 for(const n of p.nodes){
  const context=specContext(n)
  if(context&&n.spec)emit({domain:'spec',context,values:n.spec})
 }
}
function equipment(p,n,box){
 const commonFields=[],specFields=[]
 const a=D.profile(p,n),isLoad=a.isLoad
 const {area,bar}=panel(box,n.tag+'   /   '+((isLoad?n.type:n.kind)||'Equipment'))
 if(!isLoad){
  const jump=select('Equipment view',[['','Equipment sheet'],...p.loads.filter(x=>x.bus===n.tag).map(x=>[x.id,x.tag+' · '+x.type])],'',v=>{selectedLoad=v;render()})
  if(jump.options.length>1)bar.append(jump)
  const x=p.loads.find(l=>l.id===selectedLoad&&l.bus===n.tag)
  if(x){bar.append(btn('Back to equipment',()=>{selectedLoad='';render()}));equipment(p,x,area);return}
  const common=[['volts','Output V',1],['phases','Phases',['1','3']],['frequency',!+n.frequency&&D.frequency(p,n)?'Hz · workbook':'Hz',.01],['sccr','SCCR kA',.001],['area','Area'],['room','Room']]
  if(['transformer','drive','ups'].includes(a.type))common.unshift(['inlet','Input V',1])
  if(!+n.rating)common.push(['capacity','Rated kVA',.001])
  if(!+n.capacity)common.push(['rating',hasMainTrip(p,n)?'Trip A':'Limit A',.001])
  if(!(n.buses?.length>1))common.push(['busAmps','Bus A',.001])
  common.push(['frame','Frame A',.001])
  fields(area,n,common,{...n,frequency:D.frequency(p,n),phases:n.phases||3},(k,v)=>{
   n[k]=v
   if(k==='busAmps'&&n.buses?.length===1)n.buses[0].rating=v||null
  },commonFields)
  const context=globalThis.BFEquipmentContext?.(n)
  if(context)globalThis.BFLearn?.mount(area,{domain:'equipment',title:'Equipment ratings',projectId:p.id,context,fields:()=>commonFields})
 }else{
  const parent=p.nodes.find(item=>item.tag===n.bus)
  bar.append(btn('Edit load',()=>edit('load',p.loads.indexOf(n))))
  if(parent)bar.append(btn('Cable',()=>CableSheet.open(parent,n)))
  note(area,[n.description,n.kw+' '+n.unit,n.voltage+' V',a.ph+'φ',num(wattsA(p,n))+' A connected'].join(' · '))
 }
 fields(area,n,[['maker','Manufacturer'],['model','Model'],...a.fields,...(typeof BifilarStudies==='undefined'?[]:BifilarStudies.fields(a.type))],D.specOf(p,n),(k,v)=>{
  const obj=isLoad?((p.loadSpecs??={})[n.id]??={}):(n.spec??={});obj[k]=v
 },specFields)
 const specific=specFields.filter(f=>comparable.has(f.key))
 if(!isLoad&&specific.length&&specContext(n))globalThis.BFLearn?.mount(area,{domain:'spec',title:'Nameplate data',summary:'Nameplate history',projectId:p.id,context:specContext(n),fields:()=>specific})
 if(a.secondary!=null)note(area,(a.type==='transformer'?'Primary '+num(a.primary)+' A   ·   Secondary ':'Rated output ')+num(a.secondary)+' A at nameplate kVA')
 if(a.problems.length)note(area,a.problems.join(' · '),true)
 if(!isLoad&&['motor','drive'].includes(a.type))note(area,'Nameplate data does not add demand. Link the electrical load once in the load list.')
 if(!isLoad)bar.append(btn('Protection',()=>go('protection',n.id)),btn('Fault duty',()=>go('faults',n.id)))
 if(!isLoad&&['panel','mcc','gear'].includes(a.type))bar.append(btn(a.type==='panel'?'View panel schedule':a.type==='mcc'?'View MCC schedule':'View feeder schedule',()=>{sheetId=n.id;go('deliverables')}))
}
function wattsA(p,n){return D.watts(p,n,'installed').amps}
function scenario(bar){
 bar.append(select('Operating load',Object.entries(D.cases),season,v=>{season=v;render()}))
}
function distribution(p,box){
 if(hasDraft())return
 const a=D.route(p,season),{area,bar}=panel(box,'Operating case','Study switches affect this flow, fault results and the single line. Equipment worksheets retain the normal assignments. Unassigned distribution roots assume an incoming supply. One closed incoming path per section. No parallel-source or switching safety assessment.')
 scenario(bar)
 bar.append(btn('Normal',()=>save(()=>p.switches={})))
 const name=el('input');name.placeholder='Case name';name.maxLength=50;name.setAttribute('aria-label','Case name')
 bar.append(name,btn('Save case',()=>{
  const s=name.value.trim()
  if(!s||p.operatingCases?.some(c=>c.name===s)){name.setCustomValidity('Enter a unique case name');name.reportValidity();name.setCustomValidity('');return}
  save(()=>(p.operatingCases??=[]).push(D.capture(p,s)))
 }))
 for(const c of p.operatingCases||[]){
  const use=btn(c.name,()=>save(()=>p.switches={...c.switches}))
  if(!D.compatible(p,c)){use.disabled=true;use.textContent+=' · topology changed'}
  const del=btn('×',()=>save(()=>p.operatingCases.splice(p.operatingCases.indexOf(c),1)))
  del.title='Remove '+c.name
  bar.append(use,del)
 }
 if(!a.all.length){note(area,'Create equipment to build the network.');return}
 for(const s of a.errors)note(area,s,true)
 const row=table(area,['Section','Normal feed','Main','Study source','State','kW','kvar','kVA','A','Bus A','Status'])
 for(const q of a.all){
  const line=a.lines.find(l=>!l.tie&&l.to.id===q.id),ready=a.valid&&q.live
  const toggle=select(q.label+' incomer',['Closed','Open'],line.closed?'Closed':'Open',s=>save(()=>(p.switches??={})[line.id]=s==='Closed'))
  row(btn(q.label,()=>openRecord(q.n,false),'textBtn'),line.name,line.source||line.from||line.missing?toggle:'—',a.valid?q.source:'—',!a.valid?'Hold':ready?'Fed':'Isolated',...['kw','kvar','kva','amps'].map(k=>ready?num(q[k]):'—'),q.b.rating||'—',!a.valid?'Review case':!ready?q.loads.length+' loads off':q.over?'Over · '+q.limits.join(', '):q.mixed?'Phase review':!q.rating?'Bus A missing':'Radial')
 }
 note(area,'Lossless P and Q totals by selected season. Current assumes balanced phases. '+a.offline.length+' loads isolated · '+a.loose.length+' unassigned.')
 if(a.notes.length)note(area,a.notes.slice(0,3).join(' · '),true)
 const ties=el('div',null,'edBar')
 const choices=a.buses.map(b=>[b.id,b.label])
 const from=select('Tie source',choices,choices[0][0],()=>{}),to=select('Tie receiver',choices,choices[1]?.[0],()=>{})
 ties.append(el('b','Transfer path'),from,'→',to,btn('Add open tie',()=>{
  if(from.value===to.value||p.ties?.some(x=>x.from===from.value&&x.to===to.value)){info.textContent='Select two distinct sections and a new path.';return}
  save(()=>(p.ties??=[]).push({from:from.value,to:to.value,id:crypto.randomUUID()}))
 }))
 const info=el('p','A tie feeds the receiving bus directly, bypassing its normal incomer. Model each transfer direction explicitly.')
 area.append(ties,info)
 for(const l of a.lines.filter(l=>l.tie)){
  const t=el('div',null,'edBar')
  t.append(el('strong',l.name+' → '+(l.to?.label||'Removed bus')),select(l.name+' tie',['Open','Closed'],l.closed?'Closed':'Open',s=>save(()=>(p.switches??={})[l.id]=s==='Closed')),btn('Remove tie',()=>save(()=>{p.ties=p.ties.filter(x=>x.id!==l.id);delete p.switches?.[l.id]})))
  area.append(t)
 }
}
function go(key,id=''){
 focus=id
 if(page===key)render();else location.hash=key
}
function chooser(p,bar,id,cb,items=p.nodes){
 const list=items.map(n=>[n.id,n.tag])
 if(!list.length)return
 const pick=items.find(n=>n.id===id)||items[0]
 bar.append(select('Equipment',list,pick.id,v=>{cb(v);render()}))
 return pick
}
function protection(p,box){
 box.replaceChildren()
 if(hasDraft()){note(box,'Complete the highlighted load rows to refresh the study.');return}
 const {area,bar}=panel(box,'Device register','Normal feeder assignments · fault duty follows the selected operating case. Enter actual device markings. The common rating list starts at 15 A.')
 const n=chooser(p,bar,focus,v=>focus=v)
 if(!n){note(area,'Create equipment first.');return}
 bar.append(btn('Open equipment',()=>openRecord(n,false)),btn('Short circuit',()=>go('faults',n.id)))
 const reviewed=BifilarStudies.sequenceReviews(p)
 const duties=D.faults?.(p),db=CableSheet.registry(p)
 const rows=D.circuits(p,n)
 const summary=table(area,['Circuit','Device','Poles','Unit / class','Frame A','Rated A','Device V','IR kA','3φ duty kA','Connected A','Required A¹','Max OCPD A','Cable A','Min A','Trial A','Review'])
 const trippers=[]
 for(const rec of rows){
  const d=rec.dev
  const field=(k,label,min=.001,max=1e8)=>input(rec.label,[k,label,min,max],d[k],v=>save(()=>{
   if(k==='trip'&&rec.trip){n.rating=v;return}
   if(k==='frame'&&rec.main&&!(n.buses?.length>1)){n.frame=v;return}
   const bag=(p.devices??={})[rec.key]??={}
   bag[k]=v
  }))
  const c=rec.links.length===1?CableSheet.evaluate(db,rec.links[0],p.cables).result:null
  const ka=duties?.get(rec.bus?.id)?.total
  const z=D.protect(rec,ka,c?.cap)
  const linked=reviewed.get(rec.bus?.id)||[]
  if(linked.length){
   const attention=linked.some(v=>v.hold||d.interrupt>0&&v.value>d.interrupt)
   if(attention){z.issues.push('Resolve sequence duty');z.suggested=null}
   z.status=(attention?'HOLD · verify rating basis · ':'')+linked.map(v=>v.label).join(' / ')+' · 3φ screen · '+z.status
  }else z.status+=' · 3φ only, sequence unchecked'
  if(c?.error||c?.okA===false||c?.okV===false){
   z.status='Cable · '+(c.error||c.reason)+' · '+z.status
   z.issues.push('Review cable')
   z.suggested=null
  }
  const fuse=d.type==='Fuse'
  const tr=summary(rec.label,field('type','Device',['','Breaker','Fuse']),field('poles','Poles',['','1','2','3']),fuse?field('fuseClass','Fuse class',null):field('unit','Trip unit',['','Fixed','TM','LI','LSI','LSIG']),fuse?'—':field('frame','Frame A'),field('trip','Rated A'),field('volts','Rated V'),field('interrupt','IR kA'),num(ka,3),num(rec.amps),field('minimum','Required A'),field('max','Max OCPD A'),rec.links.length>1?'Multiple':num(c?.cap),num(z.minimum),z.suggested||'—',z.status)
  if(z.issues.length)tr.cells[tr.cells.length-1].className='flag'
  trippers.push({rec,z,field})
 }
 note(area,'¹ Enter the engineering minimum for special loads and feeders. For ordinary static loads with declared duty the screen retains at least 125% continuous or 100% other. Trial A filters by the entered maximum, cable ampacity and breaker frame. No exceptions, series ratings or coordination assumed.')
 note(area,'Main frame and trip follow Equipment when identified there. IR is the interrupting rating at the applied voltage. Bus fault current is a screening comparison only. Check actual line-side duty, X/R, listings and conductor protection independently.')
 const set=table(area,['Circuit','Manufacturer / model','Ir A','tr s','Isd A','tsd s','Ii A','Ig A','tg s','Curve / reference'])
 for(const {rec,z,field} of trippers){
  set(rec.label,field('model','Model',null),...['ir','tr','isd','tsd','ii','ig','tg'].map(k=>z.active.includes(k)?field(k,k,k.startsWith('t')?0:.001):'—'),field('curve','Curve',null))
 }
 note(area,'LSIG entries are absolute primary amperes and seconds at the documented reference point. Check the manufacturer’s time-current curve and tolerances. These are study records only.')
}
function faults(p,box){
 box.replaceChildren()
 if(hasDraft()){note(box,'Complete the highlighted load rows to refresh the study.');return}
 const net=D.route(p),results=D.faults(p,net),reviewed=BifilarStudies.sequenceReviews(p)
 const {area,bar}=panel(box,'Three-phase fault duty','Initial symmetrical RMS · 1 pu nominal voltage · active radial network · contributions combine as phasors. Use one consistent source and machine operating case.')
 bar.append(btn('Operating case',()=>{activeParent='';location.hash='distribution'}),btn('Device register',()=>go('protection',focus)))
 for(const msg of net.errors)note(area,msg,true)
 const add=table(area,['Bus section','V','Source kA','Machines kA','Total kA','X/R','SCCR kA','3φ margin kA','3φ review','Linked sequence reviews'])
 for(const b of net.all){
  const d=results.get(b.id)
  const row=add(btn(b.label,()=>openRecord(b.n,false),'textBtn'),b.n.volts||'—',num(d.supply,3),num(d.motor,3),num(d.total,3),num(d.xr),b.n.sccr||'—',d.total&&d.sccr?num(d.sccr-d.total,3):'—',d.error||d.status,(reviewed.get(b.id)||[]).map(v=>v.label).join(' / ')||'Unchecked')
  if(reviewed.get(b.id)?.some(v=>v.hold))row.cells[9].className='flag'
  if(d.status==='SCCR exceeded')row.cells[8].className='flag'
 }
 if(!net.all.length){note(area,'Create equipment first.');return}
 const src=panel(box,'Source and transformer data','Enter utility duty at the source terminals, excluding downstream motors. For generators use subtransient reactance on the machine base. Edit rated kVA, voltages and assembly SCCR under Equipment.').area
 const supply=table(src,['Incomer or transformer','Model','kVA','Fault kA','X/R','Z %','Xd″ %','Source / case'])
 const seen=new Set()
 for(const e of net.lines.filter(l=>!l.tie)){
  const {n,id,label}=e.to,k=D.kind(n)
  if(!e.source&&k!=='transformer')continue
  const shared=['utility','generator','transformer'].includes(k)
  if(shared&&seen.has(n.id))continue
  seen.add(n.id)
  const o=shared?n.spec:p.faultInputs?.[id]
  const f=(key,title,min=.001)=>input(label,[key,title,min,key==='z'?100:key==='xd'?200:1e8],o?.[key],v=>save(()=>{
   const a=shared?(n.spec??={}):((p.faultInputs??={})[id]??={});a[key]=v
  }))
  supply(btn(shared?n.tag:label,()=>openRecord(n,false),'textBtn'),shared?D.labels[k]:'Incoming',n.capacity||'—',['generator','transformer'].includes(k)?'—':f('ka','Duty kA'),f('xr','X/R',0),k==='transformer'?f('z','Z %'):'—',k==='generator'?f('xd','Xd″ %'):'—',f('caseRef','Reference',null))
 }
 const zarea=panel(box,'Feeder impedances','Enter total positive-sequence mΩ per phase referred to the sending end, including parallel effects. Bus link explicitly sets conductor impedance to zero. Transformer impedance is added separately. Fixed cable uses one linked cable row with a manually selected size at 60 Hz. Verify length, equal sharing and 75 °C resistance against the study conditions. Use manual values for alternate temperatures or geometry.').area
 const zrow=table(zarea,['Receiving section','From','State','Path','R mΩ','X mΩ','Reference','Review'])
 for(const e of net.lines.filter(l=>l.from&&l.to)){
  const z=p.impedances?.[e.id]||{},set=(k,v)=>save(()=>{const o=(p.impedances??={})[e.id]??={};o[k]=v})
  const f=(k,label,min=0)=>input(e.to.label,[k,label,min],z[k],v=>set(k,v))
  const path=select(e.to.label+' · Path',['','Bus link','Manual','Fixed cable'],z.mode,v=>save(()=>{
   const o=(p.impedances??={})[e.id]??={}
   o.mode=v
   delete o.cableId
   if(v==='Fixed cable')o.cableId=p.cables?.find(c=>c.from===e.from.n.id&&c.to===e.to.n.id)?.id||''
  }))
  const c=z.mode==='Fixed cable'?D.cableZ(p,e):null
  zrow(e.to.label,e.from.label,e.closed?'Closed':'Open',path,z.mode==='Manual'?f('r','R'):num(c?.r,4),z.mode==='Manual'?f('x','X'):num(c?.x,4),f('note','Reference',null),D.branchZ(p,e).reason||(c?c.tag+' · '+c.sets+' × '+c.size:'Entered'))
 }
 const mach=panel(box,'Machine contributions','Enter verified initial contribution at the connected bus including the branch path. Include drive behavior only with a suitable equivalent. Review lumped, X and transformer loads for embedded machines. Document every exclusion. Unresolved entries withhold the total for their electrical island.')
 const choice=chooser(p,mach.bar,focus,v=>focus=v,net.all.filter(q=>D.machines(p,q).length).map(q=>q.n).filter((n,i,a)=>a.indexOf(n)===i))
 if(choice){
  const mr=table(mach.area,['Machine','Section','Mode','Bus kA','X/R','Basis or exclusion reason','State'])
  for(const b of net.all.filter(q=>q.n===choice))for(const x of D.machines(p,b)){
   const saved=p.machines?.[x.id],moved=saved?.busId&&saved.busId!==b.id
   const z=moved?{}:saved||{}
   const f=(k,label,min=0)=>input(x.tag,[k,label,min],z[k],v=>save(()=>{const bag=p.machines??={}
    if(bag[x.id]?.busId&&bag[x.id].busId!==b.id)delete bag[x.id]
    const o=bag[x.id]??={};o.busId=b.id;o[k]=v}))
   mr(x.tag,b.label,f('mode','Machine mode',['','Running','Excluded']),z.mode==='Running'?f('ka','kA',.001):'—',z.mode==='Running'?f('xr','X/R'):'—',f('note','Basis',null),moved?'Bus changed · re-enter':results.get(b.id).unknown?.includes(x.tag)?'Review input':b.live?'See bus':'Isolated')
  }
 }else note(mach.area,'No connected machines or unclassified loads found.')
 note(mach.area,'Balanced bolted faults only. The model uses series R + jX, a common 1 MVA base and nominal transformer ratios. Partial contributions omit unresolved machines. No asymmetrical peak, ground faults, decay, arc flash, protective clearing, series ratings or compliance determination.')
}
function download(title,content,type){
 const link=el('a')
 link.href=URL.createObjectURL(new Blob([content],{type}))
 link.download=title;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
function csv(name,rows){
 const escape=v=>{
  const s=String(v??'')
  return '"'+(/^[\s]*[+@=\-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'
 }
 download(name.replace(/[^a-z0-9_.-]/gi,'_')+'.csv','\ufeff'+rows.map(r=>r.map(escape).join(',')).join('\r\n'),'text/csv')
}
function printSheet(area){
 document.body.classList.add('edPrinting')
 area.classList.add('edTarget')
 try{window.print()}finally{document.body.classList.remove('edPrinting');area.classList.remove('edTarget')}
}
function deliver(p,box){
 box.replaceChildren()
 if(hasDraft()){note(box,'Complete load edits to refresh schedules.');return}
 const options=p.nodes.filter(n=>['mcc','panel','gear'].includes(D.kind(n)))
 const {area,bar}=panel(box,'Equipment schedules','Normal assignments · select the operating load for the demand column. Protection and cable references follow the same project records.')
 bar.append(btn('Single line',()=>go('single')))
 const n=chooser(p,bar,sheetId,v=>sheetId=v,options)
 if(!n){note(area,'Create a panelboard, MCC, switchboard or switchgear first.');return}
 scenario(bar)
 bar.append(btn('Equipment',()=>openRecord(n,false)),btn('Protection',()=>go('protection',n.id)))
 const s=D.schedule(p,n,season),panelMode=s.isPanel
 const title=panelMode?'Panel schedule':D.kind(n)==='mcc'?'MCC schedule':'Feeder schedule'
 const paper=el('div',null,'edPaper')
 const head=el('div',null,'edBar')
 head.append(el('h3',title+'   /   '+n.tag),el('b',p.name))
 paper.append(head)
 const full=rec=>[rec.dev.type||'',rec.dev.trip?rec.dev.trip+' A':'',rec.dev.poles?rec.dev.poles+'P':''].filter(Boolean).join(' ')||'—'
 const cables=rec=>rec.links.map(c=>c.tag).join(', ')||'—'
 const mains=D.circuits(p,n).filter(r=>r.main).map(full).join(' / ')
 note(paper,[n.parent?'From '+n.parent:'Upstream unassigned',n.volts?n.volts+' V':'Voltage missing',(n.phases||3)+'φ',n.busAmps?'Bus '+n.busAmps+' A':'',n.sccr?'SCCR '+n.sccr+' kA':'','Main '+mains,n.room].filter(Boolean).join('   ·   '))
 const active=s.energized?.map(b=>b.bus+' via '+b.source+' · '+num(b.kw)+' kW / '+num(b.kva)+' kVA').join(' | ')
 const liveText='Active supply · '+D.cases[season]+' · '+(active||'HOLD · resolve switch case')
 note(paper,liveText,!active)
 const totals='Normal assignments · '+(season==='installed'?'':'Connected '+num(s.connected.kva)+' kVA   ·   ')+D.cases[season]+' '+num(s.selected.kw)+' kW / '+num(s.selected.kvar)+' kvar / '+num(s.selected.kva)+' kVA'
 note(paper,totals)
 const lines=[[p.name,n.tag,title,D.cases[season]],[liveText],[totals],['Normal assignments · Preliminary only',n.volts?n.volts+' V':'Voltage missing',n.parent||'Upstream unassigned','Main '+mains]]
 if(panelMode){
  const setup=el('details',null,'edConfig')
  setup.open=detail==='positions'
  setup.ontoggle=()=>{if(setup.isConnected)detail=setup.open?'positions':'overview'}
  setup.append(el('summary','Circuit positions and spares'))
  note(setup,'Enter the first position of each circuit. Multi-pole devices occupy consecutive rows on one side. Automatic positions are provisional. Balancing fills unassigned positions while keeping manual entries and circuit numbers in descriptions.')
  const config=el('div',null,'edBar')
  config.append('Positions',input(n.tag,['ways','Positions',2,240,2],n.spec?.ways,v=>save(()=>{(n.spec??={}).ways=v})))
  config.append(btn('Balance unassigned',()=>{
   const next=D.schedule(p,n,season,true)
   save(()=>{for(const r of next.items)if(r.slot&&!r.manual&&!r.hint)(n.positions??={})[r.x.id]=r.slot})
  }))
  const id=el('input'),amp=el('input'),notice=el('p')
  for(const [v,label] of [[id,'Spare position'],[amp,'Spare A']]){
   v.type='number';v.setAttribute('aria-label',label);v.placeholder=label;v.style.width='116px';config.append(v)
  }
  config.append(btn('Set spare',()=>{
   const k=+id.value
   if(!Number.isInteger(k)||k<1||k>s.count||!(+amp.value>0)||s.slots[k]?.r){notice.textContent='Enter an unused position and positive rating.';return}
   save(()=>{(n.spares??={})[k]=+amp.value})
  }))
  for(const k in n.spares)config.append(btn('Clear spare '+k,()=>save(()=>delete n.spares[k])))
  setup.append(config,notice)
  const editRow=table(setup,['Tag','First position','Poles','Source','Layout'])
  for(const r of s.items)editRow(r.label,input(r.label,['pos','Position',1,240,1],r.manual,v=>save(()=>{
   const a=n.positions??={};if(v)a[r.x.id]=v;else delete a[r.x.id]
  })),r.poles,r.manual?'Manual':r.hint?'Description':'Auto',r.slot?r.slot+' · '+r.legs.join('–'):'Unplaced')
  area.append(setup)
  const labels=['Left circuit','Device','kVA','No.','Φ','No.','kVA','Device','Right circuit']
  lines.push(labels)
  const row=table(paper,labels)
  const side=k=>{
   const cell=s.slots[k]
   if(!cell)return ['Space','','',k]
   if(cell.spare)return ['Spare',cell.trip+' A','',k]
   const {r,start,kva}=cell
   return [start?r.label+(r.x.description?' · '+r.x.description:''):'↳ '+r.label,start?full(r):'',num(kva),k]
  }
  for(let k=1;k<s.count;k+=2){
   const line=[...side(k),'ABC'[(k-1)/2%s.phases],...side(k+1).reverse()]
   row(...line);lines.push(line)
  }
  paper.classList.add('edPanel')
  const phase=s.totals.map((a,i)=>'ABC'[i]+'   '+num(a)+' kVA').join('     /     ')+'   ·   '+num(s.imbalance,1)+'% maximum deviation from average'
  note(paper,phase);lines.push([phase],['Equal VA per pole. Totals exclude spares and unplaced circuits. Verify physical panel layout.'])
  note(paper,'Planning allocation only. Equal VA per occupied pole, excluding spares and unplaced circuits. Two legs assume a split-phase panel. Verify the physical layout and unbalanced currents.')
  if(s.items.some(r=>!r.manual&&!r.hint)){note(paper,'Automatic circuit positions are provisional.',true);lines.push(['Provisional positions'])}
  for(const msg of s.problems){note(paper,msg,true);lines.push([msg])}
 }else{
  const labels=['Unit / feeder','Description','Bus','Rating','Service','Connected kVA',...season==='installed'?[]:[D.cases[season]+' kVA'],'Device','Frame A','Cable']
  const row=table(paper,labels);lines.push(labels)
  for(const r of s.items){
   const x=r.x,values=[r.label,x.description||x.kind||'',r.bus?.b.name||'Unassigned',r.load?x.kw+' '+x.unit:x.capacity?x.capacity+' kVA':x.rating?x.rating+' A':'—',x.service||'—',num(r.connected.kva),...season==='installed'?[]:[num(r.selected.kva)],full(r),r.dev.frame||'—',cables(r)]
   row(...values);lines.push(values)
  }
 }
 note(paper,'Preliminary engineering  ·  Normal feeder assignments  ·  Verify equipment ratings, phase allocation and protection.')
 area.append(paper)
 bar.append(btn('Schedule CSV',()=>csv(n.tag,lines)),btn('Print / PDF',()=>printSheet(paper)))
}
function single(p,box){
 box.replaceChildren()
 if(hasDraft()){note(box,'Complete load edits first.');return}
 const {area,bar}=panel(box,'Operating single line','Shows energized and isolated sections, outgoing feeders and active transfer paths. Select a section for a smaller drawing.')
 if(!p.nodes.length){bar.append(btn('Add equipment',()=>editNode()));return}
 scenario(bar)
 const ports=D.ports(p)
 if(!ports.some(b=>b.id===selectedBoard))selectedBoard=''
 bar.append(select('Drawing scope',[['','Full network'],...ports.map(b=>[b.id,b.label])],selectedBoard,v=>{selectedBoard=v;render()}))
 bar.append(select('Detail',['Equipment only','With loads'],filter||'Equipment only',v=>{filter=v;render()}))
 const diagram=D.oneLine(p,season,filter==='With loads',selectedBoard)
 if(diagram.errors.length){
  for(const msg of diagram.errors)note(area,msg,true)
  bar.append(btn('Review distribution',()=>go('distribution')))
  note(area,'Operating case unavailable. The editor below shows normal connections only.')
  const fallback=el('div');area.append(fallback);drawSingle(p,fallback);return
 }
 const wrap=el('div',null,'edDrawing')
 wrap.innerHTML=diagram.svg
 area.append(wrap)
 bar.append(btn('Download SVG',()=>download('single-line.svg',diagram.svg,'image/svg+xml')),btn('Print / PDF',()=>printSheet(wrap)))
 const legacy=el('details')
 legacy.append(el('summary','Edit normal connections in the original diagram'))
 legacy.ontoggle=()=>{if(legacy.open&&!legacy.dataset.ready){const slot=el('div');legacy.append(slot);drawSingle(p,slot);legacy.dataset.ready='yes'}}
 area.append(legacy)
}
return {equipment,deliver,single,faults,protection,go,distribution}
})()
