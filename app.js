const $=id=>document.getElementById(id), fields={tag:['Source tag','MCC-01'],v:['Line voltage (V)',480,100,600],hp:['Motor rating (hp)',250,0.01,10000],load:['Shaft load (%)',100,1,100],motor:['Motor efficiency (%)',95,1,100],drive:['VFD efficiency (%)',97,1,100],pf:['True input PF',0.95,0.01,1],length:['Route length (ft)',350,0.01,100000]},keys=Object.keys(fields)
function calculate({v,hp,load,motor,drive,pf}){
 const shaft=hp*0.746*load/100,kw=shaft/(motor/100)/(drive/100),kva=kw/pf
 return {shaft,kw,kva,amps:kva*1000/(Math.sqrt(3)*v)}
}
function parse(raw){
 let m={},re={v:/(\d+(?:\.\d+)?)\s*(?:V|volts?)\b/i,hp:/(\d+(?:\.\d+)?)\s*hp\b/i,length:/(\d+(?:\.\d+)?)\s*(?:ft|feet)\b/i,tag:/\b(MCC[ -]?\d+[A-Za-z]?)\b/i}
 try{m=JSON.parse(raw)||{}}catch{for(const k in re){let a=[...raw.matchAll(new RegExp(re[k],'gi'))];if(a.length===1)m[k]=a[0][1]}}
 return Object.fromEntries(Object.keys(re).filter(k=>k==='tag'?/^MCC[ -]?\d+[a-z]?$/i.test(m[k]):Number(m[k])>=fields[k][2]&&Number(m[k])<=fields[k][3]).map(k=>[k,k==='tag'?String(m[k]):Number(m[k])]))
}
function run(){
$('inputs').innerHTML=keys.map(k=>{let [label,value,min,max]=fields[k];return '<label>'+label+'<input required id="'+k+'" value="'+value+'" '+(k==='tag'?'maxlength="14" pattern="[A-Za-z0-9 _\\-]+"':'type=number step=any min='+min+' max='+max)+'></label>'}).join('')+'<label class=wide>Route assignment<select id=segment><option>Unconfirmed</option><option>MCC to VFD</option><option>VFD to motor</option><option>Combined, split unknown</option></select></label>'
let cases=[]
try{cases=JSON.parse(localStorage.getItem('eew01'))||[]}catch{}
const fmt=x=>x.toFixed(2), val=()=>Object.fromEntries([...keys,'segment'].map(k=>[k,k==='tag'||k==='segment'?$(k).value:$(k).valueAsNumber]))
function update(){
 let x=val(),r=calculate(x),ok=(context!=='Project'||!!motorId)&&keys.every(k=>{
  if(context==='Quick'&&['length','tag'].includes(k))return true
  return k==='tag'?!!x.tag.trim():Number.isFinite(x[k])&&x[k]>=fields[k][2]&&x[k]<=fields[k][3]
 })
 for(let id of ['pdf','save','review'])$(id).disabled=!ok
 $('mcc').textContent=x.tag;$('volts').textContent=ok?x.v+' V':'—';$('power').textContent=ok?x.hp+' hp':'—';$('route').textContent=context==='Quick'?'Route excluded':ok?x.length+' ft route':'—'
 if(!ok){$('results').innerHTML='<strong class=warn>Check inputs</strong>';for(let k of ['issues','explain','report','count'])$(k).textContent='';return}
 $('results').innerHTML=[['Drive input',r.kw,'kW'],['Apparent load',r.kva,'kVA'],['Line current',r.amps,'A']].map(([s,n,u])=>'<div><small>'+s+'</small><b class=teal>'+fmt(n)+' <span>'+u+'</span></b></div>').join('')
 if(context==='Quick'){
  $('issues').textContent='Load estimate only. Use Advanced to review the feeder route.'
  for(const k of ['count','report','explain'])$(k).textContent=''
  return
 }
 let notes=[...(x.segment==='Unconfirmed'||x.segment.startsWith('Combined')?[['Confirm route','Assign the '+x.length+' ft run to the drive input or output, or specify both lengths.']]:[]),['Feeder selection pending','Obtain the drive’s rated input current and terminal data. Estimated operating current does not establish cable or breaker size.'],['Tray and voltage drop pending','Confirm cable construction, impedance, installation conditions and available tray space. Check motor lead limits separately.'],['Upstream capacity pending','Compare against the existing MCC loads and bus rating. Verify available fault current and equipment ratings.']]
 $('count').textContent=notes.length+' open'
 $('issues').innerHTML=notes.map(([a,b],i)=>'<div class=issue><em>0'+(i+1)+'</em><div><strong>'+a+'</strong><br><small>'+b+'</small></div></div>').join('')
 $('explain').innerHTML='<p>Start at the motor shaft. Divide by each efficiency to include losses. True input power factor converts real power to apparent power. The last step assumes balanced three-phase input.</p><div class=eq>Shaft = '+x.hp+' × 0.746 × '+x.load/100+' = '+fmt(r.shaft)+' kW<br>Input = shaft ÷ '+x.motor/100+' ÷ '+x.drive/100+' = '+fmt(r.kw)+' kW<br>Apparent = input ÷ '+x.pf+' = '+fmt(r.kva)+' kVA<br>Current = kVA × 1000 ÷ (√3 × '+x.v+') = '+fmt(r.amps)+' A</div><p>Length affects impedance and voltage drop. It does not enter this load estimate. Calculations use unrounded intermediate values.</p>'
 $('report').innerHTML='<div class=label>EEW / 0.1　 •　 PRELIMINARY　 •　 '+new Date().toLocaleDateString()+'</div><h1>Pump feeder load estimate</h1><p id=origin></p><p>'+keys.map(k=>fields[k][0]+' = '+String(x[k]).replaceAll('&','&amp;').replaceAll('<','&lt;')).join(' · ')+' · Route = '+x.segment+'</p><h2>Calculation basis</h2>'+$('explain').innerHTML+'<h2>Outstanding checks</h2>'+$('issues').innerHTML+'<p>Illustrative inputs. No NEC compliance, equipment selection or construction approval. Reference for motor power conversion: US DOE, Improving Motor and Drive System Performance.</p>'
 $('origin').textContent=$('status').textContent
}
function view(report){$('work').hidden=report;$('report').hidden=!report;$('design').classList.toggle('on',!report);$('review').classList.toggle('on',report)}
function set(x,n){$('inputs').reset();for(let k of [...keys,'segment'])if(x[k]!=null)$(k).value=x[k];$('status').textContent=n;view(false);update()}
function list(){
 $('cases').replaceChildren()
 cases.forEach((x,i)=>{let b=document.createElement('button');b.textContent='Case '+(i+1)+' · '+x.hp+' hp · '+fmt(calculate(x).amps)+' A';b.onclick=()=>set(x,'Saved case '+(i+1)+' · Unverified inputs');$('cases').append(b)})
 if(!cases.length)$('cases').textContent='No saved cases yet.'
}
$('save').onclick=()=>{cases.push(val());try{localStorage.setItem('eew01',JSON.stringify(cases));$('status').textContent='Case '+cases.length+' saved in this browser · Unverified inputs';list();update()}catch{cases.pop();alert('Browser storage unavailable.')}}
$('inputs').oninput=()=>{if(context!=='Project')$('status').textContent='Edited case · Unverified inputs';update()}
$('design').onclick=()=>view(false);$('review').onclick=()=>view(true);$('pdf').onclick=()=>window.print()
$('reset').onclick=()=>set({},'Example project · Editable assumptions')
function detect(){let a=parse($('source').value);$('found').textContent=Object.keys(a).map(k=>fields[k][0]+' = '+a[k]).join(' · ')||'No unambiguous values detected.';$('apply').disabled=!Object.keys(a).length;$('promptBox').value='Extract the single motor circuit from this brief into JSON only, keys tag (MCC tag), hp (number), v (volts), length (feet). Omit ambiguous or missing values. Do not infer ratings. Brief: '+$('source').value}
$('openBrief').onclick=()=>{detect();$('brief').showModal()};$('close').onclick=()=>$('brief').close();$('source').oninput=detect
$('apply').onclick=()=>{set(parse($('source').value),'Brief applied · Check all example defaults');$('brief').close()}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('promptBox').value);$('copy').textContent='Copied'}catch{$('promptBox').select()}}
let context='Advanced',projectId=typeof Modes!=='undefined'?Modes.lastProject():'',motorId='',local=val(),name=$('status').textContent
const pumpKeys=[...keys,'segment']
function contextView(next){
 if(context!=='Project'){local=val();name=$('status').textContent}
 context=next;view(false)
 const project=next==='Project',brief=next==='Quick'
 const host=$('pumpModes')
 host.replaceChildren(Modes.strip(next,contextView))
 for(const k of pumpKeys){
  const f=$(k)
  f.disabled=false
  f.closest('label').hidden=brief&&['length','tag','segment'].includes(k)
  f.required=!brief||!['length','tag','segment'].includes(k)
 }
 for(const k of ['reset','save','openBrief'])$(k).hidden=project||brief
 $('cases').parentNode.hidden=project||brief
 $('pdf').hidden=$('review').hidden=brief
 if(!project){
  for(const k of pumpKeys)$(k).value=local[k]??''
  $('status').textContent=brief?'Quick · Current estimate only':name
  update();return
 }
 for(const k of pumpKeys)$(k).value=k==='segment'?'Unconfirmed':''
 const items=Modes.repository(),p=items.find(p=>p.id===projectId)
 const box=Modes.element('div','','bfSource')
 host.append(box)
 box.append(Modes.picker('Project source',[['','Select project…'],...items.map(o=>[o.id,o.name])],projectId,v=>{
  projectId=v;try{sessionStorage.setItem('bifilar.calculator.project',v)}catch{}motorId='';contextView('Project')
 }))
 const home=Modes.element('a','Projects →');home.href='hub.html?v=51#projects';box.append(home)
 $('status').textContent='Choose a project and a motor to load saved inputs.'
 if(!p||p.pending?.length){
  motorId=''
  if(p)$('status').textContent='Complete pending load edits.'
  update();return
 }
 const loads=p.loads.filter(l=>+l.split===100&&['HP','kW'].includes(l.unit)&&+(l.phase||3)===3)
 box.append(Modes.picker('Pump motor',[['','Select motor…'],...loads.map(o=>[o.id,o.tag])],motorId,v=>{motorId=v;contextView('Project')}))
 const l=loads.find(o=>o.id===motorId)
 if(!l){motorId='';update();return}
 const parent=p.nodes.find(n=>n.tag===l.bus),drive=parent&&Design.kind(parent)==='drive'?parent:null
 const refs=p.powerStudies?.drive?.inputs
 const use=refs?.load===l.id&&(!drive||refs.asset===drive.id)
 const c=(p.cables||[]).filter(row=>drive&&row.from===drive.id&&row.to===l.id)
 const source=drive?.parent||(!drive&&l.bus)
 const map={tag:source,v:drive?drive.inlet:parent?.volts,hp:l.unit==='HP'?l.kw:l.kw/.746,load:l.km,motor:l.eff,
  ...(use?{drive:refs.deff,pf:refs.truepf}:{}),
  ...(c.length===1&&c[0].feet>0?{length:c[0].feet,segment:'VFD to motor'}:{})}
 for(const k in map)if(map[k]!=null&&map[k]!==''&&map[k]!==false){
  const f=$(k);f.value=map[k];f.disabled=true
 }
 $('status').textContent=p.name+' · '+l.tag+' · Verify drive input voltage and true PF.'
 update()
}
// Only compare drive-fed motor data at the same nameplate hp. The mechanical
// motor PF must never supply a drive's true input PF.
window.BFPumpHistory=(p,emit)=>{
 for(const l of p.loads){
  const d=p.nodes.find(n=>n.tag===l.bus)
  if(!d||Design.kind(d)!=='drive'||+d.phases!==3||+l.phase!==3||l.unit!=='HP'||!(l.kw>0)||+l.split!==100)continue
  const values={v:d.inlet,load:l.km}
  if(l.effEntered||+l.eff!==95)values.motor=l.eff
  emit({domain:'pump',context:{hp:+l.kw},values})
 }
}
contextView('Advanced')
const memory=document.createElement('div')
$('inputs').after(memory)
window.BFKnowledge?.inline(memory,'pump')
const section=window.BFLearn?.mount(memory,{domain:'pump',title:'Pump feeder',projectId:()=>context==='Project'?projectId:'',
 context:()=>+val().hp>0?{hp:val().hp}:null,
 fields:()=>['v','load','motor','drive','pf'].map(key=>({key,label:fields[key][0],control:$(key)}))})
if(section){
 $('hp').addEventListener('input',()=>section.bfRefresh())
 for(const id of ['reset','apply','cases'])$(id).addEventListener('click',()=>section.bfRefresh())
 $('pumpModes').addEventListener('click',()=>section.bfRefresh())
 new MutationObserver(()=>section.bfRefresh()).observe($('pumpModes'),{childList:true})
}
window.addEventListener('pageshow',e=>{if(e.persisted&&context==='Project')contextView('Project')})
window.addEventListener('storage',e=>{if(context==='Project'&&(!e.key||e.key==='eew.projects.1'))contextView('Project')})
list();update()
}
if(typeof document!=='undefined')run()
else module.exports={calculate,parse}
