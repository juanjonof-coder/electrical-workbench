// Local-only engineering references. Read the JSON payload as data, never as a document.
// Keep one compressed source per collection. Index metadata and normalized page text
// separately so browsing does not inflate the whole library.
;(()=>{
 'use strict'
 const MB=1024*1024, cap=200*MB
 const own=(o,k)=>o!=null&&Object.hasOwn(o,k)
 const check=(ok,msg='Invalid collection')=>{if(!ok)throw Error(msg)}
 const plain=(s,max=8192)=>{
  if(s==null)return ''
  check(['string','number','boolean'].includes(typeof s)&&String(s).length<=max)
  return String(s)
 }
 const fold=s=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
 function parseBundle(raw){
  check(typeof raw==='string'&&raw.length<=cap)
  raw=raw.trimStart()
  if(raw.startsWith('<')){
   const tag=/<script\b(?=[^>]*\bid\s*=\s*["']payload["'])(?=[^>]*\btype\s*=\s*["']application\/json["'])[^>]*>/i.exec(raw)
   check(tag)
   const start=tag.index+tag[0].length,end=raw.indexOf('</script>',start)
   check(end>start)
   raw=raw.slice(start,end)
  }
  const x=JSON.parse(raw)
  if(Array.isArray(x?.tables)&&typeof x.title==='string'&&x.title.trim())return {docs:[x],single:x}
  check(Array.isArray(x?.docs)&&x.docs.length&&x.docs.length<=2000&&x.docs.every(d=>
   typeof d?.id==='string'&&d.id.trim()&&own(x.files,d.id)&&typeof x.files[d.id]==='string'))
  check(new Set(x.docs.map(d=>d.id)).size===x.docs.length)
  return {docs:x.docs,files:x.files,images:x.images||{}}
 }
 function binary(s){
  check(typeof s==='string'&&s.length<=cap)
  const b=atob(s),a=new Uint8Array(b.length)
  for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i)
  return a
 }
 async function unpack(encoded){
  check(typeof DecompressionStream==='function','This browser cannot unpack compressed collections.')
  const blob=encoded instanceof Blob?encoded:new Blob([binary(encoded)])
  const reader=blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader(),decoder=new TextDecoder('utf-8',{fatal:true})
  let text='',size=0
  while(true){
   const {value,done}=await reader.read()
   if(done)break
   if((size+=value.byteLength)>64*MB){await reader.cancel();throw Error('Collection exceeds 64 MB uncompressed.')}
   text+=decoder.decode(value,{stream:true})
  }
  return JSON.parse(text+decoder.decode())
 }
 function describe(d){
  const ref=plain(d.id,250).trim(),title=plain(d.title,2048).trim()||ref,edition=plain(d.edition,250).trim()
  check(title)
  return {ref,title,edition,category:plain(d.category,250),token:JSON.stringify([ref||title,edition])}
 }
 // Routing labels only. Keyword overlap cannot establish engineering applicability.
 const topics={
  project:/\bproject\b|one line|single line|load list|equipment register|schedule|electrical drawing/,
  nec:/\bnec\b|nfpa 70\b|national electrical code|code 2026/,
  assets:/equipment|switchgear|panelboard|switchboard|equipment rating|nameplate|transformer|motor control center|ul (?:845|891|1558)/,
  security:/redunda|contingenc|standby|emergency|transfer switch|alternate source|n 1 /,
  demand:/demand|load calculation|diversity|load list|article 220|load factor/,
  transformer:/transform|c57|\b450\b/,generator:/generator|genset|generating|\b445\b/,
  motor:/motor|induction|\b430\b/,drive:/\bvfd\b|variable (?:speed|frequency)|drive|61800|regenerat/,
  cable:/cable|ampacit|conductor|voltage drop|\b(?:310|392)\b/,
  raceway:/raceway|conduit|fill|cable tray|\b392\b/,
  ground:/grounding|earthing|lightning protection|ground grid|earth potential|\b250\b|ieee 8[01]\b/,
  flow:/load flow|power flow|voltage drop|impedance/,
  sequence:/sequence|fault current|short circuit|c37/,coord:/overcurrent|protect|coordination|circuit breaker|fuse|\b240\b|c37|relay/,
  relay:/relay|\bsel\b|inverse time|c37/,segments:/voltage drop|cable|conductor|impedance/,
  bond:/bonding|lightning protection|grounding conductor|\b250\b/,earth:/touch|lightning protection|step voltage|earth|soil|ieee 8[01]\b/,
  hrg:/\b(?:hrg|ngr)\b|neutral ground|resistance ground|high resistance|charging current/,
  flash:/arc flash|arcing|incident energy|arc energy|1584|70e/,duty:/interrupt|fault current|short circuit|sccr|c37/,
  branch:/branch circuit|overload|ocpd|\b(?:430|440)\b|motor/,spectrum:/harmonic|distort|ieee 519/,
  stages:/load step|block load|pickup|load sequencing|transfer switch/,
  battery:/battery|batteries|discharge|\bups\b|uninterruptible/,
  window:/motor protect|motor starting|thermal limit|locked rotor|overload/,
  supports:/cable tray|support|span|\b392\b/,mesh:/mesh|power flow|load flow|parallel|loop|network/,
  power:/active power|power factor|apparent power|reactive power|three phase|\bkva\b|\bkw\b/,
  pump:/pump|motor|vfd/
 }
 function classify(s){
  const t=Object.keys(topics).filter(k=>topics[k].test(s))
  if(t.includes('cable'))t.push('sizing','worksheet')
  return t
 }
 const storeNames=['docs','catalog','text','raw','pictures']
 let opening,cache
 function open(){
  if(!opening){
   opening=new Promise((resolve,reject)=>{
    const req=indexedDB.open('bifilar.private.collections.1',1)
    req.onupgradeneeded=()=>{
     for(const name of storeNames)req.result.createObjectStore(name)
    }
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>{
     const db=req.result
     db.onversionchange=()=>{db.close();opening=cache=null}
     resolve(db)
    }
   }).catch(e=>{opening=null;throw e})
  }
  return opening
 }
 async function read(store,key){
  const db=await open()
  return new Promise((resolve,reject)=>{
   const obj=db.transaction(store).objectStore(store),req=key===undefined?obj.getAll():obj.get(key)
   req.onerror=()=>reject(req.error)
   req.onsuccess=()=>resolve(req.result)
  })
 }
 const order=(a,b)=>a.title.localeCompare(b.title)||a.edition.localeCompare(b.edition)
 const stats=async()=> (await read('docs')).sort(order)
 async function commit(packs,remove){
  const db=await open()
  await new Promise((resolve,reject)=>{
   const tx=db.transaction(storeNames,'readwrite'),s=key=>tx.objectStore(key)
   tx.onabort=()=>reject(tx.error||Error('Storage changed'))
   tx.oncomplete=resolve
   const before=s('docs').getAll()
   before.onsuccess=()=>{
    try{
     const current=before.result
     if(remove.some(id=>!current.some(x=>x.id===id))||
      packs.some(p=>current.some(x=>p.doc.token===x.token&&!remove.includes(x.id))))throw Error('Storage changed')
     for(const id of remove){
      for(const name of storeNames)if(name!=='pictures')s(name).delete(id)
      s('pictures').delete(IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]))
     }
     for(const p of packs){
      const id=p.doc.id
      s('docs').add(p.doc,id)
      s('catalog').add(p.meta,id)
      s('text').add(p.text,id)
      s('raw').add(p.payload,id)
      for(const [num,img] of p.images)s('pictures').add(img,[id,num])
     }
    }catch{tx.abort()}
   }
  })
  cache=null
 }
 function picture(value){
  const bytes=binary(value)
  const png=[137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b)
  const webp=String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP'
  check(bytes.length>=16&&bytes.length<=16*MB&&(png||webp),'Only embedded WebP and PNG page images are supported.')
  return new Blob([bytes],{type:png?'image/png':'image/webp'})
 }
 async function prepare(archive,desc,budget){
  const id='private-'+crypto.randomUUID(),images=[],meta=[],text=[]
  // Keep the existing gzip stream for large source files, never the HTML shell.
  const packed=!archive.single
  let blob=packed?new Blob([binary(archive.files[desc.ref])]):new Blob([JSON.stringify(archive.single)])
  const d=packed?await unpack(blob):archive.single
  check(Array.isArray(d?.tables)&&(!d.pages||Array.isArray(d.pages)))
  check(!d.id||!desc.ref||String(d.id)===desc.ref)
  const doc={...desc,id,warning:plain(d.warning),count:d.tables.length,rows:0,pages:d.pages?.length||0,images:0,saved:Date.now()}
  budget.items+=doc.pages+doc.count
  check(budget.items<=100000,'Import fewer collections at a time.')
  const pages=new Set()
  for(const [i,p] of (d.pages||[]).entries()){
   const content=typeof p==='string'?p:p?.text||p?.ocr||''
   const raw=plain(content,2*MB),terms=fold(raw)
   budget.chars+=terms.length
   check(budget.chars<=80*MB,'Import fewer page collections at a time.')
   if(p?.key&&own(archive.images,p.key)){
    const img=picture(archive.images[p.key])
    images.push([i+1,img]);pages.add(i+1);doc.images++
    budget.img+=img.size;check(budget.img<=cap,'Too many page images.')
   }
   text.push(terms)
   const section=plain(p?.section,2048)
   meta.push({type:'p',pos:i,title:section||'Source page '+(i+1),page:i+1,
    image:pages.has(i+1),headers:['Page','Source text'],total:raw.split(/\r?\n/).length,
    note:raw.trim().slice(0,220).replace(/\s+/g,' '),state:p?.ocr?'OCR · verify transcription':''})
  }
  for(const [i,t] of d.tables.entries()){
   const headers=t?.columns||t?.headers
   check(Array.isArray(headers)&&headers.length&&headers.length<=256&&Array.isArray(t.rows),'Invalid table headers or rows.')
   const body=[]
   for(const row of t.rows){
    check(Array.isArray(row)&&row.length===headers.length,'A table row has the wrong number of cells.')
    for(const v of row)plain(v,65536)
    body.push(fold(row.join(' ')))
   }
   // Preserve row boundaries so a result can point back to the relevant cells.
   const terms=body.join('\n')
   budget.cells+=terms.length
   check(budget.cells<=100*MB,'Import fewer table collections at a time.')
   text.push(terms)
   doc.rows+=t.rows.length
   const number=Number(t.page),page=Number.isSafeInteger(number)&&number>0?number:null
   const note=[plain(t.reference),plain(t.sheet),plain(t.notes)].filter(Boolean).join(' · ')
   meta.push({type:'t',pos:i,title:plain(t.title,2048)||'Table '+(i+1),page,image:pages.has(page),
    headers:headers.map(v=>plain(v)),total:t.rows.length,edition:plain(t.edition),state:plain(t.state),note})
  }
  if(!meta.length)meta.push({type:'d',pos:0,title:doc.title,note:doc.warning||'Metadata only',headers:[],total:0})
  return {doc,meta,text,payload:{blob,packed},images}
 }
 async function index(full){
  const docs=await stats(),stamp=docs.map(d=>d.id).join(' ')
  if(!cache||cache.stamp!==stamp){
   const result={stamp,entries:[],docs:new Map()}
   for(const d of docs){
    const items=await read('catalog',d.id)
    if(!items)continue
    result.docs.set(d.id,d)
    const origin=fold([d.ref,d.category,d.title,d.edition].join(' '))
    for(const m of items){
     const head=fold([m.title,m.page,m.edition,...m.headers,m.note].join(' '))
     const family=classify(origin+' '+head)
     result.entries.push({id:d.id+'-'+m.type+m.pos,m,d,head,origin,family})
    }
   }
   cache=result
  }
  const result=cache
  if(full&&!result.text){
   const pages=new Map()
   for(const d of docs)if(d.pages||d.count)pages.set(d.id,await read('text',d.id))
   result.text=pages
  }
  return result
 }
 const decode=async id=>{
  const data=await read('raw',id)
  check(data,'That source has been removed.')
  return data.packed?unpack(data.blob):JSON.parse(await data.blob.text())
 }
 const limitOf=(n,defaultValue=100)=>Math.min(500,Math.max(1,Math.floor(+n)||defaultValue))
 const startAt=n=>Math.max(0,Math.floor(+n)||0)
 function extract(entry,data,filter='',offset=0,limit=100){
  const {m}=entry
  if(m.type==='d')return {headers:[],rows:[],total:0,offset:0}
  let items
  if(m.type==='t')items=data.tables[m.pos].rows
  else{
   const page=data.pages[m.pos]
   const content=typeof page==='string'?page:page.text||page.ocr||''
   items=content.split(/\r?\n/).map(line=>[m.page,line])
  }
  const q=String(filter).trim().toLowerCase()
  if(q)items=items.filter(line=>line.join(' ').toLowerCase().includes(q))
  offset=startAt(offset)
  const rows=items.slice(offset,offset+limitOf(limit)).map(line=>line.map(v=>v==null?'—':String(v)))
  return {headers:[...m.headers],rows,total:items.length,offset}
 }
 async function table(id,filter='',offset=0,limit=100){
  const e=(await index(false)).entries.find(e=>e.id===id)
  check(e,'Source not found.')
  return extract(e,await decode(e.d.id),filter,offset,limit)
 }
 async function image(id,number){
  const e=(await index(false)).entries.find(e=>e.id===id)
  const n=Number(number||e?.m.page)
  if(!e||!Number.isSafeInteger(n)||n<1)return null
  const photo=await read('pictures',[e.d.id,n])
  if(!photo||!['image/webp','image/png'].includes(photo.type))return null
  return new Promise((resolve,reject)=>{
   const r=new FileReader()
   r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(photo)
  })
 }
 async function search(query='',topic='',limit=20,offset=0,preview=true){
  const q=fold(String(query??'').slice(0,500)),tokens=q.split(' ').filter(Boolean)
  const data=await index(!!q),matches=[]
  for(const e of data.entries){
   if(topic&&topic!=='all'&&topic!=='*'&&!e.family.includes(topic))continue
   const textIndex=e.m.type==='t'?e.d.pages+e.m.pos:e.m.pos
   const body=q&&e.m.type!=='d'?data.text.get(e.d.id)?.[textIndex]||'':''
   if(tokens.some(t=>!e.head.includes(t)&&!e.origin.includes(t)&&!body.includes(t)))continue
   const score=(q&&e.head.includes(q)?50:0)+(q&&e.origin.includes(q)?25:0)+
    (q&&body.includes(q)?10:0)+(e.m.type==='t'?5:0)
   matches.push({e,score,body})
  }
  matches.sort((a,b)=>b.score-a.score)
  const selected=matches.slice(startAt(offset),startAt(offset)+limitOf(limit,20))
  const rows=[],byDoc=new Map()
  for(const {e,body} of selected){
   const {m,d}=e
   const need=tokens.filter(t=>!e.head.includes(t)&&!e.origin.includes(t))
   const matchRow=m.type==='t'&&need.length?body.split('\n').findIndex(row=>need.every(t=>row.includes(t)))+1:0
   const result={id:e.id,private:true,topics:[...e.family],kind:m.type==='t'?'Private table':m.type==='p'?'Private page':'Private source',
    title:m.title,source:[d.ref,d.title].filter(Boolean).join(' · '),edition:m.edition||d.edition,
    summary:[m.page?'Page '+m.page:'',matchRow?'Match in row '+matchRow:'',m.note].filter(Boolean).join(' · ')||'Local source',
    limits:[m.state,d.warning,'Reference only. Verify against the original. This entry cannot change calculations.'].filter(Boolean).join(' · '),
    page:m.page||null,image:!!m.image,matchRow,
    table:{headers:[...m.headers],rows:[],offset:0,total:m.total}}
   rows.push(result)
   if(preview&&m.type!=='d'){
    if(!byDoc.has(d.id))byDoc.set(d.id,[])
    byDoc.get(d.id).push({e,result})
   }
  }
  for(const [id,items] of byDoc){
   const raw=await decode(id)
   for(const {e,result} of items)result.table=extract(e,raw)
  }
  rows.total=matches.length
  return rows
 }
 function el(tag,text='',cls=''){
  const x=document.createElement(tag)
  if(text)x.textContent=text
  if(cls)x.className=cls
  return x
 }
 function button(label,action){
  const b=el('button',label)
  b.type='button';b.onclick=action;return b
 }
 function mount(host,refresh=()=>{}){
  const panel=el('details','','bfPrivate'),summary=el('summary','Private tables'),file=el('input')
  const review=el('div'),list=el('div','','privateList'),status=el('p')
  status.setAttribute('role','status')
  file.type='file';file.hidden=true;file.accept='.json,.html,.htm'
  file.setAttribute('aria-label','Private tables file')
  const pick=button('Choose local file',()=>file.click())
  const heading=el('p','Choose Bifilar-References-v51.json, an Electrical-Tables v2 archive or a source JSON file. Select collections to save in this browser. Other users of this browser profile can read them. No uploads. Clearing site data removes saved copies.')
  panel.append(summary,heading,file,pick,status,review,list)
  host.append(panel)
  let docs=[],busy=false
  const changed=()=>{
   try{Promise.resolve(refresh()).catch(()=>{status.textContent+=' Refresh this page to update the results.'})}
   catch{status.textContent+=' Refresh this page to update the results.'}
  }
  const disable=state=>{
   busy=state
   for(const item of panel.querySelectorAll('button,input'))item.disabled=state
  }
  const names=d=>[d.ref,d.title,d.edition].filter(Boolean).join(' · ')
  async function reload(){
   docs=await stats()
   const total=k=>docs.reduce((n,d)=>n+d[k],0)
   summary.textContent='Private tables · '+docs.length+(docs.length===1?' collection':' collections')
   list.replaceChildren()
   if(!docs.length)return
   list.append(el('p',[total('count')+' tables',total('rows')+' rows',total('pages')+' pages',total('images')+' images'].join(' · ')))
   function removal(ids,label,box){
    const remove=button(label,()=>{
     const cancel=button('Cancel',()=>{confirm.replaceWith(remove);cancel.remove()})
     const confirm=button('Confirm removal',async()=>{
      if(busy)return
      disable(true)
      try{
       await commit([],ids)
       status.textContent='Removed from this browser. The original file is unchanged.'
       review.replaceChildren()
       await reload();changed()
      }catch{status.textContent='Could not remove that source. Reload this page and try again.'}
      finally{disable(false)}
     })
     remove.replaceWith(confirm,cancel)
    })
    box.append(remove)
   }
   for(const d of docs){
    const row=el('div','','privateLine')
    row.append(el('span',names(d)+' · '+d.count+' tables · '+d.pages+' pages'))
    removal([d.id],'Remove',row);list.append(row)
   }
   if(docs.length>1)removal(docs.map(d=>d.id),'Remove all private collections',list)
  }
  function preview(archive){
   const entries=archive.docs.map(describe)
   check(new Set(entries.map(d=>d.token)).size===entries.length)
   const inputs=[],choices=el('div','','privateList')
   const updates=new Map(docs.map(d=>[d.token,d.id]))
   const draw=()=>{
    const select=inputs.filter(c=>c.input.checked)
    const replace=select.filter(c=>c.old).length
    save.disabled=select.length===0
    count.textContent=select.length+' selected'+(replace?' · '+replace+' will replace existing collections':'')
   }
   for(const d of entries){
    const label=el('label','','privateLine'),input=el('input')
    const old=updates.get(d.token)
    input.type='checkbox';input.checked=!old
    input.onchange=draw
    label.append(input,el('span',names(d)+(old?' · Replace saved copy':'')))
    choices.append(label);inputs.push({input,d,old})
   }
   const all=state=>()=>{for(const {input} of inputs)input.checked=state;draw()}
   const count=el('p')
   const save=button('Save selected in this browser',async()=>{
    const selected=inputs.filter(item=>item.input.checked)
    if(!selected.length||busy)return
    disable(true)
    const packs=[],budget={items:0,chars:0,img:0,cells:0}
    try{
     for(const {d} of selected){
      status.textContent='Checking collection '+(packs.length+1)+' of '+selected.length+'…'
      packs.push(await prepare(archive,d,budget))
     }
     status.textContent='Saving private tables…'
     await commit(packs,selected.map(c=>c.old).filter(Boolean))
    }catch(e){
     const detail=e.name==='QuotaExceededError'?'Insufficient browser storage.':e.message==='Storage changed'?'Collections changed in another tab. Reopen the file.':'Check the file format and selected collections.'
     status.textContent='No changes saved. '+detail
     disable(false);draw();return
    }
    review.replaceChildren()
    status.textContent='Saved '+selected.length+' collection'+(selected.length===1?'':'s')+' in this browser.'
    try{await reload()}catch{status.textContent+=' Reload to update the list.'}
    disable(false);changed()
   })
   const actions=el('div','','privateLine')
   actions.append(button('Select all',all(true)),button('Select none',all(false)),button('Cancel import',()=>{
    review.replaceChildren();status.textContent='No changes saved.'
   }))
   review.replaceChildren(actions,choices,count,save)
   draw()
  }
  file.onchange=async()=>{
   const f=file.files?.[0]
   if(!f||busy)return
   file.value='';review.replaceChildren();disable(true)
   status.textContent='Reading file…'
   try{
    check(f.size<=cap)
    const archive=parseBundle(await f.text())
    await reload();disable(false);preview(archive)
    status.textContent='Review the collections before saving. Existing editions are unchecked.'
   }catch{
    status.textContent='Cannot read this file. Choose a v2 archive or source JSON up to 200 MB.'
    disable(false)
   }
  }
  pick.disabled=true
  reload().then(()=>{pick.disabled=false}).catch(()=>{
   status.textContent='Local storage unavailable. Check browser permissions.'
  })
  return panel
 }
 window.BFPrivate=Object.freeze({mount,stats,search,table,image,parseBundle,unpack})
})()
