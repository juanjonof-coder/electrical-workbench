// Numeric project, equipment and worksheet precedents. Form controls and the load
// register remain responsible for validation, committing changes and Undo.
;(()=>{
 'use strict'
 const finite=v=>typeof v==='number'?Number.isFinite(v):
  typeof v==='string'&&/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v.trim())&&Number.isFinite(+v)
 const between=(v,min,max)=>finite(v)&&+v>=min&&+v<=max
 const rules={
  v:['Default load voltage (V)',1,100000],kva:['Capacity (kVA)',1,1e7],limit:['Design limit (%)',1,100],
  growth:['Growth contingency (%)',0,1000],spare:['Spare allowance (%)',0,1000],
  C:['Continuous multiplier',0,1],I:['Intermittent multiplier',0,1],S:['Standby multiplier',0,1],WR:['Welding multiplier',0,1]
 }
 const initial={growth:0,spare:0,C:1,I:.3,S:0,WR:.1}
 const equipment={
  volts:['Output voltage (V)',1],frequency:['Frequency (Hz)',.01],inlet:['Input voltage (V)',1],
  capacity:['Capacity (kVA)',.001],busAmps:['Bus rating (A)',.001],frame:['Breaker frame (A)',.001],
  sccr:['Short-circuit rating (kA)',.001],trip:['Main breaker trip (A)',.001],limit:['Current limit (A)',.001]
 }
 const load={
  mpf:['Motor PF',.001,1],pf:['Static PF',.001,1],eff:['Efficiency (p.u.)',.0001,1],
  km:['Motor loading (p.u.)',0,1],s:['Summer loading (p.u.)',0,1],su:['Summer duty (p.u.)',0,1],
  w:['Winter loading (p.u.)',0,1],wu:['Winter duty (p.u.)',0,1]
 }
 const multiplier=key=>['eff','s','w','km'].includes(key)?100:1
 const kinds=new Set(('mcc emcc motorcontrolcenter motorcontrolcentre pdp switchboard switchgear panelboard transformer utility ups ats vfd generator distributionpanel motor epdp lpdp panel lightingpanel powerdistributionpanel lp dp swgr swg swbd xfmr tx xfr asd vsd variablefrequencydrive gen genset grid utilitysource automatictransferswitch').split(' '))
 function equipmentContext(n){
  const kind=String(n?.kind??'').toLowerCase().replace(/[\s_-]/g,'')
  if(!kinds.has(kind)||!['1','3'].includes(String(n.phases)))return null
  return {kind,phases:+n.phases}
 }
 function loadContext(row,p,stored){
  const {unit,service,phase,voltage,kw,split}=row
  const type=String(row.type||'').toUpperCase()
  if(!['MOTOR','HEATER','STATIC','VFD','LUMPED','XFMR','X'].includes(type)||
   !['1','3'].includes(String(phase))||!['C','I','S','WR'].includes(service)||
   !['kW','HP','kVA','kvar','A'].includes(unit)||!between(kw,.000001,1e6)||
   !between(voltage,1,1e5)||!between(split,0,stored?100:1))return null
  const share=stored?Number((split/100).toPrecision(14)):+split
  if((unit==='HP'&&share!==1)||(share>0&&!['kW','HP'].includes(unit))||(!share&&type==='MOTOR'))return null
  const drive=type==='VFD'||/\b(VFD|ASD|VSD|DRIVE|INVERTER)\b/i.test([row.description,row.tag].join(' '))
  return {type,unit,rating:+kw,voltage:+voltage,phase:+phase,share,service,
   motor:drive?'drive':row.motorBasis==='special'?'special':'ordinary',
   basis:p.factors?._workbook?'workbook':'standard',input:row.workbookEfficiency?'adjusted':'standard'}
 }
 function loadKeys(c){
  return [...(c.share>0?['mpf','km']:[]),...(c.share<1?['pf']:[]),
   ...(c.share>0||c.input==='adjusted'?['eff']:[]),'s','su','w','wu']
 }
 function limits(defs,key,ctx){
  const [label,min,max=1e8]=defs[key]
  return {key,label,valid:v=>between(v,min,max)&&!(key==='pf'&&ctx?.unit==='kvar'&&+v>=1)}
 }
 function collect(emit,domain,context,defs,data){
  const values={}
  for(const key of Object.keys(defs)){
   if(limits(defs,key,context).valid(data[key]))values[key]=+data[key]
  }
  if(Object.keys(values).length)emit({domain,context,values})
 }
 window.BFEquipmentContext=equipmentContext
 window.BFAssetHistory=(p,emit)=>{
  const basis=p.factors?._workbook?'workbook':'standard'
  const settings={v:p.v,kva:p.kva,limit:p.limit}
  // Project creation seeds these fields. A fresh project is not a preference.
  for(const [k,d] of Object.entries(initial)){
   const v=['growth','spare'].includes(k)?p[k]:p.factors?.[k]
   if(+v!==d)settings[k]=v
  }
  collect(emit,'project',{basis},rules,settings)
  for(const n of Array.isArray(p.nodes)?p.nodes:[]){
   const ctx=equipmentContext(n)
   if(!ctx)continue
   const record={volts:n.volts,frequency:n.frequency,inlet:n.inlet,sccr:n.sccr,frame:n.frame}
   if(!n.buses?.length)record.busAmps=n.busAmps
   else if(n.buses.length===1)record.busAmps=n.buses[0]?.rating??n.busAmps
   if(!+n.rating)record.capacity=n.capacity
   // Older imports with no role can be ambiguous. Never combine limits and trips.
   if(!+n.capacity&&['trip','limit'].includes(n.ratingRole))record[n.ratingRole]=n.rating
   collect(emit,'equipment',ctx,equipment,record)
  }
  for(const r of Array.isArray(p.loads)?p.loads:[]){
   if(!r)continue
   const ctx=loadContext(r,p,true)
   if(!ctx)continue
   const record={}
   for(const k of loadKeys(ctx)){
    if(!finite(r[k]))continue
    const value=Number((+r[k]/multiplier(k)).toPrecision(14))
    // Skip the register's unverified PF/efficiency placeholders.
    if(!r[k+'Entered']&&value===({mpf:.9,pf:1,eff:.95})[k])continue
    record[k]=value
   }
   collect(emit,'load',ctx,load,record)
  }
 }
 if(!document.getElementById('component')||typeof MutationObserver==='undefined')return
 const projectId=()=>project().id
 function bind(host,options){
  const box=document.createElement('div')
  box.dataset.assetMemory=options.domain
  host.append(box)
  const el=window.BFLearn?.mount(box,{...options,projectId})
  return {box,refresh:()=>{if(el?.open)el.bfRefresh?.()},dispose:()=>{el?.bfDispose?.();box.remove()}}
 }
 function onDialog(id,create){
  const dialog=document.getElementById(id)
  let cleanup
  new MutationObserver(()=>{
   cleanup?.()
   cleanup=dialog.open?create():null
  }).observe(dialog,{attributes:true,attributeFilter:['open']})
 }
 onDialog('editor',()=>{
  const form=document.getElementById('form')
  if(!form.elements.v)return
  const {box,refresh,dispose}=bind(form,{domain:'project',title:'Project settings',
   context:()=>({basis:form.elements.sheetBasis.value||'standard'}),
   fields:()=>Object.keys(rules).map(key=>({...limits(rules,key),control:form.elements[key]}))})
  form.querySelector('#fields').before(box)
  form.elements.sheetBasis.addEventListener('change',refresh)
  return ()=>{form.elements.sheetBasis.removeEventListener('change',refresh);dispose()}
 })
 onDialog('component',()=>{
  const form=document.getElementById('componentForm'),e=form.elements
  const context=()=>equipmentContext({kind:e.kind.value,phases:e.phases.value})
  const {box,refresh,dispose}=bind(form,{domain:'equipment',title:'Equipment ratings',context,
   fields:()=>{
    if(!context())return []
    const result=[]
    for(const key of Object.keys(equipment)){
     const rating=key==='trip'||key==='limit'
     if(rating&&(key!==e.ratingRole.value||e.capacity.value)||key==='capacity'&&e.rating.value)continue
     const control=e[rating?'rating':key]
     if(!control.disabled&&!control.closest('[hidden]'))result.push({...limits(equipment,key),control})
    }
    return result
   }})
  // Keep the matched ratings directly below equipment type on a phone.
  form.querySelector('.typeField').after(box)
  function update(event){
   if(event&&!event.target.closest('.typeField,.mccChoice,[name=ratingRole],[name=phases],[name=capacity],[name=rating]'))return
   box.hidden=e.kind.disabled||!context()
   refresh()
  }
  update()
  // The custom type menu commits clicks and keyboard choices without a change event.
  const events=['input','change','click']
  for(const ev of events)form.addEventListener(ev,update)
  return ()=>{for(const ev of events)form.removeEventListener(ev,update);dispose()}
 })
 const rows=document.getElementById('rows')
 let mounted
 function attachRow(){
  const line=grid[expanded],detail=line?.detail?.querySelector('.detail')
  if(!detail||mounted===detail)return
  mounted=detail
  const context=()=>loadContext(line.raw,project(),false)
  const {box,refresh,dispose}=bind(detail,{domain:'load',title:'Matching loads',context,
   fields:()=>{
    const c=context()
    if(!c)return []
    const result=[]
    for(const key of loadKeys(c)){
     const control=line.cells[key===(c.share>0?'mpf':'pf')?'powerFactor':key]
     if(!control||control.disabled||control.closest('[hidden]'))continue
     control.inputMode='decimal'
     const field=limits(load,key,c)
     result.push({...field,control,apply:value=>{
      if(!field.valid(value)||!control.isConnected||grid[expanded]!==line)return
      // A separate Undo step even if the last keystroke edited this same cell.
      prev=structuredClone(data)
      control.value=value
      control.dispatchEvent(new Event('input',{bubbles:true}))
     }})
    }
    return result
   }})
  detail.querySelector('.detailHead').after(box)
  function update(event){
   if(box.contains(event?.target))return
   box.hidden=!context()
   refresh()
  }
  update()
  for(const tr of [line.tr,line.detail])tr.addEventListener('input',update)
  // The schedule row survives repeated expand/collapse actions.
  const cleanup=new MutationObserver(()=>{
   if(line.detail?.contains(detail))return
   line.tr.removeEventListener('input',update)
   dispose()
   cleanup.disconnect()
  })
  cleanup.observe(rows,{childList:true})
 }
 new MutationObserver(attachRow).observe(rows,{childList:true})
})()
