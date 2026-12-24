// Selected checks from published-network, published-equipment, published-wiring
// and published-protection. Each comparison applies only to the stated output.
const evidence=[
 {
  id:'assets',title:'Equipment ratings',kind:'Rating check',
  source:'Schneider Electric · EE75T3H',url:'https://www.se.com/ca/en/product/EE75T3H/transformer-dry-type-75kva-3-phase-480v-delta-primary-208y-120v-secondary-20d-150c-rise/',
  check:'At 75 kVA, the 480 V primary draws 90.21 A and the 208 V secondary supplies 208.18 A at full load.',
  scope:'Three-phase nameplate currents. The test also checks that missing loss data stays flagged.'
 },
 {
  id:'security',title:'Loss of supply',kind:'Derived case',
  source:'Riello UPS · Data center redundancy, p. 4',url:'https://www.riello-ups.com/uploads/file/393/3393/Riello_UPS_WhitePaper_UPS_for_DataCenter_06-20_EN_.pdf#page=4',
  check:'With one 500 kVA unit offline, a three-unit bank serves 1,000 kVA with zero spare capacity.',
  scope:'The quick check assumes identical units. The full study separately simulates feeder outages on the 69 kW demand case.'
 },
 {
  id:'demand',title:'Diversified demand',kind:'Worked example',
  source:'Schneider Electric · Installation Guide, Fig. A12',url:'https://www.electrical-installation.org/enwiki/Diversity_factor',
  check:'Applying a 0.46 factor to 25 apartments at 6 kVA each reduces 150 kVA connected to 69 kVA coincident.',
  scope:'Balanced aggregate with equal power factors. Individual phase imbalance remains outside this case.'
 },
 {
  id:'transformer',title:'Transformer selection',kind:'Worked example',
  source:'Schneider Electric · FA101694',url:'https://www.se.com/us/en/faqs/FA101694/',
  check:'A 175 A, 208 V three-phase load needs 63.05 kVA. The next size in the example is 75 kVA.',
  scope:'The single-phase 240 V example selects 50 kVA. Both use full availability and zero growth or reserve.'
 },
 {
  id:'generator',title:'Generator capacity',kind:'Rating check',
  source:'Caterpillar · 3516B technical sheet, pp. 11–12',url:'https://emc.cat.com/n/api/pubdirect?media_string_id=SS-11504423-18331799-075.pdf#page=11',
  check:'The 400 V set delivers 2,000 kW at 0.8 PF. The starting check accepts 8,269 skVA and flags 8,270 skVA for one unit.',
  scope:'The starting limit comes from the 30% dip rating. The test assumes a starting PF and does not simulate voltage recovery.'
 },
 {
  id:'motor',title:'Motor torque and acceleration',kind:'Worked example',
  source:'ABB · Technical guide 7, examples 3.3–4.1',url:'https://library.e.abb.com/public/e555e5106a3c44e882f48b75a44f6807/Technical_guide_No_7_3AFE64362569_RevD_EN_lowres.pdf#page=13',
  check:'At 1,480 rpm, 15 kW gives 96.8 N·m. A separate acceleration case reproduces 500 to 1,000 rpm in 10 s within 0.01 s.',
  scope:'The acceleration segment assumes constant torque and 3 kg·m² inertia. Starter transitions require a separate check.'
 },
 {
  id:'drive',title:'VFD input current',kind:'Worked example',
  source:'Control Techniques · CTAN177, p. 2',url:'https://scigate.com.sg/images/stories/scigate/products/control/Digitax%20ST/Digitax%20ST-%20B/Option%20Modules/Unidrive%20SP/CTAN177%20-%20The%20Input%20and%20Output%20Current%20and%20Power%20Required%20for%20an%20AC%20Drive.pdf#page=2',
  check:'A 50 hp motor on a 480 V drive draws an estimated 50.565 A at the supply.',
  scope:'Uses the shaft-power method and a 1.06 harmonic multiplier. This comparison covers full-speed current only.'
 },
 {
  id:'cable',title:'Cable sizing',kind:'Worked example',
  source:'David A. Snyder · E426, example 11',url:'https://pdhonline.com/courses/e426/e426content.pdf#page=51',
  check:'For 150 A over 500 ft, the drop falls from 12.26 V on 3/0 AWG to 10.52 V on 4/0 AWG, below the 12 V limit.',
  scope:'Balanced 480 V load at 0.8 PF. The comparison uses the example’s conductor impedances.'
 },
 {
  id:'raceway',title:'Raceway fill',kind:'Worked example',
  source:'EC&M · Sizing a raceway',url:'https://www.ecmweb.com/national-electrical-code/qa/article/20900934/code-qa-sizing-a-raceway',
  check:'Five THHN conductors occupy 2.6162 in² against a 2.907 in² allowance in trade size 3 Schedule 40 PVC.',
  scope:'Equivalent circular diameters preserve listed areas. Pulling tension and bend geometry require separate checks.'
 },
 {
  id:'ground',title:'Ground potential rise',kind:'Worked example',
  source:'IEEE Std 80-2000 · Annex B.2',url:'https://standards.ieee.org/ieee/80/225/',
  check:'The 70 m square grid with 20 rods gives 2.753 Ω and 5,252 V at 1,908 A.',
  scope:'The historical example rounds resistance to 2.75 Ω first, giving 5,247 V. Uniform soil is assumed.'
 },
 {
  id:'flow',title:'Radial load flow',kind:'Worked example',
  source:'DTU · Distribution reconfiguration, Table 4.2',url:'https://backend.orbit.dtu.dk/ws/portalfiles/portal/127819197/report_reconfiguration_networks_final.pdf#page=37',
  check:'On the original 33-bus feeder, losses are 202.677 kW and the minimum voltage is 11.560 kV at bus 18.',
  scope:'The two solvers agree across three layouts. The third layout differs from the published minimum voltage.'
 },
 {
  id:'sequence',title:'Sequence faults',kind:'Worked example',
  source:'Schneider Electric · Installation Guide, Fig. G37',url:'https://fr.electrical-installation.org/frw/images/0/0a/G-Sizing-and-protection-of-conductors.pdf#page=28',
  check:'The four 420 V fault points give 26.44, 22.51, 7.58 and 3.28 kA using the listed resistance and reactance.',
  scope:'The printed current labels differ by up to 2.6%. The check uses the impedance calculation at each point.'
 },
 {
  id:'coord',title:'Protection coordination',kind:'Worked example',
  source:'SEL · Simultaneous feeder faults, Figs. 5–6',url:'https://selinc.com/api/download/7274/?lang=en#page=4',
  check:'The two operating-time differences are 0.13 s and 0.18 s. Both fall short of the 0.30 s test target.',
  scope:'These are inverse-element times. Breaker delay would reduce the available margin further.'
 },
 {
  id:'relay',title:'Inverse-time relay response',kind:'Worked example',
  source:'SEL · Technical paper 6110, p. 9',url:'https://cdn.selinc.com/assets/Literature/Publications/Technical%20Papers/6110_Understanding_Web.pdf#page=9',
  check:'At 2, 5 and 8 times pickup, the U3 curve gives 6.53, 1.21 and 0.74 s.',
  scope:'The first measured trip was 6.419 s. The curve starts from reset and cannot reproduce residual memory between injections.'
 },
 {
  id:'segments',title:'Cable route sections',kind:'Derived case',
  source:'Mike Holt · Figure 310-44',url:'https://www.mikeholt.com/instructor2/img/product/pdf/1769018196.pdf#page=16',
  check:'For five 3/0 THWN-2 copper conductors in a 24 in nipple, the 225 A insulation limit becomes 200 A at 75 °C terminals.',
  scope:'The terminal cap is a separate test assumption. A 2.1 ft ordinary conduit section gives 180 A under the test conditions.'
 },
 {
  id:'bond',title:'Equipment grounding conductor',kind:'Worked example',
  source:'David A. Snyder · E426, example 11',url:'https://pdhonline.com/courses/e426/e426content.pdf#page=52',
  check:'Upsizing the phase conductors from 3/0 to 4/0 AWG increases the screened grounding conductor from 6 to 4 AWG.',
  scope:'The test uses the actual area ratio of 211,600 to 167,800 circular mils and a 200 A protective device.'
 },
 {
  id:'earth',title:'Touch and step voltage',kind:'Worked example',
  source:'M. Popov · Power System Grounding, Fig. 12',url:'https://pure.tue.nl/ws/portalfiles/portal/4271800/579325.pdf#page=58',
  check:'Adding 20 rods reduces mesh voltage from 1,002 V to 749 V, below the calculated 838 V touch limit.',
  scope:'Uniform soil and 0.5 s shock duration. Rounding intermediate factors in the reference changes the result by up to a few volts.'
 },
 {
  id:'hrg',title:'High-resistance grounding',kind:'Worked example',
  source:'Plant Services · High-resistance grounding',url:'https://www.plantservices.com/equipment/electrical-systems/article/11334877/electrical-safety-mitigate-arc-flash-risk-high-resistance-grounding-can-reduce-the-chances-of-arc-flash-hazard-and-downtime-plant-services',
  check:'A direct 5 A neutral resistor on a 480 V system requires 55.4 Ω and dissipates 1.386 kW at nominal voltage.',
  scope:'Separate charging-current trials use 2.2 A and 5.1 A. The higher value triggers a hold.'
 },
 {
  id:'flash',title:'Arc flash',kind:'Worked example',
  source:'IEEE Std 1584-2018 · Annex D',url:'https://standards.ieee.org/ieee/1584/5802/',
  check:'Reduced arcing current governs both examples. Incident energy reaches 53.156 J/cm² at 480 V and 13.343 J/cm² at 4.16 kV.',
  scope:'Uses the published geometry and clearing times. Site-specific timing, operating conditions and PPE require separate review.'
 },
 {
  id:'duty',title:'Equipment fault duty',kind:'Derived case',
  source:'Eaton and IAEI · HVAC short-circuit ratings, Fig. 1',url:'https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/published-works/bus-ele-p71-77-dan-neeser-september-october-2018.pdf#page=6',
  check:'A 5 kA assembly rating falls 8.7 kA short of the 13.7 kA available fault current.',
  scope:'The fault level sets the equivalent source. The published example does not establish the site X/R ratio.'
 },
 {
  id:'branch',title:'Motor branch circuit',kind:'Worked example',
  source:'EC&M · Single continuous-duty motor',url:'https://www.ecmweb.com/national-electrical-code/qa/article/21143458/code-qa-sizing-circuit-conductors-for-a-single-continuous-duty-motor',
  check:'The 7.5 hp motor requires 27.5 A of conductor ampacity. A 30 A conductor leaves 2.5 A of margin.',
  scope:'The case uses 22 A full-load current and 60 °C terminals. The protective-device limit is a supplied input.'
 },
 {
  id:'spectrum',title:'Transformer harmonics',kind:'Worked example',
  source:'Eaton · CA009002EN, p. 3',url:'https://www.eaton.com/content/dam/eaton/products/design-guides---consultant-audience/eaton-dtdt-specialty-design-guide-ca009002en.pdf#page=3',
  check:'For 90 A fundamental, 30 A third and 20 A fifth harmonic, the K factor is 2.62 on a 100 A rated winding.',
  scope:'Using measured RMS current instead gives a harmonic loss factor of 2.787. The two current bases answer different questions.'
 },
 {
  id:'stages',title:'Load pickup and transfer',kind:'Derived case',
  source:'Caterpillar · LEXE22885, Table 2',url:'https://emc.cat.com/n/api/pubdirect?media_string_id=LEXE22885-',
  check:'The 2,500 kVA example reaches 37%, 63%, 84% and 100% load in four steps.',
  scope:'The test assumes 400 V and 0.8 PF. It checks the sequence of loads, without assigning a transient performance class.'
 },
 {
  id:'battery',title:'UPS battery duty',kind:'Derived case',
  source:'BHEL · Udangudi UPS specification, pp. 62–63',url:'https://cgispburg.gov.in/pdf/Tenderdocument-30-05-2023.pdf#page=62',
  check:'At 1.85 V per cell and 90% inverter efficiency, the 5, 75 and 180 kVA cases draw 43.68, 200.20 and 480.48 A DC.',
  scope:'Uses the tender’s end-voltage formula. Final battery capacity depends on discharge curves and temperature correction.'
 },
 {
  id:'window',title:'Motor protection window',kind:'Derived case',
  source:'ABB · REM 610 manual, §5.2.3',url:'https://library.e.abb.com/public/5692f43337c29fd9c1257b1300569fae/REM610_tech_752263_ENd.pdf#page=141',
  check:'At 9,900 A, a 20 s trip leaves 11 s after the 9 s start and 1 s before the 21 s stall limit.',
  scope:'One current point with approximate cold-trip time. A full curve and interruption time are still needed.'
 },
 {
  id:'supports',title:'Tray support loading',kind:'Derived case',
  source:'OBO Bettermann · Cable tray system selection',url:'https://www.obo-bettermann.com/en-xi/know-how/guide/kts-guide/system-selection',
  check:'A 50 kg/m distributed load over 1 m gives 0.49 kN, within 0.01 kN of the published rounded value.',
  scope:'Unit conversion on an assumed span. The actual support layout and structural capacity require separate verification.'
 },
 {
  id:'mesh',title:'Parallel sources and loops',kind:'Derived case',
  source:'DTU · Distribution reconfiguration, Table 4.2',url:'https://backend.orbit.dtu.dk/ws/portalfiles/portal/127819197/report_reconfiguration_networks_final.pdf#page=37',
  check:'The third 33-bus layout gives 139.978 kW loss and 11.917 kV minimum at bus 32.',
  scope:'DTU reports 11.897 kV. A second publication supports 0.9413 pu, or 11.917 kV. This discrepancy remains open. All three benchmark layouts are radial.'
 }
]
