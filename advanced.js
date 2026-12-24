// Supplemental Bifilar studies. Model inputs stay in the local study case.
function advancedStudies(C,D,base){
'use strict'
const forms={},math={},show={},sections={}
const check=(v,msg)=>{if(!v)throw Error(msg)}
const filled=v=>v!=null&&String(v).trim()!==''
const num=(v,k,min=1e-12,max=1e12)=>{
 check(['string','number'].includes(typeof v)&&filled(v)&&Number.isFinite(+v)&&+v>=min&&+v<=max,'Check '+k+' ('+(min===1e-12?'positive':'≥ '+min)+(max<1e12?' to '+max:'')+').')
 return +v
}
const exact=(v,k,a,b)=>{const n=num(v,k,a,b);check(Number.isInteger(n),'Use whole numbers for '+k+'.');return n}
const lines=(s,n,label,min=0)=>{
 const rows=String(s||'').trim().split(/\r?\n/)
 check(filled(s)&&rows.length<=300,'Enter 1–300 rows for '+label+'.')
 return rows.map((s,i)=>{
  const a=s.trim().split(/\s+/)
  check(a.length===n,label+' row '+(i+1)+' needs '+n+' values separated by spaces.')
  return a.map(v=>num(v,label+' row '+(i+1),min))
 })
}
const result=(metrics,columns=[],rows=[],notes=[],extra={})=>{
 check([...Object.values(metrics),...rows.flat()].every(x=>typeof x!=='number'||Number.isFinite(x)),'Outside numerical range.')
 return {metrics,columns,rows,notes:notes.filter(Boolean),...extra}
}
const status=b=>b?'Within inputs':'HOLD'
const sel=(k,label,list)=>[k,label,list[0],list]
const txt=(k,label)=>[k,label,'','text'],list=(k,label)=>[k,label,'','lines']
function add(id,title,intro,defs,example,basis,fn,groups={},visible=()=>true){
 const ref=txt('evidence','Source, equipment tag, operating case and revision')
 forms[id]=[title,intro,[...defs,ref],example,basis]
 sections[id]=groups;show[id]=visible
 math[id]=(p,x)=>{
  const z=fn(x,p)
  if(!filled(x.evidence))z.notes.push('Record the source and revision before relying on this case.')
  return z
 }
}
const sqrt=Math.sqrt,pi=Math.PI,rt=sqrt(3),sq=a=>a*a
// Primary current in A and seconds. The interpolation is defined only on the entered domain.
function curve(raw,name){
 const a=lines(raw,2,name,1e-12)
 check(a.length>1,'At least two points required for '+name+'.')
 a.forEach(([i,t],j)=>{if(j)check(i>a[j-1][0]&&t<=a[j-1][1],name+' needs increasing current and non-increasing time. Split vertical transitions into separate cases.')})
 return a
}
function at(a,i){
 check(i>=a[0][0]*(1-1e-12)&&i<=a.at(-1)[0]*(1+1e-12),'Time curve does not cover '+i.toFixed(2)+' A. No extrapolation.')
 const j=Math.max(1,a.findIndex(t=>t[0]>=Math.min(i,a.at(-1)[0])))
 const [u,t]=a[j-1],[v,s]=a[j]
 return t*(i/u)**(Math.log(s/t)/Math.log(v/u))
}
const lower='200 10\n500 1.2\n1200 .24\n3000 .07\n20000 .035'
const upper='100 50\n600 4\n1500 .8\n5000 .37\n20000 .28'
add('coord','Protection coordination','Check the closest approach of downstream total clearing and upstream earliest operation.',
 [txt('downName','Downstream device'),txt('upName','Upstream device'),['lo','Minimum through A'],['hi','Maximum through A'],['margin','Required interval s'],['scale','Upstream A per downstream A',1],list('down','Downstream max · A and total s'),list('up','Upstream min · A and operate s')],
 {downName:'Feeder',upName:'Main',lo:250,hi:15000,margin:.2,down:lower,up:upper},
 'Enter one current and time per row. Use primary RMS amperes at each device. Include tolerances, CT and breaker delays in the envelopes. Fixed current ratio only. Split changes of slope at each knee. Log–log interpolation tests all breakpoints and internal extrema. Current-limiting performance, simultaneous sources, transfer logic and instantaneous overlap need manufacturer data.',
 x=>{
 const l=num(x.lo,'minimum'),h=num(x.hi,'maximum'),m=num(x.margin,'interval',0),r=num(x.scale,'ratio')
 check(h>l,'Maximum through current must exceed minimum.')
 const a=curve(x.down,'downstream'),b=curve(x.up,'upstream').map(([i,t])=>[i/r,t])
 const k=[...new Set([l,h,...a.map(t=>t[0]),...b.map(t=>t[0])].filter(i=>i>=l&&i<=h))].sort((u,v)=>u-v)
 const all=k.slice()
 for(let j=1;j<k.length;j++){
  const u=k[j-1],v=k[j],s=at(a,u),t=at(b,u)
  const f=Math.log(at(a,v)/s)/Math.log(v/u),g=Math.log(at(b,v)/t)/Math.log(v/u)
  if(f*g>0&&f!==g){const y=u*(f*s/(g*t))**(1/(g-f));if(y>u&&y<v)all.push(y)}
 }
 const rows=all.sort((a,b)=>a-b).map(i=>{
  const s=at(a,i),t=at(b,i),d=t-s
  return [i,i*r,s,t,d,status(d+1e-12>=m&&d>0)]
 })
 const w=rows.reduce((a,b)=>a[4]<b[4]?a:b)
 return result({'Interval review':w[5],'Minimum interval s':w[4],'At downstream A':w[0],'Reserve s':w[4]-m},['Through A','Upstream A','Clears s','Operates s','Interval s','Review'],rows,
 [(x.downName||'Downstream')+' → '+(x.upName||'Upstream')+'. Envelope comparison only. Verify selectivity tables and high-current limits separately.'],{plot:[a,b,l,h,w]})
})
const curves={'SEL U3':[3.88,.0963,2],'IEC standard':[.14,0,.02],'IEC very':[13.5,0,1],'IEC extreme':[80,0,2],'IEEE moderate':[.0515,.114,.02],'IEEE very':[19.61,.491,2],'IEEE extreme':[28.2,.1217,2]}
add('relay','Relay & CT check','Convert relay pickups to primary amps and calculate 50/51 operation and clearing times.',
 [sel('law','Inverse curve',Object.keys(curves)),['ctr','CT ratio primary ÷ secondary'],['pickup','51 pickup secondary A'],['dial','Time dial or multiplier'],['delay','51 adder s',0],['floor','51 minimum s',0],['instant','50 pickup secondary A · optional'],['definite','50 delay s',0],['open','Trip path + breaker s'],['loadA','Maximum load primary A'],['burden','Loop burden Ω incl. CT'],['limitV','Available CT excitation V'],list('faults','Primary fault A · one per line')],
 {ctr:120,pickup:4,dial:1,instant:80,definite:.04,open:.066,loadA:385,burden:.65,limitV:100,faults:'1200\n3500\n12500'},
 '51 time = dial × [A / (M^p − 1) + B], with M = current / pickup. Add the entered constant after the minimum. Earliest of 50 and 51 plus output and interruption time. CT voltage is a steady-state burden screen only. Separately verify transient saturation, allowable curve range, relay firmware, logic, wiring and tolerances.',
 x=>{
 const [a,b,p]=Object.hasOwn(curves,x.law)?curves[x.law]:[]
 check(a,'Select the inverse law.')
 const r=num(x.ctr,'CT ratio'),i=r*num(x.pickup,'51 pickup'),td=num(x.dial,'time dial'),ins=filled(x.instant)?r*num(x.instant,'50 pickup'):Infinity
 const br=num(x.open,'trip and breaker time'),load=num(x.loadA,'maximum load',0)
 const burden=num(x.burden,'burden'),cap=num(x.limitV,'excitation voltage'),delay=num(x.delay,'adder',0),floor=num(x.floor,'minimum',0),d=num(x.definite,'50 delay',0)
 check(!filled(x.instant)||ins>i,'Check instantaneous versus inverse pickup.')
 const rows=lines(x.faults,1,'primary A',1e-9).map(([f])=>{
  const M=f/i,v=f*burden/r
  const t=M>1?Math.max(floor,td*(a/(M**p-1)+b))+delay:Infinity
  const z=f>=ins?d:Infinity,s=Math.min(t,z)
  return [f,f/r,M,v,t===Infinity?null:t,z===Infinity?null:z,s===Infinity?null:s+br,s===Infinity?'No pickup':v>cap?'CT burden':z<=t?'50':'51']
 })
 return result({'Review':status(load<Math.min(ins,i)&&rows.every(q=>q[6]!=null&&q[3]<=cap)),'51 primary A':i,'50 primary A':ins===Infinity?'Off':ins,'Load / 51 %':100*load/i},['Fault A','CT A','51 ×','CT V','51 s','50 s','Clear s','Governs'],rows,['Each row starts with a fully reset relay. Prior trips, thermal memory and delayed reset can shorten actual operating times. Check CT performance before using clearing times.'])
})


const metals=['Cu','Al'], sizes=C.reference().amps.map(a=>a[0]).filter(s=>s!=='16')
const areas={'14':4110,'12':6530,'10':10380,'8':16510,'6':26240,'4':41740,'3':52620,'2':66360,'1':83690,'1/0':105600,'2/0':133100,'3/0':167800,'4/0':211600}
function cm(s){check(sizes.includes(s),'Select a supported conductor size.');return areas[s]||1000*(+s)}
const dims=(k,label)=>sel(k,label,['',...sizes])
const ccc=n=>n<=3?1:n<=6?.8:n<=9?.7:n<=20?.5:n<=30?.45:n<=40?.4:.35
add('segments','Cable route sections','Verify one fixed conductor through changing tray, conduit and flexible sections. Compare with a linked worksheet trial.',
 [['cable','Project trial','','cable'],dims('wire','Trial AWG / kcmil'),sel('metal','Metal',metals),['volts','Line V'],['amps','Running A'],['need','Required A'],['pf','Running PF'],['sets','Equal parallel sets',1],sel('ins','Insulation °C',['90','75']),sel('end','Lower terminal °C',['75','60']),['limit','Run drop limit %'],['start','Start A',0],['spf','Start PF'],['smax','Start drop limit %'],['ka','Fault kA per conductor'],['duration','Worst clearing s'],['k','Verified k · A√s/mm²'],list('sections','Path  ·  ft  ·  °C  ·  CCC  ·  R  ·  X')],
 {wire:'4/0',volts:480,amps:175,need:219,pf:.88,limit:3,start:680,spf:.34,smax:10,ka:12,duration:.2,k:143,sections:'tray 220 35 3 .063 .052\nconduit 35 40 3 .063 .048\nflex 6 40 3 .065 .056'},
 'Single conductors, balanced 60 Hz up to 600 V. One row per section. Enter tray, spaced, covered, conduit, flex or nipple followed by length in feet, ambient °C, current-carrying conductors per raceway (enter 3 for tray), actual R and X per conductor in Ω/kft. Use covered for continuous solid unventilated cover over 6 ft. Spaced requires a single uncovered layer with one diameter clear. The lowest section limit applies. Nipple is for a complete, separate raceway ≤24 in only, with no grouping adjustment. Never split one raceway into short sections to omit adjustment. Verify installation eligibility, physical spacing, termination ratings, equal sharing and fault division.',
 (x,p)=>{
 let s=x.wire,f='1C '+x.metal,V=x.volts,i=x.amps,need=x.need,pf=x.pf,n=x.sets,b=x.ins,e=x.end,length=null
 if(x.cable){
  const link=p.cables?.find(t=>t.id===x.cable)
  check(link,'Cable unavailable.')
  const {v,issue}=C.evaluate(C.registry(p),link,p.cables)
  check(!issue,issue);s=v[22];f=v[11];V=v[3];n=v[13];b=v[15];e=Math.min(v[16],v[17]);pf=v[6];length=+v[10]
  const z=C.calc(v)
  check(!z.error,z.error);i=z.I;need=z.need
 }
 check(['1C Cu','1C Al'].includes(f)&&sizes.includes(s),'Use a fixed single-core trial.')
 i=num(i,'current');V=num(V,'volts',1,600);n=exact(n,'sets',1,100);need=num(need,'required A',i);pf=num(pf,'PF',.00001,1)
 const start=num(x.start,'starting A',0),spf=start?num(x.spf,'start PF',.00001,1):1
 const lim=num(x.limit,'drop limit'),slim=start?num(x.smax,'start limit'):1
 const area=C.thermalArea(s),req=1000*num(x.ka,'kA')*sqrt(num(x.duration,'time',.1,5))/num(x.k,'material constant')
 let ft=0,R=0,X=0
 const rows=String(x.sections||'').trim().split(/\r?\n/).map((line,j,sections)=>{
  const a=line.trim().split(/\s+/),path=a.shift().toLowerCase(),name='section '+(j+1)
  check(j<100&&a.length===5&&['tray','spaced','covered','conduit','flex','nipple'].includes(path),'Use path, ft, °C, CCC, R and X for '+name+'.')
  const [l,t,k,r,y]=a.map((v,h)=>num(v,name,h===1?0:1e-12))
  const nipple=path==='nipple',race=path==='conduit'||path==='flex'||nipple,cover=path==='covered'
  if(nipple){
   check(l<=2,name+' · independent raceway exceeds 24 in. Use conduit or flex.')
   check(![sections[j-1],sections[j+1]].some(row=>row&&/^\s*(nipple|conduit|flex)\s/i.test(row)),name+' · enter the full raceway length as one section.')
  }
  check(Number.isInteger(k)&&(race?k>=3:k===3),name+' · check current-carrying conductors.')
  check(!cover||l>6,'Use tray for a standalone solid cover of 6 ft or less.')
  const rx=race?null:{size:s,family:f,route:path==='spaced'?'Tray spaced':'Tray',r,x:y}
  const z=C.calc(['','','',V,i,need,pf,'A','','',l,f,race?'PVC':path==='spaced'?'Tray spaced':'Tray',n,t,b,e,e,cover?'Solid':'Open',cover?l:0,'None',3,s,rx])
  check(!z.error,name+' · '+z.error)
  const adj=race&&!nipple?ccc(k):1,insulated=z.correct*adj,amp=Math.min(z.term,insulated)*n
  ft+=l;R+=r*l/1000;X+=y*l/1000
  return [j+1,path,l,t,z.corr,z.trayFactor,adj,amp,insulated,status(amp>=need)]
 })
 check(length===null||Math.abs(length-ft)<.01,'Sections must total '+length+' ft.')
 const worst=rows.reduce((a,b)=>a[7]<b[7]?a:b)
 const vd=(a,f)=>100*rt*a*(R*f+X*sqrt(1-f*f))/n/V
 const v=vd(i,pf),vs=vd(start,spf)
 return result({'Review':status(worst[7]>=need&&v<=lim&&vs<=slim&&area>=req),'Governing section':worst[0],'Total available A':worst[7],'Required A':need,'Run drop %':v,'Start drop %':start?vs:null,'Area mm²':area,'Fault minimum mm²':req,'Route ft':ft,'Net mΩ R':R*1000/n,'Net mΩ X':X*1000/n},['#','Path','ft','°C','Ambient ×','Tray ×','CCC ×','Total A','Before terminals A/set','Review'],rows,[rows.some(r=>r[1]==='nipple')?'Separate raceway ≤24 in. NEC 310.15(C)(1) grouping adjustment omitted. Ambient and terminal limits still apply.':'',C.trayNote,'Thermal check uses constant symmetrical current. Verify actual let-through and PE separately.'])
 },{sections:'Route in order · R and X in Ω/kft'},(k,x)=>!x.cable||!['wire','metal','volts','amps','need','pf','sets','ins','end'].includes(k))
const eg=[[15,'14','12'],[20,'12','10'],[60,'10','8'],[100,'8','6'],[200,'6','4'],[300,'4','2'],[400,'3','1'],[500,'2','1/0'],[600,'1','2/0'],[800,'1/0','3/0'],[1000,'2/0','4/0'],[1200,'3/0','250'],[1600,'4/0','350'],[2000,'250','400'],[2500,'350','600'],[3000,'400','600'],[4000,'500','750'],[5000,'700','1250'],[6000,'800','1250']]
add('bond','Grounding conductors','Screen equipment grounding, grounding electrode or common supply-side bonding sizes.',
 [sel('basis','Function',['Equipment ground','Electrode conductor','Main or supply bond']),sel('metal','Ground conductor',metals),['oc','Protective rating A'],['increase','Applicable area multiplier',1],sel('phaseMetal','Phase conductor',metals),dims('phaseSize','Largest phase AWG / kcmil'),['runs','Identical sets',1],dims('actual','Proposed AWG / kcmil'),['energy','Optional fault I²t A²s'],['k','Material k · A√s/mm²']],
 {oc:400,actual:'2',phaseSize:'500',energy:4e6,k:143},
 'General NEC table screens 250.122, 250.66 and 250.102(C)(1). Apply the EGC area multiplier only where required. Verify special electrodes, parallel paths, motor exceptions, conductor caps, routing, effective fault path and bonding. Large dissimilar-metal bonds require separate equivalent sizing.',
 x=>{
 check(['Equipment ground','Electrode conductor','Main or supply bond'].includes(x.basis)&&metals.includes(x.metal),'Select the grounding function and metal.')
 if(x.basis!=='Equipment ground')check(metals.includes(x.phaseMetal),'Select phase conductor metal.')
 const al=x.metal==='Al',idx=al?2:1
 let s,req,basis,thermal=0
 if(x.basis==='Equipment ground'){
  const oc=num(x.oc,'OCPD',1,6000)
  s=eg.find(q=>q[0]>=oc)[idx];req=cm(s)*num(x.increase,'multiplier',1)
  basis='250.122'
 }else{
  const phase=cm(x.phaseSize)*exact(x.runs,'sets',1,100)
  const j=(x.phaseMetal==='Al'?[105600,167800,250000,500000,900000,1750000,Infinity]:[66360,105600,167800,350000,600000,1100000,Infinity]).findIndex(a=>a>=phase)
  s=(al?['6','4','2','1/0','3/0','4/0','250']:['8','6','4','2','1/0','2/0','3/0'])[j]
  basis=x.basis==='Electrode conductor'?'250.66':'250.102(C)(1)'
  if(j===6&&basis!=='250.66'){check(x.phaseMetal===x.metal,'Large bond · verify the equivalent phase area in the bonding material.');req=.125*phase;s='12.5%'}else req=cm(s)
 }
 if(filled(x.energy)||filled(x.k))thermal=sqrt(num(x.energy,'fault energy'))/num(x.k,'material constant')
 // Use table cmil for code sizing, nominal geometry for thermal withstand.
 const min=Math.max(req,thermal/(Math.PI*.0254**2/4))
 const meets=a=>cm(a)>=req&&C.thermalArea(a)+1e-8>=thermal,candidate=sizes.find(meets)
 return result({'Table':basis,'Base':s,'Required cmil':min,'Thermal min mm²':thermal||null,'Screened size':candidate||'Outside range','Proposed':status(meets(x.actual))},[],[],['Sizes through 4/0 are AWG. Larger sizes are kcmil. Confirm installation-specific minimums.'])
 },{},(k,x)=>['oc','increase'].includes(k)?x.basis==='Equipment ground':['phaseMetal','phaseSize','runs'].includes(k)?x.basis!=='Equipment ground':true)


add('earth','Grid touch & step','Estimate grid rise, mesh and step voltage against tolerable limits for a uniform rectangular grid.',
 [['rho','Soil Ω·m'],['surface','Surface Ω·m'],['layer','Surface thickness m'],['spacing','Equal spacing m'],['nx','Mesh count X'],['ny','Mesh count Y'],['h','Burial depth m'],['dia','Conductor diameter mm'],['rods','Perimeter rod count',0],['rod','Length per rod m'],['fault','Ground fault A'],['split','Grid current share %'],['dec','Decrement factor'],['shock','Shock duration s'],sel('mass','Body mass kg',['50','70'])],
 {rho:400,surface:2500,layer:.102,spacing:7,nx:10,ny:10,h:.5,dia:10,rods:20,rod:7.5,fault:3180,split:60,dec:1,shock:.5,mass:'70'},
 'IEEE 80 simplified mesh and step screen. Uniform soil, equally spaced rectangular grid with no rods or rods at corners and perimeter. Use a separately justified split and decrement for each source case. Zero surface depth uses native soil. Do not infer safety outside the grid or at fences, transferred potentials or layered sites.',
 x=>{
 const r=num(x.rho,'soil'),hs=num(x.layer,'surface layer',0),rs=hs?num(x.surface,'surface',r):r
 check(['50','70'].includes(String(x.mass)),'Choose the body weight basis.')
 const d=num(x.spacing,'spacing',2.5,22.5),nx=exact(x.nx,'mesh count X',2,100),ny=exact(x.ny,'mesh count Y',2,100)
 const h=num(x.h,'depth',.25,2.5),dia=num(x.dia,'diameter',1,100)/1000
 const rods=exact(x.rods,'rods',0,2*(nx+ny)),len=rods?num(x.rod,'rod length'):0
 check(!rods||rods>=4,'Include all four corners in a perimeter-rod design.')
 const ig=num(x.fault,'fault')*num(x.split,'split',.001,100)/100*num(x.dec,'decrement',1)
 const t=num(x.shock,'shock duration',.03,3),cs=1-.09*(1-r/rs)/(2*hs+.09),ib=(+x.mass===50?.116:.157)/sqrt(t)
 const touch=ib*(1000+1.5*cs*rs),step=ib*(1000+6*cs*rs)
 const l=d*nx,w=d*ny,a=l*w,per=2*(l+w),lc=(nx+1)*w+(ny+1)*l,lr=rods*len
 const rg=r*(1/(lc+lr)+(1+1/(1+h*sqrt(20/a)))/sqrt(20*a))
 const n=2*lc/per*sqrt(per/(4*sqrt(a))),ki=.644+.148*n,kii=rods?1:(2*n)**(-2/n)
 const km=(Math.log(d*d/(16*h*dia)+sq(d+2*h)/(8*d*dia)-h/(4*dia))+kii/sqrt(1+h)*Math.log(8/(pi*(2*n-1))))/(2*pi)
 const ks=(.5/h+1/(d+h)+(1-.5**(n-2))/d)/pi
 const em=r*km*ki*ig/(lc+(1.55+1.22*len/Math.hypot(l,w))*lr),es=r*ks*ki*ig/(.75*lc+.85*lr)
 check(km>0,'Geometry outside simplified model.')
 return result({'Mesh and step':status(em<touch&&es<step),'Injection A':ig,'Grid Ω':rg,'Rise V':rg*ig,'Mesh V':em,'Touch limit V':touch,'Step V':es,'Step limit V':step,'Surface factor':cs,'Buried m':lc+lr},['Exposure','Calculated V','Limit V','Margin V'],[['Mesh vs touch',em,touch,touch-em],['Step',es,step,step-es]],['Screen only. Confirm resistivity measurements, transferred potentials, conductor thermal duty and field validation.'])
})
add('hrg','HRG & resistor duty','Check a neutral grounding resistor, detection and charging margin in each operating state.',
 [['volts','Nominal line V'],sel('hz','Frequency Hz',['60','50']),['vmin','Minimum voltage %'],['vmax','Maximum voltage %'],['ratio','Neutral transformer Vp/Vs',1],['r','Resistor Ω at terminals'],['tol','Resistance tolerance %'],['amps','Resistor rated A'],['ratingV','Resistor rated V'],['kw','Rated kW at duty'],sel('service','Nameplate duty',['Continuous','Timed']),['ratedS','Rated seconds'],['clear','Worst duration s'],['ctr','Neutral CT ratio'],['sense','Pickup secondary A'],['max','Allowed primary A'],['margin','Required resistive / charging ratio'],list('states','Each state · μF/phase  ·  measured charging A at nominal V')],
 {volts:480,vmin:95,vmax:105,r:55,tol:5,amps:6,ratingV:305,kw:1.8,ctr:10,sense:.15,max:6,margin:1.1,states:'6 2.1\n9 3.0'},
 'Stiff balanced system. For direct connection set ratio to 1. Enter 0 for an unavailable charging estimate, never both. The higher charging estimate governs. The measured value must represent total system charging at nominal voltage. Check neutral topology, insulation ratings, temporary overvoltage, monitoring, pickup sensitivity, alarm response, second faults and transformer duty separately.',
 x=>{
 check(['Timed','Continuous'].includes(x.service)&&[50,60].includes(+x.hz),'Verify HRG service and frequency.')
 const v=num(x.volts,'volts')/rt,lo=num(x.vmin,'low voltage',1,100)/100,hi=num(x.vmax,'high voltage',100,150)/100,N=num(x.ratio,'ratio')
 const r=num(x.r,'ohms'),tol=num(x.tol,'tolerance',0,99)/100,hz=num(x.hz,'frequency',50,60)
 const min=v*lo/(r*(1+tol)*N*N),max=v*hi/(r*(1-tol)*N*N),kw=v*hi*max/1000
 const pickup=num(x.ctr,'CT ratio')*num(x.sense,'pickup'),margin=num(x.margin,'required ratio',1)
 const timed=x.service==='Timed',t=timed?num(x.clear,'duration'):0
 const issues=[]
 if(max*N>num(x.amps,'rated A')||kw>num(x.kw,'kW rating')||v*hi/N>num(x.ratingV,'voltage rating'))issues.push('Resistor duty')
 if(max>num(x.max,'primary current limit'))issues.push('Primary A')
 if(timed&&t>num(x.ratedS,'rated duration'))issues.push('Duration')
 if(min<=pickup)issues.push('Pickup')
 const rows=lines(x.states,2,'states').map(([c,m],j)=>{
  const calc=6*pi*hz*v*c*1e-6,ic=Math.max(calc,m)
  check(ic>0,'Enter capacitance or measured charging A for every case.')
  const ratio=min/(lo*ic)
  if(ratio<margin)issues.push('Charging margin '+(j+1))
  return [j+1,calc,m||null,ic*hi,ratio,Math.hypot(max,ic*hi),status(ratio>=margin)]
 })
 return result({'Duty':issues.length?'HOLD':'Within inputs','Min primary A':min,'Max primary A':max,'Pickup primary A':pickup,'Max resistor A':max*N,'Max resistor V':v*hi/N,'Max kW':kw,'Energy kJ':timed?t*kw:null},['State','Calculated A','Measured A','Max charging A','Min ratio','Max fault A','Margin'],rows,[issues.join(' · '),'Pickup comparison assumes a bolted fault. Confirm minimum detectable fault, CT and monitor continuity in the field.'])
 },{},(k,x)=>!['clear','ratedS'].includes(k)||x.service==='Timed')

// Derived numerical fits in exponential form. kV, kA, mm, ms and J/cm². Ascending powers.
const model={"VCB":[[0.84887,0.063225,-0.011183,0.0009691,-4.15685e-05,7.1345e-07,-0.0],[[0.9060037599100695,1.035,-0.083,[1.092,0.003141,-0.000229,1.962e-06,-4.783e-09,0.0,0.0],1.4226790172161883,0.566,4.035593527044713,0.0,-1.598,0.957,null],[1.0150793665726912,1.001,-0.024,[0.9729,-0.003191,5.482e-05,8.346e-07,-4.186e-08,4.556e-10,-1.557e-12],63.08889578798557,0.165,0.8155802451086771,0.0,-1.569,0.9778,null],[1.0134329021401616,1.015,-0.011,[0.9729,-0.003191,5.482e-05,8.346e-07,-4.186e-08,4.556e-10,-1.557e-12],1681.3569609713286,0.11,-2.3020071441357044,0.0,-1.568,0.99,null]]],"VCBB":[[0.83238,0.12033,-0.0401085,0.006889,-0.0006379,3.01435e-05,-5.69e-07],[[0.9606562221149967,0.98,-0.05,[1.013,0.01187,-0.00034,2.524e-06,-5.767e-09,0.0,0.0],293.9015836671148,0.26,-0.22589971571836687,-0.06,-1.809,1.19,null],[1.0065213698521993,0.995,-0.0125,[0.9825,-0.004003,0.0001569,-3.262e-06,2.901e-08,-9.204e-11,0.0],1863.5237250129567,0.185,-1.6961256260310882,0.0,-1.742,1.09,null],[1.0347299027913548,1.01,-0.01,[0.9825,-0.004003,0.0001569,-3.262e-06,2.901e-08,-9.204e-11,0.0],1106.7561049100138,0.215,-1.3482142288200598,0.0,-1.677,1.06,null]]],"HCB":[[0.826865,0.08091,-0.016654,0.00168045,-8.2025e-05,1.5485e-06,-0.0],[[1.1348069841763029,0.988,-0.11,[0.9725,0.0091,-0.000302,2.316e-06,-5.382e-09,0.0,0.0],2975.006550010813,0.344,-0.8525528539468824,0.0,-2.03,1.036,null],[1.0023306252235047,1.003,-0.0249,[0.9881,-0.0007,-9.128e-06,-1.814e-07,4.859e-10,0.0,0.0],769.3676586683703,0.177,-0.44463148404224323,0.027,-1.723,1.055,null],[1.0202180431175358,0.999,-0.02,[0.9839,-0.001145,0.000116,-3.046e-06,2.233e-08,-5.043e-11,0.0],278.1371026123484,0.125,0.5643774218033986,0.0,-1.655,1.084,null]]],"VOA":[[0.83152,0.11792,-0.0375625,0.00621,-0.00055805,2.57715e-05,-4.7803e-07],[[1.106076079043967,1.04,-0.18,[1.092,0.003141,-0.000229,1.962e-06,-4.783e-09,0.0,0.0],1.1996012958927906,0.746,2.8152234277578683,0.0,-1.598,0.997,null],[0.9463461072162098,1.006,-0.0188,[0.9729,-0.003191,5.482e-05,8.346e-07,-4.186e-08,4.556e-10,-1.557e-12],1907.5104517327213,0.105,-4.38880317255472,0.0,-1.515,1.115,null],[1.0124439743927285,1.0102,-0.029,[0.9729,-0.003191,5.482e-05,8.346e-07,-4.186e-08,4.556e-10,-1.557e-12],638.5529656484439,0.12,-2.1470454699622983,0.0,-1.534,0.979,null]]],"HOA":[[0.826855,0.07995,-0.017062,0.00173035,-8.41e-05,1.57775e-06,-0.0],[[1.2916563994994752,1.008,-0.24,[1.1,0.002615,-0.000197,1.641e-06,-3.895e-09,0.0,0.0],741.5832744566916,0.465,-0.6029618402066999,0.0,-1.99,1.04,null],[1.0010021263088096,1.006,-0.038,[0.9981,-0.0007,-9.128e-06,-1.914e-07,7.859e-10,0.0,0.0],1037.5497408087201,0.149,-1.7535590060056387,0.0,-1.639,1.078,null],[1.002083704825978,0.999,-0.02,[0.9981,-0.0007,-9.128e-06,-1.914e-07,7.859e-10,0.0,0.0],27.557062818905486,0.177,2.3143098562875717,-0.05,-1.633,1.151,null]]]}

function poly(coeff,z){return coeff.reduceRight((a,b)=>a*z+b,0)}
function arcFit(v,B,G,ec){
 const lv=v<=.6
 const [variation,fits]=model[ec],bands=lv?fits.slice(0,1):fits
 const ref=bands.map(([a,b,c,z])=>a*B**b*G**c*poly(z,B))
 function blend([a,b,c]){
  if(lv)return a
  const high=b+(c-b)*(v-2.7)/11.6
  if(v>=2.7)return high
  const t=(v-.6)/2.1,low=a+(b-a)*t
  return low*(1-t)+high*t
 }
 const nominal=lv?1/sqrt(sq(.6/v)*(1/sq(ref[0])-(.36-v*v)/(.36*B*B))):blend(ref)
 const reduced=poly(variation,v)
 check(reduced>0&&reduced<=1&&nominal>0,'Arc current outside model.')
 return {nominal,reduced,blend,bands,ref}
}
function arcCurrent(volts,bf,gap,ec){
 const v=num(volts,'line V',208,15000)/1000,lv=v<=.6
 check(Object.hasOwn(model,ec),'Choose electrodes.')
 const r=arcFit(v,num(bf,'bolted kA',lv?.5:.2,lv?106:65),num(gap,'gap mm',lv?6.35:19.05,lv?76.2:254),ec)
 return {'Arc kA':r.nominal,'Reduced arc kA':r.nominal*r.reduced}
}
function arc(x,p){
 let volts=x.volts,bf=x.bf,boundary=''
 if(x.bus){
  const b=D.ports(p).find(q=>q.id===x.bus)
  check(b&&+b.n.phases===3,'Choose a three-phase bus.')
  const f=D.faults(p).get(x.bus)
  check(f?.total&&!f.error,f?.error||'Resolve three-phase fault duty first.')
  check(D.frequency(p,b.n)===+x.hz,'Check bus frequency.')
  volts=b.n.volts;bf=f.total
  if(f.boundaries?.length)boundary=' No reverse fault contribution from '+f.boundaries.join(', ')+'.'
  if(x.timing==='Curve'){
   const ref=x.references?.find(r=>r.study==='coord'&&r.fields.includes('tc'))
   const key=x.curveOrigin||x.tcCase||ref?.key
   const coord=key?p.powerStudies?.coord?.cases?.find(c=>c.name===key)?.inputs:ref?p.powerStudies?.coord?.inputs:null
   const device=coord?.references?.find(r=>r.side==='down'&&r.type==='circuit')
   if(device&&device.key!=='local'+x.bus){
    const path=D.route(p).all.find(q=>q.id===x.bus)?.incoming?.[0]
    check(path?.from&&!path.tie&&D.circuit(path.from.n,b.n)===device.key&&+path.from.n.volts===+b.n.volts,'Confirm the device protecting this bus. Select the bus main or incoming feeder curve, or supply verified total clearing times.')
   }
  }
 }
 const v=num(volts,'3φ voltage V',208,15000)/1000,lv=v<=.6,B=num(bf,'bolted fault kA',lv?.5:.2,lv?106:65)
 const G=num(x.gap,'gap mm',lv?6.35:19.05,lv?76.2:254),d=num(x.distance,'distance mm',305)
 const ec=x.config,open=['VOA','HOA'].includes(ec)
 check(Object.hasOwn(model,ec)&&[50,60].includes(+x.hz),'Select the electrode arrangement and frequency.')
 let cf=1,box='Open air',sizeNote=''
 if(!open){
  const w=num(x.width,'width mm',1),h=num(x.height,'height mm',1),depth=num(x.depth,'depth')
  // IEEE 1584-2018 §4.8.1 limits correction dimensions independently.
  if(w>1244.6||h>1244.6)sizeNote='Enclosure opening exceeds the test range. Correction uses '+Math.min(w,1244.6)+' × '+Math.min(h,1244.6)+' mm per IEEE 1584-2018 §4.8.1. Verify applicability.'
  check(w>4*G,'Enclosure width must exceed four gaps.')
  const shallow=w<508&&h<508&&v<.6&&depth<=203.2
  box=shallow?'Shallow':'Typical'
  const k=ec==='VCB'?(v+4)/20:(v+10)/(ec==='VCBB'?24:22)
  const eq=(z,height)=>z<508&&!shallow?20:z<=660.4||height&&ec==='VCB'?z/25.4:26+(z-660.4)*k/25.4
  const size=(eq(Math.min(w,1244.6),false)+eq(Math.min(h,1244.6),true))/2
  const arrays={VCB:[[.4325,.03441,-.000302],[.6222,-.02556,.002222]],VCBB:[[.479,.032,-.0002976],[-.2778,.1194,-.002778]],HCB:[[.6899,.01935,-.0001923],[.4778,.03722,-.0005556]]}
  cf=shallow?1/poly(arrays[ec][1],size):poly(arrays[ec][0],size)
  check(cf>0,'Enclosure correction outside model.')
 }
 const {nominal,reduced,blend,bands,ref}=arcFit(v,B,G,ec)
 check(['Manual','Curve'].includes(x.timing),'Select the clearing time basis.')
 const tt=x.timing==='Curve',saved=x.tcCase&&tt?p.powerStudies?.coord?.cases?.find(c=>c.name===x.tcCase):null
 if(x.tcCase&&tt)check(saved,'Select a current coordination case.')
 const a=tt?curve(saved?saved.inputs.down:x.tc,'maximum total clearing'):null
 const ratio=tt?num(x.portion,'clearing-device A per bus A'):1
 const currents=[nominal,nominal*reduced]
 const prelim={'3φ bolted kA':B,'Arc kA':nominal,'Reduced arc kA':currents[1],'Enclosure':box,'CF':cf}
 if(!tt&&x.bus&&(![x.basisKA,x.basisV].every(t=>['string','number'].includes(typeof t)&&Number.isFinite(+t)&&+t>0)||Math.abs(+x.basisKA-B)>Math.max(.000005,B*1e-7)||+x.basisV!==+volts))return result({...prelim,'Line V':volts,Review:'HOLD'},[],[],['Confirm the displayed fault kA and voltage in the timing inputs. Recheck both times for this operating case.'])
 if(!tt&&(!filled(x.t1)||!filled(x.t2)))return result({...prelim,Review:'HOLD'},[],[],['Enter both total clearing times for the displayed arcing currents.'])
 const rows=currents.map((current,j)=>{
  const time=tt?at(a,current*1000*ratio)*1000:num(j?x.t2:x.t1,'arc duration ms')
  const c=bands.map((z,i)=>{
   const [,,,coeff,scale,g,k,b,r,exp]=z
   const m=ref[i]*(lv||!j?1:reduced)
   const base=scale*time*G**g*Math.exp(k*m/(B*poly(coeff,B)))*B**b*(lv?current:m)**exp/cf
   return [base*d**r,(base/5.0208)**(-1/r)]
  })
  const e=blend(c.map(q=>q[0])),boundary=blend(c.map(q=>q[1]))
  check(e>0&&boundary>0,'Review inputs outside empirical fit.')
  return [j?'Reduced':'Normal',current,tt?current*ratio:null,time,e,e/4.184,boundary]
 })
 const worst=rows[0][4]>=rows[1][4]?rows[0]:rows[1]
 return result({'Max cal/cm²':worst[5],'Boundary mm':Math.max(...rows.map(r=>r[6])),'Governing energy':worst[0],...prelim},
 ['Case','Arc kA','Device kA','Total ms','J/cm²','cal/cm²','Boundary mm'],rows,
 [sizeNote,x.bus?'Linked initial fault current. Review every source contribution and operating state.'+boundary:'',tt?'Uses the downstream maximum clearing envelope. Confirm current division remains constant.':'Times entered independently. Recheck both times after any input change.', 'No time cap. Single-stage AC model only. Verify field geometry, work location, upstream device and arc duration. Do not issue labels or choose PPE from this screen.'])
}
add('flash','Arc flash','Evaluate normal and reduced arcing current, clearing time, incident energy and boundary.',
 [['op','Switch case','','op'],['bus','Faulted bus','','bus'],['volts','Line V'],['bf','3φ bolted kA'],sel('hz','Frequency Hz',['60','50']),sel('config','Electrodes',['VCB','VCBB','HCB','VOA','HOA']),['gap','Conductor gap mm'],['distance','Working distance mm'],['width','Box width mm'],['height','Box height mm'],['depth','Box depth mm'],sel('timing','Timing',['Manual','Curve']),['basisKA','Timing basis · bolted kA'],['basisV','Timing basis · V'],['t1','Normal total ms'],['t2','Reduced total ms'],['tcCase','Saved coordination inputs','','tcCase'],['portion','Device A per bus A'],list('tc','Device A and total clearing seconds')],
 {volts:480,bf:45,gap:32,distance:609.6,width:610,height:610,depth:254,t1:61.3,t2:319,portion:1,tc:'5000 .65\n26000 .315\n28500 .063\n45000 .04'},
 'IEEE 1584-2018 empirical screen, three-phase AC only. VCB vertical, VCBB vertical terminating at a barrier and HCB horizontal inside a box. VOA vertical and HOA horizontal in open air. Enter the actual gap and distance to the worker. In curve mode use one primary A and maximum total seconds pair per row or a saved downstream envelope. Include breaker interruption. Repeat for all credible fault levels and topologies. Never assume a two-second cutoff.',
 arc,{timing:'Clearing device'},(k,x)=>{
 if(['width','height','depth'].includes(k))return !['VOA','HOA'].includes(x.config)
 if(['volts','bf'].includes(k))return !x.bus
 if(k==='op')return !!x.bus
 if(['basisV','basisKA'].includes(k))return !!x.bus&&x.timing==='Manual'
 if(['t1','t2'].includes(k))return x.timing==='Manual'
 if(['portion','tcCase','tc'].includes(k))return x.timing==='Curve'&&(k!=='tc'||!x.tcCase)
 return true
})


add('duty','Fault range & equipment duty','Solve all four faults for each supplied sequence network and compare ratings on the same voltage base.',
 [['volts','Line V'],sel('hz','Frequency Hz',['60','50']),['cycles','Contact parting cycles'],['ir','Interrupting kA RMS'],['sccr','Assembly SCCR kA'],['peak','Peak withstand kA'],['short','Short-time kA RMS'],['hold','Short-time rating s'],['clear','Maximum clearing s'],['xr','Verified X/R limit'],['pickup','Primary phase pickup A'],list('networks','V % · R1 X1 R2 X2 R0 X0 Rn Xn in Ω')],
 {volts:480,cycles:3,ir:35,sccr:30,peak:70,short:30,hold:.5,clear:.25,xr:12,pickup:1600,networks:'105 .002 .012 .002 .012 .001 .009 0 0\n95 .004 .022 .004 .022 .006 .028 0 0'},
 'One Thevenin case per line. Exclude neutral impedance from Z0 if entered separately. Enter ohms referred to the faulted bus. Use verified duty limits for this voltage, frequency, X/R and device class. Peak and X/R use only the three-phase R–L equivalent. Review decrement, actual through-current, test basis and all poles separately. This is not a certification of ANSI or IEC duty.',
 (x,p)=>{
 const ir=num(x.ir,'interrupting'),sccr=num(x.sccr,'SCCR'),pk=num(x.peak,'peak'),short=num(x.short,'short time'),time=num(x.hold,'time'),clear=num(x.clear,'clearing'),xr=num(x.xr,'X/R basis'),pickup=num(x.pickup,'pickup')
 const rows=lines(x.networks,9,'network').flatMap(([pre,r1,x1,r2,x2,r0,x0,rn,xn],j)=>{
  const z=base.sequence(p,{...x,pre,r1,x1,r2,x2,r0,x0,rn,xn,rf:0,xf:0,bus:''})
  return z.rows.map((r,k)=>{
   const i=r[5],a=k?null:z.metrics['3φ R–L peak kA']
   const flags=[i>ir?'IR':'',i>sccr?'SCCR':'',i>short||clear>time?'Short-time':'',a>pk?'Peak':'',!k&&x1>xr*r1?'X/R':'',i*1000<=pickup?'Phase pickup':''].filter(Boolean)
   return [j+1,r[0],i,r[4],a,ir-i,sccr-i,flags.join(' · ')||'Screen only']
  })
 })
 return result({'Cases':rows.length/4,'Max RMS kA':Math.max(...rows.map(r=>r[2])),'Min phase duty kA':Math.min(...rows.map(r=>r[2])),'Flagged rows':rows.filter(r=>r[7]!=='Screen only').length},['Case','Fault','Largest kA','Residual kA','3φ peak','IR margin','SCCR margin','Verify'],rows,['Check ground-element sensitivity independently. Include both strongest and weakest source, temperature, tap and machine cases.'])
})
add('branch','Branch & assembly limits','Check conductor, protection and assembly ratings against the selected equipment basis.',
 [sel('application','Branch',['Motor','VFD','HVAC','Feeder / tie','Transformer','Busway']),['rated','Verified full-load or input A'],['factor','Applicable conductor multiplier'],['mca','Marked MCA or minimum A'],['required','Required design A'],['amp','Adjusted conductor / bus A'],['minTrip','Minimum device A'],['maxTrip','Code maximum A'],['marked','Manufacturer maximum A'],['trip','Applied protection A'],['system','Applied V'],['device','Applicable rated V'],['duty','Available kA'],['ir','Device IR kA'],['sccr','Assembly SCCR kA'],sel('series','Protection basis',['Fully rated','Tested series']),['parentIR','Line-side IR kA'],['parentKA','Line-side duty kA'],['pair','Listed combination kA'],['motors','Intervening motor FLA'],txt('mark','Tested combination and marking reference')],
 {rated:160,factor:1.25,mca:200,required:200,amp:230,minTrip:180,maxTrip:400,marked:300,trip:225,system:480,device:480,duty:21,ir:25,sccr:25},
 'Use verified motor FLC or drive input current, marked HVAC limits, or engineering minimum for the remaining applications. Enter the governing rules and maximums for the exact installation. For tested series combinations verify the listed pair, markings, line-side rating, device class and intervening motors. Do not use a series rating as an assembly rating. Confirm inrush, damage curves, overload protection, voltage configuration and manufacturer conditions separately.',
 x=>{
 check(['Motor','VFD','HVAC','Feeder / tie','Transformer','Busway'].includes(x.application)&&['Fully rated','Tested series'].includes(x.series),'Choose a branch application and protection basis.')
 const special=['Motor','VFD'].includes(x.application)
 const need=special?num(x.rated,'current')*num(x.factor,'multiplier',1):x.application==='HVAC'?num(x.mca,'MCA'):num(x.required,'required A')
 const cap=num(x.amp,'capacity'),trip=num(x.trip,'protection'),ir=num(x.ir,'IR'),duty=num(x.duty,'duty')
 const limits=[['Conductor or bus A',need,cap],['Device minimum A',num(x.minTrip,'minimum A'),trip],['Device maximum A',trip,Math.min(num(x.maxTrip,'code limit'),num(x.marked,'marked maximum'))],['Rated V',num(x.system,'system voltage'),num(x.device,'device voltage')],['Assembly kA',duty,num(x.sccr,'assembly')]]
 if(['Feeder / tie','Busway'].includes(x.application))limits.push(['Protection vs ampacity',trip,cap])
 if(x.series==='Tested series'){
  check(filled(x.mark),'Enter the tested pair reference.')
  limits.push(['Line-side IR kA',num(x.parentKA,'line-side duty'),num(x.parentIR,'line-side rating')],['Listed pair kA',duty,num(x.pair,'series rating')],['Motor contribution A',num(x.motors,'motor A',0),ir*10])
 }else limits.push(['Device IR kA',duty,ir])
 return result({'Limits':status(limits.every(([,a,b])=>a<=b)),'Required A':need,'Conductor margin A':cap-need},['Item','Demand','Limit','Margin','Review'],limits.map(([k,a,b])=>[k,a,b,b-a,status(a<=b)]),['User-entered limits. Verify equipment-specific protection and listing conditions.'])
 },{},(k,x)=>['rated','factor'].includes(k)?['Motor','VFD'].includes(x.application):k==='mca'?x.application==='HVAC':k==='required'?!['Motor','VFD','HVAC'].includes(x.application):['pair','motors','mark','parentIR','parentKA'].includes(k)?x.series==='Tested series':true)
add('spectrum','Harmonics & compensation','Compare transformer harmonic duty and power factor correction at the selected load.',
 [['kw','Active input kW'],['pf','Lagging displacement PF'],['target','Target displacement PF'],['volts','Line voltage V'],['demand','Maximum demand A'],['bank','Proposed capacitor kvar'],['available','Short circuit MVA'],['ratedA','Winding rated A · optional · links use secondary'],list('harmonics','Harmonic order and line RMS A')],
 {kw:300,pf:.8,target:.96,volts:480,demand:540,bank:130,available:22,harmonics:'1 451.055\n5 31\n7 22\n11 8'},
 'Balanced 3φ, sinusoidal supply voltage. Enter the complete load current spectrum, including the fundamental. Enter transformer rated amps on the measured winding for a rated-current K factor. With that field blank, K uses the measured RMS base and describes the spectrum only. TDD uses the maximum demand current. Resonance is a first-order estimate for a plain bank on an inductive system. Verify frequency response and manufacturer losses before selecting a bank or transformer.',
 x=>{
 const p=num(x.kw,'kW'),v=num(x.volts,'volts'),pf=num(x.pf,'displacement PF',.001,1),target=num(x.target,'target PF',pf,1),q=num(x.bank,'bank'),sc=num(x.available,'MVA')
 const a=lines(x.harmonics,2,'spectrum'),seen=new Set()
 let sum=0,h2=0,i1=0
 for(const [h,i] of a){exact(h,'harmonic order',1,100);check(!seen.has(h),'Repeated order.');seen.add(h);sum+=i*i;h2+=sq(h*i);if(h===1)i1=i}
 check(i1>0,'Enter the fundamental current.')
 const total=sqrt(sum),dist=Math.hypot(...a.filter(([h])=>h!==1).map(([,i])=>i)),kvar=p*Math.tan(Math.acos(pf)),need=kvar-p*Math.tan(Math.acos(target))
 const rated=filled(x.ratedA)?num(x.ratedA,'winding rated A'):null,base2=rated?sq(rated):sum
 const expected=p*1000/(rt*v*pf),match=Math.abs(expected-i1)<=.01*expected
 return result({'Input match':status(match),'Fundamental expected A':expected,'Total RMS A':total,'K factor':h2/base2,'K basis':rated?'Rated winding current':'Measured RMS only',...(rated?{'Winding load %':100*total/rated,'Harmonic loss factor':h2/sum}:{}),'THD I %':100*dist/i1,'TDD %':100*dist/num(x.demand,'demand'),'Target kvar':need,'Corrected displacement PF':p/Math.hypot(p,kvar-q),'Parallel resonance order':sqrt(1000*sc/q)},['Order','A','% fundamental','K contribution'],a.map(([h,i])=>[h,i,100*i/i1,sq(h*i)/base2]),[!rated?'Enter rated winding amps before comparing K with a transformer rating.':total>rated?'Winding RMS current exceeds rating.':'',!match?'Fundamental differs from the kW and PF basis by over 1%.':'',q>kvar?'Bank produces leading PF.':'','Check partial loading, switching, detuning and PCC measurements.'])
})
add('stages','Load pickup & transfers','Follow running demand and short starting steps across an ordered transfer or restart sequence.',
 [['rated','Usable bank kVA'],['engine','Usable bank kW'],['step','Total transient capacity kVA'],['line','Bus V'],['path','Path or ATS A'],['bypass','Alternate path A'],list('steps','Each step · change kW · change kvar · inrush kVA · start PF')],
 {rated:1000,engine:800,step:1350,line:480,path:1200,bypass:1000,steps:'250 140 0 1\n220 130 980 .3\n180 75 0 1'},
 'Enter preload first. For starting steps the incoming inrush replaces the new load during starting. Signed changes permit shedding. Enter site-derated capacity and the transient limit at the allowed dip. This is a vector load sequence, excluding motor dynamics, regulation and automatic switching logic.',
 x=>{
 const rated=num(x.rated,'bank kVA'),power=num(x.engine,'bank kW'),step=num(x.step,'transient capacity'),v=num(x.line,'V'),amp=num(x.path,'path A'),alt=num(x.bypass,'alternate A')
 check(power<=rated,'Usable bank kW cannot exceed usable bank kVA.')
 let P=0,Q=0
 const rows=lines(x.steps,4,'steps',-1e9).map(([p,q,s,f],j)=>{
  num(s,'start',0);num(f,'start PF',0,1)
  const transient=s?Math.hypot(P+s*f,Q+s*sqrt(1-f*f)):null
  P+=p;Q+=q;check(P>=0,'Net kW below zero.')
  const kva=Math.hypot(P,Q),i=kva*1000/(rt*v)
  return [j+1,P,Q,kva,i,transient,[P>power?'Engine':'',kva>rated?'Bank':'',i>amp?'Normal':'',i>alt?'Alternate':'',transient>step?'Starting':''].filter(Boolean).join(' · ')||'Within inputs']
 })
 const starts=rows.map(a=>a[5]).filter(s=>s!==null)
 return result({'Peak kVA':Math.max(...rows.map(a=>a[3])),'Peak kW':Math.max(...rows.map(a=>a[1])),'Peak A':Math.max(...rows.map(a=>a[4])),'Peak start kVA':starts.length?Math.max(...starts):'Not evaluated','Flagged':rows.filter(a=>a[6]!=='Within inputs').length},['Stage','kW','kvar','kVA','A','Start kVA','Review'],rows,['Transient checks use total starting kVA, including preload, only on rows with inrush. Path currents are steady-state. Check transfer withstand and closing ratings, synchronization, frequency and recovery records.'])
})
add('battery','UPS & battery duty','Check DC discharge demand, UPS loading and recharge headroom over a duty cycle.',
 [['kw','UPS usable kW'],['kva','UPS usable kVA'],['eff','Inverter efficiency %'],['dc','Minimum bus V'],['age','Aging multiplier'],['temp','Temperature multiplier'],['reserve','Design reserve %'],['charge','Charger A'],['standing','Ongoing DC A'],['hours','Recharge hours'],['returnFactor','Charge return multiplier'],['capacity','Available battery Ah at duty'],list('dutyCycle','Minutes · UPS kW · PF · additional DC A')],
 {kw:160,kva:200,eff:94,dc:220,age:1.25,temp:1.1,reserve:10,charge:45,standing:10,hours:10,returnFactor:1.15,capacity:240,dutyCycle:'5 120 .9 5\n10 85 .85 2'},
 'Use minimum DC voltage and separately verified battery capacity at the actual rate and end voltage. DC A includes all direct loads during each discharge interval. Recharge uses unadjusted discharged Ah and the return multiplier. Confirm actual cell curves, float and equalize voltages, aging, cable losses, bypass and redundancy.',
 x=>{
 const v=num(x.dc,'minimum DC'),eta=num(x.eff,'efficiency',1,100)/100,p=num(x.kw,'kW'),s=num(x.kva,'kVA')
 check(p<=s,'Usable UPS kW cannot exceed usable UPS kVA.')
 let ah=0
 const rows=lines(x.dutyCycle,4,'duty').map(([t,w,f,a])=>{
  const kva=w/num(f,'PF',.001,1),i=w*1000/(eta*v)+a
  ah+=i*num(t,'minutes')/60
  return [t,w,kva,i,ah,status(w<=p&&kva<=s)]
 })
 const required=ah*num(x.age,'age',1)*num(x.temp,'temperature',1)*(1+num(x.reserve,'reserve',0)/100)
 const charger=num(x.standing,'steady DC A',0)+ah*num(x.returnFactor,'charge return',1)/num(x.hours,'recharge hours')
 return result({'Review':status(charger<=num(x.charge,'charger')&&required<=num(x.capacity,'capacity')&&rows.every(r=>r[5]!=='HOLD')),'Raw Ah':ah,'Adjusted Ah':required,'Minimum charger A':charger,'Max DC A':Math.max(...rows.map(r=>r[3]))},['min','kW','kVA','DC A','Ah cumulative','Review'],rows,['Energy budget only. Confirm against the manufacturer discharge tables.'])
})


add('window','Protection operating window','Check a breaker, relay or fuse against an inrush or starting envelope and a damage limit on one current base.',
 [list('fast','Earliest operation · A and s'),list('slow','Latest total clearing · A and s'),list('ride','Inrush / starting limit · A and s'),list('damage','Equipment withstand · A and s'),['margin','Required additive margin s',0]],
 {fast:'100 20\n500 2\n2500 .1\n20000 .02',slow:'100 40\n500 5\n2500 .2\n20000 .06',ride:'200 4\n500 1\n1300 .1',damage:'500 9\n2500 .5\n20000 .12'},
 'All envelopes must be on the same primary RMS ampere base. Enter one A and seconds pair per row. Use a single row at the same current in all four tables for a point check, or two or more rows per curve for log–log interpolation. Starting must end before earliest operation. Latest total clearing must precede the withstand limit. Verify damage limits and inrush envelopes. Dynamic simulation and instantaneous energy selectivity remain separate.',
 x=>{
 const sets=[x.fast,x.slow,x.ride,x.damage]
 if(sets.some(v=>!String(v).trim().includes('\n'))){
  const points=sets.map(v=>lines(v,2,'point check',1e-12))
  check(points.every(a=>a.length===1&&a[0][0]===points[0][0][0]),'Use one matching current in all four tables, or at least two points per curve.')
  const i=points[0][0][0],[operate,clear,start,limit]=points.map(v=>v[0][1]),margin=num(x.margin,'margin',0)
  check(operate<=clear,'Earliest operation exceeds latest clearing.')
  const rows=[['Start',i,start,operate],['Damage',i,clear,limit]].map(row=>{
   const d=row[3]-row[2]
   return [...row,d,status(d>0&&d+1e-12>=margin)]
  })
  return result({'Review':rows.every(q=>q[5]==='Within inputs')?'Point only':'HOLD','Ride-through margin s':rows[0][4],'Damage margin s':rows[1][4]},['Check','A','Earlier s','Later s','Margin s','Review'],rows,['Only the supplied current was checked. Include interruption time in total clearing. Check the full operating range separately.'])
 }
 const f=curve(x.fast,'operate'),s=curve(x.slow,'clear'),a=curve(x.ride,'start'),d=curve(x.damage,'damage')
 const cross=(u,v,lo,hi,margin)=>math.coord({}, {down:u,up:v,lo,hi,margin,scale:1})
 check(f[0][0]===s[0][0]&&f.at(-1)[0]===s.at(-1)[0],'Match the device curves’ first and last currents.')
 const order=cross(x.fast,x.slow,f[0][0],f.at(-1)[0],0)
 check(order.metrics['Minimum interval s']>=-1e-10,'Earliest operation exceeds latest clearing.')
 const pairs=[cross(x.ride,x.fast,a[0][0],a.at(-1)[0],x.margin),cross(x.slow,x.damage,d[0][0],d.at(-1)[0],x.margin)]
 return result({'Review':status(pairs.every(z=>z.metrics['Interval review']==='Within inputs')),'Ride-through margin s':pairs[0].metrics['Minimum interval s'],'Damage margin s':pairs[1].metrics['Minimum interval s']},['Check','A','Earlier s','Later s','Margin s','Review'],pairs.flatMap((z,j)=>z.rows.map(([i,,t,u,m,b])=>[j?'Damage':'Start',i,t,u,m,b])),['Comparison covers only the supplied starting and damage domains.'])
})
add('supports','Tray support & raceway fill','Check compartment widths, support loading or ordinary conduit fill.',
 [sel('application','Application',['Tray','Conduit']),['idmm','Actual inside Ø mm'],['width','Usable tray width mm'],['barrier','Divider thickness mm'],['span','Actual span m'],['maxspan','Rated span m'],['limit','Cable load kg/m at span'],['dead','Tray plus added loads kg/m'],['point','Support rating kN'],['reserve','Reserve % of allowance',0],list('groups','Each group · quantity, OD mm, kg/m each, clear gap mm, compartment mm')],
 {width:600,barrier:5,span:3,maxspan:3,limit:60,dead:14,point:2,reserve:10,idmm:140,groups:'5 28 2 15 300\n8 20 1.1 8 280'},
 'Tray assumes one rectangular compartment per group and one layer. Gap is between adjacent cables only. Enter an approved cable load for the span, and an interior support with one full tributary span, static distributed loading. Conduit uses the ordinary NEC Chapter 9 count screen for circular conductors or cables. Include grounds and use 0 for both trailing inputs in conduit. Check count rules and actual products. No special nipple relief.',
 x=>{
 check(['Tray','Conduit'].includes(x.application),'Choose a support or conduit application.')
 const tray=x.application==='Tray',f=1-num(x.reserve,'reserve',0,99)/100
 const a=lines(x.groups,5,'group'),rows=[]
 let w=0,mass=0,area=0,n=0,largest=[]
 for(const [q,d,m,g,w0] of a){
  exact(q,'count',1,5000);num(d,'diameter');n+=q;mass+=q*m;area+=q*pi*sq(d)/4
  largest.push(d);if(q>1)largest.push(d)
  if(tray){
   w+=num(w0,'compartment width');const s=q*d+(q-1)*g
   rows.push([rows.length+1,s,w0*f,q*m,status(s<=w0*f)])
  }
 }
 if(!tray){
  const id=num(x.idmm,'conduit ID'),fill=n===1?53:n===2?31:40,used=400*area/(pi*id*id)
  const pair=largest.sort((a,b)=>b-a).slice(0,2).reduce((a,b)=>a+b,0)
  return result({Review:status(used<=fill*f&&pair<=id),'Count':n,'Limit %':fill,'Actual %':used,'Minimum ID mm':Math.max(pair,sqrt(400*area/(pi*fill*f)))},[],[],['Ordinary fill screen. Verify packing, jamming, pulling tension, bends and derating.'])
 }
 const width=num(x.width,'tray width'),span=num(x.span,'span'),kg=num(x.dead,'dead load',0)+mass,reaction=kg*span*.00980665
 w+=(a.length-1)*num(x.barrier,'divider',0)
 const valid=span<=num(x.maxspan,'rated span')&&mass<=num(x.limit,'allowable payload')*f&&reaction<=num(x.point,'support kN')&&width>=w&&rows.every(r=>r.at(-1)==='Within inputs')
 return result({Review:status(valid),'Support kN':reaction,'Payload kg/m':mass,'Occupied width mm':w,'Unused width mm':width-w},['Group','Required mm','Budget mm','kg/m','Spacing'],rows,['Check cover loads, fittings, support geometry, environmental loads and compartment fill under the applicable tray rules.'])
 },{},(k,x)=>k==='idmm'?x.application==='Conduit':!['width','barrier','span','maxspan','limit','dead','point'].includes(k)||x.application==='Tray')
// Balanced constant-PQ nodal study. Each voltage source has a finite positive-sequence impedance.
add('mesh','Parallel sources & loops','Link the connected network or enter one common voltage base manually.',
 [['volts','Nominal line V'],['low','Low alert %',95],['high','High alert %',105],list('sources','Sources · bus, V %, angle °, R mΩ, X mΩ, rating A'),list('branches','Lines · from bus, to bus, R mΩ, X mΩ, rating A'),list('demands','Loads · bus, kW, kvar')],
 {volts:480,low:95,high:105,sources:'1 100 0 3 14 1200\n2 100 0 5 16 1200',branches:'1 3 2 3 700\n2 3 3 4 700\n1 2 2 2 900',demands:'3 480 230\n2 120 45'},
 'Project import refers impedances to the lowest voltage at nominal ratios. Manual rows use one voltage level. Number buses consecutively from 1. Use signed kvar or a lagging or leading displacement power factor for consuming loads. Use kvar for export. Blank current ratings skip only the utilization check. The editable 95% and 105% alerts are study assumptions. Enter 0 for both source R and X only for a fixed ideal voltage bus. Leave unknown values blank. Enter positive-sequence impedance per phase and lump source impedance behind each fixed internal voltage. Enter a zero load for an unloaded case. Omit the branch list for parallel sources on one bus. No AVR, droop, transient stability or synchronism check. Verify phasing and switching feasibility separately.',
 x=>{
 const V=num(x.volts,'volts')/rt,low=num(x.low,'low',10,100),high=num(x.high,'high',100,150)
 // A dash explicitly omits the rating. Never use a placeholder ampacity.
 const parse=(raw,n,label)=>String(raw??'').trim().split(/\r?\n/).map((r,j)=>{
  const a=r.trim().split(/\s+/),name=label+' '+(j+1)
  check(j<300&&a.length===n,'Complete '+name+'.')
  const tail=a.pop(),values=a.map((v,h)=>num(v,name+' '+(label==='load'?['bus','kW']:label==='source'?['bus','voltage %','angle','R','X']:['from bus','to bus','R','X'])[h],-1e8))
  if(label!=='load')return [...values,tail==='-'?null:num(tail,name+' rating')]
  if(!/^[LC]/.test(tail))return [...values,num(tail,name+' kvar',-1e8)]
  const pf=num(tail.slice(1),name+' PF',1e-8,1)
  check(values[1]>0,'Enter positive kW for '+name+' or use signed kvar.')
  const q=values[1]*Math.sqrt((1-pf)*(1+pf))/pf
  return [...values,num(tail[0]==='C'?-q:q,name+' calculated kvar',-1e8)]
 })
 const src=parse(x.sources,6,'source'),branches=filled(x.branches)?parse(x.branches,5,'line'):[],loads=parse(x.demands,3,'load')
 const index=i=>exact(i,'bus',1,40)-1
 const n=Math.max(...src.map(a=>index(a[0])),...branches.flatMap(a=>[index(a[0]),index(a[1])]),...loads.map(a=>index(a[0])))+1
 const zero=()=>[0,0],vec=()=>Array.from({length:n},zero),Y=Array.from({length:n},vec),rhs=vec(),S=vec()
 const sum=([a,b],[c,d],k=1)=>[a+k*c,b+k*d],mul=([a,b],[c,d])=>[a*c-b*d,b*c+a*d],mag=([a,b])=>Math.hypot(a,b)
 const inv=([a,b])=>{const k=a*a+b*b;check(k>1e-18,'Isolated bus or invalid impedance.');return [a/k,-b/k]}
 const lineset=[],ideal=new Map()
 function link(i,j,r,z,cap,e){
  const a=index(i),b=e?null:index(j),y=inv([num(r,'R',0)/1000,num(z,'X',0)/1000])
  check(a!==b,'Choose two different buses for the line at bus '+i+'.')
  Y[a][a]=sum(Y[a][a],y)
  if(e)rhs[a]=sum(rhs[a],mul(e,y))
  else{Y[b][b]=sum(Y[b][b],y);Y[a][b]=sum(Y[a][b],y,-1);Y[b][a]=sum(Y[b][a],y,-1)}
  lineset.push({a,b,e,y,cap,r})
 }
 src.forEach(([i,v,t,r,z,c])=>{const u=V*num(v,'source %',50,150)/100,deg=num(t,'angle',-180,180)*pi/180;const e=[u*Math.cos(deg),u*Math.sin(deg)]
  if(r===0&&z===0){
   const a=index(i)
   check(!ideal.has(a),'Use a single ideal voltage source per bus.')
   ideal.set(a,{a,e,cap:c})
  }else link(i,0,r,z,c,e)
 })
 branches.forEach(q=>link(...q))
 loads.forEach(([i,P,Q])=>{S[index(i)]=sum(S[index(i)],[P*1000/3,Q*1000/3])})
 const live=new Set(src.map(r=>r[0]))
 for(let j=0;j<n;j++)for(const [a,b] of branches)if(live.has(a)||live.has(b)){live.add(a);live.add(b)}
 for(let j=1;j<=n;j++)check(live.has(j),'Bus '+j+' has no path to a source. Connect it or number buses consecutively from 1.')
 // Fixed voltage boundary. Retain its original current balance for the source current.
 for(const [a,d] of ideal){
  d.row=Y[a];d.rhs=rhs[a];d.load=S[a]
  Y[a]=vec();Y[a][a]=[1,0];rhs[a]=d.e;S[a]=zero()
 }
 // Solve with a pivoted inverse, then check residuals against the original circuit.
 const M=Y.map((row,i)=>row.concat(vec().map((_,j)=>[+(j===i),0])))
 for(let i=0;i<n;i++){
  let b=i
  for(let j=i+1;j<n;j++)if(mag(M[j][i])>mag(M[b][i]))b=j
  ;[M[i],M[b]]=[M[b],M[i]]
  check(mag(M[i][i])>1e-9,'Verify bus numbering and source connectivity.')
  const t=inv(M[i][i]);M[i]=M[i].map(z=>mul(z,t))
  for(let j=0;j<n;j++)if(j!==i){const k=M[j][i];M[j]=M[j].map((z,l)=>sum(z,mul(k,M[i][l]),-1))}
 }
 const dot=(row,v)=>row.reduce((a,z,j)=>sum(a,mul(z,v[j])),zero())
 let u=vec().map(()=>[V,0]),iterations=0
 function injection(i){const [a,b]=mul(S[i],inv(u[i]));return sum(rhs[i],[a,-b],-1)}
 for(;iterations<100;iterations++){
  const J=rhs.map((_,i)=>injection(i)),next=M.map(q=>dot(q.slice(n),J))
  const delta=Math.max(...next.map((z,i)=>mag(sum(z,u[i],-1))))
  u=next
  if(delta<1e-10*V)break
 }
 const err=Math.max(...Y.map((r,i)=>mag(sum(dot(r,u),injection(i),-1))))
 check(iterations<100&&err<.0001,'No converged solution. Check loading, sources and impedances.')
 const rows=u.map(([a,b],j)=>{
  const v=Math.hypot(a,b)*100/V
  const meta=x.networkBase?.[j]
  return ['Bus '+(j+1)+(meta?' · '+meta.label+(meta.input?' input':'')+' · '+meta.v+' V':''),v,Math.atan2(b,a)*180/pi,null,null,null,status(v>=low&&v<=high)]
 })
 let loss=0
 for(const {a,b,e,y,cap,r} of lineset){
  const cur=mag(mul(sum(e||u[a],e?u[a]:u[b],-1),y)),kw=3*cur*cur*r/1e6
  loss+=kw
  const amps=x.networkBase?cur*x.volts/x.networkBase[a].v:cur
  rows.push([e?'Source → '+(a+1):(a+1)+' → '+(b+1),null,null,amps,cap==null?null:100*amps/cap,kw,cap==null?'Rating missing':status(amps<=cap)])
 }
 for(const {a,row,rhs:infeed,load,cap} of ideal.values()){
  const [re,im]=mul(load,inv(u[a]))
  const amps=mag(sum(sum(dot(row,u),infeed,-1),[re,-im]))*(x.networkBase?x.volts/x.networkBase[a].v:1)
  rows.push(['Ideal source → '+(a+1),null,null,amps,cap==null?null:100*amps/cap,0,cap==null?'Rating missing':status(amps<=cap)])
 }
 const missing=lineset.filter(l=>l.cap==null).length+[...ideal.values()].filter(d=>d.cap==null).length
 return result({...(missing?{'Ratings unchecked':missing}:{}),'Flags':rows.filter(r=>r.at(-1)==='HOLD').length,'Loss kW incl. sources':loss,'Residual A':err,'Iterations':iterations+1},['Item','V %','Angle °','A','Utilization %','Loss kW','Review'],rows,[ideal.size?'Fixed ideal voltage at bus '+[...ideal.keys()].map(a=>a+1).join(', ')+'. Source impedance and internal losses excluded there.':'',missing?'Voltage and current only where ratings are blank. Add amp ratings to check utilization.':'',x.networkBase?'Nominal ratios, local phase references, sending-side amps. Fixed internal voltages at 100%. Normal converter input demand only. No bypass, harmonics or converter output solution.':'Independent network. Project switch cases and fault duty remain separate.'])
})

return {forms,math,show,sections,arcCurrent}
}
if(typeof module!=='undefined')module.exports=advancedStudies
