// Bifilar local learning. No network, project writes, formula changes or model calls.
// Rebuild the project distribution from current committed records so edit, undo,
// removal, and exclusion immediately change the next lookup.
;((root)=>{
'use strict'
const key='bifilar.learning.1',projectKey='eew.projects.1'
const defaults=()=>({version:1,paused:false,excluded:[],rules:[],notes:[]})
const sampleId='69c30c64-9772-4bb5-a1ba-4bd753a81da6'
const get=x=>typeof x==='function'?x():x
const clean=x=>String(x??'').trim()
const scalar=x=>['number','string'].includes(typeof x)&&clean(x).length>0&&clean(x).length<=100&&
 !/^(?:NaN|[+-]?Infinity|undefined|null)$/i.test(clean(x))&&!/[\n\r\0]/.test(x)
const numeric=v=>scalar(v)&&/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(clean(v))&&Number.isFinite(+v)
const safe=x=>typeof x==='string'&&!!x.trim()&&x.length<=160
const normalize=o=>{
 if(!o||typeof o!=='object'||Array.isArray(o))return null
 const entries=Object.entries(o).sort(([a],[b])=>a<b?-1:a>b?1:0)
 if(entries.some(([k,v])=>!safe(k)||v!=null&&!['string','number','boolean'].includes(typeof v)||clean(v).length>128))return null
 return Object.fromEntries(entries.map(([k,v])=>[k,clean(v)]))
}
function signature(domain,context){
 const canonical=normalize(context)
 return safe(domain)&&canonical?JSON.stringify([domain,canonical]):null
}
function eligible(p){
 return !!p&&safe(p.id)&&safe(p.name)&&p.id!==sampleId&&!['illustration','standalone'].includes(p.id)&&!p.example&&!p.demoVersion&&!p.sample&&p.name!=='Process utilities'&&
  !p.pending?.length&&Array.isArray(p.nodes)&&Array.isArray(p.loads)
}
function validate(m){
 if(!m||m.version!==1||typeof m.paused!=='boolean'||!Array.isArray(m.excluded)||!m.excluded.every(safe)||
 !Array.isArray(m.rules)||!Array.isArray(m.notes)||m.rules.length>1200||m.notes.length>200||
 !m.rules.every(r=>r&&['prefer','hide'].includes(r.kind)&&safe(r.key)&&safe(r.title)&&safe(r.label)&&scalar(r.value)&&signature(r.domain,r.context)&&Number.isFinite(r.time))||
 !m.notes.every(n=>n&&safe(n.scope)&&safe(n.title)&&typeof n.text==='string'&&!!n.text.trim()&&n.text.length<=500&&Number.isFinite(n.time)))
 throw Error('Learning memory is unreadable or incompatible.')
 return m
}
function feedback(m,entry){
 const {kind,domain,context,key:k}=entry,sig=signature(domain,context)
 if(!sig||!scalar(entry.value))throw Error('Choose a valid input.')
 const value=clean(entry.value)
 // One preference per field and context. A rejection is specific to that value.
 m.rules=m.rules.filter(r=>r.key!==k||signature(r.domain,r.context)!==sig||
  (r.value!==value&&!(kind==='prefer'&&r.kind==='prefer')))
 if(m.rules.length>=1200)throw Error('Memory full. Remove an old correction first.')
 m.rules.unshift({...entry,value,context:normalize(context),time:Date.now()})
 return validate(m)
}
function match(projects,readers,query,m){
 const {domain,context,projectId,fields}=query,sig=signature(domain,context)
 if(!sig||m.paused||!fields.length)return []
 const bins=new Map(fields.map(f=>[f.key,new Map()]))
 const rules=m.rules.filter(r=>signature(r.domain,r.context)===sig)
 const distinct=new Set()
 for(const p of projects){
  if(!eligible(p)||p.id===projectId||m.excluded.includes(p.id)||distinct.has(p.id))continue
  distinct.add(p.id)
  const evidence=new Map()
  const emit=row=>{
   if(row?.domain!==domain||signature(domain,row.context)!==sig||!row.values)return
   for(const f of fields){
    const raw=row.values[f.key]
    if(!scalar(raw))continue
    const value=f.numeric?(numeric(raw)?String(+raw):''):clean(raw)
    if(!value||!f.test(value))continue
    const count=evidence.get(f.key)||new Map()
    count.set(value,(count.get(value)||0)+1);evidence.set(f.key,count)
   }
  }
  try{for(const reader of readers)reader(p,emit)}catch{continue}
  // Each project contributes a total weight of one, even for a large load list.
  for(const [k,hist] of evidence){
   const bin=bins.get(k),total=[...hist.values()].reduce((a,b)=>a+b,0)
   for(const [value,n] of hist){
    const b=bin.get(value)||{value,score:0,sources:[]}
    b.score+=n/total;b.sources.push({name:p.name,n,total})
    bin.set(value,b)
   }
  }
 }
 return fields.map(f=>{
  const records=rules.filter(r=>r.key===f.key),pin=records.find(r=>r.kind==='prefer')
  const bin=bins.get(f.key)
  const sum=[...bin.values()].reduce((a,b)=>a+b.score,0)
  const candidates=[...bin.values()].filter(b=>!records.some(r=>r.kind==='hide'&&r.value===b.value))
   .sort((a,b)=>b.score-a.score||a.value.localeCompare(b.value))
  // Do not silently substitute the next most popular value for a rejection.
  const chosen=pin?(f.test(pin.value)?{value:pin.value,personal:true,sources:[]}:null):
   (candidates[0]?.score>sum/2+1e-9?candidates[0]:null)
  return {field:f,candidates,chosen,total:Math.round(sum),pin}
 })
}
function read(){
 const raw=localStorage.getItem(key)
 return {raw,m:raw===null?defaults():validate(JSON.parse(raw))}
}
function sources(){
 const db=JSON.parse(localStorage.getItem(projectKey)||'{"items":[]}')
 if(!Array.isArray(db?.items))throw Error('Project storage is unavailable.')
 return db.items.filter(p=>eligible(p)&&!db.drafts?.[p.id]?.length)
}
function update(raw,fn){
 const state=read()
 if(state.raw!==raw)throw Error('Learning changed in another view. Reopen to refresh.')
 fn(state.m)
 localStorage.setItem(key,JSON.stringify(validate(state.m)))
}
const api={signature,eligible,match,feedback,validate,defaults,normalize,numeric}
if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
if(!root?.document)return
function text(tag,value,cls){
 const el=document.createElement(tag)
 if(value!=null)el.textContent=value
 if(cls)el.className=cls
 return el
}
const div=cls=>text('div',null,cls)
function button(label,click,cls){
 const b=text('button',label,cls)
 b.type='button'
 b.onclick=e=>{e.preventDefault();e.stopPropagation();click()}
 return b
}
function manage(){
 const a=text('a','Manage learning')
 a.href='hub.html?v=50#learning'
 return a
}
const scopeFor=(domain,ctx)=>domain==='study'&&ctx?.study?'study / '+ctx.study:domain
const guidance=(m,scope)=>m.paused?[]:m.notes.filter(n=>n.scope==='all'||n.scope===scope)
function lessonForm(box,scope,title,save){
 const form=text('details',null,'blExtra'),area=text('textarea')
 area.placeholder='What should you check next time?'
 area.maxLength=500;area.rows=2;area.setAttribute('aria-label','Review reminder')
 form.append(text('summary',scope==='all'?'Add a reminder across Bifilar':'Add a reminder for this tool'),area,
  button('Save reminder',()=>{
   if(!area.value.trim()){area.focus();return}
   save(m=>{
    if(m.notes.length>=200)throw Error('Remove a reminder before saving more.')
    m.notes.unshift({text:area.value.trim(),scope,title,time:Date.now()})
   },'Reminder saved.')
  }))
 area.addEventListener('keydown',e=>e.stopPropagation())
 for(const type of ['input','change'])area.addEventListener(type,e=>e.stopPropagation())
 box.append(form)
}
const caption=ctx=>Object.entries(ctx).filter(([,v])=>v!=='').map(([k,v])=>k.replace(/([a-z])([A-Z])/g,'$1 $2')+' '+v).join(' · ')
function collect(cfg){
 const context=normalize(get(cfg.context)),fields=[],keys=new Set()
 const projectId=get(cfg.projectId)
 for(const f of get(cfg.fields)||[]){
  const c=f.control
  if(!c?.isConnected||c.matches(':disabled,[readonly]')||c.closest('[hidden]')||!safe(f.key)||!safe(f.label)||keys.has(f.key))continue
  const isNum=c.type==='number'||c.tagName==='INPUT'&&['decimal','numeric'].includes(c.inputMode)
  if(!isNum&&c.tagName!=='SELECT')continue
  const test=v=>{
   try{
    if(!scalar(v)||f.valid&&!f.valid(v))return false
    if(!isNum)return [...c.options].some(o=>!o.disabled&&o.value===String(v))
    if(!numeric(v))return false
    if(c.type==='number'){
     const tmp=c.cloneNode(false);tmp.value=String(v)
     if(tmp.value===''||!tmp.validity.valid)return false
    }
    return true
   }catch{return false}
  }
  const value=isNum&&numeric(c.value)?String(+c.value):c.value
  fields.push({...f,numeric:isNum,test,value});keys.add(f.key)
 }
 return {domain:cfg.domain,context,fields,projectId}
}
function readers(domain){
 return ({study:[root.BFStudyHistory],cable:[root.BFCableHistory],load:[root.BFAssetHistory],
  equipment:[root.BFAssetHistory],project:[root.BFAssetHistory],spec:[root.BFSpecHistory],
  power:[root.BFPowerHistory],pump:[root.BFPumpHistory]})[domain]?.filter(Boolean)||[]
}
function mount(host,cfg){
 const box=text('details',null,'blMemory'),header=text('summary','Learning'),panel=div('blInside')
 box.dataset.learn=cfg.domain
 if(cfg.summary){header.textContent=cfg.summary;box.dataset.notes=''}
 box.append(header,panel);host.append(box)
 let disconnect=()=>{},timer
 const paint=(message='')=>{
  disconnect();clearTimeout(timer)
  const expanded=panel.querySelector('.blTeach')?.parentElement?.open
  panel.replaceChildren()
  if(!box.open||!box.isConnected)return
  const status=text('div',message,'blStatus')
  status.setAttribute('role','status');panel.append(status)
  const report=e=>{status.textContent=e?.message||'Learning unavailable. Check browser storage.'}
  try{
   const {m,raw}=read()
   const save=(fn,msg)=>{try{update(raw,fn);paint(msg)}catch(e){report(e)}}
   const head=div('blHead')
   head.append(text('strong',m.paused?'Learning paused':'Saved in this browser'),manage());panel.append(head)
   if(m.paused)return
   const q=collect(cfg),{domain,context,projectId}=q
   const scope=scopeFor(domain,context),title=clean(get(cfg.title)||domain).slice(0,150)
   for(const n of guidance(m,scope))panel.append(text('p',n.text,'blNote'))
   if(context&&q.fields.length){
    const readersHere=readers(domain)
    const db=readersHere.length?sources():[]
    const results=match(db,readersHere,q,m)
    const teach=text('details',null,'blExtra')
    const pins=div('blTeach')
    const record=(f,v,kind)=>save(cache=>feedback(cache,{domain,context,title,key:f.key,label:f.label,kind,value:v}),
     kind==='hide'?'Hidden for this context.':'Remembered for matching inputs.')
    const check=(f,v)=>{
     const now=collect(cfg),next=now.fields.find(a=>a.key===f.key)
     if(!next||f.control!==next.control||f.value!==next.value||!next.test(v)||
        signature(now.domain,now.context)!==signature(domain,context)||projectId!==now.projectId||
        raw!==read().raw)throw Error('Inputs changed. Close and reopen Learning.')
    }
    let displayed=0
    for(const {field:f,chosen,total,candidates,pin} of results){
     const c=f.control
     const show=v=>f.numeric?v:[...c.options].find(o=>o.value===v)?.text||v
     const unset=()=>save(cache=>{cache.rules.splice(m.rules.indexOf(pin),1)},'Correction forgotten.')
     if(f.test(f.value)){
      const row=div('blLearnRow')
      row.append(text('span',f.label),text('strong',show(f.value)))
      if(pin?.value===f.value)row.append(button('Forget',unset))
      else row.append(button(pin?'Update':'Remember',()=>{
       try{check(f,f.value);record(f,f.value,'prefer')}catch(e){report(e)}
      }))
      pins.append(row)
     }
     if(!chosen&&!candidates.length&&!pin)continue
     const row=div('blItem'),top=div('blHead'),acts=div('blActions')
     top.append(text('strong',f.label))
     if(chosen){
      const v=chosen.value
      top.append(text('span',(f.value?show(f.value):'Blank')+(f.value===v?' · matches':' → '+show(v)),'blValue'))
      row.append(top)
      if(chosen.personal)row.append(text('small','Your correction'))
      else row.append(text('small',(total===1?'1 matching project':chosen.sources.length+' of '+total+' matching projects')+' · '+chosen.sources.slice(0,3).map(s=>s.name).join(', ')+(chosen.sources.length>3?' …':'')))
      if(f.value!==v)acts.append(button('Use '+show(v),()=>{
       try{
        check(f,v)
        const live=match(readersHere.length?sources():[],readersHere,q,m).find(x=>x.field.key===f.key)?.chosen
        if(live?.value!==v)throw Error('Source changed. Reopen Learning.')
        if(f.apply)f.apply(v)
        else{
         c.value=v
         c.dispatchEvent(new Event(c.tagName==='SELECT'?'change':'input',{bubbles:true}))
        }
        if(box.isConnected)paint('Review '+f.label+' in the form.')
       }catch(e){report(e)}
      },'blUse'))
      if(f.value!==v&&f.test(f.value))acts.append(button('Remember '+show(f.value),()=>{
       try{check(f,f.value);record(f,f.value,'prefer')}catch(e){report(e)}
      }))
      acts.append(chosen.personal?button('Forget',unset):button('Dismiss',()=>record(f,v,'hide')))
     }else{
      top.append(text('span',pin?'Outside current limits':'No consensus'));row.append(top)
      if(pin)acts.append(button('Forget',unset))
     }
     if(candidates.length>1||!chosen||chosen.personal&&candidates.length){
      const all=text('details',null,'blExtra')
      all.append(text('summary','Project evidence'))
      for(const b of candidates.slice(0,12)){
       all.append(text('small',show(b.value)+' · '+b.sources.slice(0,5).map(s=>s.name+' ('+s.n+'/'+s.total+')').join(', ')+(b.sources.length>5?' …':'')))
      }
      if(candidates.length>12)all.append(text('small','Showing the 12 most frequent values.'))
      row.append(all)
     }
     row.append(acts);panel.append(row);displayed++
    }
    panel.insertBefore(text('p',displayed?'Check every value against this design before using it.':'No matching suggestions yet. Remember an input or use another saved project.', 'blHelp'),status.nextSibling?.nextSibling||null)
    if(pins.childElementCount){
     teach.append(text('summary','Remember a value'),pins)
     teach.open=!!expanded
     panel.append(teach)
    }
    const refresh=()=>{clearTimeout(timer);timer=setTimeout(()=>paint(),230)}
    const controls=q.fields.map(f=>f.control)
    for(const el of controls)for(const t of ['input','change'])el.addEventListener(t,refresh)
    disconnect=()=>{for(const el of controls)for(const t of ['input','change'])el.removeEventListener(t,refresh)}
   }else panel.append(text('p','Use review reminders here. Only eligible editable inputs can be remembered.','blHelp'))
   lessonForm(panel,scope,title,save)
  }catch(e){report(e);panel.append(manage())}
 }
 box.bfDispose=()=>{disconnect();clearTimeout(timer)}
 box.bfRefresh=()=>paint()
 box.ontoggle=()=>paint()
 return box
}
// Summarize a small set of commonly reused fields, without persisting a
// second copy of any project. Show conflicting observations as such.
function patterns(host,projects,m){
 const view={
  project:{growth:'Growth (%)',spare:'Spare (%)',limit:'Loading limit (%)',v:'Default voltage (V)'},
  equipment:{volts:'Output (V)',inlet:'Input (V)',capacity:'Capacity (kVA)',frequency:'Frequency (Hz)'},
  load:{mpf:'Motor PF',pf:'Static PF',eff:'Efficiency (p.u.)'},
  cable:{ambient:'Ambient (°C)',feet:'Length (ft)',dropLimit:'Drop limit (%)'},
  study:{volts:'Voltage (V)',growth:'Growth (%)',spare:'Spare (%)',hz:'Frequency (Hz)'}
 }
 const bySignature=new Map()
 const adapters=[...new Set(['equipment','cable','study'].flatMap(readers))]
 for(const p of projects.filter(p=>!m.excluded.includes(p.id))){
  for(const adapter of adapters)try{adapter(p,r=>{
   const sig=signature(r.domain,r.context)
   if(!sig||!Object.hasOwn(view,r.domain)||r.context.mode==='quick')return
   const group=bySignature.get(sig)||{domain:r.domain,context:r.context,bySource:new Map()}
   const rows=group.bySource.get(p.id)||[]
   rows.push(r);group.bySource.set(p.id,rows)
   bySignature.set(sig,group)
  })}catch{}
 }
 host.append(text('p','Common saved inputs before personal corrections. Your current project is left out when you work inside it.','blHelp'))
 let shown=0
 for(const group of [...bySignature.values()].sort((a,b)=>b.bySource.size-a.bySource.size)){
  const {domain,context,bySource}=group
  const fields=Object.entries(view[domain]).map(([key,label])=>({key,label,numeric:true,test:numeric}))
  const results=match(projects,[(p,emit)=>bySource.get(p.id)?.forEach(emit)],{domain,context,fields},defaults())
  const items=results.filter(r=>r.total)
  if(!items.length)continue
  const line=div('blItem')
  line.append(text('strong',domain[0].toUpperCase()+domain.slice(1)+' · '+(context.kind||context.study||context.type||context.family||context.basis)))
  line.append(text('small',caption(context)))
  for(const {field,chosen,candidates,total} of items){
   const res=chosen?chosen.value:candidates.slice(0,3).map(v=>v.value).join(' / ')+' (no consensus)'
   line.append(text('div',field.label+' · '+res+' · '+total+' project'+(total===1?'':'s')))
  }
  host.append(line)
  if(++shown===24){host.append(text('small','Showing up to 24 common groups. Open each tool to review its full context.'));break}
 }
 if(!shown)host.append(text('p','No comparable values for this summary yet.'))
}
function center(host,message=''){
 host.replaceChildren()
 const status=text('div',message,'blStatus')
 status.setAttribute('role','status');host.append(status)
 const reset=label=>{
  const b=button(label,()=>{
   b.replaceWith(button('Confirm reset and pause',()=>{
    try{localStorage.setItem(key,JSON.stringify({...defaults(),paused:true}));center(host,'Learning cleared and paused. Your projects are unchanged.')}
    catch{status.textContent='Storage unavailable.'}
   }),button('Cancel',()=>center(host)))
  })
  host.append(b)
 }
 try{
  const {m,raw}=read(),projects=sources()
  const save=(fn,msg)=>{try{update(raw,fn);center(host,msg)}catch(e){status.textContent=e.message}}
  const section=(title,description)=>{
   const s=div('blSection')
   s.append(text('h2',title),text('p',description,'blHelp'));host.append(s);return s
  }
  const count=projects.filter(p=>!m.excluded.includes(p.id)).length
  const top=div('blHead')
  top.append(text('strong',m.paused?'Learning paused':'Learning on · '+count+' source project'+(count===1?'':'s')),
   button(m.paused?'Resume learning':'Pause learning',()=>save(state=>state.paused=!state.paused,m.paused?'Learning resumed.':'Suggestions and reminders paused.'),'blUse'))
  host.append(top)
  const guide=section('How to teach Bifilar','Open Learning beside a calculator or project input. Choose Remember a value after correcting it. Bifilar will offer your correction in a matching context, even when projects disagree.')
  guide.append(text('p','Using a value has the same effect as editing that field. Learned values never change formulas, standards or linked inputs. Confirm equipment data independently.','blHelp'))
  const examples=section('Project sources','Each matching project gets one vote, split among its matching rows. More than half the vote is required. The current project, examples and projects with pending rows stay out of the comparison.')
  if(!projects.length)examples.append(text('p','No eligible projects yet. Add equipment and loads in Projects.'))
  for(const p of projects){
   const item=div('blHead'),name=div('blInfo'),off=m.excluded.includes(p.id)
   name.append(text('strong',p.name),text('small',p.nodes.length+' equipment records · '+p.loads.length+(p.loads.length===1?' load':' loads')+(off?' · Excluded':'')))
   item.append(name,button(off?'Include':'Exclude',()=>save(state=>{
    if(off)state.excluded=state.excluded.filter(id=>id!==p.id)
    else state.excluded.push(p.id)
   },off?'Included in future suggestions.':'Removed from future suggestions.')))
   examples.append(item)
  }
  if(count&&!m.paused){
   const evidence=text('details',null,'blExtra')
   const panel=div('blProfile')
   evidence.append(text('summary','View patterns in saved projects'),panel)
   evidence.ontoggle=()=>{
    if(!evidence.open||panel.childElementCount)return
    patterns(panel,projects,m)
   }
   examples.append(evidence)
  }
  const rules=section('Corrections & dismissals · '+m.rules.length,'Remembered values stay until you update or forget them. A dismissal hides only that value in that context. Excluding a project leaves your personal corrections intact.')
  m.rules.forEach((r,i)=>{
   const item=div('blHead'),info=div('blInfo')
   info.append(text('strong',r.label+' · '+r.value),text('small',(r.kind==='hide'?'Dismissed':'Remembered')+' · '+r.title+' · '+new Date(r.time).toLocaleDateString()),text('small',caption(r.context)))
   item.append(info,button(r.kind==='hide'?'Restore':'Forget',()=>save(state=>state.rules.splice(i,1),'Preference removed.')))
   rules.append(item)
  })
  const notes=section('Review reminders · '+m.notes.length,'Add a reminder here to show it throughout the workspace, or add one in a tool to keep it there. Reminders are plain text. You can include them in a review brief.')
  if(!m.paused)lessonForm(notes,'all','All tools',save)
  m.notes.forEach((n,i)=>{
   const row=div('blHead'),info=div('blInfo')
   info.append(text('strong',n.title),text('p',n.text,'blNote'))
   row.append(info,button('Forget',()=>save(state=>state.notes.splice(i,1),'Reminder removed.')))
   notes.append(row)
  })
  section('Storage & privacy','All learning stays in this browser profile on this device. Anyone using this profile can see it. Clearing site data also removes projects. Reset below erases personal learning and pauses suggestions without removing projects.')
 }catch{status.textContent='Learning unavailable. Check storage or reload before resetting.'}
 reset('Reset learning')
}
function refresh(){
 for(const el of document.querySelectorAll('.blMemory[open]'))el.bfRefresh?.()
 const page=document.getElementById('learningContent')
 if(page&&!page.closest('[hidden]'))center(page)
}
function reminders(){
 try{
  const {m}=read()
  return m.paused?[]:m.notes.map(n=>n.title+' — '+n.text)
 }catch{return []}
}
root.addEventListener('storage',e=>{if(!e.key||[key,projectKey].includes(e.key))refresh()})
root.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
root.BFLearn={mount,center,refresh,reminders}
})(typeof window==='undefined'?null:window)
