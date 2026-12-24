;(()=>{
'use strict'
const {groups,topics,search,node:el,anchor,compare}=BFKnowledge
const by=id=>document.getElementById('bk'+id)
const find=by('Find'),topic=by('Topic'),group=by('Group'),results=by('Results'),status=by('Status'),pager=by('Pager')
const params=new URLSearchParams(location.search)
for(const [id,name] of Object.entries(topics).sort((a,b)=>a[1].localeCompare(b[1])))topic.add(new Option(name,id))
for(const [id,name] of Object.entries(groups))group.add(new Option(name,id))
if(Object.hasOwn(topics,params.get('topic')))topic.value=params.get('topic')
if(Object.hasOwn(groups,params.get('group')))group.value=params.get('group')
if(location.hash==='#lookup'){
 try{find.value=sessionStorage.getItem('bifilar.lookup')||'';sessionStorage.removeItem('bifilar.lookup')}catch{}
}
function button(title,onClick){
 const b=el('button',title);b.type='button';b.onclick=onClick;return b
}
function paging(container,offset,total,n,go){
 container.replaceChildren()
 if(!total)return
 const prev=button('Previous',()=>go(offset-n)),next=button('Next',()=>go(offset+n))
 prev.disabled=offset<=0;next.disabled=offset+n>=total
 container.append(el('span',(offset+1)+'–'+Math.min(offset+n,total)+' of '+total.toLocaleString()))
 if(total>n)container.append(prev,next)
}
function displayTable(host,r){
 const filter=el('input'),toolbar=el('div',null,'bkTools'),scroll=el('div',null,'bkScroll'),nav=el('div',null,'bkPager')
 filter.type='search';filter.placeholder='Filter rows';filter.setAttribute('aria-label','Filter rows in '+r.title)
 toolbar.append(filter,nav);host.append(toolbar,scroll)
 let version=0
 async function draw(start=0){
  const v=++version
  try{
   const q=filter.value.trim().toLowerCase()
   const {headers,rows,total}=r.private?await BFPrivate.table(r.id,q,start,50):(()=>{
    const list=r.table.rows.filter(row=>!q||row.join(' ').toLowerCase().includes(q))
    return {headers:r.table.headers,rows:list.slice(start,start+50),total:list.length}
   })()
   if(v!==version)return
   paging(nav,start,total,50,draw)
   scroll.scrollLeft=0
   if(!rows.length){scroll.replaceChildren(el('p','No rows found.'));return}
   const t=el('table'),head=t.createTHead().insertRow(),body=t.createTBody()
   t.setAttribute('aria-label',r.title)
   for(const h of headers){const cell=el('th',h);cell.scope='col';head.append(cell)}
   rows.forEach((row,i)=>{
    const tr=body.insertRow()
    if(r.matchRow===start+i+1&&!q)tr.className='bkHit'
    for(const value of row)tr.insertCell().textContent=String(value??'—')
   })
   scroll.replaceChildren(t)
   const hit=t.querySelector('.bkHit')
   scroll.scrollTop=hit?Math.max(0,hit.offsetTop-head.offsetHeight):0
  }catch{if(v===version)scroll.textContent='Table unavailable. Refresh the library and check local storage.'}
 }
 filter.oninput=()=>draw()
 draw(r.matchRow?50*Math.floor((r.matchRow-1)/50):0)
}
function renderRecord(r){
 const row=el('details',null,'bkEntry'),head=el('summary'),heading=el('span')
 row.dataset.record=r.id
 heading.append(el('strong',r.title),el('span',[r.source,r.edition].filter(Boolean).join(' · ')))
 head.append(heading,el('span',r.kind,'bkType'))
 row.append(head)
 let ready=false
 row.ontoggle=()=>{
  if(!row.open||ready)return
  ready=true
  const main=el('div',null,'bkBody'),links=el('div',null,'bkLinks')
  const note=(label,txt)=>{
   const p=el('p');p.append(el('strong',label+' · '),document.createTextNode(txt));main.append(p)
  }
  if(r.summary)note(r.inputs?'Available':'Basis',r.summary)
  if(r.inputs)note('Project inputs',r.inputs)
  if(r.limits)note(r.inputs?'Outstanding work':'Limits',r.limits)
  if(r.example)links.append(anchor('Run example ↗',r.example))
  if(r.study)links.append(anchor('Open study ↗',r.study))
  if(r.url)links.append(anchor('View source ↗',r.url))
  if(r.query)links.append(button('Find in private references',()=>{find.value=r.query;topic.value='';group.value='private';reset();find.focus()}))
  if(r.topics.length===1&&r.group!=='scope'&&topics[r.topics[0]])links.append(anchor('Study limits ↗','?group=scope&topic='+r.topics[0]))
  main.append(links)
  if(r.table?.headers?.length)displayTable(main,r)
  if(r.image){
   const show=button('View page image',async()=>{
    show.disabled=true
    try{
     const src=await BFPrivate.image(r.id,r.page);if(!src)throw Error()
     const img=el('img');img.alt='Source page '+r.page;img.src=src;show.replaceWith(img)
    }catch{show.textContent='Image unavailable'}
   })
   main.append(show)
  }
  row.append(main)
 }
 return row
}
let offset=0,version=0,delay
const count=16
async function refresh(){
 const generation=++version
 const q=find.value.trim(),t=topic.value,g=group.value
 let all=search(q,t,g),local=[],err=''
 status.textContent='Checking references…'
 try{
  if(!g||g==='private')local=await BFPrivate.search(q,t,count,Math.max(0,offset-all.length),false)
 }catch{err=' • Private storage unavailable'}
 if(generation!==version)return
 const n=all.length+(local.total||0)
 if(offset&&offset>=n){offset=0;return refresh()}
 const records=[...all.slice(offset,offset+count),...local].slice(0,count)
 results.replaceChildren(...records.map(renderRecord))
 if(!n)results.append(el('p',g==='private'?'No matching local references. Check your filters or add a private collection.':'No matching references. Try a shorter term or reset the filters.'))
 if(n===1)results.firstElementChild.open=true
 status.textContent=n.toLocaleString()+' '+(n===1?'entry':'entries')+(t?' · '+topics[t]:'')+(local.total?' · '+local.total.toLocaleString()+' private':'')+err
 paging(pager,offset,n,count,v=>{offset=v;refresh();status.scrollIntoView({block:'start'})})
}
function reset(){clearTimeout(delay);offset=0;refresh()}
function updated(){report.replaceChildren();group.value='private';topic.value='';find.value='';reset()}
const mount=BFPrivate.mount(by('Private'),updated)
const report=el('div');report.setAttribute('role','status')
const check=button('Compare NEC tables',async()=>{
 check.disabled=true;report.textContent='Comparing rows…'
 try{
  const rows=await compare()
  report.replaceChildren(el('p','Working values versus saved NEC rows. This checks transcription only. Motor data covers the 460 V column.'))
  for(const x of rows)report.append(el('p',x.ref+' · '+(x.unavailable?'No unique source in private references':x.matched+' of '+x.expected+' rows match'+(x.differences.length?' · Inspect '+x.differences.join(', '):''))))
 }catch{report.textContent='Comparison unavailable. Check browser storage.'}
 check.disabled=false
})
mount.querySelector('button').after(check,report)
if(params.has('import')||group.value==='private')mount.open=true
find.oninput=()=>{clearTimeout(delay);delay=setTimeout(reset,150)}
topic.onchange=group.onchange=reset
by('Reset').onclick=()=>{topic.value=group.value=find.value='';reset();find.focus()}
window.addEventListener('pageshow',e=>{if(e.persisted)reset()})
reset()
})()
