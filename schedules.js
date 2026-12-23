const bookGear={"18-SWG/00-00-01":["480V NORMAL SWITCHGEAR",60,65,{"16-MCC/1N-10C-01":["1\n1200AF","LV NORMAL POWER MCC","C","",20],"16-MCC/1N-10C-02":["2\n1200AF","LV NORMAL POWER MCC","C","",21],"16-MCC/20-9D-01":["3\n1200AF","LV NORMAL POWER MCC","C","",22],"18-PDP/00-00-01":["4\n1200AF","Power Distribution Panel","C","",23],"18-SWG/00-00-04":["5\n1600AF","480V EMERGENCY SWITCHGEAR","C","",24],"17-PDP/00-00-01":["6\n1200AF","Power Distribution Panel","C","",25],"spare26":["7\n1200AF","","","",26],"spare27":["8\n1200AF","","","",27],"16-MCC/2N-8K-01":["9\n1200AF","LV NORMAL POWER MCC","C","",39],"16-MCC/2N-8K-02":["10\n1200AF","LV NORMAL POWER MCC","C","",40],"16-MCC/20-3D-01":["11\n1200AF","LV NORMAL POWER MCC","C","",41],"16-MCC/30-7K-01":["12\n1200AF","LV NORMAL POWER MCC","C","",42],"18-SWG/00-00-06":["13\n1600AF","480V STANDBY SWITCHGEAR","C","",43],"16-MCC/40-11E-01":["14\n1200AF","LV NORMAL POWER MCC","C","",44],"spare45":["15\n1200AF","","","",45],"spare46":["16\n1200AF","","","",46]}],"18-SWG/00-00-04":["480V EMERGENCY SWITCHGEAR",60,65,{"16-EMCC/40-7K-01":["1\n1200AF","LV EMERGENCY POWER MCC","C","",20],"16-EMCC/40-7K-02":["2\n12000AF","LV EMERGENCY POWER MCC","C","",21]}],"18-SWG/00-00-06":["480V STANDBY SWITCHGEAR",60,65,{"16-EPDP/20-7K-01":["1\n1200AF","LV EMERGENCY PDP - COLD ROOM","C","",20]}]}, bookMotorA={"1":2.1,"2":3.4,"3":4.8,"5":7.6,"10":14,"15":21,"20":27,"25":34,"30":40,"40":52,"50":65,"60":77,"75":94.625,"100":124,"105":131.06341463414634,"0.75":1.6,"0.5":1.1,"7.5":11,"1.5":3,"5.6":7.6,"0.33":0.7600000000000001}
function connectionCount(feeders,loads){
 const parts=[]
 if(feeders)parts.push(feeders+' feeder'+(feeders===1?'':'s'))
 if(loads)parts.push(loads+' direct load'+(loads===1?'':'s'))
 return parts.join(' · ')||'No connections'
}
function gearScheduleData(p,n){
 const a=equipmentStudy(p,n),groups=feederGroups(p,n,a),meta=p.factors._workbook&&isSwitchgear(n)?bookGear[n.tag]:null
 const display=z=>({...z,pf:z.kva?z.kw/z.kva:null})
 for(const g of groups){
  g.lines=g.items.map(({item,direct,values},i)=>{
   const [slot,description,duty,comment]=meta?.[3]?.[item.tag]||[]
   return {item,direct,slot:slot||String(i+1),description:description||item.description||item.kind||item.type,duty:duty||item.service||'—',comment:comment||item.comments||'',cases:values.map(display)}
  })
  g.spares=Object.entries(meta?.[3]||{}).filter(([k,r])=>k.startsWith('spare')&&groups.indexOf(g)===(r[4]<38?0:1)).map(([,r])=>r[0])
  g.cases=g.values.map(display)
 }
 const cases=a.results.map(display),peak=cases[a.results.indexOf(a.operating)]||cases[0]
 return {a,groups,cases,peak,...localAllowances(p,n),design:display(a.study.z),meta}
}
function renderGearSchedule(p,n,box){
 // A single section with only direct loads keeps the detailed nameplate schedule.
 if(n.buses.length===1&&!hasFeeders(p,n))return mccSheet(p,n,equipmentStudy(p,n),box)
 const {a,groups,cases,peak,growth,spare,design,meta}=gearScheduleData(p,n)
 const seasons=['Summer Load','Peak Summer Load','Winter Load','Peak Winter Load']
 const number=(x,d=2)=>Number.isFinite(x)?x.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—'
 const percent=x=>Number.isFinite(x)?number(x,1)+'%':'—'
 const wrap=$el('div',null,'gearBook'),scroll=$el('div',null,'gearScroll'),t=$el('table')
 const cell=(r,value,span=1,cls='',type='td')=>{
  const c=$el(type,value,cls);c.colSpan=span;r.append(c);return c
 }
 wrap.append($el('h2',n.tag+' · '+(meta?.[0]||n.kind||'Equipment')),equipmentInfo(p,n,a,meta))
 if(!a.match&&n.notes)wrap.append($el('p',n.notes))
 for(const issue of a.issues)wrap.append($el('p',issue,'bad'))
 const head=t.createTHead(),h=head.insertRow(),sub=head.insertRow()
 for(const s of ['No. / AF','Equipment Tag No.','Equipment Description','Duty Cycle','Phase','Voltage'])cell(h,s,1,'','th').rowSpan=2
 seasons.forEach((name,i)=>{
  cell(h,name,4,'season'+i,'th')
  for(const field of ['PF','kW','kVAR','Amps'])cell(sub,field,1,'season'+i,'th')
 })
 const columns=22
 for(const g of groups){
  const b=t.createTBody()
  const direct=g.lines.filter(l=>l.direct).length
  const section=groups.length>1||g.name!=='Bus A'?g.name+' · '+(g.rating?g.rating+' A · ':''):''
  cell(b.insertRow(),section+connectionCount(g.lines.length-direct,direct),columns,'busBand','th')
  for(const l of g.lines){
   const r=b.insertRow(),item=l.item
   cell(r,l.slot,1,'slot')
   cell(r,'',1,'tagCell').append(btn(item.tag,()=>l.direct?edit('load',p.loads.indexOf(item)):openRecord(item),'textBtn'))
   for(const s of [l.description,l.duty,l.direct?item.phase:item.phases,l.direct?item.voltage:item.volts])cell(r,s??'—')
   for(const z of l.cases)for(const k of ['pf','kw','kvar','amps'])cell(r,number(z[k]))
  }
  for(const slot of g.spares){
   const r=b.insertRow();cell(r,slot,1,'slot');cell(r,'SPARE',1,'tagCell');cell(r,'',columns-2)
  }
  const r=b.insertRow();r.className='subTotal';cell(r,'Total',6)
  for(const z of g.cases)for(const k of ['pf','kw','kvar','amps'])cell(r,number(z[k]))

  for(const [label,format] of [
   ['Apparent power',z=>number(z.kva)+' kVA'],['Power factor',z=>percent(z.pf==null?null:z.pf*100)],
   ['Bus loading',z=>g.rating&&z.amps!=null?percent(z.amps/g.rating*100):'—'],
   ['Bus spare',z=>g.rating&&z.amps!=null?percent(100-z.amps/g.rating*100):'—'],
   ['Total amps',z=>z.amps==null?'—':number(z.amps,1)+' A']]){
    const r=b.insertRow();r.className='metric';cell(r,label,6)
    for(const z of g.cases)cell(r,format(z),4)

   }
 }
 scroll.append(t);wrap.append(scroll)
 const panel=(title,lines)=>{
  const table=$el('table',null,'gearSummary'),h=table.createTHead().insertRow()
  for(const label of [title,'kW','kVAR','kVA','Amps'])cell(h,label,1,'','th')
  const b=table.createTBody()
  for(const [label,z,bold] of lines){
   const r=b.insertRow();if(bold)r.className='subTotal'
   cell(r,label);for(const k of ['kw','kvar','kva','amps'])cell(r,number(z[k]))
  }
  const w=$el('div',null,'scroll');w.append(table);wrap.append(w)
 }
 const basis=a.match&&groups.length>1?'Sum of bus kVA (workbook)':'Combined kW and kVAR'
 wrap.append($el('h3',(n.kind||'Equipment')+' totals'),$el('p',basis+' · Growth '+percent(growth)+' · Spare '+percent(spare)))
 panel('Operating condition',[...cases.map((z,i)=>[seasons[i],z]),
  ['Worst case · '+seasons[cases.indexOf(peak)],peak,true],
  ['Worst case with growth and spare',design,true]])
 if(a.rows.length){
  const d=$el('details'),table=$el('table'),head=table.createTHead().insertRow()
  d.append($el('summary','Direct loads · '+a.rows.length+' · factors and assignments'))
  for(const label of ['Load','NEC factor','kW','kvar','A',''])cell(head,label,1,'','th')
  const body=table.createTBody()
  for(const {x,nec:z} of a.rows){
   const r=body.insertRow()
   cell(r,x.tag);cell(r,'').append(factorDisplay(x,z))
   for(const value of [z.kw,z.kvar,a.valid?z.amps:null])cell(r,number(value))
   cell(r,'').append(btn('Unassign',()=>change(()=>{p.loads.find(y=>y.id===x.id).bus=''}),'textBtn'))
  }
  d.append(table,estimateNote(a));wrap.append(d)
 }
 if(groups.some(g=>g.pending)){
  const msg=$el('p','Items awaiting a bus assignment count toward equipment totals only. ','bad')
  msg.append(btn('Assign sections',()=>openRecord(n,true),'textBtn'))
  wrap.prepend(msg)
 }
 box.append(wrap)
}

