// One schedule per primary supply. Only references to master rows are persisted.
function equipmentStudy(p,n){
 const loads=p.loads.filter(x=>x.bus===n.tag).map(x=>loadRow(x,p.v))
 const match=!!p.factors._workbook
 const phases=Number(n.phases||3),v=Number(n.volts)||null
 const divisor=phases===3&&match?1.732:Math.sqrt(phases)
 const limit=Number(n.rating)||(n.capacity&&v?n.capacity*1000/(v*divisor):null)
 const issues=[]
 if(!v)issues.push('Set output voltage to calculate current.')
 if(!limit)issues.push('Set a current limit or capacity to calculate loading.')
 const incompatible=loads.filter(x=>!x.voltage||v&&+x.voltage!==v||x.phase!==phases)
 if(incompatible.length)issues.push('Check voltage and phase for '+incompatible.map(x=>x.tag).join(', ')+'. Current and loading are withheld.')
 const downstream=p.nodes.filter(x=>x.parent===n.tag)
 if(downstream.length)issues.push('Direct loads only. See Equipment loading for downstream totals including '+downstream.map(x=>x.tag).join(', ')+'.')
 const nec=necStudy(loads,p.factors).values
 const rows=loads.map((x,i)=>({x,...rowPower(x,p.factors),nec:nec[i]}))
 const cases=[['s','Summer'],['sp','Peak summer'],['w','Winter'],['wp','Peak winter'],['nec','NEC estimate']]
 function totals(kw,kvar){
  const kva=Math.hypot(kw,kvar),amps=v&&!incompatible.length?kva*1000/v/divisor:null
  const pct=amps!=null&&limit?amps/limit*100:null
  return {kw,kvar,kva,amps,pct,spare:pct==null?null:100-pct}
 }
 const results=cases.map(([key,label])=>({key,label,...totals(rows.reduce((s,r)=>s+r[key].kw,0),rows.reduce((s,r)=>s+r[key].kvar,0))}))
 const worst=rows.length?results.reduce((a,b)=>b.kva>a.kva?b:a):null
 const multiplier=(1+Number(p.growth||0)/100)*(1+Number(p.spare||0)/100)
 const adjusted=worst?totals(worst.kw*multiplier,worst.kvar*multiplier):null
 return {rows,results,worst,adjusted,issues,limit,match}
}
if(typeof module!=='undefined'){
 var {loadRow,rowPower}=require('./engine.js'),{necStudy,suggestedFLC}=require('./nec.js')
 module.exports={equipmentStudy}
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
 const meta=[n.kind,n.area,n.parent?'From '+n.parent:'',n.volts?n.volts+' V':'',(n.phases||3)+'φ',n.busAmps?'Bus '+n.busAmps+' A':'',n.frame?'Frame '+n.frame+' A':'',n.rating?'Limit '+n.rating+' A':n.capacity?n.capacity+' kVA':'Unrated']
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
 if(a.worst){
  const rows=[...a.results,{...a.adjusted,label:'With project allowances'}]
  const summary=tableFor(['Case','kW','kvar','kVA','PF','A','Loading','Spare'],rows.map(t=>[t.label,fmt(t.kw),fmt(t.kvar),fmt(t.kva),pfText(t),val(t.amps,1),t.pct==null?'—':val(t.pct,1)+'%',t.spare==null?'—':val(t.spare,1)+'%']))
  summary.classList.add('caseTable')
  summary.querySelectorAll('tbody tr')[a.results.indexOf(a.worst)].className='governing'
  box.append($el('h3','Worst case · '+a.worst.label),summary)
  box.append($el('p','Growth '+(p.growth||0)+'% and spare allowance '+(p.spare||0)+'% apply once to the highest kVA. '+(a.limit?'Loading uses '+val(a.limit)+' A. ':'')+'Current uses combined kW and kvar.'))
 }
 box.append($el('p',(a.match?'Workbook comparison · 0.746 kW/HP and 1.732 for three-phase totals.':'Standard · 0.74569987 kW/HP and √3 for three-phase totals.')+' NEC values are preliminary. Verify applicable drive input currents separately.'))
 return true
}
