// One schedule per primary supply. Only references to master rows are persisted.
function hasMainTrip(p,n){
 // Older workbook studies imported Trip A as rating, alongside frame and bus.
 return n.ratingRole?n.ratingRole==='trip':!!(p.factors._workbook&&n.frame&&n.busAmps&&n.rating&&/MCC|motor control cent/i.test(n.kind||''))
}
function utilization(amps,rating){
 if(amps==null||!(rating>0))return null
 const used=100*amps/rating
 return {used,free:100-used,remaining:rating-amps}
}
function equipmentStudy(p,n,direct=false){
 const loads=p.loads.filter(x=>x.bus===n.tag).map(x=>loadRow(x,p.v))
 const match=!!p.factors._workbook
 const phases=Number(n.phases||3),v=Number(n.volts)||null
 const divisor=phases===3&&match?1.732:Math.sqrt(phases)
 const limit=Number(n.rating)||(n.capacity&&v?n.capacity*1000/(v*divisor):null)
 const trip=hasMainTrip(p,n)&&+n.rating>0?+n.rating:null
 const issues=[]
 if(/transformer|xfmr|ups|ats/i.test(n.kind||''))issues.push('Primary path only · verify losses, alternate feeds and equipment limits separately.')
 if(!v)issues.push('Set output voltage to calculate current.')
 if(!limit&&!n.busAmps&&!showFeeders(p,n))issues.push(isMcc(n)?'Enter the bus rating to calculate bus loading.':'Set a current limit or capacity to calculate loading.')
 const study=studyNode(direct?{...p,loads:p.loads.filter(x=>x.bus===n.tag)}:p,n)
 const downstream=p.nodes.filter(x=>x.parent===n.tag)
 const valid=v>0&&!study.warnings.length
 if(study.warnings.length)issues.push(...study.warnings,'Current and loading are withheld until the supply path is valid.')
 const parent=!direct&&(downstream.length>0||n.buses?.length>1)
 const all=loads
 const scoped=necStudy(all,p.factors,n)
 const factors=new Map(all.map((x,i)=>[x.tag,scoped.values[i]]))
 const rows=loads.map(x=>({x,...rowPower(x,p.factors),nec:factors.get(x.tag)}))
 const cases=[['s','Summer'],['sp','Peak summer'],['w','Winter'],['wp','Peak winter'],['nec','NEC estimate']]
 function totals(kw,kvar,kva=Math.hypot(kw,kvar)){
  const amps=valid?kva*1000/v/divisor:null
  const pct=amps!=null&&limit?amps/limit*100:null
  return {kw,kvar,kva,amps,pct,busUse:utilization(amps,n.busAmps),tripUse:utilization(amps,trip),spare:pct==null?null:100-pct}
 }
 // Aggregate real and reactive power within each season before choosing the peak.
 const results=cases.slice(0,4).map(([key,label])=>{
  const t=study.a.totals[key]
  return {key,label,...totals(t.kw,t.kvar)}
 })
 const groups=parent&&n.buses?.length?feederGroups(p,n,{match,valid,results}):null
 const scalar=!!(match&&groups?.length>1)
 if(groups)results.forEach((z,i)=>{
  const sum=k=>groups.reduce((s,g)=>s+g.values[i][k],0)
  Object.assign(z,totals(sum('kw'),sum('kvar'),scalar?sum('kva'):undefined))
  for(const g of groups)if(i===0)for(const item of g.items)if(item.source)issues.push(item.source+' uses peak winter kvar for '+item.item.tag+' · workbook reference')
 })
 const operating=study.rows.length?results.reduce((a,b)=>b.kva>a.kva?b:a):null
 const estimate=scoped.groups[0]
 const localEstimate=estimate?totals(estimate.total.kw,estimate.total.kvar):null
 const sizing=parent?null:localEstimate
 const governing=sizing&&operating&&sizing.kva>operating.kva?sizing:operating
 const {growth,spare}=localAllowances(p,n)
 const f=(1+growth/100)*(1+spare/100)
 const adjusted=governing?totals(governing.kw*f,governing.kvar*f,governing.kva*f):null
 const basis=(governing&&governing===sizing?'NEC estimate':operating?.label||'No loads')+(scalar?' · sum of bus kVA':'')+' · '+growth+'% growth · '+spare+'% spare'
 const limitA=Math.min(...[n.rating,n.buses?.length>1?null:n.busAmps].filter(x=>x>0))
 const kvaLimit=Math.min(n.capacity>0?+n.capacity:Infinity,valid?limitA*v*divisor/1000:Infinity)
 study.limit=Number.isFinite(kvaLimit)?kvaLimit:0
 study.z=adjusted||totals(0,0)
 study.spare=valid&&study.limit?study.limit-study.z.kva:null
 if(adjusted&&valid){
  if(study.spare<0)issues.push('Design exceeds equipment limit by '+(-study.spare).toFixed(2)+' kVA')
  for(const g of groups||[])if(g.rating>0&&g.peak*f>g.rating)issues.push(g.name+' exceeds rating with allowances')
 }
 const gap=trip&&sizing?.amps!=null?trip-sizing.amps:null
 if(trip&&n.frame&&trip>+n.frame)issues.push('Entered trip exceeds breaker frame. Check equipment data.')
 if(trip&&n.busAmps&&trip>+n.busAmps)issues.push('Entered trip exceeds bus rating. Check equipment data.')
 return {rows,results,sizing,localEstimate,parent,groups,scalar,basis,governing,study,adjusted,issues,limit,match,trip,operating,gap,valid,volts:v,factors,estimate,partial:!!downstream.length}
}
if(typeof module!=='undefined'){
 var {isMcc,showFeeders}=require('./network.js')
 var {feederGroups}=require("./feeders.js"),{studyNode,localAllowances}=require('./topology.js'),{loadRow,rowPower}=require('./engine.js'),{necStudy,suggestedFLC}=require('./nec.js')
 module.exports={equipmentStudy,utilization}
}
let activeSupply='',activeParent=''
function openRecord(n,parent=page!=='equipment'&&!!n.buses){
 const target=parent?'distribution':'equipment'
 if(parent)activeParent=n.id
 else if(showFeeders(project(),n)){activeParent=n.id;activeSupply=""}
 else {
  activeSupply=n.id
  activeParent=project().nodes.find(x=>x.tag===n.parent)?.id||''
 }
 if(page===target){drawNetwork(project());window.scrollTo(0,0)}
 else location.hash=target
}
function schedulePanel(p,box){
 const distributionView=page==='distribution'
 const items=p.nodes.filter(x=>distributionView?x.buses:true)
 const n=items.find(x=>x.id===(distributionView?activeParent:activeSupply))
 if(!n)return false
 if(!distributionView&&showFeeders(p,n)){activeParent=n.id;activeSupply='';return false}
 const a=equipmentStudy(p,n,!distributionView)
 if(distributionView){
  const header=$el('div',null,'row'),picker=$el('select')
  picker.setAttribute('aria-label','Parent equipment')
  for(const item of items)picker.add(new Option(item.tag,item.id,false,item===n))
  picker.onchange=()=>openRecord(items.find(x=>x.id===picker.value),true)
  header.append(btn('‹ All parents',()=>{activeParent='';drawNetwork(p)},'textBtn'),'Parent equipment',picker,btn('Equipment settings',()=>editNode(n)))
  box.replaceChildren(header)
 }else equipmentHeader(p,box,n)
 const workbookMcc=!distributionView&&(isMcc(n)||/^(panelboard|pdp)$/i.test(n.kind)||a.match&&!n.buses)
 const val=(x,d=2)=>x==null?"—":x.toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d})
 if(!workbookMcc){
 const meta=[n.kind,n.area,n.frequency?n.frequency+' Hz':'',n.sccr?n.sccr+' kA SCCR':'',n.parent?'From '+n.parent:'',n.volts?n.volts+' V':'',(n.phases||3)+'φ',n.buses?.length>1?n.buses.length+' bus sections':n.busAmps?'Bus '+n.busAmps+' A':'',n.frame?'Frame '+n.frame+' A':'',n.rating?(a.trip?'Main trip ':'Limit ')+n.rating+' A':n.capacity?n.capacity+' kVA':'Unrated']
 box.append($el('h2',n.tag+' · '+(distributionView?connectionCount(p.nodes.filter(c=>c.parent===n.tag).length,a.rows.length):a.rows.length+' direct loads')),$el('p',meta.filter(Boolean).join('  ·  ')))
 if(n.notes&&!a.match)box.append($el('p',n.notes))

 }
 if(distributionView&&n.parent){
  const parent=p.nodes.find(c=>c.tag===n.parent)
  if(parent)box.append(btn('↑ '+parent.tag,()=>openRecord(parent,distributionView),'textBtn'))
 }
 if(distributionView){
  distributionSheet(p,n,a,box)
 }else{
 if(workbookMcc){mccSheet(p,n,a,box);return true}
 const wrap=$el('div',null,'scroll scheduleRows'),table=$el('table'),head=table.createTHead().insertRow()
 for(const title of ['Load tag','Description','Rating','Service','Ph','V','PF','Eff.','Summer factors','Summer','Peak summer','Winter factors','Winter','Peak winter','Factor','Adj.','NEC kW','NEC kvar','NEC A',''])head.append($el('th',title))
 const body=table.createTBody()
 for(const r of a.rows){
  const x=r.x,tr=body.insertRow()
  tr.insertCell().append(btn(x.tag,()=>edit('load',p.loads.findIndex(y=>y.id===x.id)),'textBtn'))
  for(const t of [x.description,x.kw+' '+x.unit,x.service,x.phase,x.voltage||'—',pfText(r.installed),x.split?Number(Number(x.eff).toFixed(5))+'%':'—'])tr.insertCell().textContent=t
  for(const key of ['s','sp','w','wp']){
   if(key==='s'||key==='w')tr.insertCell().append($el('b',String(x[key]/100)),$el('small','Duty '+x[key+'u']))
   tr.insertCell().append($el('b',fmt(r[key].kw)+' kW'),$el('small',fmt(r[key].kvar)+' kvar'))
  }
  tr.insertCell().append(factorDisplay(x,r.nec))
  for(const t of [val(r.nec.adj),fmt(r.nec.kw),fmt(r.nec.kvar),val(a.valid?r.nec.amps:null,1)])tr.insertCell().textContent=t
  tr.insertCell().append(btn('Unassign',()=>change(()=>{p.loads.find(y=>y.id===x.id).bus=''}),'textBtn'))
 }
 wrap.append(table)
 if(!a.rows.length&&a.partial)box.append($el('p','No direct loads. Open the distribution sheet to see downstream feeders and totals.'))
 else if(!a.rows.length)box.append($el('p','Use Add Load to connect a load or downstream equipment.'))
 else box.append(wrap)
 }
 for(const warning of a.issues)box.append($el('p',warning,'bad'))
 if(a.operating){
  box.append(estimateNote(a))
  const cases=[...a.results,a.adjusted,a.sizing]
  const percent=v=>v==null?'—':val(v,1)+'%'
  const lines=[['Real power · kW',t=>fmt(t.kw)],['Reactive · kvar',t=>fmt(t.kvar)],['Apparent · kVA',t=>fmt(t.kva)],['Power factor',t=>percent(t.kva?100*t.kw/t.kva:null)],['Current · A',t=>val(t.amps,1)]]
  function addPair(label,rating,key){
   const suffix=rating?' · '+Number(rating).toLocaleString('en-US')+' A':''
   lines.push([label+' loading'+suffix,t=>percent(t[key]?.used),key],[label+' spare',t=>percent(t[key]?.free),key])
  }
  if(!n.buses||n.buses.length===1)addPair('Bus',n.busAmps,'busUse')

  if(n.capacity&&a.valid){
   lines.push(['Capacity loading · '+n.capacity+' kVA',t=>percent(100*t.kva/n.capacity)],['Capacity spare',t=>percent(100-100*t.kva/n.capacity)])
  }else if(!a.trip&&a.limit){
   lines.push(['Limit loading',t=>percent(t.pct)],['Limit spare',t=>percent(t.spare)])
  }
  const summary=tableFor(['Parameter',...a.results.map(t=>t.label),'Governing + allowances','NEC estimate'],lines.map(([label,fn])=>[label,...cases.map(t=>t?fn(t):'—')]))
  summary.classList.add('caseTable')
  const ix=a.governing===a.sizing?cases.length:a.results.indexOf(a.operating)+1
  for(const row of summary.querySelectorAll('tr'))row.cells[ix].classList.add('governing')
  summary.querySelectorAll('tbody tr').forEach((tr,i)=>{
   const key=lines[i][2]
   if(key)cases.forEach((t,j)=>{if(t?.[key]?.remaining<0)tr.cells[j+1].classList.add('overLimit')})
  })
  const amps=t=>t==null?'—':val(t,1)+' A'
  const metrics=$el('div',null,'protectionStats')
  function metric(title,value,detail){
   const cell=$el('div')
   cell.append($el('small',title),$el('b',value),$el('span',detail));metrics.append(cell)
   return cell
  }
  box.append($el('h3',distributionView?'Combined demand':'Direct demand · '+a.study.rows.length+' loads'),summary)
  if(distributionView){
   box.append($el('p','Design demand uses the highest combined seasonal kVA. Growth and spare apply once at this equipment.'))
   return true
  }
  if(!n.parent&&!n.buses)allowanceForm(p,n,box)
  box.append($el('h3','Electrical sizing'))
  if(a.sizing){
   metric('NEC load estimate',fmt(a.sizing.kva)+' kVA',fmt(a.sizing.kw)+' kW · '+fmt(a.sizing.kvar)+' kvar')
   metric('NEC current',amps(a.sizing.amps),'Before project allowances')
   metric('Bus rating',n.buses?.length>1?n.buses.length+' bus sections':amps(n.busAmps||null),'Equipment rating')
   const main=metric('Main breaker trip',amps(a.trip),a.gap==null?(a.trip?'Check voltage and phase':'Set in Equipment settings'):amps(Math.abs(a.gap))+(a.gap<0?' above trip':' below trip'))
   if(a.gap<0)main.classList.add('exceeded')
   box.append(metrics,$el('p','The NEC estimate does not select or verify the breaker setting. Review feeder and protection requirements separately.'))
  }else box.append($el('p','Upstream feeder review required. Downstream NEC estimates are not summed.'))
 }
 if(!distributionView)box.append($el('p',(a.match?'Workbook comparison · 0.746 kW/HP and 1.732 for three-phase totals.':'Standard · 0.74569987 kW/HP and √3 for three-phase totals.')+' NEC values are preliminary. Verify applicable drive input currents separately.'))
 return true
}



function equipmentHeader(p,box,n){
 const bar=$el('div',null,'scheduleBar'),label=$el('label','Direct feeders from'),picker=$el('select')
 picker.setAttribute('aria-label','Direct feeders from')
 for(const item of p.nodes)picker.add(new Option(item.tag,item.id,false,item===n))
 picker.onchange=()=>openRecord(p.nodes.find(item=>item.id===picker.value),false)
 label.append(picker)
 const actions=$el('div',null,'scheduleActions')
 actions.append(btn('Cable sizing',()=>CableSheet.open(n)),btn('＋ Add equipment',()=>editNode()),btn('Settings',()=>editNode(n)),btn('＋ Add Load',()=>loadMenu(p,n),'connectLoad'))
 bar.append(label,actions)
 box.replaceChildren(bar)
 const upstream=p.nodes.find(item=>item.tag===n.parent)
 const supply=$el('div',null,'supplyLine')
 if(upstream){
  supply.append($el('span','Supplied by'),btn(upstream.tag,()=>openRecord(upstream,false)))
  const bus=upstream.buses?.find(b=>b.id===upstream.sections?.[n.id])
  if(bus&&(!isMcc(n)||upstream.buses.length>1))supply.append($el('span',bus.name,'busName'))
 }else supply.append($el('span','No upstream supply assigned'))
 supply.append(btn(upstream?'Manage supply':'＋ Add supply',()=>supplyMenu(p,n,upstream),'supplyAction'))
 box.append(supply)
 if(typeof Desk!=='undefined')Desk.equipment(p,n,box)
}
function supplyMenu(p,n,old){
 const dlg=$el('dialog',null,'loadMenu'),top=$el('div',null,'row')
 const close=btn('×',()=>dlg.close());close.setAttribute('aria-label','Close')
 top.append($el('h2','Upstream supply'),close)
 dlg.append(top,$el('p','Feeds '+n.tag))
 const create=btn('',()=>{dlg.close();editNode(null,[],true,null,null,n)},'loadOption')
 create.append($el('strong','Create upstream equipment'),$el('span',old?'Between '+old.tag+' and '+n.tag:'New source for '+n.tag))

 const candidates=p.nodes.filter(x=>!ancestors(p.nodes,x.tag).includes(n.tag))
 if(candidates.length){
  const form=$el('form'),label=$el('label','Existing supply'),pick=$el('select'),bus=$el('select'),section=$el('label','Bus section'),msg=$el('small',null,'bad')
  pick.required=true;pick.add(new Option('Choose equipment…',''))
  for(const x of candidates)pick.add(new Option(x.tag,x.id,false,x===old))
  const source=()=>candidates.find(x=>x.id===pick.value)
  function refresh(){
   const x=source(),buses=x?.buses||[]
   bus.replaceChildren();section.hidden=!buses.length;bus.required=!!buses.length
   if(buses.length>1)bus.add(new Option('Choose bus…',''))
   for(const b of buses)bus.add(new Option(b.name,b.id,false,b.id===x.sections?.[n.id]))
   msg.textContent=''
  }
  pick.onchange=refresh;refresh()
  label.append(pick);section.append(bus)
  label.style.gridColumn=msg.style.gridColumn='1/-1'
  form.append(label,section,$el('button','Connect'),msg)
  form.onsubmit=e=>{
   e.preventDefault()
   const x=source()
   if(!x||ancestors(p.nodes,x.tag).includes(n.tag))return
   const input=n.inlet||(/transformer|xfmr/i.test(n.kind)?null:n.volts)
   if(input&&x.volts&&+input!==+x.volts){msg.textContent='Voltage mismatch. '+n.tag+' needs '+input+' V and '+x.tag+' supplies '+x.volts+' V.';return}
   if(old&&old!==x&&!confirm('Move '+n.tag+' from '+old.tag+' to '+x.tag+'?'))return
   dlg.close()
   change(()=>{makeParent(x);placeChild(p,x,n,bus.value||x.buses[0].id);activeSupply='';activeParent=x.id})
  }
  dlg.append(form)
 }
 dlg.append(create)
 dlg.onclose=()=>dlg.remove()
 document.body.append(dlg);dlg.showModal()
}
function loadMenu(p,n){
 const dlg=$el('dialog',null,'loadMenu'),top=$el('div',null,'row')
 const close=btn('×',()=>dlg.close());close.setAttribute('aria-label','Close')
 top.append($el('h2','Add Load'),close)
 dlg.append(top,$el('p','Supply · '+n.tag))
 function action(title,subtitle,fn){
  const b=btn('',()=>{dlg.close();fn()},'loadOption')
  b.append($el('strong',title),$el('span',subtitle))
  dlg.append(b)
 }
 action('Downstream equipment','Create or connect an MCC, PDP, switchgear or other equipment.',()=>editNode(null,[],false,null,n))
 action('New individual load','Open a new Load List row with this supply selected.',()=>{
  $('find').value=$('busFilter').value=''
  window.addEventListener('hashchange',()=>{if(page==='loads')newLoadRow(n)},{once:true})
  location.hash='loads'
 })
 dlg.classList.add('loadPicker')
 const available=p.loads.filter(x=>x.bus!==n.tag).sort((a,b)=>Number(!!a.bus)-Number(!!b.bus))
 const chosen=new Set(),search=$el('input'),all=$el('input'),label=$el('label','Existing loads'),group=$el('div',null,'choices')
 const actions=$el('div',null,'pickerActions'),counter=$el('span'),bulk=$el('label'),connect=btn('Connect',commit,'connectLoad')
 search.type='search';search.placeholder='Search by tag, description or supply';label.append(search)
 all.type='checkbox';bulk.append(all,'Select all shown')
 const checks=$el('div',null,'pickerActions');checks.append(bulk,counter)
 let shown=[]
 function update(){
  const count=shown.filter(x=>chosen.has(x)).length
  all.disabled=!shown.length;all.checked=!!count&&count===shown.length;all.indeterminate=count>0&&!all.checked
  counter.textContent=chosen.size+' selected'
  connect.disabled=!chosen.size;connect.textContent=chosen.size?'Connect ('+chosen.size+')':'Connect'
 }
 function draw(){
  const q=search.value.trim().toLowerCase(),scroll=group.scrollTop
  shown=available.filter(x=>[x.tag,x.description,x.bus||'Unassigned'].join(' ').toLowerCase().includes(q))
  group.replaceChildren()
  if(!shown.length)group.append($el('p',available.length?'No matching loads.':'No other loads available.'))
  for(const x of shown){
   const row=$el('label'),check=$el('input'),info=$el('span')
   check.type='checkbox';check.checked=chosen.has(x)
   check.onchange=()=>{if(check.checked)chosen.add(x);else chosen.delete(x);update()}
   info.append($el('strong',x.tag))
   if(x.description&&x.description!==x.tag)info.append($el('small',x.description))
   row.append(check,info,$el('small',x.bus||'Unassigned'));group.append(row)
  }
  group.scrollTop=scroll;update()
 }
 function commit(){
  const moved=[...chosen].filter(x=>x.bus)
  if(!chosen.size||moved.length&&!confirm('Move '+moved.length+' already assigned load(s) to '+n.tag+'?\n'+moved.slice(0,8).map(x=>x.tag+' from '+x.bus).join('\n')+(moved.length>8?'\n…':'')))return
  dlg.close();change(()=>{for(const x of chosen)x.bus=n.tag})
 }
 all.onchange=()=>{for(const x of shown)if(all.checked)chosen.add(x);else chosen.delete(x);draw()}
 search.oninput=()=>{group.scrollTop=0;draw()}
 actions.append(btn('Open Load List ↗',()=>{dlg.close();$('find').value=$('busFilter').value='';location.hash='loads'},'textBtn'),connect)
 const options=$el('div',null,'creation')
 options.append(...dlg.querySelectorAll('.loadOption'))
 dlg.append(label,checks,group,actions,options)
 draw()
 dlg.onclose=()=>dlg.remove()
 document.body.append(dlg);dlg.showModal()
}
