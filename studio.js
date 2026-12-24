// Presentation layer. The project and its engineering studies remain the only source of values.
const Studio=(()=>{
'use strict'
const paths={
 learn:'M3 4h6c2 0 3 1 3 3v14c0-2-1-3-3-3H3z M21 4h-6c-2 0-3 1-3 3v14c0-2 1-3 3-3h6z',
 home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 overview:'M3 4v16h18M8 15V9m5 6V5m5 10v-4',
 loads:'M3 4h18v16H3zM3 9h18M3 14h18M9 9v11',
 equipment:'M4 3h16v8H4zM4 13h16v8H4zM7 7h.4M7 17h.4M14 7h3m-3 10h3',
 distribution:'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
 cables:'M4 3v4m4-4v4M3 7h6v3a3 3 0 0 1-6 0zM6 13v3a3 3 0 0 0 6 0V8a3 3 0 0 1 6 0v3 M15 17v-3a3 3 0 0 1 6 0v3zM17 17v4m2-4v4',
 protection:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8.8 11.9l2.3 2.3 4.5-4.7',
 faults:'M14 2 4 14h7l-1 8 10-12h-7z',
 single:'M3 5h4v4H3zM17 15h4v4h-4zM7 7h5v10h5M9 12h6M19 3v5m-2-2 2 2 2-2',
 calculations:'M5 2.5h14v19H5zM8 6h8v3H8zM8.5 13h.1m3.4 0h.1m3.4 0h.1m-7.1 4h.1m3.4 0h.1m3.4 0h.1',
 deliverables:'M6 2h8l5 5v15H6zM14 2v6h5M9 12h7m-7 4h5',
 folder:'M2.5 6a2 2 0 0 1 2-2h5l2.5 3h7.5a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2z',
 down:'M6 9l6 6 6-6',right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',
 upload:'M4 15v5h16v-5M12 15V3M7 8l5-5 5 5',download:'M4 15v5h16v-5M12 3v12M7 10l5 5 5-5',
 add:'M5 12h14M12 5v14',undo:'M8 5l-5 5 5 5M3 10h11a6 6 0 0 1 6 6v2',
 rail:'M3 4h18v16H3zM9 4v16',menu:'M3 6h18M3 12h18M3 18h18',close:'M5 5l14 14M5 19 19 5',
 settings:'M10 2h4l.6 2.5 2 .9 2.3-1.2 2.2 3.6-1.9 1.7.2 2.2 2.1 1.6-1.3 4-2.7-.2-1.5 1.5-.1 2.7-4 .7-1.1-2.3-2.1-.6-2.1 1.5-2.9-3 1.3-2.3-.6-2.1-2.4-1 .6-4 2.7-.3 1.4-1.6-.3-2.6 3.6-1.7zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 studies:'M2 12h5l3-8 4 16 3-8h5',pulse:'M2 12h5l3-8 4 16 3-8h5',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 layers:'M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5',up:'M7 15l5-5 5 5',
 bank:'M4 3h16v18H4zM9 3v18M13 7h3m-3 4h3m-3 4h3'
}
function icon(k){
 const e=$el('span',null,'glyph')
 e.setAttribute('aria-hidden','true')
 e.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7"><path d="'+paths[k]+'"/></svg>'
 return e
}
const el=(tag,cls='',text)=>$el(tag,text,cls)
const group=(parent,cls,...children)=>{const a=el('div',cls);a.append(...children);parent.append(a);return a}
const groups=[['Project','home','loads','equipment','distribution'],['Studies',...(typeof PowerDesk!=='undefined'?['studies']:[]),'overview','cables','protection','faults','calculations'],['Outputs','single','deliverables']]
let small,drawer=false,collapsed=false
function navigation(){
 const mobile=small.matches,t=$('navToggle')
 document.body.classList.toggle('compactRail',!mobile&&collapsed)
 document.body.classList.toggle('drawerOpen',mobile&&drawer)
 $('shade').hidden=!mobile||!drawer
 $('rail').inert=mobile&&!drawer
 $('workspace').inert=mobile&&drawer
 t.setAttribute('aria-expanded',String(mobile?drawer:!collapsed))
 t.setAttribute('aria-label',mobile?'Open navigation':collapsed?'Expand navigation':'Collapse navigation')
 t.replaceChildren(icon(mobile?'menu':'rail'))
}
function hideMenu(focus=false){
 if(!drawer)return
 drawer=false;navigation()
 if(focus)$('navToggle').focus()
}
function init(sections){
 const nav=$('nav')
 nav.replaceChildren()
 for(const [title,...items] of groups){
  for(const [i,k] of items.entries()){
   const a=el('a')
   a.setAttribute('aria-label',sections[k])
   a.href='#'+k;a.dataset.section=k;a.title=sections[k]
   if(!i)a.dataset.group=title
   a.append(icon(k),el('span','navText',sections[k]))
   a.onclick=()=>{
    hideMenu(true)
    if(k==='equipment')activeSupply=''
    if(k==='distribution')activeParent=''
    if(page===k){render();window.scrollTo(0,0)}
   }
   nav.append(a)
  }
 }
 for(const [to,title,k] of [['calculators','Calculators','calculations'],['library','Knowledge base','layers'],['design','AI review','pulse'],['learning','Learning','learn']]){
  const a=el('a')
  if(to==='calculators')a.dataset.group='Workspace tools'
  a.href=to==='library'?'knowledge.html':'hub.html?v=51&from=project#'+to
  a.setAttribute('aria-label',title);a.title=title
  a.append(icon(k),el('span','navText',title+' ↗'))
  nav.append(a)
 }
 for(const [id,k] of Object.entries({criteria:'settings',dismiss:'close',undo:'undo',excelOpen:'upload',folderIcon:'folder',projectChevron:'down',newProject:'settings',openLine:'single',importLoads:'upload',export:'download',add:'add'}))$(id).prepend(icon(k))
 $('criteria').title='Project settings';$('criteria').setAttribute('aria-label','Project settings')
 $('excelOpen').setAttribute('aria-label','Import Excel switchgear')
 $('undo').setAttribute('aria-label','Undo last edit')
 $('newProject').setAttribute('aria-label','Edit project settings')
 $('newProject').onclick=()=>edit('criteria')
 $('openLine').onclick=()=>{location.hash='single'}
 $('skip').onclick=e=>{e.preventDefault();$('workspace').focus()}
 small=matchMedia('(max-width: 860px)')
 try{collapsed=localStorage.getItem('eew.rail')==='compact'}catch{}
 $('navToggle').onclick=()=>{
  if(small.matches){drawer=true;navigation();$('dismiss').focus();return}
  collapsed=!collapsed
  try{localStorage.setItem('eew.rail',collapsed?'compact':'full')}catch{}
  navigation()
 }
 $('dismiss').onclick=$('shade').onclick=()=>hideMenu(true)
 $('criteria').addEventListener('click',()=>hideMenu(true),true)
 $('rail').querySelector('.brand')?.addEventListener('click',()=>hideMenu(true))
 document.addEventListener('keydown',e=>{if(drawer&&e.key==='Escape')hideMenu(true)})
 small.addEventListener('change',()=>{drawer=false;navigation()})
 navigation()
}
function screen(key,p,title){
 hideMenu()
 if(typeof Journey!=='undefined'&&!readFailed&&!failed)Journey.remember(p.id,key)
 document.title=title+' · '+p.name+' | Bifilar'
 $('crumb').textContent=title
 $('projects').title=p.name
 $('dashboardActions').hidden=key!=='home'
 $('heading').textContent=key==='home'?p.name:title
 const descriptions={
  home:p.brief||'Review demand and trace each load back to its supply.',
  loads:'Select rows to assign a supply. Amber values use default power factor or efficiency.',
  equipment:'Add equipment and set its voltage and ratings before connecting loads.',
  distribution:'Connect bus sections and compare operating cases.',
  studies:'Study inputs follow this project. Examples are separate.',
  overview:'Compare connected load with summer and winter demand.',
  calculations:'Review the demand, service factors and feeder checks behind your totals.',
  single:'Follow each connection from the source to the load.',
  deliverables:'Export schedules and reports, or save a revision before the next change.',
  protection:'Review breaker and fuse ratings alongside trip settings.',
  faults:'Compare initial symmetrical fault currents for the active operating case.'
 }
 $('byline').textContent=descriptions[key]||''
 for(const a of $('nav').children){
  const on=a.dataset.section===key
  a.classList.toggle('active',on)
  if(on)a.setAttribute('aria-current','page')
  else a.removeAttribute('aria-current')
 }
}
function link(hash,cls){
 const a=el('a',cls);a.href='#'+hash;return a
}
function metric(box,{id,title,value,unit,detail,k,tint}){
 const card=link(id,'stat '+tint)
 group(card,'statHead',el('span','statLabel',title),icon(k))
 const number=el('strong','statValue',value)
 if(unit)number.append(el('small','',unit))
 card.append(number,el('span','statDetail',detail));box.append(card)
}
const fmtNumber=n=>n.toLocaleString('en-US',{maximumFractionDigits:0})
function comparison(box,a){
 const chart=el('article','surface comparison')
 const head=group(chart,'widgetTitle',el('h2','','Demand profile'))
 const legend=group(head,'keys')
 const series=[['kva','kVA'],['kw','kW']]
 const plot=group(chart,'plot')
 const y=group(plot,'ticks'), bars=group(plot,'bars')
 const keys=['installed','s','sp','w','wp','design'],labels=['Connected','Summer','Peak summer','Winter','Peak winter','Design']
 const vals=keys.map(k=>k==='design'?designPower(a):a.totals[k])
 const high=Math.max(1,...vals.flatMap(z=>[z.kva,z.kw]))
 const base=10**Math.floor(Math.log10(high/5)),step=[1,1.25,1.5,2,2.5,3,4,5,6,8,10].map(m=>m*base).find(m=>m>=high/5)||base*10
 const ticks=Math.max(3,Math.ceil(high/step)),max=ticks*step
 for(let i=ticks;i>=0;i--){
  const v=i*step
  const tick=el('div','tick',v.toLocaleString('en-US',{maximumFractionDigits:5}))
  y.append(tick)
 }
 for(const [key,unit] of series){
  const b=btn(unit,()=>{
   const off=b.getAttribute('aria-pressed')==='true'
   const other=key==='kw'?'kva':'kw'
   if(off&&chart.classList.contains('no-'+other)){
    chart.classList.remove('no-'+other)
    legend.querySelector('.'+other).setAttribute('aria-pressed','true')
   }
   chart.classList.toggle('no-'+key,off);b.setAttribute('aria-pressed',String(!off))
  },key)
  b.setAttribute('aria-pressed','true');b.title='Toggle '+unit;legend.append(b)
 }
 for(const [i,z] of vals.entries()){
  const pair=link('calculations','pairBars')
  const tip=el('span','tip')
  tip.append(el('strong','',labels[i]))
  pair.setAttribute('aria-label',labels[i]+' · '+fmt(z.kva)+' kVA · '+fmt(z.kw)+' kW. Open calculations.')
  for(const [key,unit] of series){
   const bar=el('i',key)
   bar.style.height=(z[key]/max*100)+'%'
   pair.append(bar)
   tip.append(el('span','',fmt(z[key])+' '+unit))
  }
  pair.append(el('span','axisLabel',labels[i]),tip);bars.append(pair)
 }
 box.append(chart)
}
function breakdown(box,p){
 const card=el('article','surface breakdown'),head=group(card,'widgetTitle',el('h2','','Load mix'))
 const by=el('select','dimension')
 by.setAttribute('aria-label','Group loads by')
 for(const [v,t] of [['type','By type'],['service','By service'],['unit','By unit']])by.add(new Option(t,v))
 head.append(by)
 const graphic=group(card,'mix')
 const labels={MOTOR:'Motors',HEATER:'Heaters',STATIC:'Static loads',VFD:'VFDs',LUMPED:'Lumped',XFMR:'Transformers',X:'Overrides',C:'Continuous',S:'Standby',I:'Intermittent',WR:'Welding'}
 const colors=['#108d80','#668de4','#f3b65b','#996cbd','#446882','#da7171','#91bbc3','#6d7f9f']
 const renderMix=()=>{
  const dim=by.value||'type',counts=new Map()
  for(const x of p.loads){const v=x[dim]||(dim==='type'?'STATIC':dim==='service'?'C':'kW');counts.set(v,(counts.get(v)||0)+1)}
  const rows=[...counts].sort((a,b)=>b[1]-a[1])
  const ring=el('div','ring'),key=el('div','ringKey')
  key.setAttribute('aria-live','polite')
  const num=el('strong','',fmtNumber(p.loads.length)),unit=el('small','','Loads')
  group(ring,'ringCenter',num,unit)
  ring.setAttribute('aria-hidden','true')
  let pct=0
  const arcs=[]
  for(const [i,[v,n]] of rows.entries()){
   const share=100*n/p.loads.length,c=colors[i%colors.length],gap=rows.length>1?Math.min(.48,share*.15):0
   arcs.push(c+' '+pct+'% '+(pct+share-gap)+'%', 'white '+(pct+share-gap)+'% '+(pct+share)+'%')
   pct+=share
   const item=group(key,'ringLine')
   const dot=el('i');dot.style.backgroundColor=c
   item.append(dot,el('span','',labels[v]||v),el('b','',fmtNumber(n)))
   item.title=(labels[v]||v)+' · '+share.toFixed(1)+'%'
   item.onmouseenter=()=>{num.textContent=share.toFixed(1)+'%';unit.textContent=labels[v]||v}
   item.onmouseleave=()=>{num.textContent=fmtNumber(p.loads.length);unit.textContent='Loads'}
  }
  ring.style.background='conic-gradient('+arcs.join(',')+')'
  graphic.replaceChildren(ring,key)
 }
 by.onchange=renderMix;renderMix()
 box.append(card)
}
function equipmentTable(box,p,ready){
 const surface=el('article','surface assetPanel')
 const header=group(surface,'widgetTitle',el('h2','','Equipment loading'))
 const tools=group(header,'assetTools'),search=el('input')
 search.type='search';search.placeholder='Find equipment';search.setAttribute('aria-label','Find equipment by tag or type')
 group(tools,'searchField',icon('search'),search)
 const menu=el('select','dimension')
 menu.setAttribute('aria-label','Filter equipment by type')
 menu.add(new Option('All types',''))
 const data=p.nodes.map(n=>{
  const a=ready?equipmentStudy(p,n):null
  const kva=a?.adjusted?.kva,limit=a?.study.limit||null
  const pct=limit&&a.valid&&Number.isFinite(kva)?100*kva/limit:null
  return {n,kind:n.kind||'Other',tag:n.tag,volts:+n.volts||null,count:a?.study.rows.length,limit,kva,pct,basis:a?.basis,split:n.buses?.length>1}
 })
 for(const k of [...new Set(data.map(x=>x.kind))].sort())menu.add(new Option(k,k))
 tools.append(menu)
 const wrapper=group(surface,'assetScroll'),table=el('table','assetTable')
 const hr=table.createTHead().insertRow(),body=table.createTBody()
 wrapper.append(table)
 const foot=group(surface,'assetFoot')
 const info=el('span');info.setAttribute('role','status')
 const back=btn('',()=>{start-=8;update()},'pageArrow'),next=btn('',()=>{start+=8;update()},'pageArrow')
 for(const [b,k,title] of [[back,'left','Previous equipment'],[next,'right','Next equipment']]){
  b.setAttribute('aria-label',title);b.append(icon(k));b.title=title
 }
 group(foot,'caption','Normal connections · Includes downstream loads')
 group(foot,'pages',info,back,next)
 let sort='pct',direction=-1,start=0
 const cols=[['tag','Equipment tag'],['kind','Type'],['volts','Voltage'],['count','Loads'],['kva','Design kVA'],['limit','Limit kVA'],['pct','Utilization']]
 for(const [k,title] of cols){
  const th=el('th'),b=btn(title,()=>{
   direction=k===sort?-direction:['kind','tag'].includes(k)?1:-1
   sort=k;start=0;update()
  })
  b.append(icon('down'));th.scope='col';th.append(b);hr.append(th)
 }
 const end=el('th');end.setAttribute('aria-label','Open equipment');hr.append(end)
 function update(){
  for(const [i,[k]] of cols.entries())hr.cells[i].setAttribute('aria-sort',k!==sort?'none':direction===1?'ascending':'descending')
  const q=search.value.toLowerCase().trim()
  const result=data.filter(r=>(!menu.value||r.kind===menu.value)&&(r.tag+' '+r.kind).toLowerCase().includes(q)).sort((a,b)=>{
   const x=a[sort],y=b[sort]
   if(x==null||y==null)return (x==null)-(y==null)
   return direction*(typeof x==='string'?x.localeCompare(y,undefined,{numeric:true}):x-y)
  })
  body.replaceChildren()
  for(const r of result.slice(start,start+8)){
   const row=body.insertRow()
   const open=()=>openRecord(r.n,false)
   const label=btn(r.tag,open,'assetLink')
   label.prepend(icon(({mcc:'equipment',gear:'bank',transformer:'faults',panel:'loads'})[Design.kind(r.n)]||'layers'))
   row.insertCell().append(label)
   for(const s of [r.kind,r.volts?fmtNumber(r.volts)+' V':'—',r.count??'—',Number.isFinite(r.kva)?fmt(r.kva):'—',r.limit?fmt(r.limit):r.split?'Per section':'—'])row.insertCell().textContent=s
   const cell=row.insertCell()
   if(r.basis)row.title=r.basis
   if(r.pct!=null){
    const meter=el('span','utilMeter'),fill=el('i')
    fill.style.width=Math.min(100,r.pct)+'%'
    meter.append(fill)
    const v=r.pct>100&&r.pct<100.05?'>100':r.pct.toFixed(1)
    group(cell,'util '+(r.pct>100?'over':r.pct>=90?'near':''),meter,el('b','',v+'%'))
   }else cell.textContent='—'
   row.insertCell().append(icon('right'))
   row.onclick=e=>{if(!e.target.closest('button')&&!window.getSelection()?.toString())open()}
  }
  if(!result.length){const td=body.insertRow().insertCell();td.colSpan=8;td.textContent='No matching equipment';td.className='noMatch'}
  info.textContent=result.length?(start+1)+'–'+Math.min(start+8,result.length)+' of '+result.length:'0 results'
  back.disabled=start===0;next.disabled=start+8>=result.length
 }
 search.oninput=menu.onchange=()=>{start=0;update()}
 update();box.append(surface)
}
function dashboard(p){
 const box=$('home');box.replaceChildren()
 const ready=p.loads.length>0&&!hasDraft()
 const a=ready?results(p).a:null
 const stats=group(box,'stats')
 const missing=hasDraft()?'Edits pending':'Awaiting loads'
 const linked=p.loads.filter(x=>x.bus&&p.nodes.some(n=>n.tag===x.bus)).length
 const rootCount=p.nodes.filter(n=>!n.parent).length
 metric(stats,{id:'overview',title:'Connected load',value:a?fmt(a.totals.installed.kva):'—',unit:'kVA',detail:a?fmt(a.totals.installed.kw)+' kW   ·   '+pfText(a.totals.installed)+' PF':missing,k:'faults',tint:'mint'})
 metric(stats,{id:'calculations',title:'Design demand',value:a?fmt(a.design):'—',unit:'kVA',detail:a?(a.basis?.split(' · ')[0]||names[a.peak])+' basis':missing,k:'pulse',tint:'iris'})
 metric(stats,{id:'equipment',title:'Equipment',value:fmtNumber(p.nodes.length),detail:rootCount+' top level   ·   '+(p.nodes.length-rootCount)+' downstream',k:'equipment',tint:'lilac'})
 metric(stats,{id:'loads',title:'Total loads',value:fmtNumber(p.loads.length),detail:linked===p.loads.length&&linked?'All loads assigned':linked+' assigned   ·   '+(p.loads.length-linked)+' unassigned',k:'layers',tint:'honey'})
 if(ready){
  const graphs=group(box,'charts')
  comparison(graphs,a);breakdown(graphs,p)
 }else{
  const blank=group(box,'surface startPanel',icon('loads'))
  const message=group(blank,'')
  message.append(el('h2','',hasDraft()?'Finish your load edits':'Add your first loads'),el('p','',hasDraft()?'Complete the highlighted rows to refresh the dashboard.':'Enter loads in the worksheet or import a switchgear workbook. Assign each load to its supply.'))
  const go=link('loads','link');go.textContent='Open load list';blank.append(go)
 }
 if(p.nodes.length)equipmentTable(box,p,ready)
 else{
  const newGear=btn('Add equipment',()=>editNode(),'green')
  group(box,'surface startPanel',icon('equipment'),el('h2','','Add the equipment that supplies your loads'),newGear)
 }
}
// Mount after the project runtime has restored the browser's records.
// All updates, including undo and project changes, use the same render lifecycle.
function mount(){
 sections.home='Dashboard'
 init(sections)
 const renderProject=render
 function refresh(){
  const p=project()
  screen(page,p,sections[page])
  if(page==='cables')$('byline').textContent='Three-phase AC · 60 Hz · Up to 600 V · Preliminary sizing'
  if(page==='home')dashboard(p)
  if(readFailed)$('storage').className='bad'
 }
 render=function renderWorkbench(){renderProject();refresh()}
 refresh()
}
return {mount}
})()
Studio.mount()
