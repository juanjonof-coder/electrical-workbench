// Keep calculated inputs at full precision until the user changes the field.
function compactDerived(c,read){
 const show=()=>{const raw=String(read());c.value=typeof read()==='number'&&raw.length>8&&Number.isFinite(+raw)?String(Number((+raw).toPrecision(6))):raw}
 c.onfocus=()=>{const raw=String(read());if(c.value!==raw){c.value=raw;c.select()}}
 c.onblur=show
 show()
}
// Single-run user interface. Use CableSheet.calc for every trial, including optional overrides.
const SingleCable=(()=>{
 'use strict'
 const base={voltage:'480',load:'',units:'A',pf:'0.9',distance:'',lengthUnit:'ft',efficiency:'',basis:'factor',multiplier:'1',requiredA:'',family:'TC · Std',route:'Tray',sets:'1',ambient:'30',insulation:'90',sourceTemp:'75',loadTemp:'75',cover:'Open',solidFeet:'',drop:'None',dropLimit:'3',trial:'Auto',r:'',x:''}
 const sizes=s=>s+(Number(s)>=250?' kcmil':' AWG')
 const num=n=>Number(n.toFixed(3)).toString()
 const routes=trayCable=>trayCable?[['Tray','Cable tray'],['Raceway','Raceway']]:[['Tray','Cable tray'],['Tray spaced','Tray · spaced ≥1 OD'],['PVC','PVC conduit'],['Steel','Steel conduit'],['Al','Aluminum conduit']]
 const warnings={
  'Outside range':'No size in this series meets both limits. Review the inputs, cable series and parallel sets.',
  'No temp factor':'No correction factor is available for this temperature and insulation.',
  'Review req A':'Required ampacity must cover the running current. Check the ampacity basis.',
  'Review drop':'The conditions change along this run. Check each segment separately.',
  'Size unavailable':'That trial size is outside the selected cable series. Choose Automatic.',
  'Excel excludes':'That size is excluded from the standard list. Select the full cable series.',
  'Parallel ≥1/0':'This worksheet screens parallel sets from 1/0 AWG. Review the trial size.',
  'Enter inputs':'Complete the missing input before sizing.',
  'Check options':'Review the selected installation and cable options.'
 }
 function evaluate(x){
  const invalid=(key,error)=>({key,error})
  const tray=x.family.startsWith('TC'),inTray=CableSheet.trayPath(x.route),solid=inTray&&x.cover==='Solid'
  const feet=+x.distance*(x.lengthUnit==='m'?1/.3048:1)
  const byRate=x.basis==='factor'
  if(!x.load&&!x.distance)return invalid('load','Enter the load and one-way length to see a cable size.')
  if(!(Number(x.load)>0))return invalid('load','Enter a load greater than zero.')
  if(x.units==='HP out'&&!(+x.efficiency>0&&+x.efficiency<=100))return invalid('efficiency','Enter motor efficiency as a percentage up to 100.')
  if(!(feet>0))return invalid('distance','Enter the one-way length, including the final connection.')
  if(!(x.voltage>0&&x.voltage<=600))return invalid('voltage','Enter a line-to-line voltage above 0 and up to 600 V.')
  if(!(x.pf>0&&x.pf<=1))return invalid('pf','Enter a power factor above 0 and up to 1.')
  if(byRate&&!(+x.multiplier>=1))return invalid('multiplier','Use a multiplier of at least 1.00.')
  if(!byRate&&!(x.requiredA>0))return invalid('requiredA','Enter the required ampacity in amperes.')
  if(!String(x.ambient).trim()||!(x.ambient>=0&&x.ambient<=85&&Number.isInteger(+x.ambient)))return invalid('ambient','Enter ambient temperature in whole degrees from 0 to 85°C.')
  if(!(x.sets>=1&&Number.isSafeInteger(+x.sets)))return invalid('sets','Enter a whole number of parallel sets, starting at 1.')
  if(!(x.dropLimit>0&&x.dropLimit<100))return invalid('dropLimit','The voltage drop limit must be between 0 and 100%.')
  if(solid&&!(+x.solidFeet>0&&+x.solidFeet<=feet+1e-8))return invalid('solidFeet','Enter the longest covered section in feet, within the total run.')
  const row={voltage:x.voltage,load:x.load,requiredA:byRate?'':x.requiredA,pf:x.pf,units:x.units,multiplier:byRate?x.multiplier:'',efficiency:x.units==='HP out'?+x.efficiency/100:'',feet,family:x.family,route:x.route,sets:x.sets,ambient:x.ambient,insulation:x.insulation,sourceTemp:x.sourceTemp,loadTemp:x.loadTemp,cover:inTray?x.cover:'Open',solidFeet:solid?Math.min(feet,+x.solidFeet):0,drop:inTray?x.drop:'None',dropLimit:x.dropLimit,trial:x.trial}
  const v=['','','',...Object.values(row)]
  if(CableSheet.isSingleTray(x.family,x.route)&&x.trial!=='Auto'&&(x.r||x.x))v[23]=row.trayZ={r:x.r,x:x.x,size:x.trial,family:x.family,route:x.route}
  const z=CableSheet.calc(v)
  if(z.error)return invalid(z.error==='Review req A'?'requiredA':'',warnings[z.error]||z.error)
  return {z,row}
 }
 function mount(box,add,incoming,context={}){
  const controls={},rows={},x={...base}
  let memory
  const heading=group('sectionTitle',$el('h1','Cable sizing'),link('#worksheet','Worksheet ↗','more'))
  const example=btn('Use example',()=>{apply({...base,load:'100',distance:'200',multiplier:'1.25'});announce.textContent='Example loaded. Change any value to recalculate.'},'text')
  const clear=btn('Reset',()=>{apply(base);controls.load.focus();announce.textContent='Reset to starting assumptions.'},'text')
  const controlsBar=group('controlsBar',$el('span','3-phase · 60 Hz · ≤600 V'),example,clear)
  const main=group('runFields'),advanced=$el('details',null,'advanced')
  const summary=$el('summary'),summaryLine=$el('small')
  summary.append($el('span','Settings & limits'),summaryLine);advanced.append(summary)
  function options(c,list){
   c.replaceChildren()
   for(const v of list)c.add(Array.isArray(v)?new Option(v[1],v[0]):new Option(v,v))
  }
  function control(key,caption,list){
   const c=controls[key]=$el(list?'select':'input')
   c.setAttribute('aria-label',caption);c.dataset.param=key
   if(list)options(c,list)
   else{c.type='number';c.inputMode='decimal';c.step='any';c.placeholder='—';c.autocomplete='off'}
   c.oninput=()=>{
    const prev=x[key]
    x[key]=c.value
    if(key==='family'){
     const tc=c.value.startsWith('TC')
     if(!CableSheet.routesFor(x.family).includes(x.route))x.route='Tray'
     options(controls.route,routes(tc));controls.route.value=x.route
     x.trial=controls.trial.value='Auto'
    }
    if(key==='route'&&x.route==='Tray spaced'){x.cover=controls.cover.value='Open';x.solidFeet=controls.solidFeet.value=''}
    if(['route','family','trial'].includes(key))for(const k of ['r','x'])x[k]=controls[k].value=''
    if(key==='lengthUnit'&&x.distance!==''&&prev!==x.lengthUnit){
     x.distance=controls.distance.value=String(Number((x.distance*(prev==='ft'?.3048:1/.3048)).toPrecision(13)))
    }
    if(key==='units'&&prev!==x.units)x.load=controls.load.value=''
    announce.textContent='';update()
    if(memory?.open&&['family','route','units','lengthUnit','basis','cover'].includes(key))memory.bfRefresh()
   }
   return c
  }
  function parameter(parent,key,title,unit='',list=null,choice){
   const c=control(key,title,list)
   const label=$el('label',title);c.id='run-'+key;label.htmlFor=c.id
   const value=group(list?'choice':'quantity',c)
   if(choice)value.append(group('choice',control(...choice)))
   else if(unit)value.append($el('span',unit))
   rows[key]=group('param',label,value);parent.append(rows[key])
  }
  parameter(main,'load','Running load','',null,['units','Load unit',['A','kVA',['kW in','kW'],['HP out','hp']]])
  parameter(main,'efficiency','Motor efficiency','%')
  parameter(main,'distance','One-way length','',null,['lengthUnit','Length unit',['ft','m']])
  parameter(main,'voltage','Voltage','V')
  parameter(main,'pf','Power factor')
  parameter(main,'family','Cable type','',[['TC · Std','3C copper · standard'],['TC · All','3C copper · full range'],['1C Cu','Single-core copper'],['1C Al','Single-core aluminum']])
  parameter(main,'route','Installation','',routes(true))
  parameter(advanced,'basis','Ampacity basis','',[['factor','Load multiplier'],['direct','Required amps']])
  parameter(advanced,'multiplier','Load multiplier','×')
  parameter(advanced,'requiredA','Required ampacity','A')
  parameter(advanced,'dropLimit','Max. voltage drop','%')
  parameter(advanced,'sets','Parallel sets')
  parameter(advanced,'ambient','Ambient','°C')
  parameter(advanced,'insulation','Insulation basis','',[['90','90°C'],['75','75°C']])
  for(const [key,label] of [['sourceTemp','Source terminal'],['loadTemp','Load terminal']])parameter(advanced,key,label,'',[['75','75°C'],['60','60°C']])
  parameter(advanced,'cover','Tray cover','',['Open','Vented',['Solid','Solid, unventilated']])
  parameter(advanced,'solidFeet','Longest solid cover','ft')
  parameter(advanced,'drop','Final connection','',[['None','No drop'],['FMC','Flexible metal'],['LFMC','Liquidtight flex'],['Rigid','Rigid conduit'],['Changed','Different conditions']])
  parameter(advanced,'trial','Trial size','',[['Auto','Automatic'],...CableSheet.reference().amps.slice(1).map(([size])=>[size,sizes(size)])])
  parameter(advanced,'r','Trial AC resistance','Ω/kft')
  parameter(advanced,'x','Trial reactance','Ω/kft')
  const trayHelp=$el('small',CableSheet.trayNote+' For layout-specific voltage drop, choose a trial size and enter both R and X.')
  main.append(trayHelp)
  advanced.append($el('small','Use the applicable multiplier or required amps for your load. Include the final connection in the one-way length.'))
  const screen=group('answer'),announce=$el('small',null,'announce')
  screen.setAttribute('aria-live','polite');announce.setAttribute('role','status')
  const breakdown=$el('details'),trace=group('trace')
  breakdown.append($el('summary','Calculation details'),trace)
  const limits=$el('details')
  limits.append($el('summary','Scope and assumptions'))
  for(const line of [
   'Verify load, multiplier, terminal ratings, installation and protection against your design basis and adopted code. A multiplier of 1.00 adds no margin. Enter input kW or output hp. Voltage drop uses the running current.',
   'The worksheet assumes a balanced three-phase circuit, lagging or unity power factor and three current-carrying conductors per cable or dedicated raceway. It excludes grouping, starting duty, faults, grounding, burial, rooftop conditions and protection sizing.',
   '3C uses Southwire 45252 copper tray cable starting at 8 AWG. Standard skips 1 AWG and 400 kcmil. The full range uses every size with available product data. Single-core supports eligible tray or conduit. Automatic tray voltage drop uses a provisional nonmagnetic conduit estimate.',
   'The worksheet references NEC 310.16, 310.17, 310.15(B)(1)(1) and Chapter 9 Table 9. Review solid cover adjustments under 392.80. Parallel runs assume equal sharing and one raceway per set. A final drop assumes the same cable and thermal conditions.'
  ])limits.append($el('p',line))
  let result
  const save=btn('Add to worksheet',()=>{
   if(!result?.row)return
   add(result.row)
   announce.textContent='Added to this tab’s worksheet.'
   save.disabled=true
  },'secondary')
  const out=group('runOutput',screen,breakdown,limits,save,announce)
  const memoryHost=group('cableMemory')
  box.replaceChildren(heading,$el('p','Enter the load and one-way length. Check the assumptions, then add a run to the worksheet to compare options.','runHint'),controlsBar,group('runGrid',group('runInputs',main,advanced,memoryHost),out))
  function apply(values){
   Object.assign(x,values)
   options(controls.route,routes(x.family.startsWith('TC')))
   controls.trial.dataset.set=''
   for(const k in controls){
    const c=controls[k]
    c.value=x[k];c.onfocus=c.onblur=null
    if(typeof x[k]==='number'&&['load','pf'].includes(k))compactDerived(c,()=>x[k])
   }
   advanced.open=breakdown.open=false
   update()
   if(memory?.open)memory.bfRefresh()
  }
  function update(){
   context.remember?.({...x})
   rows.efficiency.hidden=x.units!=='HP out'
   rows.multiplier.hidden=x.basis!=='factor';rows.requiredA.hidden=!rows.multiplier.hidden
   const single=CableSheet.isSingleTray(x.family,x.route)
   trayHelp.hidden=!single
   rows.r.hidden=rows.x.hidden=!single||x.trial==='Auto'
   rows.drop.hidden=!CableSheet.trayPath(x.route)
   rows.cover.hidden=rows.drop.hidden||x.route==='Tray spaced'
   if(controls.trial.dataset.set!==(single?'tray':'all')){
    controls.trial.dataset.set=single?'tray':'all'
    options(controls.trial,[['Auto','Automatic'],...(single?CableSheet.airRows:CableSheet.reference().amps.slice(1)).map(([v])=>[v,sizes(v)])])
    if(single&&!CableSheet.airRows.some(a=>a[0]===x.trial))x.trial='Auto'
    controls.trial.value=x.trial
   }
   rows.solidFeet.hidden=rows.cover.hidden||x.cover!=='Solid'
   const factor=x.basis==='factor'?(x.multiplier||'—')+'× load':(x.requiredA||'—')+' A required'
   const term=x.sourceTemp===x.loadTemp?x.sourceTemp:x.sourceTemp+'/'+x.loadTemp
   summaryLine.textContent=[factor,x.ambient+'°C air',x.insulation+'°C insulation',term+'°C ends',x.dropLimit+'% drop',x.sets!='1'?x.sets+' sets':'',x.route==='Tray'&&x.cover!=='Open'?x.cover+' cover':'',CableSheet.trayPath(x.route)&&x.drop!=='None'?x.drop:'',x.trial!=='Auto'?'Manual trial':''].filter(Boolean).join(' · ')
   result=evaluate(x)
   const {error,z,key}=result
   for(const k in controls)controls[k].setAttribute('aria-invalid',String(k===key&&!!(x.load||x.distance)))
   save.hidden=breakdown.hidden=!!error;save.disabled=false
   screen.className='answer'
   trace.replaceChildren()
   if(error){
    screen.className+=' pending'
    screen.replaceChildren($el('span','Preliminary size'),$el('p',error))
    return
   }
   const passes=z.okA&&z.okV
   if(!passes||z.proxy)screen.className+=' caution'
   const reason=({'Low A + high VD':'Insufficient ampacity and excessive voltage drop','Low ampacity':'Insufficient ampacity','High drop':'Excessive voltage drop','Terminals':'Terminal rating governs','Cover':'Tray cover governs','Ambient':'Ambient correction governs','Voltage drop':'Voltage drop governs','Manual trial':'Trial meets both study limits'})[z.reason]||z.reason
   const subtitle=x.trial==='Auto'?'Preliminary size':passes?'Manual trial':'Trial outside limits'
   const item=(label,value)=>group('reading',$el('span',label),$el('span',value))
   screen.replaceChildren(group('sizeLine',$el('span',subtitle),$el('strong',(z.sets>1?z.sets+' × ':'')+sizes(z.size))),
    item('Available / required',num(z.cap)+' / '+num(z.need)+' A'),
    item('Voltage drop',num(z.volts)+' V · '+num(z.pct)+'%'),
    $el('p',reason+(z.manual!=='Auto'&&z.auto!=='—'?' · Automatic size '+sizes(z.auto):'')))
   const review=[z.proxy?'Estimated drop only · PVC R/X proxy. Verify the tray layout with a fixed trial.':'',z.singleTray?'310.17 × '+z.trayFactor+' tray factor × '+z.corr+' ambient.':'','Verify installation, terminals and protection.',x.basis==='factor'&&+x.multiplier===1?'No load margin applied.':'',z.covered?'Confirm solid cover derating.':'',z.sets>1?'Verify equal current sharing.':'',z.drop!=='None'?'Check final raceway conditions.':'',x.units==='HP out'?'Verify motor input current.':''].filter(Boolean)
   if(review.length)screen.append($el('small',review.join(' ')))
   trace.append(item('Running current',num(z.I)+' A'),item('Required ampacity',factor),item('Insulation basis',x.insulation+'°C · '+z.raw+' A'),item('Ambient correction',z.corr+' × '+z.raw+' A'),item('Corrected per set',num(z.correct)+' A'),item('Terminal limit',z.lowest+'°C · '+z.term+' A'))
   if(z.singleTray)trace.append(item('Tray factor',z.trayFactor+' ×'))
   if(Number.isFinite(z.ceiling))trace.append(item(z.singleTray?'Final raceway limit':'Cover ceiling',num(z.ceiling)+' A'))
   trace.append(item('R / X per 1,000 ft',z.R+' / '+z.X+' Ω'),item('Total run',num(result.row.feet)+' ft'),item('Drop limit',x.dropLimit+'%'))
  }
  apply({...base,...incoming})
  if(context.mode==='Advanced'){advanced.open=true;breakdown.open=true}
  if(context.values){
   example.hidden=clear.hidden=true
   for(const k of Object.keys(context.values))if(controls[k])controls[k].disabled=true
   save.textContent='Copy to standalone worksheet'
   announce.textContent='Shaded values follow the project. A worksheet copy is independent.'
  }else if(incoming&&!context.remember)announce.textContent='Power calculator current, voltage and PF applied. Enter length and verify all other assumptions.'
  memory=CableSheet.mountLearning(memoryHost,{single:true,current:()=>x,controlFor:k=>controls[k],projectId:context.projectId||''})
 }
 return {mount,evaluate,base}
})()
