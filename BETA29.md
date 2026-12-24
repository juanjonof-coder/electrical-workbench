# Electrical Workbench · Beta 29

[Open the workbench](https://juanjonof-coder.github.io/electrical-workbench/#home)

## Using the five modules

1. **Equipment** — Pick equipment from the header. Edit its common nameplate fields and type-specific data inline. Use Equipment view to inspect a connected load. The load list supplies demand. Equipment nameplates alone add no load.
2. **Distribution** — Define normal connections and assign bus sections. In Operating case, add directional transfer paths and set incoming switch states. Save and recall named switch arrangements. Normal resets the study switches. A topology change disables incompatible saved arrangements. The editor has no control over physical equipment.
3. **Protection** — Select the supplying equipment. Record local mains, feeders and ties, breaker or fuse data, interrupting ratings and applicable trip settings. Enter the engineering minimum and maximum where needed. A trial rating is only a candidate. Review all warnings, including unresolved fault and cable inputs.
4. **Short circuit** — Enter incoming duty and X/R, generator and transformer data, and the total series impedance of each feeder. Select Bus link only when intentionally neglecting feeder impedance. Document machine contributions and exclusions. Review the total at each bus against the entered assembly SCCR and review interrupting ratings in Protection.
5. **Deliverables and Single line** — Open the same schedules from Equipment or Deliverables. Set panel position counts, assign positions and spares, and review conflicts before printing or exporting CSV. Choose a bus subtree or the full active network in Single line. Add loads if desired and save the SVG or print.

Working projects, named switch arrangements and checkpoints remain in the current browser. The deployed site does not synchronize edits across devices. Protection, equipment sheets and schedules use normal feeder assignments. Operating case, the active single line and the duty columns use the study switches. Check each required scenario separately. Saving a switch arrangement does not freeze machine inputs, load factors or source impedances. Use a project checkpoint for a full snapshot.

## Verification record

Each suite has 20 deterministic example families. Twenty parameter rounds change ratings, currents, loads or impedances. The final pass and repeat used the same 2,000 examples. Repeated runs check reproducibility. These are software regression examples, with both valid and intentionally invalid inputs.

| Suite | Coverage | Pass | Repeat |
| --- | --- | ---: | ---: |
| Equipment | Type aliases, primary and secondary currents, fields, ratings, validation, stable links | 400/400 | 400/400 |
| Distribution | P and Q totals, seasons, isolation, alternate sources, ties, loops, phase and voltage, split sections | 400/400 | 400/400 |
| Protection | Continuous and other duty, limits, excluded loads, poles, fuse and breaker settings, cable and fault checks | 400/400 | 400/400 |
| Short circuit | Analytical impedance and phasor checks, generator, transformer, machines, missing data, branched network checked by nodal current balance | 400/400 | 400/400 |
| Deliverables | Odd/even panel layout, multi-pole occupancy, conflict and spare handling, allocation, schedules, SVG content and escaping | 400/400 | 400/400 |

The separate simulated DOM harness ran with standard and compact layout settings. It exercised the 265-load example, equipment navigation, schedule rendering, cable sizing, changes to duty and device settings, persistence, undo, paste, project isolation, switch operation, diagram output and recovery from an invalid connection. Its compact setting tests code paths only. It cannot establish physical print quality or device-specific touch behavior.

### Discrepancies corrected and retested

- Equipment treated an explicit zero phase count as a default. Invalid phases now suppress nameplate current. Creating a new supply also initializes its bus before attachment. Live review also caught an empty frequency field alongside a workbook value. The equipment form and case comparison now use the workbook frequency when there is no explicit override.
- Distribution accepted line-to-neutral data on an explicitly three-wire three-phase panel. It now holds that case. A missing sizing result also caused a parent worksheet to stop rendering. The unavailable cell now displays a dash.
- The protection screen could suggest a device from an undersized manual motor input or overlook a low trip rating when the entered pickup was higher. Both cases now trigger checks. A local main fuse entry also stays separate from the equipment breaker trip.
- Two duty equality cases initially failed because of floating-point roundoff. The SCCR and interrupting rating comparisons now allow a relative numerical tolerance of 1e-12. A moved machine must have its bus-specific contribution reviewed again.
- Two drawing examples per round initially expected an invalid voltage assignment to pass. The corrected fixtures first assert the voltage hold, then use compatible data for the drawing test. Normal connection editing remains available while an operating diagram is blocked.

### Reproduction

Use Node.js 24 from this branch at the repository root. No package install is needed. The scripts run in memory.

```sh
set -e
for suite in 1 2 3 4 5
do
  ROUNDS=1 node qa29.cjs "$suite"
  ROUNDS=1 node qa29.cjs "$suite"
done
node ui29.cjs
COMPACT=1 node ui29.cjs
```

[Scenario tests](qa29.cjs) · [Integration tests](ui29.cjs) · [Calculation methods](engineering.js)

## Engineering boundaries

- The model permits independent sources and radial transfers. It rejects parallel incoming paths and closed loops. Unassigned distribution roots assume incoming service for load tracing. It omits electrical losses and suppresses aggregate current where phase allocation is unresolved. It cannot determine safe switching sequences.
- The protection register uses a common rating list and screens ordinary declared continuous and other static duties. Special loads and feeders require an engineering basis. The model does not validate equipment-specific exceptions, manufacturer curves, coordination, series combinations or arc energy. A bus duty comparison alone cannot establish device suitability.
- The initial three-phase bolted fault calculation uses a 1 MVA base, nominal transformer ratios, 1 pu prefault voltage and complex positive-sequence impedances. Feeder R and X are per phase in milliohms on the sending side. Machine inputs represent bus equivalents including their branch path. Incomplete inputs can withhold the entire island total. Any partial contributions shown in that state are incomplete. There is no ground-fault, asymmetrical peak, decay or converter transient solution.
- Panel positions default to a flagged 42-position draft when the count is missing. Three panels in the example need confirmation. Phase totals allocate equal VA per occupied pole for planning. Check actual phase connections, unplaced circuits and manufacturer layouts. Drawings are conceptual.
- These checks support preliminary design review. Confirm the adopted code, listings, actual system data and independent study results before construction, switching or setting protective devices.

### Background reading

[Schneider Electric · circuit numbering](https://www.se.com/us/en/faqs/FA102254/) · [Schneider Electric · trip functions](https://www.se.com/ca/en/faqs/FA125240/) · [Eaton · breaker application](https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/molded-case-circuit-breakers/eaton-mccb-100-percent-rating-application-note-ap01200008e-en-us.pdf) · [Eaton · short-circuit calculations](https://www.eaton.com/content/dam/eaton/products/electrical-circuit-protection/fuses/solution-center/bus-ele-tech-lib-short-circuit-current-calculations.pdf) · [IEC 60909-0](https://webstore.iec.ch/en/publication/24100)

These references provide background. No certification or full standards implementation is claimed.
