if(typeof module!=="undefined")var {rowPower}=require("./engine.js")
// Input only. Never evaluate spreadsheet formulas or trust imported totals.
function readTable(raw){
 const text=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
 const sep=text.split('\n',1)[0].includes('\t')?'\t':','
 const rows=[]
 let row=[],field='',quoted=false
 for(let i=0;i<=text.length;i++){
  const c=text[i]??'\n'
  if(quoted){
   if(c!=='"')field+=c
   else if(text[i+1]==='"'){field+='"';i++}
   else quoted=false
  }else if(c==='"'&&!field)quoted=true
  else if(c===sep||c==='\n'){
   row.push(field.trim());field=''
   if(c==='\n'){rows.push(row);row=[]}
  }else field+=c
 }
 if(quoted)throw Error('Unclosed quote in pasted data.')
 return rows
}
function reviewLoads(raw,p,clear=false,exclude=false){
 const table=readTable(raw),lower=x=>x.toLowerCase()
 const aliases={tag:['tag','equipment tag'],kw:['rating'],unit:['unit'],bus:['new bus','supply'],old:['old bus'],group:['class'],voltage:['voltage','v'],phase:['ph','phase'],mpf:['cosφm','motor pf'],pf:['cosφs','static pf','pf'],eff:['η','eff. %'],split:['%m','motor %'],km:['km','km %'],w:['mw','winter factor %','winter %'],s:['ms','summer factor %','summer %']}
 const header=table.findIndex(r=>r.some(x=>aliases.tag.includes(lower(x)))&&r.some(x=>lower(x)==='rating'))
 if(header<0)throw Error('Include the header row with Tag, Rating and Unit.')
 const labels=table[header].map(lower)
 const col=k=>labels.findIndex(x=>(aliases[k]||[k]).includes(x))
 if(col('unit')<0)throw Error('Include a Unit column.')
 const loads=[],issues=[],flags=[],tags=new Set([...p.loads,...p.nodes].map(x=>lower(x.tag)))
 const buses=new Map(p.nodes.map(x=>[lower(x.tag),x.tag]))
 const supplyNames=new Set(table.slice(header+1).map(r=>lower(r[col('bus')]||'')))
 const overlaps=[]
 let skipped=header
 for(let i=header+1;i<table.length;i++){
  const row=table[i],get=k=>row[col(k)]||'',tag=get('tag')
  if(!row.some(Boolean))continue
  if(!tag&&!get('kw')&&row.slice(0,17).every(v=>!v)&&row.includes('Connected Load')){skipped++;continue}
  if(tag&&lower(tag)!==labels[col('tag')]&&supplyNames.has(lower(tag))&&lower(tag)!==lower(get('bus'))){
   overlaps.push(tag)
   if(!exclude)issues.push(tag+' is also a supply. Resolve the overlap before importing.')
   continue
  }
  if((lower(tag)===labels[col('tag')]&&lower(get('kw'))==='rating')||(!tag&&!get('unit')&&!get('description')&&!get('service')&&row.every((v,j)=>!v||j===0||j===9)&&row[0]&&col('tag')===3)){skipped++;continue}
  const line='Row '+(i+1)+' · '+(tag||'Missing tag')
  try{
   if(!tag||lower(tag)==='unassigned'||tags.has(lower(tag))||buses.has(lower(tag)))throw Error('Use a unique load tag.')
   let bus=clear||lower(get('bus'))==='unassigned'?'':get('bus')
   if(bus&&(tags.has(lower(bus))&&!buses.has(lower(bus))||lower(bus)===lower(tag)))throw Error('Supply conflicts with a load tag.')
   bus=buses.get(lower(bus))||bus
   function number(k,min,max,fallback){
    const t=get(k)
    if(!t&&fallback!==undefined)return fallback
    const percent=t.endsWith('%'),v=t.replace(/%$/,'').trim()
    if(!/^(?:\d{1,3}(?:,\d{3})+|\d*)(?:\.\d+)?$/.test(v)||!v||percent&&['kw','voltage','phase'].includes(k))throw Error('Check '+(labels[col(k)]||k)+'.')
    let n=Number(v.replaceAll(',',''))
    if(['split','eff','km','s','w'].includes(k)){
     if(!percent&&['%m','η','km','mw','ms'].includes(labels[col(k)]))n*=100
    }else if(percent)n/=100
    if(n<min||n>max)throw Error('Out of range · '+labels[col(k)])
    return n
   }
   const unit=['kW','HP','A','kVA','kvar'].find(u=>lower(u)===lower(get('unit')))
   if(!unit)throw Error('Check rating unit.')
   const split=number('split',0,100,unit==='HP'?100:0)
   const service=get('service').toUpperCase()||'C'
   if(!Object.hasOwn(p.factors,service))throw Error('Unknown service '+service)
   const phase=number('phase',1,3,3)
   if(phase===2)throw Error('Phase must be 1 or 3.')
   const x={effEntered:!!split,mpfEntered:!!split,pfEntered:split!==100,tag,bus,unit,split,phase,service,kw:number('kw',0,1e6),voltage:number('voltage',1,1e5,null),w:number('w',0,100,100),s:number('s',0,100,100),
    type:get('type')||(split===100?'MOTOR':'STATIC'),group:get('group')||'N',pf:split===100?1:number('pf',.001,1),mpf:split?number('mpf',.001,1):.9,eff:split?number('eff',.01,100):95,km:split?number('km',0,100,100):100}
   for(const k of ['description','rev','location','old','notes'])x[k]=get(k)
   x.su=number('summer duty',0,1,1);x.wu=number('winter duty',0,1,1)
   x.flc=number('motor flc',.001,1e6,null);x.duration=get('duration')
   if(lower(get('nec mode'))!=='auto'&&get('nec factor')){
    const factor=get('nec factor')
    if(!/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(factor)||!Number.isFinite(Number(factor)))throw Error('Check NEC factor.')
    x.necFactor=Number(factor)
   }
   const result=rowPower(x,p.factors)
   if(!Number.isFinite(result.c.kva))throw Error('Check nameplate inputs.')
   if(x.notes)flags.push(line+' · '+x.notes)
   if(get('type').toUpperCase()==='MOTOR'&&!split)throw Error('Check motor share.')
   tags.add(lower(tag));if(bus)buses.set(lower(bus),bus)
   loads.push(x)
  }catch(e){issues.push(line+' · '+e.message)}
 }
 if(!loads.length&&!issues.length)issues.push('No load rows found.')
 return {loads,issues,flags,skipped,overlaps}
}
if(typeof module!=='undefined')module.exports={readTable,reviewLoads}
else {
 const dialog=$('batch'),input=$('sourceRows'),summary=$('batchSummary'),apply=$('commitBatch')
 let batch=[],phases=new Map()
 let equipment=null
 $('csvFile').onchange=async e=>{
  const f=e.target.files[0]
  if(!f)return
  try{input.value=await f.text();input.oninput()}catch{summary.textContent='Unable to open the file.'}
 }
 $('asNew').onchange=previewBatch
 function previewBatch(){
  const p=project(),list=$('batchRows')
  $('overlap').hidden=true;apply.disabled=true;list.replaceChildren();summary.replaceChildren();batch=[]
  equipment=null;$('asNewLabel').hidden=true;$('clearLabel').hidden=false
  if(!input.value.trim())return
  try{
   const [header,first]=readTable(input.value)
   const meta=k=>first?.[header.indexOf(k)]||''
   const special=meta('Sheet basis')==='workbook'&&!!meta('Supply')
   $('asNewLabel').hidden=!special
   const separate=special&&$('asNew').checked
   $('clearLabel').hidden=separate
   const target=separate?{loads:[],nodes:[],factors:{...serviceDefaults,_workbook:true}}:p
   const {loads,issues,flags,skipped,overlaps}=reviewLoads(input.value,target,!separate&&$('clearBus').checked,$('omit').checked)
   if(separate){
    const positive=k=>{const v=Number(meta(k));if(!Number.isFinite(v)||v<=0)throw Error('Check '+k);return v}
    const growth=Number(meta('Growth %')),spare=Number(meta('Spare %'))
    if(![growth,spare].every(x=>Number.isFinite(x)&&x>=0&&x<=1000))throw Error('Check project allowances.')
    if(loads.some(x=>x.bus!==meta('Supply')))throw Error('Use one supply per equipment study.')
    const n={tag:meta('Supply'),kind:meta('Equipment'),area:meta('Area'),notes:meta('Equipment notes'),volts:positive('Voltage'),rating:positive('Trip A'),ratingRole:'trip',frame:positive('Frame A'),busAmps:positive('Bus A'),phases:3}
    equipment={name:n.tag,v:n.volts,factors:target.factors,growth,spare,loads,nodes:[n],links:[]}
    summary.append($el('b',n.tag+' · Workbook comparison · '+growth+'% growth · '+spare+'% spare'))
   }
   $('overlap').hidden=!overlaps.length
   $('panelNames').textContent='Exclude these supply totals and keep their individual loads · '+overlaps.join(', ')
   for(const x of loads)if(phases.has(x.tag))x.phase=phases.get(x.tag)
   batch=loads
   const total=k=>fmt(demand(loads,k,null,null,target.factors).kva)
   summary.append($el('b',loads.length+' ready · '+loads.filter(x=>!x.bus).length+' unassigned · '+skipped+' headings or notes skipped'))
   if(loads.length)summary.append($el('div','Batch only · Winter '+total('w')+' kVA / Summer '+total('s')+' kVA'))
   if(issues.length)summary.append($el('div',issues.length+' errors · Correct the source before adding any rows.','bad'))
   for(const msg of [...issues,...flags])summary.append($el('div',msg))
   for(const x of loads){
    const r=list.insertRow()
    for(const v of [x.tag,x.bus||'Unassigned',x.kw+' '+x.unit,x.voltage||'—'])r.insertCell().textContent=v
    const select=$el('select')
    select.setAttribute('aria-label',x.tag+' phase')
    for(const n of [1,3])select.add(new Option(n,n,false,n===x.phase))
    select.onchange=()=>{const pos=list.parentElement.parentElement.scrollTop;phases.set(x.tag,Number(select.value));previewBatch();list.parentElement.parentElement.scrollTop=pos}
    r.insertCell().append(select)
    for(const v of [x.service,x.w+'%',x.s+'%',x.notes])r.insertCell().textContent=v
   }
   apply.disabled=!!issues.length||!loads.length
   apply.textContent=separate?'Create separate study':'Add '+loads.length+(loads.length===1?' load':' loads')
  }catch(e){summary.append($el('div',e.message,'bad'))}
 }
 $('importLoads').onclick=()=>{$('csvFile').value='';$('asNew').checked=true;phases.clear();$('omit').checked=false;input.value='';$('clearBus').checked=false;apply.textContent='Add loads';previewBatch();dialog.showModal();input.focus()}
 $('closeBatch').onclick=()=>dialog.close()
 input.oninput=()=>{phases.clear();$('omit').checked=false;previewBatch()}
 $('omit').onchange=$('clearBus').onchange=previewBatch
 apply.onclick=()=>{
  if(apply.disabled)return
  $('busFilter').value=''
  if(equipment){
   const base=equipment.name
   let suffix=1
   while(data.items.some(x=>x.name.toLowerCase()===equipment.name.toLowerCase()))equipment.name=base+' ('+(++suffix)+')'
   identify(equipment);activeSupply=equipment.nodes[0].id
   change(()=>{data.idx=data.items.push(equipment)-1})
   dialog.close();location.hash='distribution';return
  }
  change(()=>{project().loads.push(...batch)})
  dialog.close();location.hash='loads'
 }
}

