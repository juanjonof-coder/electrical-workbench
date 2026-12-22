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
function equipmentStudy(p,n){
 const loads=p.loads.filter(x=>x.bus===n.tag).map(x=>loadRow(x,p.v))
 const match=!!p.factors._workbook
 const phases=Number(n.phases||3),v=Number(n.volts)||null
 const divisor=phases===3&&match?1.732:Math.sqrt(phases)
 const limit=Number(n.rating)||(n.capacity&&v?n.capacity*1000/(v*divisor):null)
 const trip=hasMainTrip(p,n)&&+n.rating>0?+n.rating:null
 const issues=[]
 if(!v)issues.push('Set output voltage to calculate current.')
 if(!limit&&!n.busAmps)issues.push('Set a current limit or capacity to calculate loading.')
 const study=studyNode(p,n)
 const incompatible=loads.filter(x=>!x.voltage||v&&+x.voltage!==v||x.phase!==phases)
 if(incompatible.length)issues.push('Check voltage and phase for '+incompatible.map(x=>x.tag).join(', ')+'. Current and loading are withheld.')
 const downstream=p.nodes.filter(x=>x.parent===n.tag)
 if(downstream.length)issues.push(...study.warnings)
 const nec=necStudy(loads,p.factors).values
 const rows=loads.map((x,i)=>({x,...rowPower(x,p.factors),nec:nec[i]}))
 const cases=[['s','Summer'],['sp','Peak summer'],['w','Winter'],['wp','Peak winter'],['nec','NEC estimate']]
 function totals(kw,kvar){
  const kva=Math.hypot(kw,kvar),amps=v&&!incompatible.length&&!study.warnings.length?kva*1000/v/divisor:null
  const pct=amps!=null&&limit?amps/limit*100:null
  return {kw,kvar,kva,amps,pct,busUse:utilization(amps,n.busAmps),tripUse:utilization(amps,trip),spare:pct==null?null:100-pct}
 }
 // Aggregate real and reactive power within each season before choosing the peak.
 const results=cases.slice(0,4).map(([key,label])=>{
  const t=study.a.totals[key]
  return {key,label,...totals(t.kw,t.kvar)}
 })
 const operating=study.rows.length?results.find(t=>t.key===study.a.peak):null
 const adjusted=operating?totals(study.z.kw,study.z.kvar):null
 const sizing=rows.length&&!downstream.length?totals(rows.reduce((sum,r)=>sum+r.nec.kw,0),rows.reduce((sum,r)=>sum+r.nec.kvar,0)):null
 const gap=trip&&sizing?.amps!=null?trip-sizing.amps:null
 if(trip&&n.frame&&trip>+n.frame)issues.push('Entered trip exceeds breaker frame. Check equipment data.')
 if(trip&&n.busAmps&&trip>+n.busAmps)issues.push('Entered trip exceeds bus rating. Check equipment data.')
 return {rows,results,sizing,study,adjusted,issues,limit,match,trip,operating,gap,partial:!!downstream.length}
}
if(typeof module!=='undefined'){
 var {studyNode}=require('./topology.js'),{loadRow,rowPower}=require('./engine.js'),{necStudy,suggestedFLC}=require('./nec.js')
 module.exports={equipmentStudy,utilization}
}
let activeSupply=''
function schedulePanel(p,box){
 const n=p.nodes.find(x=>x.id===activeSupply)
 if(!n)return false
 const a=equipmentStudy(p,n)
 const header=$el('div',null,'row'),picker=$el('select')
 picker.setAttribute('aria-label','Equipment sheet')
 for(const item of p.nodes)picker.add(new Option(item.tag,item.id,false,item===n))
 picker.onchange=()=>{activeSupply=picker.value;drawNetwork(p)}
 header.append(btn('‹ All equipment',()=>{activeSupply='';drawNetwork(p)},'textBtn'),picker,btn('Equipment settings',()=>editNode(n)))
 box.replaceChildren(header)
 const meta=[n.kind,n.area,n.parent?'From '+n.parent:'',n.volts?n.volts+' V':'',(n.phases||3)+'φ',n.busAmps?'Bus '+n.busAmps+' A':'',n.frame?'Frame '+n.frame+' A':'',n.rating?(a.trip?'Main trip ':'Limit ')+n.rating+' A':n.capacity?n.capacity+' kVA':'Unrated']
 box.append($el('h2',n.tag+' · '+a.rows.length+' direct loads'),$el('p',meta.filter(Boolean).join('  ·  ')))
 if(n.notes)box.append($el('p',n.notes))
 const form=$el('form',null,'tagEntry'),input=$el('input'),list=$el('datalist'),message=$el('div',null,'bad')
 list.id='availableLoads';input.setAttribute('list',list.id);input.placeholder='Type or select a master load tag';input.setAttribute('aria-label','Master load tag')
 input.required=true;message.setAttribute('role','status')
 for(const x of p.loads)if(x.bus!==n.tag)list.append(new Option([x.description,x.bus||'Unassigned'].filter(Boolean).join(' · '),x.tag))
 form.append(input,list,$el('button','Add load','green'),btn('Master load list ↗',()=>{$('find').value=$('busFilter').value='';location.hash='loads'},'textBtn'))
 form.onsubmit=e=>{
  e.preventDefault()
  const x=p.loads.find(x=>x.tag.toLowerCase()===input.value.trim().toLowerCase())
  if(!x){message.textContent='Tag not found. Add this device to the master load list first.';return}
  if(x.bus===n.tag){message.textContent='Already assigned to this equipment.';return}
  if(x.bus&&!confirm('Move '+x.tag+' from '+x.bus+' to '+n.tag+'?'))return
  change(()=>{x.bus=n.tag})
  box.querySelector('.tagEntry input')?.focus()
 }
 box.append(form,message)
 const wrap=$el('div',null,'scroll scheduleRows'),table=$el('table'),head=table.createTHead().insertRow()
 for(const title of ['Load tag','Description','Rating','Service','Ph','V','PF','Eff.','Summer factors','Summer','Peak summer','Winter factors','Winter','Peak winter','Factor','Adj.','NEC kW','NEC kvar','NEC A',''])head.append($el('th',title))
 const body=table.createTBody()
 const val=(x,d=2)=>x==null?'—':x.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})
 for(const r of a.rows){
  const x=r.x,tr=body.insertRow()
  tr.insertCell().append(btn(x.tag,()=>edit('load',p.loads.findIndex(y=>y.id===x.id)),'textBtn'))
  for(const t of [x.description,x.kw+' '+x.unit,x.service,x.phase,x.voltage||'—',pfText(r.installed),x.split?Number(Number(x.eff).toFixed(5))+'%':'—'])tr.insertCell().textContent=t
  for(const key of ['s','sp','w','wp']){
   if(key==='s'||key==='w')tr.insertCell().append($el('b',String(x[key]/100)),$el('small','Duty '+x[key+'u']))
   tr.insertCell().append($el('b',fmt(r[key].kw)+' kW'),$el('small',fmt(r[key].kvar)+' kvar'))
  }
  for(const t of [String(r.nec.factor),val(r.nec.adj),fmt(r.nec.kw),fmt(r.nec.kvar),val(r.nec.amps,1)])tr.insertCell().textContent=t
  tr.insertCell().append(btn('Unassign',()=>change(()=>{p.loads.find(y=>y.id===x.id).bus=''}),'textBtn'))
 }
 wrap.append(table)
 if(!a.rows.length)box.append($el('p','Choose a tag above or assign several devices in the master load list.'))
 else box.append(wrap)
 for(const warning of a.issues)box.append($el('p',warning,'bad'))
 const controls=$el('form',null,'allowances')
 const scope=$el('div')
 scope.append($el('b','Project allowances'),$el('small','Applied once to operating demand'))
 controls.append(scope)
 for(const [key,title] of [['growth','Growth contingency (%)'],['spare','Spare allowance (%)']]){
  const label=$el('label',title),input=$el('input')
  Object.assign(input,{name:key,type:'number',min:'0',max:'1000',step:'any',required:true,value:p[key]??0})
  label.append(input);controls.append(label)
 }
 const save=$el('button','Apply to project','green')
 save.disabled=true;controls.append(save)
 controls.oninput=()=>{save.disabled=!controls.checkValidity()||['growth','spare'].every(k=>Number(controls.elements[k].value)===Number(p[k]||0))}
 controls.onsubmit=e=>{
  e.preventDefault()
  if(save.disabled)return
  const pos=wrap.scrollTop,left=wrap.scrollLeft
  change(()=>{for(const k of ['growth','spare'])p[k]=Number(controls.elements[k].value)})
  const next=box.querySelector('.scheduleRows')
  if(next){next.scrollTop=pos;next.scrollLeft=left}
 }
 box.append(controls)
 if(a.operating){
  const cases=[...a.results,a.adjusted]
  const percent=v=>v==null?'—':val(v,1)+'%'
  const lines=[['Real power · kW',t=>fmt(t.kw)],['Reactive · kvar',t=>fmt(t.kvar)],['Apparent · kVA',t=>fmt(t.kva)],['Power factor',t=>percent(t.kva?100*t.kw/t.kva:null)],['Current · A',t=>val(t.amps,1)]]
  function addPair(label,rating,key){
   const suffix=rating?' · '+Number(rating).toLocaleString('en-US')+' A':''
   lines.push([label+' loading'+suffix,t=>percent(t[key]?.used),key],[label+' spare',t=>percent(t[key]?.free),key])
  }
  addPair('Bus',n.busAmps,'busUse')

  if(n.capacity){
   lines.push(['Capacity loading · '+n.capacity+' kVA',t=>percent(100*t.kva/n.capacity)],['Capacity spare',t=>percent(100-100*t.kva/n.capacity)])
  }else if(!a.trip&&a.limit){
   lines.push(['Limit loading',t=>percent(t.pct)],['Limit spare',t=>percent(t.spare)])
  }
  const summary=tableFor(['Parameter',...a.results.map(t=>t.label),'Design demand'],lines.map(([label,fn])=>[label,...cases.map(fn)]))
  summary.classList.add('caseTable')
  const ix=a.results.indexOf(a.operating)+1
  for(const row of summary.querySelectorAll('tr'))row.cells[ix].classList.add('governing')
  summary.querySelectorAll('tbody tr').forEach((tr,i)=>{
   const key=lines[i][2]
   if(key)cases.forEach((t,j)=>{if(t[key]?.remaining<0)tr.cells[j+1].classList.add('overLimit')})
  })
  const amps=t=>t==null?'—':val(t,1)+' A'
  const metrics=$el('div',null,'protectionStats')
  function metric(title,value,detail){
   const cell=$el('div')
   cell.append($el('small',title),$el('b',value),$el('span',detail));metrics.append(cell)
   return cell
  }
  box.append($el('h3','Operating demand · '+a.study.rows.length+' loads'),summary)
  box.append($el('p','Design demand uses the highest seasonal kVA × growth × spare allowance. '+(a.partial?'Includes all downstream loads. ':'')+'Bus loading uses the bus rating.'))
  box.append($el('h3','Electrical sizing'))
  if(a.sizing){
   metric('NEC load estimate',fmt(a.sizing.kva)+' kVA',fmt(a.sizing.kw)+' kW · '+fmt(a.sizing.kvar)+' kvar')
   metric('NEC current',amps(a.sizing.amps),'Before project allowances')
   metric('Bus rating',amps(n.busAmps||null),'Equipment rating')
   const main=metric('Main breaker trip',amps(a.trip),a.gap==null?(a.trip?'Check voltage and phase':'Set in Equipment settings'):amps(Math.abs(a.gap))+(a.gap<0?' above trip':' below trip'))
   if(a.gap<0)main.classList.add('exceeded')
   box.append(metrics,$el('p','The NEC estimate does not select or verify the breaker setting. Review feeder and protection requirements separately.'))
  }else box.append($el('p','Upstream feeder review required. Downstream NEC estimates are not summed.'))
 }
 box.append($el('p',(a.match?'Workbook comparison · 0.746 kW/HP and 1.732 for three-phase totals.':'Standard · 0.74569987 kW/HP and √3 for three-phase totals.')+' NEC values are preliminary. Verify applicable drive input currents separately.'))
 return true
}
