import api, { route } from '@forge/api';

// FabTrace keeps its process data in one Jira issue property on each record, so it needs no custom
// fields, no admin setup and no Forge storage. Records are also labelled so JQL can find them.
export const PROPERTY = 'fabtrace';
export const LABEL = 'fabtrace';
export const CHANGE_LABEL = 'fabtrace-change';
export const LOT_LABEL = 'fabtrace-lot';
const LABEL_FOR = { ncr: LABEL, change: CHANGE_LABEL, lot: LOT_LABEL };

// Fields a process engineer fills in on a nonconformance (NCR), in form order.
// Quantities are pieces (individual circuits), the unit fabs check before routing.
export const NCR_FIELDS = [
  'lot', 'partNumber', 'customer', 'department', 'defect', 'detectedAt', 'processStep', 'equipment',
  'materialLot', 'shift', 'date', 'qtyAffected', 'qtyLot', 'disposition', 'qtyReworked', 'qtyScrapped',
  'specCharacteristic', 'specUnit', 'specNominal', 'specTolerance', 'specMeasured',
  'containment', 'rootCause', 'correctiveAction',
];
export const CHANGE_FIELDS = ['department', 'equipment', 'processStep', 'materialLot', 'date', 'change'];
export const LOT_FIELDS = ['lot', 'partNumber', 'customer', 'orderQty', 'panelsStarted', 'arraysPerPanel', 'piecesPerArray', 'dueDate'];
export const STEP_FIELDS = ['department', 'date', 'in', 'pass', 'rework', 'scrap', 'equipment', 'materialLot', 'shift', 'note'];
const NUMERIC = new Set(['qtyAffected', 'qtyLot', 'qtyReworked', 'qtyScrapped', 'orderQty', 'panelsStarted', 'arraysPerPanel', 'piecesPerArray', 'in', 'pass', 'rework', 'scrap']);
// Spec values can be fractions (3.5 um of nickel), so they keep up to 3 decimals.
const DECIMAL = new Set(['specNominal', 'specTolerance', 'specMeasured']);
const FIELDS_FOR = { ncr: NCR_FIELDS, change: CHANGE_FIELDS, lot: LOT_FIELDS };

export async function readJson(response, what) {
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`${what} failed (${response.status}): ${body.slice(0, 300)}`);
  }
  // Some writes answer with no body (204, or 201 when an issue property is first created).
  const text = await response.text();
  return text ? JSON.parse(text) : {};
}

// The panel reads as the app (Jira already checked the viewer can see the issue); every write and
// every Rovo action runs as the user, so their own Jira permissions apply.
const jira = (as = 'user') => (as === 'app' ? api.asApp() : api.asUser());

const clean = (fields, data) => {
  const out = {};
  for (const f of fields) {
    const v = data?.[f];
    if (v === undefined || v === null || v === '') continue;
    if (DECIMAL.has(f)) {
      const n = Number(String(v).replace(',', '.'));
      if (Number.isFinite(n) && n >= 0) out[f] = Math.round(n * 1000) / 1000;
    } else if (NUMERIC.has(f)) {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) out[f] = Math.floor(n);
    } else out[f] = String(v).trim().slice(0, 1000);
  }
  return out;
};

/** Validated property value for a record kind. Lot travelers keep up to 40 department steps. */
export function toValue(kind, data) {
  const value = { kind, ...clean(FIELDS_FOR[kind], data) };
  if (kind === 'lot') value.steps = (Array.isArray(data?.steps) ? data.steps : []).slice(0, 40).map((st) => clean(STEP_FIELDS, st)).filter((st) => st.department);
  return value;
}

const toRecord = (issue) => {
  const prop = issue.properties?.[PROPERTY] || {};
  const f = issue.fields || {};
  return {
    ...prop,
    key: issue.key,
    id: issue.id,
    summary: f.summary || '',
    status: f.status?.statusCategory?.key === 'done' ? 'done' : 'open',
    statusName: f.status?.name || '',
    projectKey: f.project?.key || '',
    issueTypeId: f.issuetype?.id || '',
    labels: f.labels || [],
  };
};

/** One issue with its FabTrace data. */
export async function getRecord(issueKey, as = 'user') {
  const raw = await readJson(
    await jira(as).requestJira(route`/rest/api/3/issue/${issueKey}?fields=summary,status,project,issuetype,labels,assignee,reporter&properties=${PROPERTY}`),
    `Read ${issueKey}`
  );
  const record = toRecord(raw);
  record.assignee = raw.fields?.assignee?.displayName || null;
  record.reporter = raw.fields?.reporter?.displayName || null;
  return record;
}

const quoteJql = (v) => `"${String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/** All FabTrace records in a project (NCRs and process changes), newest first, up to 200. */
export async function listProjectRecords(projectKey, as = 'user') {
  const jql = `project = ${quoteJql(projectKey)} AND labels in (${LABEL}, ${CHANGE_LABEL}, ${LOT_LABEL}) ORDER BY created DESC`;
  const records = [];
  let token;
  do {
    const path = token
      ? route`/rest/api/3/search/jql?jql=${jql}&fields=summary,status,project,issuetype,labels&properties=${PROPERTY}&maxResults=100&nextPageToken=${token}`
      : route`/rest/api/3/search/jql?jql=${jql}&fields=summary,status,project,issuetype,labels&properties=${PROPERTY}&maxResults=100`;
    const data = await readJson(await jira(as).requestJira(path), 'Search FabTrace records');
    records.push(...(data.issues || []).map(toRecord));
    token = data.nextPageToken;
  } while (token && records.length < 200);
  const kindOf = (r) => r.kind || (r.labels.includes(LOT_LABEL) ? 'lot' : r.labels.includes(CHANGE_LABEL) ? 'change' : 'ncr');
  return {
    ncrs: records.filter((r) => kindOf(r) === 'ncr'),
    changes: records.filter((r) => kindOf(r) === 'change'),
    lots: records.filter((r) => kindOf(r) === 'lot'),
  };
}

/** Saves the process data on the issue and makes sure it carries the FabTrace label. */
export async function saveRecord(issueKey, kind, data) {
  if (!LABEL_FOR[kind]) throw new Error(`Unknown record type ${kind}`);
  const value = toValue(kind, data);
  await readJson(
    await jira().requestJira(route`/rest/api/3/issue/${issueKey}/properties/${PROPERTY}`, {
      method: 'PUT',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(value),
    }),
    'Save process data'
  );
  await setKindLabel(issueKey, kind);
  return value;
}

/** Search finds records by label, so each record carries its kind's label (and no other kind's). */
export async function setKindLabel(issueKey, kind, as = 'user') {
  await readJson(
    await jira(as).requestJira(route`/rest/api/3/issue/${issueKey}`, {
      method: 'PUT',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ update: { labels: Object.entries(LABEL_FOR).map(([k, l]) => (k === kind ? { add: l } : { remove: l })) } }),
    }),
    'Label the issue'
  );
}

/** True when an issue has FabTrace data but lost its label (for example, a save interrupted halfway). */
export const needsLabel = (record) => Boolean(LABEL_FOR[record.kind]) && !record.labels.includes(LABEL_FOR[record.kind]);

/** Creates an issue with FabTrace data in one call (used for sample data). */
export async function createRecord({ projectKey, issueTypeId, summary, kind, data }) {
  const value = toValue(kind, data);
  const created = await readJson(
    await jira().requestJira(route`/rest/api/3/issue`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          project: { key: projectKey },
          issuetype: { id: issueTypeId },
          summary,
          labels: [LABEL_FOR[kind], 'fabtrace-sample'],
        },
        properties: [{ key: PROPERTY, value }],
      }),
    }),
    `Create "${summary}"`
  );
  return created.key;
}

/**
 * Moves an issue to the board column for a stage, if the workflow has a transition there
 * (best effort, for sample data): done = Done category, progress = In Progress category,
 * selected = a To Do status named like "Selected for Development".
 */
export async function moveToStage(issueKey, stage) {
  const data = await readJson(await jira().requestJira(route`/rest/api/3/issue/${issueKey}/transitions`), 'Read transitions');
  const list = data.transitions || [];
  const pickers = {
    done: (t) => t.to?.statusCategory?.key === 'done',
    progress: (t) => t.to?.statusCategory?.key === 'indeterminate',
    selected: (t) => /selected|to do|ready/i.test(t.to?.name || '') && t.to?.statusCategory?.key === 'new',
  };
  const t = pickers[stage] && list.find(pickers[stage]);
  if (!t) return false;
  await readJson(
    await jira().requestJira(route`/rest/api/3/issue/${issueKey}/transitions`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ transition: { id: t.id } }),
    }),
    'Move issue'
  );
  return true;
}

export const tryClose = (issueKey) => moveToStage(issueKey, 'done');

/** Adds a web link from the Jira issue to the published 8D page. */
export async function addRemoteLink(issueKey, url, title) {
  return readJson(
    await jira().requestJira(route`/rest/api/3/issue/${issueKey}/remotelink`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ globalId: `fabtrace-8d:${url}`, object: { url, title } }),
    }),
    'Link 8D page to issue'
  );
}
