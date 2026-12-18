// Sample data for a PCB fab, dated relative to today, so anyone can see FabTrace work in a minute.
// Counts are pieces (individual circuits); a panel here is 2 arrays x 6 pieces = 12 pieces, and each
// lot is started with spare panels to cover fallout.
//
// Three stories a process engineer would recognise:
//  1. Over-etch on Etcher 2, starting right after its temperature setpoint was raised.
//  2. Via cap off after a new plugging-ink lot went into use (two via fill lines, one ink lot).
//  3. Drill targets off, traced back to a new core lot from an alternate laminate supplier:
//     the cause is in Multilayer, but it only shows up in Drilling.
// Plus noise: an isolated delamination and two unrelated skip-plating reports.

const day = (n, today) => new Date(today.getTime() - n * 86400000).toISOString().slice(0, 10);

const FLOW = [
  ['Imaging', 'LDI 1'], ['Etching', 'Etcher 1'], ['AOI', 'AOI 2'], ['Oxide', 'Oxide line'], ['Multilayer', 'Press 1'],
  ['Drilling', 'Drill 4'], ['Copper plating', 'Plating Line 1'], ['Via fill', 'Via Fill Line 1'],
  ['Solder mask and legend', 'Coater 1'], ['Gold plating', 'ENIG line'], ['Electrical test', 'Flying probe 1'],
];

/** Builds traveler steps: each department passes the good pieces on, a day apart. */
function travel({ startedDaysAgo, pieces, upTo, over = {}, today }) {
  const steps = [];
  let inn = pieces;
  FLOW.slice(0, upTo).forEach(([department, equipment], i) => {
    const o = over[department] || {};
    const rework = o.rework || 0;
    const scrap = o.scrap || 0;
    steps.push({
      department, equipment: o.equipment || equipment, date: day(Math.max(0, startedDaysAgo - i), today),
      in: inn, pass: inn - rework - scrap, rework, scrap, shift: o.shift || ['A', 'B', 'C'][i % 3],
      ...(o.materialLot ? { materialLot: o.materialLot } : {}), ...(o.note ? { note: o.note } : {}),
    });
    inn -= scrap;
  });
  return steps;
}

const lotRecord = (summary, data) => ({ kind: 'lot', summary, data });
const ncrRecord = (summary, data, closed = false) => ({ kind: 'ncr', summary, data, closed });
const changeRecord = (summary, data) => ({ kind: 'change', summary, data });

export function buildSample(today = new Date()) {
  const d = (n) => day(n, today);
  const base = { arraysPerPanel: 2, piecesPerArray: 6 };
  const records = [];

  // ---------- Process changes ----------
  records.push(
    changeRecord('Process change: Etcher 2 temperature setpoint raised', { department: 'Etching', equipment: 'Etcher 2', processStep: 'Outer layer etch', date: d(12), change: 'Etchant temperature setpoint raised from 49 C to 53 C to speed up 2 oz copper jobs. Not set back afterwards.' }),
    changeRecord('Process change: new plugging ink lot PI-2290', { department: 'Via fill', equipment: 'Via Fill Line 1', processStep: 'Via plugging', materialLot: 'PI-2290', date: d(12), change: 'New plugging ink lot PI-2290 received and put into use on both via fill lines.' }),
    changeRecord('Process change: core lot C-5521 from alternate laminate supplier', { department: 'Multilayer', equipment: 'Press 1', processStep: 'Lamination', materialLot: 'C-5521', date: d(14), change: 'Started core lot C-5521 from the alternate laminate supplier because of the laminate shortage. Same spec sheet, scale factors not re-measured.' }),
    changeRecord('Process change: Drill 4 spindle serviced', { department: 'Drilling', equipment: 'Drill 4', processStep: 'Mechanical drill', date: d(40), change: 'Spindle bearings replaced during planned maintenance.' }),
  );

  // ---------- Lot travelers ----------
  const lots = [
    // lot, part, customer, order, panels, started days ago, departments done, what went wrong where
    // Before the Etcher 2 change: clean lots, the baseline the change watch compares against.
    ['L24-1158', 'PN-8L-2207', 'Avionics customer', 24, 3, 24, 11, { Etching: { equipment: 'Etcher 2' }, Multilayer: { materialLot: 'C-5480' }, 'Via fill': { materialLot: 'PI-2241' } }],
    ['L24-1165', 'PN-10L-0388', 'Avionics customer', 36, 4, 19, 11, { Etching: { equipment: 'Etcher 2', rework: 1 }, Multilayer: { materialLot: 'C-5480' }, 'Via fill': { materialLot: 'PI-2241' } }],
    ['L24-1172', 'PN-10L-0388', 'Avionics customer', 48, 5, 16, 11, { Etching: { equipment: 'Etcher 1' }, Multilayer: { materialLot: 'C-5480' }, 'Via fill': { materialLot: 'PI-2290', scrap: 4 } }],
    ['L24-1178', 'PN-6L-1940', 'Industrial customer', 36, 4, 14, 11, { Etching: { equipment: 'Etcher 1', scrap: 1 }, Multilayer: { materialLot: 'C-5521' }, Drilling: { equipment: 'Drill 4', scrap: 5, note: 'X-ray: targets off on inner layers 3-4' }, 'Via fill': { equipment: 'Via Fill Line 2', materialLot: 'PI-2290', scrap: 3 } }],
    ['L24-1180', 'PN-8L-2207', 'Avionics customer', 24, 3, 11, 9, { Etching: { equipment: 'Etcher 2', scrap: 6, rework: 2 }, Multilayer: { materialLot: 'C-5521' }, Drilling: { equipment: 'Drill 2', scrap: 4, note: 'Breakout on 4 pieces' } }],
    ['L24-1186', 'PN-6L-1940', 'Industrial customer', 36, 4, 9, 8, { Etching: { equipment: 'Etcher 2', scrap: 7 }, Multilayer: { materialLot: 'C-5480' }, 'Via fill': { materialLot: 'PI-2290', scrap: 2 } }],
    ['L24-1191', 'PN-8L-2207', 'Avionics customer', 24, 3, 8, 6, { Etching: { equipment: 'Etcher 1', scrap: 1 }, Multilayer: { materialLot: 'C-5480' } }],
    ['L24-1197', 'PN-10L-0388', 'Avionics customer', 36, 4, 6, 8, { Etching: { equipment: 'Etcher 2', scrap: 9, rework: 3 }, Multilayer: { materialLot: 'C-5521' }, Drilling: { equipment: 'Drill 4', scrap: 5 }, 'Via fill': { equipment: 'Via Fill Line 2', materialLot: 'PI-2290' } }],
  ];
  for (const [lot, partNumber, customer, orderQty, panelsStarted, ago, upTo, over] of lots) {
    records.push(lotRecord(`Lot traveler ${lot} (${partNumber})`, {
      lot, partNumber, customer, orderQty, panelsStarted, ...base,
      steps: travel({ startedDaysAgo: ago, pieces: panelsStarted * 12, upTo, over, today }),
    }));
  }
  // The lot the viewer's issue belongs to: started yesterday, hit by over-etch today.
  records.push(lotRecord('Lot traveler L24-1203 (PN-8L-2207)', {
    lot: 'L24-1203', partNumber: 'PN-8L-2207', customer: 'Avionics customer', orderQty: 24, panelsStarted: 3, ...base,
    steps: travel({ startedDaysAgo: 1, pieces: 36, upTo: 3, over: { Etching: { equipment: 'Etcher 2', scrap: 8, rework: 2 } }, today }),
  }));

  // ---------- Nonconformances ----------
  const ncr = (lot, partNumber, o) => ({ lot, partNumber, customer: o.customer || 'Avionics customer', shift: 'A', ...o });
  // Trace width spec 100 um plus or minus 20; the more pieces lost, the narrower the worst trace.
  const traceWidth = (o) => ({ specCharacteristic: 'Trace width', specUnit: 'µm', specNominal: 100, specTolerance: 20, specMeasured: 80 - (o.qtyAffected || 0) });
  const overEtch = (lot, partNumber, o) => ncr(lot, partNumber, { department: 'Etching', defect: 'Over-etch (trace width below spec)', detectedAt: 'Etching first-article width check', processStep: 'Outer layer etch', disposition: 'Scrap', ...traceWidth(o), ...o });
  const capThickness = (measured) => ({ specCharacteristic: 'Cap plating thickness', specUnit: 'µm', specNominal: 15, specTolerance: 3, specMeasured: measured });
  const annularRing = (measured) => ({ specCharacteristic: 'Annular ring', specUnit: 'µm', specNominal: 75, specTolerance: 25, specMeasured: measured });
  records.push(
    // Story 1: over-etch
    ncrRecord('NCR: over-etch on lot L24-1180', overEtch('L24-1180', 'PN-8L-2207', { equipment: 'Etcher 2', materialLot: 'DF-210', shift: 'A', date: d(10), qtyLot: 36, qtyAffected: 8, qtyReworked: 2, qtyScrapped: 6, disposition: 'Scrap' })),
    ncrRecord('NCR: over-etch on lot L24-1186', overEtch('L24-1186', 'PN-6L-1940', { customer: 'Industrial customer', equipment: 'Etcher 2', materialLot: 'DF-214', shift: 'B', date: d(8), qtyLot: 48, qtyAffected: 7, qtyScrapped: 7 })),
    ncrRecord('NCR: over-etch on lot L24-1191', overEtch('L24-1191', 'PN-8L-2207', { equipment: 'Etcher 1', materialLot: 'DF-214', shift: 'C', date: d(7), qtyLot: 36, qtyAffected: 1, qtyScrapped: 1 })),
    // Missed at AOI and found at electrical test: shows the escape point.
    ncrRecord('NCR: over-etch on lot L24-1197', overEtch('L24-1197', 'PN-10L-0388', { equipment: 'Etcher 2', materialLot: 'DF-219', shift: 'C', date: d(5), qtyLot: 48, qtyAffected: 12, qtyReworked: 3, qtyScrapped: 9, detectedAt: 'Electrical test' })),
    // Story 2: via cap off, found by the lab after thermal stress
    ...[['L24-1172', 'PN-10L-0388', 'Via Fill Line 1', 4, 10], ['L24-1178', 'PN-6L-1940', 'Via Fill Line 2', 3, 8], ['L24-1186', 'PN-6L-1940', 'Via Fill Line 1', 2, 6], ['L24-1197', 'PN-10L-0388', 'Via Fill Line 2', 2, 1]].map(([lot, pn, eq, n, ago], i) =>
      ncrRecord(`NCR: via cap off on lot ${lot}`, ncr(lot, pn, { department: 'Via fill', defect: 'Via cap off (cap plating separation)', detectedAt: 'Lab thermal stress coupon', processStep: 'Cap plating', ...capThickness(11 - (i % 2)), equipment: eq, materialLot: 'PI-2290', shift: ['A', 'B', 'C', 'A'][i], date: d(ago), qtyLot: 48, qtyAffected: n, qtyScrapped: n, disposition: 'Hold' }))),
    // Story 3: drill targets off, caused by the core lot
    ncrRecord('NCR: drill target off on lot L24-1178', ncr('L24-1178', 'PN-6L-1940', { customer: 'Industrial customer', department: 'Drilling', defect: 'Drill target off / breakout', detectedAt: 'X-ray after drilling', processStep: 'Mechanical drill', ...annularRing(35), equipment: 'Drill 4', materialLot: 'C-5521', shift: 'B', date: d(11), qtyLot: 48, qtyAffected: 5, qtyScrapped: 5, disposition: 'Scrap' })),
    ncrRecord('NCR: drill target off on lot L24-1180', ncr('L24-1180', 'PN-8L-2207', { department: 'Drilling', defect: 'Drill target off / breakout', detectedAt: 'Electrical test', processStep: 'Mechanical drill', equipment: 'Drill 2', materialLot: 'C-5521', shift: 'C', date: d(7), qtyLot: 36, qtyAffected: 4, qtyScrapped: 4, disposition: 'Scrap' })),
    ncrRecord('NCR: drill target off on lot L24-1186', ncr('L24-1186', 'PN-6L-1940', { customer: 'Industrial customer', department: 'Drilling', defect: 'Drill target off / breakout', detectedAt: 'X-ray after drilling', processStep: 'Mechanical drill', equipment: 'Drill 1', materialLot: 'C-5480', shift: 'A', date: d(6), qtyLot: 48, qtyAffected: 1, qtyReworked: 1, disposition: 'Use as is (concession)' })),
    ncrRecord('NCR: drill target off on lot L24-1197', ncr('L24-1197', 'PN-10L-0388', { department: 'Drilling', defect: 'Drill target off / breakout', detectedAt: 'X-ray after drilling', processStep: 'Mechanical drill', ...annularRing(35), equipment: 'Drill 4', materialLot: 'C-5521', shift: 'A', date: d(2), qtyLot: 48, qtyAffected: 5, qtyScrapped: 5, disposition: 'Scrap' })),
    // Noise
    ncrRecord('NCR: delamination on lot L24-1150', ncr('L24-1150', 'PN-6L-1940', { customer: 'Industrial customer', department: 'Multilayer', defect: 'Delamination / blistering', detectedAt: 'Lab thermal stress coupon', processStep: 'Lamination', equipment: 'Press 2', materialLot: 'PP-1080-33', shift: 'B', date: d(15), qtyLot: 48, qtyAffected: 6, qtyScrapped: 6, disposition: 'Scrap' })),
    ncrRecord('NCR: skip plating on lot L24-1160', ncr('L24-1160', 'PN-8L-2207', { department: 'Gold plating', defect: 'Skip plating (missing nickel/gold on pads)', detectedAt: 'Final inspection', processStep: 'ENIG', equipment: 'ENIG line', materialLot: 'PD-88', shift: 'C', date: d(12), qtyLot: 36, qtyAffected: 2, qtyReworked: 2, disposition: 'Rework' })),
    ncrRecord('NCR: skip plating on lot L24-1172', ncr('L24-1172', 'PN-10L-0388', { department: 'Gold plating', defect: 'Skip plating (missing nickel/gold on pads)', detectedAt: 'Final inspection', processStep: 'ENIG', equipment: 'ENIG line', materialLot: 'PD-91', shift: 'A', date: d(2), qtyLot: 60, qtyAffected: 3, qtyReworked: 3, disposition: 'Rework' })),
    // Memory: the same defect on the same etcher, fixed last year.
    ncrRecord('NCR: over-etch on lot L23-0412', overEtch('L23-0412', 'PN-8L-2207', {
      equipment: 'Etcher 2', materialLot: 'DF-118', date: d(300), qtyLot: 48, qtyAffected: 14, qtyScrapped: 14,
      containment: 'Held 3 lots, measured trace width on every piece, scrapped 14 pieces below the minimum width.',
      rootCause: 'Conveyor speed controller on Etcher 2 drifted slow after a power cut, so panels stayed in the etch chamber about 12% longer.',
      correctiveAction: 'Weekly conveyor speed check with a tachometer. First-article trace width check at the start of every shift.',
    }), true),
  );

  return {
    records: records.map((r) => ({ ...r, stage: stageFor(r, today) })),
    // The issue the viewer is on becomes today's over-etch on lot L24-1203.
    current: {
      kind: 'ncr',
      data: {
        lot: 'L24-1203', partNumber: 'PN-8L-2207', customer: 'Avionics customer', department: 'Etching',
        defect: 'Over-etch (trace width below spec)', detectedAt: 'Etching first-article width check', processStep: 'Outer layer etch',
        equipment: 'Etcher 2', materialLot: 'DF-221', shift: 'B', date: d(0), qtyLot: 36, qtyAffected: 10,
        specCharacteristic: 'Trace width', specUnit: 'µm', specNominal: 100, specTolerance: 20, specMeasured: 72,
        qtyReworked: 2, qtyScrapped: 8, disposition: 'Scrap',
      },
    },
  };
}

/**
 * Board column for a sample record, so the demo board looks like a working fab:
 * Selected = new NCR, containment running; In progress = root cause work or lot on the floor;
 * Done = closed NCR, applied process change, finished lot. The viewer's own issue stays in Backlog.
 */
export function stageFor(r, today = new Date()) {
  if (r.closed) return 'done';
  if (r.kind === 'change') return 'done';
  if (r.kind === 'lot') return (r.data.steps || []).some((s) => s.department === 'Electrical test') ? 'done' : 'progress';
  const ago = Math.round((Date.parse(today.toISOString().slice(0, 10)) - Date.parse(r.data.date)) / 86400000);
  if (ago <= 2) return 'backlog'; // just raised, not started yet
  if (ago <= 7) return 'selected';
  if (/^rework/i.test(r.data.disposition || '') && ago > 10) return 'done';
  return 'progress';
}
