// Each immediate feeder contributes its downstream rows once, without local margins.
function feederGroups(p,n,a){
 const groups=(n.splitBus?['Left','Right','Pending']:['Main']).map(side=>({side,items:[],rating:Number(side==='Main'?n.busAmps:n[side+'Rating'])||null}))
 const div=Number(n.phases||3)===3&&a.match?1.732:Math.sqrt(Number(n.phases||3))
 function values(rows){
  const {totals}=scenarios(p,rows)
  return a.results.map(({key,amps})=>{
   const t=totals[key]
   return {...t,amps:amps==null?null:t.kva*1000/n.volts/div}
  })
 }
 function add(item,rows,child){
  const group=groups.find(g=>g.side===n.sections?.[item.id])||groups.at(-1)
  group.items.push({item,child,rows,values:values(rows)})
 }
 for(const child of p.nodes.filter(c=>c.parent===n.tag))add(child,studyNode(p,child).rows,true)
 for(const x of p.loads.filter(x=>x.bus===n.tag))add(x,[x],false)
 for(const g of groups){
  g.values=values(g.items.flatMap(i=>i.rows))
  g.peak=g.values[0].amps==null?null:Math.max(...g.values.map(v=>v.amps))
 }
 return groups.filter(g=>g.side!=='Pending'||g.items.length)
}
function distributionSheet(p,n,a,box){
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
 const split=choice('Bus layout',[['single','Single bus'],['split','Left / right']],n.splitBus?'split':'single')
 const left=number('Left bus (A)',n.LeftRating,.001),right=number('Right bus (A)',n.RightRating,.001)
 function refresh(){
  const custom=mode.value==='custom'
  const source=custom?{growth:n.growth??p.growth,spare:n.spare??p.spare}:localAllowances(p,{...n,allowanceMode:mode.value})
  growth.disabled=spare.disabled=!custom
  growth.value=source.growth||0;spare.value=source.spare||0
 }
 function layout(){for(const el of [left,right])el.parentElement.hidden=el.disabled=split.value!=='split'}
 mode.onchange=refresh;split.onchange=layout;refresh();layout()
 const save=$el('button','Apply','green')
 save.disabled=true
 controls.oninput=controls.onchange=()=>{save.disabled=false}
 controls.append(save)
 controls.onsubmit=e=>{
  e.preventDefault()
  change(()=>{
   n.allowanceMode=mode.value
   if(mode.value==='custom'){n.growth=+growth.value;n.spare=+spare.value}
   n.splitBus=split.value==='split'
   if(n.splitBus){n.LeftRating=+left.value;n.RightRating=+right.value}
  })
 }
 box.append(controls)
 box.append($el('p','Auto uses project defaults at the top of each supply chain and zero below it. Custom values apply only to this sheet.'))
 const actions=$el('div',null,'row')
 actions.append($el('h3','Outgoing feeders & direct loads'))
 const connect=$el('select')
 connect.setAttribute('aria-label','Connect downstream equipment')
 connect.add(new Option('Connect equipment…',''))
 for(const c of p.nodes)if(!c.parent&&!ancestors(p.nodes,n.tag).includes(c.tag))connect.add(new Option(c.tag,c.id))
 connect.onchange=()=>{
  const child=p.nodes.find(c=>c.id===connect.value)
  if(child)change(()=>{child.parent=n.tag})
 }
 if(connect.options.length>1)actions.append(connect)
 actions.append(btn('＋ New feeder',()=>{editNode();$('componentForm').elements.parent.value=n.tag}))
 box.append(actions)
 box.append($el('p','Each row uses this supply’s voltage and excludes downstream allowances. Open a feeder tag to inspect its distribution sheet.'))
 const one=x=>x==null?'—':x.toFixed(1)
 for(const g of feederGroups(p,n,a)){
  const pending=g.side==='Pending'
  if(n.splitBus)box.append($el('h3',pending?'Assign a bus · included in combined demand only':g.side+' bus · '+g.rating+' A',pending?'bad':''))
  if(!g.items.length){box.append($el('p','No feeders or direct loads assigned.'));continue}
  const groupIndex=box.querySelectorAll('.feeders').length
  const scroller=$el('div',null,'scroll feeders'),table=$el('table'),h=table.createTHead().insertRow(),body=table.createTBody()
  scroller.append(table);box.append(scroller)
  for(const title of ['Tag / description',...(n.splitBus?['Bus']:[]),...a.results.map(x=>x.label)])h.append($el('th',title))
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
  for(const {item,child,values} of g.items){
   const row=body.insertRow(),cell=row.insertCell()
   cell.append(child?btn(item.tag,()=>{activeSupply=item.id;drawNetwork(p)},'textBtn'):$el('b',item.tag),$el('small',child?item.kind||'Equipment':item.description||'Direct load'))
   if(n.splitBus){
    const pick=$el('select')
    pick.setAttribute('aria-label','Bus for '+item.tag)
    for(const side of ['Pending','Left','Right'])pick.add(new Option(side,side,false,side===g.side))
    pick.onchange=()=>{
     const pos=scroller.scrollTop
     change(()=>{n.sections??={};n.sections[item.id]=pick.value})
     const same=box.querySelectorAll('.feeders')[groupIndex]
     if(same)same.scrollTop=pos
    }
    row.insertCell().append(pick)
   }
   appendValues(row,values)
  }
  const total=table.createTFoot().insertRow()
  total.insertCell().textContent=pending?'Unassigned total':g.side+' bus total'
  if(n.splitBus)total.insertCell()
  appendValues(total,g.values,true)
 }
}
