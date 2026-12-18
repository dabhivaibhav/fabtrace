// Change watch and escape trace: two things a PCB fab quality team does by hand today.
// Pure functions, no Forge imports.
//
// Change watch (management of change): every process change (setpoint, maintenance, new material lot)
// is watched automatically. FabTrace compares first pass yield on the changed machine or material
// before and after the change, and counts nonconformances that share it afterwards, in any
// department (a new core lot can fail in Drilling, two steps later).
//
// Escape trace (customer complaint): a customer finds a defect on a lot. Which other lots ran on the
// same machines, or used the same material lots, at the same time? Those are the lots to check and
// the customers to call within 24 hours.

import { findDefect, DEFECTS } from './catalog.js';
import { stepYield, pct } from './lot.js';

export const WATCH_BEFORE_DAYS = 30;   // baseline: this many days before the change
export const WATCH_MIN_PIECES = 40;    // judge yield only on this many pieces or more
export const WATCH_DROP = 0.05;        // 5 points below the baseline is a drop
export const WATCH_MIN_NCRS = 3;       // this many failures sharing the change is a pattern
export const WATCH_ACTIVE_DAYS = 60;   // project overview: changes from the last 60 days
export const TRACE_DAYS = 7;           // sister lots: same machine within this many days

const DAY = 86400000;
const norm = (v) => String(v ?? '').trim().toLowerCase();
const same = (a, b) => norm(a) !== '' && norm(a) === norm(b);
const t = (d) => Date.parse(`${String(d).slice(0, 10)}T00:00:00Z`);
const num = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.floor(Number(v)) : 0);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const finishedLot = (l) => (l.steps || []).some((s) => s.department === 'Electrical test');

function agg(steps) {
  const inn = steps.reduce((a, s) => a + num(s.in), 0);
  const failed = steps.reduce((a, s) => a + (num(s.in) - Math.round((stepYield(s) ?? 1) * num(s.in))), 0);
  return {
    in: inn,
    scrap: steps.reduce((a, s) => a + num(s.scrap), 0),
    rework: steps.reduce((a, s) => a + num(s.rework), 0),
    yield: inn ? (inn - failed) / inn : null,
    lots: [...new Set(steps.map((s) => s.lotNo))],
  };
}

/**
 * Watches one process change. Returns the yield before and after it on the changed machine (or
 * material lot), the failures that share it since, and a status:
 *   drop      yield fell by WATCH_DROP or more
 *   failures  WATCH_MIN_NCRS or more failures share the change (often downstream)
 *   watching  not enough pieces through it yet to judge
 *   ok        enough pieces, no drop, no pattern
 */
export function watchChange(change, { lots = [], ncrs = [], today } = {}) {
  if (!change?.date || (!change.equipment && !change.materialLot)) return null;
  const start = t(change.date);
  const end = today ? t(today) : Infinity;
  if (Number.isNaN(start)) return null;
  const byMaterial = Boolean(change.materialLot);
  const subject = byMaterial ? `material lot ${change.materialLot}` : change.equipment;

  const steps = lots.flatMap((l) => (l.steps || []).map((s) => ({ ...s, lotNo: l.lot })))
    .filter((s) => num(s.in) && !Number.isNaN(t(s.date)) && t(s.date) <= end);
  const inDept = (s) => !change.department || same(s.department, change.department);
  const hit = (s) => (byMaterial ? same(s.materialLot, change.materialLot) : same(s.equipment, change.equipment) && inDept(s));

  const after = agg(steps.filter((s) => hit(s) && t(s.date) >= start));
  // Baseline: the same machine before the change. For a new material lot, or a machine with no
  // history, use the rest of the department over the same period.
  let baseline = null;
  let baselineLabel = '';
  if (!byMaterial) {
    const before = agg(steps.filter((s) => hit(s) && t(s.date) < start && start - t(s.date) <= WATCH_BEFORE_DAYS * DAY));
    if (before.in >= WATCH_MIN_PIECES) {
      baseline = before;
      baselineLabel = `before the change (${plural(before.lots.length, 'lot')})`;
    }
  }
  if (!baseline) {
    const peers = agg(steps.filter((s) => inDept(s) && !hit(s) && (byMaterial ? t(s.date) < start && start - t(s.date) <= WATCH_BEFORE_DAYS * DAY : t(s.date) >= start)));
    if (peers.in >= WATCH_MIN_PIECES) {
      baseline = peers;
      baselineLabel = byMaterial ? `with the previous material (${plural(peers.lots.length, 'lot')})` : `on the department's other machines (${plural(peers.lots.length, 'lot')})`;
    }
  }

  // Failures since the change that share its machine or material lot, in any department.
  const linked = ncrs.filter((n) => !Number.isNaN(t(n.date)) && t(n.date) >= start && t(n.date) <= end
    && (byMaterial ? same(n.materialLot, change.materialLot) : same(n.equipment, change.equipment)));
  const byDefect = new Map();
  for (const n of linked) {
    const k = n.defect || 'Unspecified defect';
    const e = byDefect.get(k) || { defect: k, count: 0, pieces: 0, departments: new Set(), keys: [] };
    e.count += 1;
    e.pieces += num(n.qtyAffected);
    if (n.department) e.departments.add(n.department);
    e.keys.push(n.key);
    byDefect.set(k, e);
  }
  const failures = [...byDefect.values()].map((e) => ({ ...e, departments: [...e.departments] })).sort((a, b) => b.count - a.count);
  const downstream = failures.filter((f) => change.department && f.departments.some((d) => !same(d, change.department)));

  const gap = baseline && after.in >= WATCH_MIN_PIECES && after.yield != null && baseline.yield != null ? baseline.yield - after.yield : null;
  let status = 'ok';
  if (gap != null && gap >= WATCH_DROP) status = 'drop';
  else if (linked.length >= WATCH_MIN_NCRS) status = 'failures';
  else if (after.in < WATCH_MIN_PIECES) status = 'watching';

  const days = today ? Math.round((end - start) / DAY) : null;
  const yieldLine = after.in
    ? `First pass yield on ${subject} since the change: ${pct(after.yield)} (${plural(after.lots.length, 'lot')}, ${after.in} pieces, ${after.scrap} scrapped)${baseline ? ` vs ${pct(baseline.yield)} ${baselineLabel}` : ''}.`
    : `No lots have run on ${subject} since the change yet.`;
  const top = failures[0];
  const failLine = linked.length
    ? `${plural(linked.length, 'nonconformance')} since the change share ${subject}: ${failures.map((f) => `${f.defect} x${f.count}${f.departments.length ? ` (${f.departments.join(', ')})` : ''}`).join('; ')}.`
    : `No nonconformances share ${subject} since the change.`;
  const headline = {
    drop: `Yield dropped after this change: ${pct(after.yield)} vs ${pct(baseline?.yield)}. Review it or set it back.`,
    failures: downstream.length
      ? `${plural(linked.length, 'failure')} since this change, ${downstream.length === failures.length ? 'all' : 'some'} downstream in ${[...new Set(downstream.flatMap((f) => f.departments))].join(', ')}. Review it.`
      : `${plural(linked.length, 'failure')} since this change share ${subject}. Review it.`,
    watching: `Watching: ${after.in} of ${WATCH_MIN_PIECES} pieces needed to judge this change.`,
    ok: `No effect seen: yield and failures are normal since this change.`,
  }[status];

  return {
    key: change.key || null, date: change.date, department: change.department || null, subject, status, daysSince: days,
    after, baseline, baselineLabel, gap, failures, downstream: downstream.length > 0, topDefect: top?.defect || null,
    headline, yieldLine, failLine,
  };
}

/** Every recent change, worst first. For the project overview and the Rovo agent. */
export function watchChanges(changes, data, today) {
  const end = today ? t(today) : Infinity;
  const rank = { drop: 0, failures: 1, watching: 2, ok: 3 };
  return (changes || [])
    .filter((c) => !today || (end - t(c.date)) / DAY <= WATCH_ACTIVE_DAYS)
    .map((c) => watchChange(c, { ...data, today }))
    .filter(Boolean)
    .sort((a, b) => rank[a.status] - rank[b.status] || String(b.date).localeCompare(String(a.date)));
}

/** Finds a library defect from loose words such as "over-etch" or "via cap". */
export function lookupDefect(words) {
  const exact = findDefect(words);
  if (exact) return exact;
  const w = norm(words).replace(/[^a-z0-9 ]+/g, ' ').trim();
  if (!w) return null;
  return DEFECTS.find((x) => norm(x.defect).replace(/[^a-z0-9 ]+/g, ' ').includes(w) || x.id.replace(/-/g, ' ').includes(w)) || null;
}

/**
 * Escape trace for a lot. Looks at the steps where this lot had trouble (scrap, rework, or a
 * nonconformance raised in that department), or only the department that causes `defect` when one
 * is given. Finds the sister lots: the same machine since its last process change (or within
 * TRACE_DAYS when there was none), or the same material lot at any time.
 */
export function traceLot(target, { lots = [], ncrs = [], changes = [], defect } = {}) {
  if (!target) return null;
  const lotNcrs = ncrs.filter((n) => same(n.lot, target.lot));
  const known = defect ? lookupDefect(defect) : null;
  const depts = new Set();
  if (known) depts.add(norm(known.department));
  else {
    for (const s of target.steps || []) if (num(s.scrap) || num(s.rework)) depts.add(norm(s.department));
    for (const n of lotNcrs) if (n.department) depts.add(norm(n.department));
  }
  const steps = (target.steps || []).filter((s) => depts.has(norm(s.department)));
  if (!steps.length) {
    return { lot: target.lot, departments: [], sisters: [], checked: [], line: `Lot ${target.lot}: no failing step to trace from yet.` };
  }

  const sisters = new Map();
  const add = (l, why) => {
    const e = sisters.get(l.lot) || {
      lot: l.lot, key: l.key || null, customer: l.customer || 'Unknown customer', partNumber: l.partNumber || '',
      finished: finishedLot(l), shared: [], ncrs: ncrs.filter((n) => same(n.lot, l.lot)).map((n) => ({ key: n.key, defect: n.defect, department: n.department })),
    };
    if (!e.shared.includes(why)) e.shared.push(why);
    sisters.set(l.lot, e);
  };
  const checked = [];
  for (const s of steps) {
    if (s.equipment) {
      // Window: since the last change on this machine before the step, otherwise a week either side.
      const change = changes.filter((c) => same(c.equipment, s.equipment) && t(c.date) <= t(s.date)).sort((a, b) => t(b.date) - t(a.date))[0];
      const from = change && (t(s.date) - t(change.date)) / DAY <= 30 ? t(change.date) : t(s.date) - TRACE_DAYS * DAY;
      const to = change && from === t(change.date) ? Infinity : t(s.date) + TRACE_DAYS * DAY;
      checked.push(`${s.department} on ${s.equipment} ${change && to === Infinity ? `since the change on ${change.date}` : `within ${TRACE_DAYS} days`}`);
      for (const l of lots) {
        if (same(l.lot, target.lot)) continue;
        const st = (l.steps || []).find((x) => same(x.department, s.department) && same(x.equipment, s.equipment) && t(x.date) >= from && t(x.date) <= to);
        if (st) add(l, `${s.equipment} (${s.department}, ${st.date})`);
      }
    }
    if (s.materialLot) {
      checked.push(`material lot ${s.materialLot}`);
      for (const l of lots) {
        if (same(l.lot, target.lot)) continue;
        if ((l.steps || []).some((x) => same(x.materialLot, s.materialLot))) add(l, `material lot ${s.materialLot}`);
      }
    }
  }

  const sameDefect = (e) => (known || defect ? e.ncrs.some((n) => same(n.defect, known?.defect || defect)) : e.ncrs.length > 0);
  const list = [...sisters.values()].map((e) => ({ ...e, alreadyFailed: sameDefect(e) }))
    .sort((a, b) => Number(b.finished) - Number(a.finished) || b.shared.length - a.shared.length || a.lot.localeCompare(b.lot));
  const shipped = list.filter((e) => e.finished);
  const customers = [...new Set(list.map((e) => e.customer))];
  const line = list.length
    ? `${plural(list.length, 'other lot')} shared a machine or material with lot ${target.lot}${known ? ` where ${known.defect.toLowerCase()} starts (${known.department})` : ''}. ${shipped.length ? `${plural(shipped.length, 'finished lot')} may have shipped (${[...new Set(shipped.map((e) => e.customer))].join(', ')}): check those first.` : 'None has finished yet: all can still be held.'} Customers involved: ${customers.join(', ')}.`
    : `No other lot shared a machine or material with lot ${target.lot} in the failing steps.`;
  return { lot: target.lot, customer: target.customer || null, defect: known?.defect || defect || null, departments: steps.map((s) => s.department), checked: [...new Set(checked)], sisters: list, line };
}
