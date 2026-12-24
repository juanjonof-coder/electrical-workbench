;(()=>{
'use strict'
// The worksheet and the catalog read the same engine data.
const {amps,ambient,imp,tc}=CableSheet.reference()
const tables=[
 ['Conductor ampacity','NEC 310.16 · A',['AWG / kcmil','Cu 60°C','Cu 75°C','Cu 90°C','Al 60°C','Al 75°C','Al 90°C'],amps],
 ['Ambient correction','NEC 310.15(B)(1)(1) · Multipliers',['Air °C','60°C','75°C','90°C','Air °F'],ambient],
 ['AC impedance','NEC Chapter 9, Table 9 · Ω/kft',['AWG / kcmil','X PVC / Al','X steel','Cu R PVC','Cu R Al','Cu R steel','Al R PVC','Al R Al','Al R steel'],imp],
 ['Tray cable impedance','Southwire 45252 · Three-core copper · Ω/kft',['AWG / kcmil','R at 75°C','X at 60 Hz'],amps.filter(a=>tc[a[0]]).map(([size])=>[size,...tc[size]])],
 ['Motor current','Worksheet estimates · Three-phase induction motors',['HP','460 V · A'],Array.from(induction460)],
 ['Single conductor · free air','310.17 · A before tray factors and termination limits',['AWG / kcmil','Cu 60°C','Cu 75°C','Cu 90°C','Al 60°C','Al 75°C','Al 90°C'],CableSheet.reference().airRows]
].map(([title,notes,columns,rows])=>({title,notes,columns,rows}))
const scope=window.BFStudyScope
const topics={...Object.fromEntries(evidence.map(x=>[x.id,x.title])),project:'Project model',power:'Power calculator',sizing:'Cable sizing',nec:'Code checks',pump:'Pump feeder'}
const groups={engine:'Calculation tables',manufacturer:'Manufacturer data',benchmarks:'Study checks',standards:'Standards index',scope:'Missing data',private:'Private references'}
const records=[]
const necUrl='https://www.nfpa.org/codes-and-standards/nfpa-70-standard-for-electrical-wiring/70'
const keywords=['sizing cable segments branch nec pump','sizing cable segments nec pump','sizing cable segments flow mesh','sizing cable segments pump','motor branch pump assets nec','sizing cable segments nec']
const constraints=['Check material, corrected ampacity, installation method and terminal limits.','Apply the appropriate insulation column and verify the final terminal limit.','Check frequency, conductor arrangement and raceway material.','Applies to the identified three-core construction. Check the actual cable data sheet.','Selected 460 V entries from Table 430.250. Check the equipment data for the duty being assessed.','Free-air values alone do not establish allowable tray ampacity. Verify construction, grouping, spacing, cover and terminations.']
tables.forEach(({title,notes,columns,rows},i)=>records.push({
 id:'data-'+i,group:'engine',topics:keywords[i].split(' '),title,summary:notes,kind:'Calculation table',
 limits:constraints[i],edition:i===3?'Spec 45252':'NEC 2026 basis',source:i===3?'Southwire':'NFPA 70',
 url:i===3?'https://cabletechsupport.southwire.com/cablespec/download_spec/?country=CA&spec=45252#page=3':necUrl,
 table:{headers:columns,rows}
}))
for(const x of window.BFVendorData)records.push({...x,group:'manufacturer'})
for(const x of evidence)records.push({...x,group:'benchmarks',id:'check-'+x.id,topics:[x.id],summary:x.check,limits:x.scope,study:'hub.html?study='+x.id+'#powerStudies'})
for(const [id,s] of Object.entries(scope))records.push({id:'scope-'+id,group:'scope',kind:'Study coverage',topics:[id],title:topics[id],summary:s.available,limits:s.missing,inputs:s.inputs,source:s.references.join(' · ')})
for(const [ref,name,edition,ids] of BFIndex.standards)records.push({id:'ref-'+ref+'-'+edition,group:'standards',topics:ids.split(' '),kind:'Edition index',title:ref+' · '+name,source:ref,edition,summary:'Look up this edition in your private references.',query:ref,limits:'Confirm the governing edition and amendments. An index entry does not establish that the software implements the standard.'})
for(const [ref,name,ids,refs] of BFIndex.sections)records.push({id:'nec-'+ref,group:'standards',topics:ids.split(' '),kind:'Article index',title:'NEC '+ref+' · '+name,source:'NFPA 70',edition:'2026',url:necUrl,summary:refs.join(' · '),query:ref,limits:'Selected references. Check exceptions, local adoption and amendments in the original.'})
for(const [ref,title,edition,ids,limits] of [
 ['NFPA 70E','Electrical safety in the workplace','Confirm edition','flash coord relay duty','Selected safety pages only. These do not establish a work permit, PPE or safe work conditions.'],
 ['NFPA 780','Lightning protection systems','2026','ground bond earth','Selected pages only. A dedicated lightning protection design check is outside current coverage.']
])records.push({id:'ref-'+ref,group:'standards',topics:ids.split(' '),title:ref+' · '+title,kind:'Page index',source:ref,edition,summary:'Private collection · Review original page images alongside draft OCR.',query:ref,limits})
function norm(x){return String(x||'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}
const index=records.map(r=>norm([r.title,r.source,r.summary,r.kind,r.edition,r.limits,r.inputs,...r.topics.map(t=>topics[t]),r.table?.headers,r.table?.rows].join(' ')))
function search(query='',topic='',group=''){
 const q=norm(query),words=q.split(' ')
 return records.filter((r,i)=>(!group||r.group===group)&&(!topic||r.topics.includes(topic))&&words.every(w=>index[i].includes(w)))
   .sort((a,b)=>Number(norm(b.title+' '+b.source).includes(q))-Number(norm(a.title+' '+a.source).includes(q)))
}
function node(tag,text,cls){
 const el=document.createElement(tag)
 if(cls)el.className=cls
 if(text!=null)el.textContent=text
 return el
}
function anchor(text,url){
 const a=node('a',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a
}
// A selected equipment tag or manufacturer model can find local evidence.
// Only display text matches, never supply study inputs from a matching string.
function localLookup(body,selected){
 const box=node('div',null,'bkLookup')
 const b=node('button','Find selected equipment in private records')
 b.type='button'
 const out=node('div')
 out.setAttribute('role','status')
 b.onclick=async()=>{
  const asset=selected(),model=asset?.spec?.model
  const terms=[...new Set([model,asset?.tag].filter(v=>typeof v==='string'&&v.trim().length>2).map(v=>v.trim()))]
  out.replaceChildren()
  if(!terms.length){out.textContent='Select equipment with a tag or model in this study first.';return}
  b.disabled=true
  try{
   for(const term of terms){
    const list=await BFPrivate.search(term,'',3,0,false)
    out.append(node('p',term+' · '+list.total+' possible text matches'))
    for(const item of list){
     const line=node('details')
     line.append(node('summary',item.title+' · '+item.source))
     line.ontoggle=async()=>{
      if(!line.open||line.childElementCount>1)return
      const content=node('p','Checking…')
      line.append(content)
      try{
       const preview=await BFPrivate.table(item.id,'',Math.max(0,item.matchRow-1),1)
       content.textContent=[item.edition,item.summary,item.matchRow?preview.headers.map((key,i)=>key+' '+preview.rows[0]?.[i]).join(' · '):'',item.limits].filter(Boolean).join(' · ')
      }catch{content.textContent='Review this source in the knowledge base.'}
     }
     out.append(line)
    }
   }
   out.append(node('p','Confirm the exact equipment, conditions and revision. No study values changed.'))
  }catch{out.textContent='Private storage unavailable.'}
  b.disabled=false
 }
 box.append(b,out);body.append(box)
}
function inline(host,id,selected){
 const s=scope[id]
 if(!s||!host)return
 const panel=node('details',null,'bkInline')
 panel.dataset.topic=id
 const body=node('div'),links=node('div',null,'bkLinks')
 panel.append(node('summary','Engineering references'),body)
 const related=search('',id)
 const example=related.find(x=>x.example)
 const benchmark=related.find(x=>x.group==='benchmarks')
 const base='knowledge.html?topic='+encodeURIComponent(id)
 links.append(anchor('Open knowledge base ↗',base),anchor('Missing data ↗',base+'&group=scope'))
 if(example)links.append(anchor('Try '+example.title+' ↗',example.example))
 body.append(node('p',s.available),node('p','Project inputs · '+s.inputs),node('p','Limits · '+s.missing))
 if(benchmark)body.append(node('p','Published comparison · '+benchmark.check))
 body.append(links)
 const priv=node('div',null,'bkLinks');body.append(priv)
 if(selected)localLookup(body,selected)
 panel.ontoggle=async()=>{
  if(!panel.open)return
  try{
   const found=await BFPrivate.search('',id,1,0,false)
   priv.replaceChildren(anchor(found.total?found.total.toLocaleString()+' related private entries ↗':'Add private references ↗',base+(found.total?'&group=private':'&import=1')))
  }catch{priv.textContent='Local references unavailable in this browser.'}
 }
 host.append(panel)
 return panel
}
// Private extraction is always read-only. Report disagreements without replacing any calculator data.
async function compare(){
 const result=[]
 for(const [i,ref] of [[0,'310.16'],[1,'310.15(B)(1)(1)'],[2,'NEC Ch. 9 Table 9'],[4,'430.250'],[5,'310.17']]){
  const hits=await BFPrivate.search(ref,'',500,0,false)
  const match=hits.filter(x=>x.kind==='Private table'&&x.title.startsWith(ref)&&x.source.startsWith('NEC ·'))
  const row={ref,expected:tables[i].rows.length,matched:0,differences:[],unavailable:match.length!==1}
  result.push(row)
  if(row.unavailable)continue
  const archived=await BFPrivate.table(match[0].id,'',0,500)
  for(const r of tables[i].rows){
   const candidates=archived.rows.filter(x=>x[0]===String(r[0]??'—'))
   const current=candidates.length===1?candidates[0]:null
   if(current&&r.every((v,k)=>String(v??'—')===current[i===4&&k===1?5:k]))row.matched++
   else row.differences.push(r[0])
  }
 }
 return result
}
window.BFKnowledge=Object.freeze({records,search,groups,topics,tables,scope,inline,node,anchor,compare})
})()
