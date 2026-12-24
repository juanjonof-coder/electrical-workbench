const $=id=>document.getElementById(id), fmt=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const sample={name:'Process utilities',hv:12.47,v:480,kva:2000,limit:80,loads:[
 {tag:'P-101A',description:'Process water pump',type:'MOTOR',bus:'MCC-01',kw:250,unit:'HP',split:100,km:85,mpf:.92,eff:95,s:95,w:80},
 {tag:'P-101B',description:'Standby pump',type:'MOTOR',bus:'MCC-01',service:'S',kw:250,unit:'HP',split:100,km:85,mpf:.92,eff:95,s:100,w:100},
 {tag:'C-201',description:'Plant air compressor',type:'MOTOR',bus:'MCC-01',kw:600,unit:'HP',split:100,km:95,mpf:.91,eff:96,s:90,w:100},
 {tag:'CH-01',description:'Chilled water skid',type:'LUMPED',bus:'SWBD-01',kw:750,unit:'kVA',pf:.92,s:90,w:30},
 {tag:'HT-01',description:'Heat tracing',type:'HEATER',bus:'SWBD-01',kw:650,pf:1,s:0,w:100},
 {tag:'EX-01',description:'Workshop extract',bus:'SWBD-01',kw:140,unit:'A',pf:.9,service:'I',s:100,w:80}]}
let data={items:[sample],idx:0},prev=null,readFailed=false
let stored=null
try{stored=localStorage.getItem('eew.projects.1');data=JSON.parse(stored)||data}catch{readFailed=true}
function saveProjects(next){
 if(readFailed||stored!==localStorage.getItem('eew.projects.1'))throw Error('stale')
 const serialized=JSON.stringify(next)
 if(serialized!==stored)localStorage.setItem('eew.projects.1',serialized)
 stored=serialized
}
function syncProjectURL(){
 if(!location.search)return
 const url=new URL(location.href)
 if(!url.searchParams.has('project')||url.searchParams.get('project')===project().id)return
 url.searchParams.set('project',project().id)
 history.replaceState(null,'',url)
}
const project=()=>data.items[data.idx]
if(typeof publishedGear!=='undefined'){
 const existing=data.items.findIndex(x=>x.id===publishedGear.id)
 if(existing<0){
  if(data.items.length===1&&data.items[0]===sample)data.items=[]
  data.idx=data.items.push(publishedGear)-1
  activeParent=publishedGear.nodes[0].id
  if(!location.hash)history.replaceState(null,'','#home')
 }else if(data.idx===existing&&location.hash==='#distribution')activeParent=project().nodes.find(n=>n.buses&&!n.parent)?.id||''
}
if(location.search){
 const wanted=new URLSearchParams(location.search).get('project')
 if(wanted){
  const selected=data.items.findIndex(p=>p.id===wanted)
  if(selected<0){location.replace('hub.html?v=38#projects');throw Error('Project is not on this device')}
  data.idx=selected
 }
}
const sections={overview:'Demand',loads:'Load list',equipment:'Equipment',distribution:'Distribution',cables:'Cable sizing',protection:'Protection',faults:'Short circuit',single:'Single-line diagram',calculations:'Calculations',deliverables:'Deliverables'}
const icons=['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M3 4h18v16H3z M3 9h18 M3 14h18 M9 4v16','M9 3h6v5H9z M3 16h6v5H3z M15 16h6v5h-6z M12 8v4 M6 16v-4h12v4','M12 2v6M3 8h18M6 8v7m12-7v7M3 15h6v6H3zM15 15h6v6h-6z','M5 2h14v20H5z M8 6h8v3H8z M9 13h1 M14 13h1 M9 17h1 M14 17h1','M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6 M9 16h6']
icons.splice(2,0,'M4 3h16v18H4z M4 9h16 M4 15h16 M7 6h2 M7 12h2 M7 18h2')
icons.splice(4,0,'M3 4h6v5H3z M15 15h6v5h-6z M6 9v6a3 3 0 0 0 3 3h6 M18 15V9a3 3 0 0 0-3-3H9')
icons.splice(5,0,'M12 2L3 6V12Q4 19 12 22Q20 19 21 12V6Z M8 11L11 14L16 9','M14 2L4 14H11L10 22L20 10H13Z')
if(typeof PowerDesk!=='undefined'){sections.studies='Power studies';icons.push('M3 12h4l3-8 4 16 3-8h4')}
for(const [i,[id,title]] of Object.entries(sections).entries()){
 const a=$el('a');a.href='#'+id;a.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg>'+title
 if(['equipment','distribution'].includes(id))a.onclick=()=>{
  if(id==='equipment')activeSupply=''
  else activeParent=''
  if(page===id)render()
 }
 $('nav').append(a)
}
for(const t of ['MOTOR','HEATER','STATIC','VFD','LUMPED','XFMR','X'])$('types').append(new Option(t,t))
sections.home='Home'
if(!location.hash)history.replaceState(null,'','#home')
// Verified Loading Factors column D on the existing published example.
const sourceXIds=new Set(["0e124383-0333-4776-8fa7-da3914d64742", "2eee98f1-8d86-4057-9dd7-b2c7d0080b43", "47d29093-137d-400e-bf6b-d84ba9372fb7", "9910dba8-389f-40e7-8e23-86ee520058bc", "7493d34b-9caa-45fa-b338-560638f44646", "58bc9a6a-e8c5-4efd-9f37-9fa9ae89f121", "6ba510c9-94e1-4e4b-a843-c1ee5d0ff683", "35184d40-3a09-4960-a623-9313e4b55e60", "d6d88367-a9a3-4f53-8380-1d578f5a4037", "3017cdb4-ba21-4153-9b79-3289fd415ea4", "3dfd150e-bbfd-4474-9de2-d4110f9d3760", "3e26ee99-fb27-4195-9c7e-3c9684b2d4d1", "c11fbb3b-54f5-4284-8d87-a97161d00c65"])
for(const p of data.items){
 if(p.id==='69c30c64-9772-4bb5-a1ba-4bd753a81da6'&&!p.appliedSourceX){
  function migrate(x){
   if(x&&sourceXIds.has(x.id)&&x.type==='STATIC'&&!Number(x.split)&&Number(x.necFactor)===1)x.type='X'
  }
  p.loads.forEach(migrate)
  p.pending?.forEach(migrate)
  for(const d of data.drafts?.[p.id]||[]){migrate(d.base);migrate(d.raw)}
  p.appliedSourceX=true
 }
 setup(p);identify(p);p.factors??={...serviceDefaults}
 for(const x of p.loads){if(!('voltage' in x))x.voltage=p.v;x.pf??=1}
}
const names={installed:'Connected',c:'Operating base',w:'Winter',s:'Summer',wp:'Peak winter',sp:'Peak summer'}
let page,failed=false
function write(){
 if(readFailed){failed=true;$('storage').textContent='Browser data unavailable · Session only';return}
 try{saveProjects(data);syncProjectURL();failed=false;$('storage').textContent=hasDraft()?'Draft saved locally':'Saved locally'}
 catch(err){failed=true;$('storage').textContent=err.message==='stale'?'Other tab changed projects · Reload to resume':'Storage full · Unsaved'}
 $('storage').className=failed?'bad':''
 $('undo').disabled=!prev
}
window.addEventListener('beforeunload',e=>{if(failed){e.preventDefault();e.returnValue=''}})
function hasDraft(){return !!project().pending?.length}
function persist(){setup(project());identify(project());write();render()}
function change(fn){prev=structuredClone(data);fn();$('find').value='';persist()}
$('undo').onclick=()=>{if(prev){data=prev;prev=null;persist()}}
$('projects').onchange=e=>{
 const v=e.target.value
 if(v==='library'){e.target.value=data.idx;location.href='hub.html?v=38#projects';return}
 data.idx=Number(v);prev=null;focusTag='';$('find').value=$('busFilter').value='';persist()
}
const settings=[['name','Project name'],['brief','Description'],['v','Default load voltage (V)',1,100000],['kva','Capacity (kVA)',1,1e7],['limit','Design limit (%)',1,100],['growth','Growth contingency (%)',0,1000],['spare','Spare allowance (%)',0,1000],['C','Continuous (C)',0,1],['I','Intermittent (I)',0,1],['S','Standby (S)',0,1],['WR','Welding (WR)',0,1]]
function edit(kind,i){
 if(kind==='load'){
  $('find').value=$('busFilter').value='';location.hash='loads'
  setTimeout(()=>{render();expandLine(i)},0);return
 }
 const fresh=kind==='new',p=project(),base=fresh?serviceDefaults:{...p,...p.factors}
 $('title').textContent=fresh?'New project':'Project settings';$('fields').replaceChildren()
 for(const [key,title,min,max] of fresh?settings.slice(0,2):settings){
  const label=$el('label',title),el=$el('input')
  el.name=key;el.value=base[key]??(['growth','spare'].includes(key)?0:'')
  if(min!=null)Object.assign(el,{type:'number',step:'any',min,max})
  el.required=key==='name'||key in serviceDefaults
  label.append(el);$('fields').append(label)
 }
 $('form').elements.sheetBasis.closest('label').hidden=fresh
 $('form').elements.sheetBasis.disabled=fresh
 $('form').querySelector('p').hidden=fresh
 $('form').elements.sheetBasis.value=!fresh&&p.factors._workbook?'workbook':''
 $('form').onsubmit=e=>{
  e.preventDefault()
  const obj=fresh?{v:null,kva:null,limit:null,growth:0,spare:0,factors:{...serviceDefaults}}:{factors:{}}
  for(const [k,v] of new FormData(e.target)){
   if(k==='sheetBasis'){if(v==='workbook')obj.factors._workbook=true}
   else if(k in serviceDefaults)obj.factors[k]=Number(v)
   else obj[k]=['name','brief'].includes(k)?v.trim():v===''?null:Number(v)
  }
  if(!fresh&&p.factors._currents)obj.factors._currents=p.factors._currents
  if(!obj.name||data.items.some(x=>(fresh||x!==p)&&x.name.toLowerCase()===obj.name.toLowerCase()))return alert('Use a unique project name.')
  $('editor').close()
  change(()=>{if(fresh){data.idx=data.items.push({...obj,loads:[]})-1;location.hash='loads'}else Object.assign(p,obj)})
 }
 $('editor').showModal()
}
$('criteria').onclick=()=>edit('criteria')
$('cancel').onclick=()=>$('editor').close()
$('closeNode').onclick=()=>$('component').close()
$('exClose').onclick=()=>$('explain').close()
function explain(title,lines){
 $('exTitle').textContent=title;$('exBody').replaceChildren(...lines.map(x=>$el('p',x)));$('explain').showModal()
}
function results(p,rows=p.loads){
 const a=scenarios(p,rows),extra=Number(p.growth||0),spare=Number(p.spare||0)
 const roots=p.nodes.filter(n=>!n.parent)
 const top=roots.length===1&&p.loads.length&&rows===p.loads&&p.loads.every(x=>x.bus)?equipmentStudy(p,roots[0]):null
 if(top?.adjusted&&top.study.rows.length===p.loads.length){
  for(const z of top.results)a.totals[z.key]=z
  a.peak=top.operating.key;a.design=top.adjusted.kva;a.final=top.adjusted;a.basis=top.basis
  return {a,text:[roots[0].tag+' · '+top.basis+' · '+fmt(a.design)+' kVA',top.scalar?'Apparent power sums the individual bus kVA.':'Apparent power combines real and reactive power before allowances.',...top.issues]}
 }
 const text=['Operating demand uses electrical input × service multiplier × seasonal factor × duty. Peak cases replace positive duty with 1. Zero duty stays off.',
 'Each case sums kW and kvar separately. Combined PF = total kW ÷ total kVA. Apparent power = √((ΣkW)² + (Σkvar)²).',
 names[a.peak]+' governs at '+fmt(a.totals[a.peak].kva)+' kVA. With '+extra+'% growth and '+spare+'% spare, demand is '+fmt(a.design)+' kVA.']
 return {a,text}
}
function designPower(a){
 if(a.final)return a.final
 const z=a.totals[a.peak],f=z.kva?a.design/z.kva:0
 return power(z.kw*f,z.kvar*f)
}
function summary(){
 const p=project(),box=$('summary')
 box.hidden=page!=='overview';box.replaceChildren()
 const incomplete=hasDraft()
 $('warning').hidden=!incomplete
 $('warning').textContent='Incomplete edits saved separately. Project totals are paused until the highlighted rows are complete.'
 if(box.hidden)return
 const {a,text}=results(p)
 for(const k of ['installed','s','w','design']){
  const z=k==='design'?designPower(a):a.totals[k]
  const title=k==='design'?'Design demand':names[k]
  const b=btn('',()=>explain(title,[primaryPower(z)+' · '+secondaryPower(z),a.basis?'PF = kW / reported kVA':powerExplanation(z),...text]))
  b.disabled=incomplete||!p.loads.length
  b.append($el('small',title),$el('b',b.disabled?'—':primaryPower(z)),$el('span',b.disabled?(incomplete?'Pending inputs':'Awaiting loads'):secondaryPower(z)))
  if(k==='design'&&!b.disabled)b.append($el('small',a.basis||names[a.peak]+(p.growth||p.spare?' + allowances':'')))
  box.append(b)
 }
}
function tableFor(head,rows){
 const wrap=$el('div',null,'scroll'),table=$el('table'),h=table.createTHead().insertRow()
 head.forEach(t=>h.append($el('th',t)))
 const body=table.createTBody()
 for(const row of rows){const tr=body.insertRow();for(const v of row)tr.insertCell().textContent=v}
 wrap.append(table);return wrap
}
function buildResults(box,report=false){
 const p=project(),{a,text}=results(p)
 box.replaceChildren()
 if(hasDraft()||!p.loads.length){box.append($el('p','Complete the load list to view the project results.'));return}
 const panel=title=>{const div=$el('div',null,'panel');div.append($el('h2',title));box.append(div);return div}
 const first=panel(report?p.name+' · Load report':'Project demand')
 first.append(tableFor(['Case','kW','kvar','kVA','PF'],Object.entries(a.totals).map(([k,z])=>[names[k],fmt(z.kw),fmt(z.kvar),fmt(z.kva),pfText(z)])))
 text.forEach(t=>first.append($el('p',t)))
 first.append($el('p','Service multipliers · '+Object.entries(p.factors).filter(([k])=>k in serviceDefaults).map(([k,v])=>k+' × '+v).join('   /   ')))
 if(p.kva)first.append($el('p','Capacity '+fmt(p.kva)+' kVA · Nameplate spare '+fmt(p.kva-a.design)+' kVA'+(p.limit?' · Design margin '+fmt(p.kva*p.limit/100-a.design)+' kVA':'')))
 const second=panel('Supply checks')
 second.append($el('p','2026 NEC · preliminary feeder current check · 430.24. This does not establish conductor or protection ratings. Confirm the adopted edition, local amendments and motor classification. Each primary load is counted once. The separate current check uses entered motor FLC and nonmotor duty on one voltage and phase basis. Manual project factors affect the estimate only.'))
 if(p.loads.some(x=>!x.bus))second.append($el('p','Unassigned loads are excluded from supply checks.','bad'))
 for(const n of p.nodes){
  const study=equipmentStudy(p,n)
  if(!study.study.rows.length)continue
  const rows=study.study.rows.map(x=>loadRow(x,p.v))
  second.append($el('h3',n.tag+' · '+fmt(study.adjusted.kva)+' kVA · '+(study.valid?fmt(study.adjusted.amps)+' A':'current pending')+' · '+study.basis))
  if(!study.valid){
   second.append($el('p',study.issues.join(' / '),'bad'))
   continue
  }
  for(const message of study.issues)second.append($el('p',message,'bad'))
  const f=feederCheck(rows,n,p.factors)
  if(p.nodes.some(x=>x.parent&&ancestors(p.nodes,x.tag).includes(n.tag)&&/transformer|xfmr|ups|ats/i.test(x.kind||'')))f.errors.push('Transformer, UPS or alternate supply path requires separate review')
  if(study.sizing){
  const note=estimateNote(study,false)
  second.append($el('p','Project NEC estimate · '+fmt(study.sizing.kva)+' kVA · '+fmt(study.sizing.amps)+' A from kVA'),note)
  }
  const detail=f.errors.length?'':'Entered FLC check · Motor sum '+fmt(f.sum)+' A + 25% of '+(f.largest?f.largest.tag+' ('+fmt(f.largest.flc)+' A)':'0 A')+' + weighted static '+fmt(f.other)+' A = '+fmt(f.amps)+' A'
  const more=$el('details')
  more.append($el('summary','Calculation basis'),$el('p','Governing case · '+study.basis+' · '+fmt(study.governing.kva)+' kVA before allowances'),$el('p',study.parent?'Each bus includes each assigned feeder and direct load once per season.':'The highest current across four seasons and the worksheet estimate governs.'),$el('p','Current = kVA × 1000 / '+n.volts+' V / '+(n.phases===1?'1':study.match?'1.732':'√3')+'.'))
  second.append(more)
  const check=$el('details')
  if(f.errors.length){
   const groups=new Map(),tags=new Set(rows.map(r=>r.tag))
   for(const message of f.errors){
    const cut=message.indexOf(' · '),tag=message.slice(0,cut)
    const local=cut>0&&tags.has(tag),reason=local?message.slice(cut+3):message
    if(!groups.has(reason))groups.set(reason,[])
    if(local)groups.get(reason).push(tag)
   }
   check.append($el('summary','Current check pending · '+groups.size+' review '+(groups.size===1?'category':'categories')))
   for(const [reason,items] of groups){
    if(!items.length){check.append($el('p',reason));continue}
    const group=$el('details')
    group.append($el('summary',reason+' · '+items.length+' loads'),$el('p',items.join(', ')))
    check.append(group)
   }
  }else check.append($el('summary','Entered FLC check · '+fmt(f.amps)+' A'),$el('p',detail))
  second.append(check)
  if(!f.errors.length&&study.adjusted.amps+1e-6<f.amps)second.append($el('p','Feeder current check exceeds schedule demand. Review before sizing.','bad'))
 }
 second.append($el('p','Standby motors are excluded by project assumption. Verify interlocks, simultaneous operating cases, motor data and applicable code before sizing.'))
 if(report&&p.nodes.length)panel('Distribution · including downstream loads').append(studyTable(p,true))
 if(report)panel('Load schedule').append(tableFor(['Tag','Supply','Rating','Case','kW','kvar','kVA','PF','A'],p.loads.flatMap(x=>{
  const r=loadRow(x,p.v),z=rowPower(r,p.factors)
  return ['installed','s','w'].map(k=>[r.tag+' · '+r.description,r.bus||'—',r.kw+' '+r.unit,names[k],fmt(z[k].kw),fmt(z[k].kvar),fmt(z[k].kva),pfText(z[k]),z[k].amps==null?'—':fmt(z[k].amps)])
 })))
}
function render(){
 const p=project()
 page=Object.hasOwn(sections,location.hash.slice(1))?location.hash.slice(1):'loads'
 $('projects').replaceChildren(...data.items.map((x,i)=>new Option(x.name,i,false,i===data.idx)),new Option('All projects…','library'))
 $('crumb').textContent=(page==='loads'?'Project':p.name)+'    /    '+sections[page]
 $('heading').textContent=sections[page]
 $('byline').textContent=p.demoVersion===24?'Archived synthetic example':page==='loads'?'Select loads to assign a supply. Amber highlights default power factor or efficiency values to verify.':p.name
 for(const a of $('nav').children)a.classList.toggle('active',a.hash===location.hash)
 for(const k in sections)$(k).hidden=k!==page
 $('actions').hidden=page!=='loads'
 $('heading').closest('.intro').hidden=page==='equipment'&&!!p.nodes.length&&!hasDraft()
 if(page==='equipment')$('crumb').textContent='Project / Equipment schedules'
 $('nodeTags').replaceChildren(...p.nodes.map(x=>new Option(x.tag,x.tag)))
 $('undo').disabled=!prev
 summary()
 if(page==='loads')renderRows()
 if(page==='cables'){
  $('byline').textContent='Three-phase AC · 60 Hz · Up to 600 V · Preliminary sizing'
  CableSheet.render(p)
 }
 if(page==='protection')Desk.protection(p,$('protection'))
 if(page==='studies')PowerDesk.mount($('studies'),p)
 if(page==='faults')Desk.faults(p,$('faults'))
 if(page==='single')Desk.single(p,$('single'))
 if(page==='distribution'||page==='equipment'){
  $(page).append($('network'))
  if(hasDraft())$('network').textContent='Complete your load list edits before changing connections.'
  else drawNetwork(p)
 }
 if(page==='home'){
  $('heading').textContent=p.name
  $('byline').textContent=p.brief||'Project workspace'
  const home=$('home'),head=$el('div',null,'row')
  head.append($el('h2','Project workspace'),btn('＋ New project',()=>edit('new')))
  home.replaceChildren(head)
  const unassigned=p.loads.filter(x=>!x.bus).length
  for(const [key,description] of [
   ['loads',p.loads.length+' loads · '+unassigned+' unassigned'],
   ['equipment',p.nodes.length+' equipment items · Review schedules and connect loads'],
   ['distribution','Manage upstream equipment and bus sections'],
   ['cables',(p.cables?.length||0)+' cables · Size a cable or select equipment'],
   ['protection','Breakers, fuses, trip settings and rating checks'],
   ['faults','Three-phase fault duty by bus section'],
   ['single','Trace equipment connections'],
   ['overview','Review demand and seasonal totals'],
   ['calculations','Inspect calculation details'],
   ['deliverables','Panel and MCC schedules, reports and revisions']]){
   const link=$el('a');link.href='#'+key
   link.append($el('strong',sections[key]),$el('span',description),$el('span','→'))
   home.append(link)
  }
 }
 if(page==='overview'){
  $('projectOverview').replaceChildren($el('h2',p.name),$el('p',p.brief||'No description'),$el('p',p.loads.length+' loads · '+p.nodes.length+' equipment items · '+p.loads.filter(x=>!x.bus).length+' unassigned'),btn('Project settings',()=>edit('criteria')))
  if(p.comparison?.groups){
   const old=$el('details');old.append($el('summary','Previous study settings · reference only'))
   for(const [id,g] of Object.entries(p.comparison.groups)){
    const label=p.nodes.find(x=>x.id===id)?.tag||'Unassigned or removed supply'
    old.append($el('p',label+' · Growth '+g.growth+'% · Spare '+g.spare+'% · Standby '+(g.standby?'on':'off')+' · Comparison current '+(g.trip||'—')+' A'))
   }
   $('projectOverview').append(old)
  }
  $('balances').replaceChildren($el('h2','Direct loads by supply · mixed supplies show seasonal loads only'))
  if(!hasDraft())$('balances').append(tableFor(['Supply','Loads','kW','kvar','kVA','PF'],[...new Set(p.loads.map(x=>x.bus))].map(bus=>{const rows=p.loads.filter(x=>x.bus===bus);const n=p.nodes.find(n=>n.tag===bus);const z=n&&!hasFeeders(p,n)?equipmentStudy(p,n).study.z:designPower(scenarios({...p,growth:0,spare:0},rows));return [bus||'Unassigned',rows.length,fmt(z.kw),fmt(z.kvar),fmt(z.kva),pfText(z)]})))
 }
 if(page==='calculations')buildResults($('analysis'))
 if(page==='deliverables'){
  Desk.deliver(p,$('edSchedules'))
  $('report').disabled=!p.loads.length||hasDraft();$('checkpoint').disabled=$('historyButton').disabled=hasDraft();buildResults($('printReport'),true)
 }
}
$('report').onclick=()=>window.print()
window.onhashchange=()=>{render();window.scrollTo(0,0)}
write();render()
$('add').onclick=()=>newLoadRow()
function newLoadRow(source){
 prev=structuredClone(data);$('busFilter').value=$('find').value=''
 if(!grid.length)$('rows').replaceChildren()
 const raw=freshRow()
 if(source){raw.bus=source.tag;raw.voltage=source.volts||raw.voltage;raw.phase=source.phases||raw.phase}
 const line=makeLine(raw);updateFilters();filterRows();validateGrid(true)
 $('sheet').scrollLeft=0;line.cells.tag.focus()
}
$('export').onclick=exportCSV
$('find').oninput=filterRows;$('busFilter').onchange=filterRows



