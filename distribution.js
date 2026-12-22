function allocation(){
 const p=project(),box=$('allocation'),all=$('selectVisible')
 const visible=grid.filter(l=>!l.tr.hidden),chosen=visible.filter(l=>l.pick.checked)
 all.disabled=!visible.length;all.checked=!!chosen.length&&chosen.length===visible.length
 all.indeterminate=!!chosen.length&&!all.checked
 box.replaceChildren();box.hidden=!chosen.length
 if(box.hidden)return
 box.append($el('b',chosen.length+' selected'))
 if(hasDraft()||chosen.some(l=>!l.result)){box.append('Complete highlighted rows first.');return}
 const ids=new Set(chosen.map(l=>l.raw.id)),rows=p.loads.filter(x=>ids.has(x.id))
 const picker=$el('select');picker.setAttribute('aria-label','Assign selected loads')
 picker.add(new Option('Choose supply…',''))
 for(const n of p.nodes)picker.add(new Option([n.tag,n.volts?n.volts+' V':'',n.area].filter(Boolean).join(' · '),n.id))
 picker.add(new Option('Unassigned','none'))
 const hint=$el('span',null,'hint'),apply=btn('Assign',()=>{
  const n=p.nodes.find(n=>n.id===picker.value)
  if(n||picker.value==='none'){
   $('busFilter').value=''
   change(()=>{for(const x of rows)x.bus=n?.tag||''})
  }
 },'green')
 picker.onchange=()=>{
  apply.disabled=!picker.value
  const n=p.nodes.find(n=>n.id===picker.value)
  const conflicts=n?rows.filter(x=>(n.volts&&x.voltage&&+n.volts!==+x.voltage)||(+n.phases===1&&+x.phase===3)):[]
  hint.textContent=conflicts.length?'Check voltage or phases for '+conflicts.map(x=>x.tag).join(', '):picker.value==='none'?'Remove primary supply':''
  hint.hidden=!hint.textContent
  hint.classList.toggle('bad',!!conflicts.length)
 }
 picker.onchange()
 box.append(picker,apply,btn('＋ New equipment',()=>editNode(null,rows)),hint)
}
function headroom(s){
 return s.spare==null?'Unrated':fmt(Math.abs(s.spare))+' kVA '+(s.spare<0?'over':'spare')
}
function orderedNodes(p,parent='',depth=0){
 return p.nodes.filter(n=>(n.parent||'')===parent).flatMap(n=>[{n,depth},...orderedNodes(p,n.tag,depth+1)])
}
function studyTable(p,print=false){
 const wrap=$el('div',null,'scroll'),table=$el('table',null,'study'),h=table.createTHead().insertRow()
 for(const t of ['Equipment','Upstream','Bus / frame / trip','Operating peak','NEC estimate','Bus loading','Trip loading','With allowances'])h.append($el('th',t))
 const body=table.createTBody()
 const num=v=>v==null?'—':v.toLocaleString('en-US',{maximumFractionDigits:1,minimumFractionDigits:1})
 for(const {n,depth} of orderedNodes(p)){
  const r=body.insertRow(),s=studyNode(p,n),a=equipmentStudy(p,n)
  const cell=r.insertCell()
  cell.style.paddingLeft=10+Math.min(depth,4)*12+'px'
  const tag=(depth?'↳  ':'')+n.tag
  const open=()=>{activeSupply=n.id;drawNetwork(p)}
  cell.append(print?$el('b',tag):btn(tag,open,'textBtn'),$el('small',[n.kind,n.area].filter(Boolean).join(' · ')))
  if(!print)cell.append(btn('Open sheet',open,'sheetLink'))
  function pair(top,bottom){
   const td=r.insertCell()
   td.append($el('b',top),$el('small',bottom))
   return td
  }
  pair(n.parent||'—',(n.volts?n.volts+' V · ':'')+s.rows.length+' loads')
  pair([n.busAmps,n.frame,a.trip].map(x=>x?Number(x).toLocaleString('en-US'):'—').join(' / ')+' A',n.capacity?n.capacity+' kVA':!a.trip&&n.rating?n.rating+' A limit':'')
  const amps=x=>x==null?'—':num(x)+' A'
  function demandCell(t){
   return pair(t?fmt(t.kva)+' kVA':'—',t?amps(t.amps):'')
  }
  // A parent can supply transformers at other voltages. Never sum branch amps.
  let peak=a.operating,nec=a.worst?a.results[4]:null,basis=a.worst,adjusted=a.adjusted
  if(a.partial){
   const z=s.a.totals[s.a.peak],div=a.match&&Number(n.phases||3)===3?1.732:Math.sqrt(Number(n.phases||3))
   const current=kva=>n.volts&&!s.warnings.length?kva*1000/n.volts/div:null
   peak={kva:z.kva,amps:current(z.kva)}
   basis=peak;adjusted={kva:s.z.kva,amps:current(s.z.kva)};nec=null
  }
  demandCell(peak)
  if(a.partial)pair('—','Feeder review')
  else demandCell(nec)
  function meter(rating){
   const u=utilization(basis?.amps,rating)
   if(!u){pair('—',rating?'No current':'No rating');return}
   const td=pair(num(u.used)+'%',num(u.free)+'% spare')
   const bar=$el('div',null,'meter'),fill=$el('div')
   fill.style.width=Math.min(u.used,100)+'%';bar.append(fill);td.append(bar)
   if(u.remaining<0)td.classList.add('overLimit')
  }
  meter(n.busAmps);meter(a.trip)
  const end=demandCell(adjusted)
  const alerts=new Set(s.warnings)
  if(a.partial)alerts.add('Seasonal only')
  else if(basis)end.append($el('small',basis.label+' governs'))
  for(const [label,rating] of [['Bus',n.busAmps],['Trip',a.trip],['Limit',a.trip?null:a.limit]]){
   const u=utilization(adjusted?.amps,rating)
   if(u&&u.remaining<0)alerts.add(label+' over by '+num(-u.remaining)+' A')
  }
  if(n.capacity&&adjusted?.kva>Number(n.capacity))alerts.add('Capacity exceeded')
  for(const msg of a.issues)if(msg.includes('exceeds'))alerts.add(msg)
  if(alerts.size===0&&basis&&basis.amps==null)alerts.add('Check voltage / phases')
  for(const warning of alerts)end.append($el('small',warning,warning==='Seasonal only'?'':'bad'))
  if(end.querySelector('.bad'))r.className='over'
 }
 wrap.append(table);return wrap
}
function drawNetwork(p){
 if(schedulePanel(p,$('network')))return
 const box=$('network'),header=$el('div',null,'row')
 header.append($el('h2','Equipment loading'),btn('＋ Add equipment',()=>editNode(),'green'))
 box.replaceChildren(header)
 const open=p.loads.filter(x=>!x.bus).length
 box.append($el('p','Select equipment to open its sheet. Bus and trip loading use the highest case before project allowances.'))
 if(p.nodes.length)box.append(studyTable(p))
 if(open||!p.nodes.length)box.append(btn(open?open+' unassigned loads →':'Open load list →',()=>{
  $('find').value='';updateFiltersForNetwork(open);location.hash='loads'
 },'textBtn'))
 box.append($el('p','Upstream equipment includes downstream seasonal loads. Its NEC feeder estimate requires separate review. Overload warnings include project allowances.'))
 const d=$el('details'),content=$el('div')
 d.append($el('summary','Reference links & alternate paths ('+p.links.length+')'),content)
 d.ontoggle=()=>{if(d.open)references(p,content)}
 box.append(d)
}
function updateFiltersForNetwork(open){
 $('busFilter').replaceChildren(new Option(open?'Unassigned':'All supplies',open?'Unassigned':''))
}
function drawSingle(p){
 const box=$('single');box.replaceChildren()
 if(hasDraft()){box.append('Complete the highlighted load rows to refresh the drawing.');return}
 const bar=$el('div',null,'row'),title=$el('h2','Primary distribution'),panel=$el('div',null,'diagram')
 bar.append(title,btn('＋ Add equipment',()=>editNode(),'green'))
 box.append(bar,$el('p','Select a symbol to edit. Primary supplies only · design demand · conceptual, not for construction.'),panel)
 function draw(item,load=false){
  const branch=$el('div',null,'branch'),body=btn('',()=>load?edit('load',p.loads.indexOf(item)):editNode(item),'device')
  const s=load?null:studyNode(p,item),z=load?designPower(scenarios(p,[item])):s.z
  const symbol=$el('span',null,'symbol')
  const motor=load&&Number(item.split)>0,tx=/transformer|xfmr/i.test(item.kind||item.type)
  const path=tx?'<circle cx="14" cy="16" r="9"/><circle cx="25" cy="16" r="9"/>':motor?'<circle cx="20" cy="16" r="13"/><path d="M14 22V10L20 18L26 10V22"/>':load?'<path d="M6 5L33 16L6 27Z"/>':'<path d="M2 16H17M21 16H38M19 1V31" stroke-width="4"/>'
  symbol.innerHTML='<svg viewBox="0 0 40 32" width="40" height="32" fill="none" stroke="currentColor" stroke-width="1.8">'+path+'</svg>'
  const desc=$el('span')
  desc.append($el('small',load?item.type:(item.kind||'Bus')+(item.volts?' · '+item.volts+' V':'')),$el('b',item.tag),$el('span',fmt(z.kva)+' kVA'+(load?'':' · '+headroom(s))))
  body.append(symbol,desc);branch.append(body)
  if(s?.spare<0)body.classList.add('bad')
  if(!load){
   const group=$el('div',null,'branches')
   for(const child of p.nodes.filter(n=>n.parent===item.tag))group.append(draw(child))
   for(const x of p.loads.filter(x=>x.bus===item.tag))group.append(draw(x,true))
   if(group.childElementCount)branch.append(group)
  }
  return branch
 }
 for(const root of p.nodes.filter(n=>!n.parent))panel.append(draw(root))
 const loose=p.loads.filter(x=>!x.bus)
 if(loose.length){
  panel.append($el('h3','Unassigned · '+loose.length))
  for(const x of loose)panel.append(draw(x,true))
 }
 if(!panel.children.length)panel.append('Add equipment or enter loads to start a diagram.')
}

