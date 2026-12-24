// Scope of Bifilar's calculation paths. References are lookup cues, never a
// claim that every clause, edition or catalog entry is loaded or enforced.
// "missing" distinguishes extension work from "inputs" for a specific job.
;((root)=>{
 'use strict'
 const row=(available,missing,inputs,...references)=>Object.freeze({available,missing,inputs,references:Object.freeze(references)})
 const scope=Object.freeze({
  assets:row(
   'Checks tags, nameplate fields, source revisions and selected rating conflicts.',
   'No complete model catalog or automatic validation against certified drawings.',
   'Equipment tags, models, rated values, drawing numbers, revisions and verification status.',
   'Schneider EE75T3H','NEC 110.3','NEC 110.4'),
  security:row(
   'Compares radial switching cases and individual outages for lost load and overloads.',
   'Automatic restoration, interlock sequencing and battery ride-through are outside this model.',
   'Source availability, normally open ties, allowed switching states, critical loads and path ratings.',
   'Riello UPS redundancy','NEC Articles 700, 701 and 702'),
  demand:row(
   'Sums kW and kvar by supply for connected, operating, seasonal and peak cases.',
   'Measured interval profiles, phase imbalance and automatic noncoincidence rules are outside this model.',
   'Assignments, input or shaft ratings, PF, efficiency, duty by season, service factors and planning allowances.',
   'Schneider Installation Guide Fig. A12','NEC 430.24'),
  transformer:row(
   'Selects candidate kVA and checks currents, approximate regulation, losses and infinite-source fault duty.',
   'Needs winding-specific inrush and damage curves, thermal aging models and a verified range of cooling ratings for wider coverage.',
   'Demand, growth, loading limit, winding voltages, taps, kVA options, cooling, impedance, X/R and loss report.',
   'Schneider FA101694','IEEE C57.12.00','NEC Article 450'),
  generator:row(
   'Checks running and starting capacity, identical banks, selected prototype points and measured recovery traces.',
   'No predictive AVR or governor model. Additional sets need preload-dependent step curves and motor-start dip and recovery traces.',
   'Engine and alternator, duty, site derating, preload, step kW and starting kVA, permitted dip and recovery bands.',
   'Cummins 600DFGB','Cummins 125DGDK','Generac SD300','Generac SD350','NEC Article 445'),
  motor:row(
   'Estimates electrical input, slip, torque, starting duty and acceleration from torque curves.',
   'Needs voltage-dependent current and torque curves, thermal limits and starter transition models for detailed starting analysis.',
   'Shaft load, PF, efficiency, rated speed, poles, starter, inertia, speed and torque points, hot stall time.',
   'ABB Technical Guide 7','NEC Article 430'),
  drive:row(
   'Checks motoring duty and overload, selected ACS880-11 reverse-power cases and ideal DC-link energy.',
   'Other drive families need four-quadrant limits, overload recovery, chopper thresholds and resistor thermal curves. No reflected-wave model.',
   'Drive code, input and motor ratings, lead length, duty cycle, brake intervals, return limits and source absorption.',
   'ABB ACS880-11','ABB Technical Guide 8','Control Techniques CTAN177','UL 61800-5-1'),
  cable:row(
   'Compares ampacity, running and starting drop and phase and protective conductor thermal withstand.',
   'Needs product-specific thermal constants and device let-through curves. No buried duct-bank or medium-voltage thermal solver.',
   'Construction, actual route, ampacity basis, start current and PF, fault division, clearing time or let-through energy and material constant.',
   'NEC 310.16','NEC 310.17','NEC 392.80','IEEE 835'),
  raceway:row(
   'Compares cable area, spacing, reserve and mass against supplied tray or conduit dimensions.',
   'No complete cable diameter and raceway dimension catalog, pulling-tension model or sidewall-pressure analysis.',
   'Counts, cable diameters and weights, usable dimensions, divider width, fill allowance and reserve.',
   'NEC Chapter 9','NEC 392.22'),
  ground:row(
   'Estimates ground return duty, charging and resistor current, uniform-soil grid resistance and potential rise.',
   'Multilayer soil and transferred potentials require separate modeling. Use the grid study for mesh and step screening.',
   'Grounding arrangement, path impedance, charging current, grid dimensions, soil resistivity and actual grid injection.',
   'IEEE 80','IEEE 81','NEC Article 250'),
  flow:row(
   'Solves balanced radial AC networks with transformer taps, converter loads, losses and selected braking cases.',
   'No unbalanced phase model, voltage-controller dynamics, shunt network or automatic source dispatch.',
   'Active paths, source voltage, bus bases, taps, branch R and X, selected load case, converter losses and voltage limits.',
   'Baran and Wu 33-bus feeder','DTU Table 4.2'),
  sequence:row(
   'Calculates four fault types from sequence equivalents, including residual current, first peak and DC offset estimates.',
   'No automatic zero-sequence network construction or time-dependent machine and inverter fault decay.',
   'Positive, negative and zero-sequence impedances, transformer connections, neutral path, source states and fault impedance.',
   'Schneider Installation Guide Fig. G37','IEEE C37.010'),
  coord:row(
   'Compares clearing and operating envelopes, SEL-751 pairs and selected Eaton, Bussmann and Schneider cases.',
   'Needs minimum and maximum time-current curves, full clearing bands and tested selectivity matrices for unlisted pairs. No breaker-failure simulation.',
   'Catalog numbers, settings, CTs, path currents at minimum and maximum faults, clearing times, current ratios and required interval.',
   'Eaton IA01200002E','Bussmann 3002','Schneider 48049-137-05','SEL-751'),
  relay:row(
   'Checks 50 and 51 response, CT burden and selected SEL-751 phase, residual or neutral timing bounds.',
   'No transient CT saturation, directional, differential or programmable logic simulation. Other relay models need firmware-specific curves and tolerances.',
   'Installed firmware, setting group, CT ratio and excitation, burden, fault currents, pickups, dials, output and interruption delays.',
   'SEL-751','SEL paper 6110','Sepam Series 20'),
  segments:row(
   'Checks one single-core trial across tray, covered, spaced, conduit, flex and short independent raceway sections.',
   'No automatic routing or installation eligibility check. Complete AC impedance data by spacing and raceway are still needed.',
   'Fixed size, sets, section lengths, cover and spacing, temperatures, current-carrying conductor counts, R and X and fault duty.',
   'NEC 310.15','NEC 392.80','NEC 110.14'),
  bond:row(
   'Screens equipment grounding, grounding electrode and supply-side bonding sizes, with an optional thermal check.',
   'No full exception logic for electrode types, parallel return paths, alternative bonding methods or DC systems.',
   'Conductor purpose, metals, phase area, upsizing basis, protective device, proposed size and fault energy.',
   'NEC 250.122','NEC 250.66','NEC 250.102(C)(1)','NEC 250.166'),
  earth:row(
   'Screens rectangular equal-spacing grids for mesh, step and touch limits in uniform soil.',
   'Irregular grids, stratified soil, fence exposure and off-site transferred potentials require a separate field model.',
   'Soil survey, surface layer, grid and rod geometry, fault split, decrement, shock duration and body weight basis.',
   'IEEE 80','IEEE 81','Popov Fig. 12'),
  hrg:row(
   'Compares direct or transformed resistor duty, pickup and charging margin across entered operating states.',
   'Needs a product catalog of resistor thermal duty and monitor performance. Neutral switching, continuity alarms and second faults are outside scope.',
   'Per-state capacitance or measured total charging current, voltage range, transformer ratio, NGR tolerance and duty, CT and pickup.',
   'NEC Article 250','Plant Services HRG example'),
  flash:row(
   'Evaluates normal and reduced three-phase AC arcs, incident energy and boundary with entered, staged or supported device times.',
   'No automatic multi-source trip order, decay, DC or single-phase arc model. Wider device coverage needs verified total clearing bands.',
   'Operating case, fault level, electrodes, enclosure, gap, working distance, device current share and clearing at both arc currents.',
   'IEEE 1584-2018','NFPA 70E Article 130','SEL-751','MasterPact MTZ2 H1','Eaton WP027022EN'),
  duty:row(
   'Compares fault cases with interrupting, assembly, peak and short-time ratings on a common basis.',
   'No comprehensive device-specific X/R corrections or automatic ANSI and IEC duty conversions.',
   'Strong and weak sequence equivalents, applicable test basis, equipment ratings, withstand duration and actual clearing time.',
   'NEC 110.9','NEC 110.10','IEEE C37.010'),
  branch:row(
   'Compares motor, VFD, HVAC, transformer, feeder and busway limits, including user-specified series pairs.',
   'Needs verified equipment-specific protection limits and tested combination tables. No general series-rating or assembly listing determination.',
   'Applicable FLC or input A, multiplier or marked minimum, maximum protection, adjusted ampacity, IR, SCCR and exact tested pair.',
   'NEC 240.86','NEC 430.22','NEC 440.22','NEC 440.32','NEC Article 450'),
  spectrum:row(
   'Estimates THDi, TDD, winding K factor, compensation and a resonance indicator from the entered spectrum.',
   'No frequency scan, harmonic propagation, time aggregation or automatic point-of-common-coupling compliance decision.',
   'Fundamental and harmonic currents, demand reference, rated winding current, PF target, capacitor bank kvar and fault MVA.',
   'Eaton CA009002EN','IEEE 519'),
  stages:row(
   'Checks ordered pickup and shedding steps, transient kVA and normal and alternate path loading.',
   'No automatic transfer logic, phase synchronization, reacceleration dynamics or predictive voltage and frequency recovery.',
   'Initial load, ordered kW and kvar changes, starting kVA and PF, usable source limits, path and transfer-switch ratings.',
   'Caterpillar LEXE22885 Table 2','NEC Articles 700, 701 and 702'),
  battery:row(
   'Checks UPS discharge and recharge budgets, selected Leoch and CSB curves and a 480 V Galaxy VS bypass configuration.',
   'New batteries need revision-specific constant-power and current tables by cutoff, time and temperature. No automatic bypass transfer simulation.',
   'Battery model and sheet revision, strings, cutoff, load steps, inverter efficiency, temperature and aging factors, charger and bypass data.',
   'Leoch LHR12400W','Leoch LHR12360W','CSB HRL1234W','Galaxy VS'),
  window:row(
   'Compares starting or inrush time, earliest operation, maximum clearing and damage time at one point or over curves.',
   'Needs device tolerance bands, hot and cold stall envelopes and transformer through-fault and inrush data for each product.',
   'Common current base, minimum and maximum currents, start trace, trip and total clearing curves, damage boundary and margin.',
   'ABB REM 610','NEC Article 430'),
  supports:row(
   'Screens tray compartment width, span, distributed reaction and ordinary circular raceway fill.',
   'Needs tray and fitting load-span curves, anchor capacities and environmental loads. No structural or cable pulling solver.',
   'Cable groups, weight, spacing, tray dimensions, support spacing, allowable reaction or actual conduit inside diameter.',
   'OBO tray system selection','NEC 392.22','NEC Chapter 9'),
  mesh:row(
   'Solves balanced common-voltage networks with finite sources, closed ties, converters and constant-power loads.',
   'No unbalanced multi-voltage loop solver or dynamic sharing controls. The third 33-bus minimum voltage differs from DTU Table 4.2.',
   'Connected topology, common frequency, source magnitudes and angles, source and line impedances, ratings and signed loads.',
   'Baran and Wu 33-bus feeder','DTU Table 4.2'),
  sizing:row(
   'Screens balanced three-phase runs up to 600 V at 60 Hz, including single-core tray, terminations and ambient corrections.',
   'Missing true tray R and X for each physical arrangement, solid-bottom tray treatment and direct burial or duct-bank thermal models.',
   'Load basis, conductor and run length, ambient, terminal ratings, tray spacing and cover, final raceway and verified trial impedance.',
   'NEC 110.14','NEC 310.16','NEC 310.17','NEC 392.80','Southwire 45252'),
  nec:row(
   'Estimates feeder current using motor FLC, largest eligible motor, duty factors and explicit row overrides.',
   'The built-in motor lookup covers selected 460 V three-phase induction ratings. Other voltage, phase and motor tables and special application exceptions need review.',
   'Adopted code edition, local amendments, motor classification, applicable current basis, duty, interlocks and documented exceptions.',
   'NEC 430.250','NEC 430.24','NEC Article 215'),
  project:row(
   'Links equipment, loads, cable runs, distribution paths, studies, schedules and locally saved revisions.',
   'No authoritative as-built inventory, cross-device project sync or independent design approval. Revisions do not freeze the calculation engine.',
   'Tagged one-line, supply assignments, nameplates, cable schedule, operating cases, site design criteria and source revisions.',
   'Project one-line','Equipment register','Load list','Cable schedule'),
  power:row(
   'Converts kW, kvar, kVA, PF and amps, with separate shaft and transformer modes.',
   'No phase-by-phase unbalance or waveform reconstruction. Distorted loads need measurements beyond true PF to determine reactive power.',
   'Known input pair, phases, RMS voltage, waveform and PF direction. Add motor efficiency or primary voltage when applicable.',
   'Schneider Installation Guide','Schneider FA101694','ABB Technical Guide 7'),
  pump:row(
   'Estimates three-phase drive input kW, kVA and RMS current from motor shaft output.',
   'No pump hydraulic or speed model. Cable and protective device selection require separate checks and drive manufacturer limits.',
   'Motor hp, shaft load, motor and VFD efficiency, true drive input PF, supply voltage and route segment.',
   'Control Techniques CTAN177','ABB Technical Guide 7','NEC Article 430')
 })
 if(typeof module!=='undefined'&&module.exports)module.exports=scope
 if(root)root.BFStudyScope=scope
})(globalThis.window)
