// Read saved Excel values locally. Do not execute formulas, links or macros.
async function excelSheets(file){
 if(file.size>64000000)throw Error('Workbook exceeds 64 MB.')
 const bytes=new Uint8Array(await file.arrayBuffer()),dv=new DataView(bytes.buffer)
 const u=i=>dv.getUint16(i,true),l=i=>dv.getUint32(i,true),decode=b=>new TextDecoder().decode(b)
 let end=bytes.length-22
 while(end>=0&&l(end)!==0x06054b50)end--
 if(end<0)throw Error('Choose an unencrypted Excel workbook.')
 const files=new Map()
 for(let j=0,pos=l(end+16);j<u(end+10);j++){
  if(l(pos)!==0x02014b50)throw Error('Invalid workbook directory.')
  const start=l(pos+42),offset=start+30+u(start+26)+u(start+28)
  files.set(decode(bytes.subarray(pos+46,pos+46+u(pos+28))),{offset,size:l(pos+20),method:u(pos+10)})
  pos+=46+u(pos+28)+u(pos+30)+u(pos+32)
 }
 let budget=120000000
 async function xml(name){
  const entry=files.get(name)
  if(!entry)throw Error('Missing Excel part '+name)
  const {offset,size,method}=entry
  let stream=new Blob([bytes.subarray(offset,offset+size)]).stream()
  if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
  else if(method)throw Error('Unsupported workbook compression.')
  const reader=stream.getReader(),parts=[]
  for(;;){
   const {value,done}=await reader.read()
   if(done)break
   if((budget-=value.length)<0){reader.cancel();throw Error('Workbook expands beyond the import limit.')}
   parts.push(value)
  }
  const doc=new DOMParser().parseFromString(await new Blob(parts).text(),'application/xml')
  if(doc.querySelector('parsererror'))throw Error('Invalid XML in '+name)
  return doc
 }
 const rel=new Map([... (await xml('xl/_rels/workbook.xml.rels')).querySelectorAll('Relationship')].map(x=>[x.getAttribute('Id'),x.getAttribute('Target')]))
 const sheets=new Map()
 const key=s=>s.toUpperCase().replace(/[ /]/g,'')
 for(const x of (await xml('xl/workbook.xml')).querySelectorAll('sheet')){
  const name=x.getAttribute('name'),path=rel.get(x.getAttribute('r:id'))
  if(path)sheets.set(key(name),{name,path:path.startsWith('/')?path.slice(1):'xl/'+path})
 }
 const strings=files.has('xl/sharedStrings.xml')?[...(await xml('xl/sharedStrings.xml')).querySelectorAll('si')].map(x=>x.textContent):[]
 async function read(tag){
  const sheet=sheets.get(key(tag))
  if(!sheet)throw Error('Missing equipment sheet for '+tag)
  const cells={_formulas:new Set()}
  for(const c of (await xml(sheet.path)).querySelectorAll('sheetData c')){
   if(c.querySelector('f'))cells._formulas.add(c.getAttribute('r'))
   const type=c.getAttribute('t'),v=c.querySelector('v')?.textContent
   if(type==='inlineStr')cells[c.getAttribute('r')]=c.textContent.trim()
   else if(v)cells[c.getAttribute('r')]=type==='s'?strings[+v].trim():!type||type==='n'?Number(v):v.trim()
  }
  return cells
 }
 return {read,has:tag=>sheets.has(key(tag)),names:[...sheets.values()].map(x=>x.name).filter(n=>/-SWG[ /]/i.test(n))}
}
async function excelProject(book,name){
 const p={nodes:[],loads:[],links:[],factors:{...serviceDefaults,_workbook:true}}
 const overrides=new Set()
 if(book.has?.('NEC Table 430.250')){
  const table=await book.read('NEC Table 430.250')
  p.factors._currents={}
  for(const key of Object.keys(table))if(/^A[0-9]+$/.test(key)){
   const hp=table[key],amps=table['B'+key.slice(1)]
   if(Number.isFinite(hp)&&hp>0&&Number.isFinite(amps)&&amps>0)p.factors._currents[hp]??=amps
  }
 }
 if(book.has?.('Loading Factors')){
  const factors=await book.read('Loading Factors'),seenTags=new Set()
  for(const row of Object.keys(factors).filter(k=>/^A[0-9]+$/.test(k)).map(k=>Number(k.slice(1))).sort((a,b)=>a-b)){
   const tag=String(factors['A'+row]).trim().toUpperCase()
   if(seenTags.has(tag))continue
   seenTags.add(tag)
   if(String(factors['D'+row]).trim().toUpperCase()==='X')overrides.add(tag)
  }
 }
 const seen=new Set(),differences=[]
 function unique(tag){
  if(!tag||seen.has(tag.toUpperCase()))throw Error('Missing or duplicate tag '+tag)
  seen.add(tag.toUpperCase())
 }
 function match(v,expected,label){
  if(!Number.isFinite(v)||!Number.isFinite(expected)||Math.abs(v-expected)>0.0001)throw Error(label+' differs from Excel. Check the sheet and save it after recalculating.')
 }
 async function visit(sheet,parent,bus,feeder){
  const c=await book.read(sheet),sw=/SWG\//i.test(c.D13),tag=sw?c.D13:c.D15
  if((!sw&&!parent)||(parent&&tag!==sheet))throw Error('Check equipment tag on '+sheet)
  unique(tag)
  const n={tag,id:crypto.randomUUID(),kind:sw?'Switchgear':tag.includes('MCC')?'MCC':'Panelboard',area:c.D11,volts:sw?c.D15:c.D17,phases:3,
   busAmps:sw?c.G15:parseFloat(c.K15),notes:[sw?c.D14:c.D16,(sw?c.G16:c.F18)+' kA',feeder].filter(Boolean).join(' · ')}
  p.nodes.push(n)
  if(parent){n.parent=parent.tag;parent.sections[n.id]=bus}
  else Object.assign(p,{name:tag,v:n.volts,growth:c.G51*100,spare:c.G52*100})
  if(sw){
   n.buses=[];n.sections={};n.area=c.D9
   if(parent)Object.assign(n,{allowanceMode:'custom',growth:(c.G51||0)*100,spare:(c.G52||0)*100})
   for(const start of [19,38]){
    const title=c['C'+start]
    if(!title||title==='N/A')continue
    const id=crypto.randomUUID()
    n.buses.push({id,name:title,rating:n.busAmps})
    for(let i=start+1;i<start+13;i++){
     const child=c['C'+i],slot=c['B'+i]
     if(!child)continue
     if(child==='SPARE'){n.notes+=' · '+title+' spare '+slot;continue}
     const node=await visit(child,n,id,slot)
     const a=equipmentStudy(p,node)
     for(const [j,col] of ['LM','PQ','TU','XY'].entries()){
      match(a.results[j].kw,c[col[0]+i],child+' kW')
      if(j===2&&Math.abs(a.results[j].kvar-c['U'+i])>0.0001&&Math.abs(a.results[3].kvar-c['U'+i])<0.0001){
       ;(n.winterReferences??={})[node.id]='U'+i
       differences.push('U'+i+' uses peak winter kvar for '+child+'. Workbook reference preserved.')
      }else match(a.results[j].kvar,c[col[1]+i],child+' kvar')
     }
    }
   }
  }else{
   Object.assign(n,{room:c.D12,frequency:c.D18,frame:parseFloat(c.M15),rating:parseFloat(c.O15),ratingRole:'trip',allowanceMode:'custom',growth:100*(c.G121??c.G51),spare:100*(c.G122??c.G52)})
   for(let i=21;i<=(c.B51&&String(c.B51).includes('Contingency')?50:120);i++){
    const f=k=>c[k+i]
    if(typeof f('B')!=='number'||!f('C'))continue
    unique(f('C'))
    const hp=f('J'),kw=f('K'),kva=f('L')
    if([hp,kw,kva].filter(Boolean).length!==1)throw Error(tag+' row '+i+' needs one nameplate rating.')
    const x=loadRow({tag:f('C'),description:f('D'),bus:tag,service:f('G'),phase:f('H'),voltage:f('I'),
     type:overrides.has(String(f('C')).trim().toUpperCase())?'X':hp?'MOTOR':'STATIC',kw:hp||kw||kva,unit:hp?'HP':kw?'kW':'kVA',split:hp?100:0,
     mpf:hp?f('M'):1,pf:hp?1:f('M'),eff:f('N')*100,workbookEfficiency:!hp,effEntered:true,mpfEntered:true,pfEntered:true,
     s:f('O')*100,su:f('P'),w:f('V')*100,wu:f('W'),rev:f('AI')||'',notes:sheet+' · Excel row '+i,
     sourceRow:i,necFactor:f('AC')??null},n.volts)
    if(c._formulas&&Number.isFinite(x.necFactor)&&!c._formulas.has('AC'+i)){
     x.sourceConstant=x.necOverride=x.necFactor
    }
    const result=rowPower(checkInputs(sheetInputs(x,p.v),p),p.factors)
    for(const [k,col] of [['s','QR'],['sp','TU'],['w','XY'],['wp',['AA','AB']]]){
     match(result[k].kw,f(col[0])??0,x.tag+' '+k+' kW')
     match(result[k].kvar,f(col[1])??0,x.tag+' '+k+' kvar')
    }
    p.loads.push(x)
   }
  }
  return n
 }
 const root=await visit(name)
 p.source27=true
 identify(p);setup(p)
 const result=equipmentStudy(p,root)
 const source=await book.read(name)
 const groups=result.groups
 const peak=Math.max(...result.results.map((_,i)=>groups.reduce((sum,g)=>sum+g.values[i].kva,0)))
 const design=peak*(1+p.growth/100)*(1+p.spare/100)
 match(design,source.F59,name+' design kVA')
 match(design*1000/p.v/1.732,source.G59,name+' design A')
 root.notes+=' · '+p.loads.length+' loads at import. Excel design (sum of bus kVA) '+design.toFixed(2)+' kVA, '+source.G59.toFixed(1)+' A. '+differences.join(' ')
 return p
}
const excelInput=$('excelInput'),excelPicker=$('excelPicker'),excelSelect=$('excelSelect')
$('excelOpen').onclick=()=>{excelInput.value='';excelInput.click()}
let currentBook
excelInput.onchange=async()=>{
 const file=excelInput.files[0]
 if(!file)return
 excelPicker.showModal();$('excelRun').disabled=true;excelSelect.replaceChildren()
 $('excelStatus').textContent='Reading locally…'
 try{
  currentBook=await excelSheets(file)
  if(!currentBook.names.length)throw Error('No switchgear sheets found.')
  excelSelect.replaceChildren(new Option('Choose switchgear…',''),...currentBook.names.map(x=>new Option(x,x)))
  $('excelStatus').textContent='Creates a separate project in this browser. Existing projects stay intact.'
 }catch(e){$('excelStatus').textContent=e.message}
}
excelSelect.onchange=()=>{$('excelRun').disabled=!excelSelect.value}
$('excelRun').onclick=async()=>{
 $('excelRun').disabled=excelSelect.disabled=true
 $('excelStatus').textContent='Checking loads and feeder totals against Excel…'
 try{
  const p=await excelProject(currentBook,excelSelect.value)
  if(!excelPicker.open)return
  if(data.items.some(x=>x.name===p.name))p.name+=' · '+new Date().toLocaleString()
  prev=structuredClone(data);data.idx=data.items.push(p)-1
  activeSupply=focusTag=$('find').value=$('busFilter').value=''
  activeParent=p.nodes[0].id
  history.replaceState(null,'','#distribution')
  persist();excelPicker.close();window.scrollTo(0,0)
 }catch(e){$('excelStatus').textContent=e.message}
 finally{excelSelect.disabled=$('excelRun').disabled=false}
}

