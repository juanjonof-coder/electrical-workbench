# Bifilar power studies · release 48

**Engineering review build.** The studies provide preliminary calculations for the cases described below. Automated checks cover the stated models. Independent engineering acceptance, project data verification and approval for construction remain open.

## Protection studies in release 48

Open **Power studies** in the project. Enter relay settings once in **Relay & CT check** and save each device under its tag. Under **Protection coordination**, select **SEL-751 pair** and the two tags. Under **Arc flash**, select **SEL-751**, the faulted bus and the phase relay for the upstream breaker. Confirm the path after checking the installed CT locations. Changing the source or timing basis requires another review.

For a three-phase feeder dedicated to a single load, **Reuse project data** supplies that load's connected current. Use it only when it represents maximum normal primary current through the phase CT. Enter the maximum separately for a group of loads. Residual and neutral elements require their own current basis. Enter the CT ratio as primary divided by secondary. For example, 500/5 gives 100.

| Open an isolated example | Benchmark and scope | Required engineering inputs |
| --- | --- | --- |
| [SEL inverse timing](https://juanjonof-coder.github.io/electrical-workbench/hub.html?study=relay&vendor=1#powerStudies) | [SEL 6110, p. 9](https://cdn.selinc.com/assets/Literature/Publications/Technical%20Papers/6110_Understanding_Web.pdf#page=9) gives 6.53, 1.21 and 0.74 seconds at 2, 5 and 8 times pickup on U3. The tests reproduce these ideal times. | Installed model, firmware, enabled 50/51 elements, dial and delays, CT ratio and uncertainty, thermal limits, output circuit and breaker interruption. Confirm the setting group, full reset and trip logic. |
| [R4 and R2](https://juanjonof-coder.github.io/electrical-workbench/hub.html?study=coord&vendor=1&event=sel#powerStudies) | [SEL Table IV](https://selinc.com/api/download/135603/?lang=en#page=5) supplies phase pickups and U3 dials. The SEL-751 implementation, 500/5 CTs, ideal CT accuracy, standard contacts, 50 ms breakers, 625–1,000 A through current and 100 ms additional interval are examples. | Choose **Through range** for a fixed current ratio, **Fault cases** for separate device currents or **Project bus** for one steady three-phase radial fault with both phase CTs in series at that voltage. Study all source combinations separately. |
| [Original fuses](https://juanjonof-coder.github.io/electrical-workbench/hub.html?study=coord&vendor=1&event=original#powerStudies) · [Partial](https://juanjonof-coder.github.io/electrical-workbench/hub.html?study=coord&vendor=1&event=partial#powerStudies) · [Low-Peak](https://juanjonof-coder.github.io/electrical-workbench/hub.html?study=coord&vendor=1&event=fuses#powerStudies) | [Eaton Bussmann 3002](https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/technical-literature/bus-ele-br-3002-spd-2017.pdf) figures 4.2.4.2.b and 4.2.5.a. Only the last configuration meets both ratios. The example uses 480 V and the publication's 200 kA envelope. | Use KRP-C-SP, LPJ-SP, LPS-RK-SP, FRS-R or JKS ratings in a radial AC path up to 600 V. A project can provide the main and outgoing fuse plus common bus duty. Verify catalog codes, case sizes, class, interrupting rating, SCCR and applicable notes. Obtain total clearing curves separately. |
| [Relay-controlled arc](https://juanjonof-coder.github.io/electrical-workbench/hub.html?study=flash&vendor=1&event=sel#powerStudies) | Illustrative 480 V fault. The normal arc reaches 50P and clears by 91.33 ms. The reduced arc needs the 51P backup bound of 305.16 ms and governs incident energy. | Use a single sustained utility contribution downstream of the breaker with the entire duty through the phase CTs. Verify current path, X/R, breaker duty, location, electrode arrangement, enclosure, gap and working distance. |
| [Eaton 480 V](https://juanjonof-coder.github.io/electrical-workbench/hub.html?study=flash&vendor=1&event=eaton#powerStudies) | [Eaton WP027022EN](https://www.eaton.com/content/dam/eaton/services/eess/eess-documents/eaton-understanding-effect-electrode-configuration-on-incident-energy-and-arc-flash-boundary-wp027022en-us.pdf) gives 105.0, 145.3 and 188.6 cal/cm² for VCB, VCBB and HCB at 50 kA and 2 seconds. Changing geometry clears both durations. | Re-enter 2,000 ms in each row only to reproduce this benchmark. Use independently verified device times for the site. |
| [Sequential interruption](https://juanjonof-coder.github.io/electrical-workbench/hub.html?study=flash&vendor=1&event=stages#powerStudies) | [EasyPower Fig. 4.4](https://easypowerdownloads-gmfcfmaebjccfnej.z02.azurefd.net/resources/Practical_Solution_Guide_to_Arc_Flash_Hazards_3rd-Ed.pdf#page=56) supplies 7.208, 4.058 and 3.998 kA. The example uses illustrative geometry and times. | Enter remaining total bolted kA and cumulative time in ms after fault inception. Establish independent normal and reduced sequences, including final interruption. The study sums energy over elapsed intervals. It does not simulate relay memory or allocate current among sources. |

### What a result means

The SEL-751 calculation supports conventional 1 A and 5 A inputs and one 50 and one 51 on the same phase, residual or neutral quantity. It covers U1–U5, C1–C5 and E1–E3. See the [SEL-751 data sheet](https://selinc.com/api/download/10734?id=10734any#page=39) and the [manual for the installed device](https://selinc.com/products/751/docs/). The 51 timing envelope uses 2–30 times pickup within the linear input range. A possible fast pickup can limit the earliest trip. Only a guaranteed trip can bound latest clearing. Confirm CT performance and DC offset, including transient overreach, outside the steady RMS model.

For each supported continuous interval the software subtracts the latest downstream clearing at the left endpoint from the earliest upstream operation at the right endpoint. It refines this conservative bound around the minimum. **HOLD** indicates invalid or incomplete evidence, uncertain coverage or insufficient interval. **Screen only** indicates a calculation within the selected assumptions. A 100 ms example interval is not a recommendation.

**Optical comparison** keeps the 50/51 result visible. To compare 50PAF with point or fiber detection, supply tested light coverage, both phase currents, the zone test reference and verified maximum times from fault onset through contact closure. The saved external trip delay and breaker time are added once. The faster supported path is evaluated at each current. [SEL commissioning guidance](https://cdn.selinc.com/assets/Literature/Publications/Technical%20Papers/6909_TechniquesCommissioning_MC_20190404_Web.pdf?v=20191008-203943) explains why an internal trip indication alone cannot establish clearing time.

Still outside this release are directional and negative-sequence elements, differential and communications logic simulation, automatic CT saturation, breaker failure, automatic time-dependent source decay and multi-source trip ordering. Other relay models, unlisted fuse pairs and industry-wide breaker families require additional validated manufacturer data. Verify settings and timing with an independent study and field tests before releasing settings, labels or PPE decisions.

## Manufacturer studies in release 47

These examples combine published equipment data with illustrative loads and settings. They open on an isolated model. Exit the example before editing a project.

| Example | How to use it | What still needs engineering review |
| --- | --- | --- |
| [Arc flash](https://juanjonof-coder.github.io/electrical-workbench/hub.html?study=flash&vendor=1#powerStudies) | Select MTZ2 H1. In a project, select the bus and check its main breaker in Protection. Enter primary pickup amperes there. Verify the instantaneous mode and confirm the fault path. | ANSI three-pole H1, matching frame and sensor, MicroLogic 3.0, 5.0 or 6.0 X, single utility supply. Verify sustained current and no other contributions. Both arcing currents must reach 2.2 times Ii, a conservative screen above twice the upper pickup. Recheck low fault levels, settings, X/R and topology. A hold suppresses energy and boundary. |
| [Generator record](https://juanjonof-coder.github.io/electrical-workbench/hub.html?study=generator&vendor=1&event=steps#powerStudies) | In Measured steps, paste the event times and before/after kW, then the time, voltage percent and Hz samples. Both use the same time origin. Set the permitted sample gap and the required settled interval. | The example record is synthetic. The Cummins comparison bands are diesel reference targets. Verify sampling, preload, step size, actual recovery requirements, excitation and governor response at site conditions. |
| [Cummins 600DFGB](https://juanjonof-coder.github.io/electrical-workbench/hub.html?study=generator&vendor=1&event=prototype#powerStudies) | Select load acceptance, rejection or motor start. The motor start rating uses recovered voltage. | Peak starting dip and recovery time for the motor start are unavailable. Confirm the installed alternator and duty. |
| [UPS discharge](https://juanjonof-coder.github.io/electrical-workbench/hub.html?study=battery&vendor=1&event=variable#powerStudies) | Choose the installed battery sheet. Select Variable load to evaluate consecutive sections or Peak throughout for the constant-power screen. For one steady interval, choose a project UPS with balanced directly assigned loads. Output PF follows the vector sum. Equipment runtime is the target duration when minutes are blank. | Confirm inverter efficiency, cutoff and voltage drop, temperature, age, reserve, strings, charger limiting, real load steps and voltage dips. A project with a legacy LHR12400W case needs a sheet selection. Leoch published V3.0 on 2025-03-26 and V1.0 on 2026-06-11 under the same URL. Preserve the actual sheet with the project. |
| [UPS bypass](https://juanjonof-coder.github.io/electrical-workbench/hub.html?study=battery&vendor=1&event=bypass#powerStudies) | Select the Galaxy VS external-battery UL configuration at 480 V, 3- or 4-wire wye. Verify bypass V, frequency and tolerance, fault current, neutral duty and synchronization. Check the source conditions whenever the project changes. | Transfer logic, timing, ride-through, waveform, protection and actual unbalance require separate checks. A load below the current ceiling can still be unsuitable for transfer. |
| [DC link](https://juanjonof-coder.github.io/electrical-workbench/hub.html?study=drive&vendor=1&event=dc#powerStudies) | Use DC-side braking, export and dissipation for each interval. The example reproduces ABB guide 8, equation 3.3. | The ideal capacitor model stops at the first ceiling crossing. Confirm actual capacitance, overvoltage limits, drive controls, chopper thresholds and resistor thermal duty. |
| [Radial](https://juanjonof-coder.github.io/electrical-workbench/hub.html?study=flow&vendor=1#powerStudies) and [loop solver](https://juanjonof-coder.github.io/electrical-workbench/hub.html?study=mesh&vendor=1#powerStudies) | Save a named Regeneration case for each linked ABB drive and motor. Choose Saved braking in load flow. For loops, link the project network. Select one case per braking drive and enter a single combined absorption budget. Other drives remain in motoring mode. | Assumes simultaneous start. Energy covers the shortest common interval. Gross terminal return and net source export differ because of concurrent demand and losses. A shared limit applies only on one connected network. Verify actual reverse current and generator or utility absorption capability, export permission and protection. |

Primary references are linked in each study under **Manufacturer documents**. The installed model, settings, edition and applicable standards govern. No result authorizes issuing arc-flash labels, selecting PPE, setting protection or commissioning equipment.

## Choose a mode

- **Quick** answers one question per study. For example, the network check estimates the current of a single balanced load. For network voltages and losses, use the full study.
- **Advanced** opens the full method. When entered from project studies, it works on an isolated copy for what-if edits. Switch back to Project to continue with the saved values. A copy can go out of date. Reopen the study for a fresh copy.
- **Project** reads local records in this browser. Start by selecting the equipment, load, bus, operating case or cable. Use **Reuse project data** for other compatible sources. Review the proposed fields and select **Link selected**. Checked values follow their source when the study runs. **Unlink** keeps available values as editable inputs. Named study cases retain their links. A project revision preserves a separate model.
- The power calculator and single-cable and pump tools use read-only project selections. Use **Size cable** to pass the selected load or bus to cable sizing. Use the project worksheet to edit saved runs. Additional inputs in the standalone calculators stay separate from the project. Keep the same browser profile and site origin. Local records do not sync across devices.
- For **Parallel sources & loops**, choose **Reuse project data** and the active utility network at the desired load case. The import uses closed paths, the selected loads, manual or fixed-cable line impedances and utility short-circuit data. Use a common frequency, matching branch voltages and three-phase supplies. Nominal transformer ratios are supported on radial transformer paths. For generator sources use verified load-flow impedance. Verify the assumed equal source voltages and angles. Current ratings remain unchecked. Use Advanced with manual data for other supported source phasors or ratings.
- Missing or incompatible data can prevent a link or result. Verify assumptions, study-specific ratings, impedances, fault and clearing data, and active topology. Manual arc timing requires explicit confirmation of the linked fault duty and separate clearing times.

## Reproduce the mode checks

Run `node mode-tests.cjs` from the repository root. For the browser checks install Playwright and run `CHROME=/path/to/chromium node modes-ui.cjs`. These tests create synthetic records in an isolated context. They cover varied Quick examples, project bindings, operating cases, reload, cross-tab changes, copy isolation and mobile layout. Run the separate engineering benchmarks for the full calculation models.

## Start with the question

- For kW, kVA, power factor or current, choose **Calculators → Power calculator**. For example, select kW + power factor and enter 80 and 0.8 to get 100 kVA. Voltage is needed for current.
- For a first transformer estimate, enter the running load, loading limit and available site capacity percentage. Confirm the growth and spare assumptions. Add candidate ratings only to compare specific units.
- For voltages, losses and current sharing between supplies, choose **Parallel sources & loops**. A bus number identifies one connection point. In the example, two sources feed buses 1 and 2. Both buses connect to bus 3, and a line ties 1 to 2. A 480 kW load connects to bus 3 and a 120 kW load connects to bus 2.
- To build a one-bus case, enter line voltage, source R and X in milliohms per phase and the load in kW with kvar or displacement PF. Confirm the source voltage and angle. Leave Lines empty. Add ratings to check utilization. Blank ratings display as missing, even if there are zero voltage flags. Confirm the alert thresholds. Never infer permission to parallel sources from this calculation.
- Add or remove rows directly. To replace a group from a spreadsheet, use **Paste rows** and check column order and units. Paste without headings or thousands separators. Use a decimal point. Load imports use bus, kW and signed kvar. Manual rows also accept lagging or leading PF for positive kW. New PF cases require version 41 or later.

## Supplemental engineering studies

Choose a study in **Calculators → Power studies** or **Project → Studies**. Use **Try example** for isolated data. On the standalone page a direct link can use `hub.html?v=42&study=flash#powerStudies`. Each extended form has a source field. Include the equipment ID, study state, date, document and revision. The user supplies those details. They are not authentication or approval.

| Study | What to enter and check |
|---|---|
| 13 · Protection coordination | Enter downstream maximum clearing and upstream minimum operation in primary A and seconds. Use the current ratio across voltage levels. Review the plot, limiting current and interval. Each domain must cover the study. Vertical knees need separate checks. |
| 14 · Relay & CT | Enter CT ratio as primary over secondary, pickup in secondary amps and breaker plus output time in seconds. Available curves include SEL U3, three IEEE and three IEC forms. Check minimum sensitivity and excitation separately from the time curve. |
| 15 · Cable route sections | Enter the fixed 1C trial or select a project cable. Supply each section in order, with actual AC R and X per conductor. The length must match the link. The route check preserves the selected size. |
| 16 · Grounding conductors | Basic 250.122, 250.66 and 250.102(C)(1) checks plus an optional thermal minimum. Determine exceptions and applicable multiplier independently. |
| 17 · Grid touch & step | IEEE 80 simplified equal-mesh grid. Use calculated grid-current share and decrement. Check mesh and step separately. Verify surface and soil conditions. |
| 18 · HRG | Enter a neutral transformer ratio of one for a direct resistor. Compare each system state at voltage and resistor extremes. Confirm continuity monitoring, alarm logic and second-fault response separately. |
| 19 · Arc flash | IEEE 1584-2018 AC three-phase screen. Select electrode geometry and calculate both currents. Enter total clearing milliseconds separately or use a maximum clearing envelope in seconds. Select a saved coordination case to reuse its downstream envelope. Enter the device to bus current ratio independently. No default clearing time or duration cap. |
| 20 · Fault range & equipment duty | Enter complete, comparable sequence networks for credible operating cases. Screen phase, residual, peak, short-time and interrupting quantities. No automatic standard-specific interrupting correction. |
| 21 · Branch & assembly limits | Enter applicable design minimums, maximum protection and tested ratings. Confirm both sides and installed combinations. |
| 22 · Harmonics & compensation | Enter fundamental plus spectrum, demand, short-circuit level and proposed compensation. Confirm K, distortion, displacement factor and resonance against detailed studies. |
| 23 · Load pickup & transfers | Order the load changes, then compare vector totals, transient demand and both supply paths. |
| 24 · UPS & battery duty | Apply interval loads and DC demand to a discharge and recharge budget. Check actual battery discharge curves. |
| 25 · Protection operating window | Check an inrush or acceleration envelope against earliest operation and maximum clearing against the damage limit. |
| 26 · Tray support & raceway fill | Check compartment spacing, reserved width, distributed support reaction or common circular raceway fill. Check special rules separately. |
| 27 · Parallel sources & loops | Enter a balanced single-voltage network with source impedances and constant complex powers. Source angles are degrees. Inspect current residuals, branch loading and losses. This model remains independent of project switching. |

### Limits and verification

Enter only verified project inputs. A hold requires investigation. A result within the entered limits does not establish compliance. Repeat the arc study for every relevant topology, protection mode and work position. Keep a separate study for sources that clear at different times. No DC or single-phase arc model, automatic PPE selection, grounding safety sign-off or release of field settings is included. Verify any exceeded instant pickup, ground path and CT behavior against actual hardware. Always check individual device listings, as-built connections and local requirements.

Methods include the IEEE 1584-2018 physical model and Annex D comparisons, IEEE 80-2013 Annex B comparisons, inverse-time equations, manufacturer envelopes and the NEC-based screening rules indicated in the forms. Reference information is available from [IEEE](https://standards.ieee.org/ieee/1584/5802/) and [OSHA](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.305). The tests exercise numerical methods and boundary behavior. Commissioned settings and site validation are separate.


## Power and cable workflow

Open **Calculators → Power calculator**. Choose the values you know. For a single load, 800 kW at 0.80 power factor gives 1,000 kVA. With a 480 V three-phase supply this is 1,202.81 A. Leave voltage empty when only power is needed. Use electrical input kW. The shaft modes apply motor efficiency separately. For sinusoidal loads, leading kvar has a negative sign. With distorted waveforms use true PF and RMS inputs. The calculator suppresses the reactive estimate because distortion can contribute to nonactive power.

**Size cable** transfers the full numerical current for a compatible balanced, lagging or unity power factor, three-phase load. Confirm 60 Hz, duty, voltage and the applicable design minimum. A running current does not establish a code motor current or protective-device rating. For a mixed project, sum real and reactive components separately. The quick calculator's leading and distortion options do not extend the project engine's lagging-load model.

**Transformer sizing** accepts running kVA, electrical kW and PF, or RMS current and voltage. Linked demand takes precedence over manual inputs. Check the chosen demand scope, cooling, growth, reserve and loading target.

### Single-core tray screening

- Use **1C Cu** or **1C Al** in the worksheet, or the corresponding single-core cable in the calculator. The assumed application is industrial ladder or ventilated tray with qualified supervision, eligible marked conductors of at least 1/0 AWG, and suitable rung spacing, support, sunlight resistance, fill and grouping. Verify all conditions separately. Solid-bottom trays and mixed thermal conditions require separate review.
- The calculation applies ambient correction to the 310.17 free-air data. Through 500 kcmil the open tray screen uses 65%. From 600 kcmil it uses 75%. For continuous solid unventilated cover over 6 ft the respective screening factors are 60% and 70%. **Tray spaced** assumes one uncovered layer with at least one cable diameter of clear spacing and uses the full free-air basis. Verify spacing along the entire route. Check the governing adopted edition, notably 392.10, 392.22 and 392.80, before relying on the result.
- Termination limits use the lower entered temperature rating with 310.16 values. A dedicated final raceway adds an adjusted raceway limit. This is a conservative check without short-section relief. Model changing conductors, grouping and different ambient conditions separately.
- Automatic tray sizes are restricted to sizes with a nonmagnetic conduit impedance estimate. The voltage-drop estimate can change the candidate. For the physical layout, set a trial size and supply both AC resistance and reactance in ohms per 1,000 ft per conductor at the applicable temperature and frequency. Confirm equal current sharing and the complete impedance including any final connection. Check the next smaller size separately. Load flow and fault studies reject the estimate. Fixed-trial impedance is specific to the selected cable type, size and path.
- A protective-earth thermal failure holds the circuit even if a phase conductor passes. Equipment duty checks distinguish the three-phase result from linked sequence reviews. Confirm interrupting ratings, time-current coordination, actual source configurations and published equipment performance before release.

Background references include [OSHA 1910.305](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.305), [NFPA committee material on tray ampacity](https://docinfofiles.nfpa.org/files/AboutTheCodes/70/70_A2022_NEC_P08_SD_PCStatements.pdf#page=149) and [Schneider Electric on power factor](https://www.electrical-installation.org/enwiki/Definition_of_Power_Factor). The committee record supplies background only. Confirm the governing text and local amendments independently.


## Start a study

1. Open **Projects**, choose a project and select **Studies → Power studies**. The equipment register is the first module in a new session. The selector lists all 27 modules.
2. For a quick demonstration choose **Try example**. Changes there are isolated from the project. Try **Load flow**, switch to **Generator transfer** and compare the supply path, losses and bus voltages. **Exit example** restores the working inputs.
3. In a project, complete **Equipment** and the **Load list**. In **Distribution**, check bus assignments, incoming paths, tie positions and saved switch cases. Resolve draft edits. Under **Short circuit → Feeder impedances**, select each path explicitly. Use a bus link only for an intentionally zero-impedance connection. Enter source and machine data for fault studies.
4. Choose the study and the equipment or bus. A locked field follows the selected record. Check the remaining assumptions, units and **Calculation basis & limits**. The results change as inputs change. A dash means an unavailable or inapplicable result. Review warnings even when numbers appear.
5. Use **Save case** to name a set of inputs. **Compare with saved inputs** recalculates those sets against the current project. Save a project revision to retain the underlying model. A revision does not freeze the software version. Keep the software version and an independent project backup for reproducibility.

Project changes use this site's existing local browser storage. The project does not sync across devices. Check save status after changes, especially with multiple tabs. Standalone studies under **Calculators → Power studies** keep working inputs only until the page reloads. Equipment, network, demand and load flow require a project or the example network.

## Original study scope

| Module | What the calculation covers | What needs review |
| --- | --- | --- |
| 01 Equipment register | Tag and identifier checks, class-specific ratings, manufacturer, model, data source, revision, selected consistency checks | Enter verified vendor or as-built data. The register cannot authenticate a document or establish compliance. |
| 02 Network contingencies | Normal, active and saved radial topologies, individual source or path outages, demand lost, affected loads, overloads | No automatic reconfiguration or parallel network solution. Lost load is relative to the selected base case. Unassigned loads are reported separately. |
| 03 Load management | Connected, summer, winter and peak vector sums of kW and kvar. Optional service mix, multiplicative growth and added spare | A blank service factor uses the project value. Peak raises nonzero duty to full duty while retaining service and seasonal factors. Check actual simultaneous operation and interlocks. |
| 04 Transformer sizing | Candidate ratings, utilization, site allowance, primary and secondary current, tap ratio, approximate lagging regulation, losses, infinite-source duty | The operating results refer to the studied unit. A saved load case can supply service factors. Verify winding connections, temperature bases, cooling stages, harmonics, inrush and upstream impedance. |
| 05 Generator sizing | Identical units, equal sharing, coincident preload, added running and starting demand, step limits, N−1, sampled voltage and frequency recovery | Enter manufacturer step capability for the actual preload. Remove an already included new load from preload. The optional trace is measured or externally simulated. There is no governor, excitation or synchronization simulation. |
| 06 Motor performance | Steady mechanical sizing, input power, slip, rated torque, direct or reduced starting, ideal star connection, acceleration from piecewise-linear torque curves | Three-phase induction motors. Refer total inertia to the shaft. Speed percentages use rated speed. Starting is held to the final entered point. Verify transitions and the hot and cold thermal limits. |
| 07 VFD selection | Motor current, site derating, peak and RMS output, exact sliding overload window for a repeating cycle, entered current spectrum, reactor impedance and lead limits | Requires manufacturer duration and recovery data. The single overload window is a simplification. THDi uses the entered orders. No network harmonic propagation, switching, resonance or reflected-wave model. |
| 08 Cable thermal duty | Three-phase 60 Hz worksheet up to 600 V, insulation and terminal constraints, cover and extra factors, running and starting drop, conductor and optional PE energy | Enter per-conductor current and a verified material constant. Use applicable let-through data for short clearing times. Verify conductor protection and grounding minimums, route changes, product data and code applicability separately. |
| 09 Tray and conduit | Permitted area, reserve, single-layer spacing, group clearance, dividers, mass and candidate inside dimensions | Enter the applicable fill basis. Check compartment limits, structural capacity at actual span, segregation, conduit packing, jamming, pulling and bend radius. |
| 10 Grounding and HRG | Solid return circuit, charging current, direct or transformed resistor duty, uniform-soil grid resistance and ground potential rise | Neutral ratio is primary voltage divided by secondary voltage. Verify measured charging, fault detection, duration and continuous rating. No touch, step or transferred-potential safety assessment. |
| 11 Load flow | Constant-PQ balanced radial AC sweep, independent regulated sources, primary tap adjustments, losses, voltage and equipment flags | No mesh, converter dynamics, distributed generation control, phase shifts, shunts or phase imbalance. The sweep rejects invalid topology, absent impedance, unstable voltage and failed balance. |
| 12 Sequence faults | Phase currents and residual for three-phase, B–C, A–G and B–C–G faults, first peak and DC offset estimate, symmetrical SCCR review | Enter point-equivalent negative and zero sequence impedances including actual ground paths and transformer connections. Add the neutral path once. Minimum utility keeps machine equivalents unchanged. No machine decay, standard-specific breaker duty, arc flash or protection coordination. |

## Engineering conventions

- Project selection recalculates live demand from the existing load engine. The studies leave individual load factors and normal switch positions unchanged. The applied operating case can change which loads are supplied.
- The active topology must be a forest of radial supply paths. Sources are regulated buses in load flow. A separate upstream branch is needed to model a real source voltage drop. Ordinary loads are positive with lagging or unity power factor. Selected braking drives can return active power with signed reactive demand. Each root has a separate angle reference.
- Manual feeder values are total positive-sequence milliohms per phase at the sending voltage. Transformer series impedance is added separately. **Fixed cable** follows one explicit run and fixed trial size between matching 60 Hz endpoints up to 600 V. This option uses worksheet impedance at 75 °C and equal parallel current sharing. Check temperatures for both high and low fault cases. Use manual impedance for transformer feeds, ties, multiple runs or ambiguous section mapping.
- Load flow uses a 1 MVA base and line-to-line voltage bases. The sweep requires voltage changes at or below 1e-10 pu within 120 iterations. The final complex power imbalance must be less than 1e-6 times the larger of 1 kVA and the source apparent power.
- Sequence inputs are in ohms at the study voltage. A linked positive-sequence equivalent uses project source and machine data. A single common fault path is used for B–C–G. With a nonzero fault impedance the equipment comparison is withheld. The R–L peak maximizes over inception angle with constant symmetrical AC magnitude. Check actual equipment test bases and interrupting times.
- Calculations use unrounded numeric values. A candidate within entered limits is a shortlist for review.

## Repeat the checks

Use Node 24 from the repository root. The numerical benchmark also needs Python 3, NumPy and SciPy. The browser checks use Playwright and a local Chromium executable. The browser test uses a fresh isolated context and a temporary loopback server. Use a disposable development environment.

```sh
node sel48.cjs
node device48.cjs
node flash48.cjs
node protection48.cjs
CHROME=/path/to/chromium node release48-ui.cjs
node protection47.cjs
node gen47.cjs
node ups47.cjs
node regen47.cjs
CHROME=/path/to/chromium node extension47-ui.cjs
node power-tests.cjs
node power-integration.cjs
node regression-tests.cjs
node advanced-tests.cjs
python3 mesh-check.py
node qa29.cjs
CHROME=/path/to/chromium node regression-ui.cjs
python3 power-bench.py /path/to/case33bw.m
CHROME=/path/to/chromium node power-ui.cjs
```

To rerun one module, add its number to the first command, for example `node power-tests.cjs 7`.

| Test | Result |
| --- | --- |
| Module checks | 20 deterministic parameterized cases per module, 240 total. Includes invalid inputs, boundary tests and analytical checks. |
| Integration | 20 synthetic project configurations across the original 12 modules. Includes saved switch overlays, alternative supply, equipment links, data removal and checks for unintended project writes. |
| Cable coupling | 20 fixed cable configurations compared with manual impedance, including changes in length and invalid links. |
| Load flow | 33-bus base case and 20 seeded variants compared with a separate rectangular nodal solution. Maximum voltage magnitude difference below 8e-12 pu. Base loss 202.677126 kW and minimum voltage 0.91309048 pu. |
| Faults | 120 impedance sets at three voltage levels with four fault types each. Maximum phase or residual magnitude difference below 5e-11 kA against a separately formulated phase-domain solution. |
| Browser | All 27 example forms in both entry points at eight widths from 320 to 1280 pixels. Named case comparison, project reload, HRG, transformer entry and the site overflow checks. |

The comparisons test numerical implementation against the same modeling assumptions. They do not validate field data, equipment performance, regulatory compliance or all possible projects. The numerical alternatives were authored as part of this release. An independent reviewer should benchmark project cases against approved engineering software, resolve discrepancies, confirm applicable codes and manufacturer curves, and record acceptance before production use.

## Background and test data

- [MATPOWER distribution power flow](https://matpower.app/manual/matpower/DistributionPowerFlow.html) and [case33bw.m](https://github.com/MATPOWER/matpower/blob/master/data/case33bw.m). The benchmark used the dataset with Git blob ID `97e510bee25c543de0453959672fe86b40a999c8`. The dataset is obtained separately.
- [Oregon State University, fault analysis](https://web.engr.oregonstate.edu/~webbky/ESE470_files/Section%207%20Fault%20Analysis.pdf).
- [Cummins, generator set sizing](https://incal.cummins.com/www/literature/technicalpapers/PT-7007-SizingGensets-en.pdf).
- [ABB, dimensioning a drive system](https://library.e.abb.com/public/4e45eb67588a48e8ac7a55db9d18ac4a/ABB_Technical_guide_No_7_REVC.pdf).
- [Electrical Installation Guide, steady load voltage drop](https://www.electrical-installation.org/enwiki/Calculation_of_voltage_drop_in_steady_load_conditions).

