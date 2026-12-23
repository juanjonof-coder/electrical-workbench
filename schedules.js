const bookGear={"18-SWG/00-00-01":["480V NORMAL SWITCHGEAR",60,65,{"16-MCC/1N-10C-01":["1\n1200AF","LV NORMAL POWER MCC","C","",20],"16-MCC/1N-10C-02":["2\n1200AF","LV NORMAL POWER MCC","C","",21],"16-MCC/20-9D-01":["3\n1200AF","LV NORMAL POWER MCC","C","",22],"18-PDP/00-00-01":["4\n1200AF","Power Distribution Panel","C","",23],"18-SWG/00-00-04":["5\n1600AF","480V EMERGENCY SWITCHGEAR","C","",24],"17-PDP/00-00-01":["6\n1200AF","Power Distribution Panel","C","",25],"spare26":["7\n1200AF","","","",26],"spare27":["8\n1200AF","","","",27],"16-MCC/2N-8K-01":["9\n1200AF","LV NORMAL POWER MCC","C","",39],"16-MCC/2N-8K-02":["10\n1200AF","LV NORMAL POWER MCC","C","",40],"16-MCC/20-3D-01":["11\n1200AF","LV NORMAL POWER MCC","C","",41],"16-MCC/30-7K-01":["12\n1200AF","LV NORMAL POWER MCC","C","",42],"18-SWG/00-00-06":["13\n1600AF","480V STANDBY SWITCHGEAR","C","",43],"16-MCC/40-11E-01":["14\n1200AF","LV NORMAL POWER MCC","C","",44],"spare45":["15\n1200AF","","","",45],"spare46":["16\n1200AF","","","",46]}],"18-SWG/00-00-04":["480V EMERGENCY SWITCHGEAR",60,65,{"16-EMCC/40-7K-01":["1\n1200AF","LV EMERGENCY POWER MCC","C","",20],"16-EMCC/40-7K-02":["2\n12000AF","LV EMERGENCY POWER MCC","C","",21]}],"18-SWG/00-00-06":["480V STANDBY SWITCHGEAR",60,65,{"16-EPDP/20-7K-01":["1\n1200AF","LV EMERGENCY PDP - COLD ROOM","C","",20]}]}, bookMotorA={"1":2.1,"2":3.4,"3":4.8,"5":7.6,"10":14,"15":21,"20":27,"25":34,"30":40,"40":52,"50":65,"60":77,"75":94.625,"100":124,"105":131.06341463414634,"0.75":1.6,"0.5":1.1,"7.5":11,"1.5":3,"5.6":7.6,"0.33":0.7600000000000001}
function gearScheduleData(p,n){
 const a=equipmentStudy(p,n),groups=feederGroups(p,n,a),meta=p.factors._workbook&&isSwitchgear(n)?bookGear[n.tag]:null
 const v=+n.volts,divisor=+n.phases===1?1:a.match?1.732:Math.sqrt(3)
 const total=(kw,kvar,kva=Math.hypot(kw,kvar))=>({kw,kvar,kva,pf:kva?kw/kva:null,amps:v?kva*1000/v/divisor:null})
 const sum=(rows,scalar=false)=>total(...['kw','kvar',...(scalar?['kva']:[])].map(k=>rows.reduce((s,r)=>s+r[k],0)))
 const sourceRows=meta?.[3]||{}
 const nec=necStudy(a.study.rows,p.factors).values
 const byId=new Map(a.study.rows.map((r,i)=>{
  const z=nec[i],b=rowPower(r,p.factors).installed
  if(!meta||!a.match||r.flc||r.phase!==3||r.voltage!==480)return [r.id,z]
  const amp=r.unit==='HP'?bookMotorA[r.kw]:null
  const scale=amp!=null&&b.amps?amp/b.amps:Math.sqrt(3)/1.732
  return [r.id,total(b.kw*scale*z.factor,b.kvar*scale*z.factor)]
 }))
 for(const [idx,g] of groups.entries()){
  g.lines=g.items.map(({item,rows,values},i)=>{
   const [slot,description,duty,comment,row]=sourceRows[item.tag]||[]
   const cases=values.map(z=>total(z.kw,z.kvar))
   // Preserve the source sheet's winter reference to the peak winter kvar cell.
   if(row===43&&meta&&a.match)cases[2].kvar=cases[3].kvar
   return {item,slot:slot||String(i+1),description:description||item.kind,duty:duty||item.service||'—',comment:comment||item.comments||'',cases,nec:sum(rows.map(r=>byId.get(r.id)))}
  })
  g.spares=Object.entries(sourceRows).filter(([k,r])=>k.startsWith('spare')&&idx===(r[4]<38?0:1)).map(([,r])=>r[0])
  g.cases=a.results.map((_,j)=>sum(g.lines.map(l=>l.cases[j])))
  g.nec=sum(g.lines.map(l=>l.nec))
 }
 const cases=a.results.map((_,i)=>sum(groups.map(g=>g.cases[i]),true))
 const peak=cases.reduce((best,x)=>x.kva>best.kva?x:best)
 const {growth,spare}=localAllowances(p,n),f=(1+growth/100)*(1+spare/100)
 return {groups,cases,peak,growth,spare,design:total(peak.kw*f,peak.kvar*f,peak.kva*f),nec:sum(groups.map(g=>g.nec),true),meta}
}
function renderGearSchedule(p,n,box){
 const {groups,cases,peak,growth,spare,design,nec,meta}=gearScheduleData(p,n)
 const seasons=['Summer Load','Peak Summer Load','Winter Load','Peak Winter Load']
 const number=(x,d=2)=>Number.isFinite(x)?x.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—'
 const percent=x=>Number.isFinite(x)?number(x,1)+'%':'—'
 const wrap=$el('div',null,'gearBook'),scroll=$el('div',null,'gearScroll'),t=$el('table')
 const cell=(r,value,span=1,cls='',type='td')=>{
  const c=$el(type,value,cls);c.colSpan=span;r.append(c);return c
 }
 wrap.append($el('h2',n.tag+' · '+(meta?.[0]||n.kind)), $el('p',[n.area,n.volts&&n.volts+' V',(n.frequency||meta?.[1])&&(n.frequency||meta[1])+' Hz',n.sccr&&n.sccr+' kA SCCR',meta&&meta[2]+' kA AIC'].filter(Boolean).join('  ·  ')))
 const head=t.createTHead(),h=head.insertRow(),sub=head.insertRow()
 for(const s of ['No. / AF','Equipment Tag No.','Equipment Description','Duty Cycle','Phase','Voltage'])cell(h,s,1,'','th').rowSpan=2
 seasons.forEach((name,i)=>{
  cell(h,name,4,'season'+i,'th')
  for(const field of ['PF','kW','kVAR','Amps'])cell(sub,field,1,'season'+i,'th')
 })
 for(const g of groups){
  const b=t.createTBody()
  cell(b.insertRow(),g.name+'  ·  '+(g.rating?g.rating+' A  ·  ':'')+g.lines.length+' feeders',22,'busBand','th')
  for(const l of g.lines){
   const r=b.insertRow(),item=l.item
   cell(r,l.slot,1,'slot')
   cell(r,'',1,'tagCell').append(btn(item.tag,()=>openRecord(item),'textBtn'))
   for(const s of [l.description,l.duty,item.phases,item.volts])cell(r,s??'—')
   for(const z of l.cases)for(const k of ['pf','kw','kvar','amps'])cell(r,number(z[k]))
  }
  for(const slot of g.spares){
   const r=b.insertRow();cell(r,slot,1,'slot');cell(r,'SPARE',1,'tagCell');cell(r,'',20)
  }
  const r=b.insertRow();r.className='subTotal';cell(r,'Total',6)
  for(const z of g.cases)for(const k of ['pf','kw','kvar','amps'])cell(r,number(z[k]))
  for(const [label,format] of [
   ['Apparent power',z=>number(z.kva)+' kVA'],['Power factor',z=>percent(z.pf==null?null:z.pf*100)],
   ['Bus loading',z=>g.rating&&z.amps!=null?percent(z.amps/g.rating*100):'—'],
   ['Bus spare',z=>g.rating&&z.amps!=null?percent(100-z.amps/g.rating*100):'—'],
   ['Total amps',z=>number(z.amps,1)+' A']]){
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
   cell(r,label);for(const k of ['kw','kvar','kva','amps'])cell(r,number(z[k],k==='amps'?1:2))
  }
  const w=$el('div',null,'scroll');w.append(table);wrap.append(w)
 }
 wrap.append($el('h3',isSwitchgear(n)?'Switchgear totals':'Downstream feeder totals'),$el('p','Growth contingency '+percent(growth)+'  ·  Spare capacity '+percent(spare)+'  ·  Worst case by summed bus kVA'))
 panel('Operating condition',[...cases.map((z,i)=>[seasons[i],z]),['Worst conditions · '+seasons[cases.indexOf(peak)],peak,true],['Worst case with growth and spare',design,true]])
 if(meta?.[3]&&Object.values(meta[3]).some(x=>x[4]===43))wrap.append($el('p','Workbook U43 uses peak winter kVAR for feeder 13 in the winter column.'))
 wrap.append($el('h3','NEC calculated load'),$el('p','Downstream worksheet factors applied to connected loads. Bus kVA is summed separately from seasonal demand.'))
 panel('Feeder / bus',groups.flatMap(g=>[...g.lines.map(l=>[l.item.tag,l.nec]),[g.name+' total',g.nec,true]]).concat([['Combined NEC estimate',nec,true]]))
 if(groups.some(g=>g.pending))wrap.prepend($el('p','Review bus assignments. Totals cover the feeders shown only.','bad'))
 box.append(wrap)
}

