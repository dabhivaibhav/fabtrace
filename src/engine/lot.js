// Lot traveler maths: piece counts, yield per department, and the shortfall warning.
// Pure functions, no Forge imports.
//
// A lot record:
//   { key, lot, partNumber, customer, orderQty, panelsStarted, arraysPerPanel, piecesPerArray,
//     steps: [{ department, date, in, pass, rework, scrap, equipment, materialLot, shift, note }] }
// Counts are pieces (individual circuits). A panel holds arraysPerPanel x piecesPerArray pieces.
// "pass" counts pieces that passed first time; reworked pieces that were saved also continue.

import { DEPARTMENTS } from './catalog.js';

export const YIELD_WINDOW_DAYS = 30;
export const MIN_PIECES_FOR_YIELD = 50; // do not judge a machine on a handful of pieces
export const YIELD_GAP = 0.05;          // 5 points below the rest of the department is worth a look

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};
const norm = (v) => String(v ?? '').trim().toLowerCase();

export const piecesPerPanel = (lot) => num(lot.arraysPerPanel) * num(lot.piecesPerArray) || num(lot.piecesPerPanel);

/** First pass yield of one step: pieces that passed without rework or scrap, out of pieces in. */
export function stepYield(step) {
  const inn = num(step.in);
  if (!inn) return null;
  const pass = step.pass !== undefined && step.pass !== '' ? num(step.pass) : Math.max(0, inn - num(step.rework) - num(step.scrap));
  return Math.min(1, pass / inn);
}

/**
 * Where the lot stands against its order: pieces started, scrapped so far, good pieces left, and
 * whether the spare pieces still cover the order. Suggests how many panels to remake if not.
 */
export function lotStatus(lot) {
  const ppp = piecesPerPanel(lot);
  const started = num(lot.panelsStarted) * ppp;
  const orderQty = num(lot.orderQty);
  const steps = [...(lot.steps || [])].sort((a, b) => DEPARTMENTS.indexOf(a.department) - DEPARTMENTS.indexOf(b.department) || String(a.date).localeCompare(String(b.date)));
  const scrapped = steps.reduce((s, x) => s + num(x.scrap), 0);
  const reworked = steps.reduce((s, x) => s + num(x.rework), 0);
  const goodLeft = Math.max(0, started - scrapped);
  const spare = goodLeft - orderQty;
  const perStep = steps.map((x) => ({ ...x, yield: stepYield(x) }));
  const rolled = perStep.reduce((p, x) => (x.yield == null ? p : p * x.yield), 1);

  let risk = 'ok';
  if (!started || !orderQty) risk = 'unknown';
  else if (spare < 0) risk = 'short';
  else if (spare < Math.max(1, num(lot.piecesPerArray) || Math.ceil(ppp / 2))) risk = 'at-risk';

  // Panels to remake: enough good pieces to cover the gap at the yield this lot has shown so far.
  const expected = Math.max(0.5, rolled || 1);
  const remakePanels = spare < 0 && ppp ? Math.ceil(-spare / (ppp * expected)) : 0;

  return {
    lot: lot.lot, orderQty, piecesPerPanel: ppp, panelsStarted: num(lot.panelsStarted), started,
    overbuild: started - orderQty, scrapped, reworked, goodLeft, spare, risk, remakePanels,
    rolledYield: steps.length ? rolled : null, steps: perStep,
    message: lotMessage({ lot: lot.lot, started, scrapped, goodLeft, orderQty, spare, risk, remakePanels }),
  };
}

function lotMessage({ lot, started, scrapped, goodLeft, orderQty, spare, risk, remakePanels }) {
  const base = `Lot ${lot || '?'}: ${started} pieces started, ${scrapped} scrapped, ${goodLeft} left for an order of ${orderQty}.`;
  if (risk === 'short') return `${base} ${-spare} short. Start a remake of ${remakePanels} panel(s) now.`;
  if (risk === 'at-risk') return `${base} Only ${spare} spare. One more failure means a remake.`;
  if (risk === 'ok') return `${base} ${spare} spare pieces.`;
  return 'Add the order quantity, panels started and pieces per panel to track this lot.';
}

/**
 * Yield by department and by machine across lots in the window. Flags machines whose first pass
 * yield is clearly below the rest of their department, which often shows a problem before anyone
 * raises a nonconformance.
 */
export function yieldDrops(lots, today, windowDays = YIELD_WINDOW_DAYS) {
  const end = today ? Date.parse(`${today}T00:00:00Z`) : Infinity;
  const steps = lots.flatMap((l) => (l.steps || []).map((s) => ({ ...s, lotKey: l.key, lotNo: l.lot })))
    .filter((s) => {
      const t = Date.parse(`${s.date}T00:00:00Z`);
      return !Number.isNaN(t) && t <= end && (end === Infinity || end - t <= windowDays * 86400000) && num(s.in);
    });

  const agg = (list) => {
    const inn = list.reduce((a, s) => a + num(s.in), 0);
    const bad = list.reduce((a, s) => a + (num(s.in) - Math.round((stepYield(s) ?? 1) * num(s.in))), 0);
    return { in: inn, failed: bad, scrap: list.reduce((a, s) => a + num(s.scrap), 0), rework: list.reduce((a, s) => a + num(s.rework), 0), yield: inn ? (inn - bad) / inn : null };
  };

  const departments = [];
  const drops = [];
  for (const dept of DEPARTMENTS) {
    const inDept = steps.filter((s) => norm(s.department) === norm(dept));
    if (!inDept.length) continue;
    const total = agg(inDept);
    const machines = [...new Set(inDept.map((s) => s.equipment).filter(Boolean))].map((eq) => {
      const mine = inDept.filter((s) => norm(s.equipment) === norm(eq));
      const rest = agg(inDept.filter((s) => norm(s.equipment) !== norm(eq)));
      return { equipment: eq, ...agg(mine), restYield: rest.yield, restIn: rest.in, lots: [...new Set(mine.map((s) => s.lotNo))] };
    });
    departments.push({ department: dept, ...total, machines });
    for (const m of machines) {
      if (m.in >= MIN_PIECES_FOR_YIELD && m.restIn >= MIN_PIECES_FOR_YIELD && m.restYield - m.yield >= YIELD_GAP) {
        drops.push({
          department: dept, equipment: m.equipment, yield: m.yield, restYield: m.restYield, in: m.in, scrap: m.scrap, rework: m.rework, lots: m.lots,
          message: `${m.equipment} in ${dept}: first pass yield ${pct(m.yield)} vs ${pct(m.restYield)} on the department's other machines (${m.in} pieces, ${m.scrap} scrapped, ${m.rework} reworked).`,
        });
      }
    }
  }
  drops.sort((a, b) => (b.restYield - b.yield) - (a.restYield - a.yield));
  return { windowDays, departments, drops };
}

export const pct = (x) => (x == null ? '-' : `${(Math.round(x * 1000) / 10).toFixed(1)}%`);

// ---------- Lot impact and customer exposure ----------

const sameText = (a, b) => norm(a) !== '' && norm(a) === norm(b);

/** Order status of every lot that had a failure in this pattern (moved here from the resolver). */
export function lotImpactFor(analysis, lots) {
  const clusterLots = new Set((analysis?.cluster || []).map((n) => norm(n.lot)).filter(Boolean));
  return (lots || []).filter((l) => clusterLots.has(norm(l.lot))).map((l) => lotStatus(l))
    .map(({ lot, orderQty, started, scrapped, reworked, goodLeft, spare, risk, remakePanels, message }) => ({ lot, orderQty, started, scrapped, reworked, goodLeft, spare, risk, remakePanels, message }));
}

/**
 * Lots that ran on the suspected machine or material lot since the change (or the window start):
 * the lots to quarantine and the customers to tell. A lot past Electrical test counts as finished
 * (it may have shipped; FabTrace has no shipping data). Only for equipment and material lot suspects.
 */
export function exposureFor(suspect, change, lots, windowStart) {
  if (!suspect || !['equipment', 'materialLot'].includes(suspect.field)) return null;
  const since = change?.date || windowStart || null;
  const wip = [];
  const finished = [];
  for (const l of lots || []) {
    const steps = l.steps || [];
    const hit = steps.some((st) => sameText(st[suspect.field], suspect.value) && (!since || String(st.date || '') >= since));
    if (!hit) continue;
    const entry = { lot: l.lot, key: l.key, customer: l.customer || 'Unknown customer', goodLeft: lotStatus(l).goodLeft };
    (steps.some((st) => st.department === 'Electrical test') ? finished : wip).push(entry);
  }
  if (!wip.length && !finished.length) return null;
  const byCustomerMap = new Map();
  for (const [list, where] of [[wip, 'wip'], [finished, 'finished']]) {
    for (const e of list) {
      const c = byCustomerMap.get(e.customer) || { customer: e.customer, wip: 0, finished: 0, lots: [] };
      c[where] += 1;
      c.lots.push(e.lot);
      byCustomerMap.set(e.customer, c);
    }
  }
  const byCustomer = [...byCustomerMap.values()].sort((a, b) => (b.finished + b.wip) - (a.finished + a.wip));
  const n = (k, word) => `${k} ${word}${k === 1 ? '' : 's'}`;
  const parts = byCustomer.map((c) => `${c.customer}: ${[c.wip ? `${n(c.wip, 'lot')} in process` : '', c.finished ? `${n(c.finished, 'finished lot')} that may have shipped` : ''].filter(Boolean).join(', ')}`);
  return {
    factor: suspect.field, value: suspect.value, since, wip, finished, byCustomer,
    line: `${suspect.field === 'equipment' ? suspect.value : `Material lot ${suspect.value}`} went into ${n(wip.length + finished.length, 'lot')}${since ? ` since ${since}` : ''}. ${parts.join('. ')}.`,
  };
}
