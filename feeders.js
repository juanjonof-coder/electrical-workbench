function clearBus(p,child){
 const old=p.nodes.find(n=>n.tag===child.parent)
 if(old?.sections)delete old.sections[child.id]
}
function placeChild(p,n,child,bus){
 clearBus(p,child)
 child.parent=bus?n.tag:''
 if(bus)n.sections[child.id]=bus
}
function feederGroups(p,n,a){
 if(a.groups)return a.groups
 const groups=n.buses.map(bus=>({...bus,items:[]}))
 const pending={pending:true,name:'Choose a bus',items:[]}
 const div=Number(n.phases||3)===3&&a.match?1.732:Math.sqrt(Number(n.phases||3))
 function values(rows){
  const {totals}=scenarios(p,rows)
  return a.results.map(({key,amps})=>{
   const t=totals[key]
   return {...t,amps:amps==null?null:t.kva*1000/n.volts/div}
  })
 }
 // Partition by first connection. A child represents its entire subtree once.
 function add(item,rows,direct){
  const group=groups.find(b=>b.id===n.sections?.[item.id])||(groups.length===1?groups[0]:pending)
  const cases=values(rows)
  // This source reference changes winter kvar only. The feeder's PF and A
  // still refer to winter as they do in the original worksheet.
  const source=a.match&&n.winterReferences?.[item.id]
  if(source)cases[2].kvar=cases[3].kvar
  group.items.push({item,direct,rows,values:cases,source})
 }
 for(const item of p.nodes)if(item.parent===n.tag)add(item,studyNode(p,item).rows,false)
 for(const load of p.loads)if(load.bus===n.tag)add(load,[load],true)
 if(pending.items.length)groups.push(pending)
 for(const g of groups){
  g.values=a.results.map((_,j)=>{
   const kw=g.items.reduce((s,i)=>s+i.values[j].kw,0)
   const kvar=g.items.reduce((s,i)=>s+i.values[j].kvar,0)
   const kva=Math.hypot(kw,kvar)
   return {kw,kvar,kva,amps:a.valid?kva*1000/n.volts/div:null}
  })
  g.peak=g.values[0].amps==null?null:Math.max(...g.values.map(v=>v.amps))
 }
 return groups
}
function connections(p,n){
 return [...p.nodes.filter(c=>c.parent===n.tag),...p.loads.filter(x=>x.bus===n.tag)]
}
function busEditor(p,n,bus){
 const dlg=$el('dialog'),form=$el('form'),head=$el('div',null,'row')
 head.append($el('h2',bus?'Edit bus section':'Add bus section'),btn('Close',()=>dlg.close()))
 form.append(head)
 function field(label,type,value){
  const l=$el('label',label),input=$el('input')
  Object.assign(input,{type,value});l.append(input);form.append(l);return input
 }
 let i=n.buses.length
 const next=()=> 'Bus '+(i<26?String.fromCharCode(65+i):String(i+1))
 while(n.buses.some(b=>b.name===next()))i++
 const name=field('Section name','text',bus?.name||next())
 name.required=true;name.maxLength=60
 const rating=field('Bus rating (A)','number',bus?.rating||'')
 rating.min='0.001';rating.step='any'
 const error=$el('p','','bad'),actions=$el('div',null,'row')
 if(bus&&n.buses.length>1)actions.append(btn('Remove section',()=>{
  if(connections(p,n).some(c=>n.sections[c.id]===bus.id)){
   error.textContent='Move or disconnect the loads and equipment before removing this section.';return
  }
  change(()=>{n.buses=n.buses.filter(b=>b!==bus);syncBusRating(n)})
  dlg.close()
 }))
 actions.append($el('button',bus?'Save section':'Add section','green'))
 form.append(error,actions)
 form.onsubmit=e=>{
  e.preventDefault()
  const title=name.value.trim()
  if(!title||n.buses.some(b=>b!==bus&&b.name.toLowerCase()===title.toLowerCase())){
   error.textContent='Enter a unique section name.';return
  }
  change(()=>{
   if(!bus&&n.buses.length===1)for(const c of connections(p,n))n.sections[c.id]=n.buses[0].id
   const fields={name:title,rating:+rating.value||null}
   if(bus)Object.assign(bus,fields)
   else n.buses.push({id:crypto.randomUUID(),...fields})
   syncBusRating(n)
  })
  dlg.close()
 }
 dlg.append(form);document.body.append(dlg);dlg.onclose=()=>dlg.remove();dlg.showModal();name.select()
}
function syncBusRating(n){
 n.busAmps=n.buses.length===1?n.buses[0].rating:null
}
function allowanceForm(p,n,box){
 const controls=$el('form',null,'allowances')
 function field(title,el){
  const label=$el('label',title);label.append(el);controls.append(label)
  return el
 }
 function choice(title,options,current){
  const el=field(title,$el('select'))
  for(const [id,text] of options)el.add(new Option(text,id,false,current===id))
  return el
 }
 function number(title,value,min=0){
  const el=field(title,$el('input'))
  Object.assign(el,{type:'number',step:'any',min,required:true,value:value??''})
  if(!min)el.max=1000
  return el
 }
 const local=localAllowances(p,n)
 const mode=choice('Design allowances',[['auto',n.parent?'Auto · Off':'Auto · Project'],['off','Off'],['project','Project defaults'],['custom','Custom']],n.allowanceMode||'auto')
 const growth=number('Growth (%)',local.growth),spare=number('Spare (%)',local.spare)
 function refresh(){
  const custom=mode.value==='custom'
  const source=custom?{growth:n.growth??p.growth,spare:n.spare??p.spare}:localAllowances(p,{...n,allowanceMode:mode.value})
  growth.disabled=spare.disabled=!custom
  growth.value=source.growth||0;spare.value=source.spare||0
 }
 mode.onchange=refresh;refresh()
 const save=$el('button','Apply','green')
 save.disabled=true
 controls.oninput=controls.onchange=()=>{save.disabled=false}
 controls.append(save)
 controls.onsubmit=e=>{
  e.preventDefault()
  change(()=>{
   n.allowanceMode=mode.value
   if(mode.value==='custom'){n.growth=+growth.value;n.spare=+spare.value}
  })
 }
 box.append(controls)
 box.append($el('p','Auto uses project defaults at the top of each supply chain and zero below it. Custom values apply only to this sheet.'))
}
function distributionSheet(p,n,a,box){
 const actions=$el('div',null,'row')
 actions.append($el('h3','Bus sections'),btn('＋ Add bus section',()=>busEditor(p,n),'green'))
 box.append(actions)
 if(a.rows.length){
  const direct=$el('p',a.rows.length+' direct load'+(a.rows.length===1?'':'s')+' on '+n.tag+' · ')
  direct.append(btn('View equipment sheet',()=>openRecord(n,false),'textBtn'))
  box.append(direct)
 }
 const one=x=>x==null?'—':x.toFixed(1)
 const available=p.nodes.filter(c=>!c.parent&&!ancestors(p.nodes,n.tag).includes(c.tag))
 for(const g of feederGroups(p,n,a)){
  const pending=g.pending,header=$el('div',null,'row busHead')
  header.append($el('h3',g.name+(pending?'':g.rating?' · '+g.rating+' A':' · Unrated'),pending?'bad':''))
  if(!pending){
   const connect=$el('select')
   connect.setAttribute('aria-label','Connect to '+g.name)
   connect.add(new Option('Connect equipment…',''))
   for(const c of available)connect.add(new Option(c.tag,c.id))
   connect.add(new Option('＋ New equipment','new'))
   connect.onchange=()=>{
    if(connect.value==='new'){
     connect.value=''
     editNode(null,[],false,g.id)
     $('componentForm').elements.parent.value=n.tag
     return
    }
    const child=available.find(c=>c.id===connect.value)
    if(child)change(()=>placeChild(p,n,child,g.id))
   }
   header.append(connect,btn('Edit section',()=>busEditor(p,n,n.buses.find(b=>b.id===g.id))))
  }
  box.append(header)
  if(pending)box.append($el('p','Included in equipment totals. Choose a section for each item to complete bus totals.','bad'))
  if(!g.items.length){box.append($el('p','No connections.'));continue}
  const scroller=$el('div',null,'scroll feeders'),table=$el('table'),h=table.createTHead().insertRow(),body=table.createTBody()
  scroller.append(table);box.append(scroller)
  for(const title of ['Tag / description','Bus',...a.results.map(x=>x.label)])h.append($el('th',title))
  function appendValues(row,values,total=false){
   for(const t of values){
    const td=row.insertCell()
    td.append($el('b',fmt(t.kva)+' kVA · '+one(t.amps)+' A'),$el('small',fmt(t.kw)+' kW · '+fmt(t.kvar)+' kvar · PF '+(t.kva?(t.kw/t.kva).toFixed(3):'—')))
    const u=total&&utilization(t.amps,g.rating)
    if(u){
     td.append($el('small',one(u.used)+'% loaded · '+one(Math.abs(u.free))+(u.free<0?'% over':'% spare')))
     if(u.remaining<0)td.classList.add('overLimit')
    }
   }
  }
  for(const {item,values,direct} of g.items){
   const row=body.insertRow(),cell=row.insertCell()
   cell.append(btn(item.tag,()=>direct?edit('load',p.loads.indexOf(item)):openRecord(item),'textBtn'),$el('small',direct?item.description||'Direct load':item.kind||'Equipment'))
   const pick=$el('select')
   pick.setAttribute('aria-label','Bus for '+item.tag)
   if(pending)pick.add(new Option('Choose…',''))
   for(const b of n.buses)pick.add(new Option(b.name,b.id,false,b.id===g.id))
   pick.add(new Option('Disconnect',''))
   pick.onchange=()=>change(()=>{
    if(!direct)placeChild(p,n,item,pick.value)
    else if(pick.value)n.sections[item.id]=pick.value
    else item.bus=''
   })
   row.insertCell().append(pick)
   appendValues(row,values)
  }
  const total=table.createTFoot().insertRow()
  total.insertCell().textContent=pending?'Unassigned total':g.name+' total'
  total.insertCell()
  appendValues(total,g.values,true)
 }
 if(a.adjusted)box.append($el('p',a.basis+' · '+fmt(a.adjusted.kva)+' kVA · '+(a.valid?fmt(a.adjusted.amps)+' A':'Current pending')))
 allowanceForm(p,n,box)
}
if(typeof module!=='undefined'){
 var {scenarios}=require('./engine.js'),{studyNode}=require('./topology.js')
 module.exports={feederGroups}
}
