// Search text is never a supply. Only a chosen option can enable Assign.
function supplyPicker(nodes,onPick){
 const box=$el('div',null,'supplyPicker'),input=$el('input'),list=$el('div')
 input.type='search';input.placeholder='Search supplies…';input.autocomplete='off'
 input.setAttribute('aria-label','Assign selected loads')
 input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list')
 list.id='supplyOptions';list.setAttribute('role','listbox');list.setAttribute('aria-label','Supplies')
 input.setAttribute('aria-controls',list.id)
 const normalize=s=>s.toLowerCase().replace(/[\s./_-]+/g,'')
 const options=nodes.map(n=>{
  const detail=[n.volts?n.volts+' V':'',n.area].filter(Boolean).join(' · ')
  return {node:n,tag:n.tag,detail,search:normalize([n.tag,n.kind,detail].join(' '))}
 })
 options.push({node:null,tag:'Unassigned',search:'unassigned'})
 let selected,active=-1
 function close(){
  list.hidden=true;active=-1
  input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant')
 }
 function highlight(index){
  list.children[active]?.setAttribute('aria-selected','false')
  active=index
  const item=list.children[index]
  item.setAttribute('aria-selected','true');input.setAttribute('aria-activedescendant',item.id)
  item.scrollIntoView({block:'nearest'})
 }
 function show(){
  close();list.replaceChildren()
  const query=selected?'':normalize(input.value)
  const matches=options.filter(o=>o.search.includes(query))
  // Prefer an exact equipment tag over a partial area or voltage match.
  const exact=matches.findIndex(o=>o.tag.toLowerCase()===input.value.trim().toLowerCase())
  if(exact>0&&!selected)matches.unshift(...matches.splice(exact,1))
  for(const o of matches){
   const item=$el('div');item.id='supplyOption'+list.children.length
   item.setAttribute('role','option');item.setAttribute('aria-selected','false')
   item.append($el('b',o.tag))
   item.setAttribute('aria-label',[o.tag,o.detail].filter(Boolean).join(' · '))
   if(o.detail)item.append($el('small',o.detail))
   item.onclick=()=>{
    selected=o;input.value=o.tag;close();input.select();onPick(o.node)
   }
   list.append(item)
  }
  if(!matches.length){
   const empty=$el('div','No matching supplies')
   empty.setAttribute('role','status');list.append(empty)
  }
  const rect=input.getBoundingClientRect()
  list.classList.toggle('above',innerHeight-rect.bottom<210&&rect.top>innerHeight-rect.bottom)
  list.style.maxWidth=Math.max(rect.width,innerWidth-rect.left-12)+'px'
  list.hidden=false;list.scrollTop=0;input.setAttribute('aria-expanded','true')
  const current=matches.indexOf(selected)
  if(current>=0)highlight(current)
 }
 list.onmousedown=e=>e.preventDefault()
 input.onfocus=show
 input.onclick=()=>{if(list.hidden)show();if(selected)input.select()}
 input.onblur=close
 input.oninput=()=>{selected=undefined;onPick(undefined);show()}
 input.onkeydown=e=>{
  if(e.isComposing)return
  if(e.key==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();close();return}
  if(e.key==='Enter'&&!list.hidden){
   e.preventDefault()
   const item=list.children[Math.max(0,active)]
   if(item?.getAttribute('role')==='option')item.click()
   return
  }
  if(!['ArrowDown','ArrowUp'].includes(e.key))return
  e.preventDefault()
  if(list.hidden)show()
  if(list.firstElementChild.getAttribute('role')!=='option')return
  const count=list.children.length,down=e.key==='ArrowDown'
  highlight(active<0?(down?0:count-1):(active+(down?1:-1)+count)%count)
 }
 const toggle=btn('',()=>{
  if(list.hidden){input.focus();if(list.hidden)show()}
  else close()
 },'supplyToggle')
 toggle.tabIndex=-1;toggle.setAttribute('aria-label','Toggle supply list')
 toggle.onmousedown=e=>e.preventDefault()
 close();box.append(input,toggle,list)
 return box
}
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
 let supply
 const hint=$el('span',null,'hint'),apply=btn('Assign',()=>{
  if(supply===undefined)return
  $('busFilter').value=''
  change(()=>{for(const x of rows)x.bus=supply?.tag||''})
 },'green')
 apply.disabled=true;hint.hidden=true
 const picker=supplyPicker(p.nodes,n=>{
  supply=n;apply.disabled=n===undefined
  const conflicts=n?rows.filter(x=>(n.volts&&x.voltage&&+n.volts!==+x.voltage)||(+n.phases===1&&+x.phase===3)):[]
  hint.textContent=conflicts.length?'Check voltage or phases for '+conflicts.map(x=>x.tag).join(', '):n===null?'Remove primary supply':''
  hint.hidden=!hint.textContent
  hint.classList.toggle('bad',!!conflicts.length)
 })
 box.append(picker,apply,btn('＋ New equipment',()=>editNode(null,rows)),hint)
}
function headroom(s,n){
 if(!s.warnings.length&&n.buses?.length>1){
  const rated=n.buses.filter(b=>b.rating>0).length
  return rated+' of '+n.buses.length+' buses rated'+(s.spare==null?'':' · '+fmt(Math.abs(s.spare))+' kVA '+(s.spare<0?'over':'spare'))
 }
 return s.warnings.length?'Check connections':s.spare==null?'Unrated':fmt(Math.abs(s.spare))+' kVA '+(s.spare<0?'over':'spare')
}
function orderedNodes(p,parent='',depth=0){
 return p.nodes.filter(n=>(n.parent||'')===parent).flatMap(n=>[{n,depth},...orderedNodes(p,n.tag,depth+1)])
}
function studyTable(p,print=false,source=null){
 const wrap=$el('div',null,'scroll'),table=$el('table',null,'study'),h=table.createTHead().insertRow()
 for(const t of ['Equipment','Upstream','Summer','Winter','Operating peak','Peak loading','Design demand'])h.append($el('th',t))
 const body=table.createTBody()
 const num=v=>v==null?'—':v.toLocaleString('en-US',{maximumFractionDigits:1,minimumFractionDigits:1})
 for(const {n,depth} of orderedNodes(p)){
  const parent=page==='distribution'
  if(!print && (parent ? !n.buses : source ? n.parent!==source.tag : n.buses&&!p.loads.some(x=>x.bus===n.tag)))continue
  const r=body.insertRow(),a=equipmentStudy(p,n),s=a.study
  const cell=r.insertCell()
  cell.style.paddingLeft=10+Math.min(depth,4)*12+'px'
  const tag=(depth&&!source?'↳  ':'')+n.tag
  const showBus=parent||!!(source&&n.buses)
  const open=()=>openRecord(n,showBus)
  cell.append(print?$el('b',tag):btn(tag,open,'textBtn'),$el('small',[n.kind,n.area].filter(Boolean).join(' · ')))
  if(!print)cell.append(btn(showBus?'Open buses':'Open sheet',open,'sheetLink'))
  function pair(top,bottom){
   const td=r.insertCell()
   td.append($el('b',top),$el('small',bottom))
   return td
  }
  pair(n.parent||'—',(n.volts?n.volts+' V · ':'')+s.rows.length+' loads')
  const amps=x=>x==null?'—':num(x)+' A'
  function demandCell(t){
   return pair(t?fmt(t.kva)+' kVA':'—',t?amps(t.amps):'')
  }
  const peak=a.operating,adjusted=a.adjusted
  demandCell(peak&&a.results[0])
  demandCell(peak&&a.results[2])
  demandCell(peak)
  const u=!a.valid?null:n.capacity&&peak?utilization(peak.kva,n.capacity):peak?.busUse
  if(n.buses)pair(n.buses.length+' section'+(n.buses.length===1?'':'s'),'View bus totals')
  else if(u){
   const td=pair(num(u.used)+'%',num(Math.abs(u.free))+(u.free<0?'% over':'% spare'))
   td.append($el('small',n.capacity?n.capacity+' kVA':n.busAmps+' A bus'))
   const bar=$el('div',null,'meter'),fill=$el('div')
   fill.style.width=Math.min(u.used,100)+'%';bar.append(fill);td.append(bar)
   if(u.remaining<0)td.classList.add('overLimit')
  }else pair('—',!peak?'No loads':n.busAmps?'Check current':'No bus or kVA rating')
  const end=demandCell(adjusted)
  const local=localAllowances(p,n)
  if(adjusted)end.append($el('small',a.basis))
  const alerts=new Set(a.issues)
  if(n.buses)for(const group of feederGroups(p,n,a)){
   if(group.pending)alerts.add('Assign bus sections')
   else if(group.peak>group.rating&&group.rating)alerts.add(group.name+' overloaded')
  }
  for(const [label,rating] of [['Bus',n.buses?null:n.busAmps],['Trip',a.trip],['Limit',a.trip?null:n.rating]]){
   const u=utilization(adjusted?.amps,rating)
   if(u&&u.remaining<0)alerts.add(label+' over by '+num(-u.remaining)+' A')
  }
  if(a.valid&&n.capacity&&adjusted?.kva>Number(n.capacity))alerts.add('Capacity exceeded')

  if(alerts.size===0&&peak&&peak.amps==null)alerts.add('Check voltage / phases')
  for(const warning of alerts)end.append($el('small',warning,'bad'))
  if(end.querySelector('.bad'))r.className='over'
 }
 wrap.append(table);return wrap
}
function drawNetwork(p){
 if(page==='distribution'&&typeof Desk!=='undefined'){
  drawPrimary(p);Desk.distribution(p,$('network'));return
 }
 drawPrimary(p)
}
function drawPrimary(p){
 if(schedulePanel(p,$('network')))return
 const box=$('network'),header=$el('div',null,'row')
 const parent=page==='distribution'
 header.append($el('h2',parent?'Parent equipment':'Equipment schedules'))
 if(parent)header.append(btn('＋ Add upstream equipment',()=>editNode(null,[],true),'green'))
 if(!parent&&!p.nodes.length){header.classList.add('scheduleBar');header.append(btn('＋ Add equipment',()=>editNode(),'connectLoad'))}
 box.replaceChildren(header)
 const open=p.loads.filter(x=>!x.bus).length
 if(parent){
  header.append(btn('Import switchgear CSV',()=>$('importLoads').click()))
  const select=$el('select')
  select.setAttribute('aria-label','Use existing equipment as parent')
  select.add(new Option('Use existing equipment as parent…',''))
  for(const n of p.nodes)if(!n.buses)select.add(new Option(n.tag,n.id))
  select.onchange=()=>{
   const n=p.nodes.find(x=>x.id===select.value)
   if(n)change(()=>{makeParent(n);activeParent=n.id})
  }
  if(select.options.length>1)box.append(select)
  box.append($el('p','Create a parent, then connect child equipment to its bus sections.'))
 }
 let source=null
 if(!parent&&p.nodes.length){
  const sources=p.nodes
  source=sources.find(n=>n.id===activeParent)||sources.find(n=>showFeeders(p,n)&&!n.parent)||sources.find(n=>showFeeders(p,n))||sources[0]
  if(!showFeeders(p,source)){activeSupply=source.id;schedulePanel(p,box);return}
  equipmentHeader(p,box,source)

 }
 if(source)renderGearSchedule(p,source,box)
 else if(p.nodes.some(n=>parent?n.buses:!n.buses||p.loads.some(x=>x.bus===n.tag)))box.append(studyTable(p,false,source))
 if(!parent&&(open||!p.nodes.length))box.append(btn(open?open+' unassigned loads →':'Open load list →',()=>{
  $('find').value='';updateFiltersForNetwork(open);location.hash='loads'
 },'textBtn'))
 if(!parent)return
 const d=$el('details'),content=$el('div')
 d.append($el('summary','Reference links & alternate paths ('+p.links.length+')'),content)
 d.ontoggle=()=>{if(d.open)references(p,content)}
 box.append(d)
}
function updateFiltersForNetwork(open){
 $('busFilter').replaceChildren(new Option(open?'Unassigned':'All supplies',open?'Unassigned':''))
}
function drawSingle(p,box=$('single')){
 box.replaceChildren()
 if(hasDraft()){box.append('Complete the highlighted load rows to refresh the drawing.');return}
 const bar=$el('div',null,'row'),title=$el('h2','Primary distribution'),panel=$el('div',null,'diagram')
 bar.append(title);if(!p.nodes.length)bar.append(btn('＋ Add equipment',()=>editNode()))
 box.append(bar,$el('p','Select a symbol to edit. Primary supplies only · design demand · conceptual, not for construction.'),panel)
 function draw(item,load=false){
  const branch=$el('div',null,'branch'),body=btn('',()=>load?edit('load',p.loads.indexOf(item)):editNode(item),'device')
  const s=load?null:equipmentStudy(p,item).study,z=load?designPower(scenarios({...p,growth:0,spare:0},[item])):s.z
  const symbol=$el('span',null,'symbol')
  const motor=load&&Number(item.split)>0,tx=/transformer|xfmr/i.test(item.kind||item.type)
  const path=tx?'<circle cx="14" cy="16" r="9"/><circle cx="25" cy="16" r="9"/>':motor?'<circle cx="20" cy="16" r="13"/><path d="M14 22V10L20 18L26 10V22"/>':load?'<path d="M6 5L33 16L6 27Z"/>':'<path d="M2 16H17M21 16H38M19 1V31" stroke-width="4"/>'
  symbol.innerHTML='<svg viewBox="0 0 40 32" width="40" height="32" fill="none" stroke="currentColor" stroke-width="1.8">'+path+'</svg>'
  const desc=$el('span')
  desc.append($el('small',load?item.type:(item.kind||'Bus')+(item.volts?' · '+item.volts+' V':'')),$el('b',item.tag),$el('span',fmt(z.kva)+' kVA'+(load?'':' · '+headroom(s,item))))
  body.append(symbol,desc);branch.append(body)
  if(s?.warnings.length||s?.spare<0)body.classList.add('bad')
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



