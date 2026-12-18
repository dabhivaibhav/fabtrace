// One summary of a nonconformance that the panel, the 8D report and the Rovo agent all read, so the
// three can never disagree. Pure functions: `today` is passed in, nothing calls Forge.

import { DETECTION_POINTS, normalizeDetection } from './catalog.js';
import { analyze, VERDICT_LABEL, daysBetween, WINDOW_DAYS } from './analyze.js';
import { exposureFor, lotImpactFor, yieldDrops } from './lot.js';
import { watchChange } from './watch.js';

// Response clock. Customer supplier manuals ask for containment within 24 to 48 hours, root cause in
// about 10 working days and a closed 8D in about 30 days; we use the strict end.
export const CLOCK = { containmentDays: 1, rootCauseWorkingDays: 10, closeDays: 30 };

const DAY = 86400000;
const norm = (v) => (v == null ? '' : String(v).trim().toLowerCase());
const filled = (v) => norm(v) !== '';
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const parse = (d) => {
  const t = Date.parse(`${d}T00:00:00Z`);
  return Number.isNaN(t) ? null : t;
};
export const addDays = (d, n) => iso(parse(d) + n * DAY);
export function addWorkingDays(d, n) {
  let t = parse(d);
  let left = n;
  while (left > 0) {
    t += DAY;
    const wd = new Date(t).getUTCDay();
    if (wd !== 0 && wd !== 6) left -= 1;
  }
  return iso(t);
}
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const list = (items, max = 6) => (items.length > max ? `${items.slice(0, max).join(', ')} +${items.length - max} more` : items.join(', '));

// ---------- Response clock ----------

function clockItem(due, today, done) {
  const daysLeft = daysBetween(today, due);
  const state = done ? 'done' : daysLeft < 0 ? 'overdue' : daysLeft <= 2 ? 'due-soon' : 'ok';
  return { due, daysLeft, state };
}

export function clockFor(record, today) {
  const opened = parse(record?.date) != null ? record.date : parse(String(record?.created || '').slice(0, 10)) != null ? String(record.created).slice(0, 10) : null;
  if (!opened || !today) return null;
  const containment = clockItem(addDays(opened, CLOCK.containmentDays), today, filled(record.containment));
  const rootCause = clockItem(addWorkingDays(opened, CLOCK.rootCauseWorkingDays), today, filled(record.rootCause));
  const close = clockItem(addDays(opened, CLOCK.closeDays), today, record.status === 'done');
  return { basis: record.date ? 'ncr.date' : 'created', opened, containment, rootCause, close };
}

const when = (item) => {
  if (item.state === 'done') return null;
  if (item.state === 'overdue') return `OVERDUE by ${plural(-item.daysLeft, 'day')}`;
  return plural(item.daysLeft, 'day');
};

export function deadlinesLine(clock) {
  if (!clock) return null;
  const part = (name, item) => (item.state === 'done' ? `${name} done.` : `${name} due ${item.due} (${when(item)}).`);
  return [part('Containment', clock.containment), part('Root cause', clock.rootCause), part('8D', clock.close)].join(' ');
}

// ---------- Escape point ----------

const flowIndex = (p) => DETECTION_POINTS.indexOf(p);

/**
 * Where the defect was made, where it should have been caught, and which planned controls it passed.
 * The planned controls are the library's detection points for this defect, in flow order.
 */
export function escapeFor(ncr, guidance) {
  const origin = guidance?.department || ncr?.department || null;
  if (!guidance || !origin) return { origin, detectedAt: ncr?.detectedAt || null, detectedPoint: null, planned: [], escaped: [], status: 'unknown', line: null };
  const planned = [...(guidance.detectedAt || [])].sort((a, b) => flowIndex(a) - flowIndex(b));
  const point = normalizeDetection(ncr.detectedAt, origin);
  const base = { origin, detectedAt: ncr.detectedAt || null, detectedPoint: point, planned };
  if (!point) return { ...base, escaped: [], status: 'unknown', line: null };
  let escaped;
  if (point === origin) return { ...base, escaped: [], status: 'caught-as-planned', line: `Caught in ${origin}, where it was made.` };
  if (point === planned[0]) escaped = [];
  else if (planned.includes(point)) escaped = planned.slice(0, planned.indexOf(point));
  else escaped = planned.filter((p) => flowIndex(p) < flowIndex(point));
  if (!escaped.length) return { ...base, escaped, status: 'caught-as-planned', line: `Caught at ${point}, the planned control.` };
  return { ...base, escaped, status: 'escaped', short: `Escaped ${escaped.join(', ')}, caught at ${point}`, line: `Made in ${origin}, caught at ${point}, passed ${escaped.join(', ')}.` };
}

export function escapeCluster(cluster, guidance) {
  const escaped = (cluster || []).map((n) => ({ key: n.key, lot: n.lot, e: escapeFor(n, guidance) })).filter((x) => x.e.status === 'escaped');
  return {
    escapedCount: escaped.length,
    total: (cluster || []).length,
    keys: escaped.map((x) => x.key),
    details: escaped.map((x) => `${x.key}${x.lot ? ` (lot ${x.lot})` : ''}: ${x.e.short.replace(/^Escaped/, 'escaped')}`),
  };
}

// ---------- Spec vs measured ----------

const num = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
const fmt = (n) => String(Math.round(n * 1000) / 1000);

/**
 * Compares the worst measured value with the spec (nominal plus or minus tolerance).
 * Returns null when nothing was measured.
 */
export function specCheck(record) {
  const measured = num(record?.specMeasured);
  if (measured == null) return null;
  const what = record.specCharacteristic || 'Measured value';
  const u = record.specUnit ? ` ${record.specUnit}` : '';
  const nominal = num(record.specNominal);
  const tol = num(record.specTolerance);
  if (nominal == null || tol == null) {
    return { status: 'no-spec', measured, unit: record.specUnit || '', characteristic: what, short: null, line: `${what} measured ${fmt(measured)}${u}. Spec not entered.` };
  }
  const lower = nominal - tol;
  const upper = nominal + tol;
  const spec = `spec ${fmt(nominal)} \u00b1 ${fmt(tol)}${u} (${fmt(lower)} to ${fmt(upper)})`;
  const base = { characteristic: what, unit: record.specUnit || '', nominal, tolerance: tol, lower, upper, measured };
  if (measured < lower) {
    const by = lower - measured;
    return { ...base, status: 'below', by, short: `${fmt(by)}${u} below spec`, line: `${what} measured ${fmt(measured)}${u} vs ${spec}: ${fmt(by)}${u} below the lower limit.` };
  }
  if (measured > upper) {
    const by = measured - upper;
    return { ...base, status: 'above', by, short: `${fmt(by)}${u} above spec`, line: `${what} measured ${fmt(measured)}${u} vs ${spec}: ${fmt(by)}${u} above the upper limit.` };
  }
  return { ...base, status: 'within', by: 0, short: null, line: `${what} measured ${fmt(measured)}${u} vs ${spec}: within spec.` };
}

// ---------- MRB ----------

export function mrbFor(record) {
  if (!norm(record?.disposition).startsWith('use as is')) return null;
  return { level: 'warning', line: 'Use as is needs MRB approval and customer authorization when it departs from the contract.' };
}

// ---------- Order risk ----------

export function orderRiskFor(lotImpact) {
  const lots = lotImpact || [];
  if (!lots.length) return { status: 'unknown', line: null, lots: [] };
  const rank = { short: 0, 'at-risk': 1, ok: 2, unknown: 3 };
  const sorted = [...lots].sort((a, b) => rank[a.risk] - rank[b.risk] || a.spare - b.spare);
  const status = sorted[0].risk;
  const bad = sorted.filter((l) => l.risk === 'short' || l.risk === 'at-risk');
  const text = (l) => (l.risk === 'short' ? `Lot ${l.lot} SHORT by ${-l.spare}: start ${plural(l.remakePanels, 'panel')} now.` : `Lot ${l.lot} at risk: ${l.spare} spare.`);
  const line = bad.length
    ? `${bad.slice(0, 3).map(text).join(' ')}${bad.length > 3 ? ` +${bad.length - 3} more.` : ''}`
    : `All ${plural(lots.length, 'lot')} in this pattern cover their orders.`;
  return { status, line, lots: sorted.map(({ lot, risk, spare, remakePanels }) => ({ lot, risk, spare, remakePanels })) };
}

// ---------- Verdict ----------

const shareText = (s) => {
  if (s.field === 'equipment') return `ran on ${s.value}`;
  if (s.field === 'materialLot') return `used material lot ${s.value}`;
  return `share ${s.label.toLowerCase()} ${s.value}`;
};

export function verdictLineFor(record, analysis) {
  if (filled(record.rootCause)) return `Confirmed root cause: ${record.rootCause}`;
  const s = analysis.suspects[0];
  if (analysis.verdict === 'common-cause' && s) {
    return `Likely common cause: ${s.field === 'equipment' ? s.value : `${s.label.toLowerCase()} ${s.value}`}. ${s.count} of ${s.total} "${record.defect}" failures in ${analysis.windowDays} days ${shareText(s)} (${s.lift.toFixed(1)}x more often than across all nonconformances). Suspect, not confirmed.`;
  }
  if (analysis.verdict === 'possible-pattern') return `Possible pattern: ${analysis.cluster.length} failures in ${analysis.windowDays} days, no shared factor yet.`;
  return `Isolated failure: no other "${record.defect}" in ${analysis.windowDays} days.`;
}

// ---------- Do next ----------

const MISSING_LABEL = { defect: 'defect', date: 'date found', equipment: 'equipment', processStep: 'process step' };

export function doNextFor(record, analysis, { exposure, orderRisk, lotImpact }) {
  const rows = [];
  const open = analysis.openRelated || [];
  const lots = [];
  const addLot = (l) => l && !lots.includes(l) && lots.push(l);
  if (exposure) exposure.wip.forEach((e) => addLot(e.lot));
  else open.forEach((n) => addLot(n.lot));
  addLot(record.lot);
  const keys = open.map((n) => n.key);
  if (lots.length || keys.length) {
    let text = lots.length ? `Quarantine ${lots.length === 1 ? 'lot' : 'lots'} ${list(lots)}` : 'Quarantine the affected pieces';
    if (keys.length) text += ` (open NCRs ${list(keys)})`;
    text += ` and 100% check them for ${String(record.defect || 'this defect').toLowerCase()}.`;
    if (exposure?.finished.length) {
      const customers = [...new Set(exposure.finished.map((e) => e.customer))];
      text += ` Finished ${exposure.finished.length === 1 ? 'lot' : 'lots'} ${list(exposure.finished.map((e) => e.lot))} may have shipped: tell ${customers.join(', ')}.`;
    }
    rows.push({ step: 'contain', label: 'Contain', text, lots: [...lots, ...(exposure?.finished.map((e) => e.lot) || [])], keys });
  }
  const g = analysis.guidance;
  if (g?.causes?.length) {
    const cause = g.causes.find((c) => c.matchesSuspect) || g.causes[0];
    rows.push({ step: 'verify', label: 'Verify', text: `${cause.check} (rules out: ${cause.cause.toLowerCase()}).`, lots: [], keys: [] });
  }
  const change = analysis.changes[0];
  const fix = analysis.pastFixes[0];
  if (filled(record.correctiveAction)) rows.push({ step: 'correct', label: 'Correct', text: `Recorded: ${record.correctiveAction}`, lots: [], keys: [] });
  else if (change) rows.push({ step: 'correct', label: 'Correct', text: `If verified, reverse change ${change.key}: ${change.change}`, lots: [], keys: [change.key] });
  else if (fix?.correctiveAction) rows.push({ step: 'correct', label: 'Correct', text: `As in ${fix.key}: ${fix.correctiveAction}`, lots: [], keys: [fix.key] });
  else if (g?.fixes?.length) rows.push({ step: 'correct', label: 'Correct', text: `${g.fixes[0]} (proposed).`, lots: [], keys: [] });
  const short = (lotImpact || []).filter((l) => l.risk === 'short');
  if (short.length) {
    rows.push({ step: 'remake', label: 'Remake', text: short.map((l) => `Lot ${l.lot} is ${-l.spare} short: start ${plural(l.remakePanels, 'panel')} now.`).join(' '), lots: short.map((l) => l.lot), keys: [] });
  }
  return rows.slice(0, 4);
}

// ---------- Summary ----------

/**
 * @param record the nonconformance
 * @param analysis result of analyze(), with lotImpact and yieldDrops attached by the caller
 * @param opts { lots: all lot travelers in the project, today: 'YYYY-MM-DD' }
 */
export function summarize(record, analysis, { lots = [], ncrs = [], today } = {}) {
  if (!analysis) return null;
  const suspect = analysis.suspects[0] || null;
  const change = analysis.changes[0] || null;
  const lotImpact = analysis.lotImpact || [];
  const windowStart = record.date ? addDays(record.date, -(analysis.windowDays || WINDOW_DAYS)) : null;
  const exposure = suspect ? exposureFor(suspect, change, lots, windowStart) : null;
  const escape = { ...escapeFor(record, analysis.guidance), cluster: escapeCluster(analysis.cluster, analysis.guidance) };
  const orderRisk = orderRiskFor(lotImpact);
  const clock = clockFor(record, today);
  const mrb = mrbFor(record);
  const fix = analysis.pastFixes[0];
  // Change watch on the suspected change: yield on the machine (or material) before vs after it.
  const changeWatch = change ? watchChange(change, { lots, ncrs, today }) : null;
  const drop = (analysis.yieldDrops || []).find((d) => suspect?.field === 'equipment' && norm(d.equipment) === norm(suspect.value));

  let escapeLine = escape.line;
  if (escape.status !== 'escaped' && escape.cluster.escapedCount) {
    const c = escape.cluster;
    escapeLine = `${c.escapedCount} of ${c.total} failures got past an inspection step. ${c.details.slice(0, 2).join('. ')}${c.details.length > 2 ? ` +${c.details.length - 2} more` : ''}.`;
  }
  const missing = (analysis.missing || []).map((f) => MISSING_LABEL[f] || f);

  return {
    verdict: analysis.verdict,
    verdictLabel: filled(record.rootCause) ? 'Root cause confirmed' : VERDICT_LABEL[analysis.verdict],
    suspect: suspect ? { field: suspect.field, label: suspect.label, value: suspect.value, count: suspect.count, total: suspect.total, lift: Number(suspect.lift.toFixed(1)) } : null,
    verdictLine: verdictLineFor(record, analysis),
    orderRisk,
    clock,
    deadlinesLine: deadlinesLine(clock),
    escape,
    exposure,
    mrb,
    spec: specCheck(record),
    changeWatch,
    doNext: doNextFor(record, analysis, { exposure, orderRisk, lotImpact }),
    evidence: {
      spec: specCheck(record)?.line || null,
      sharedFactor: suspect ? `${suspect.label} ${suspect.value}: ${suspect.count} of ${suspect.total} failures, ${suspect.lift.toFixed(1)}x more often than across all nonconformances.` : null,
      changeBeforeFirstFailure: change ? `Change ${change.key} on ${change.date}, ${change.daysBeforeFirst >= 0 ? `${plural(change.daysBeforeFirst, 'day')} before the first failure` : 'during the failures'}: ${change.change}` : null,
      sinceChange: changeWatch?.after?.in && changeWatch.baseline ? changeWatch.yieldLine : null,
      escape: escapeLine,
      seenBefore: fix ? `${fix.key} (${fix.date}): ${fix.rootCause || 'root cause not recorded'}${fix.correctiveAction ? ` Fixed by: ${fix.correctiveAction}` : ''}` : null,
      customerExposure: exposure?.line || null,
      yield: drop ? drop.message : null,
      mrb: mrb?.line || null,
    },
    missingLine: missing.length ? `Add ${missing.join(', ')} on the FabTrace panel.` : null,
  };
}

/**
 * Runs the whole engine for one nonconformance: root cause analysis, lot impact, yield drops and the
 * shared summary. Used by the panel, the 8D and the Rovo actions.
 */
export function analyzeNcr(record, { ncrs = [], changes = [], lots = [], today }) {
  const analysis = analyze(record, ncrs, changes);
  analysis.lotImpact = lotImpactFor(analysis, lots);
  analysis.yieldDrops = yieldDrops(lots, today).drops.filter((d) => (!record.equipment || norm(d.equipment) === norm(record.equipment)) || (record.department && d.department === record.department));
  return { analysis, summary: summarize(record, analysis, { lots, ncrs, today }) };
}
