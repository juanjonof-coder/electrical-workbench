// Direct loads only. Use the same workbook motor currents as the switchgear sheet.
function mccData(p,n,a=equipmentStudy(p,n,true)){
 const rows=a.rows.map(r=>{
  const {x,nec}=r,adj=nec.adj
  const cells=[x.tag,x.description,x.service,x.phase,x.voltage,...['HP','kW','kVA'].map(u=>x.unit===u?x.kw:0),
   x.split?x.mpf:x.pf,x.eff/100,x.s/100,x.su,r.s.kw,r.s.kvar,Number(x.su>0),r.sp.kw,r.sp.kvar,
   x.w/100,x.wu,r.w.kw,r.w.kvar,Number(x.wu>0),r.wp.kw,r.wp.kvar,nec.factor,adj,nec.kw,nec.kvar,a.valid?nec.amps:null,
   x.comments||(/ · Excel row \d+$/.test(x.notes)?'':x.notes),x.rev]
  for(const i of [11,14,18,21])if(!cells[i])for(const j of [i+1,i+2])if(cells[j]===0)cells[j]=null
  return {x,cells,nec}
 })
 const {growth,spare}=localAllowances(p,n)
 function display(z){
  return {...z,pf:z.kva?z.kw/z.kva:null,pct:z.busUse?z.busUse.used/100:null}
 }
 const cases=[...a.results,a.sizing||a.localEstimate||{kw:0,kvar:0,kva:0,amps:a.valid?0:null}].map(display)
 const peak=cases.reduce((best,x)=>x.kva>best.kva?x:best)
 return {rows,cases,peak,growth,spare,design:display(a.adjusted||peak)}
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
 const names=['Summer Load','Peak Summer Load','Winter Load','Peak Winter Load','NEC estimate']
 const wrap=$el('section',null,'gearBook mccBook'),scroll=$el('div',null,'gearScroll'),t=$el('table')
 const num=(v,d=2)=>v==null?'':v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})
 const percent=v=>v==null?'':num(v*100,1)+'%'
 wrap.append($el('h2',n.tag+' · '+(a.match&&n.notes?String(n.notes).split(' · ')[0]:n.kind||'Equipment')),equipmentInfo(p,n,a))
 if(!a.match&&n.notes)wrap.append($el('p',n.notes))
 for(const msg of a.issues)wrap.append($el('p',msg,'bad'))
 const changed=rows.filter(({x,nec})=>x.necFactor!=null&&Number(x.necFactor)!==nec.factor)
 const excluded=rows.filter(({nec})=>nec.excluded)
 if(changed.length||excluded.length){
  const review=$el('details',null,'factorReview')
  review.append($el('summary','Factor review · '+[changed.length?changed.length+' different from saved values':'',excluded.length?excluded.length+' standby excluded':''].filter(Boolean).join(' · ')))
  if(excluded.length)review.append($el('p','Standby is excluded by project assumption. Verify that simultaneous operation is prevented before sizing.'))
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
  tr.insertCell().append(btn('Cable',()=>CableSheet.open(n,x),'textBtn'),' · ',btn('Unassign',()=>change(()=>{p.loads.find(y=>y.id===x.id).bus=''}),'textBtn'))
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
 for(const [label,output] of [['kVA',z=>num(z.kva)],['PF',z=>percent(z.pf)],['% Bus Loading',z=>z.pct==null?'—':percent(z.pct)],['% Bus Spare',z=>z.pct==null?'—':percent(1-z.pct)],...(a.trip?[['% Trip Loading',z=>z.amps==null?'—':percent(z.amps/a.trip)],['% Trip Spare',z=>z.amps==null?'—':percent(1-z.amps/a.trip)]]:[]),['Total Amps',z=>num(z.amps,1)]]){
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
 line('Worst case · '+names[cases.indexOf(peak)],peak,'metric')
 line('Worst case with growth and spare',design,'subTotal')

 const footer=$el('div',null,'scroll');footer.append(summary)
 wrap.append(scroll,estimateNote(a),$el('p','Worst case uses the highest current across the four seasons and the NEC estimate. Bus loading uses the bus rating. Trip loading uses the breaker setting.'),$el('p','Contingency factor for unknown loads & auxiliaries (growth factor) '+growth+'%  ·  Spare capacity '+spare+'%  ·  Bus rating '+(+n.busAmps>0?n.busAmps+' A':'not entered')),footer)
 box.append(wrap)
}



function estimateNote(a,editable=true){
 const entries=[...a.factors.entries()]
 const standby=entries.filter(([,v])=>v.excluded).length
 const manual=entries.filter(([,v])=>v.manual).map(([tag])=>tag)
 const lines=[]
 if(a.match){
  const review=a.rows.filter(r=>r.x.split===100&&suggestedFLC(r.x)&&Math.abs(suggestedFLC(r.x)-r.nec.current)>1e-6)
  if(review.length)lines.push('Workbook currents differ from the standard motor reference · '+review.map(r=>r.x.tag+' ('+fmt(r.nec.current)+' vs '+fmt(suggestedFLC(r.x))+' A)').join(', ')+'.')
 }
 if(a.estimate?.largest)lines.push('Highest eligible motor · '+a.estimate.largest+'.')

 if(standby)lines.push(standby+' standby excluded. Verify noncoincident operation before sizing.')
 if(manual.length)lines.push('Fixed factors · '+manual.join(', ')+'.')
 if(editable&&a.rows.length)lines.push('Select a factor to edit or restore Auto.')
 const total=a.estimate?.total.amps
 if(a.valid&&total!=null&&a.estimate.items.every(t=>+t.r.voltage===a.volts)){
  lines.push('Sum of factored currents · '+fmt(total)+' A. Schedule amps use combined kVA.')
 }
 if(editable)lines.push('Project estimate only. See Calculations for the separate feeder check.')
 return $el('p',lines.join('  '))
}
function factorDisplay(x,n){
 const text=n.factor.toFixed(2)
 const changed=x.necFactor!=null&&Number(x.necFactor)!==n.factor
 const b=btn(text+(n.manual?x.sourceConstant===n.factor?' · Excel':' · Manual':''),()=>{
  const row=project().loads.find(y=>y.id===x.id)
  if(!row)return
  explain(x.tag+' · NEC factor',[
   'Automatic · '+n.auto.toFixed(2)+' · '+n.basis,
   'Supply · '+(n.scope||'Unassigned'),
   n.current==null?'Current pending':('Reference current · '+fmt(n.current)+' A · factor × current = '+fmt(n.amps)+' A'),
   'Power · '+fmt(n.kw)+' kW · '+fmt(n.kvar)+' kvar',
   ...(x.sourceConstant!=null?['Excel constant · '+x.sourceConstant]:[]),
   ...(changed?['Saved reference · '+fmt(+x.necFactor)]:[]),
   ...(n.excluded?[]:['An override replaces this load’s factor on this schedule. Seasonal demand is unchanged.'])
  ])
  const body=$('exBody'),dlg=$('explain')
  function set(value){
   dlg.close()
   change(()=>{if(value==null)delete row.necOverride;else row.necOverride=value})
  }
  const reset=btn('Restore Auto',()=>set(null))
  if(n.excluded){
   if(row.necOverride!=null)body.append($el('p','Saved override '+row.necOverride+' is inactive while on standby.'),reset)
   return
  }
  const form=$el('form',null,'row'),label=$el('label','Manual factor'),input=$el('input')
  Object.assign(input,{type:'number',min:'0',max:'1000000',step:'any',required:true,placeholder:'Auto · '+n.auto.toFixed(2),value:row.necOverride??''})
  label.append(input);form.append(label,reset,$el('button','Save override','green'))
  reset.disabled=!n.manual
  form.onsubmit=e=>{e.preventDefault();if(form.reportValidity())set(input.valueAsNumber)}
  body.append(form);input.focus();input.select()
 },'calculatedFactor')
 if(changed||n.manual)b.classList.add('factorChanged')
 b.title=(n.manual?'Manual override · ':'')+n.basis
 b.setAttribute('aria-label','NEC factor for '+x.tag+' · '+text+(n.manual?' manual':' automatic'))
 return b
}
