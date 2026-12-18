import { guidanceFor } from './catalog.js';

// FabTrace root-cause engine. Pure functions, no Forge imports, so it is fully unit-testable.
//
// A nonconformance (NCR) record:
//   { key, status: 'open'|'done', lot, partNumber, customer, defect, detectedAt, processStep,
//     equipment, materialLot, shift, date: 'YYYY-MM-DD', qtyAffected, qtyLot,
//     containment, rootCause, correctiveAction }
// A process change record:
//   { key, equipment, processStep, date: 'YYYY-MM-DD', change }

export const WINDOW_DAYS = 30;        // how far back to look for the same defect
export const CHANGE_LOOKBACK_DAYS = 14; // process changes this close before the first failure are suspects
export const MIN_CLUSTER = 3;         // failures needed before we call something a pattern
export const MIN_SHARE = 0.6;         // share of the cluster that must share a factor
// Customer and part number mostly reflect the order mix (a big customer shows up everywhere), so they
// must be clearly over-represented to count. Process factors only need to be more common than usual.
export const ORDER_FACTORS = ['customer', 'partNumber'];
export const MIN_ORDER_LIFT = 1.5;
const liftNeeded = (f) => (ORDER_FACTORS.includes(f.field) ? f.lift >= MIN_ORDER_LIFT : f.lift > 1);

// Factors a PCB process engineer would check first, with plain names for the UI and the 8D.
export const FACTORS = [
  // Process step is not a factor: the defect type already implies it (every plating void is from plating).
  { field: 'equipment', label: 'Equipment' },
  { field: 'materialLot', label: 'Material lot' },
  { field: 'shift', label: 'Shift' },
  { field: 'partNumber', label: 'Part number' },
  { field: 'customer', label: 'Customer' },
];

const DAY = 86400000;
const toTime = (d) => {
  const t = Date.parse(`${d}T00:00:00Z`);
  return Number.isNaN(t) ? null : t;
};
export const daysBetween = (a, b) => Math.round((toTime(b) - toTime(a)) / DAY);
const norm = (v) => (v == null ? '' : String(v).trim().toLowerCase());
const same = (a, b) => norm(a) !== '' && norm(a) === norm(b);

// NCRs with the same defect type within the window before (and including) the current one's date.
export function findCluster(current, ncrs, windowDays = WINDOW_DAYS) {
  const end = toTime(current.date);
  if (end == null || !norm(current.defect)) return [current];
  const others = ncrs.filter((n) => {
    if (n.key === current.key || !same(n.defect, current.defect)) return false;
    const t = toTime(n.date);
    return t != null && t <= end && end - t <= windowDays * DAY;
  });
  return [current, ...others].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

// For each factor: the most common value in the cluster, how many share it, and how unusual that is
// compared with all NCRs in the same window (lift > 1 means it is over-represented in this defect).
export function scoreFactors(cluster, allInWindow) {
  const results = [];
  for (const { field, label } of FACTORS) {
    const counts = new Map();
    for (const n of cluster) {
      const v = norm(n[field]);
      if (!v) continue;
      const entry = counts.get(v) || { value: n[field], count: 0, keys: [] };
      entry.count += 1;
      entry.keys.push(n.key);
      counts.set(v, entry);
    }
    if (!counts.size) continue;
    const top = [...counts.values()].sort((a, b) => b.count - a.count)[0];
    const share = top.count / cluster.length;
    const base = allInWindow.filter((n) => same(n[field], top.value)).length / Math.max(1, allInWindow.length);
    const lift = base > 0 ? share / base : 0;
    results.push({ field, label, value: top.value, count: top.count, total: cluster.length, share, lift, keys: top.keys });
  }
  // Strongest first: most of the cluster shares it, and it is rarer elsewhere.
  return results.sort((a, b) => b.share - a.share || b.lift - a.lift);
}

// Process changes that touch a suspected factor shortly before (or during) the failures: a chemistry
// change on the suspected equipment, or a new material lot that most failures share.
export const CHANGE_FACTORS = ['equipment', 'materialLot'];
export function findChanges(suspects, cluster, changes, lookbackDays = CHANGE_LOOKBACK_DAYS) {
  const list = Array.isArray(suspects) ? suspects : suspects ? [suspects] : [];
  const first = cluster[0].date;
  const last = cluster[cluster.length - 1].date;
  const seen = new Set();
  const out = [];
  for (const s of list.filter((x) => CHANGE_FACTORS.includes(x.field))) {
    for (const c of changes) {
      if (seen.has(c.key) || !same(c[s.field], s.value)) continue;
      const before = daysBetween(c.date, first);
      if (!((before >= 0 && before <= lookbackDays) || (c.date >= first && c.date <= last))) continue;
      seen.add(c.key);
      out.push({ ...c, daysBeforeFirst: before, via: { field: s.field, label: s.label, value: s.value } });
    }
  }
  return out;
}

// Closed NCRs outside the current cluster with the same defect on the same equipment or step,
// that recorded a root cause or fix. This is the "we have seen this before" memory.
export function findPastFixes(current, ncrs, clusterKeys) {
  return ncrs
    // Closed records, or older ones that already recorded a fix, outside the current cluster.
    .filter((n) => (n.status === 'done' || norm(n.correctiveAction)) && !clusterKeys.has(n.key) && n.key !== current.key)
    .filter((n) => same(n.defect, current.defect))
    .filter((n) => same(n.equipment, current.equipment) || same(n.processStep, current.processStep))
    .filter((n) => norm(n.rootCause) || norm(n.correctiveAction))
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 3);
}

export function analyze(current, ncrs, changes = [], opts = {}) {
  const windowDays = opts.windowDays ?? WINDOW_DAYS;
  const missing = ['defect', 'date', 'equipment', 'processStep'].filter((f) => !norm(current[f]));
  const cluster = findCluster(current, ncrs, windowDays);
  const end = toTime(current.date);
  const allInWindow = ncrs.filter((n) => {
    const t = toTime(n.date);
    return t != null && end != null && t <= end && end - t <= windowDays * DAY;
  });
  if (!allInWindow.some((n) => n.key === current.key)) allInWindow.push(current);

  const factors = cluster.length >= 2 ? scoreFactors(cluster, allInWindow) : [];
  const suspects = factors.filter((f) => f.count >= MIN_CLUSTER && f.share >= MIN_SHARE && liftNeeded(f));
  const relatedChanges = findChanges(suspects, cluster, changes);
  // When two factors are equally strong, the one with a process change right before the failures leads.
  if (relatedChanges.length && suspects.length > 1) {
    const lead = suspects.findIndex((x) => x.field === relatedChanges[0].via.field);
    if (lead > 0 && suspects[lead].share === suspects[0].share) suspects.unshift(...suspects.splice(lead, 1));
  }
  const top = suspects[0] || null;
  const pastFixes = findPastFixes(current, ncrs, new Set(cluster.map((n) => n.key)));
  const openRelated = cluster.filter((n) => n.key !== current.key && n.status !== 'done');

  let verdict;
  if (top) verdict = 'common-cause';
  else if (cluster.length >= 2) verdict = 'possible-pattern';
  else verdict = 'isolated';

  const affected = cluster.reduce((s, n) => s + (Number(n.qtyAffected) || 0), 0);
  return {
    verdict,
    headline: headline(verdict, current, cluster, top, relatedChanges[0]),
    missing,
    windowDays,
    cluster: cluster.map(pick),
    affectedQty: affected,
    suspects,
    factors,
    changes: relatedChanges,
    pastFixes: pastFixes.map(pick),
    openRelated: openRelated.map(pick),
    guidance: guidanceFor(current.defect, top?.field),
  };
}

const pick = (n) => ({
  key: n.key, department: n.department, status: n.status, lot: n.lot, date: n.date, defect: n.defect, detectedAt: n.detectedAt, equipment: n.equipment,
  processStep: n.processStep, materialLot: n.materialLot, shift: n.shift, partNumber: n.partNumber,
  customer: n.customer, qtyAffected: n.qtyAffected, disposition: n.disposition, qtyReworked: n.qtyReworked,
  qtyScrapped: n.qtyScrapped, specMeasured: n.specMeasured, specUnit: n.specUnit, rootCause: n.rootCause, correctiveAction: n.correctiveAction,
});

function headline(verdict, current, cluster, top, change) {
  if (verdict === 'isolated') return `No other "${current.defect || 'unknown'}" failures in the last ${WINDOW_DAYS} days. Treat as isolated for now.`;
  if (verdict === 'possible-pattern') return `${cluster.length} "${current.defect}" failures in ${WINDOW_DAYS} days, but no single shared factor yet.`;
  let s = `${top.count} of ${top.total} "${current.defect}" failures share ${top.label.toLowerCase()} ${top.value}.`;
  if (change) s += ` Process change on ${change.date}, ${change.daysBeforeFirst >= 0 ? `${change.daysBeforeFirst} day(s) before the first failure` : 'during the failures'}: ${change.change}`;
  return s;
}

export const VERDICT_LABEL = {
  'common-cause': 'Likely common cause',
  'possible-pattern': 'Possible pattern',
  isolated: 'Isolated failure',
};

// Project-wide view for the Rovo agent: every defect type seen in the window, worst first, each with
// the analysis of its most recent occurrence.
export function trends(ncrs, changes = [], today, windowDays = WINDOW_DAYS) {
  const end = today || ncrs.reduce((m, n) => (n.date && n.date > m ? n.date : m), '');
  const recent = ncrs.filter((n) => n.date && n.date <= end && daysBetween(n.date, end) <= windowDays && norm(n.defect));
  const byDefect = new Map();
  for (const n of recent) {
    const k = norm(n.defect);
    if (!byDefect.has(k) || byDefect.get(k).date < n.date) byDefect.set(k, n);
  }
  return [...byDefect.values()]
    .map((latest) => {
      const a = analyze(latest, ncrs, changes, { windowDays });
      return {
        defect: latest.defect, latestKey: latest.key, count: a.cluster.length, affectedQty: a.affectedQty,
        verdict: a.verdict, headline: a.headline, suspect: a.suspects[0] || null, change: a.changes[0] || null,
        pastFix: a.pastFixes[0] || null,
      };
    })
    .sort((a, b) => (b.verdict === 'common-cause') - (a.verdict === 'common-cause') || b.count - a.count);
}

/**
 * Defect Pareto for the window: which defects cost the most pieces. Sorted by pieces affected, then
 * failures, then name. Percent is of all pieces affected in the window.
 */
export function pareto(ncrs, today, windowDays = WINDOW_DAYS) {
  const end = today || ncrs.reduce((m, n) => (n.date && n.date > m ? n.date : m), '');
  const groups = new Map();
  for (const n of ncrs) {
    if (!n.date || n.date > end || daysBetween(n.date, end) > windowDays || !norm(n.defect)) continue;
    const g = groups.get(norm(n.defect)) || { defect: n.defect, failures: 0, piecesAffected: 0, piecesScrapped: 0 };
    g.failures += 1;
    g.piecesAffected += Number(n.qtyAffected) || 0;
    g.piecesScrapped += Number(n.qtyScrapped) || 0;
    groups.set(norm(n.defect), g);
  }
  const rows = [...groups.values()].sort((a, b) => b.piecesAffected - a.piecesAffected || b.failures - a.failures || a.defect.localeCompare(b.defect));
  const total = rows.reduce((s, r) => s + r.piecesAffected, 0);
  let cum = 0;
  return rows.map((r) => {
    cum += r.piecesAffected;
    return { ...r, percent: total ? Math.round((r.piecesAffected / total) * 1000) / 10 : null, cumulativePercent: total ? Math.round((cum / total) * 1000) / 10 : null };
  });
}
