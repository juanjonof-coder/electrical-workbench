// Shared manifest for PowerDesk and the searchable engineering library.
// Reference labels are stable in the original studies. URL identity is tested
// against the relay / fuse calculation modules that also ship independently.
;((root)=>{
'use strict'
const refs={
 'sel-inputs':["SEL-751 · 20260910, inputs, contacts and p. 39","https://selinc.com/api/download/10734?id=10734any#page=39"],
 'sel-manual':["SEL-751 · 20240329 manual, Tables 4.20–4.22 (mirror)","https://globalpowerinc.com/assets/library-tech/inst-manuals/relays/sel/sel-relay-im/sel-751_im_20240329.pdf#page=169"],
 'sel-docs':["SEL-751 · current manufacturer documentation","https://selinc.com/products/751/docs/"],
 'sel-u3':["SEL · U3 injection example, p. 9","https://cdn.selinc.com/assets/Literature/Publications/Technical%20Papers/6110_Understanding_Web.pdf#page=9"],
 'sel-pickups':["SEL · current settings, Table IV","https://selinc.com/api/download/135603/?lang=en#page=5"],
 'sel-optical':["SEL · testing arc protection","https://cdn.selinc.com/assets/Literature/Publications/Technical%20Papers/6909_TechniquesCommissioning_MC_20190404_Web.pdf?v=20191008-203943"],
 'eaton-arc':["Eaton · effect of electrode geometry","https://www.eaton.com/content/dam/eaton/services/eess/eess-documents/eaton-understanding-effect-electrode-configuration-on-incident-energy-and-arc-flash-boundary-wp027022en-us.pdf#page=2"],
 'easypower-stages':["EasyPower · sequential example","https://easypowerdownloads-gmfcfmaebjccfnej.z02.azurefd.net/resources/Practical_Solution_Guide_to_Arc_Flash_Hazards_3rd-Ed.pdf#page=56"],
 'se-xr':["Schneider · test X/R","https://download.se.com/files?p_Doc_Ref=0100DB0501#page=4"],
 'eaton-duty':["Eaton · fault duty","https://www.eaton.com/content/dam/eaton/products/design-guides---consultant-audience/eaton-basics-of-power-system-design-dg081001en.pdf#page=50"],
 'se-ml-x':["Schneider · MicroLogic X","https://productinfo.se.com/micrologicxuserguide/doca0102-micrologic-x/English/DOCA0102EN-12.pdf#page=114"],
 'se-mtz-trip':["Schneider · control units","https://productinfo.se.com/masterpact-mtz/viewer?docidentity=MicrologicXControlUnit-AF3A21C6&extension=xml&lang=en&manualidentity=DocumentTypeProductFamilyNameSpecif-89759F44"],
 'se-mtz-selection':["Schneider · MTZ2 selection","https://productinfo.se.com/masterpact-mtz/viewer/5bec4d46347bdf0001da09b7/5bec4f4a347bdf0001da09db/r/SelectingMasterpactMTZ2MTZ3CircuitB-B2C6C902"],
 'bussmann-example':["Eaton · 3002 fuse examples","https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/technical-literature/bus-ele-br-3002-spd-2017.pdf#page=79"],
 'bussmann-ratio':["Eaton · 3002 ratio table","https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/technical-literature/bus-ele-br-3002-spd-2017.pdf#page=81"],
 'lps-60':["LPS-RK to 60 A · 1001","https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/data-sheets/bus-ele-ds-1001-lps-rk-0-60a.pdf"],
 'lps-600':["LPS-RK 70–600 A · 1002","https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/data-sheets/bus-ele-ds-1002-lps-rk-70-600a1.pdf"],
 'lpj-60':["LPJ to 60 A · 1006","https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/fuses-made-simple/bus-ele-ds-1006-lpj-0-60.pdf"],
 'lpj-600':["LPJ 70–600 A · 1007","https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/data-sheets/bus-ele-ds-1007-lpj-70-600.pdf"],
 'krp-2000':["KRP-C 601–2000 A · 1008","https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/data-sheets/bus-ele-ds-1008-krp-c-601-2000.pdf"],
 'krp-6000':["KRP-C 2001–6000 A · 1009","https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/data-sheets/bus-ele-ds-1009-krp-c-2001-6000.pdf"],
 'frs-60':["FRS-R to 60 A · 1017","https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/data-sheets/bus-ele-ds-1017-frs-r%281-10-60%29a.pdf"],
 'frs-600':["FRS-R 65–600 A · 1018","https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/bussmann-series-branch-circuit-fuses/class-rk5/bus-ele-ds-1018-frs-r-65-600a.pdf"],
 'jks-60':["JKS to 60 A · 1026","https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/data-sheets/bus-ele-ds-1026-jks-1-60a.pdf"],
 'jks-600':["JKS 70–600 A · 1027","https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/fuses-made-simple/bus-ele-ds-1027-jks-70-600a.pdf"],
 'se-ml-p':["Schneider · MicroLogic","https://productinfo.se.com/micrologic_literature/48049-137-05-micrologic-5.0p-and-6.0p-electronic-trip-units-instruction-bulletin/English/48049-137-05-Eng%20%28bookmap%29_0000407232.xml/%24/Long-TimeProtection-BA615E23"],
 'eaton-select':["Eaton · selectivity","https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/molded-case-circuit-breakers/selective-coordination-application-paper-ia01200002e.pdf#page=5"],
 'eaton-lgs':["Eaton · LGS340032GC","https://www.eaton.com/us/en-us/skuPage.LGS340032GC.html"],
 'eaton-qbhw':["Eaton · QBHW2035","https://www.eaton.com/us/en-us/skuPage.QBHW2035.html"],
 'sel-rtac':["SEL · tables 1–2","https://cdn.selinc.com/assets/Literature/Miscellaneous/RTAC%20Library%20Extension%20Manuals/PowerSystemProtection.pdf?v=20181019-202244#page=9"],
 'se-sepam':["Sepam 20 · tripping curves","https://download.se.com/files?p_Doc_Ref=PCRED301005EN&p_File_Name=PCRED301005EN_14.pdf&p_enDocType=User+guide#page=78"],
 'cummins-steps':["Cummins · step limits","https://mart.cummins.com/imagelibrary/data/assetfiles/0058623.pdf#page=8"],
 'cummins-600':["Cummins 600DFGB","https://incal.cummins.com/www/Commercial/Datasheets/Prototype/pts-110.pdf"],
 'generac-300':["Generac SD300","https://legacy.genconnect.generac.com/Media/vwDoc.axd?d=77fb0efd-d292-44b9-91b7-0988470d0b8e"],
 'generac-350':["Generac SD350","https://legacy.genconnect.generac.com/Media/vwDoc.axd?d=2bbfa6e6-0455-4c30-80a9-13a485cdc9e3"],
 'cummins-125':["Cummins 125DGDK","https://incal.cummins.com/www/Commercial/Datasheets/Prototype/pts-149.pdf"],
 'epri-sections':["EPRI · section sizing","https://www.esamtac-training.org/wp-content/uploads/2021/10/EPRI_Stnry_Batt_Guide.pdf#page=161"],
 'se-galaxy':["Schneider · Galaxy VS","https://www.productinfo.schneider-electric.com/galaxyvs_ul/990-91140_master-galaxy-vs-technical-specifications-ul/English/990-91140F_EN.pdf#page=37"],
 'leoch-400':["Leoch LHR12400W","https://www.leoch.com/pdf/reserve-power/agm-vrla/LHR/12V/LHR12400W.pdf"],
 'leoch-360':["Leoch LHR12360W","https://www.leoch.com/pdf/reserve-power/agm-vrla/LHR/12V/LHR12360W.pdf"],
 'csb-1234':["CSB HRL1234W","https://csb-battery.com/wp-content/uploads/2026/03/CSB-Datasheet-HRL1234W-01312026.pdf#page=2"],
 'abb-dc':["ABB · DC link energy","https://library.e.abb.com/public/20be376000f34dd6b9c513580cf56423/Technical_guide_No_8_3AFE64362534_RevC.pdf#page=14"],
 'abb-880':["ABB ACS880-11 · 480 V","https://library.e.abb.com/public/426332acfaff4cb98425edeecedd0831/EN_ACS880-11_HW_H.pdf#page=165"],
 'cummins-regen':["Cummins · regenerative loads","https://www.cummins.com/sites/default/files/2024-08/t030-Liquid-cooled-gen-set-application-manual.pdf#page=44"],
 'se-rating':["Schneider Electric · transformer rating","https://www.electrical-installation.org/enwiki/Choice_of_transformer_rating"],
 'se-bank':["Schneider Electric · compensation","https://www.electrical-installation.org/enwiki/How_to_determine_the_optimum_level_of_compensation%3F"]
}
const index={
 relay:'sel-inputs sel-manual sel-docs sel-u3 sel-pickups',
 flash:'sel-optical eaton-arc easypower-stages sel-inputs se-xr eaton-duty se-ml-x se-mtz-trip se-mtz-selection',
 coord:'bussmann-example bussmann-ratio lps-60 lps-600 lpj-60 lpj-600 krp-2000 krp-6000 frs-60 frs-600 jks-60 jks-600 sel-inputs sel-u3 sel-pickups se-ml-p eaton-select eaton-lgs eaton-qbhw sel-rtac se-sepam',
 generator:'cummins-steps cummins-600 generac-300 generac-350 cummins-125',
 battery:'epri-sections se-galaxy leoch-400 leoch-360 csb-1234',
 drive:'abb-dc abb-880',
 flow:'abb-880 cummins-regen',
 mesh:'abb-880 cummins-regen',
 transformer:'se-rating',
 spectrum:'se-bank'
}

const sources={},topics={}
for(const [study,line] of Object.entries(index)){
 sources[study]=line.split(' ').map(slug=>{
  ;(topics[slug]??=[]).push(study)
  return refs[slug]
 })
}
topics['sel-rtac'].push('relay')
topics['se-sepam'].push('relay')
topics['se-rating'].push('assets')
topics['eaton-duty'].push('duty','sequence')
topics['se-xr'].push('duty','sequence')
topics['se-mtz-selection'].push('duty')
topics['se-galaxy'].push('stages')
topics['cummins-steps'].push('stages')
const open=(id,event)=>'hub.html?study='+id+'&vendor=1'+(event?'&event='+event:'')+'#powerStudies'
const table=(headers,rows)=>({headers,rows})
const records=[]
function register(slug,title,edition,summary,limits,example,table){
 const [source,url]=refs[slug]
 const record={id:'vendor-'+slug,topics:topics[slug],title,edition,source,url,kind:table?'Worked example':'Manufacturer reference',summary,limits}
 if(example)record.example=example
 if(table)record.table=table
 records.push(record)
}
// Only the stated checkpoints are compared to the sources. Incidental
// electrical parameters are explicitly marked illustrative inside each study.
const bankCase=(kw,pf,target,bank)=>({kw,pf,target,bank,volts:400,demand:1000,available:20,
 harmonics:'1 '+kw*1000/(Math.sqrt(3)*400*pf),
 evidence:'Schneider Electric · Fig. L16. '+(kw===500?'The guide rounds 499.5 kW to 500 and uses the 0.93 column for a 0.928 target. ':'')+'Compare Target kvar only. The 400 V bus, 1,000 A demand, 20 MVA supply and fundamental-only current are illustrative.'})
const defaults={
 transformer:{kva:630,lv:410,ph:'3',rated:630,ratings:'630',limit:100,cool:100,growth:0,spare:0,tap:0,loadBasis:'kVA',
 evidence:'Schneider Electric · Fig. A16. Compare secondary A at rated kVA using 410 V no-load voltage. The planning fields model full nameplate utilization.'},
 spectrum:bankCase(85.4,.7,.95,60)
}
// Reproduce the manufacturer's table ordinate in isolation. The 4 kW / 15 min
// duty and 20 blocks let reviewers compare ratings with identical assumptions.
const dischargePoint=(batteryModel,dc,lhrSheet)=>({
 batteryModel,dc,lhrSheet,upsCheck:'Battery duty',dischargeMode:'Peak throughout',
 kw:50,kva:50,eff:100,age:1,temp:1,reserve:0,charge:3.4,standing:0,hours:100,returnFactor:1,
 blocks:20,strings:1,dropV:0,dutyCycle:'15 4 1 0',
 evidence:batteryModel+' · compare only Table W/block at 25 °C. '+(batteryModel.startsWith('Leoch')?'Multiply W/cell by six. ':'')+'The illustrative bank ignores losses and aging. Verify the actual unit, cutoff, charger and inverter.'
})
const alternatives={
 battery:{
  lhr400:['LHR12400W · 2025',dischargePoint('Leoch LHR12400W',204,'2025-03-26 · V3.0')],
  lhr400b:['LHR12400W · 2026',dischargePoint('Leoch LHR12400W',204,'2026-06-11 · V1.0')],
  lhr360:['LHR12360W',dischargePoint('Leoch LHR12360W',200.4)],
  csb:['CSB HRL1234W',dischargePoint('CSB HRL1234W',200.4)]
 },
 spectrum:{industrial:['500 kW compensation',bankCase(500,.75,.93,244)]},
 coord:{selectivity:['Eaton breaker pair',{coordMode:'Eaton LGS + QBHW',branchFault:10.968,lineFault:67,evidence:'Eaton IA01200002E · Table 2. Check exact devices and voltage.'}]},
 generator:{
  sd350:['Generac SD350',{genTest:'Generac SD350',testEvent:'Motor start',pre:0,units:1,startpf:.3,der:100,hz:60,rating:438,engine:350,limit:80,step:110,pf:.9,start:968,dipCap:25,evidence:'Generac 0184380SSD Rev B · 25% motor-start point.'}],
  dgdk:['Cummins 125DGDK',{genTest:'Cummins 125DGDK',testEvent:'Full load off',hz:60,rating:156,engine:125,step:125,pf:.8,pre:0,units:1,limit:100,der:100,start:'',startpf:'',evidence:'Cummins PTS-149a · full-load rejection. Compare prototype data only.'}]
 }
}
register('se-rating','Transformer output at full load','Electrical Installation Guide · Fig. A16',
 'A three-phase 630 kVA transformer gives 887.15 A at 410 V. Compare the secondary current in the rating table with the published 887 A.',
 'Use the no-load line voltage from this reference. No allowance for growth or derating is included in the comparison.',open('transformer'),
 table(['Rating (kVA)','Line (V)','Published (A)','Calculated (A)'],[[630,410,887,887.15]]))
register('se-bank','Supermarket and industrial power factor correction','Electrical Installation Guide · Fig. L16 · 2026-08-05',
 'The supermarket draws 122 kVA at 0.70 PF. Its 85.4 kW load needs 59.06 kvar to reach 0.95 PF. The guide selects a 60 kvar bank. The 500 kW example is also available in the study.',
 'The industrial example follows the guide’s rounded 500 kW and 0.93 column for a 0.928 target. Its published 244 kvar uses the rounded multiplier of 0.487. Verify harmonics, resonance and switching before selection.',open('spectrum'),
 table(['kW','PF now','PF target','Calculated kvar','Published bank kvar'],[[85.4,.70,.95,59.06,60],[500,.75,.93,243.35,244]]))

register('sel-inputs','SEL-751 input and output limits','Data sheet · 2026-09-10 · p. 39',
 'Review current input limits, contact type and timing tolerances before comparing relay operation to clearing.',
 'The model covers conventional 1 A or 5 A inputs. Supply the installed ordering code, firmware, CT accuracy and complete trip path.',open('flash','sel'))
register('sel-manual','SEL-751 inverse-time curve families','Instruction manual · 2024-03-29 · Tables 4.20–4.22',
 'The study evaluates U1–U5, C1–C5 and E1–E3 with the additional time and minimum response settings at zero.',
 'This link points to a mirror. Verify the applicable revision with SEL. Check timing bounds and the CT operating range.')
register('sel-docs','SEL-751 documentation by revision','Manufacturer document index',
 'Match the relay firmware and installed hardware before checking the enabled 50 and 51 functions.',
 'Obtain the unit settings export, logic equations, wiring and tested breaker opening and interruption times.')
register('sel-u3','Inverse-time injection checkpoints','SEL 6110 · p. 9',
 'The U3 example uses a 4.7 time dial. In the study, a 120:1 CT and 0.5 A secondary pickup convert each test multiple to an illustrative primary current.',
 'These are nominal inverse-element times. Do not use them as total clearing times.',open('relay'),
 table(['Pickup multiple','Study primary A','Nominal s'],[[2,120,6.53],[5,300,1.21],[8,480,.74]]))
register('sel-pickups','Phase protection on two feeders','SEL 135603 · Table IV',
 'The saved comparison uses R4 downstream and R2 upstream. Check the time interval at each through current after accounting for the breaker.',
 'The 500/5 CTs, 50 ms breaker times, device model and fault sweep are illustrative.',open('coord','sel'),
 table(['Relay','51 primary A','U3 dial','50 primary A'],[['R4',250,.5,900],['R2',300,.9,1120]]))
register('sel-optical','Optical arc detection commissioning','SEL 6909 · 2019',
 'Review sensor coverage, current supervision and commissioning tests when comparing an optical trip to current-only protection.',
 'Provide a tested zone reference and maximum total contact timing for each pickup case. Coverage and operation cannot be inferred.')
register('sel-rtac','SEL inverse curve coefficients','Power System Protection · Tables 1–2',
 'Reference coefficients for checking inverse-time calculations and pickup multiples.',
 'Confirm the installed relay curve name, dial convention, minimum response and time adder.',open('coord'))
register('se-sepam','Sepam 20 operating curves','PCRED301005EN · p. 78',
 'Compare the selected inverse-time law and time setting with the manufacturer curve.',
 'Verify the actual protection function, time base and relay revision. The curve alone excludes breaker interruption.')
register('eaton-arc','480 V arc energy by electrode geometry','WP027022EN · Tables I, II and V',
 'Compare the three electrode arrangements at 50 kA bolted current, a 32 mm gap, 508 × 508 mm enclosure face and a 609.6 mm working distance.',
 'The 2,000 ms duration applies only to this benchmark. Changing geometry requires both clearing times to be reviewed.',open('flash','eaton'),
 table(['Geometry','Arc kA','Energy (cal/cm²)'],[['VCB',30.6,105],['VCBB',35,145.3],['HCB',30.1,188.6]]))
register('easypower-stages','Successive removal of fault sources','Practical Solution Guide · 3rd ed. · Fig. 4.4',
 'The worked example uses remaining three-phase duties of 7.208, 4.058 and 3.998 kA as sources clear.',
 'Times and geometry are illustrative. Verify stage order and cumulative interruption times separately for normal and reduced arcs.',open('flash','stages'))
register('se-xr','Fault duty and test X/R','Schneider Electric 0100DB0501 · p. 4',
 'Compare system X/R with the interrupting test basis before using the breaker rating.',
 'An RMS fault magnitude by itself does not establish compliance with making or interrupting duty.')
register('eaton-duty','Short-circuit rating basis','Eaton DG081001EN · p. 50',
 'Review the duty definition and available current at the actual installation point.',
 'Check the service voltage, prospective asymmetry, interrupting device and assembly ratings separately.')
register('se-ml-x','MicroLogic X instantaneous timing','DOCA0102EN-12 · pp. 114–115',
 'The MTZ2 H1 screen checks the normal and reduced currents against the supported instantaneous operating band.',
 'Outside that band, obtain the applicable total clearing curve. Confirm sensor, speed, instantaneous setting and current path.',open('flash'),
 table(['Supported instantaneous mode','Maximum break ms'],[['Standard',50],['Fast',30]]))
register('se-mtz-trip','MasterPacT MTZ control unit selection','Schneider Electric · product family guide',
 'Identify the installed MicroLogic X unit before selecting a timing method.',
 'Verify the trip unit, sensor rating, instantaneous function and operating mode in the field.')
register('se-mtz-selection','MasterPacT MTZ2 and MTZ3 ratings','Schneider Electric · selection guide',
 'Use the actual frame, interrupting class and system voltage to identify the relevant product data.',
 'Bifilar limits this timing screen to a supported MTZ2 H1 configuration. Other classes need separate data.')
register('se-ml-p','MicroLogic 5.0P and 6.0P long-time points','Schneider Electric 48049-137-05',
 'Select the pickup fraction, curve and delay to compare operating bands at published current multiples.',
 'The study uses discrete long-time points. Supply short-time, instantaneous, ground-fault and complete clearing bands separately.')
register('eaton-select','Eaton LGS and QBHW selectivity','IA01200002E · Table 2',
 'Compare branch fault duty with the pair limit. Check each breaker interrupting rating separately.',
 'The pair check applies only to the stated ratings and system configuration. It supplies no time-current envelope.',open('coord','selectivity'),
 table(['Branch duty kA','Pair limit kA','Margin kA'],[[10.968,14.4,3.432]]))
register('eaton-lgs','Upstream LGS340032GC','Eaton · catalog entry',
 'Identify the exact upstream catalog number in the LGS and QBHW coordination check.',
 'Confirm poles, voltage, frame, trip unit and rating. The selectivity limit comes from the pair table.')
register('eaton-qbhw','Downstream QBHW2035','Eaton · catalog entry',
 'Identify the exact branch device when checking interrupting and pair ratings.',
 'Verify installed poles and voltage. The catalog entry alone cannot establish selectivity.')
register('bussmann-example','Original fuse combination','Eaton Bussmann 3002 · 2017 · p. 79',
 'The original 800 A KRP-C-SP, 400 A FRS-R and 200 A FRS-R chain fails the first pair ratio in the example.',
 'Only the specified fuse classes, ratings, voltage and duty are screened. The example does not provide clearing times.',open('coord','original'))
register('bussmann-ratio','Low-Peak fuse coordination','Eaton Bussmann 3002 · Fig. 4.2.5.a',
 'Compare each upstream to downstream ampere ratio against the corresponding minimum. The fully upgraded chain meets both ratio checks.',
 'Check all pairs and individual ratings. Blank table entries remain unsupported. Use separate data for melting time and total clearing.',open('coord','fuses'),
 table(['Upstream','Downstream','Actual ratio','Minimum ratio'],[['KRP-C-SP 800 A','LPS-RK-SP 400 A',2,2],['LPS-RK-SP 400 A','LPS-RK-SP 200 A',2,2]]))
for(const slug of index.coord.split(' ').slice(2,12)){
 const [title,no]=refs[slug][0].split(' · ')
 register(slug,'Bussmann '+title,'Eaton data sheet '+no,
  'Check the current range, exact part number, AC voltage and interrupting rating for this fuse family.',
  'Ratios depend on the ordered pair. A single product sheet cannot establish selectivity or arc clearing time.',
  slug==='lps-600'?open('coord','partial'):undefined)
}
register('cummins-steps','Generator load-step acceptance','Cummins · load steps · p. 8',
 'The study compares voltage and frequency extremes with recovery limits over recorded load transitions.',
 'The sample trace is illustrative. Obtain synchronized field records, test bands, sequence and operating conditions for the installed set.',open('generator','steps'))
register('cummins-600','600DFGB prototype response','Cummins PTS-110C · 60 Hz',
 'Full-load application and rejection for the prototype fitted with a VTA28-G5 and HC6G alternator.',
 'Compare only the documented events on the tested combination. A different alternator, governor, temperature or initial load requires additional data.',open('generator','prototype'),
 table(['Step','Voltage deviation (%)','Recovery (s)','Frequency deviation (%)','Recovery (s)'],[['On',-20,3.7,-7.2,8.8],['Off',17.7,1.1,3.1,1.8]]))
register('cummins-125','125DGDK prototype response','Cummins PTS-149a · 60 Hz',
 'The example checks full-load rejection on the 6BTA5.9-G3 and UC3E prototype.',
 'Check exact alternator, regulator and initial load. These results cannot predict intermediate steps.',open('generator','dgdk'),
 table(['Step','Voltage rise (%)','Recovery (s)','Frequency rise (%)','Recovery (s)'],[['Off',23.3,.8,4.67,.9]]))
for(const [model,doc,kva,dip,recovery,event] of [[300,'0184370SSD',958,16,4.6],[350,'0184380SSD',968,33,4,'sd350']]){
 register('generac-'+model,'SD'+model+' motor starting','Generac '+doc+' Rev B · 277/480 V · 60 Hz',
  'Compare a motor start at 0.30 lagging PF with no preload. Check the full-load unity PF step separately.',
  'Use the tested alternator and specified standby duty. These checkpoints do not define the voltage trajectory.',open('generator',event),
  table(['Motor dip (%)','Start limit (kVA)','Unity PF step dip (%)','Step recovery (s)'],[[25,kva,dip,recovery]]))
}
register('epri-sections','Variable battery discharge','EPRI stationary battery guide · PDF p. 161',
 'The example splits a changing duty into load sections, then checks the limiting cumulative requirement.',
 'This is an illustrative duty. Verify inverter efficiency, cell endpoint, temperature, aging and the exact battery revision.',open('battery','variable'))
register('se-galaxy','Galaxy VS external battery bypass','Schneider Electric 990-91140F-001 · pp. 37–38',
 'Compare a 480 V UL installation with the bypass supply limits for the selected unit.',
 'Check site topology, grounding, neutral current, synchronization, transfer logic and upstream protection independently.',open('battery','bypass'))
register('leoch-400','LHR12400W constant-power discharge','Leoch V3.0 · 2025-03-26 and V1.0 · 2026-06-11',
 'A 15-minute discharge to 1.70 V per cell at 25 °C gives different watts per cell across revisions.',
 'The supplier may replace the PDF at the same address. Match the actual sheet to the installed battery before using a point.',open('battery','lhr400'),
 table(['Revision','W per cell','W per block'],[['2025-03-26 · V3.0',393.9,2363.4],['2026-06-11 · V1.0',383.8,2302.8]]))
register('leoch-360','LHR12360W constant-power discharge','Leoch V3.0 · 2025-03-26',
 'At 25 °C, the 15-minute discharge point at 1.67 V per cell is 360 W per cell.',
 'Match the revision and endpoint. Apply the actual battery temperature, degradation and load profile.',open('battery','lhr360'),
 table(['Minutes','V per cell','W per cell','W per block'],[[15,1.67,360,2160]]))
register('csb-1234','HRL1234W constant-power discharge','CSB RA260131 · p. 2',
 'At 25 °C, the 15-minute discharge point at 1.67 V per cell is 213 W per 12 V block.',
 'This value is per block. Confirm the exact revision, cells per block and discharge temperature.',open('battery','csb'),
 table(['Minutes','V per cell','W per block'],[[15,1.67,213]]))
register('abb-dc','Braking energy in the DC link','ABB 3AFE64362534 Rev C · p. 14',
 'An illustrative 5 mF capacitor starts at 565 V. Compare its energy headroom to 735 V with the energy returned by a 90 kW drive over 10 seconds.',
 'Use measured capacitance, drive thresholds, actual braking profile and chopper or regenerative limits for a site study.',open('drive','dc'))
register('abb-880','ACS880-11 regenerative drive','ABB ACS880-11 hardware manual H · pp. 165–166',
 'For the 124A-5 at 480 V, compare the heavy-duty output and rated input limits. The sample returns 55.29 kW for 30 seconds using illustrative efficiencies.',
 'Verify signed current, overload duty, thermal derating and utility export permission. Efficiency and sink capacity are example values.',open('drive'),
 table(['Shaft (kW)','Motor efficiency (%)','Return efficiency (%)','Export (kW)','Energy (kWh)'],[[60,95,97,55.29,.46075]]))
register('cummins-regen','Overlapping regenerative loads','Cummins T-030 · p. 44',
 'Compare simultaneous drive exports at the source. The illustrative 40 and 50 kW overlap lasts 10 seconds and returns 0.25 kWh.',
 'Check coincident loads, measured regeneration, engine reverse-power limits, protection settings and alternate paths.',open('flow'))
if(typeof module!=='undefined'&&module.exports){
 Object.defineProperties(records,{sources:{value:sources},defaults:{value:defaults},alternatives:{value:alternatives}})
 module.exports=records
}else{
 root.BFVendorData=records
 root.BFVendorSources=sources
 root.BFVendorExamples={defaults,alternatives}
}
})(typeof window!=='undefined'?window:globalThis)
