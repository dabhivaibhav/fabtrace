import Resolver from '@forge/resolver';
import { VERDICT_LABEL } from './engine/analyze.js';
import { analyzeNcr } from './engine/summary.js';
import { forAgent, trendsForAgent, traceForAgent, changeForAgent } from './engine/agent.js';
import { watchChange, traceLot } from './engine/watch.js';
import { render8D } from './engine/eightd.js';
import { getRecord, listProjectRecords, saveRecord, createRecord, moveToStage, addRemoteLink, needsLabel, setKindLabel } from './fab/jira.js';
import { listSpaces, createPage } from './fab/confluence.js';
import { lotStatus, yieldDrops } from './engine/lot.js';
import { buildSample } from './fab/sample.js';

const ISSUE_KEY = /^[A-Z][A-Z0-9_]+-\d+$/;
const PROJECT_KEY = /^[A-Z][A-Z0-9_]+$/;

const originOf = (url) => {
  try {
    return url ? new URL(url).origin : null;
  } catch {
    return null;
  }
};

const today = () => new Date().toISOString().slice(0, 10);
const sameLot = (a, b) => String(a || '').trim().toLowerCase() !== '' && String(a).trim().toLowerCase() === String(b || '').trim().toLowerCase();

/**
 * Loads one record and every FabTrace record in its project, then runs the engines:
 * root cause for a nonconformance, piece count and yield for a lot traveler.
 */
async function analyzeIssue(issueKey, as = 'user') {
  const record = await getRecord(issueKey, as);
  if (needsLabel(record)) {
    // Repair it so project-wide searches (trends, the Rovo agent) see this record too. Best effort:
    // runs as the viewer, so it only succeeds for people who can edit the work item.
    try {
      await setKindLabel(issueKey, record.kind, 'user');
    } catch (e) {
      console.warn(`Could not relabel ${issueKey}: ${e.message}`);
    }
  }
  const data = await listProjectRecords(record.projectKey, as);
  // Search can lag a write by a moment, so always use the freshly read record for this issue.
  const without = (list) => list.filter((n) => n.key !== record.key);
  const ncrs = record.kind === 'ncr' ? [...without(data.ncrs), record] : without(data.ncrs);
  const lots = record.kind === 'lot' ? [...without(data.lots), record] : without(data.lots);
  const changes = record.kind === 'change' ? [...without(data.changes), record] : without(data.changes);
  const counts = { ncrs: ncrs.length, changes: changes.length, lots: lots.length };

  if (record.kind === 'lot') {
    const yields = yieldDrops(lots, today());
    const status = lotStatus(record);
    const myMachines = new Set(status.steps.map((st) => `${st.department}|${st.equipment}`));
    return {
      record, counts, lot: status,
      lotNcrs: ncrs.filter((n) => sameLot(n.lot, record.lot)).map(({ key, defect, department, disposition, qtyAffected, date, status: st }) => ({ key, defect, department, disposition, qtyAffected, date, status: st })),
      yieldDrops: yields.drops.filter((d) => myMachines.has(`${d.department}|${d.equipment}`)),
      trace: traceLot(record, { lots, ncrs, changes }),
    };
  }
  if (record.kind === 'change') {
    return { record, counts, watch: watchChange(record, { lots, ncrs, today: today() }) };
  }
  if (record.kind === 'ncr' && record.defect) {
    const { analysis, summary } = analyzeNcr(record, { ncrs, changes, lots, today: today() });
    const lotRecord = lots.find((l) => sameLot(l.lot, record.lot));
    return { record, counts, analysis, summary, lot: lotRecord ? lotStatus(lotRecord) : null };
  }
  return { record, counts, analysis: null };
}

async function publish8D(issueKey, { spaceKey, siteUrl }) {
  const { record, analysis, summary } = await analyzeIssue(issueKey);
  if (!analysis) throw new Error('Add the process data for this nonconformance first.');
  const generatedAt = new Date().toISOString();
  const team = [record.assignee && `${record.assignee} (owner)`, record.reporter && `${record.reporter} (reported)`].filter(Boolean);
  const title = `8D-${record.key}: ${record.defect}, lot ${record.lot || '?'} (${generatedAt.slice(0, 16).replace('T', ' ')} UTC)`;
  const page = await createPage({ spaceKey, title, siteUrl, body: render8D(record, analysis, { siteUrl, team, generatedAt, summary }) });
  try {
    await addRemoteLink(record.key, page.url, `8D report (${generatedAt.slice(0, 10)})`);
  } catch (error) {
    console.warn(`8D page created but could not link it to ${record.key}: ${error.message}`);
  }
  return { page, verdict: analysis.verdict };
}

// ---------- Jira issue panel ----------

const resolver = new Resolver();

const safe = (fn) => async (req) => {
  try {
    // siteUrl lets the panel build absolute links to other Jira issues.
    return { ok: true, siteUrl: req.context?.siteUrl || null, ...(await fn(req)) };
  } catch (error) {
    console.error(error);
    return { ok: false, error: error.message };
  }
};

const panel = ({ context }) => ({
  issueKey: context.extension?.issue?.key,
  siteUrl: context.siteUrl || null,
});

resolver.define('getAnalysis', safe(async (req) => analyzeIssue(panel(req).issueKey, 'app')));

resolver.define(
  'saveData',
  safe(async (req) => {
    const { issueKey } = panel(req);
    const kind = ['ncr', 'change', 'lot'].includes(req.payload?.kind) ? req.payload.kind : 'ncr';
    await saveRecord(issueKey, kind, req.payload?.data || {});
    return analyzeIssue(issueKey, 'app');
  })
);

// Creates sample nonconformances and process changes in this project and makes the current issue
// the newest failure, so the pattern is visible right away. Runs as the user, who must be able to
// create issues in the project.
resolver.define(
  'loadSample',
  safe(async (req) => {
    const { issueKey } = panel(req);
    const record = await getRecord(issueKey, 'user');
    const existing = await listProjectRecords(record.projectKey, 'user');
    const alreadyLoaded = [...existing.ncrs, ...existing.lots, ...existing.changes].some((n) => n.labels.includes('fabtrace-sample'));
    const sample = buildSample(new Date());
    if (alreadyLoaded) {
      // The sample is in place (for example, an earlier load stopped before its last step):
      // only turn this work item into today's nonconformance, and never create the sample twice.
      if (record.kind) throw new Error('Sample data is already loaded in this project.');
      await saveRecord(issueKey, sample.current.kind, sample.current.data);
      return analyzeIssue(issueKey, 'app');
    }
    const base = { projectKey: record.projectKey, issueTypeId: record.issueTypeId };
    // Small batches keep Jira's rate limits happy.
    const created = [];
    for (let i = 0; i < sample.records.length; i += 6) {
      const batch = sample.records.slice(i, i + 6);
      created.push(...(await Promise.all(batch.map(async (r) => ({ key: await createRecord({ ...base, ...r }), stage: r.stage })))));
    }
    // Spread the sample across the board columns, a few at a time.
    const moves = created.filter((c) => c.stage && c.stage !== 'backlog');
    for (let i = 0; i < moves.length; i += 6) {
      await Promise.all(moves.slice(i, i + 6).map((c) => moveToStage(c.key, c.stage).catch(() => false)));
    }
    await saveRecord(issueKey, sample.current.kind, sample.current.data);
    return analyzeIssue(issueKey, 'app');
  })
);

resolver.define('listSpaces', safe(async () => ({ spaces: await listSpaces() })));

resolver.define(
  'publish8D',
  safe(async (req) => {
    const spaceKey = req.payload?.spaceKey;
    if (!spaceKey) throw new Error('Choose a Confluence space first.');
    return publish8D(panel(req).issueKey, { spaceKey, siteUrl: panel(req).siteUrl });
  })
);

export const handler = resolver.getDefinitions();

// ---------- Rovo actions ----------

function actionIssueKey(payload) {
  const raw = String(payload?.issueKey || payload?.context?.jira?.issueKey || '').trim().toUpperCase();
  if (!ISSUE_KEY.test(raw)) throw new Error('I need a Jira issue key such as FAB-12, or open the nonconformance and ask again.');
  return raw;
}

export async function analyzeNcrAction(payload) {
  try {
    const res = await analyzeIssue(actionIssueKey(payload));
    return res.record.kind === 'change' ? changeForAgent(res.record, res.watch) : forAgent(res);
  } catch (error) {
    return { error: error.message };
  }
}

export async function defectTrendsAction(payload) {
  try {
    const projectKey = String(payload?.projectKey || payload?.context?.jira?.projectKey || '').trim().toUpperCase();
    if (!PROJECT_KEY.test(projectKey)) return { error: 'I need the Jira project key that holds the nonconformances, for example FAB.' };
    return trendsForAgent(projectKey, await listProjectRecords(projectKey), today());
  } catch (error) {
    return { error: error.message };
  }
}

export async function publish8DAction(payload) {
  try {
    const spaceKey = String(payload?.spaceKey || '').trim();
    if (!spaceKey) return { error: 'I need the key of the Confluence space to publish the 8D report in.' };
    const { page, verdict } = await publish8D(actionIssueKey(payload), { spaceKey, siteUrl: originOf(payload?.context?.jira?.url) });
    return { verdict: VERDICT_LABEL[verdict], pageTitle: page.title, pageUrl: page.url };
  } catch (error) {
    return { error: error.message };
  }
}

export async function traceLotAction(payload) {
  try {
    const lotNo = String(payload?.lot || '').trim();
    if (!lotNo) return { error: 'I need the lot number the customer reported, for example L24-1197.' };
    let projectKey = String(payload?.projectKey || payload?.context?.jira?.projectKey || '').trim().toUpperCase();
    const issueKey = String(payload?.context?.jira?.issueKey || '').trim().toUpperCase();
    if (!PROJECT_KEY.test(projectKey) && ISSUE_KEY.test(issueKey)) projectKey = issueKey.replace(/-\d+$/, '');
    if (!PROJECT_KEY.test(projectKey)) return { error: 'I need the Jira project key that holds the lot travelers, for example FAB.' };
    const { lots, ncrs, changes } = await listProjectRecords(projectKey);
    const target = lots.find((l) => sameLot(l.lot, lotNo));
    if (!target) return { error: `No lot traveler for ${lotNo} in project ${projectKey}.` };
    return traceForAgent(traceLot(target, { lots, ncrs, changes, defect: String(payload?.defect || '').trim() || undefined }));
  } catch (error) {
    return { error: error.message };
  }
}
