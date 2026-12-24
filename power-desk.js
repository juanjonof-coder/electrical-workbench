// Shared by project workspaces and the independent calculator directory.
const PowerDesk=(()=>{
'use strict'
const D=Design,A=BifilarStudies
const season=['season','Operating load','installed','season'], bus=['bus','Use bus demand','','bus']
const growth=[['growth','Growth %',0],['spare','Added spare %',0]]
const pf=['pf','Power factor'],volts=['volts','Line voltage V']
const shaft=[['load','Use motor load','','load'],['shaft','Shaft kW'],volts,pf,['eff','Efficiency %']]
const forms={
 assets:['Equipment register','Review the data source and ratings for each equipment and load record.',[
 ['filter','Filter by tag, class or manufacturer','','text']],
 {},'Checks tag uniqueness, voltage, phases, selected rating relationships and manufacturer data. Review each data sheet and the project specification.'],
 security:['Network contingencies','Compare switch cases and remove each selected path in turn.',[
 season,['outages','Single outages','Sources',['Sources','All paths']]],
 {outages:'All paths'},'Compares live load with the active radial topology. Source outage opens all sections of one incoming equipment record. Ties stay in their entered state. No automatic transfer, paralleling, voltage or transient check.'],
 demand:['Load management','Compare coincident seasonal demand by supply or for the whole network.',[
 bus,...growth,['factorC','Continuous %'],['factorI','Intermittent %'],['factorS','Standby %'],['factorWR','WR %']],{growth:15,spare:10},'Blank service factors use the project settings. Enter study percentages to test a different service mix without changing individual loads. Adds active and reactive power separately. Service factors, duty and seasonal utilization follow the load list. Peak cases take running loads at full duty. Planning kVA = largest seasonal kVA × (1 + growth) × (1 + spare).'],
 transformer:['Transformer sizing','Enter demand, your loading limit and site availability to find the minimum kVA. Add available ratings to compare units.',[
 bus,['serviceCase','Use service factors from','','serviceCase'],['loadBasis','Demand input','kVA',['kVA','kW + PF','A + V']],['runningKw','Running kW'],['runningA','Running A'],['runningV','Load voltage V'],['kva','Running kVA'],pf,...growth,['limit','Loading limit %'],['cool','Site availability %'],['ratings','Available kVA · optional','','text'],
 ['rated','Studied unit kVA'],['ph','Phases',3,['3','1']],['hv','Primary V'],['lv','Secondary V'],['feed','Actual supply V'],['tap','Primary tap %',0],['z','Impedance %'],['xr','X/R'],['core','Core loss kW'],['cu','Rated copper kW']],
 {kva:860,pf:.9,growth:10,spare:15,limit:80,cool:100,ratings:'750 1000 1250 1500 2000',rated:1500,hv:13800,lv:480,feed:13800,tap:0,z:5.75,xr:8,core:2,cu:10.696},
 'Use electrical input kW ÷ PF or RMS amps × load voltage × phase multiplier ÷ 1,000. Enter line-to-line V for three phases. Required kVA = planning kVA ÷ (loading fraction × availability). Linked studies use seasonal peak PF. Regulation uses a first-order lagging load approximation and the primary turns tap. Loss = fixed + rated copper × load fraction². Infinite bus assumes nominal voltage and no upstream impedance. Confirm cooling, vector group, harmonics, inrush and protection.'],
 generator:['Generator sizing','Check bank capacity or compare a single unit with a published starting or load-step test.',[
 ['genMode','Calculation','Sizing',['Sizing','Measured steps']],['genLimits','Diesel comparison','G3-like',['G1-like','G2-like','G3-like']],
 ['genGap','Maximum sample gap s'],['genDwell','Settled record required s'],['genSteps','Load changes','','lines'],['genRecord','Measurements','','lines'],
 ['genTest','Manufacturer test','Manual',['Manual','Generac SD300','Generac SD350','Cummins 125DGDK','Cummins 600DFGB']],
 ['testEvent','Prototype event','Motor start',['Motor start','Full load on','Full load off']],
 ['dipCap','Motor start dip ceiling %'],['testDip','Optional voltage excursion limit %'],['testHz','Optional frequency excursion limit Hz'],['testSec','Optional recovery limit s'],
 bus,season,['exclude','New load to remove from preload','','exclude'],['pre','Existing kW'],['prepf','Existing PF'],['step','Added running kW'],['pf','Added load PF'],['start','Step starting kVA'],['startpf','Starting PF'],['units','Units online'],['rating','Unit kVA'],['engine','Unit kW'],['der','Site rating %'],['limit','Running target %'],['maxStep','Step limit kW/unit'],['maxStart','Start limit kVA/unit'],['hz','Rated Hz'],['vband','Recovery ±V %'],['fband','Recovery ±Hz'],['trace','Optional test or vendor trace · seconds from step, voltage %, frequency Hz','','lines']],
 {pre:580,prepf:.87,step:160,pf:.91,start:980,startpf:.3,units:3,rating:625,engine:500,der:92,limit:85,maxStep:180,maxStart:420,hz:60,vband:5,fband:1,trace:'0 100 60\n0.12 81 58\n0.6 94 57.8\n1 98 59.3\n2 100 59.9\n3 100 60'},
 'Identical units with equal load sharing. Steady count uses the larger of the kW and kVA ratios, rounded up. Starting count assumes identical additive step ratings at the studied preload. Starting kVA uses vector addition. Enter manufacturer step limits for the actual site, preload and permitted dip. No dynamic engine, AVR or synchronization model.'],
 motor:['Motor performance','For mechanical sizing, enter process power, site availability and candidate ratings. Starting and acceleration use the studied motor data.',[
 ...shaft,['required','Process shaft kW'],['der','Site availability %'],['ratings','Optional sizing group · candidate kW','','text'],['hz','Frequency Hz'],['poles','Poles'],['rpm','Rated rpm'],['j','Total referred kg·m²'],['stallTime','Hot stall time s'],['lra','Full-voltage LRA A'],['method','Starting method','Direct',['Direct','Reduced voltage','Star / delta']],['startV','Start voltage %'],
 ['curve','One point per line · speed % of rated rpm, full-voltage motor torque %, load torque % of rated torque','','lines']],
 {shaft:110,required:96,der:95,ratings:'75 90 110 132 160',stallTime:15,volts:460,pf:.87,eff:95,hz:60,poles:4,rpm:1780,j:9,lra:920,method:'Direct',startV:80,curve:'0 145 15\n30 125 25\n60 160 45\n85 220 70\n98 125 92'},
 'Three-phase induction motor. T = P / ω. Time integrates J dω / (motor torque − load torque) with linear net torque between points. Starting torque scales with voltage² or one-third in star. Locked-rotor current is an input. Confirm torque curves, hot stall time and starter transitions.'],
 drive:['VFD selection','Check motor duty and leads, or calculate AC power returned during braking.',[
 ['driveMode','Operation','Motoring',['Motoring','Regeneration','DC link']],
 ['dcMF','Effective capacitance mF'],['dcStart','Initial DC V'],['dcMax','DC ceiling V'],['dcSteps','DC intervals','','lines'],['regenModel','ABB ACS880-11 · 480 V','',['',...Object.keys(D.regenProfiles)]],
 ['brakeDuty','Current rating','Heavy',['Heavy','Light']],['brakeDer','Available motor current %',100],
 ['brakeBasis','Power measured at','AC return',['AC return','Shaft']],['brakeKW','Braking power kW · positive'],
 ['genEff','Generating motor efficiency %'],['backEff','Reverse drive efficiency %'],
 ['brakeA','Motor-side braking RMS A'],['brakeSec','Braking duration s'],['returnPF','AC return true PF · magnitude'],['brakeQ','Reactive kvar · + absorbs',0],['sinkKW','Confirmed AC absorption kW'],
 ...shaft,['fla','Motor nameplate A'],['supply','Drive supply V'],['maxV','Max output V'],['deff','Drive efficiency %'],['truepf','Input true PF'],['input','Drive input A'],['output','Continuous output A'],['der','Output available %'],['overload','Peak output %'],['seconds','Max overload s'],['period','Window s'],['length','Motor lead m'],['allowed','Approved limit m'],['reactor','Reactor selection','','text'],['filter','Filter selection','','text'],['choke','Optional line reactor %'],['hz','Line Hz for reactor'],['spectrum','Optional input spectrum · order, % of fundamental current','','lines'],['cycle','Repeating cycle · seconds, current % of motor nameplate A','','lines']],
 {shaft:110,volts:460,pf:.87,eff:95,fla:168,supply:480,maxV:460,deff:97,truepf:.96,input:180,output:200,der:95,overload:150,seconds:60,period:600,length:80,allowed:100,filter:'dV/dt',reactor:'3%',choke:3,hz:60,spectrum:'5 21\n7 13\n11 5\n13 4',cycle:'30 145\n300 95\n240 60\n30 130'},
 'Regeneration uses the ABB ACS880-11 480 V UL table. Enter either measured AC return power or shaft power × generating motor efficiency × reverse drive efficiency. Verify current derating and the supply’s ability to absorb that return. For motoring, balanced input kW uses shaft rating and both efficiencies. RMS duty = √(Σ I²t / Σ t). Peak and duration use the derated drive output. The sliding window repeats across the cycle boundary. Minimum output considers motor current, RMS, peak and duration at the entered overload ratio and derating. THDi uses the entered harmonic orders with sinusoidal voltage. Reactor impedance uses rated input amps. Use the actual manufacturer envelope, cable and filter combination.'],
 cable:['Cable thermal duty','Recheck a project cable or compare sizes against running, starting and fault duty.',[
 ['cable','Project run','','cable'],volts,['amps','Run A'],pf,['mult','Required A factor'],['feet','Total length ft'],['family','Cable','TC · All',['TC · Std','TC · All','1C Cu','1C Al']],['route','Path','Tray',['Tray','Tray spaced','Raceway','PVC','Steel','Al']],['traySize','1C trial AWG / kcmil','Auto',['Auto',...CableSheet.airRows.map(r=>r[0])]],['trayR','Trial R Ω/kft'],['trayX','Trial X Ω/kft'],['sets','Parallel sets',1],['air','Ambient °C'],['base','Insulation °C',90,['90','75']],['fromT','Source °C',75,['75','60']],['toT','Load °C',75,['75','60']],['cover','Tray cover','Open',['Open','Vented','Solid']],['solid','Solid cover ft',0],['vd','Run VD limit %'],['der','Additional factor %',100],['start','Start A · 0 to omit'],['startpf','Starting PF'],['max','Start VD limit %'],['energy','Duty basis','Fault current',['Fault current','Let-through I²t']],['i2t','Let-through A²s'],['ka','Fault kA per conductor'],['time','Clearing time s'],['k','k · A√s/mm²'],['peEnergy','Optional PE I²t A²s'],['peK','PE k · A√s/mm²'],['peArea','Installed PE mm²']],
 {volts:480,amps:126,pf:.88,mult:1.25,feet:310,air:40,vd:3,start:760,startpf:.35,max:10,ka:18,time:.25,k:143,i2t:81000000,peEnergy:9600000,peK:143,peArea:35},
 'Three-phase 60 Hz up to 600 V. Uses the project cable tables. In single-core tray, select a fixed trial and enter the actual AC resistance and reactance per conductor for verified geometry. Automatic trials use estimated nonmagnetic conduit values. Ampacity is limited by both terminals, adjusted insulation and cover ceiling. Voltage drop uses √3 I L (R cos φ + X sin φ). Adiabatic minimum S = I√t / k for 0.1–5 s. Enter a verified k for conductor and temperatures. Use manufacturer let-through I²t for current-limiting devices. Protective earth (PE) values are an optional thermal check. Verify code minimums separately.'],
 raceway:['Tray & conduit','Compare actual inside dimensions with the cable bundle and entered fill limits.',[
 ['kind','Path','Tray',['Tray','Conduit']],['fill','Allowable fill %'],['reserve','Hold back % of allowance',0],['depth','Usable depth mm'],['gap','Within group mm'],['between','Between groups mm'],['barrier','Divider per gap mm',0],['mass','Allowable kg/m'],['sizes','Available inside widths or diameters in mm','','text'],['bundle','One group per line · quantity, cable OD mm, mass per cable kg/m','','lines']],
 {kind:'Tray',fill:35,reserve:15,depth:100,gap:8,between:25,barrier:2,mass:55,sizes:'150 300 450 600 900',bundle:'5 36 4.8\n6 22 1.7'},
 'Physical screen only. Leave between-group spacing empty to use within-group spacing. Σ nπD²/4 is compared with usable area × entered fill × (1 − holdback). Use verified permitted areas, actual tray type and support span, conductor configuration and segregation rules.'],
 ground:['Grounding & HRG','Study neutral grounding or estimate uniform-soil grid resistance.',[
 ['mode','Method','Resistance',['Resistance','Ungrounded','Solid','Grid']],volts,['hz','Frequency Hz'],['cap','Phase to earth µF'],['target','Resistive current A'],['ratio','Primary / secondary V',1],['time','Fault duration s'],['resistors','Trial resistors (Ω) · optional','','text'],['rsum','Σ sequence R Ω'],['xsum','Σ sequence X Ω'],['rho','Soil Ω·m'],['area','Grid area m²'],['depth','Burial depth m'],['length','Total buried m'],['grid','Grid injection A']],
 {volts:4160,hz:60,cap:1.6,target:5,ratio:1,time:10,resistors:'400 480 600 800',rsum:.15,xsum:.72,rho:110,area:2000,depth:.6,length:900,grid:1200},
 'I charging = 3ωC Vphase. Primary R = Vphase / I. Secondary R = primary R / turns ratio². Use 1 for direct grounding. Grid uses the Sverak uniform-soil estimate. GPR = grid current × estimated grid resistance. No personnel safety conclusion.'],
 flow:['Load flow','Solve the active radial network and check voltage, losses and loading.',[
 season,['driveCase','Drive state','Motoring',['Motoring','Linked braking','Saved braking']],['brakeCases','Braking cases',[]],['groupSink','Combined AC absorption kW'],['slack','Source voltage %',100],['low','Low alert %',95],['high','High alert %',105],['sources','Optional source overrides · one exact bus label, voltage % per line','','lines']],{},
 'Backward/forward sweep on a 1 MVA base. Regulated sources, balanced constant-PQ loads, series impedances and ideal ratios. Primary turns multiplier = 1 + tap %. No shunts, meshed operation, phase shifts, PV buses, phase imbalance or controls. Angles are relative to each root. Alert limits are editable study assumptions.'],
 sequence:['Sequence faults','Compare phase and ground faults at one point using sequence equivalents.',[
 ['bus','Project Z₁','','bus'],['sourceCase','Utility strength','Normal',['Normal','Minimum utility']],season,volts,['r1','R₁ Ω'],['x1','X₁ Ω'],['sccr','Equipment SCCR kA'],['r2','R₂ Ω'],['x2','X₂ Ω'],['r0','R₀ excluding neutral Ω'],['x0','X₀ excluding neutral Ω'],['rn','Neutral R Ω'],['xn','Neutral X Ω'],['rf','Fault R Ω'],['xf','Fault X Ω'],['pre','Prefault voltage %',100],['hz','Frequency Hz'],['cycles','Elapsed cycles']],
 {volts:480,r1:.003,x1:.012,r2:.003,x2:.012,r0:.007,x0:.018,rn:0,xn:0,rf:0,xf:0,pre:100,hz:60,cycles:.5,sccr:25},
 'Thevenin impedances at the point in ohms, including winding connections. Add 3Zn once only. B–C uses one phase-to-phase impedance. B–C–G uses a common fault path. Worst DC offset decays as exp(−2π cycles R/X) with constant AC. Peak uses the worst inception angle for a constant R–L equivalent. Machine decay, converter controls and standard-specific corrections are excluded. No interrupting, making or arc-flash approval.']
}

Object.assign(forms,A.extra?.forms)
const measuredDemo={genMode:'Measured steps',genGap:.25,genDwell:.25,hz:60,genLimits:'G3-like',genSteps:'0.5 0 180\n2 180 0',
 genRecord:'0 100 60\n.25 100 60\n.5 90 57\n.75 93 58\n1 99 59.2\n1.25 100 60\n1.5 100 60\n1.75 100 60\n2 112 64\n2.25 106 62\n2.5 101 60.7\n2.75 100 60\n3 100 60'}
const dcDemo={driveMode:'DC link',dcMF:5,dcStart:565,dcMax:735,dcSteps:'10 90 0 0'}
const bothDrives={driveCase:'Saved braking',brakeCases:['Lift A','Lift B'],groupSink:105}
const vendorExamples={
 relay:{...Sel48.demo},
 flash:{...forms.flash[3],timing:'MTZ2 H1',hz:60,config:'VCB',mtzUnit:'5.0 X',mtzSensor:'800',mtzIi:5,mtzSpeed:'Standard',mtzPath:'Confirmed'},
 flow:{...bothDrives},
 mesh:{...bothDrives,references:[{type:'mesh',key:'',season:'installed',label:'Connected plant',fields:['volts','sources','branches','demands']}]},

 coord:{...forms.coord[3],coordMode:'Relay pair',downLaw:'SEL U3',upLaw:'SEL U3',downPickup:100,downDial:1,downOpen:.066,upPickup:200,upDial:4,lo:250,hi:15000,margin:.2,scale:1,downTol:5,upTol:5,downName:'Feeder',upName:'Main'},
 generator:{genTest:'Generac SD300',testEvent:'Motor start',dipCap:25,pre:0,startpf:.3,units:1,der:100,hz:60,start:900,step:110,pf:.9,limit:80,rating:375,engine:300},
 battery:{...forms.battery[3],batteryModel:'Leoch LHR12400W',lhrSheet:'2025-03-26 · V3.0'},
 drive:{driveMode:'Regeneration',regenModel:'124A-5',brakeDuty:'Heavy',brakeBasis:'Shaft',brakeKW:60,brakeA:85,genEff:95,backEff:97,brakeSec:30,returnPF:.98,brakeQ:0,sinkKW:60,brakeDer:100}
}
const studyExamples={
 coord:{sel:['SEL-751 pair',Protection48.demoPair],fuses:['Low-Peak fuses',Device48.examples[2][1]],original:['Original fuses',Device48.examples[0][1]],partial:['Partial fuse upgrade',Device48.examples[1][1]]},
 flash:{
  sel:['SEL-751 trip',Protection48.demoFlash],
  eaton:['Eaton 480 V',{volts:480,bf:50,gap:32,hz:60,config:'VCB',distance:609.6,height:508,width:508,depth:254,timing:'Manual',t1:2000,t2:2000,evidence:'Eaton WP027022EN · Tables I, II and V. Example depth. Two seconds applies only to this benchmark.'}],
  stages:['Sequential clearing',{hz:60,config:'VCB',timing:'Sequential',volts:4160,bf:7.208,gap:104,width:762,height:1143,depth:254,distance:914.4,arcNormal:'7.208 100\n4.058 180\n3.998 280',arcReduced:'7.208 120\n4.058 215\n3.998 350',stageCheck:'Confirmed',evidence:'EasyPower Fig 4.4 · fault duties. Geometry and clearing times are illustrative.'}]
 },
 generator:{steps:['Recorded load steps',measuredDemo],prototype:['Cummins 600DFGB',{...vendorExamples.generator,rating:750,engine:600,genTest:'Cummins 600DFGB',testEvent:'Full load on',step:600,pf:.8,limit:100,start:'',startpf:''}]},
 battery:{variable:['Variable discharge',{...vendorExamples.battery,dischargeMode:'Variable load',lhrSheet:'2026-06-11 · V1.0'}],bypass:['Galaxy VS bypass',{...vendorExamples.battery,upsCheck:'Galaxy VS bypass · 480 V'}]},
 drive:{dc:['DC link energy',dcDemo]}
}
const vendorSources={
 relay:[...Sel48.sources],
 flash:[['SEL · testing arc protection','https://cdn.selinc.com/assets/Literature/Publications/Technical%20Papers/6909_TechniquesCommissioning_MC_20190404_Web.pdf?v=20191008-203943'],['Eaton · effect of electrode geometry','https://www.eaton.com/content/dam/eaton/services/eess/eess-documents/eaton-understanding-effect-electrode-configuration-on-incident-energy-and-arc-flash-boundary-wp027022en-us.pdf#page=2'],
 ['EasyPower · sequential example','https://easypowerdownloads-gmfcfmaebjccfnej.z02.azurefd.net/resources/Practical_Solution_Guide_to_Arc_Flash_Hazards_3rd-Ed.pdf#page=56'],Sel48.sources[0],['Schneider · test X/R','https://download.se.com/files?p_Doc_Ref=0100DB0501#page=4'],['Eaton · fault duty','https://www.eaton.com/content/dam/eaton/products/design-guides---consultant-audience/eaton-basics-of-power-system-design-dg081001en.pdf#page=50'],['Schneider · MicroLogic X','https://productinfo.se.com/micrologicxuserguide/doca0102-micrologic-x/English/DOCA0102EN-12.pdf#page=114'],
 ['Schneider · control units','https://productinfo.se.com/masterpact-mtz/viewer?docidentity=MicrologicXControlUnit-AF3A21C6&extension=xml&lang=en&manualidentity=DocumentTypeProductFamilyNameSpecif-89759F44'],
 ['Schneider · MTZ2 selection','https://productinfo.se.com/masterpact-mtz/viewer/5bec4d46347bdf0001da09b7/5bec4f4a347bdf0001da09db/r/SelectingMasterpactMTZ2MTZ3CircuitB-B2C6C902']],
 coord:[...Device48.sources,Sel48.sources[0],...Sel48.sources.slice(-2),['Schneider · MicroLogic','https://productinfo.se.com/micrologic_literature/48049-137-05-micrologic-5.0p-and-6.0p-electronic-trip-units-instruction-bulletin/English/48049-137-05-Eng%20%28bookmap%29_0000407232.xml/%24/Long-TimeProtection-BA615E23'],['Eaton · selectivity','https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/molded-case-circuit-breakers/selective-coordination-application-paper-ia01200002e.pdf#page=5'],['Eaton · LGS340032GC','https://www.eaton.com/us/en-us/skuPage.LGS340032GC.html'],['Eaton · QBHW2035','https://www.eaton.com/us/en-us/skuPage.QBHW2035.html'],['SEL · tables 1–2','https://cdn.selinc.com/assets/Literature/Miscellaneous/RTAC%20Library%20Extension%20Manuals/PowerSystemProtection.pdf?v=20181019-202244#page=9'],['Sepam 20 · tripping curves','https://download.se.com/files?p_Doc_Ref=PCRED301005EN&p_File_Name=PCRED301005EN_14.pdf&p_enDocType=User+guide#page=78']],
 generator:[['Cummins · step limits','https://mart.cummins.com/imagelibrary/data/assetfiles/0058623.pdf#page=8'],['Cummins 600DFGB','https://incal.cummins.com/www/Commercial/Datasheets/Prototype/pts-110.pdf'],['Generac SD300','https://legacy.genconnect.generac.com/Media/vwDoc.axd?d=77fb0efd-d292-44b9-91b7-0988470d0b8e'],['Generac SD350','https://legacy.genconnect.generac.com/Media/vwDoc.axd?d=2bbfa6e6-0455-4c30-80a9-13a485cdc9e3'],['Cummins 125DGDK','https://incal.cummins.com/www/Commercial/Datasheets/Prototype/pts-149.pdf']],
 battery:[['EPRI · section sizing','https://www.esamtac-training.org/wp-content/uploads/2021/10/EPRI_Stnry_Batt_Guide.pdf#page=161'],['Schneider · Galaxy VS','https://www.productinfo.schneider-electric.com/galaxyvs_ul/990-91140_master-galaxy-vs-technical-specifications-ul/English/990-91140F_EN.pdf#page=37'],['Leoch LHR12400W','https://www.leoch.com/pdf/reserve-power/agm-vrla/LHR/12V/LHR12400W.pdf'],['Leoch LHR12360W','https://www.leoch.com/pdf/reserve-power/agm-vrla/LHR/12V/LHR12360W.pdf'],['CSB HRL1234W','https://csb-battery.com/wp-content/uploads/2026/03/CSB-Datasheet-HRL1234W-01312026.pdf#page=2']],
 drive:[['ABB · DC link energy','https://library.e.abb.com/public/20be376000f34dd6b9c513580cf56423/Technical_guide_No_8_3AFE64362534_RevC.pdf#page=14'],['ABB ACS880-11 · 480 V','https://library.e.abb.com/public/426332acfaff4cb98425edeecedd0831/EN_ACS880-11_HW_H.pdf#page=165']]
}
vendorSources.flow=vendorSources.mesh=[vendorSources.drive[1],['Cummins · regenerative loads','https://www.cummins.com/sites/default/files/2024-08/t030-Liquid-cooled-gen-set-application-manual.pdf#page=44']]
const keys=Object.keys(forms)
for(const k of ['transformer','generator','motor','drive','ground'])forms[k][2].unshift(['asset','Equipment nameplate','','asset'])
for(const k of ['security','demand','transformer','generator','flow','sequence'])forms[k][2].unshift(['op','Switch case','','op'])
function example(){
 const nodes=[
  {tag:'Grid',kind:'Utility',volts:13800,spec:{ka:15,xr:12}},
  {tag:'TX-1',parent:'Grid',kind:'Transformer',inlet:13800,volts:480,capacity:1500,spec:{xr:8,z:5.75,tap:0}},
  {tag:'MCC-1',parent:'TX-1',kind:'MCC',volts:480,busAmps:1200},
  {tag:'GEN-1',kind:'Generator',volts:480,capacity:900,spec:{kwRated:720,xd:18,xr:15}}]
 for(const n of nodes){n.id=n.tag;n.frequency=60;n.phases=3}
 const p={id:'illustration',name:'Illustrative plant',v:480,nodes,links:[],factors:{C:1,I:.35,S:0},loads:[
  {id:'P1',tag:'P-01',type:'MOTOR',split:100,eff:95,mpf:.9,voltage:480,unit:'kW',bus:'MCC-1',kw:225,s:90,w:75},
  {id:'P2',tag:'P-02',type:'MOTOR',split:100,eff:95,mpf:.9,voltage:480,unit:'kW',bus:'MCC-1',kw:225,s:90,w:50,service:'I'},
  {id:'H1',tag:'H-01',type:'HEATER',voltage:480,unit:'kW',bus:'TX-1',kw:130,s:0,w:100}
 ]}
 const b=D.ports(p),e=D.edges(p)
 p.ties=[{id:'backup',from:b[3].id,to:b[2].id}]
 p.operatingCases=[{name:'Generator transfer',switches:{...D.capture(p,'').switches,[e[2].id]:false,backup:true}}]
 p.impedances={[e[1].id]:{mode:'Bus link'},[e[2].id]:{mode:'Manual',r:6,x:4},backup:{mode:'Manual',r:7,x:5}}
 p.machines={P1:{mode:'Running',ka:1.65,xr:5},P2:{mode:'Running',ka:1.65,xr:5}}
 return p
}
function manufacturerPlant(id){
 const p=example()
 if(['coord','flash'].includes(id))p.powerStudies={relay:{cases:Protection48.demoRelays()}}
 if(!['mesh','flow'].includes(id))return p
 p.nodes.pop();p.operatingCases=[];p.ties=[];p.machines={};p.loads.pop()
 const cases=[]
 for(const [i,label] of ['A','B'].entries()){
  const tag='VFD-'+label,load=p.loads[i]
  p.nodes.push({id:tag,tag,kind:'VFD',volts:480,phases:3,frequency:60,parent:'MCC-1',spec:{maker:'ABB',model:'ACS880-11-124A-5',eff:97,linePF:.99,truepf:.98,inputA:100,outputA:96}})
  Object.assign(load,{bus:tag,kw:55,service:'C',s:100,w:100,phase:3})
  cases.push({name:'Lift '+label,inputs:{...vendorExamples.drive,asset:tag,load:load.id,brakeKW:i?40:50,brakeSec:i?10:20,brakeBasis:'AC return',brakeA:i?62:76}})
 }
 p.nodes.push({id:'UPS',tag:'UPS',kind:'UPS',volts:480,phases:3,frequency:60,parent:'MCC-1',spec:{eff:95,linePF:.99,truepf:.98,chargeKW:2,inputA:120}})
 p.loads.push({id:'IT',tag:'IT',type:'STATIC',kw:40,voltage:480,phase:3,unit:'kW',split:0,pf:.98,bus:'UPS',s:100,w:100,service:'C'})
 for(const e of D.edges(p).slice(3))p.impedances[e.id]={mode:'Manual',r:3,x:2}
 p.powerStudies={drive:{inputs:cases[0].inputs,cases}}
 return p
}
function visible(id,k,x){
 if(id==='generator'){
  const only=['genLimits','genGap','genDwell','genSteps','genRecord']
  if(x.genMode==='Measured steps')return only.includes(k)||['asset','genMode','hz','evidence'].includes(k)
  if(only.includes(k))return false
 }
 if(['flow','mesh'].includes(id)&&['brakeCases','groupSink'].includes(k))return x.driveCase==='Saved braking'
 if(id==='drive'){
  const cap=['dcMF','dcStart','dcMax','dcSteps']
  if(x.driveMode==='DC link')return cap.includes(k)||['driveMode','evidence'].includes(k)
  if(cap.includes(k))return false
 }
 if(id==='generator'&&['testEvent','dipCap','testDip','testHz','testSec'].includes(k)){
  if(!x.genTest||x.genTest==='Manual')return false
  const motor=x.testEvent==='Motor start',cum=x.genTest.startsWith('Cummins ')
  return k==='testEvent'||(motor?k==='dipCap'&&!cum:k!=='dipCap'&&(k!=='testHz'||cum))
 }
 if(id==='drive'){
  const reverse=['regenModel','brakeDuty','brakeDer','brakeBasis','brakeKW','genEff','backEff','brakeA','brakeSec','returnPF','brakeQ','sinkKW']
  if(['genEff','backEff'].includes(k)&&x.brakeBasis!=='Shaft')return false
  if(x.driveMode==='Regeneration')return reverse.includes(k)||['asset','load','driveMode','evidence'].includes(k)
  if(reverse.includes(k))return false
 }
 if(id==='mesh'&&k==='driveCase')return ['Linked braking','Saved braking'].includes(x.driveCase)||!!x.references?.some(r=>r.type==='mesh')
 if(A.extra?.show[id])return A.extra.show[id](k,x)
 if(id==='transformer'){
  if(k==='loadBasis')return !x.bus
  if(k==='runningKw')return !x.bus&&x.loadBasis==='kW + PF'
  if(k==='runningA'||k==='runningV')return !x.bus&&x.loadBasis==='A + V'
  if(k==='kva')return !x.bus&&(!x.loadBasis||x.loadBasis==='kVA')
 }
 if((id==='transformer'&&x.bus&&['kva','pf'].includes(k))||(id==='generator'&&x.bus&&['pre','prepf'].includes(k)))return false
 if(k==='sourceCase')return !!x.bus
 if(id==='sequence'&&x.bus&&['volts','r1','x1','sccr'].includes(k))return false
 if(k==='serviceCase')return !!x.bus
 if(k==='exclude')return !!x.bus
 if(k==='season'&&['sequence','generator'].includes(id)&&!x.bus)return false
 if(['motor','drive'].includes(id)&&x.load&&['shaft','volts','pf','eff'].includes(k))return false
 if(id==='motor'&&k==='startV')return x.method==='Reduced voltage'
 if(k==='op'&&!x.bus&&['transformer','generator','sequence'].includes(id))return false
 if(id==='cable'){
  if(k==='i2t')return x.energy==='Let-through I²t'
  if(k==='ka'||k==='time')return x.energy!=='Let-through I²t'
  if(x.cable)return ['cable','der','start','startpf','max','ka','time','k','peK','peEnergy','peArea','energy','i2t'].includes(k)
  if(k==='traySize')return CableSheet.isSingleTray(x.family,x.route)
  if(k==='trayR'||k==='trayX')return CableSheet.isSingleTray(x.family,x.route)&&x.traySize&&x.traySize!=='Auto'
  if(k==='solid')return x.route==='Tray'&&x.cover==='Solid'
  if(k==='cover')return x.route==='Tray'
 }
 if(id==='raceway'&&x.kind!=='Tray'&&['depth','gap','mass','between','barrier'].includes(k))return false
 if(id==='ground'&&k==='asset')return x.mode!=='Grid'
 if(id==='ground'&&k!=='mode')return ({Grid:['area','length','grid','depth','rho'],Resistance:['volts','hz','cap','target','ratio','time','resistors'],Ungrounded:['volts','hz','cap'],Solid:['volts','rsum','xsum']})[x.mode].includes(k)
 return true
}
const print=v=>v==null||v===''?'—':typeof v==='number'?(Math.abs(v)>0&&Math.abs(v)<.0001?v.toExponential(3):v.toLocaleString('en-US',{maximumFractionDigits:5})):String(v)
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
function select(options,value,title,change){
 const e=el('select');e.setAttribute('aria-label',title)
 for(const [v,l] of options)e.add(new Option(l,v))
 if(value!==''&&value!=null&&!options.some(([v])=>String(v)===String(value)))e.add(new Option('Missing · select again',value))
 e.value=value??'';e.onchange=()=>change(e.value);return e
}
function action(name,fn){const e=el('button',name);e.type='button';e.onclick=fn;return e}
function table(host,headers,rows){
 if(!headers.length)return
 const box=el('div',null,'pwScroll'),t=el('table')
 const tr=t.createTHead().insertRow()
 for(const h of headers)tr.append(el('th',h))
 const tb=t.createTBody()
 for(const row of rows){
  const r=tb.insertRow()
  for(const v of row)r.insertCell().textContent=print(v)
 }
 box.append(t);host.append(box)
}
function plot(host,[a,b,lo,hi,w,downLabel='Downstream max',upLabel='Upstream min']){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 480 276')
 svg.setAttribute('class','pwPlot')
 svg.setAttribute('role','img')
 svg.setAttribute('aria-label','Logarithmic time current diagram. Orange at the minimum interval.')
 const add=(name,props,t)=>{
  const v=document.createElementNS(svg.namespaceURI,name)
  for(const k in props)v.setAttribute(k,props[k])
  if(t!=null)v.textContent=t
  svg.append(v)
 }
 const all=a.concat(b),lg=Math.log10,x0=Math.min(...all.map(v=>lg(v[0]))),x1=Math.max(...all.map(v=>lg(v[0]))),
 y0=Math.min(...all.map(v=>lg(v[1])))-.1,y1=Math.max(...all.map(v=>lg(v[1])))+.1
 const X=v=>74+380*(lg(v)-x0)/(x1-x0),Y=v=>218-170*(lg(v)-y0)/(y1-y0)
 add('rect',{x:X(lo),y:48,width:X(hi)-X(lo),height:170,fill:'#e2eff1'})
 for(let j=0;j<5;j++){
  const x=74+j*95,y=218-j*42.5
  add('line',{x1:x,y1:48,x2:x,y2:218});add('line',{x1:74,x2:454,y1:y,y2:y})
  add('text',{x:x,y:236,'text-anchor':'middle'},Number((10**(x0+(x1-x0)*j/4)).toPrecision(2)))
  add('text',{x:65,y:y+4,'text-anchor':'end'},Number((10**(y0+(y1-y0)*j/4)).toPrecision(2)))
 }
 for(const [c,color,label,x] of [[a,'#007363',downLabel,74],[b,'#39549d',upLabel,275]]){
  add('path',{d:c.map(([i,t],j)=>(j?'L':'M')+X(i)+' '+Y(t)).join(' '),stroke:color})
  add('path',{d:'M'+x+' 21h20',stroke:color})
  add('text',{x:x+25,y:25},label)
 }
 add('path',{d:'M'+X(w[0])+' '+Y(w[2])+'V'+Y(w[3]),stroke:'#bd4f09'})
 add('circle',{cx:X(w[0]),cy:Y(w[2]),r:4,fill:'#bd4f09'})
 add('text',{x:18,y:25},'s')
 add('text',{x:260,y:261,'text-anchor':'middle'},'Primary current at downstream device (A)')
 host.append(svg)
}

function paint(box,id,p,x){
 box.replaceChildren()
 try{
  if(id==='mesh'&&!x.volts&&!x.references?.length){box.append(el('p','Enter line-to-line voltage, then the source and load values.'));return}
  if(p.pending?.length)throw Error('Complete pending load edits before running studies.')
  if(!p.nodes.length&&!p.loads.length&&['assets','security','demand','flow'].includes(id))throw Error('Add equipment and loads to a project or try the example.')
  const result=A.run(id,p,x)
  const summary=el('dl',null,'pwMetrics')
  for(const [name,v] of Object.entries(result.metrics)){
   const pair=el('div');pair.append(el('dt',name),el('dd',print(v)));summary.append(pair)
  }
  box.append(summary)
  if(x.evidence)box.append(el('p','Basis · '+x.evidence))
  if(result.notes.length)box.append(el('p',result.notes.join(' '),'pwWarning'))
  if(result.plot&&document.createElementNS)plot(box,result.plot)
  table(box,result.columns,result.rows)
  return result.metrics
 }catch(e){box.append(el('p',e.message,'pwWarning'))}
}
function optionsFor(id,k,mode,p,x){
 if(mode==='fuPath')return Device48.options(p)
 if(mode==='selBus')return [['','Select project bus'],...D.ports(p).map(b=>[b.id,b.label])]
 if(mode==='selCase'||mode==='selPhase')return Protection48.selectCases(p,mode==='selPhase')
 if(mode==='upsFrom')return [['','Enter a duty table'],...p.nodes.filter(n=>D.kind(n)==='ups').map(n=>[n.id,n.tag+' · project loads'])]
 if(k==='regenModel')return mode.map(v=>[v,v?v+' · '+D.regenProfiles[v].frame:'Choose type code'])
 if(k==='testEvent'&&!x.genTest?.startsWith('Cummins '))return mode.slice(0,2).map(v=>[v,v])
 if(mode==='tcCase')return [['','Enter device curve'],...(p.powerStudies?.coord?.cases||[]).filter(c=>[undefined,'','Manual envelopes'].includes(c.inputs?.coordMode)).map(c=>[c.name,c.name])]
 if(mode==='op')return [['','Active switch positions'],['normal','Normal topology'],...(p.operatingCases||[]).map(c=>['case:'+c.name,c.name])]
 if(mode==='asset')return [['','Enter ratings'],...p.nodes.filter(n=>id==='ground'||D.kind(n)===id).map(n=>[n.id,n.tag])]
 if(mode==='bus')return [['',id==='demand'?'All live buses':'Manual inputs'],...D.ports(p).map(b=>[b.id,b.label])]
 if(mode==='serviceCase')return [['','Project defaults'],...(p.powerStudies?.demand?.cases||[]).map(c=>[c.name,c.name])]
 if(mode==='exclude')return [['','Step outside bus demand'],...p.loads.map(l=>[l.id,l.tag])]
 if(mode==='load')return [['','Manual inputs'],...p.loads.filter(l=>+l.split===100).map(l=>[l.id,l.tag+' · '+l.kw+' '+l.unit])]
 if(mode==='cable')return [['','Manual inputs'],...(p.cables||[]).map(c=>[c.id,c.tag])]
 if(mode==='season')return Object.entries(D.cases)
 if(k==='route')return (x.family.startsWith('TC')?['Tray','Raceway']:['Tray','Tray spaced','PVC','Steel','Al']).map(v=>[v,v])
 if(Array.isArray(mode))return mode.map(v=>[v,v])
}
// Legacy cases keep their original serialization. A missing cell is an explicit
// token so incomplete edits cannot shift a later value into the wrong column.
const sheetDefs={
 selFaults:['Relay test points','Primary A','Enter RMS primary current for the selected quantity.'],
 selDuty:['Fault cases','Downstream A|Upstream A','One pair of primary currents for each fault and source state.'],
 arcNormal:['Normal arc','Bolted kA|End time ms','Use total remaining duty and cumulative end times from arc initiation.'],
 arcReduced:['Reduced arc','Bolted kA|End time ms','Enter an independent sequence through final interruption.'],
 genSteps:['Load changes','Time s|Before kW|After kW','Use the same time origin as the measurements. Start each step after a steady baseline. Continue from the previous ending kW.'],
 genRecord:['Measured response','Time s|Voltage %|Frequency Hz','Start at 0 s. Include steady intervals before and after each change.'],
 dcSteps:['DC power balance','Duration ms|Into link kW|To supply kW|Dissipated kW','Use DC-side values. Enter zero for each unavailable discharge path. The calculation stops at the voltage ceiling.'],
 trace:['Generator response','Time (s)|Voltage (%)|Frequency (Hz)','Start at 0 seconds and use increasing times.'],
 curve:['Torque curve','Speed (%)|Motor torque (%)|Load torque (%)','Use rated speed and torque as the 100% reference.'],
 spectrum:['Input harmonics','Order|Current (% of fundamental)'],
 cycle:['Repeating duty','Duration (s)|Motor current (%)','Use motor nameplate current as 100%.'],
 bundle:['Cable groups','Quantity|Outside Ø (mm)|Each (kg/m)'],
 overrides:['Source overrides','Bus label|Voltage (%)','Use the exact name of a live source bus.'],
 down:['Downstream · latest clearing','Primary (A)|Total time (s)'],
 up:['Upstream · earliest operation','Primary (A)|Operating time (s)'],
 faults:['Fault currents','Primary current (A)'],
 sections:['Route sections','Path|Length (ft)|Ambient (°C)|CCC|R (Ω/kft)|X (Ω/kft)','Enter sections in route order. CCC counts current-carrying conductors per raceway. Tray uses 3. Use nipple only for an entire independent raceway up to 24 in.'],
 states:['Operating states','Per phase (µF)|Measured (A)','Enter capacitance, measured charging current or both. The larger current governs.'],
 tc:['Device clearing curve','Primary (A)|Total time (s)'],
 networks:['Sequence networks','Prefault (%)|R₁ (Ω)|X₁ (Ω)|R₂ (Ω)|X₂ (Ω)|R₀ (Ω)|X₀ (Ω)|Rn (Ω)|Xn (Ω)','Keep the neutral impedance separate from the zero-sequence values.'],
 harmonics:['Current spectrum','Order|Line RMS (A)','Include the fundamental as order 1.'],
 steps:['Load sequence','Change (kW)|Change (kvar)|Inrush (kVA)|Start PF','Enter the initial load first. Use negative changes to remove loads.'],
 dutyCycle:['Duty cycle','Minutes|UPS (kW)|Power factor|Extra DC (A)'],
 fast:['Earliest operation','Current (A)|Time (s)'],
 slow:['Latest clearing','Current (A)|Time (s)'],
 ride:['Starting or inrush','Current (A)|Time (s)'],
 damage:['Equipment withstand','Current (A)|Time (s)'],
 groups:['Cable groups','Quantity|Outside Ø (mm)|Each (kg/m)|Clear gap (mm)|Section (mm)'],
 sources:['Sources','Bus|Voltage (%)|Angle (°)|R (mΩ)|X (mΩ)|Rating (A)','R is resistance. X is reactance. Use milliohms per phase. Verify the starting voltage and angle.'],
 branches:['Lines','From bus|To bus|R (mΩ)|X (mΩ)|Rating (A)','Use total line resistance and reactance per phase. Skip this for a single bus.'],
 demands:['Loads','Bus|Power (kW)|Reactive power','Use the same bus number as the connection point. Choose kvar or power factor for each load.']
}
const paths=[['tray','Open tray'],['spaced','Spaced tray'],['covered','Covered tray'],['conduit','Conduit'],['flex','Flex'],['nipple','Separate raceway ≤24 in']]
function sheet(id,k,x,onEdit){
 const key=id==='flow'?'overrides':k
 const [title,head,hint]=sheetDefs[key],cols=head.split('|'),N=cols.length
 const optional=['branches','trace','curve','spectrum','overrides'].includes(key)
 const rating=['sources','branches'].includes(key)
 const conduit=key==='groups'&&x.application==='Conduit'
 const visibleN=conduit?2:N
 const limit=key==='sections'?100:300
 const wrap=el('section',null,'pwSheet'),bar=el('div',null,'pwSheetBar'),body=el('div'),note=el('div',null,'pwCellMsg')
 wrap.dataset.sheet=k
 wrap.setAttribute('aria-label',title)
 const compact=typeof matchMedia!=='undefined'&&matchMedia('(max-width: 680px)').matches
 const fresh=()=>({sources:['','100','0','','',''],demands:['','',''],sections:['tray','','','3','','']})[key]||Array(N).fill('')
 const split=r=>{
  if(key==='overrides'){
   const i=r.lastIndexOf(',')
   if(i>=0&&!r.includes('\t'))return [r.slice(0,i).trim(),r.slice(i+1).trim()]
  }
  return (r.includes('\t')?r.split('\t'):/[,;]/.test(r)?r.split(/[,;]/):r.trim().split(/\s+/)).map(t=>t.trim())
 }
 const decode=r=>split(r).map((v,h)=>v==='?'||rating&&h===N-1&&v==='-'?'':v)
 let rows=x[k]?String(x[k]).split(/\r?\n/).filter(r=>r.trim()).map(decode):optional?[]:[fresh()]
 const encode=()=>rows.map(row=>row.map((t,h)=>t!==''?t:rating&&h===N-1?'-':key==='states'&&row.some(Boolean)||conduit&&h>=2?'0':'?').join(key==='overrides'?',':' ')).join('\n')
 function describe(r,i){
  const [a,b,c]=r
  switch(key){
   case 'sources':return 'Source '+(i+1)+' → Bus '+a+' · '+b+'% at '+c+'°'
   case 'branches':return 'Bus '+a+' → Bus '+b
   case 'demands':return 'Bus '+a+' · '+b+' kW · '+(/^[LC]/.test(c)?'PF '+c.slice(1)+(c[0]==='L'?' lag':' lead'):c+' kvar')
   case 'sections':return (paths.find(([v])=>v===a)?.[1]||a)+' · '+b+' ft'
   default:return 'Row '+(i+1)+' · '+cols[0]+' '+a
  }
 }
 function validate(){
  note.textContent=''
  for(const [i,row] of rows.entries()){
   if(row.length!==N){note.textContent='Row '+(i+1)+' has the wrong column count. Replace or remove this row.';return}
   for(let h=0;h<visibleN;h++){
    if(rating&&h===N-1||key==='states'&&row.some(Boolean))continue
    if(!row[h]||key==='demands'&&h===2&&/^[LC]$/.test(row[h])){
     note.textContent='Row '+(i+1)+' · Enter '+cols[h]+'.';return
    }
   }
  }
 }
 function update(commit=true){
  validate()
  onEdit(encode(),commit)
 }
 const add=action('+ Add row',()=>{
  rows.push(fresh());update();draw()
  body.querySelector('.pwRow:last-child :is(input,select)')?.focus()
 })
 bar.append(el('strong',title),add)
 wrap.append(bar)
 if(hint)wrap.append(el('p',hint))
 if(key==='sources')wrap.append(el('small','Source and line ratings are optional. Blank ratings skip the amp check.'))
 wrap.append(body,note)
 function draw(openRow=-1){
  add.disabled=rows.length>=limit
  body.replaceChildren()
  for(const [i,row] of rows.entries()){
   const line=el('div',null,'pwRow')
   const count=el('span',String(i+1),'pwNum')
   const del=action(rows.length===1&&!optional?'Clear':'Remove',()=>{
    rows.splice(i,1)
    if(!rows.length&&!optional)rows.push(fresh())
    draw();update()
   })
   del.setAttribute('aria-label',del.textContent+' '+title+' row '+(i+1))
   line.append(count)
   if(row.length!==N){
    line.append(el('span',row.join(' · '),'pwBad'),del);body.append(line);continue
   }
   const cells=el('div',null,'pwCells')
   for(let h=0;h<visibleN;h++){
    const name=title+' row '+(i+1)+' '+cols[h],l=el('label',cols[h])
    if(key==='sections'&&h===0){
     const route=select(paths,row[0],name,v=>{
      row[0]=v
      if(!['flex','conduit','nipple'].includes(v))row[3]='3'
      draw(i);update()
     })
     l.append(route)
    }else{
     const f=el('input')
     const busLabel=key==='overrides'&&h===0
     const isPF=key==='demands'&&h===2
     let prefix=isPF&&/^[LC]/.test(row[h])?row[h][0]:''
     if(isPF){
      const choice=select([['','kvar'],['L','PF lagging'],['C','PF leading']],prefix,name+' basis',v=>{
       prefix=v;row[h]=v;f.value='';f.placeholder=v?'0 < PF ≤ 1':'kvar';f.setAttribute('aria-label',name+(v?' PF':' kvar'))
       update();f.focus()
      })
      l.append(choice)
     }
     f.setAttribute('aria-label',name+(isPF?prefix?' PF':' kvar':''))
     f.dataset.cell=h
     if(!busLabel){f.type='number';f.step='any';f.inputMode='decimal'}
     f.value=row[h].slice(prefix.length)
     if(key==='sections'&&h===3&&!['flex','conduit','nipple'].includes(row[0]))f.disabled=true
     if(rating&&h===N-1)f.placeholder='Optional'
     if(isPF)f.placeholder=prefix?'0 < PF ≤ 1':'kvar'
     f.oninput=()=>{
      row[h]=prefix+f.value.trim()
      update(false)
     }
     f.onchange=()=>update()
     f.onpaste=e=>{
      const raw=e.clipboardData?.getData('text/plain')||''
      if(/[\t\n\r;,]/.test(raw)&&!(busLabel&& !/[\t\n\r]/.test(raw))){
       e.preventDefault()
       paste.open=true;rawBox.value=raw;feedback.textContent='Review the column order, then replace the rows.'
       rawBox.focus()
      }
     }
     f.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();f.blur()}}
     l.append(f)
    }
    cells.append(l)
   }
   line.append(cells,del)
   if(compact&&i!==openRow&&rows.length>1&&i>0&&row.every((v,h)=>v||rating&&h===N-1)){
    const group=el('details',null,'pwCompact'),summary=el('summary',describe(row,i))
    group.append(summary,line)
    group.ontoggle=()=>{summary.textContent=describe(row,i)}
    body.append(group)
   }else body.append(line)
  }
  if(rows.length&&x[k])validate()
  else note.textContent=''
 }
 const paste=el('details',null,'pwPaste'),rawBox=el('textarea'),feedback=el('div',null,'pwCellMsg')
 rawBox.rows=3;rawBox.dataset.parameter=k;rawBox.setAttribute('aria-label','Paste '+title)
 const label=key==='demands'?'Bus · kW · kvar':cols.slice(0,visibleN).join(' · ')
 const apply=action('Replace rows',()=>{
  try{
   const data=rawBox.value.replace(/(?:\r?\n)+$/,'').split(/\r?\n/)
   if(data.length>limit)throw Error('Maximum '+limit+' rows.')
   const incoming=data.map((r,i)=>{
    const a=split(r)
    const fail=message=>{throw Error('Row '+(i+1)+' · '+message)}
    if(rating&&a.length===N-1)a.push('')
    if(conduit&&a.length===2)a.push('0','0','0')
    if(a.length!==N)fail('Expected '+visibleN+' columns. Check the order above.')
    if(key==='sections'){
     a[0]=a[0].toLowerCase()
     if(!paths.some(([v])=>a[0]===v))fail('Use tray, spaced, covered, conduit, flex or nipple.')
    }
    for(let h=0;h<N;h++){
     if(!h&&key==='sections')continue
     if(!h&&key==='overrides'&&a[h]&&!a[h].includes('\n'))continue
     if(!a[h]&&(rating&&h===N-1||key==='states'&&a.some(Boolean)))continue
     if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(a[h])||!Number.isFinite(+a[h]))fail('Check '+cols[h]+'. Use a decimal point and no thousands separators.')
     a[h]=a[h].replace(/^\+/,'').replace(/\.(?=e|$)/i,'')
    }
    return a
   })
   rows=incoming;draw();update();rawBox.value='';paste.open=false;feedback.textContent=''
  }catch(e){feedback.textContent=e.message+' Current rows unchanged.'}
 })
 paste.append(el('summary','Paste rows'),el('p',label),el('p','Use spreadsheet cells or comma-separated values, without headers. One record per row.'),rawBox,apply,feedback)
 wrap.append(paste)
 draw()
 return wrap
}

// Keep learning separate from solvers and study records. New form fields are
// excluded unless deliberately enrolled. No settings, evidence or time curves.
const learningKeys={
 security:'outages', demand:'growth spare factorC factorI factorS factorWR',
 transformer:'runningKw runningA runningV kva pf growth spare limit cool rated hv lv',
 generator:'pre prepf step pf units rating engine der limit hz',
 motor:'shaft volts pf eff required der hz poles rpm',
 drive:'shaft volts pf eff supply deff truepf hz length brakeKW brakeSec genEff backEff dcMF',
 cable:'volts amps pf feet sets air vd', raceway:'reserve depth gap between barrier',
 ground:'volts hz area depth length', flow:'slack low high', sequence:'volts hz',
 coord:'margin fuVolts', relay:'loadA selLoad selHz', segments:'volts amps pf sets limit',
 bond:'metal phaseMetal runs', earth:'layer spacing nx ny h dia rods rod', hrg:'volts hz vmin vmax',
 flash:'volts hz', duty:'volts hz', branch:'required system', spectrum:'kw pf target volts',
 stages:'line', battery:'upsMinutes eff dc blocks strings reserve hours upsNomHz',
 window:'margin', supports:'idmm width barrier span reserve', mesh:'volts low high'
}
const quickKeys={
 assets:'kva rated', security:'units rating kva', demand:'kw pf', transformer:'kva limit',
 generator:'step pf', motor:'shaft volts pf eff', drive:'inputKW supply truepf', raceway:'count od',
 flow:'nominal', sequence:'volts', coord:'margin', segments:'volts amps pf', hrg:'volts',
 flash:'volts', branch:'required', spectrum:'kw pf target', stages:'line kva', battery:'watts eff dc',
 supports:'massPerM span', mesh:'powerKW powerPF volts'
}
const methods={
 transformer:'loadBasis ph',generator:'genMode',motor:'method',drive:'driveMode brakeBasis',
 cable:'family route',raceway:'kind',ground:'mode',flow:'driveCase',coord:'coordMode',
 relay:'relayMode selSignal',segments:'metal',bond:'basis',hrg:'service',flash:'config',
 branch:'application',battery:'upsCheck batteryModel',supports:'application',mesh:'driveCase'
}
function learnContext(id,x,quick,blocked,linked={}){
 const context={study:id,mode:quick?'quick':'advanced'}
 const method=quick?(id==='drive'?'driveMode':''):methods[id]
 for(const key of (method||'').split(' ').filter(Boolean)){
  if(blocked?.has(key)&&!Object.hasOwn(linked,key))return null
  const [,,fallback,options]=forms[id][2].find(d=>d[0]===key)
  const choice=linked[key]??x[key]??fallback
  if(!options.some(v=>String(v)===String(choice)))return null
  context[key==='mode'?'grounding':key]=String(choice)
 }
 return context
}
function blockedKeys(x,linked){
 return new Set([...Object.keys(linked),...(x.bound||[]),...(x.inheritPlanning||[]),...(x.references||[]).flatMap(b=>b.fields)])
}
function learnValid(id,k,v,quick){
 if(!['string','number'].includes(typeof v)||!String(v).trim())return false
 const options=!quick&&forms[id][2].find(d=>d[0]===k)?.[3]
 if(Array.isArray(options))return options.some(o=>String(o)===String(v))
 const n=Number(v)
 if(!Number.isFinite(n)||Math.abs(n)>1e12||!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(String(v)))return false
 if(['pf','powerPF','truepf','prepf','target'].includes(k))return n>0&&n<=1
 if(['limit','cool','eff','deff','der','genEff','backEff','vd'].includes(k))return n>0&&n<=100
 if(k.startsWith('factor'))return n>=0&&n<=100
 if(['growth','spare'].includes(k))return n>=0&&n<=1000
 if(k==='reserve')return n>=0&&n<=99
 if(k==='air')return n>=-40&&n<=90
 if(k==='poles')return Number.isInteger(n)&&n>=2&&n%2===0
 if(k==='nx'||k==='ny')return Number.isInteger(n)&&n>=2&&n<=100
 if(k==='spacing')return n>=2.5&&n<=22.5
 if(k==='slack')return n>=50&&n<=150
 if(k==='low'||k==='vmin')return n>=(id==='mesh'?10:1)&&n<=100
 if(k==='high'||k==='vmax')return n>=100&&n<=150
 if(['rods','units','count','sets','blocks','strings','runs'].includes(k))return Number.isInteger(n)&&n>=(k==='rods'?0:1)
 if(!quick&&['margin','pre','barrier','gap','between'].includes(k))return n>=0
 if(k==='volts'&&id==='flash')return n>=208&&n<=15000
 if(k==='volts'&&id==='cable')return n<=600&&n>0
 return n>0
}
function learnStudy(host,id,base,x,blocked,fields,quick=false,linked={}){
 if(!globalThis.BFLearn||base.id==='illustration')return
 const context=()=>learnContext(id,x,quick,blocked,linked)
 const allowed=((quick?quickKeys:learningKeys)[id]||'').split(' ')
 const eligible=fields.filter(f=>allowed.includes(f.key)&&!blocked.has(f.key))
 const panel=globalThis.BFLearn.mount(host,{domain:'study',title:forms[id][0],context,
  projectId:base===scratch?'':base.id,
  fields:()=>eligible.filter(f=>!f.control.disabled&&!f.control.readOnly).map(({key,label,control})=>({
   key,label,control,valid:v=>learnValid(id,key,v,quick),
   apply(value){
    if(control.disabled||control.readOnly||!control.isConnected||!learnValid(id,key,value,quick))return
    control.value=String(value)
    if(quick||control.type==='number')control.dispatchEvent(new Event('input',{bubbles:true}))
    // Advanced inputs solve on input and commit on change. Use the same
    // invalidation path as typing, including rechecking arc and UPS data.
    if(!quick)control.dispatchEvent(new Event('change',{bubbles:true}))
   }
  }))})
 // Some method selectors (e.g. transformer phase count) recalculate in
 // place. Refresh an open panel rather than offering a stale case.
 if(!quick)for(const {key,control} of fields)if(methods[id]?.split(' ').includes(key))
  control.addEventListener('change',()=>{if(panel?.open&&panel.isConnected)panel.bfRefresh()})
}
if(typeof window!=='undefined')window.BFStudyHistory=(p,emit)=>{
 if(!p?.powerStudies||p.pending?.length||['illustration','standalone'].includes(p.id))return
 for(const [id,raw] of Object.entries(learningKeys)){
  const record=p.powerStudies[id]
  if(!record)continue
  const defs=forms[id][2],manual=raw.split(' '),fast=(quickKeys[id]||'').split(' ')
  const initial=Object.fromEntries(defs.map(([k,,d])=>[k,d??'']))
  for(const source of [record,...(Array.isArray(record.cases)?record.cases:[])]){
   if(!source?.inputs)continue
   try{
    const x={...initial,...source.inputs}
    const linked=A.links(id,p,x),blocked=blockedKeys(x,linked),context=learnContext(id,x,false,blocked,linked)
    if(!context)continue
    const values={},quick={}
    for(const k of manual){
     if(blocked.has(k)||!Object.hasOwn(source.inputs,k)||String(x[k])===String(initial[k]))continue
     if(!visible(id,k,x)||!learnValid(id,k,x[k],false))continue
     values[k]=x[k]
     // Only identical quantities and units can cross into a quick estimate.
     if(fast.includes(k)&&learnValid(id,k,x[k],true))quick[k]=x[k]
    }
    if(Object.keys(values).length)emit({domain:'study',context,values})
    if(Object.keys(quick).length)emit({domain:'study',context:learnContext(id,x,true),values:quick})
   }catch{/* A malformed or obsolete saved case cannot seed new studies. */}
  }
 }
}
const scratch={id:'standalone',nodes:[],loads:[],powerStudies:{}}
function mount(host,projectData){
 const memory='bifilar.study.'+(projectData||scratch).id
 const modes=typeof Modes!=='undefined'&&typeof StudyLinks!=='undefined'
 let mode=projectData?'Project':'Advanced',copy
 const quickValues={}
 let projectMode=!!projectData
 let id=projectMode?'assets':'transformer',sample=false,exp,custom
 try{const k=sessionStorage.getItem(memory);if(keys.includes(k))id=k}catch{}
 if(typeof URLSearchParams!=='undefined'){
  const requested=new URLSearchParams(location.search).get('study')
  if(keys.includes(requested)){
   id=requested
   if(projectData&&typeof history!=='undefined'){
    const u=new URL(location.href);u.searchParams.delete('study')
    history.replaceState(null,'',u)
    try{sessionStorage.setItem(memory,id)}catch{}
   }
  }
  if(modes&&new URLSearchParams(location.search).get('mode')==='quick')mode='Quick'
 }
 const benchmark=typeof location==='undefined'||typeof URLSearchParams==='undefined'?null:new URLSearchParams(location.search).get('feeder')
 if(!projectData&&vendorExamples[id]&&typeof location!=='undefined'&&typeof URLSearchParams!=='undefined'&&new URLSearchParams(location.search).get('vendor')==='1'){
  sample=true;exp=manufacturerPlant(id);mode='Advanced';custom={...vendorExamples[id]}
  const event=new URLSearchParams(location.search).get('event')
  if(Object.hasOwn(studyExamples[id]||{},event))custom={...studyExamples[id][event][1]}
 }
 if(!projectData&&id==='mesh'&&typeof Feeder33!=='undefined'&&/^[0123]$/.test(benchmark)){
  sample=true;exp=example();custom=Feeder33.inputs(+benchmark)
 }
 if(modes&&host.dataset.enterMode){
  mode=host.dataset.enterMode
  if(mode==='Advanced')copy=structuredClone(projectData)
  delete host.dataset.enterMode
 }
 function display(){
  host.replaceChildren()
  projectMode=mode==='Project'&&!!projectData
  const base=projectMode||mode==='Quick'&&projectData?projectData:(copy||scratch)
  const attached=projectMode||!!copy
  const toggle=v=>{
   if(v==='Advanced'&&projectData&&!copy)copy=structuredClone(projectData)
   mode=v;sample=false;display()
  }
  const [title,caption,defs,preset,basis]=forms[id]
  const bar=el('div',null,'pwBar')
  const picker=select(keys.map((k,i)=>[k,(i+1).toString().padStart(2,'0')+'  '+forms[k][0]]),id,'Study module',v=>{
   id=v;sample=false
   try{sessionStorage.setItem(memory,v)}catch{}
   display()
  })
  bar.append(picker,action(sample?'Exit example':'Try example',()=>{
   sample=!sample
   if(sample){exp=example();custom={...preset}}
   display()
  }))
  const model=sample?exp:base
  const card=el('div',null,'pwCard'),editor=el('div',null,'pwInputs'),result=el('div',null,'pwResult')
  const badge=el('p',sample?'Example · Edit freely without changing your work':projectMode?'Project · '+base.name:'Standalone · This tab only',sample?'pwSample':'pwBadge')
  if(projectMode&&failed)badge.textContent='Unsaved changes · '+$('storage').textContent
  if(!projectData)host.append(el('h1','Power studies'))
  if(modes)host.append(Modes.strip(mode,toggle))
  if(mode==='Project'&&!projectData){
   host.append(el('h2',title))
   Modes.choose(host,p=>{location.href=Modes.link(p,'studies',id)})
   return
  }
  if(mode==='Quick'){
   host.append(bar,card)
   card.append(el('h2',title),el('p',sample?'Example · Isolated values':'Quick · Estimate only','pwBadge'))
   const raw=base.powerStudies?.[id]?.inputs||{}
   let values={...raw},blocked
   try{
    values=StudyLinks.resolve(id,base,values,A)
    const linked=A.links(id,base,values)
    blocked=blockedKeys(raw,linked)
    Object.assign(values,linked)
    if(projectData||id==='drive'&&values.driveMode==='Regeneration')values=A.focus(id,base,values)
    // Project quick checks can calculate their own inputs from other fields.
    // Even a coincidentally identical typed value remains project-owned.
    for(const k of Object.keys(values))if(!Object.hasOwn(raw,k)||raw[k]!==values[k])blocked.add(k)
    if(raw.bus||raw.load||raw.cable||raw.asset||raw.driveMode==='Regeneration')
     for(const k of Object.keys(values))if(values[k]!==''&&values[k]!=null)blocked.add(k)
   }catch(e){blocked=null;values={};card.append(el('p','Project values unavailable · '+e.message,'pwWarning'))}
   const draft=quickValues[id]??={}
   Modes.quick(card,id,{...values,...draft},(key,v)=>{
    draft[key]=v
    if(!projectData&&!copy&&defs.some(d=>d[0]===key)&&!['t1','t2'].includes(key)){
     const r=base.powerStudies[id]??={}
     r.inputs={...r.inputs,[key]:v}
     if(id==='flash'){r.inputs.t1=r.inputs.t2=r.inputs.mtzRecord='';r.inputs.mtzPath=r.inputs.stageCheck=r.inputs.selPath='Unconfirmed';r.inputs.selRecord=''}
    }
   },sample,fields=>{if(blocked)learnStudy(card,id,base,values,blocked,fields,true)})
   return
  }
  if(copy&&!projectMode)badge.textContent='Advanced · Isolated copy of '+copy.name+' · Changes stay in this view'
  if(modes&&!attached&&!sample){
   const use=el('details',null,'bfImport')
   use.append(el('summary','Start from a project copy'))
   Modes.choose(use,p=>{copy=structuredClone(p);display()})
   host.append(use)
  }
  if(copy&&!projectMode&&!sample)bar.append(action('Close copy',()=>{copy=null;display()}))
  host.append(bar,card)
  card.append(badge,el('h2',title),el('p',caption))
  const documents=id==='relay'?[...vendorSources.relay,...vendorSources.coord.slice(-2)]:vendorSources[id]
  if(documents){
   const ref=el('details',null,'pwExtra')
   ref.append(el('summary','Manufacturer documents'+(vendorExamples[id]?' & example':'')))
   if(vendorExamples[id])ref.append(action('Try manufacturer example',()=>{sample=true;exp=manufacturerPlant(id);custom={...vendorExamples[id]};display()}))
   for(const [label,inputs] of Object.values(studyExamples[id]||{}))ref.append(action('Try '+label,()=>{
    sample=true;exp=manufacturerPlant(id);custom={...inputs};display()
   }))
   ref.append(el('p','Examples combine published data with illustrative settings and loads. Verify the installed model and revision.'))
   for(const [label,href] of documents){
    const a=el('a',label+' ↗','pwOpen');a.href=href;a.target='_blank';a.rel='noopener noreferrer'
    const line=el('div');line.append(a);ref.append(line)
   }
   card.append(ref)
   if(sample)card.append(el('p','Example loads and settings are illustrative. Manufacturer values apply only at the listed conditions.'))
  }
  if(sample&&exp?.powerStudies?.drive&&['flow','mesh'].includes(id))card.append(el('p','Example · Two 480 V ABB drives brake together for 10 seconds while a UPS supplies 40 kW. Toggle a drive to return it to motoring.'))
  else if(sample&&['security','demand','assets','flow'].includes(id))card.append(el('p','Example network · 13.8 kV grid → 1,500 kVA transformer → 480 V MCC with two 225 kW motors. A 130 kW heater is on the transformer bus. A 900 kVA generator can feed the MCC through a normally open tie.'))
  if(!sample&&!attached&&['assets','security','demand','flow'].includes(id)){
   const open=el('a','Open projects →');open.href='#projects';open.className='pwOpen'
   card.append(open)
  }
  if(!projectMode&&['mesh','transformer','sequence','flow','cable','segments'].includes(id)){
   const cable=['cable','segments'].includes(id)
   const a=el('a',cable?'Only checking ampacity and voltage drop? Open cable sizing →':'Only need kW, kVA or amps? Open the power calculator →','pwOpen')
   a.href=cable?'#sizing':'#power'
   card.append(a)
  }
  const initial=Object.fromEntries(defs.map(([k,,d])=>[k,d??'']))
  if(id==='demand'||id==='transformer'){initial.growth=model.growth??0;initial.spare=model.spare??0;if(id==='transformer'&&attached&&model.limit>0)initial.limit=model.limit}
  if(id==='mesh')Object.assign(initial,{sources:'1 100 0 ? ? -',demands:'1 ? ?'})
  const state=model.powerStudies?.[id]||{}
  const x={...initial,...(sample?custom:state.inputs)}
  if(id==='mesh'&&attached&&modes&&!sample&&!state.inputs&&model.nodes.some(n=>D.electronic(n))){
   x.references=[{type:'mesh',key:'',season:'installed',label:'Project network · Connected',fields:['volts','sources','branches','demands']}]
   for(const k of x.references[0].fields)x[k]=''
  }
  if(attached&&!sample&&!state.inputs&&['transformer','demand'].includes(id)){
   const fields=['growth','spare',...(id==='transformer'?['limit']:[])].filter(k=>model[k]!=null&&model[k]!=='')
   if(fields.length)x.inheritPlanning=fields
  }
  for(const k of x.inheritPlanning||[])if(['growth','spare','limit'].includes(k))x[k]=model[k]??''
  if(id==='battery'&&x.upsFrom&&x.bypassSync==='In sync'&&(!x.syncRecord||x.syncRecord!==A.extra.syncKey(model,x)))x.bypassSync='Unconfirmed'
  if(id==='flash'&&x.bus&&x.mtzPath==='Confirmed'&&(!x.mtzRecord||x.mtzRecord!==A.extra.mtzKey(model,x)))x.mtzPath='Unconfirmed'
  if(id==='flash'&&x.selPath==='Confirmed'&&(!x.selRecord||x.selRecord!==Protection48.arcKey(model,x))){x.selPath='Unconfirmed';x.optVerified='Unconfirmed'}
  if(x.relayMode==='SEL-751'&&x.references?.length&&(!x.selLoadRecord||x.selLoadRecord!==Protection48.loadKey(model,x)))x.selProof='Unconfirmed'
  if(x.selSame==='Confirmed'&&(!x.selPairRecord||x.selPairRecord!==Protection48.pairKey(model,x)))x.selSame='Unconfirmed'
  const linked=A.links(id,model,x)
  const linkedKeys=new Set((x.references||[]).flatMap(r=>r.fields))
  let derived={}
  if(x.references?.length&&modes){
   try{derived=StudyLinks.resolve(id,model,x,A)}catch{}
  }
  const shown={...x,...derived,...linked}
  const persist=(update={})=>{
   if(sample){Object.assign(custom,x);return}
   if(projectMode)prev=structuredClone(data)
   const records=base.powerStudies??={}
   records[id]={...records[id],...update,inputs:{...x}}
   if(projectMode){
    write();$('undo').disabled=false
    if(failed)badge.textContent='Unsaved changes · '+$('storage').textContent
   }
  }
  if(modes&&attached&&!sample&&x.genMode!=='Measured steps'&&x.driveMode!=='DC link'){
   const options=[Protection48.mode,Device48.mode].includes(x.coordMode)||['Sequential','SEL-751'].includes(x.timing)?[]:
    StudyLinks.choices(model,id).filter(r=>x.relayMode!=='SEL-751'||r.type==='load'&&x.selSignal==='Phase')
   const labels=new Map(defs.map(d=>[d[0],d[1]]))
   const pane=el('div',null,'bfReuse')
   for(const [i,ref] of (x.references||[]).entries()){
    const row=el('div',null,'bfBound')
    row.append(el('span',ref.label+' · '+ref.fields.map(k=>labels.get(k)).join(', ')),action('Unlink',()=>{
     for(const k of ref.fields)x[k]=derived[k]??''
     x.references=x.references.filter((_,j)=>i!==j)
     if(x.relayMode==='SEL-751'){x.selProof='Unconfirmed';x.selLoadRecord=''}
     if(id==='flash'){x.t1=x.t2=x.basisKA=x.basisV=x.mtzRecord=x.selRecord='';x.mtzPath=x.selPath=x.stageCheck=x.optVerified='Unconfirmed'}
     persist();display()
    }))
    pane.append(row)
   }
   if(options.length){
    const preview=el('div',null,'bfPreview')
    const dropdown=select([['','Reuse project data…'],...options.map((r,i)=>[String(i),r.label])],'','Reuse project data',index=>{
     preview.replaceChildren()
     if(!index)return
     const ref=options[+index]
     try{
      const capacity=ref.type==='ratedOutput'
      if(capacity&&x.references?.some(r=>r.type==='record'&&r.key!==ref.key))throw Error('Unlink the previous equipment before confirming capacity.')
      if(ref.type==='record'&&x.references?.some(r=>r.type==='ratedOutput'&&r.key!==ref.key))throw Error('Unlink the previous ratings before changing equipment.')
      const values=StudyLinks.source(model,id,ref,x,A,[id])
      const fields=Object.keys(values).filter(k=>labels.has(k)&&(ref.study==='relay'||visible(id,k,x))&&!Object.hasOwn(linked,k)&&(values[k]!=null&&values[k]!==''||ref.type==='mesh'))
      if(!fields.length)throw Error('No compatible values for this selection. Check the method and source fields.')
      if(capacity)preview.append(el('p','Confirm both ratings are usable at site for this case. If derating applies, enter usable capacity instead.'))
      if(ref.runId)preview.append(el('p','Verify the same starting duty, conductor, fault location and clearing case. Checked values will follow the source study.'))
      if(id==='coord'&&ref.study==='relay'){
       if(x.references?.some(b=>b.side===ref.side&&b.type==='circuit'))throw Error('Unlink the circuit before linking relay settings for the same side.')
       if(x.references?.some(b=>b.study==='relay'&&b.side!==ref.side&&b.key===ref.key))throw Error('Choose a different case for the second relay.')
       preview.append(el('p','Links the complete 51 settings. Check the through-current range and add your time allowances separately.'))
      }
      if(id==='coord'&&ref.settings){
       if(x.references?.some(b=>b.side===ref.side&&b.study==='relay'))throw Error('Unlink the relay before linking a circuit for this side.')
       const d=Object.fromEntries(JSON.parse(ref.settings)[1])
       preview.append(el('p',[d.model||'Model missing',d.curve||'Curve reference missing',d.unit,...['trip','ir','tr','isd','tsd','ii','ig','tg'].filter(k=>d[k]!=null).map(k=>k+' '+d[k])].filter(Boolean).join(' · ')))
       if(ref.curveCase)preview.append(el('p','Use these points only for the same operating conditions. Check the published device curve and tolerances.'))
       else{
        if(x.references?.some(r=>r.side===ref.side&&r.curveCase))throw Error('Unlink the previous saved curve first.')
        preview.append(el('p','Verify the '+(ref.side==='up'?'earliest operating':'total clearing')+' points separately. These settings identify the device only.'))
       }
      }
      if(ref.study==='supports'&&id==='raceway'||ref.study==='raceway'&&id==='supports')preview.append(el('p','Confirm the same divider and allowable load at the actual span. Review the spacing for each group separately.'))
      const pick=[]
      for(const k of fields){
       const c=el('input');c.type='checkbox';c.checked=true;c.disabled=ref.type==='mesh'||capacity||!!ref.curveCase||ref.study==='relay'
       const previous=shown[k]
       const replaced=previous!=null&&previous!==''&&String(previous)!==String(values[k])
       if(['barrier','mass','limit'].includes(k)&&['supports','raceway'].includes(id)&&replaced&&+previous!==0)c.checked=false
       if(ref.runId&&(linkedKeys.has(k)||replaced&&!(id==='segments'&&k==='start'&&+previous===0)))c.checked=false
       const l=el('label');l.append(c,el('span',labels.get(k)+' · '+(String(values[k]).includes('\n')?String(values[k]).split('\n').length+' rows':values[k]||String(values[k]))))
       if((ref.runId||capacity)&&replaced)l.append(el('small','Current '+previous))
       pick.push([c,k]);preview.append(l)
      }
      if(ref.type==='mesh')preview.append(el('p','Uses closed paths, utility fault impedances and generator load-flow impedances. Network rows use the lowest voltage base. Results show sending-side amps. All source phasors are assumed 100% at 0°. Current ratings remain unchecked. Verify phasing separately.'))
      preview.append(action(capacity?'Confirm usable ratings':'Link selected',()=>{
       const fields=pick.filter(([c])=>c.checked).map(([,k])=>k)
       if(!fields.length)return
       if(ref.curveCase&&fields.length!==2)return
       if(capacity&&fields.length!==2)return
       const old=(x.references||[]).filter(r=>ref.study!=='relay'||r.study!=='relay'||ref.side!==r.side).map(r=>({...r,fields:r.fields.filter(k=>!fields.includes(k))})).filter(r=>r.fields.length)
       x.references=[...old,{...ref,fields}]
       if(x.inheritPlanning)x.inheritPlanning=x.inheritPlanning.filter(k=>!fields.includes(k))
       for(const k of fields)delete x[k]
       if(x.relayMode==='SEL-751'){x.selProof='Unconfirmed';x.selLoadRecord=''}
     if(id==='flash'){x.t1=x.t2=x.basisKA=x.basisV=x.mtzRecord=x.selRecord='';x.mtzPath=x.selPath=x.stageCheck=x.optVerified='Unconfirmed'}
       persist();display()
      }))
     }catch(e){preview.append(el('p',e.message,'pwWarning'))}
    })
    pane.append(dropdown,preview)
    // Keep the choice visible by the project links. Open a preview, never auto-apply duty or ratings.
    const same=options.findIndex(r=>r.runId&&r.runId===x.cable&&!r.key&&!x.references?.some(b=>b.study===r.study))
    const ratings=options.findIndex(r=>r.type==='ratedOutput'&&x.references?.some(b=>b.type==='record'&&r.key===b.key)&&!x.references.some(b=>b.type==='ratedOutput'))
    const suggest=same>=0?same:ratings
    if(suggest>=0){
     const ref=options[suggest]
     pane.insertBefore(action(ref.runId?'Review shared cable duty':'Review nameplate capacity',()=>{
      dropdown.value=String(suggest);dropdown.onchange()
     }),preview)
    }
   }
   card.append(pane)
  }
  let comparison
  const solve=()=>{
   const metrics=paint(result,id,model,x)
   if(id==='flash'&&x.bus&&x.timing==='Manual'&&metrics?.['Line V']&&metrics['3φ bolted kA']){
    result.append(action('Confirm voltage and fault current',()=>{
     x.basisV=metrics['Line V'];x.basisKA=metrics['3φ bolted kA']
     x.t1=x.t2=''
     persist();display()
    }))
   }
   const ready=!!result.querySelector('.pwMetrics')
   go.textContent=ready?'View results ↓':'Review inputs ↓'
   if(id==='mesh'){
    guide.replaceChildren()
    if(ready){
     const records=k=>String((linkedKeys.has(k)?derived[k]:x[k])||'').trim().split(/\r?\n/).filter(Boolean).map(v=>v.trim().split(/\s+/))
     const sources=records('sources'),lines=records('branches'),loads=records('demands')
     const items=(n,t)=>n+' '+t+(n===1?'':'s')
     const info=el('strong',items(sources.length,'source')+' · '+items(lines.length,'line')+' · '+items(loads.length,'load'))
     const desc=el('p','Sources at '+[...new Set(sources.map(r=>'bus '+r[0]))].join(', ')+'. Loads of '+loads.slice(0,4).map(([b,p])=>p+' kW at bus '+b).join(', ')+(loads.length>4?' and '+(loads.length-4)+' more':'')+'.')
     const jump=action('See results ↓',()=>go.onclick())
     guide.append(info,desc)
     if(linkedKeys.has('sources'))guide.append(el('p',D.ports(model).map((b,i)=>(i+1)+' · '+b.label).join('   /   ')),el('p','Source assumptions · 100% at 0°. Ratings unchecked.'))
     guide.append(jump)
    }
   }
   if(comparison)comparison()
  }
  function invalidateSync(k){
   if(id!=='battery'||!['upsFrom','upsSeason','upsMinutes','galaxyKW','upsNomHz','upsBand','bypassV','bypassHz','bypassKA','bypassSystem'].includes(k))return
   x.bypassSync='Unconfirmed';x.syncRecord=''
   const sync=editor.querySelector('[data-parameter=bypassSync]')
   if(sync)sync.value='Unconfirmed'
  }
  function invalidate48(k){
   function reset(key){
    x[key]='Unconfirmed'
    const box=editor.querySelector('[data-parameter='+key+']')
    if(box)box.value=x[key]
   }
   if(id==='coord'&&['coordMode','selSweep','selBus','selDown','selUp'].includes(k)){reset('selSame');x.selPairRecord=''}
   if(id==='flash'&&k.startsWith('opt')&&k!=='optVerified')reset('optVerified')
   if(id==='relay'&&(k==='relayMode'||k.startsWith('sel')&&!['selProof','selFaults'].includes(k)))reset('selProof')
   if(id==='flash'&&['timing','volts','bf','gap','hz','config','op','bus','selArc','arcNormal','arcReduced'].includes(k)){
    reset('optVerified');reset('stageCheck');reset('selPath');x.selRecord=''
   }
  }
  function edited(k,v){
   if(x[k]!==v)invalidate48(k)
   if(id==='coord'&&k==='selSame')x.selPairRecord=v==='Confirmed'?Protection48.pairKey(model,x):''
   if(id==='relay'&&k==='selProof')x.selLoadRecord=v==='Confirmed'?Protection48.loadKey(model,x):''
   if(id==='flash'&&k==='selPath')x.selRecord=v==='Confirmed'?Protection48.arcKey(model,{...x,...linked}):''
   invalidateSync(k)
   x[k]=v
   if(id==='battery'&&k==='bypassSync'&&x.upsFrom)x.syncRecord=v==='In sync'?A.extra.syncKey(model,x):''
   if(id==='flash'&&k==='mtzPath')x.mtzRecord=v==='Confirmed'&&x.bus?A.extra.mtzKey(model,x):''
   if(id==='flash'&&['bus','op','hz','volts','bf','config','gap','timing','mtzSpeed','mtzUnit','mtzSensor','mtzIi'].includes(k)){
    x.mtzPath='Unconfirmed';x.mtzRecord=''
    x.t1=x.t2=x.basisKA=x.basisV=''
    if(k==='bus'&&!v)x.op=''
    if(x.timing==='Manual'||k==='op'||k==='hz'){persist();display();return}
   }
   if(k==='genMode'||k==='driveMode'){
    // Keep the existing sizing links out of the standalone record calculation.
    const fields=k==='genMode'?['bus','op','exclude']:['asset','load']
    if(v==='Measured steps'||v==='DC link'){
     x.sizingLinks={references:x.references||[],...Object.fromEntries(fields.map(f=>[f,x[f]||'']))}
     for(const f of fields)x[f]=''
     x.references=[]
    }else if(x.sizingLinks){
     for(const f of fields)x[f]=x.sizingLinks[f]||''
     x.references=x.sizingLinks.references||[]
     delete x.sizingLinks
    }
    x.bound=Object.keys(A.links(id,model,x))
   }
   if(id==='generator'&&k==='genTest'&&!v.startsWith('Cummins ')&&x.testEvent==='Full load off')x.testEvent='Motor start'
   if(id==='drive'&&(k==='asset'||k==='driveMode')&&x.driveMode==='Regeneration'&&x.asset){
    const n=model.nodes.find(n=>n.id===x.asset)
    const motors=model.loads.filter(l=>l.bus===n?.tag&&+l.split===100)
    if(motors.length===1)x.load=motors[0].id
   }
   if(k==='bus'&&id==='generator')x.exclude=''
   if(k==='bus'&&id==='transformer')x.autoBus=false
   if(k==='bus'&&!v&&id==='transformer')x.serviceCase=''
   if(k==='asset'||k==='load'||k==='bus')x.bound=Object.keys(A.links(id,model,x))
   if(k==='asset'&&id==='transformer'&&projectMode){
    const b=D.ports(model).filter(q=>q.n.id===v)
    if(!x.bus||x.autoBus){
     x.bus=b.length===1?b[0].id:''
     x.autoBus=!!x.bus
     if(!x.bus)x.serviceCase=x.op=''
    }
   }
   if(k==='mode'&&v==='Grid'){x.asset='';x.bound=[]}
   if(k==='bus'&&!v&&['transformer','generator','sequence'].includes(id))x.op=''
   if(id==='cable'){
    if(['traySize','family','route'].includes(k)){x.trayR=x.trayX='';if(k!=='traySize')x.traySize='Auto'}
    if(k==='family'&&!CableSheet.routesFor(v).includes(x.route))x.route='Tray'
    if(x.route!=='Tray')x.cover='Open'
    if(x.cover!=='Solid')x.solid=0
   }
   persist()
   if(['genMode','upsCheck','upsFrom','bypassSystem','lhrSheet','dischargeMode','mtzUnit','mtzSensor','mtzSpeed','mtzIi','mlCurve','mlDelay','driveMode','brakeBasis','batteryModel','genTest','testEvent','driveCase','brakeCases','coordMode','optMode','selSignal','selCurve','selNom','relayMode','selSweep','selArc','fuLevels','fuMain','fuFeed','fuBranch','fuPath','downLaw','upLaw','law'].includes(k)){display();return}
   if(['timing','series','tcCase','config','service','basis','application','traySize','loadBasis','energy','asset','method','bus','load','cable','family','route','cover','kind','mode'].includes(k))display()
   else solve()
  }
  const groups={
   flash:{optMode:'Optional mitigation',selArc:'Phase protection',selPath:'Fault path'},
   transformer:{rated:'Operating checks · optional'},
   generator:{genTest:'Prototype data',step:'Incoming step',units:'Generator bank',hz:x.genMode==='Measured steps'?'Measured response':'Transient record · optional'},
   drive:{regenModel:'Regenerative rating',brakeBasis:'Braking event',supply:'Drive ratings',length:'Motor cable and filters',choke:'Power quality · optional',cycle:'Duty cycle'},
   motor:{required:'Mechanical sizing · optional',hz:'Speed and starting',j:'Acceleration and starting data'},
   cable:{family:'Installation',der:'Thermal and starting checks',energy:'Short-time withstand',peEnergy:'Protective earth · optional'},
   sequence:{r2:'Sequence paths',rf:'Fault and time inputs'}
  }
  const extras={
   transformer:[['Unit voltage, loading and losses','rated hv lv feed tap z xr core cu']],
   generator:x.genMode==='Measured steps'?[]:[['Generator response','hz vband fband trace']],
   drive:[['Reactor and harmonic analysis','choke hz spectrum']],
   motor:[['Mechanical sizing','required der ratings'],['Acceleration and torque','j stallTime curve']],
   cable:[['Protective earth thermal check','peEnergy peK peArea']],
   mesh:[['Voltage alerts','low high']],
   flow:[['Individual source voltages','sources']]
  }
  const fold=[...(extras[id]||[]),['Source and revision','evidence']].map(([name,fields])=>({name,fields:fields.split(' ')}))
  if(id==='transformer'&&x.loadBasis!=='A + V')fold[0].fields.push('ph')
  if(id==='transformer'&&x.loadBasis!=='kW + PF')fold[0].fields.push('pf')
  const ordered=defs.filter(([k])=>visible(id,k,shown)),learnable=[]
  for(const [k,label,def,mode] of ordered){
   if(k==='brakeCases'){
    const box=el('section',null,'pwFull pwBrake')
    const selected=Array.isArray(x.brakeCases)?x.brakeCases:[]
    const options=(model.powerStudies?.drive?.cases||[]).filter(c=>c.inputs?.driveMode==='Regeneration'&&c.inputs.asset&&c.inputs.load)
    box.append(el('strong','Simultaneous braking'),el('p',options.length?'Choose one case per drive. Other drives run normally. Use one verified absorption budget for the group.':'In VFD selection, choose Regeneration, link the drive and motor, then save a named case.'))
    for(const name of new Set([...options.map(c=>c.name),...selected])){
     const item=options.find(c=>c.name===name),dx=item?.inputs,drive=model.nodes.find(n=>n.id===dx?.asset)
     const check=el('input'),label=el('label')
     check.type='checkbox';check.checked=selected.includes(name);check.setAttribute('aria-label',name)
     let desc='Review link'
     if(dx)try{const b=D.braking(model,dx);desc=print(-b.kw)+' kW · '+b.seconds+' s'}catch{}
     label.append(check,el('span',(drive?.tag||'Unavailable')+' · '+name),el('small',desc));box.append(label)
     check.onchange=()=>edited('brakeCases',check.checked?[...selected,name]:selected.filter(t=>t!==name))
    }
    editor.append(box);continue
   }
   const group=fold.find(g=>g.fields.includes(k))
   let target=editor
   if(group){
    if(!group.box)group.box=el('div',null,'pwInputs')
    target=group.box
   }
   if(linkedKeys.has(k)&&!Object.hasOwn(linked,k)){
    if(mode==='lines'&&Object.hasOwn(derived,k)){
     const [name,cols]=sheetDefs[id==='flow'?'overrides':k]
     const view=el('section',null,'pwFull')
     view.dataset.readonly=k
     view.append(el('strong',name+' · Linked'))
     const rows=String(derived[k]).split(/\r?\n/).filter(Boolean).map(r=>r.trim().split(/\s+/))
     if(rows.length)table(view,cols.split('|'),rows.map(r=>r.map(v=>v==='-'?'Unchecked':Number.isFinite(+v)?Number(v):v)))
     else view.append(el('p','No lines'))
     target.append(view)
     continue
    }
    const l=el('label',label),input=el('input')
    input.dataset.parameter=k;input.value=derived[k]??'';input.disabled=true
    l.append(el('small',Object.hasOwn(derived,k)?'Linked':'Source unavailable'),input);target.append(l)
    continue
   }
   if(mode==='lines'){
    target.append(sheet(id,k,x,(raw,commit)=>{
     invalidate48(k);x[k]=raw
     if(commit)persist()
     solve()
    }))
    continue
   }
   if(!group&&A.extra?.sections[id]?.[k])target.append(el('div',A.extra.sections[id][k],'pwSub'))
   if(!group&&groups[id]?.[k])target.append(el('div',groups[id][k],'pwSub'))
   const l=el('label',label),choices=optionsFor(id,k,mode,model,x)
   if(k==='selSweep'&&!attached&&!sample&&!model.nodes.length&&x.selSweep!=='Project bus')choices.splice(2)
   let ctrl
   if(choices){
    ctrl=select(choices,x[k],label,v=>edited(k,v))
    if(['fuPath','upsFrom'].includes(mode)&&choices.length===1&&!x[k])continue
    if(['asset','op','bus','exclude','cable','load','serviceCase'].includes(mode)){
     if(mode==='serviceCase'&&choices.length===1&&!x[k])continue
     if(!attached&&!sample&&(choices.length===1||mode==='op'))continue
     l.className='pwWide'
    }
   }else{
    ctrl=el('input')
    if(mode==='text'){
     l.className='pwWide'
     if(['ratings','sizes','resistors'].includes(k))ctrl.placeholder='Separate values with commas'
    }
    else{ctrl.type='number';ctrl.step='any';ctrl.inputMode='decimal'}
    if(id==='demand'&&k.startsWith('factor'))ctrl.placeholder=String(100*(model.factors?.[k.slice(6)]??({C:1,I:.3,S:0,WR:.1})[k.slice(6)]))
    const planning=x.inheritPlanning?.includes(k)?el('small','Project · edit to override'):null
    if(planning)l.append(planning)
    ctrl.value=x[k];ctrl.maxLength=500
    ctrl.oninput=()=>{
     invalidate48(k)
     if(planning){
      x.inheritPlanning=x.inheritPlanning.filter(f=>f!==k)
      planning.textContent='Study override'
     }
     if(id==='flash'&&['volts','bf','gap','hz','mtzIi','mtzSensor'].includes(k)&&x.timing==='MTZ2 H1'){
      x.mtzPath='Unconfirmed';x.mtzRecord=''
      const path=editor.querySelector('[data-parameter=mtzPath]');if(path)path.value='Unconfirmed'
     }
     if(id==='flash'&&['volts','bf','gap'].includes(k)&&x.timing==='Manual'){
      x.t1=x.t2=''
      for(const t of ['t1','t2']){const f=editor.querySelector('[data-parameter='+t+']');if(f)f.value=''}
     }
     invalidateSync(k);x[k]=ctrl.value;solve()
    }
    ctrl.onchange=()=>edited(k,ctrl.value)
    ctrl.onkeydown=e=>{if(e.key==='Enter'&&ctrl.tagName==='INPUT'){e.preventDefault();ctrl.blur()}}
   }
   if(Object.hasOwn(linked,k)){
    ctrl.value=linked[k];ctrl.disabled=true;ctrl.title='Linked to equipment record'
    l.append(el('small','Linked'))
   }
   ctrl.dataset.parameter=k
   if(!ctrl.disabled)learnable.push({key:k,label,control:ctrl})
   l.append(ctrl);target.append(l)
  }
  for(const g of fold){
   if(!g.box?.childElementCount)continue
   const used=g.fields.some(k=>Object.hasOwn(linked,k)||x[k]!=null&&x[k]!==''&&String(x[k])!==String(initial[k]))
   const box=el('details',null,'pwExtra')
   const summary=el('summary',g.name)
   const limits=id==='mesh'&&g.fields.includes('low')
   summary.append(el('small',limits?x.low+'–'+x.high+'%':used?'Entered':'Optional'))
   box.append(summary,g.box)
   box.open=used&&!limits
   if(limits)box.ontoggle=()=>{summary.lastChild.textContent=x.low+'–'+x.high+'%'}
   editor.append(box)
  }
  const guide=el('div',null,'pwGuide')
  if(id==='mesh')card.append(guide)
  const go=action('View results ↓',()=>{
   result.scrollIntoView({block:'start',behavior:'instant'})
   result.focus({preventScroll:true})
  })
  go.className='pwJump'
  result.tabIndex=-1
  if(!sample)learnStudy(card,id,base,x,blockedKeys(x,linked),learnable,false,linked)
  card.append(editor,go)
  if(id==='battery'&&x.upsFrom)card.append(el('p','The project supplies output kW and PF. Leave minutes blank to use the equipment runtime. Select Enter a duty table for multiple intervals.'))
  if(x.asset||Object.keys(linked).length)card.append(el('p','Nameplate fields update with the equipment. Enter any missing values and check the operating assumptions.'))
  const selStudy=x.relayMode==='SEL-751'||x.coordMode===Protection48.mode||x.timing==='SEL-751'
  if(sample&&x.evidence&&['relay','coord','flash'].includes(id))card.append(el('p',x.evidence))
  if(!sample&&selStudy)card.append(el('p',id==='relay'?'Link a single three-phase load only if it represents the maximum current seen by this phase relay. Save a named case to reuse the settings in coordination or arc flash.':id==='coord'?'Save both devices under Relay & CT check first. Use the same current quantity on both sides.':'Save a phase case under Relay & CT check. Use a single utility path with no backfeed. Confirm the installed CT location, relay logic and breaker duty.'))
  if(x.timing==='SEL-751'&&x.optMode==='50PAF + light')card.append(el('p','Use repeated zone tests from fault inception to the output contact. Include light delay, logic and communications. The saved external trip path and breaker times are added once. A relay indication or catalog pickup time alone is insufficient.'))
  const guideText=selStudy&&id==='relay'?'SEL-751 conventional 1 A and 5 A inputs. Use 51 without constant adder or minimum response, and one definite 50 on the same quantity. Include verified CT error, external delays and the maximum breaker interruption time. Verify reset, output wiring and actual trip tests.':
   x.coordMode===Protection48.mode?'The downstream maximum includes the relay and breaker. The upstream minimum is earliest element operation. Enter the required extra time margin. In range mode, upstream current equals downstream current times the selected ratio.':
   x.coordMode===Device48.mode?'Eaton Bussmann 3002, 2017. Compare published ratings for each radial pair at the stated AC voltage and fault duty. Ratios do not establish clearing times.':
   x.genMode==='Measured steps'?'Measured samples at 50 or 60 Hz, with a steady baseline and a settled interval after each event. Recovery is measured at sample times. Events between samples can go undetected. The diesel comparison targets are from Cummins 5544386, Table 2. This comparison cannot establish ISO classification.':
   x.driveMode==='DC link'?'Ideal DC link. Each kW of net input for 1 ms stores 1 joule. Voltage follows ½C(V² − V₀²). Use effective capacitance, actual DC powers and verified voltage limits. The calculation stops at the ceiling and excludes controller and switching dynamics.':basis
  const method=el('details');method.append(el('summary','Calculation basis & limits'),el('p',guideText))
  card.append(method,el('p','Preliminary study · Verify inputs and results before engineering use.','pwNotice'),result)
  result.setAttribute('aria-live','polite')
  if(!sample&&(attached||!['assets','security','demand','flow'].includes(id))){
   const tools=el('div',null,'pwTools')
   const name=el('input');name.placeholder='Case name';name.maxLength=60;name.setAttribute('aria-label','Case name')
   const msg=el('span');msg.setAttribute('role','status')
   const cases=()=>base.powerStudies?.[id]?.cases||[]
   const load=select([['','Saved inputs…'],...cases().map((c,i)=>[String(i),c.name])],'','Saved inputs',v=>{
    if(v==='')return
    for(const k of Object.keys(x))delete x[k]
    Object.assign(x,initial,cases()[+v].inputs);persist();display()
   })
   const save=action('Save case',()=>{
    const text=name.value.trim()
    if(!text||cases().some(c=>c.name.toLowerCase()===text.toLowerCase())){msg.textContent='Enter a unique name.';return}
    try{const z=A.run(id,model,x);if(id==='flash'&&(z.metrics.Review==='HOLD'||z.metrics['Optical review']==='HOLD')){msg.textContent='Confirm the clearing duty before saving.';return}}catch(e){msg.textContent='Resolve inputs before saving.';return}
    const saved={...x}
    if(id==='drive'&&x.driveMode==='Regeneration')saved.savedType=D.braking(model,x).key
    persist({cases:[...cases(),{name:text,inputs:saved}]})
    display()
   })
   tools.append(load,name,save,msg)
   card.append(tools,el('p',projectMode?'Cases save inputs and recalculate against the current model. Use a project revision to keep the original model.':'Named inputs stay on this page until it reloads.'))
   if(cases().length){
    const section=el('details'),panel=el('div')
    section.append(el('summary','Compare with saved inputs ('+cases().length+')'),panel)
    let cache
    comparison=()=>{
     if(!section.open)return
     panel.replaceChildren()
     const calc=(args)=>{
      try{
       const z=A.run(id,model,args)
       return {...z.metrics,Notes:z.notes.join(' ')||'—'}
      }catch(e){return {Review:e.message}}
     }
     cache??=cases().map(c=>calc(c.inputs))
     const all=[calc(x),...cache]
     const rows=[...new Set(all.flatMap(a=>Object.keys(a)))].map(key=>[key,...all.map(a=>a[key])])
     table(panel,['Measure','Working',...cases().map(c=>c.name)],rows)
    }
    section.ontoggle=comparison
    card.append(section)
   }
   if(projectMode){
    const links=el('div',null,'pwLinks')
    for(const [hash,label] of [['equipment','Equipment'],['loads','Load list'],['distribution','Switch cases'],['cables','Cable sizing'],['faults','Feeder impedances']]){
     const a=el('a',label+' ↗');a.href='#'+hash;links.append(a)
    }
    card.append(links)
   }
  }
  solve()
 }
 display()
}
return {mount,forms,example}
})()
