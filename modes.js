// Common calculator navigation and focused checks. No project writes here.
const Modes=(()=>{
'use strict'
const present=v=>v!=null&&String(v).trim()!==''
const element=(t,text='',cls='')=>{const e=document.createElement(t);if(text)e.textContent=text;if(cls)e.className=cls;return e}
function button(label,fn){
 const b=element('button',label);b.type='button';b.onclick=fn;return b
}
function picker(label,values,selected,fn){
 const e=element('select');e.setAttribute('aria-label',label)
 for(const [v,t] of values)e.add(new Option(t,v))
 e.value=selected
 e.onchange=()=>fn(e.value);return e
}
function strip(active,change){
 const root=element('div','','bfModes')
 root.setAttribute('role','group');root.setAttribute('aria-label','Calculation mode')
 for(const mode of ['Quick','Advanced','Project']){
  const b=button(mode,()=>{if(active!==mode)change(mode)})
  b.dataset.mode=mode;b.setAttribute('aria-pressed',String(mode===active));root.append(b)
 }
 return root
}
function repository(){
 try{return JSON.parse(localStorage.getItem('eew.projects.1'))?.items?.filter(p=>p.id&&p.name&&Array.isArray(p.nodes)&&Array.isArray(p.loads))||[]}catch{return []}
}
function lastProject(){
 try{
  const k=sessionStorage.getItem('bifilar.calculator.project')
  return repository().some(p=>p.id===k)?k:''
 }catch{return ''}
}
function link(p,section='studies',study=''){
 return 'app.html?v=50&project='+encodeURIComponent(p.id)+(study?'&study='+encodeURIComponent(study):'')+'#'+section
}
function choose(host,fn){
 const items=repository(),box=element('div','','bfSource')
 box.append(element('strong','Choose a project'))
 if(items.length)box.append(picker('Project source',[['','Select project…'],...items.map(p=>[p.id,p.name])],'',id=>{
  const p=repository().find(q=>q.id===id)
  if(p)fn(p)
 }))
 const a=element('a',items.length?'Manage projects →':'Create or open a project →')
 a.href='hub.html?v=50#projects'
 box.append(a)
 host.append(box)
}
const ph=Math.sqrt(3),power=(p,f)=>p/f
const scoped={
 assets:['Nameplate loading','kva|Demand (kVA);rated|Rated (kVA)',[600,750],(s,r)=>({'Loading %':100*s/r,'Remaining kVA':r-s})],
 security:['One unit offline · identical units','units|Units online;rating|Each (kVA);kva|Total demand (kVA)',[3,500,800],(n,r,s)=>{
  if(!Number.isInteger(n))throw Error('Enter a whole number of units.')
  return {'Remaining kVA':(n-1)*r,'Headroom kVA':(n-1)*r-s}
 }],
 demand:['Apparent load from electrical input','kw|Input (kW);pf|Power factor',[80,.8],(p,f)=>({'Demand kVA':power(p,f)})],
 transformer:['Minimum transformer capacity · before spare, growth and derating','kva|Running (kVA);limit|Loading limit (%)',[800,80],(s,f)=>({'Minimum kVA':s*100/f})],
 generator:['Continuous electrical demand · excludes starting and site derating','step|Running (kW);pf|Power factor',[400,.8],(p,f)=>({'Running kVA':p/f})],
 motor:['Motor at rated shaft output · balanced three-phase','shaft|Shaft (kW);volts|Line (V);pf|Power factor;eff|Efficiency (%)',[75,480,.9,95],(p,v,f,e)=>({'Input kW':p*100/e,'Current A':p*1e5/(e*f*ph*v)})],
 drive:['Drive input · balanced three-phase','inputKW|Electrical input (kW);supply|Supply (V);truepf|True PF',[80,480,.95],(p,v,f)=>({'Input A':p*1000/(ph*v*f)})],
 cable:['Thermal withstand · single conductor, given let-through energy','i2t|Let-through (A²s);k|Verified k (A√s/mm²)',[1000000,100],(e,k)=>({'Thermal minimum mm²':Math.sqrt(e)/k})],
 raceway:['Cross-sectional area · identical circular cables','count|Quantity;od|Outside diameter (mm)',[4,20],(n,d)=>{if(!Number.isInteger(n))throw Error('Enter a whole cable count.');return {'Cable area mm²':n*Math.PI*d*d/4}}],
 ground:['Ground potential rise','grid|Grid injection (A);resistance|Grid resistance (Ω)',[2000,.5],(i,r)=>({'Rise V':i*r})],
 flow:['Voltage at a bus','nominal|Nominal (V);busV|Bus voltage (V)',[480,465],(v,u)=>({'Bus voltage %':100*u/v,'Deviation %':100*(u-v)/v})],
 sequence:['Bolted three-phase fault at nominal voltage · positive sequence only','volts|Line (V);zmag|Equivalent |Z₁| (Ω)',[480,.01],(v,z)=>({'Symmetrical kA':v/(ph*z*1000)})],
 coord:['Coordination at one shared fault point','latest|Downstream total (s);earliest|Upstream operation (s);margin|Required interval (s)',[.12,.4,.2],(d,u,m)=>({'Interval s':u-d,'Above target s':u-d-m})],
 relay:['Phase pickup conversion','ctr|CT ratio (primary ÷ secondary);pickup|51 secondary (A)',[80,1.95],(r,i)=>({'51 primary A':r*i})],
 segments:['Running drop · balanced three-phase, one set, lagging load','volts|Line (V);amps|Running (A);pf|Power factor;ohms|Total R per phase (Ω);react|Total X per phase (Ω)',[480,100,.9,.05,.02],(v,i,f,r,x)=>{const d=ph*i*(r*f+x*Math.sqrt(1-f*f));return {'Approx. drop V':d,'Drop %':100*d/v}}],
 bond:['Protective conductor thermal check · excludes code minimums','energy|Fault energy (A²s);k|Verified k (A√s/mm²)',[4000000,100],(e,k)=>({'Thermal minimum mm²':Math.sqrt(e)/k})],
 earth:['Grid current · excludes step and touch assessment','fault|Ground fault (A);split|Grid share (%);dec|Decrement factor',[3000,60,1],(i,s,d)=>{if(d<1)throw Error('Check decrement factor.');return {'Grid injection A':i*s*d/100}}],
 hrg:['Direct neutral resistor · nominal duty only','volts|Line (V);target|Target current (A)',[480,5],(v,i)=>({'Resistance Ω':v/ph/i,'Power kW':v/ph*i/1000})],
 flash:['Three-phase AC arcing currents · no energy, boundary or PPE result','volts|Line (V);bf|Bolted fault (kA);gap|Gap (mm);config|Electrodes',[480,45,32,'VCB'],(v,b,g,c)=>(typeof module==='undefined'?BifilarStudies:require('./power-tools.js')).extra.arcCurrent(v,b,g,c)],
 duty:['Fault current and assembly rating · same voltage and duty basis','sccr|Assembly SCCR (kA);faultKA|Available RMS (kA)',[35,29],(r,i)=>({'Rating minus fault kA':r-i})],
 branch:['Conductor capacity margin','required|Required (A);amp|Adjusted capacity (A)',[150,175],(i,c)=>({'Capacity margin A':c-i})],
 spectrum:['Reactive compensation · sinusoidal lagging load','kw|Active input (kW);pf|Existing PF;target|Target PF',[200,.8,.95],(p,f,t)=>{if(t<f)throw Error('Target PF must be at least the initial PF.');return {'Compensation kvar':p*(Math.tan(Math.acos(f))-Math.tan(Math.acos(t)))}}],
 stages:['Three-phase pickup current · steady demand','line|Bus (V);kva|Pickup (kVA)',[480,300],(v,s)=>({'Current A':1000*s/(ph*v)})],
 battery:['DC demand at a fixed voltage · excludes battery derating','watts|AC load (kW);eff|Inverter efficiency (%);dc|DC voltage (V)',[40,95,240],(p,e,v)=>({'DC current A':1e5*p/e/v})],
 window:['Time margin to damage at one current','total|Clearing (s);withstand|Damage limit (s)',[.3,.8],(c,d)=>({'Time margin s':d-c})],
 supports:['Uniform distributed load per span','massPerM|Total mass (kg/m);span|Span (m)',[28,3],(m,s)=>({'Mass kg':m*s,'Weight kN':m*s*.00980665})],
 mesh:['One balanced three-phase load · no network losses','powerKW|Electrical (kW);powerPF|Power factor;volts|Line (V)',[80,.8,480],(p,f,v)=>({'Demand kVA':p/f,'Line current A':p*1000/(ph*f*v)})]
}
function calculate(id,values){
 const [,spec,,fn]=scoped[id]
 const args=spec.split(';').map((part,i)=>{
  const key=part.split('|')[0],raw=values[i],n=Number(raw)
  if(key==='config')return raw
  if(!present(raw)||!Number.isFinite(n)||n<=0||n>1e12)throw Error('Enter a positive value for '+part.slice(key.length+1)+'.')
  if(['pf','truepf','powerPF'].includes(key)||id==='spectrum'&&key==='target'){if(n>1)throw Error('Power factor must be greater than 0 and at most 1.')}
  if(['eff','split','limit'].includes(key)&&n>100)throw Error('Percentage above 100%.')
  return n
 })
 const out=fn(...args)
 if(!Object.values(out).every(Number.isFinite))throw Error('Result outside numeric range.')
 return out
}
function quick(host,id,x,edit,sample,learn){
 const back=id==='drive'&&x.driveMode==='Regeneration'&&!sample
 const [caption,spec,example]=scoped[id],controls=[],box=element('div','','pwInputs'),result=element('div','','pwResult')
 result.setAttribute('aria-live','polite')
 function paint(){
  result.replaceChildren()
  try{
   const readings=calculate(id,controls.map(c=>c.value)),dl=element('dl','','pwMetrics')
   for(const [label,value] of Object.entries(readings)){
    const pair=element('div');pair.append(element('dt',back?'Return RMS A':label),element('dd',value.toLocaleString('en-US',{maximumSignificantDigits:7})));dl.append(pair)
   }
   result.append(dl)
  }catch(e){result.append(element('p',e.message))}
 }
 spec.split(';').forEach((part,i)=>{
  const k=part.split('|')[0],label=element('label',back&&k==='inputKW'?'AC return (kW)':part.slice(k.length+1)),c=k==='config'?picker('Electrodes',['VCB','VCBB','HCB','VOA','HOA'].map(q=>[q,q]),'VCB',()=>{}):element('input')
  if(k!=='config'){c.type='number';c.step='any';c.inputMode='decimal'}
  c.value=sample?example[i]:x[k]??(k==='config'?'VCB':'');c.dataset.quick=k
  c.oninput=()=>{if(!sample)edit(k,c.value);paint()};controls.push(c);label.append(c);box.append(label)
 })
 host.append(element('p',back?'AC return · balanced three-phase':caption))
 if(!sample&&learn)learn(controls.map(c=>({key:c.dataset.quick,label:c.parentElement.firstChild.textContent,control:c})))
 host.append(box,result,element('p','Estimate only. Use Advanced for the full calculation or Project for saved equipment.','pwNotice'));paint()
}
return {lastProject,strip,picker,element,button,link,repository,choose,scoped,calculate,quick}
})()
if(typeof module!=='undefined')module.exports=Modes
