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
 const best=rankSupplies(p,rows)[0]
 for(const n of p.nodes)picker.add(new Option(n.tag+(best?.tag===n.tag?' · Suggested':''),n.id))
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
  if(!n){
   hint.textContent=picker.value?'Remove primary supply':best?'Suggested · '+best.tag+' · '+best.local+' area matches · '+(best.verified?'Voltage and capacity checked':'Verify voltage or capacity'):'No candidate found. Check ratings, voltage and service.'
   return
  }
  const next={...p,loads:p.loads.map(x=>ids.has(x.id)?{...x,bus:n.tag}:x)}
  hint.textContent=ancestors(p.nodes,n.tag).map(tag=>{
   const s=studyNode(next,p.nodes.find(x=>x.tag===tag))
   return [tag,fmt(s.z.kva)+' kVA',headroom(s),...s.warnings].join(' · ')
  }).join('  →  ')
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
 for(const t of ['Equipment','Loads','Summer kVA','Winter kVA','Design kW','kvar','kVA','PF','A','Loading','Capacity check'])h.append($el('th',t))
 const body=table.createTBody()
 for(const {n,depth} of orderedNodes(p)){
  const r=body.insertRow(),s=studyNode(p,n),z=s.z
  const cell=r.insertCell()
  cell.style.paddingLeft=10+depth*20+'px'
  const tag=(depth?'↳  ':'')+n.tag
  cell.append(print?$el('b',tag):btn(tag,()=>editNode(n),'textBtn'),$el('small',[n.kind,n.volts?n.volts+' V':'',n.area].filter(Boolean).join(' · ')))
  for(const v of [s.rows.length,fmt(s.a.totals.s.kva),fmt(s.a.totals.w.kva),fmt(z.kw),fmt(z.kvar),fmt(z.kva),pfText(z),z.amps==null?'—':fmt(z.amps)])r.insertCell().textContent=v
  const meter=r.insertCell(),end=r.insertCell()
  if(s.limit){
   const pct=z.kva/s.limit*100
   meter.append(fmt(pct)+'%')
   const bar=$el('div',null,'meter'),fill=$el('div')
   fill.style.width=Math.min(100,pct)+'%';bar.append(fill);meter.append(bar)
  }else meter.textContent='—'
  if(s.spare<0)r.className='over'
  end.append($el('b',headroom(s)), $el('small',s.rows.length?names[s.a.peak]:'No assigned loads'))
  for(const w of s.warnings)end.append($el('small',w,'bad'))
 }
 wrap.append(table);return wrap
}
function drawNetwork(p){
 const box=$('network'),header=$el('div',null,'row')
 header.append($el('h2','Equipment loading'),btn('＋ Add equipment',()=>editNode(),'green'))
 box.replaceChildren(header)
 const open=p.loads.filter(x=>!x.bus).length
 box.append($el('p','Select a tag to edit its supply or rating. Each level includes downstream loads.'))
 if(p.nodes.length)box.append(studyTable(p))
 if(open||!p.nodes.length)box.append(btn(open?open+' unassigned loads →':'Open load list →',()=>{
  $('find').value='';updateFiltersForNetwork(open);location.hash='loads'
 },'textBtn'))
 box.append($el('p','Design uses coincident seasonal and peak demand with project allowances applied once. Current assumes balanced loading. No losses, switching or protection study included.'))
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
