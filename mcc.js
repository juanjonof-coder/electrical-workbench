// Direct loads only. Use the same workbook motor currents as the switchgear sheet.
function mccData(p,n,a=equipmentStudy(p,n,true)){
 const rows=a.rows.map(r=>{
  const {x,installed:b,nec:z}=r
  let nec=z,adj=z.adj
  if(a.match&&!x.flc&&x.phase===3&&x.voltage===480){
   const amps=x.unit==='HP'?bookMotorA[x.kw]:null
   const scale=amps!=null&&b.amps?amps/b.amps:Math.sqrt(3)/1.732
   const mult=scale*z.factor
   nec={kw:b.kw*mult,kvar:b.kvar*mult,amps:b.amps*mult,factor:z.factor}
   adj=z.factor?scale*1.732/Math.sqrt(3):null
  }
  const cells=[x.tag,x.description,x.service,x.phase,x.voltage,...['HP','kW','kVA'].map(u=>x.unit===u?x.kw:0),
   x.split?x.mpf:x.pf,x.eff/100,x.s/100,x.su,r.s.kw,r.s.kvar,Number(x.su>0),r.sp.kw,r.sp.kvar,
   x.w/100,x.wu,r.w.kw,r.w.kvar,Number(x.wu>0),r.wp.kw,r.wp.kvar,nec.factor,adj,nec.kw,nec.kvar,nec.amps,
   x.comments||(/ · Excel row \d+$/.test(x.notes)?'':x.notes),x.rev]
  for(const i of [11,14,18,21])if(!cells[i])for(const j of [i+1,i+2])if(cells[j]===0)cells[j]=null
  return {x,cells,nec}
 })
 const {growth,spare}=localAllowances(p,n)
 function total(kw,kvar){
  const kva=Math.hypot(kw,kvar)
  const amps=a.results[0].amps==null?null:kva*1000/n.volts/(+n.phases===1?1:a.match?1.732:Math.sqrt(3))
  return {kw,kvar,kva,pf:kva?kw/kva:null,amps,pct:+n.busAmps>0&&amps!=null?amps/n.busAmps:null}
 }
 const cases=[...a.results.map(t=>total(t.kw,t.kvar)),total(...['kw','kvar'].map(k=>rows.reduce((s,r)=>s+r.nec[k],0)))]
 const peak=cases.reduce((a,b)=>b.kva>a.kva?b:a)
 const f=(1+growth/100)*(1+spare/100)
 return {rows,cases,peak,growth,spare,design:total(peak.kw*f,peak.kvar*f)}
}
function equipmentInfo(p,n,a,meta){
 const info=$el('div',null,'mccInfo')
 for(const [k,v] of [['Area',n.area||'—'],['Room Number',n.room||'—'],['Voltage',n.volts?n.volts+' V':'—'],['Frequency',n.frequency?n.frequency+' Hz':meta?.[1]?meta[1]+' Hz':a.match?'60 Hz (workbook)':'—'],['SCCR',n.sccr?n.sccr+' kA':'—'],['AIC',meta?.[2]?meta[2]+' kA':String(n.notes||'').match(/[\d.]+ kA/)?.[0]||'—'],['Bus Rating',n.buses?.length>1?'Per section':n.busAmps?n.busAmps+' A':'—'],['Breaker Frame',n.frame?n.frame+' A':'—'],[hasMainTrip(p,n)?'Breaker Trip':'Current limit',n.rating?n.rating+' A':'—']]){
  const b=$el('div');b.append($el('small',k),$el('strong',v));info.append(b)
 }

 return info
}
function mccSheet(p,n,a,box){
 const {rows,cases,peak,growth,spare,design}=mccData(p,n,a)
 const names=['Summer Load','Peak Summer Load','Winter Load','Peak Winter Load','NEC Calculated Load']
 const wrap=$el('section',null,'gearBook mccBook'),scroll=$el('div',null,'gearScroll'),t=$el('table')
 const num=(v,d=2)=>v==null?'':v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})
 const percent=v=>v==null?'':num(v*100,1)+'%'
 wrap.append($el('h2',n.tag+' · '+(a.match&&n.notes?String(n.notes).split(' · ')[0]:n.kind||'Equipment')),equipmentInfo(p,n,a))
 if(!a.match&&n.notes)wrap.append($el('p',n.notes))
 for(const msg of a.issues)wrap.append($el('p',msg,'bad'))
 const changed=rows.filter(({x,nec})=>x.necFactor!=null&&Number(x.necFactor)!==nec.factor)
 const excluded=rows.filter(({nec})=>nec.factor===0)
 if(changed.length||excluded.length){
  const review=$el('details',null,'factorReview')
  review.append($el('summary','Factor review · '+[changed.length?changed.length+' different from saved values':'',excluded.length?excluded.length+' standby excluded':''].filter(Boolean).join(' · ')))
  if(excluded.length)review.append($el('p','Workbook scenario excludes standby loads. Verify that these loads cannot run concurrently before using the estimate.'))
  for(const {x,nec} of changed)review.append($el('p',x.tag+' · '+num(+x.necFactor)+' → '+num(nec.factor)))
  wrap.append(review)
 }
 const head=t.createTHead(),top=head.insertRow(),sub=head.insertRow()
 const title=(tr,label,w=1,h=1,cls='')=>{
  const th=$el('th',label,cls);th.colSpan=w;th.rowSpan=h;tr.append(th)
 }
 for(const label of ['No.','Equipment Tag No.','Equipment Description','Duty Cycle\nC/S','Phase\n3/1','Voltage\nV'])title(top,label,1,2,label==='Equipment Tag No.'?'tagCell':'')
 function group(label,cols,cls){
  title(top,label,cols.length,1,cls)
  for(const col of cols)title(sub,col,1,1,cls)
 }
 group('Connected Load (Nameplate)',['Motor HP','Static kW','Static kVA'])
 group('Equipment Ratings',['Full Load PF','Full Load\nEfficiency'])
 for(let i=0;i<4;i++){
  if(i%2===0)title(top,(i?'Winter':'Summer')+'\nDemand\nFactor',1,2,'season'+i)
  group(names[i],['Duty\nFactor','kW','kVAR'],'season'+i)
 }
 title(top,'NEC\nFactor',1,2,'necBand');title(top,'Current\nAdjustment\nFactor',1,2,'necBand')
 group(names[4],['kW','kVAR','Amps'],'necBand')
 title(top,'Notes',1,2)
 for(const label of ['Rev No.',''])title(top,label,1,2)
 const body=t.createTBody()
 rows.forEach(({x,cells},i)=>{
  const tr=body.insertRow()
  tr.insertCell().textContent=i+1
  const tag=tr.insertCell();tag.className='tagCell'
  tag.append(btn(x.tag,()=>edit('load',p.loads.findIndex(y=>y.id===x.id)),'textBtn'))
  cells.forEach((v,j)=>{
   if(!j)return
   const td=tr.insertCell()
   if(j===24){td.append(factorDisplay(x,a.rows[i].nec));return}
   if(j===1)td.className='mccDesc'
   td.textContent=v==null?'':j===9?percent(v):typeof v==='number'&&j>=8?num(v):v
   if(![ 'HP','kW','kVA' ].includes(x.unit)&&j===5)td.textContent=x.kw+' '+x.unit
  })
  tr.insertCell().append(btn('Unassign',()=>change(()=>{p.loads.find(y=>y.id===x.id).bus=''}),'textBtn'))
 })
 const totals=body.insertRow();totals.className='subTotal'
 const cell=(tr,value,span=1)=>{const td=tr.insertCell();td.textContent=value;td.colSpan=span;return td}
 cell(totals,'Total · '+rows.length+' loads',12)
 cases.forEach((z,i)=>{
  if(i===2)cell(totals,'')
  cell(totals,'Total',i===4?2:1);cell(totals,num(z.kw));cell(totals,num(z.kvar))
  if(i===4)cell(totals,num(z.amps,1))
 })
 cell(totals,'',3)
 for(const [label,output] of [['kVA',z=>num(z.kva)],['PF',z=>percent(z.pf)],['% Bus Loading',z=>z.pct==null?'—':percent(z.pct)],['% Bus Spare',z=>z.pct==null?'—':percent(1-z.pct)],...(a.trip?[['% Trip Loading',z=>z.amps==null?'—':percent(z.amps/a.trip)]]:[]),['Total Amps',z=>num(z.amps,1)]]){
  const tr=body.insertRow();tr.className='metric';cell(tr,'',12)
  cases.forEach((z,i)=>{if(i===2)cell(tr,'');cell(tr,label,i===4?4:2);cell(tr,output(z))});cell(tr,'',3)
 }
 scroll.append(t)
 const summary=$el('table',null,'gearSummary'),h=summary.createTHead().insertRow(),b=summary.createTBody()
 for(const label of [(n.kind||'Equipment')+' totals','kW','kVAR','kVA','Amps'])title(h,label)
 function line(label,z,cls=''){
  const tr=b.insertRow();tr.className=cls;cell(tr,label)
  for(const v of [z.kw,z.kvar,z.kva,z.amps])cell(tr,num(v))
 }
 cases.forEach((z,i)=>line(names[i],z))
 line('Worst Case Load · '+names[cases.indexOf(peak)],peak,'metric')
 line('Worst Case Load × Contingency Factor × Spare Capacity',design,'subTotal')
 const footer=$el('div',null,'scroll');footer.append(summary)
 wrap.append(scroll,$el('small','Calculated factors by direct supply. Select a factor for its basis.'),$el('p','Contingency factor for unknown loads & auxiliaries (growth factor) '+growth+'%  ·  Spare capacity '+spare+'%  ·  Bus rating '+(+n.busAmps>0?n.busAmps+' A':'not entered')),footer)
 box.append(wrap)
}



function factorDisplay(x,n){
 const text=n.factor.toFixed(2)
 const changed=x.necFactor!=null&&Number(x.necFactor)!==n.factor
 const b=btn(text,()=>explain(x.tag+' · Calculated factor',[
  n.basis,
  'Direct supply · '+(x.bus||'Unassigned'),
  n.current==null?'Current unavailable':fmt(n.current)+' A × '+text+' = '+fmt(n.amps)+' A',
  ...(x.necFactor!=null&&Number(x.necFactor)!==n.factor?['Previous saved value '+fmt(+x.necFactor)+' is ignored. Verify service and duty.']:[]),
  'Preliminary load estimate. Verify motor current, duty, standby operation and feeder requirements separately.'
 ]),'calculatedFactor')
 if(changed)b.classList.add('factorChanged')
 b.title=n.basis+(changed?' · Previous '+fmt(+x.necFactor):'')
 b.setAttribute('aria-label','Calculated factor for '+x.tag+' · '+text)
 return b
}
