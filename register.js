const $el=(type,text,cls)=>{const e=document.createElement(type);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}
const mainFields={tag:'Tag',description:'Description',kw:'Rating',unit:'Unit',voltage:'V',powerFactor:'Input PF',eff:'Efficiency',bus:'Supply',service:'Service',phase:'Ph',s:'Summer LF',su:'Summer duty',w:'Winter LF',wu:'Winter duty',rev:'Rev'}
const extra={type:'Equipment type',split:'Motor share',mpf:'Motor PF',pf:'Static PF',km:'Motor loading',flc:'Motor FLC (A)',duration:'Nonmotor duty',location:'Location',group:'Class',old:'Old bus',notes:'Notes'}
const serviceLabels={C:'Continuous',S:'Standby',I:'Intermittent',WR:'Welding'}
const typeLabels={MOTOR:'Motor',HEATER:'Heater',STATIC:'Static load',VFD:'Variable frequency drive',LUMPED:'Lumped load',XFMR:'Transformer'}
const choices={type:Object.keys(typeLabels),unit:['kW','HP','kVA','A','kvar'],service:['C','S','I','WR'],phase:['3','1'],duration:['','continuous','other']}
const output={installed:'Connected',s:'Summer',sp:'Peak summer',w:'Winter',wp:'Peak winter'}
const measures={kw:'kW',kvar:'kvar',kva:'kVA',amps:'A',pf:'PF'}
function metricText(z,m){
 const value=m==='pf'?calculatedPF(z):z[m]
 return value==null?'—':fmt(value)
}
let grid=[],expanded=-1
function relevant(line){
 const m=Number(line.raw.split)
 for(const [key,el] of Object.entries(line.cells)){
  if(!(key in extra))continue
  const visible=key==='split'?line.raw.unit==='kW'||m>0&&line.raw.unit!=='HP':
    ['mpf','pf'].includes(key)?m>0&&m<1:
    ['eff','km'].includes(key)?m>0:key==='flc'?m===1:key==='duration'?m===0:true
  el.parentElement.hidden=!visible
 }
}
function freshRow(){
 return sheetInputs({tag:'',kw:'',id:crypto.randomUUID()},project().v)
}
function pfText(z){return calculatedPF(z)?.toFixed(3)??'—'}
function primaryPower(z){return fmt(z.kw)+' kW  ·  '+fmt(z.kvar)+' kvar'}
function secondaryPower(z){return fmt(z.kva)+' kVA  ·  PF '+pfText(z)+(z.amps==null?'':'  ·  '+fmt(z.amps)+' A')}
function powerExplanation(z){
 return z.kva?'Calculated PF = kW ÷ √(kW² + kvar²) = '+pfText(z)+'. Calculations use unrounded values.':'Calculated PF is undefined at zero kVA.'
}
function explainValue(line,key){
 const z=line.result,r=line.raw,t=z[key]
 const label=output[key],motor=Number(r.split)>0
 const info=[label+' · '+fmt(t.kw)+' kW · '+fmt(t.kvar)+' kvar · '+fmt(t.kva)+' kVA']
 info.push('Rating '+r.kw+' '+r.unit+' at '+(r.voltage||'unknown')+' V. Motor share '+r.split+'.')
 if(motor)info.push('Motor input = '+r.kw+(r.unit==='HP'?' × '+(project().factors._workbook?'0.746':'0.74569987'):'')+' × '+r.split+' × '+(key==='installed'?1:r.km)+' ÷ '+r.eff+' kW. Motor PF '+r.mpf+'.')
 if(r.split<1)info.push('Static electrical input '+fmt(z.stat)+' kW at PF '+r.pf+'. '+(r.workbookEfficiency?'Workbook input = nameplate '+(r.unit==='kVA'?'× PF ':'')+'÷ '+r.eff+'.':{A:'kVA = A × V × √phases ÷ 1000. kW = kVA × PF.',kVA:'kW = kVA × PF.',kvar:'kW = kvar ÷ tan(acos(PF)).',kW:'Static kW is already electrical input.'}[r.unit]||''))
 if(key!=='installed'){
  const season=key[0],duty=Number(r[season+'u']??1),peak=key.endsWith('p')
  if(peak)info.push('Peak duty is 1 for any positive duty and 0 otherwise. Entered duty = '+duty+'.')
  info.push('Operating base × service × season × duty = '+fmt(z.c.kw)+' × '+z.md+' × '+r[season]+' × '+(peak?Number(duty>0):duty)+' = '+fmt(t.kw)+' kW.')
 }
 info.push(powerExplanation(t),'Each component contributes kW × tan(acos(PF)) in kvar. Combine real and reactive power using √(kW² + kvar²).',t.amps==null?'Enter voltage to calculate current.':'Current = kVA × 1000 ÷ ('+r.voltage+' × √'+r.phase+') = '+fmt(t.amps)+' A.')
 explain(r.tag+' · '+label,info)
}
function validateGrid(commit){
 const p=project(),checked=gridCheck(grid.map(l=>l.raw),p)
 let errors=0
 for(const [i,line] of grid.entries()){
  const {x,error,field}=checked[i]
  if(line.detail?.isConnected){
   relevant(line)
   line.detail.querySelector('.detailTag').textContent=line.raw.tag||'Row '+(i+1)
   line.detail.querySelector('.detailName').textContent=line.raw.description||'Load details'
   const button=line.detail.querySelector('#useFLC'),a=suggestedFLC(line.raw)
   const note=line.detail.querySelector('.currentNote')
   note.hidden=!a
   button.hidden=!a||Number(line.raw.flc)===a
   if(a){
    button.textContent='Set FLC to '+a+' A'
    note.textContent='NEC Table 430.250 · '+line.raw.kw+' HP, 3-phase induction, 460 V column. '+(Number(line.raw.flc)>0?'Using entered FLC of '+line.raw.flc+' A.':'Estimate already uses '+a+' A. Set FLC only if applicable to this motor.')
   }
   const code=line.raw.service,rate=p.factors[code]
   line.detail.querySelector('.serviceNote').textContent=serviceLabels[code]+' · '+Number((rate*100).toFixed(6))+'% of operating input before seasonal factors and duty. '+(code==='S'?'Standby remains connected. ':'')+'Adjust in Project settings.'
  }
  line.cells.powerFactor.title=Number(line.raw.split)>0?'Motor PF':'Static PF'
  const motor=Number(line.raw.split)>0,eff=line.cells.eff
  eff.disabled=!motor&&!line.raw.workbookEfficiency
  if(eff.disabled)eff.value='—'
  else if(eff.value==='—')eff.value=line.raw.eff
  for(const key of [motor?'mpf':'pf','eff']){
   const el=key==='eff'?eff:line.cells.powerFactor
   const check=!el.disabled&&!line.raw[key+'Entered']&&Number(line.raw[key])===({eff:.95,mpf:.9,pf:1})[key]
   el.classList.toggle('verify',check)
   el.title=({eff:!eff.disabled?'Efficiency (0.91 = 91%)':'No motor share',mpf:'Motor PF',pf:'Static PF'})[key]+(check?' · Matches default, verify input':'')
  }
  line.result=error?null:rowPower(x,p.factors)
  line.tr.classList.toggle('invalid',!!error)
  line.issue.textContent=error||''
  line.issue.hidden=!error
  if(error)errors++
  for(const k of Object.keys(output)){
   for(const [m,b] of Object.entries(line.out[k])){
    b.disabled=!!error
    b.textContent=error?'—':metricText(line.result[k],m)
   }
  }
  for(const [k,el] of Object.entries(line.cells))el.classList.toggle('error',k===field)
 }
 showNEC(checked)
 loadTotals()
 if(commit){
  if(errors)p.pending=grid.map(l=>l.raw)
  else{
   const loads=checked.map(z=>z.x)
   applySheet(p,loads);delete p.pending
   setup(p);identify(p)
   $('nodeTags').replaceChildren(...p.nodes.map(x=>new Option(x.tag,x.tag)))
  }
  write()
 }
 $('export').disabled=!!errors||!grid.length
 $('importLoads').disabled=!!errors;allocation()
 summary()
 if(errors){
  $('warning').hidden=false
  $('warning').textContent=errors+' incomplete '+(errors===1?'row':'rows')+' · '+(failed?'Storage unavailable':'Draft saved locally')+'. Complete or remove highlighted rows to update totals and enable import and export.'
 }
}
function writeField(l,k,v){
 const r=l.raw
 if(k==='powerFactor')k=Number(r.split)>0?'mpf':'pf'
 if(['split','km','eff','w','s','wu','su','mpf','pf'].includes(k)&&/^\d+(\.\d+)?%$/.test(v))v=Number(v.slice(0,-1))/100
 if(['unit','kw','phase','voltage','split','type'].includes(k)&&String(r[k])!==String(v))r.flc=null
 if(['mpf','pf','eff'].includes(k))r[k+'Entered']=true
 r[k]=v
 if(k==='unit'&&v==='HP'){r.split=1;r.type='MOTOR'}
 if(k==='type'&&String(v).toUpperCase()==='STATIC'&&r.unit==='kW')r.split=0
 if(k==='unit'&&['kVA','A','kvar'].includes(v)){r.split=0;if(r.type==='MOTOR')r.type='STATIC'}
 if(k==='type'&&String(v).toUpperCase()==='MOTOR'&&r.unit==='kW')r.split=1
 if(k==='split'&&Number(v)===0&&r.type==='MOTOR')r.type='STATIC'
 for(const [field,el] of Object.entries(l.cells)){
  const actual=field==='powerFactor'?(Number(r.split)>0?'mpf':'pf'):field
  if(el!==document.activeElement)el.value=r[actual]??''
 }
}
function pasteRange(e,i,k){
 const text=e.clipboardData.getData('text/plain')
 if(!/[\t\n]/.test(text))return
 e.preventDefault()
 try{
  const table=readTable(text.replace(/\r?\n$/,''))
  const cols=Object.keys(mainFields),start=cols.indexOf(k)
  if(start<0||table.some(r=>r.length+start>cols.length)||table[0].some(x=>x.toLowerCase()==='rating'))throw Error('Use Import for complete worksheets with headers. For direct paste use Tag, Description, Rating, Unit, V, Input PF, Motor efficiency and Supply.')
  const visible=grid.slice(i).filter(l=>!l.tr.hidden)
  prev=structuredClone(data)
  for(const row of table){
   if(!row.some(Boolean))continue
   const line=visible.shift()||makeLine(freshRow())
   row.forEach((v,j)=>{
    let key=cols[start+j]
    if(key==='eff'&&start===0&&row.length===7&&(!v||!Number.isFinite(Number(v.replace(/%$/,'')))))key='bus'
    if(key==='eff'&&!v&&Number(line.raw.split)===0)return
    if(key==='unit')v=choices.unit.find(t=>t.toLowerCase()===v.toLowerCase())||v
    writeField(line,key,v)
   })
  }
  $('find').value=$('busFilter').value=''
  validateGrid(true);renderRows()
 }catch(err){alert(err.message)}
}
function inputCell(l,k,title){
 const el=$el(choices[k]?'select':'input')
 const i=l.i
 if(choices[k])for(const x of choices[k]){
  const label=k==='service'?x+' · '+serviceLabels[x]:k==='type'?typeLabels[x]:x==='other'?'Noncontinuous':x||'Select…'
  el.add(new Option(label,x))
 }
 if(k==='type'){
  for(const t of new Set(grid.map(row=>row.raw.type)))if(t&&!choices.type.includes(t))el.add(new Option(t,t))
  el.add(new Option('Custom…','__custom__'))
 }
 if(k==='bus')el.setAttribute('list','nodeTags')
 if(k==='bus')el.placeholder='Unassigned'
 if(k==='tag')el.placeholder='Enter tag'
 if(k==='description')el.placeholder='Description'
 if(k==='voltage')el.placeholder='—'
 const actual=k==='powerFactor'?(Number(l.raw.split)>0?'mpf':'pf'):k
 el.value=l.raw[actual]??''
 el.setAttribute('aria-label',title+' row '+(i+1))
 l.cells[k]=el
 let started=false
 el.onfocus=()=>{started=false;if(el.select)el.select()}
 el.onblur=()=>{if(started&&el.tagName==='INPUT')el.value=l.raw[k==='powerFactor'?(Number(l.raw.split)>0?'mpf':'pf'):k]??'';if(started&&k==='bus'){validateGrid(true);updateFilters()}}
 el.oninput=()=>{
  if(!started){prev=structuredClone(data);started=true}
  if(k==='type'&&el.value==='__custom__'){
   const custom=prompt('Equipment type')?.trim()
   if(!custom||custom==='__custom__'){el.value=l.raw.type;return}
   if(!Array.from(el.options).some(o=>o.value===custom))el.add(new Option(custom,custom),el.options.length-1)
   el.value=custom
  }
  writeField(l,k,el.value)
  if(k==='bus'){
   project().pending=grid.map(x=>x.raw);write();summary();validateGrid(false)
  }else validateGrid(true)
 }
 el.onpaste=e=>pasteRange(e,i,k)
 el.onkeydown=e=>{
  if(e.key==='Enter'||(!choices[k]&&['ArrowDown','ArrowUp'].includes(e.key))){
   e.preventDefault();const dir=e.shiftKey||e.key==='ArrowUp'?-1:1
   let j=i+dir;while(grid[j]?.tr.hidden)j+=dir
   if(grid[j]&&(k in mainFields||k==='necFactor'))grid[j].cells[k].focus()
   else el.blur()
  }
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='d'&&k!=='tag'&&i){
   e.preventDefault()
   el.value=grid[i-1].raw[actual]??'';el.oninput()
  }
 }
 return el
}
function makeLine(raw){
 const i=grid.length,tr=$('rows').insertRow(),issue=$el('div',null,'issue')
 const l={i,tr,raw,cells:{},out:{},issue}
 grid.push(l)
 const open=btn('',()=>expandLine(i),'expand');open.append(rowIcon('M9 5l7 7-7 7'));open.setAttribute('aria-label','Details row '+(i+1));open.setAttribute('aria-expanded','false');l.open=open
 const pick=$el('input');pick.type='checkbox';pick.setAttribute('aria-label','Select row '+(i+1));l.pick=pick
 pick.onchange=allocation
 const controls=tr.insertCell();controls.className='pick';controls.append(pick,open)
 for(const [k,name] of Object.entries(mainFields)){
  const td=tr.insertCell();td.className=k
  td.append(inputCell(l,k,name))
  if(k==='tag')td.append(issue)
 }
 for(const k of Object.keys(output)){
  l.out[k]={}
  for(const [m,unit] of Object.entries(measures)){
   const b=btn('—',()=>explainValue(l,k),'number')
   b.title=output[k]+' · '+unit+' · Show calculation'
   l.out[k][m]=b;tr.insertCell().append(b)
  }
 }
 addNEC(l)
 return l
}
function rowIcon(path){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 const shape=document.createElementNS(svg.namespaceURI,'path')
 svg.setAttribute('viewBox','0 0 24 24')
 svg.setAttribute('aria-hidden','true')
 shape.setAttribute('d',path)
 svg.append(shape)
 return svg
}
function expandLine(i){
 const last=grid[expanded]
 if(last){
  last.open.setAttribute('aria-expanded','false');last.detail?.remove();last.detail=null;last.tr.classList.remove('selected')
  for(const k of Object.keys(extra))delete last.cells[k]
 }
 if(i===expanded){expanded=-1;return}
 expanded=i
 const l=grid[i];if(!l)return
 l.open.setAttribute('aria-expanded','true');l.tr.classList.add('selected')
 const tr=$el('tr'),td=tr.insertCell();td.colSpan=$('titles').rows[0].cells.length;l.tr.after(tr);l.detail=tr
 const detail=$el('div',null,'detail')
 const info=$el('div',null,'detailHead')
 info.append($el('b',null,'detailTag'),$el('span',null,'detailName'))
 const remove=btn('Remove row',()=>{
  if(!confirm('Remove this row and its connections?'))return
  prev=structuredClone(data)
  const p=project(),old=p.loads.find(x=>x.id===l.raw.id)
  if(old){drop(p,old.tag);p.loads.splice(p.loads.indexOf(old),1)}
  grid.splice(i,1);validateGrid(true);render()
 },'remove')
 const fields=$el('div',null,'detailGrid')
 function group(title,path){
  const box=$el('div',null,'detailGroup'),h=$el('h3',title)
  h.prepend(rowIcon(path));box.append(h);fields.append(box);return box
 }
 function field(k,label=extra[k]){
  const lab=$el('label',label,'field-'+k)
  lab.append(inputCell(l,k,extra[k]));return lab
 }
 const equipment=group('Equipment','M4 4h16v16H4z M14 7l-5 6h5l-3 4')
 equipment.append(field('type','Type'),field('duration'),field('split'),field('km'),field('mpf'),field('pf'),field('flc','Full-load current (A)'))
 const season=group('Seasonal demand','M3 19h18 M6 15V9 M12 15V4 M18 15v-3')
 season.append($el('small','Edit loading factors and duty directly in the schedule. Use 0–1 for both. Zero duty excludes the load at peak.'))
 const records=group('Reference','M5 3h10l4 4v14H5z M14 3v5h5 M9 12h6 M9 16h4')
 records.append(field('location'),field('group','Project class'),field('old'),field('notes'),$el('small','Class is a project label only. N is the default and has no effect on calculations.'))
 season.append($el('small',null,'serviceNote'))
 const use=btn('',()=>{
  const current=suggestedFLC(l.raw)
  if(!current)return
  l.cells.flc.value=current;l.cells.flc.oninput()
 })
 use.id='useFLC';equipment.append($el('small',null,'currentNote'),use)
 const close=btn('',closeDetails,'closeDetails')
 close.append(rowIcon('M6 6l12 12M6 18L18 6'))
 close.setAttribute('aria-label','Close load details')
 close.title='Close details (Esc)'
 remove.prepend(rowIcon('M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7'))
 info.append(remove,close)
 detail.append(info,fields)
 const legacy=project().comparison?.rows?.[l.raw.id]
 if(legacy){
  const prior=$el('details')
  prior.append($el('summary','Previous comparison inputs · reference only'),$el('p',Object.entries(legacy).filter(([k,v])=>v!=null).map(([k,v])=>k+' = '+v).join('  /  ')))
  detail.append(prior)
 }
 td.append(detail);validateGrid(false)
 const sheet=$('sheet'),bounds=sheet.getBoundingClientRect()
 const header=$('titles').offsetHeight
 const top=l.tr.getBoundingClientRect().top-bounds.top-header
 const bottom=tr.getBoundingClientRect().bottom-bounds.bottom
 if(top<0||bottom>0)sheet.scrollTop+=Math.min(top,bottom>0?bottom:0)
}
function updateFilters(){
 const b=$('busFilter'),previous=b.value
 const tags=[...new Set(grid.map(l=>l.raw.bus||'Unassigned'))]
 b.replaceChildren(new Option('All supplies',''),...tags.map(t=>new Option(t,t,false,t===previous)))
}
function filterRows(){
 const find=$('find').value.trim().toLowerCase(),bus=$('busFilter').value
 let count=0
 for(const l of grid){
  const x=l.raw
  const hide=!!((bus&&(x.bus||'Unassigned')!==bus)||![x.tag,x.description,x.location,x.bus,x.notes].join(' ').toLowerCase().includes(find))
  l.tr.hidden=hide;if(l.detail)l.detail.hidden=hide
  if(!hide)count++;else {l.pick.checked=false;if(l.i===expanded)expandLine(l.i)}
 }
 allocation()
 loadTotals()
 if(grid.every(l=>l.nec))showNEC(gridCheck(grid.map(l=>l.raw),project()))
 $('count').textContent=(count===grid.length?'':count+' of ')+grid.length+' loads'
}
function renderRows(){
 const p=project()
 grid=[];expanded=-1;$('rows').replaceChildren()
 const tr=$el('tr');const all=$el('input');all.type='checkbox';all.id='selectVisible';all.setAttribute('aria-label','Select visible loads')
 all.onchange=()=>{for(const l of grid)if(!l.tr.hidden)l.pick.checked=all.checked;allocation()}
 const th=$el('th');th.append(all);tr.append(th)
 for(const label of Object.values(mainFields))tr.append($el('th',label==='Motor efficiency'?'Motor eff.':label))
 for(const [k,label] of Object.entries(output))for(const unit of Object.values(measures)){
  const h=$el('th',label,'resultHead '+k);h.append($el('small',unit));tr.append(h)
 }
 for(const title of necTitles)tr.append($el('th',title,'nec'))
 $('titles').replaceChildren(tr)
 for(const raw of p.pending||p.loads.map(x=>sheetInputs(x,p.v)))makeLine(raw)
 if(!grid.length){
  const cell=$('rows').insertRow().insertCell();cell.colSpan=$('titles').rows[0].cells.length;cell.className='empty';cell.textContent='Add your first row or import a load list from Excel.'
 }
 updateFilters();filterRows();validateGrid(false)
 if(data.drafts?.[p.id]&&!hasDraft()){
  $('warning').hidden=false;$('warning').replaceChildren('An earlier worksheet draft is available. ',btn('Resume draft',()=>{
   try{
    const rows=p.loads.map(x=>sheetInputs(x,p.v))
    for(const e of draftRows(data.drafts[p.id],p))rows[e.index]={...freshRow(),...e.raw}
    prev=structuredClone(data);p.pending=rows;delete data.drafts[p.id];renderRows();validateGrid(true)
   }catch(e){alert(e.message)}
  }))
 }
}
function exportCSV(){
 const p=project(),columns={tag:'Tag',description:'Description',kw:'Rating',unit:'Unit',voltage:'Voltage',phase:'Phase',bus:'Supply',service:'Service',type:'Type',pf:'Static PF',mpf:'Motor PF',eff:'Eff. %',split:'Motor %',km:'km %',s:'Summer %',su:'Summer duty',w:'Winter %',wu:'Winter duty',flc:'Motor FLC',duration:'Duration',old:'Old bus',location:'Location',rev:'Rev',group:'Class',notes:'Notes'}
 const keys=['installed','s','sp','w','wp']
 const study=registerStudy(p.loads.map(x=>loadRow(x,p.v)),p.factors)
 const rows=[[...Object.values(columns),...keys.flatMap(k=>['kW','kvar','kVA','A','Calculated PF'].map(u=>names[k]+' '+u)),...necTitles,'NEC mode','Current basis']]
 for(const [i,item] of p.loads.entries()){
  const x=loadRow(item,p.v),z=rowPower(x,p.factors)
  rows.push([...Object.keys(columns).map(k=>x[k]),...keys.flatMap(k=>[...Object.values(z[k]),calculatedPF(z[k])]),...necFields(study.values[i]),x.necFactor==null?'Auto':'Manual',study.values[i].basis])
 }
 const out=rows.map(r=>r.map(v=>'"'+(typeof v==='string'&&/^\s*[=+@-]/.test(v)?"'":'')+String(v??"").replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=$el('a');a.href=URL.createObjectURL(new Blob(['\ufeff',out],{type:'text/csv'}));a.download='load-list.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}


const necTitles=['NEC factor','Current adj.','NEC kW','NEC kvar','NEC A']
function closeDetails(){
 if(expanded<0)return
 const l=grid[expanded]
 expandLine(expanded)
 l?.open.focus({preventScroll:true})
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&expanded>=0&&!$('loads').hidden&&!document.querySelector('dialog[open]')){
  e.preventDefault();closeDetails()
 }
})
function addNEC(l){
 l.nec=necTitles.map((name,j)=>{
  const td=l.tr.insertCell();td.className='nec'
  if(!j){
   const el=inputCell(l,'necFactor','NEC factor')
   el.inputMode='decimal'
   el.autocomplete='off'
   el.onpaste=null
   td.append(el);return el
  }
  const b=btn('—',()=>{
   const n=l.necValue
   if(!n)return
   explain(l.raw.tag+' · NEC load estimate',[
    n.basis+'. Seasonal multipliers are excluded.',
    n.base==null?'Voltage unavailable. Power uses connected load.':fmt(n.current)+' A basis × '+String(n.factor)+' factor = '+fmt(n.amps)+' A.',
    'Connected kW and kvar × current adjustment × factor = '+primaryPower(n)+'.',
    'Estimates use entered motor FLC first, then a matching induction table value, otherwise connected current. Verify before sizing.'
   ])
  })
  b.title=name+' · Show calculation';td.append(b);return b
 })
}
function necFields(n){
 return n?[n.factor,n.adj,n.kw,n.kvar,n.amps]:Array(5).fill(null)
}
function showNEC(checked){
 const box=$('necTotals'),study=registerStudy(checked.map(c=>c.error?null:c.x),project().factors)
 box.replaceChildren()
 for(const [i,l] of grid.entries()){
  const n=l.necValue=study.values[i]
  necFields(n).forEach((v,j)=>{
   const b=l.nec[j]
   if(!j){
    b.placeholder=n?'Auto · '+fmt(n.auto):'Auto'
    b.title=(n?.basis||'NEC factor')+' · Clear to restore Auto'
    return
   }
   b.disabled=!n
   b.textContent=v==null?'—':j===4?v.toFixed(1):fmt(v)
   b.title=(n?.basis||necTitles[j])+' · Show calculation'
  })
 }
 if(checked.some(c=>c.error)){box.textContent='Totals paused until edits are complete.';return}
 for(const g of study.groups){
  if($('busFilter').value&&$('busFilter').value!==(g.bus||'Unassigned'))continue
  const label=g.bus||'Unassigned',t=g.total
  const b=btn('',()=>explain(label+' · NEC load estimate',[
   'Manual factors override automatic values. Auto assumes 1.25 for continuous duty or service C without duty, otherwise 1.00 for nonmotors.',
   'Auto applies one 25% motor allowance per group unless a manual motor allowance exists. Standby is included unless set to 0.00. Unassigned loads are grouped for preview.',
   'Direct loads only. Current sums require a common supply, voltage and phase count. Verify using the separate feeder check.',
   ...g.items.map(({r,i})=>r.tag+' · '+String(study.values[i].factor)+' × · '+study.values[i].basis)
  ]))
  b.append($el('strong',label),$el('span',primaryPower(t)+' · '+fmt(t.kva)+' kVA'+(t.amps==null?'':' · '+fmt(t.amps)+' A')))
  box.append(b)
 }
}

function loadTotals(){
 const footer=$('loadTotals'),visible=grid.filter(l=>!l.tr.hidden)
 footer.replaceChildren()
 if(!visible.length||grid.some(l=>!l.result))return
 const row=footer.insertRow(),title=row.insertCell()
 title.colSpan=2
 title.append($el('b',visible.length===grid.length?'Total':'Filtered total'))
 row.insertCell().colSpan=Object.keys(mainFields).length-1
 for(const k of Object.keys(output)){
  let kw=0,kvar=0
  for(const l of visible){kw+=l.result[k].kw;kvar+=l.result[k].kvar}
  const z=power(kw,kvar)
  const first=visible[0]?.raw
  if(first&&visible.every(l=>l.raw.bus===first.bus&&l.raw.voltage==first.voltage&&l.raw.phase==first.phase))z.amps=power(kw,kvar,first.voltage,first.phase).amps
  for(const m of Object.keys(measures))row.insertCell().append($el('strong',metricText(z,m)))
 }
 const nec=row.insertCell()
 nec.colSpan=2
 for(const m of ['kw','kvar','amps']){
  const a=visible.map(l=>l.necValue?.[m])
  let total=a.reduce((a,b)=>a+b,0)
  if(m==='amps'){
   const first=visible[0]?.raw
   const supply=project().nodes.find(n=>n.tag===first?.bus)
   const voltage=Number(supply?.volts||first?.voltage),phase=Number(supply?.phases||first?.phase)
   const same=first&&first.bus&&voltage&&visible.every(l=>l.raw.bus===first.bus&&l.raw.voltage==voltage&&l.raw.phase==phase)
   const sum=k=>visible.reduce((s,l)=>s+(l.necValue?.[k]||0),0)
   total=same?Math.hypot(sum('kw'),sum('kvar'))*1000/voltage/(phase===3&&project().factors._workbook?1.732:Math.sqrt(phase)):NaN
  }
  row.insertCell().textContent=a.every(Number.isFinite)&&Number.isFinite(total)?fmt(total):'—'
 }
 nec.append(btn('View NEC totals by supply ↓',()=>{
  const box=$('necTotals').parentElement
  box.open=true;box.scrollIntoView({block:'nearest'})
 },'textBtn'))
}
document.getElementById('jump').onclick=e=>{
 const at=e.target.dataset.at
 if(at==null)return
 const cells=$('titles').rows[0].cells
 $('sheet').scrollLeft=Number(at)?cells[at].offsetLeft-cells[2].offsetLeft:0
}


function registerStudy(rows,factors){
 const study=necStudy(rows,factors)
 if(!factors?._workbook||typeof bookMotorA==='undefined')return study
 for(const group of study.groups){
  for(const {r,i,base} of group.items){
   if(r.flc||r.phase!==3||r.voltage!==480||!base.amps)continue
   const current=(r.unit==='HP'?bookMotorA[r.kw]:null)??base.amps*Math.sqrt(3)/1.732
   const n=study.values[i],scale=current/base.amps
   Object.assign(n,{current,adj:scale*1.732/Math.sqrt(3),amps:current*n.factor,kw:base.kw*scale*n.factor,kvar:base.kvar*scale*n.factor,kva:base.kva*scale*n.factor,basis:'Workbook schedule · '+(r.necFactor==null?'Auto':'Entered factor')})
  }
  for(const k of ['kw','kvar','amps'])if(group.total[k]!=null)group.total[k]=group.items.reduce((s,t)=>s+study.values[t.i][k],0)
  group.total.kva=Math.hypot(group.total.kw,group.total.kvar)
 }
 return study
}
