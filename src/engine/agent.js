// What the Rovo actions return. Pure functions so the answers can be tested.
// Every result carries an `answer` object of ready lines that the agent prompt turns into one fixed
// layout; the detailed fields stay for follow-up questions.

import { VERDICT_LABEL, trends, pareto } from './analyze.js';
import { lotStatus, yieldDrops } from './lot.js';
import { analyzeNcr } from './summary.js';
import { watchChanges } from './watch.js';

export const lotForAgent = (l) => l && ({
  lot: l.lot, orderQty: l.orderQty, piecesStarted: l.started, piecesPerPanel: l.piecesPerPanel, scrapped: l.scrapped,
  reworked: l.reworked, goodPiecesLeft: l.goodLeft, sparePieces: l.spare, risk: l.risk, remakePanels: l.remakePanels, message: l.message,
});

const doNextLines = (summary) => (summary?.doNext || []).map((d) => `${d.label}: ${d.text}`);

export function ncrAnswer(summary) {
  if (!summary) return null;
  const e = summary.evidence;
  return {
    template: 'ncr',
    verdictLine: summary.verdictLine,
    orderRiskLine: summary.orderRisk?.line || null,
    deadlinesLine: summary.deadlinesLine,
    evidence: {
      spec: e.spec, sharedFactor: e.sharedFactor, changeBeforeFirstFailure: e.changeBeforeFirstFailure, sinceChange: e.sinceChange, escape: e.escape,
      seenBefore: e.seenBefore, customerExposure: e.customerExposure, yield: e.yield, mrb: e.mrb,
    },
    doNext: doNextLines(summary),
    missingDataLine: summary.missingLine,
  };
}

/** Result of the analyze-nonconformance action for an NCR or a lot traveler. */
export function forAgent({ record, analysis, summary, lot, lotNcrs, yieldDrops: drops }) {
  if (record.kind === 'lot') {
    return {
      issueKey: record.key, type: 'lot traveler', lotStatus: lotForAgent(lot),
      steps: lot.steps.map((st) => ({ department: st.department, date: st.date, equipment: st.equipment, piecesIn: st.in, reworked: st.rework || 0, scrapped: st.scrap || 0, firstPassYield: st.yield == null ? null : Number(st.yield.toFixed(3)) })),
      nonconformancesOnThisLot: lotNcrs,
      yieldDropsOnThisLotsMachines: drops.map((d) => d.message),
      answer: { template: 'lot', lotLine: lot.message, nonconformances: (lotNcrs || []).map((n) => `${n.key}: ${n.defect} (${n.qtyAffected ?? '?'} pieces, ${n.disposition || 'no disposition'})`), yieldDrops: drops.map((d) => d.message) },
    };
  }
  if (!analysis) {
    return { issueKey: record.key, note: 'This issue has no FabTrace data yet. Ask the user to fill it in on the FabTrace panel.' };
  }
  const s = analysis.suspects[0];
  return {
    issueKey: record.key,
    answer: ncrAnswer(summary),
    nonconformance: { lot: record.lot, department: record.department, defect: record.defect, detectedAt: record.detectedAt, processStep: record.processStep, equipment: record.equipment, date: record.date, piecesAffected: record.qtyAffected, piecesInLot: record.qtyLot, disposition: record.disposition, reworked: record.qtyReworked, scrapped: record.qtyScrapped },
    verdict: VERDICT_LABEL[analysis.verdict],
    headline: analysis.headline,
    sameDefectLast30Days: analysis.cluster.map((n) => ({ key: n.key, date: n.date, lot: n.lot, equipment: n.equipment, materialLot: n.materialLot, shift: n.shift, piecesAffected: n.qtyAffected, disposition: n.disposition, status: n.status })),
    piecesAffected: analysis.affectedQty,
    suspectedCause: s ? { factor: s.label, value: s.value, sharedBy: `${s.count} of ${s.total}`, timesMoreCommonHereThanAcrossAllNcrs: Number(s.lift.toFixed(1)), meaning: `${s.label} ${s.value} appears in ${s.count} of ${s.total} of these failures, ${s.lift.toFixed(1)}x its share across all nonconformances in the window` } : null,
    factorsChecked: analysis.factors.map((f) => ({ factor: f.label, mostCommon: f.value, sharedBy: `${f.count} of ${f.total}` })),
    processChangesBeforeFirstFailure: analysis.changes.map((c) => ({ key: c.key, date: c.date, equipment: c.equipment, materialLot: c.materialLot, change: c.change, daysBeforeFirstFailure: c.daysBeforeFirst, linkedBy: c.via?.label })),
    usualCausesToRuleOut: analysis.guidance ? analysis.guidance.causes.map((x) => ({ cause: x.cause, check: x.check, matchesData: x.matchesSuspect })) : null,
    usualFixes: analysis.guidance?.fixes || null,
    sameDefectFixedBefore: analysis.pastFixes.map((n) => ({ key: n.key, date: n.date, rootCause: n.rootCause, correctiveAction: n.correctiveAction })),
    openNcrsToContain: analysis.openRelated.map((n) => n.key),
    lotsToContain: summary?.doNext.find((d) => d.step === 'contain')?.lots || [],
    lotsAffected: analysis.lotImpact,
    thisLot: lotForAgent(lot),
    yieldDrops: (analysis.yieldDrops || []).map((d) => d.message),
    escapePoint: summary?.escape?.line || null,
    customerExposure: summary?.exposure || null,
    deadlines: summary?.clock || null,
    missingData: analysis.missing,
    recordedRootCause: record.rootCause || null,
    recordedCorrectiveAction: record.correctiveAction || null,
  };
}

const RISK_RANK = { short: 0, 'at-risk': 1 };

/** Result of the find-defect-trends action for a project. */
export function trendsForAgent(projectKey, { ncrs, changes, lots }, today) {
  const list = trends(ncrs, changes, today);
  const statuses = lots.map((l) => ({ key: l.key, ...lotStatus(l) }));
  const atRisk = statuses.filter((l) => l.risk in RISK_RANK).sort((a, b) => RISK_RANK[a.risk] - RISK_RANK[b.risk] || a.spare - b.spare);
  const drops = yieldDrops(lots, today).drops;
  const top3 = pareto(ncrs, today).slice(0, 3);
  const watched = watchChanges(changes, { lots, ncrs }, today);
  const toReview = watched.filter((w) => w.status === 'drop' || w.status === 'failures');
  let topSummary = null;
  if (top3.length) {
    const latest = ncrs.filter((n) => String(n.defect).trim().toLowerCase() === top3[0].defect.trim().toLowerCase()).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    if (latest) topSummary = analyzeNcr(latest, { ncrs, changes, lots, today }).summary;
  }
  return {
    projectKey,
    windowDays: 30,
    nonconformancesInProject: ncrs.length,
    lotsTracked: lots.length,
    answer: {
      template: 'trends',
      pareto: top3.map((p) => `${p.defect}: ${p.failures} ${p.failures === 1 ? 'failure' : 'failures'}, ${p.piecesAffected} pieces (${p.percent ?? 0}%)`),
      lotsAtRisk: atRisk.map((l) => l.message),
      yieldDrops: drops.map((d) => d.message),
      changesToReview: toReview.map((w) => `${w.key} (${w.subject}, ${w.date}): ${w.headline} ${w.yieldLine}`),
      topDefect: top3[0]?.defect || null,
      topDefectVerdict: topSummary?.verdictLine || null,
      doNext: doNextLines(topSummary),
    },
    pareto: top3,
    lotsAtRisk: atRisk.map((l) => ({ key: l.key, lot: l.lot, risk: l.risk, message: l.message })),
    yieldDrops: drops.map((d) => d.message),
    changeWatch: watched.map((w) => ({ key: w.key, subject: w.subject, date: w.date, status: w.status, headline: w.headline, yieldLine: w.yieldLine, failuresLine: w.failLine })),
    defects: list.map((t) => ({
      defect: t.defect, failuresLast30Days: t.count, piecesAffected: t.affectedQty, verdict: VERDICT_LABEL[t.verdict],
      headline: t.headline, latestNcr: t.latestKey,
      suspectedCause: t.suspect ? `${t.suspect.label} ${t.suspect.value} (${t.suspect.count} of ${t.suspect.total})` : null,
      processChange: t.change ? `${t.change.key} on ${t.change.date}: ${t.change.change}` : null,
      fixedBefore: t.pastFix ? `${t.pastFix.key}: ${t.pastFix.correctiveAction || t.pastFix.rootCause}` : null,
    })),
  };
}

/** Result of the trace-lot action: a customer found a defect on a lot, which other lots to check. */
export function traceForAgent(trace) {
  if (!trace) return { error: 'I could not find that lot traveler in this project.' };
  return {
    lot: trace.lot,
    defect: trace.defect,
    answer: {
      template: 'trace',
      traceLine: trace.line,
      checked: trace.checked,
      lotsToCheck: trace.sisters.map((s) => `${s.lot} (${s.customer}, ${s.finished ? 'finished, may have shipped' : 'in process, can be held'}): shared ${s.shared.join('; ')}${s.alreadyFailed ? '. Already has a nonconformance' : ''}`),
    },
    sisterLots: trace.sisters,
  };
}

/** Result for a process change: the change watch. */
export function changeForAgent(record, watch) {
  return {
    issueKey: record.key, type: 'process change',
    change: { date: record.date, department: record.department, equipment: record.equipment, materialLot: record.materialLot, change: record.change },
    answer: watch ? { template: 'change', headline: watch.headline, yieldLine: watch.yieldLine, failuresLine: watch.failLine } : null,
    watch,
  };
}
