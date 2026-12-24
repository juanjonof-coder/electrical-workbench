// Equipment tags are user-defined. Links describe intent, not energized state.
function isMcc(n){
 return /^(?:e?mcc|motor control cent(?:er|re))$/i.test((n.kind||'').trim())
}
function isSwitchgear(n){
 return /^(?:switch[ -]?(?:gear|board)|swgr|swg|swbd)$/i.test((n.kind||'').trim())
}
function hasFeeders(p,n){return p.nodes.some(c=>c.parent===n.tag)}
function showFeeders(p,n){
 return isSwitchgear(n)||hasFeeders(p,n)||n.buses?.length>1
}
// One-time recovery of saved source inputs for pre-27 imports. Never restore a cleared override.
function upgradeSource(p){
 if(!p.factors?._workbook||p.source27)return
 const fromExample=typeof publishedGear!=='undefined'&&p.nodes.some(n=>n.tag===publishedGear.nodes[0].tag)
 for(const x of [...p.loads,...(p.pending||[])]){
  const row=String(x.notes||'').match(/Excel row (\d+)$/)
  if(!row)continue
  x.sourceRow??=Number(row[1])
  if(fromExample&&x.service==='C'&&x.type==='STATIC'&&x.necFactor===1&&x.necOverride==null&&
   publishedGear.loads.some(r=>r.tag===x.tag&&r.notes===x.notes&&r.kw===x.kw&&r.type==='STATIC'&&r.necFactor===1)){
   x.necOverride=1;x.sourceConstant=1
  }
 }
 for(const n of p.nodes){
  for(const m of String(n.notes||'').matchAll(/(U\d+) uses peak winter kvar for ([^ .]+)/g)){
   const child=p.nodes.find(t=>t.parent===n.tag&&t.tag===m[2])
   if(child)(n.winterReferences??={})[child.id]=m[1]
  }
  if(typeof n.notes==='string')n.notes=n.notes.replace('Workbench combines kW and kvar before calculating kVA. ','').replaceAll('The app uses winter load kvar.','Workbook reference preserved.')
 }
 p.source27=true
}
function setup(p){
 p.nodes??=[]
 p.links??=[]
 upgradeSource(p)
 for(const n of p.nodes){
  if(n.buses)n.sections??={}
  if(!n.buses?.length&&(n.splitBus||showFeeders(p,n)))makeParent(n)
  if(n.sections)for(const id of Object.keys(n.sections)){
   if(!p.nodes.some(c=>c.id===id&&c.parent===n.tag)&&!p.loads.some(x=>x.id===id&&x.bus===n.tag))delete n.sections[id]
  }
 }
 for(const x of p.loads){
  if(!x.bus||x.bus==='Unassigned')x.bus=''
  if(x.bus&&!p.nodes.some(n=>n.tag===x.bus))p.nodes.push({tag:x.bus,kind:'Distribution point',notes:''})
 }
}
function makeParent(n){
 if(n.buses?.length)return
 n.buses=n.splitBus?['Left','Right'].map(id=>({id,name:id+' bus',rating:+n[id+'Rating']||null})):[{id:'Main',name:'Bus A',rating:+n.busAmps||null}]
 n.sections??={}
}
function changeTag(p,tag,next){
 for(const n of p.nodes)if(n.parent===tag)n.parent=next
 for(const l of p.links){if(l.from===tag)l.from=next;if(l.to===tag)l.to=next}
 for(const x of p.loads)if(x.bus===tag)x.bus=next
}
function drop(p,tag){
 const removed=p.nodes.find(n=>n.tag===tag)
 if(removed?.id)for(const source of p.nodes)if(source.sections)delete source.sections[removed.id]
 p.nodes=p.nodes.filter(x=>x.tag!==tag)
 p.links=p.links.filter(x=>x.from!==tag&&x.to!==tag)
 changeTag(p,tag,'')
}
function networkEdges(p){
 return p.links.concat(p.loads.filter(x=>x.bus).map(x=>({from:x.bus,to:x.tag,label:'Assigned',assignment:true})))
}
if(typeof module!=='undefined')module.exports={isMcc,showFeeders,setup,drop,changeTag,networkEdges}
let focusTag=''
function btn(text,fn,cls=''){
 const b=$el('button',text,cls);b.type='button';b.onclick=fn;return b
}
function editNode(node,assign=[],asParent=false,busId=null,gear=null,child=null){
 const p=project(),dlg=$('component'),form=$('componentForm')
 $('nodeTitle').textContent=node?'Equipment details':asParent?'Add parent equipment':'Add equipment'
 const parent=form.elements.parent
 parent.replaceChildren(new Option('No upstream supply assigned',''))
 for(const n of p.nodes)if(!(node||child)||!ancestors(p.nodes,n.tag).includes((node||child).tag))parent.add(new Option(n.tag,n.tag))
 form.elements.phases.value=node?.phases||'3'
 form.querySelector('.green').textContent=assign.length?'Create and assign '+assign.length:'Save equipment'
 for(const k of ['tag','kind','notes','parent','volts','rating','area','inlet','capacity','frequency','sccr','room','busAmps','frame'])form.elements[k].value=node?.[k]||''
 for(const field of form.querySelectorAll('[name]')){
  field.disabled=false
  delete field.dataset.originalValueSet
  delete field.dataset.original
 }
 form.querySelector('.mccChoice')?.remove()
 parent.disabled=false
 form.elements.kind.required=!!gear||!!child
 if(child){
  $('nodeTitle').textContent='New supply for '+child.tag
  form.elements.volts.value=child.inlet||(/transformer|xfmr/i.test(child.kind)?'':child.volts||'')
  form.elements.phases.value=child.phases||3
  parent.value=child.parent||''
  form.querySelector('.green').textContent='Create and connect'
 }
 if(gear){
  $('nodeTitle').textContent='Connect equipment to '+gear.tag
  parent.value=gear.tag
  parent.disabled=true
  form.elements.kind.value=''
  form.elements.kind.placeholder="Select or enter equipment type"
  form.elements.volts.value=gear.volts||''
  form.elements.phases.value=gear.phases||3
  form.querySelector('.green').textContent='Create and connect'
  const options=p.nodes.filter(item=>item.parent!==gear.tag&&!ancestors(p.nodes,gear.tag).includes(item.tag))
  if(options.length){
   const choice=$el('label','Downstream equipment','mccChoice'),select=$el('select')
   select.add(new Option('Create new equipment',''))
   for(const item of options)select.add(new Option(item.tag+' · '+(item.parent?'Move from '+item.parent:'Unassigned'),item.id))
   choice.append(select)
   form.querySelector('.pair').before(choice)
   select.onchange=()=>{
    const item=options.find(x=>x.id===select.value)
    for(const field of form.querySelectorAll('[name]')){
     if(field===parent)continue
     if(!field.dataset.originalValueSet){field.dataset.originalValueSet='1';field.dataset.original=field.value}
     field.disabled=!!item
     field.value=item?(item[field.name]??''):field.dataset.original
    }
    form.elements.kind.dispatchEvent(new Event('change'))
    form.querySelector('.green').textContent=item?'Connect equipment':'Create and connect'
   }
  }
 }
 const section=document.createElement('select')
 const label=document.createElement('label')
 label.append('Bus section',section)
 form.querySelector('.busChoice')?.remove()
 label.className='busChoice'
 parent.closest('label').after(label)
 function refreshSections(){
  const source=p.nodes.find(n=>n.tag===parent.value)
  const buses=source?.buses||[]
  section.replaceChildren()
  label.hidden=!buses.length
  section.required=!!buses.length
  if(buses.length>1)section.add(new Option('Choose bus…',''))
  for(const b of buses)section.add(new Option(b.name,b.id))
  const previous=source?.sections?.[(node||child)?.id]||busId
  if(buses.some(b=>b.id===previous))section.value=previous
 }
 parent.onchange=refreshSections
 refreshSections()
 form.elements.ratingRole.value=node&&hasMainTrip(p,node)?'trip':'limit'
 setupTypeMenu(form,node)
 const busLabel=form.elements.busAmps.closest('label')
 const singleBus=node?.buses?.length===1
 busLabel.hidden=!!node?.buses&&!singleBus
 if(singleBus)form.elements.busAmps.value=node.buses[0].rating||node.busAmps||''
 busLabel.firstChild.textContent=asParent?'First bus rating (A)':'Bus rating (A)'
 $('deleteNode').hidden=!node
 $('deleteNode').onclick=()=>{
  if(!confirm('Remove this item and its connections? Assigned loads will return to Unassigned.'))return
  change(()=>drop(p,node.tag));dlg.close()
 }
 form.onsubmit=e=>{
  e.preventDefault()
  const x=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]))
  if(gear){
   const existing=form.querySelector('.mccChoice select')?.value
   if(existing){
    const item=p.nodes.find(n=>n.id===existing)
    if(!item||ancestors(p.nodes,gear.tag).includes(item.tag))return
    if(item.parent&&!confirm('Move '+item.tag+' from '+item.parent+' to '+gear.tag+'?'))return
    change(()=>{
     makeParent(gear)
     placeChild(p,gear,item,section.value||gear.buses[0].id)
     activeSupply='';activeParent=gear.id
    })
    dlg.close()
    return
   }
   x.parent=gear.tag
  }
  if(child){
   if(!x.kind)return alert('Enter an equipment type.')
   if(x.parent&&ancestors(p.nodes,x.parent).includes(child.tag))return alert('That connection would create a supply loop.')
   const need=child.inlet||(/transformer|xfmr/i.test(child.kind)?null:child.volts)
   const input=x.inlet||(/transformer|xfmr/i.test(x.kind)?null:x.volts)
   const source=p.nodes.find(y=>y.tag===x.parent)
   if(x.volts&&need&&+x.volts!==+need)return alert('Check output voltage. '+child.tag+' requires '+need+' V at its input.')
   if(input&&source?.volts&&+input!==+source.volts)return alert('Check input voltage. '+source.tag+' supplies '+source.volts+' V.')
  }
  if(gear&&!x.kind)return alert('Choose or enter an equipment type.')
  if(!x.tag||x.tag.toLowerCase()==='unassigned'||[...p.nodes,...p.loads].some(y=>y!==node&&y.tag.toLowerCase()===x.tag.toLowerCase()))return alert('Choose a unique equipment tag.')
  if(!x.capacity)x.capacity=''
  if(x.parent&&node&&ancestors(p.nodes,x.parent).includes(node.tag))return alert('That connection would create a supply loop.')
  if(x.rating&&x.capacity)return alert('Enter either kVA or A so the limiting rating is clear.')
  if(x.rating&&!x.volts)return alert('Enter output voltage to convert current to kVA.')
  if(assign.length)$('busFilter').value=''
  focusTag=x.tag
  change(()=>{
   if(node){
    if(node.parent!==x.parent)clearBus(p,node)
    changeTag(p,node.tag,x.tag);Object.assign(node,x)
    if(singleBus)node.buses[0].rating=+x.busAmps||null
   }else{
    x.id=crypto.randomUUID()
    if(asParent){makeParent(x);activeParent=x.id;activeSupply=''}
    else if(gear){activeParent=gear.id;activeSupply=''}
    else if(page==='equipment')activeSupply=x.id
    p.nodes.push(x)
   }
   const source=p.nodes.find(c=>c.tag===x.parent)
   if(source){
    makeParent(source)
    source.sections[(node||x).id]=section.value||source.buses[0].id
   }
   if(child){
    makeParent(x)
    placeChild(p,x,child,x.buses[0].id)
    activeSupply='';activeParent=x.id
   }
   for(const row of assign)row.bus=x.tag
  })
  dlg.close()
 }
 dlg.showModal()
}
function references(p,box){
 const items=[...p.nodes,...p.loads],edges=networkEdges(p).concat(p.nodes.filter(n=>n.parent).map(n=>({from:n.parent,to:n.tag,label:"Primary supply",primary:true})))
 const sel=items.find(x=>x.tag===focusTag)||items[0]
 focusTag=sel?.tag||''
 box.replaceChildren()
 const head=$el('div',null,'row')
 head.append($el('p','Reference links are excluded from demand. Set primary supply in equipment details.'))
 box.append(head)
 if(!sel){box.append($el('p','Start with any equipment or add loads. You can connect them later.'));return}
 const picker=$el('select');picker.setAttribute('aria-label','Focus on equipment or load')
 for(const x of items)picker.add(new Option(x.tag+'  ·  '+(x.kind||x.type||'Equipment'),x.tag,false,x===sel))
 picker.onchange=()=>{focusTag=picker.value;references(p,box)}
 box.append(picker)
 const map=$el('div',null,'map')
 const select=tag=>{focusTag=tag;references(p,box)}
 const column=incoming=>{
  const col=$el('div');col.append($el('small',incoming?'INCOMING':'OUTGOING'))
  for(const e of edges.filter(x=>x[incoming?'to':'from']===focusTag)){
   const tag=e[incoming?'from':'to']
   const row=$el('div',null,'linkrow')
   const link=btn(tag,()=>select(tag))
   link.append($el('span',e.label||'Connection'))
   const cut=btn('×',()=>change(()=>{
    if(e.primary){const child=p.nodes.find(x=>x.tag===e.to);clearBus(p,child);child.parent=''}
    else if(e.assignment)p.loads.find(x=>x.tag===e.to).bus=''
    else p.links.splice(p.links.indexOf(e),1)
   }))
   cut.title='Disconnect '+e.from+' → '+e.to;cut.setAttribute('aria-label',cut.title)
   row.append(link,cut);col.append(row)
  }
  if(col.children.length===1)col.append($el('p','No connection'))
  return col
 }
 const mid=$el('div',null,'focus')
 const isLoad=p.loads.includes(sel)
 mid.append($el('small',sel.kind||sel.type||'Equipment'),$el('h2',focusTag),$el('p',sel.description||sel.notes||''),btn('Edit',()=>isLoad?edit('load',p.loads.indexOf(sel)):editNode(sel)))
 map.append(column(true),mid,column(false));box.append(map)
 if(items.length>1){
  const form=$el('form',null,'connect')
  const from=$el('select'),to=$el('select'),label=$el('input')
  for(const [s,n] of [[from,'From'],[to,'To']]){
   s.setAttribute('aria-label',n)
   for(const x of items)s.add(new Option(x.tag,x.tag))
  }
  from.value=focusTag;to.value=items.find(x=>x!==sel).tag
  label.placeholder='Connection label';label.maxLength=80;label.setAttribute('aria-label','Connection label')
  const go=$el('button','Connect','green')
  form.append(from,$el('b','→'),to,label,go)
  form.onsubmit=ev=>{
   ev.preventDefault()
   const a=from.value,b=to.value,c=label.value.trim()
   if(a===b)return alert('Choose two different endpoints.')
   const target=p.loads.find(x=>x.tag===b)
   const assign=target&&!target.bus&&p.nodes.some(n=>n.tag===a)&&!c
   if(edges.some(x=>x.from===a&&x.to===b&&(x.label===c||x.assignment&&!c)))return alert('Already connected. Give a parallel link a distinct label.')
   focusTag=a
   change(()=>{if(assign)target.bus=a;else p.links.push({from:a,to:b,label:c})})
  }
  box.append(form)
 }
 box.append($el('p','An unlabeled connection from equipment to an unassigned load sets its primary supply. Other links document topology only. Select a neighbor to follow a path. No power flow or switching validation.'))
}



function setupTypeMenu(form,node){
 const {rating,ratingRole}=form.elements
 let chosen=!!(node?.ratingRole||node?.rating)
 const updateLabel=()=>{rating.closest('label').firstChild.textContent=ratingRole.value==='trip'?'Main breaker trip (A)':'Current limit (A)'}
 ratingRole.onchange=()=>{chosen=true;updateLabel()}
 const input=form.elements.kind, list=$('typeList'),toggle=$('typeToggle')
 const types=[...new Set([...$('kinds').options].map(o=>o.value).concat(project().nodes.map(n=>n.kind).filter(Boolean)))]
 let active=-1
 function close(){
  list.hidden=true;active=-1
  input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant')
 }
 function adapt(){
  const distribution=/^(mcc|pdp|switchgear|switchboard|panelboard|motor control cent(er|re))$/i.test(input.value.trim())
  for(const field of [form.elements.capacity,form.elements.inlet]){
   const hidden=distribution&&!field.value
   field.closest('label').hidden=hidden
   field.disabled=hidden||input.disabled
  }
  if(!chosen)ratingRole.value=distribution?'trip':'limit'
  updateLabel()
  toggle.disabled=input.disabled
 }
 function show(filter=''){
  close();list.replaceChildren()
  for(const type of types.filter(t=>t.toLowerCase().includes(filter.toLowerCase()))){
   const option=$el('div',type)
   option.id='typeOption'+list.children.length
   option.setAttribute('role','option')
   option.onmousedown=e=>e.preventDefault()
   option.onclick=()=>{input.value=type;adapt();input.focus();close()}
   list.append(option)
  }
  list.hidden=!list.children.length
  input.setAttribute('aria-expanded',String(!list.hidden))
 }
 input.oninput=()=>{show(input.value);adapt()}
 input.onchange=adapt
 input.onclick=()=>show()
 input.onblur=close
 toggle.onmousedown=e=>e.preventDefault()
 toggle.onclick=()=>{input.focus();if(list.hidden)show();else close()}
 input.onkeydown=e=>{
  if(e.key==='Escape'&&!list.hidden){e.preventDefault();close();return}
  if(e.key==='Enter'&&!list.hidden&&active>=0){e.preventDefault();list.children[active].click();return}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return
  e.preventDefault();if(list.hidden)show()
  active=active<0?(e.key==='ArrowDown'?0:list.children.length-1):(active+(e.key==='ArrowDown'?1:-1)+list.children.length)%list.children.length
  Array.from(list.children).forEach((el,i)=>el.setAttribute('aria-selected',String(active===i)))
  const opt=list.children[active];input.setAttribute('aria-activedescendant',opt.id);opt.scrollIntoView({block:'nearest'})
 }
 close();adapt()
}
