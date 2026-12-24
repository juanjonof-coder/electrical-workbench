// Balanced three-phase screening. No project data is shipped in this module.
// Numeric inputs: NEC 310.16, Ch. 9 Table 9, 310.15(B)(1)(1) and Southwire 45252.
const CableSheet=(()=>{
'use strict'

const [amps,imp,ambient]=[[["16", 10, 15, 20, null, null, null], ["14", 15, 20, 25, 10, 15, 20], ["12", 20, 25, 30, 15, 20, 25], ["10", 30, 35, 40, 25, 30, 35], ["8", 40, 50, 55, 35, 40, 45], ["6", 55, 65, 75, 40, 50, 55], ["4", 70, 85, 95, 55, 65, 75], ["3", 85, 100, 115, 65, 75, 85], ["2", 95, 115, 130, 75, 90, 100], ["1", 110, 130, 145, 85, 100, 115], ["1/0", 125, 150, 170, 100, 120, 135], ["2/0", 145, 175, 195, 115, 135, 150], ["3/0", 165, 200, 225, 130, 155, 175], ["4/0", 195, 230, 260, 150, 180, 205], ["250", 215, 255, 290, 170, 205, 230], ["300", 240, 285, 320, 195, 230, 260], ["350", 260, 310, 350, 210, 250, 280], ["400", 280, 335, 380, 225, 270, 305], ["500", 320, 380, 430, 260, 310, 350], ["600", 350, 420, 475, 285, 340, 385], ["700", 385, 460, 520, 315, 375, 425], ["750", 400, 475, 535, 320, 385, 435], ["800", 410, 490, 555, 330, 395, 445], ["900", 435, 520, 585, 355, 425, 480], ["1000", 455, 545, 615, 375, 445, 500], ["1250", 495, 590, 665, 405, 485, 545], ["1500", 525, 625, 705, 435, 520, 585], ["1750", 545, 650, 735, 455, 545, 615], ["2000", 555, 665, 750, 470, 560, 630]], [["14", 0.058, 0.073, 3.1, 3.1, 3.1, null, null, null], ["12", 0.054, 0.068, 2, 2, 2, 3.2, 3.2, 3.2], ["10", 0.05, 0.063, 1.2, 1.2, 1.2, 2, 2, 2], ["8", 0.052, 0.065, 0.78, 0.78, 0.78, 1.3, 1.3, 1.3], ["6", 0.051, 0.064, 0.49, 0.49, 0.49, 0.81, 0.81, 0.81], ["4", 0.048, 0.06, 0.31, 0.31, 0.31, 0.51, 0.51, 0.51], ["3", 0.047, 0.059, 0.25, 0.25, 0.25, 0.4, 0.41, 0.4], ["2", 0.045, 0.057, 0.19, 0.2, 0.2, 0.32, 0.32, 0.32], ["1", 0.046, 0.057, 0.15, 0.16, 0.16, 0.25, 0.26, 0.25], ["1/0", 0.044, 0.055, 0.12, 0.13, 0.12, 0.2, 0.21, 0.2], ["2/0", 0.043, 0.054, 0.1, 0.1, 0.1, 0.16, 0.16, 0.16], ["3/0", 0.042, 0.052, 0.077, 0.082, 0.079, 0.13, 0.13, 0.13], ["4/0", 0.041, 0.051, 0.062, 0.067, 0.063, 0.1, 0.11, 0.1], ["250", 0.041, 0.052, 0.052, 0.057, 0.054, 0.085, 0.09, 0.086], ["300", 0.041, 0.051, 0.044, 0.049, 0.045, 0.071, 0.076, 0.072], ["350", 0.04, 0.05, 0.038, 0.043, 0.039, 0.061, 0.066, 0.063], ["400", 0.04, 0.049, 0.033, 0.038, 0.035, 0.054, 0.059, 0.055], ["500", 0.039, 0.048, 0.027, 0.032, 0.029, 0.043, 0.048, 0.045], ["600", 0.039, 0.048, 0.023, 0.028, 0.025, 0.036, 0.041, 0.038], ["750", 0.038, 0.048, 0.019, 0.024, 0.021, 0.029, 0.034, 0.031], ["1000", 0.037, 0.046, 0.015, 0.019, 0.018, 0.023, 0.027, 0.025]], [["10 or less", 1.29, 1.2, 1.15, "50 or less"], ["11\u201315", 1.22, 1.15, 1.12, "51\u201359"], ["16\u201320", 1.15, 1.11, 1.08, "60\u201368"], ["21\u201325", 1.08, 1.05, 1.04, "69\u201377"], ["26\u201330", 1, 1, 1, "78\u201386"], ["31\u201335", 0.91, 0.94, 0.96, "87\u201395"], ["36\u201340", 0.82, 0.88, 0.91, "96\u2013104"], ["41\u201345", 0.71, 0.82, 0.87, "105\u2013113"], ["46\u201350", 0.58, 0.75, 0.82, "114\u2013122"], ["51\u201355", 0.41, 0.67, 0.76, "123\u2013131"], ["56\u201360", null, 0.58, 0.71, "132\u2013140"], ["61\u201365", null, 0.47, 0.65, "141\u2013149"], ["66\u201370", null, 0.33, 0.58, "150\u2013158"], ["71\u201375", null, null, 0.5, "159\u2013167"], ["76\u201380", null, null, 0.41, "168\u2013176"], ["81\u201385", null, null, 0.29, "177\u2013185"]]];
const blank=v=>v===undefined||v===null||String(v).trim()==='';
const same=(a,b)=>String(a).trim().toUpperCase()===String(b).trim().toUpperCase();
const tc={"8":[0.81,0.052],"6":[0.51,0.051],"4":[0.32,0.048],"2":[0.201,0.045],"1":[0.159,0.046],"1/0":[0.127,0.044],"2/0":[0.102,0.043],"3/0":[0.079,0.042],"4/0":[0.063,0.041],"250":[0.053,0.041],"350":[0.039,0.04],"400":[0.035,0.04],"500":[0.027,0.039],"600":[0.024,0.039],"750":[0.019,0.038]};
// Single conductors in eligible industrial ladder or ventilated tray, 1/0 and larger.
// Reviewed separately from the enclosure/termination limits. No messenger or solid-bottom credit.
const airRows=[["1/0",195,230,260,150,180,205],["2/0",225,265,300,175,210,235],["3/0",260,310,350,200,240,270],["4/0",300,360,405,235,280,315],["250",340,405,455,265,315,355],["300",375,445,500,290,350,395],["350",420,505,570,330,395,445],["400",455,545,615,355,425,480],["500",515,620,700,405,485,545],["600",575,690,780,455,545,615],["700",630,755,850,500,595,670],["750",655,785,885,515,620,700],["800",680,815,920,535,645,725],["900",730,870,980,580,700,790],["1000",780,935,1055,625,750,845],["1250",890,1065,1200,710,855,965],["1500",980,1175,1325,795,950,1070],["1750",1070,1280,1445,875,1050,1185],["2000",1155,1385,1560,960,1150,1295]]
const trayPath=r=>r==='Tray'||r==='Tray spaced'
const isSingleTray=(f,r)=>['1C Cu','1C Al'].includes(f)&&trayPath(r)
const routesFor=f=>String(f).startsWith('TC')?['Tray','Raceway']:['Tray','Tray spaced','PVC','Steel','Al']
const trayNote='1C industrial ladder or ventilated tray • verify qualified supervision, tray marking, fill, grouping, sunlight rating and rung spacing (1/0–4/0 ladder ≤9 in). Spaced requires a single uncovered layer with ≥1 cable diameter clear. No solid bottom. Verify the adopted 392.80 rules.'
const optsList={7:['A','kVA','kW in','HP out'],11:['TC · Std','TC · All','1C Cu','1C Al'],12:['Tray','Tray spaced','Raceway','PVC','Steel','Al'],15:['90','75'],16:['75','60'],17:['75','60'],18:['Open','Vented','Solid'],20:['None','LFMC','FMC','Rigid','Changed'],22:['Auto',...amps.slice(1).map(a=>a[0])]};
const fresh=()=>['','','','','','','','A','','','', 'TC · Std','Tray',1,30,90,75,75,'Open',0,'None',3,'Auto'];
const fmt=(v,n=2)=>Number(v.toFixed(n));
const unit=s=>Number(s)>=250?' kcmil':' AWG';
// Shared nominal metal area for phase and protective-conductor thermal checks.
function thermalArea(size){
 if(+size>=250)return +size*1000*Math.PI*.0254**2/4
 const gauge=String(size).includes('/')?1-parseInt(size):+size
 return Math.PI/4*(.127*92**((36-gauge)/39))**2
}
function perKft(s,family,route,rx){
 if(isSingleTray(family,route)){
  if(!airRows.some(a=>a[0]===s))return {}
  if(rx&&rx.size===s&&rx.family===family&&rx.route===route)return {R:+rx.r,X:+rx.x}
  // Only a provisional nonmagnetic proxy for the sizing screen. Study links require actual R/X.
  return {...perKft(s,family,'PVC'),proxy:true}
 }
 const multi=String(family).startsWith('TC'),cu=family!=='1C Al'
 let z=imp.find(t=>t[0]===s),p=['PVC','Al','Steel'].indexOf(route);
 let R=multi?tc[s]?.[0]:z?.[(cu?3:6)+p],X=multi?tc[s]?.[1]:z?.[route==='Steel'?2:1];
 return {R,X}
}
function calc(v){

 let [id,from,to,V,input,req,pf,units,factor,eff,L,family,route,sets,T,base,endA,endB,cover,feet,drop,vd,manual]=v;
 const err=error=>({error});
 
 const singleTray=isSingleTray(family,route),spaced=route==='Tray spaced',rx=v[23]
 let tray=trayPath(route),multi=String(family).startsWith('TC'),cu=family!=='1C Al';
 if([V,input,pf,L,sets,T,base,endA,endB,vd].some(blank))return err('Enter inputs');
 if(Object.keys(optsList).some(j=>!optsList[j].includes(String(v[j]))))return err('Check options');
 if(units==='HP out'&&(blank(eff)||!(+eff>0&&+eff<=1)))return err('Check efficiency');
 if(units!=='A'&&!blank(to))return err('Link uses amps');
 if(!blank(req)&&!blank(factor))return err('Req A or factor');
 if(blank(req)&&blank(factor))return err('Set A or factor');
 if(!blank(req)&&!(Number.isFinite(+req)&&+req>0)||!blank(factor)&&!(Number.isFinite(+factor)&&+factor>=1))return err('Check load basis');
 if(blank(feet)&&cover==='Solid')return err('Check cover ft');
 if(blank(feet))feet=0
 if(![V,input,pf,L,sets,T,base,endA,endB,vd,feet].every(a=>Number.isFinite(+a)))return err('Check numbers');
 if(!(V>0&&V<=600&&input>0&&pf>0&&pf<=1&&L>0&&sets>=1&&Number.isInteger(+sets)&&T>=0&&T<=85&&Number.isInteger(+T)&&vd>0&&vd<100&&feet>=0&&+feet<=+L))return err('Check inputs');
 if(multi&&manual!=='Auto'&&family==='TC · Std'&&['14','3','1','300','400'].includes(String(manual)))return err('Excel excludes');
 if(multi&&!['Tray','Raceway'].includes(route))return err('Tray or Raceway');
 if(!routesFor(family).includes(route))return err('Check cable path')
 if(singleTray&&manual!=='Auto'&&!airRows.some(a=>a[0]===String(manual)))return err('Tray ≥1/0 AWG')
 if(spaced&&cover!=='Open')return err('Spacing requires open tray')
 if(singleTray&&cover==='Vented')return err('Vented cover · review separately')
 if(rx&&(!singleTray||rx.size!==manual||rx.family!==family||rx.route!==route||![+rx.r,+rx.x].every(n=>Number.isFinite(n)&&n>0)))return err('Verify trial R and X')
 if(!tray&&(cover!=='Open'||+feet!==0||drop!=='None'))return err('Clear tray data');
 if(drop==='Changed')return err('Review drop');
 if(cover==='Solid'&&!(feet>0)||cover!=='Solid'&&+feet!==0)return err('Check cover ft');
 const I=units==='A'?+input:input*(units==='HP out'?745.7:1000)/(Math.sqrt(3)*V*(units==='kVA'?1:pf)*(units==='HP out'?eff:1));
 let need=blank(req)?I*factor:+req;
 if(!Number.isFinite(I)||!Number.isFinite(need)||need+1e-8<I)return err('Review req A');
 const ix=cu?0:3,b=+base===90?3:2,corr=ambient[Math.max(0,Math.ceil((T-10)/5))][b],covered=tray&&cover==='Solid'&&+feet>6;
 if(!corr)return err('No temp factor');
 const candidates=[];
 for(let a of amps.slice(1)){
 let s=a[0];
 if(family==='TC · Std'&&['14','3','1','300','400'].includes(s))continue;
 if(rx&&s!==manual)continue
 const {R,X,proxy}=perKft(s,family,route,rx);
 if(!(R>0&&X>0&&a[ix+b]>0))continue;
 if(sets>1&&amps.indexOf(a)<amps.findIndex(q=>q[0]==='1/0'))continue;
 const free=singleTray?airRows.find(r=>r[0]===s):a
 if(!free)continue
 const term=a[ix+(Math.min(+endA,+endB)===75?2:1)],raw=free[ix+b]
 const trayFactor=singleTray?(spaced?1:+s>=600?(covered?.70:.75):(covered?.60:.65)):1
 const correct=raw*corr*trayFactor
 const ceiling=singleTray?(drop!=='None'?a[ix+b]*corr:Infinity):covered?raw*.95:Infinity;
 const each=Math.min(term,correct,ceiling),cap=each*sets;
 const volts=Math.sqrt(3)*I/sets*(R*pf+X*Math.sqrt(1-pf**2))*L/1000,pct=100*volts/V;
 const thermal=each===term?'Terminals':each===ceiling?(singleTray?'Final raceway':'Cover'):singleTray?'Tray + ambient':'Ambient';
 candidates.push({size:s,singleTray,proxy,trayFactor,term,raw,correct,ceiling,each,cap,volts,pct,R,X,thermal,okA:cap+1e-8>=need,okV:pct<=+vd+1e-10});
 }
 let best=candidates.find(a=>a.okA&&a.okV),a=manual==='Auto'?best:candidates.find(q=>q.size===manual);
 if(!a)return err(manual==='Auto'?'Outside range':sets>1&&amps.findIndex(q=>q[0]===manual)<10?'Parallel ≥1/0':'Size unavailable');
 let reason=!a.okA&&!a.okV?'Low A + high VD':!a.okA?'Low ampacity':!a.okV?'High drop':manual!=='Auto'?'Manual trial':candidates.some(q=>q.okA&&!q.okV&&candidates.indexOf(q)<candidates.indexOf(a))?'Voltage drop':a.thermal;
 return {...a,need,I,corr,covered,reason,auto:rx?'—':best?.size||'—',manual,sets:+sets,base:+base,multi,drop,lowest:Math.min(+endA,+endB),review:singleTray||covered||drop!=='None'||+sets>1||units==='HP out'};
}
const headings=['Cable ID','From','To','V','Load','Req A','PF','Units','Factor','Eff.','Total ft','Cable','Route','Sets','Air °C','Base °C','From °C','To °C','Cover','Solid ft','Drop','Max %','Trial','Run A','Need A','Base A','Temp ×','Adj A','Path cap A','Term A','Auto','Size','Total A','VD %','Governs'];

const bands=[['Circuit',[0,1,2],''],['Load',[3,4,7,6,9],'power'],['Design',[5,8,10,21],'power'],['Installation',[11,12,13,14],'route'],['Temperature ratings',[15,16,17],'route'],['Tray and final connection',[18,19,20],'route'],['Current',[23,24],'out'],['Correction per set',[25,26,27],'out'],['Limits per set',[28,29],'out'],['Cable selection • AWG or kcmil',[22,30,31],''],['Preliminary result',[32,33,34],'out']];
const sizes=[115,161,191,60,60,66,53,75,60,52,70,99,96,49,58,75,78,65,84,68,86,63,75,65,68,65,62,62,76,70,65,60,65,66,137];
const hint={5:'Minimum required ampacity in A. Enter this OR a manual factor.',8:'Your multiplier on running amps. Leave empty for a direct Req A.',9:'Mechanical output HP only. Use a decimal.',10:'One way, including the final connection',11:'TC 3C Cu · Std filters Southwire 45252 to sizes populated in the standard list. All permits its full product list. 1C supports industrial tray or conduit.',12:'Tray spaced means an open single layer with ≥1 OD clear. Select Tray for ordinary industrial tray.',13:'Identical parallel sets. Each raceway carries one set.',14:'Governing ambient temperature in °C',15:'Insulation rating used for correction. 75 is a conservative basis for 90-rated TC.',16:'Verified source terminal rating',17:'Verified load terminal rating',18:'Solid means solid and unventilated',19:'Longest continuous solid unventilated cover in feet',20:'Same cable, dedicated final raceway at same ambient. Use Changed if conditions differ.',21:'Maximum running voltage drop, percent',22:'Override size for comparison only',28:'Separate screen for the covered portion. Confirm adopted code.',29:'Lower terminal rating expressed in amperes',30:'First passing size in the selected dataset',31:'Evaluated size, including manual trials',32:'Available amps across all sets'};
const keys=['tag','from','to','voltage','load','requiredA','pf','units','multiplier','efficiency','feet','family','route','sets','ambient','insulation','sourceTemp','loadTemp','cover','solidFeet','drop','dropLimit','trial']
const editOrder=bands.flatMap(b=>b[1]).filter(k=>k<keys.length)
const ids=new Map()
const make=(rows,src='',dst='')=>{
 const row=Object.fromEntries(keys.map((key,i)=>[key,fresh()[i]]))
 let n=1
 do{row.tag='CBL-'+String(n++).padStart(3,'0')}while(rows.some(r=>same(r.tag,row.tag)))
 return {...row,from:src,to:dst,id:crypto.randomUUID()}
}
function registry(p){
 const items=new Map()
 for(const a of p.nodes)items.set(a.id,{a,load:false})
 for(const a of p.loads)items.set(a.id,{a,load:true})
 return {p,items,cache:new Map()}
}
// Never cache derived values on the project. A changed tag retains its stable ID.
function sourceData(db,row){
 const {p,items,cache}=db
 const v=keys.map(k=>row[k]),locks=new Set()
 if(row.trayZ)v[23]=row.trayZ
 const from=items.get(row.from),to=items.get(row.to)
 const out={v,locks,note:'Standalone · Enter a minimum ampacity or a factor.',issue:''}
 const stop=issue=>({...out,issue,note:issue})
 if(!row.from&&!row.to)return out
 if(p.pending?.length)return stop('Load edits pending')
 if(row.from&&!from||row.to&&!to)return stop('Missing link')
 if(from?.load||from&&from===to)return stop('Check endpoints')
 if(from?.a.volts){v[3]=from.a.volts;locks.add(3)}
 if(!from||!to)return stop('Select both ends')
 const a=to.a,assigned=to.load?a.bus:a.parent
 if(assigned&&assigned!==from.a.tag)return stop('Supply changed')
 if(+(from.a.phases||3)!==3||+(to.load?a.phase??3:a.phases??3)!==3)return stop('Requires 3 phases')
 const target=to.load?a.voltage:a.volts
 if(target&&v[3]&&+target!==+v[3])return stop('Voltage mismatch')
 if(!v[3]&&target){v[3]=target;locks.add(3)}
 if(!to.load&&/transformer|xfmr/i.test(a.kind||''))return stop('Check primary')
 let info=cache.get(row.to)
 if(!info){
  try{
   if(to.load){
    const x=loadRow(a,p.v),z=rowPower(x,p.factors).installed
    if(!(x.voltage>0&&z.amps>0&&z.kw>0))return stop('Check load data')
    info={amps:z.amps,pf:z.kw/z.kva,note:'Connected load · '+x.kw+' '+x.unit+' · '+(x.description||x.tag)}
    if(x.flc>0)info.note+=' · FLC '+x.flc+' A'
    if(/VFD|ASD|DRIVE|INVERTER/i.test([x.type,x.tag,x.description].join(' ')))info.note+=' · Check drive nameplate separately'
   }else{
    const study=equipmentStudy(p,a)
    if(!study.valid)return stop('Review equipment')
    const z=study.operating
    if(!(z?.amps>0&&z.kw>0))return stop('No operating load')
    info={amps:z.amps,pf:z.kw/z.kva,note:'Equipment · '+z.label+' · Study design '+fmt(study.adjusted.amps)+' A'}
   }
  }catch{return stop('Check linked data')}
  cache.set(row.to,info)
 }
 v[4]=info.amps;v[6]=Math.min(1,info.pf);v[7]='A';v[9]=''
 for(const i of [4,6,7,9])locks.add(i)
 out.note=info.note+(!assigned?' · Proposed route':'')
 return out
}
function evaluate(db,row,rows){
 const d=sourceData(db,row)
 const error=!String(row.tag).trim()?'Enter cable ID':rows.some(a=>a!==row&&same(a.tag,row.tag))?'Duplicate ID':d.issue
 const result=error?{error}:calc(d.v)
 return {...d,result}
}
// A cable memory belongs to one construction, routing method and load unit.
// Never carry over tags, endpoint IDs, linked demand, selected sizes or trial impedance.
const memoryLabels={
 feet:'One-way length (ft)',ambient:'Ambient (°C)',dropLimit:'Max. voltage drop (%)',
 multiplier:'Load multiplier (×)',requiredA:'Required ampacity (A)',sets:'Parallel sets',
 insulation:'Insulation basis (°C)',sourceTemp:'Source terminal (°C)',loadTemp:'Load terminal (°C)',
 cover:'Tray cover',solidFeet:'Longest solid cover (ft)',drop:'Final connection',
 voltage:'Line voltage (V)',load:'Running load',pf:'Power factor',efficiency:'Motor efficiency (fraction)'
}
const cableContext=r=>({family:r.family,route:r.route,units:r.units})
function eligible(r,k){
 if((r.from||r.to)&&['voltage','load','pf','efficiency'].includes(k))return false
 if(k==='efficiency')return r.units==='HP out'
 if(k==='multiplier')return r.basis?r.basis==='factor':blank(r.requiredA)
 if(k==='requiredA')return r.basis?r.basis==='direct':blank(r.multiplier)
 if(k==='cover')return r.route==='Tray'
 if(k==='solidFeet')return r.route==='Tray'&&r.cover==='Solid'
 if(k==='drop')return trayPath(r.route)
 return true
}
function memoryValid(r,k,v){
 if(blank(v)||!['number','string'].includes(typeof v))return false
 const choices=optsList[keys.indexOf(k)]
 if(choices)return choices.includes(String(v))&&v!=='Changed'&&!(k==='cover'&&isSingleTray(r.family,r.route)&&v==='Vented')
 const n=Number(v)
 if(!Number.isFinite(n)||!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(String(v).trim()))return false
 if(k==='ambient')return Number.isInteger(n)&&n>=0&&n<=85
 if(n<=0)return false
 if(k==='sets')return Number.isSafeInteger(n)
 if(k==='pf'||k==='efficiency')return n<=1
 if(k==='efficiencyPct')return n<=100
 if(k==='voltage')return n<=600
 if(k==='multiplier')return n>=1
 if(k==='dropLimit')return n<100
 if(k==='solidFeet')return n<=+(r.feet??r.distance)*(r.lengthUnit==='m'?1/.3048:1)+1e-8
 return true
}
function mountLearning(host,{single=false,current,controlFor,projectId}){
 if(typeof window==='undefined'||!window.BFLearn)return
 const descriptor={
  domain:'cable',title:single?'Cable sizing':'Cable worksheet · selected row',
  context:()=>cableContext(current()),projectId,
  fields(){
   const r=current(),fields=[]
   for(const [k,text] of Object.entries(memoryLabels)){
    const control=controlFor(single&&k==='feet'?'distance':k)
    if(!control||control.disabled||!eligible(r,k))continue
    // Use distinct keys where the two UIs display different units.
    let key=k,label=k==='load'?text+' ('+r.units+')':text
    if(single&&k==='feet'&&r.lengthUnit==='m'){key='distanceM';label='One-way length (m)'}
    if(single&&k==='efficiency'){key='efficiencyPct';label='Motor efficiency (%)'}
    fields.push({key,label,control,valid:v=>memoryValid(r,key,v),apply(v){
     if(current()!==r||control.disabled||!control.isConnected||!eligible(r,k)||!memoryValid(r,key,v))return
     control.value=String(v)
     // The single-run form listens for input on menus; worksheet menus use change.
     control.dispatchEvent(new Event(!single&&control.tagName==='SELECT'?'change':'input',{bubbles:true}))
    }})
   }
   return fields
  }
 }
 if(single&&!descriptor.fields().length)return
 return window.BFLearn.mount(host,descriptor)
}
function cableHistory(p,emit){
 if(!Array.isArray(p?.cables)||!p.cables.length||!Array.isArray(p.loads)||!Array.isArray(p.nodes))return
 const db=registry(p),defaults=fresh(),tags=new Map(),ids=new Map()
 const tagOf=r=>String(r?.tag??'').trim().toUpperCase()
 for(const r of p.cables){
  const t=tagOf(r)
  tags.set(t,(tags.get(t)||0)+1);ids.set(r?.id,(ids.get(r?.id)||0)+1)
 }
 for(const r of p.cables){
  if(!r?.id||ids.get(r.id)!==1||!tagOf(r)||tags.get(tagOf(r))!==1)continue
  if((r.from||r.to)&&db.items.size!==p.nodes.length+p.loads.length)continue
  // Validate once per run, with cached endpoint calculations and a prebuilt tag index.
  const {result,locks}=evaluate(db,r,[r])
  if(!result.okA||!result.okV)continue
  const values={}
  for(const k of Object.keys(memoryLabels)){
   const j=keys.indexOf(k),v=r[k]
   if(locks.has(j)||!eligible(r,k)||!memoryValid(r,k,v))continue
   // Unchanged worksheet defaults are assumptions, not evidence of a preference.
   if(!blank(defaults[j])&&(optsList[j]?String(v)===String(defaults[j]):+v===+defaults[j]))continue
   values[k]=v
  }
  if(values.feet!=null)values.distanceM=Number((values.feet*.3048).toPrecision(13))
  if(values.efficiency!=null)values.efficiencyPct=Number((values.efficiency*100).toPrecision(13))
  if(Object.keys(values).length)emit({domain:'cable',context:cableContext(r),values})
 }
}
if(typeof window!=='undefined')window.BFCableHistory=cableHistory
function outputs(z){
 return z.error?[...Array(11).fill('—'),z.error]:[fmt(z.I),fmt(z.need),z.raw,z.corr,fmt(z.correct,3),Number.isFinite(z.ceiling)?fmt(z.ceiling,3):'—',z.term,z.auto,z.size,fmt(z.cap,3),z.pct.toFixed(2),z.reason]
}
function set(row,j,x,db){
 if((j===1||j===2)&&row[keys[j]]!==x){
  if(j===2&&x&&!row.from){
   const t=db.items.get(x)
   if(t)row.from=db.p.nodes.find(n=>n.tag===(t.load?t.a.bus:t.a.parent))?.id||''
  }
  // Manual inputs belong to the original circuit. Do not reuse them on a new link.
  row.load=row.pf=row.efficiency=row.voltage=''
  row.units='A'
  if(row[keys[j]])row.requiredA=row.multiplier=''
 }
 if([11,12,22].includes(j)&&row[keys[j]]!==x)delete row.trayZ
 if(j===11&&!routesFor(x).includes(row.route))row.route='Tray'
 if(j===12&&!trayPath(x)||j===11&&!trayPath(row.route)){row.cover='Open';row.solidFeet=0;row.drop='None'}
 if(j===12&&x==='Tray spaced'){row.cover='Open';row.solidFeet=0}
 if(j===18&&x!=='Solid')row.solidFeet=0
 row[keys[j]]=x
}
function open(n,x){
 const p=project()
 const existing=(p.cables||[]).find(r=>r.from===n.id&&r.to===(x?.id||''))
 if(existing)ids.set(p.id,existing.id)
 else{
  prev=structuredClone(data)
  const list=p.cables??=[],r=make(list,n.id,x?.id)
  list.push(r);ids.set(p.id,r.id);write()
 }
 location.hash='cables'
}
const label=(db,id)=>id?(db.items.get(id)?.a.tag||'Missing link'):''
function matrix(db,r,rows){
 const {v,result}=evaluate(db,r,rows)
 const values=[...v.slice(0,23),...outputs(result)]
 for(let j of [1,2])values[j]=label(db,v[j])
 return values
}
function exportRows(db,rows){
 const sequence=bands.flatMap(b=>b[1])
 const quote=value=>{
  let s=String(value??'')
  if(/^[\s]*[=+@-]/.test(s))s="'"+s
  return '"'+s.replaceAll('"','""')+'"'
 }
 const lines=[headings,...rows.map(r=>matrix(db,r,rows))].map((a,i)=>{
  const row=rows[i-1],z=i?evaluate(db,row,rows).result:null
  const extra=!i?['Tray factor','R Ω/kft','X Ω/kft','Impedance basis']:z.error?['','','','Pending']:[z.singleTray?z.trayFactor:'',z.R,z.X,z.proxy?'Estimate only · nonmagnetic conduit proxy':row.trayZ?'User trial':'Tabulated']
  return [...sequence.map(j=>a[j]),...extra].map(quote).join(',')
 })
 const url=URL.createObjectURL(new Blob(['\uFEFF',lines.join('\r\n')],{type:'text/csv;charset=utf-8'}))
 const link=$el('a');link.href=url;link.download='Cable-schedule-preliminary.csv';link.click()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function render(p,adapter){
 const order=adapter?editOrder.filter(k=>k!==1&&k!==2):editOrder
 const compact=typeof matchMedia==='function'&&matchMedia('(max-width:760px)').matches
 const box=$('cables'),db=registry(p),rows=p.cables?.length?p.cables:[make([])]
 let active=rows.find(r=>r.id===(adapter?.selected??ids.get(p.id)))||rows[0]
 const bar=$el('div',null,'scheduleBar'),actions=$el('div',null,'scheduleActions')
 const legend=$el('span',adapter?'Blue inputs   ·   Green results':'Blue inputs   ·   Shaded project values   ·   Green results')
 const info=$el('div',null,'cableInfo'),message=$el('div',null,'cableHint')
 message.setAttribute('role','status')
 const views=new Map(),panes=[],cells=new Map()
 function save(){p.cables=rows;if(adapter)adapter.save(p);else write()}
 function startEdit(){if(adapter)adapter.snapshot(p);else prev=structuredClone(data)}
 function rebuild(row,focus){
  ids.set(p.id,row.id);save();render(p,adapter)
  if(focus)box.querySelector('tr.isActive [data-key="'+focus+'"]')?.focus()
 }
 function insert(copy){
  startEdit()
  if(!copy&&!p.cables?.length){rebuild(active,"tag");return}
  const r=make(rows)
  const next=copy?{...active,id:r.id,tag:r.tag}:r
  rows.splice(copy?rows.indexOf(active)+1:rows.length,0,next);rebuild(next,'tag')
 }
 function remove(){
  startEdit()
  const i=rows.indexOf(active);rows.splice(i,1)
  if(rows.length)rebuild(rows[Math.max(0,i-1)])
  else{save();render(p,adapter)}
 }
 actions.append(btn('＋ Row',()=>insert(false),'connectLoad'),btn('Copy row',()=>insert(true)),btn('Delete row',remove),btn('Export CSV',()=>exportRows(db,rows)))
 bar.append(legend,actions)
 const impedance=$el('div',null,'cableHint'),pair={}
 for(const k of ['r','x']){
  const label=$el('label',k.toUpperCase()+' Ω/kft '),input=pair[k]=$el('input')
  input.type='number';input.min=0;input.step='any';input.inputMode='decimal';input.placeholder='Trial '+k.toUpperCase()
  input.setAttribute('aria-label','Tray '+k+' ohms per kft')
  input.onfocus=()=>startEdit()
  input.oninput=()=>{
   if(!pair.r.value&&!pair.x.value)delete active.trayZ
   else active.trayZ={r:pair.r.value,x:pair.x.value,size:active.trial,family:active.family,route:active.route}
   paint(active);save()
  }
  label.append(input);impedance.append(label)
 }
 impedance.append($el('span',' Fixed trial only · enter both values per conductor for this layout, or clear both for an estimate.'))
 const memoryHost=$el('div')
 let memory
 box.replaceChildren(bar,info,message,impedance,memoryHost)
 function status(){
  const {result:z,note}=views.get(active)
  impedance.hidden=!(isSingleTray(active.family,active.route)&&active.trial!=='Auto')
  for(const k in pair)if(document.activeElement!==pair[k])pair[k].value=active.trayZ?.[k]??''
  const ok=!z.error
  const text=ok?[z.sets+' × '+z.size+unit(z.size),fmt(z.cap,3)+' A available',z.pct.toFixed(2)+'% drop',z.reason].join('   ·   '):z.error
  info.replaceChildren($el('strong',active.tag||'Cable'),$el('b',text,z.error||!z.okA||!z.okV?'failed':z.review?'review':''),$el('span',note))
  message.textContent=ok?['Per set',z.raw+' A × '+z.corr+(z.singleTray?' × '+z.trayFactor+' tray':'')+' = '+fmt(z.correct,3)+' A',z.lowest+'°C terminals '+z.term+' A',Number.isFinite(z.ceiling)?'Path limit '+fmt(z.ceiling,3)+' A':'',z.singleTray?trayNote:'',z.proxy?'Estimated VD only · PVC R/X proxy. Enter actual tray R/X on a fixed trial.':'',z.drop!=='None'?'Dedicated drop included':'',z.sets>1?'Verify sharing':'','R '+z.R+' / X '+z.X+' Ω/kft'].filter(Boolean).join('   ·   '):(adapter?'':'Choose both ends or leave both blank. ')+'Enter Req A or Factor and the total length in feet.'
 }
 function select(r){
  const changed=r!==active
  active=r;ids.set(p.id,r.id)
  for(const [a,b] of cells)for(const tr of b.trs)tr.classList.toggle('isActive',a===active)
  status()
  if(changed&&memory?.open)memory.bfRefresh()
 }
 function endpoint(e,j,value,full,row){
  e.replaceChildren(new Option('—',''))
  if(full){
   const used=new Set()
   const src=db.items.get(row?.from)?.a.tag
   const first=([id,t])=>src&&src===(t.load?t.a.bus:t.a.parent)?0:1
   const choices=j===2&&src?[...db.items].sort((a,b)=>first(a)-first(b)):db.items
   for(const [key,x] of choices){
    if(j===1&&x.load)continue
    const tag=x.a.tag
    e.add(new Option(tag+(used.has(tag)?' · '+(x.a.description||x.a.kind||key.slice(0,6)):''),key))
    used.add(tag)
   }
  }
  if(value&&(!full||!db.items.has(value)))e.add(new Option(label(db,value),value))
  e.value=value
 }
 function paint(r){
  const d=evaluate(db,r,rows),z=d.result,b=cells.get(r),out=outputs(z)
  views.set(r,d)
  for(const [j,e] of b.fields){
   if(j>=23){
    e.textContent=out[j-23]
    e.classList.toggle('failed',!!(j===34&&(z.error||!z.okA||!z.okV)||j===32&&z.okA===false||j===33&&z.okV===false))
    e.classList.toggle('review',!!(j===28&&z.covered||j===34&&z.review&&z.okA&&z.okV))
    continue
   }
   const locked=d.locks.has(j)
   const val=d.v[j]??''
   const linked=locked&&typeof val==='number'?String(fmt(val,5)):String(val)
   if(j===12&&e.dataset.family!==r.family){
    e.dataset.family=r.family;e.replaceChildren()
    for(const a of routesFor(r.family))e.add(new Option(a,a))
   }
   const inactive=(j===9&&r.units!=='HP out')||([18,19,20].includes(j)&&!trayPath(r.route))||(j===18&&r.route==='Tray spaced')||(j===19&&r.cover!=='Solid')
   e.parentNode.classList.toggle('projectValue',locked)
   e.parentNode.classList.toggle('unused',inactive)
   e.disabled=inactive||locked||!!(adapter&&(j===1||j===2))
   if(j===1||j===2){
    if(e.value!==val)endpoint(e,j,val,false)
    e.title=label(db,val)||headings[j]
   }else if(e!==document.activeElement||locked)e.value=linked
  }
  for(const e of b.tags)if(e!==document.activeElement)e.value=r.tag
  if(r===active)status()
 }
 function paste(ev,r,j){
  const text=ev.clipboardData.getData('text/plain')
  if(!/[\t\n]/.test(text))return
  ev.preventDefault()
  const lines=text.replaceAll('\r','').replace(/\n$/,'').split('\n').map(line=>line.split('\t'))
  const pos=order.indexOf(j),i=rows.indexOf(r)
  if(lines.length>500||lines.some(l=>pos+l.length>order.length)){message.textContent='Paste up to 500 rows within the editable columns.';return}
  const next=structuredClone(rows)
  try{
   lines.forEach((line,n)=>{
    const dest=next[i+n]??=make(next)
    line.forEach((s,a)=>{
     const k=order[pos+a]
     let val=s.trim()
     if(k===1||k===2){
      if(val){
       const match=[...db.items].filter(([,m])=>(k===2||!m.load)&&same(m.a.tag,val))
       if(match.length!==1)throw Error('Unknown or ambiguous tag '+val)
       val=match[0][0]
      }
     }else if(sourceData(db,dest).locks.has(k))return
     else if(optsList[k]){
      const opt=optsList[k].find(x=>same(x,val))
      if(!opt)throw Error('Check '+headings[k]+' on pasted line '+(n+1))
      val=opt
     }
     set(dest,k,val,db)
    })
   })
  }catch(e){message.textContent=e.message+' · Paste canceled';return}
  startEdit();rows.splice(0,rows.length,...next);rebuild(rows[i])
 }
 function field(r,j,td,index,b){
  if(j>=23){td.className='output';b.fields.set(j,td);return}
  const link=j===1||j===2,menu=link||optsList[j]
  const e=$el(menu?'select':'input')
  e.dataset.key=keys[j];e.setAttribute('aria-label',headings[j]+' · row '+(index+1))
  e.title=hint[j]||headings[j];td.append(e)
  if(!b.fields.has(j))b.fields.set(j,e)
  if(j===0)b.tags.push(e)
  if(link){
   endpoint(e,j,r[keys[j]],false)
   const expand=()=>{if(!e.expanded){endpoint(e,j,r[keys[j]],true,r);e.expanded=true}}
   e.onpointerdown=expand;e.onfocus=expand;e.onmousedown=expand
  }else if(menu)for(const x of optsList[j])e.add(new Option(x,x))
  else if(j!==0)e.inputMode='decimal'
  if(menu)td.className='choice'
  let editing=false
  e.addEventListener('focus',()=>{editing=false;select(r)})
  e.addEventListener('blur',()=>{editing=false})
  e.onpaste=ev=>paste(ev,r,j)
  e.onkeydown=ev=>{
   if(ev.key!=='Enter'&&ev.key!=='Tab')return
   const dir=ev.shiftKey?-1:1
   let i=index,k=order.indexOf(j),next
   do{
    if(ev.key==='Enter')i+=dir
    else{k+=dir;if(k<0||k>=order.length){i+=dir;k=dir>0?0:order.length-1}}
    next=cells.get(rows[i])?.fields.get(order[k])
   }while(next?.disabled)
   if(next){ev.preventDefault();next.focus();next.select?.()}
  }
  const commit=()=>{
   if(e.disabled)return
   if(!editing||menu)startEdit()
   editing=true;set(r,j,e.value,db)
   if(j===1)b.fields.get(2).expanded=false
   if(j===0)for(const a of rows)paint(a)
   else paint(r)
   save()
   if(memory?.open&&[1,2,5,7,8,11,12,18].includes(j))memory.bfRefresh()
  }
  if(menu)e.onchange=commit
  else e.oninput=commit
 }
 function sheet(groups){
  const pane=$el('div',null,'cablePane'),table=$el('table'),cg=$el('colgroup')
  const head=table.createTHead(),one=head.insertRow(),two=head.insertRow(),body=table.createTBody()
  const fields=[]
  let total=0
  for(const [title,allCols,kind] of groups){
   const cols=adapter?allCols.filter(k=>k!==1&&k!==2):allCols
   const list=!fields.length&&cols[0]!==0?[0,...cols]:cols
   const th=$el('th',title,kind);th.colSpan=list.length;one.append(th)
   for(const j of list){
    const h=$el('th',headings[j]);h.title=hint[j]||headings[j];two.append(h)
    const c=$el('col');const w=compact?(j===0?87:j<3?132:Math.max(51,Math.floor(sizes[j]*.91))):sizes[j];c.style.width=w+'px';cg.append(c);total+=w;fields.push(j)
   }
  }
  table.prepend(cg);table.style.minWidth=total+'px'
  rows.forEach((r,i)=>{
   const tr=body.insertRow(),b=cells.get(r)
   b.trs.push(tr);tr.onclick=()=>select(r)
   for(const j of fields)field(r,j,tr.insertCell(),i,b)
  })
  pane.append(table);box.append(pane);panes.push(pane)
 }
 for(const r of rows)cells.set(r,{fields:new Map(),tags:[],trs:[]})
 if(compact){
  for(const band of bands)sheet([band])
 }else{
  for(const group of [bands.slice(0,3),bands.slice(3,6),bands.slice(6)])sheet(group)
 }
 for(const el of panes)el.onscroll=()=>{for(const pane of panes)if(pane.scrollTop!==el.scrollTop)pane.scrollTop=el.scrollTop}
 for(const r of rows)paint(r)
 select(active)
 memory=mountLearning(memoryHost,{current:()=>active,controlFor:k=>cells.get(active).fields.get(keys.indexOf(k)),projectId:adapter?'':p.id})
 const top=rows.indexOf(active)
 if(top>2)for(const pane of panes)pane.scrollTop=(top-2)*33
 const basis=$el('details')
 basis.append($el('summary','Sizing basis and limitations'))
 for(const s of notes)basis.append($el('p',s))
 box.append(basis)
}
const notes=[trayNote,
 'Preliminary only. Verify ampacity, equipment markings, protection and installation against the adopted code. This covers balanced 3-phase, 60 Hz circuits up to 600 V, including three current-carrying conductors per dedicated raceway or cable. No additional grouping, rooftop, underground, motor starting, fault duty, neutral, grounding or protection checks.',
 'The load list supplies full connected amps and power factor. Equipment supplies its peak operating case. Verify actual motor and drive input current separately. A cable never changes its endpoints or their demand factors. Supply changes require relinking. For a standalone check clear both endpoints.',
 'Enter required amps directly or choose your own multiplier. The factor applies only to required amps. Voltage drop uses the unfactored current, lagging PF and total one-way distance. For shaft HP give efficiency as a decimal. An exact match passes before display rounding.',
 'TC uses three-core copper Southwire 45252 AC resistance at 75°C and reactance at 60 Hz. Std omits 1 AWG and 400 kcmil from available catalog sizes. All checks the full available series from 8 AWG. For three individual conductors select 1C Cu or 1C Al and an eligible tray or conduit material. Verify actual product data. Numbers through 4/0 are AWG, larger sizes are kcmil.',
 'Review data from NEC 310.16, 310.15(B)(1)(1) and Chapter 9 Table 9. Base is the insulation temperature rating used for correction. Enter both verified terminal ratings. The lowest applicable ampacity controls. Confirm the provisional 95% ceiling under 392.80 for solid unventilated cover continuously over 6 ft. Single conductors in industrial tray use 310.17 with a tray factor, ambient correction and 310.16 termination limits.',
 'Drop assumes one continuous tray cable through a dedicated final raceway under equivalent thermal conditions. Include its length in total feet. Choose Changed when conditions differ to withhold results. Verify fill and bonding. Parallel sets use equal sharing with a separate raceway per set and a 1/0 lower size limit. Confirm actual installation.',
 'Tab moves between inputs, Enter moves down. Paste tab-separated input cells in display order. Each sheet repeats the cable ID. Blue cells are editable, shaded cells follow the project. Amber indicates review. Red indicates an incomplete or failed check. CSV includes pending entries.'
]
return {trayNote,airRows,trayPath,isSingleTray,routesFor,render,open,calc,perKft,thermalArea,registry,evaluate,make,outputs,matrix,mountLearning,cableHistory,reference:()=>({amps,imp,ambient,tc,airRows})}
})()
if(typeof module!=='undefined')module.exports=CableSheet
