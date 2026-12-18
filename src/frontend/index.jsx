import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  DatePicker,
  DynamicTable,
  Heading,
  Inline,
  Label,
  Link,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Strong,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  TextArea,
  Textfield,
} from '@forge/react';
import { invoke, rovo } from '@forge/bridge';
import { DEPARTMENTS, DEFECTS, DISPOSITIONS, measureFor } from '../engine/catalog.js';
import { specCheck } from '../engine/summary.js';

// Must match the rovo:agent module in manifest.yml.
const AGENT = { type: 'forge', agentName: 'FabTrace Root Cause Analyst', agentKey: 'fabtrace-analyst' };

const today = () => new Date().toISOString().slice(0, 10);
const pct = (x) => (x == null ? '-' : `${(Math.round(x * 1000) / 10).toFixed(1)}%`);
const opt = (v) => (v ? { label: v, value: v } : null);
const opts = (list) => list.map((v) => ({ label: v, value: v }));
const issueLink = (siteUrl, key) => <Link href={`${siteUrl || ''}/browse/${key}`} openNewTab>{key}</Link>;

const VERDICT = {
  'common-cause': { appearance: 'error', title: 'Likely common cause' },
  'possible-pattern': { appearance: 'warning', title: 'Possible pattern' },
  isolated: { appearance: 'information', title: 'Isolated failure' },
};
const RISK = {
  short: { appearance: 'error', title: 'Lot is short: remake needed' },
  'at-risk': { appearance: 'warning', title: 'Lot at risk of shortfall' },
  ok: { appearance: 'success', title: 'Lot covers the order' },
  unknown: { appearance: 'information', title: 'Lot sizes missing' },
};

// ---------- small form helpers ----------

function Field({ id, label, value, onChange, placeholder, width = '180px', type }) {
  return (
    <Box xcss={{ width }}>
      <Label labelFor={id}>{label}</Label>
      <Textfield id={id} type={type} value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </Box>
  );
}

function Pick({ id, label, value, options, onChange, width = '240px' }) {
  return (
    <Box xcss={{ width }}>
      <Label labelFor={id}>{label}</Label>
      <Select inputId={id} options={options} value={value ? options.find((o) => o.value === value) || opt(value) : null} onChange={(o) => onChange(o?.value || '')} />
    </Box>
  );
}

function DateField({ id, label, value, onChange }) {
  return (
    <Box xcss={{ width: '180px' }}>
      <Label labelFor={id}>{label}</Label>
      <DatePicker id={id} value={value || ''} dateFormat="YYYY-MM-DD" onChange={onChange} />
    </Box>
  );
}

function SaveBar({ busy, error, onSave, onCancel }) {
  return (
    <Stack space="space.100">
      {error ? <SectionMessage appearance="error" title="Could not save"><Text>{error}</Text></SectionMessage> : null}
      <Inline space="space.100">
        <Button appearance="primary" isDisabled={busy} onClick={onSave}>{busy ? 'Saving…' : 'Save'}</Button>
        <Button appearance="subtle" onClick={onCancel}>Cancel</Button>
      </Inline>
    </Stack>
  );
}

function useSave(kind, onSaved) {
  const [state, setState] = useState({ busy: false, error: null });
  const save = async (data) => {
    setState({ busy: true, error: null });
    const res = await invoke('saveData', { kind, data });
    if (res.ok) onSaved(res);
    else setState({ busy: false, error: res.error });
  };
  return [state, save];
}

// ---------- forms ----------

function Section({ title, children }) {
  return (
    <Stack space="space.075">
      <Heading size="xsmall">{title}</Heading>
      {children}
    </Stack>
  );
}

const SPEC_APPEARANCE = { below: 'removed', above: 'removed', within: 'success', 'no-spec': 'default' };

function NcrForm({ record, onSaved, onCancel }) {
  const [d, setD] = useState({ date: today(), ...record });
  const [state, save] = useSave('ncr', onSaved);
  const set = (f) => (v) => setD({ ...d, [f]: v });
  const known = DEFECTS.filter((x) => !d.department || x.department === d.department);
  const defectOptions = [...known.map((x) => ({ label: x.defect, value: x.defect })), { label: 'Other (type it below)', value: '__other' }];
  const isOther = d.defect && !DEFECTS.some((x) => x.defect === d.defect);
  // Picking a known defect suggests what to measure, unless the engineer already typed it.
  const pickDefect = (v) => {
    const defect = v === '__other' ? ' ' : v;
    const m = measureFor(defect);
    setD({ ...d, defect, specCharacteristic: d.specCharacteristic || m?.characteristic || '', specUnit: d.specUnit || m?.unit || '' });
  };
  const check = specCheck(d);
  return (
    <Stack space="space.250">
      <Heading size="small">Nonconformance</Heading>
      <Section title="Lot">
        <Inline space="space.200" shouldWrap>
          <Field id="n-lot" label="Lot number" value={d.lot} onChange={set('lot')} placeholder="L24-1203" />
          <Field id="n-pn" label="Part number" value={d.partNumber} onChange={set('partNumber')} />
          <Field id="n-cust" label="Customer" value={d.customer} onChange={set('customer')} />
          <DateField id="n-date" label="Date found" value={d.date} onChange={set('date')} />
        </Inline>
      </Section>
      <Section title="Where it was made">
        <Inline space="space.200" shouldWrap>
          <Pick id="n-dept" label="Department that caused it" value={d.department} options={opts(DEPARTMENTS)} onChange={(v) => setD({ ...d, department: v, defect: '' })} />
          <Field id="n-step" label="Process step" value={d.processStep} onChange={set('processStep')} placeholder="Outer layer etch" />
          <Field id="n-eq" label="Equipment" value={d.equipment} onChange={set('equipment')} placeholder="Etcher 2" />
          <Field id="n-mat" label="Material lot" value={d.materialLot} onChange={set('materialLot')} placeholder="Core, ink or film lot" />
          <Field id="n-shift" label="Shift" width="100px" value={d.shift} onChange={set('shift')} />
        </Inline>
      </Section>
      <Section title="What was found">
        <Inline space="space.200" shouldWrap>
          <Pick id="n-defect" label="Defect" width="320px" value={isOther ? '__other' : d.defect} options={defectOptions} onChange={pickDefect} />
          {isOther ? <Field id="n-defect-other" label="Defect (custom)" width="240px" value={d.defect.trim()} onChange={set('defect')} /> : null}
          <Field id="n-found" label="Detected at" value={d.detectedAt} onChange={set('detectedAt')} placeholder="AOI, X-ray, Electrical test" />
        </Inline>
        <Inline space="space.200" shouldWrap alignBlock="end">
          <Field id="n-char" label="Characteristic" value={d.specCharacteristic} onChange={set('specCharacteristic')} placeholder="Trace width" />
          <Field id="n-nom" label="Spec (nominal)" width="120px" value={d.specNominal} onChange={set('specNominal')} placeholder="100" />
          <Field id="n-tol" label="Tolerance (±)" width="120px" value={d.specTolerance} onChange={set('specTolerance')} placeholder="20" />
          <Field id="n-meas" label="Worst measured" width="130px" value={d.specMeasured} onChange={set('specMeasured')} placeholder="72" />
          <Field id="n-unit" label="Unit" width="90px" value={d.specUnit} onChange={set('specUnit')} placeholder="µm" />
          {check ? <Lozenge appearance={SPEC_APPEARANCE[check.status]} isBold={!!check.short}>{check.short || (check.status === 'within' ? 'Within spec' : 'Spec not entered')}</Lozenge> : null}
        </Inline>
      </Section>
      <Section title="How many (pieces)">
        <Inline space="space.200" shouldWrap>
          <Field id="n-lotqty" label="Pieces in lot" width="130px" value={d.qtyLot} onChange={set('qtyLot')} />
          <Field id="n-qty" label="Pieces affected" width="130px" value={d.qtyAffected} onChange={set('qtyAffected')} />
          <Field id="n-rw" label="Reworked" width="110px" value={d.qtyReworked} onChange={set('qtyReworked')} />
          <Field id="n-sc" label="Scrapped" width="110px" value={d.qtyScrapped} onChange={set('qtyScrapped')} />
        </Inline>
      </Section>
      <Section title="Decision and actions">
        <Pick id="n-disp" label="Disposition" width="260px" value={d.disposition} options={opts(DISPOSITIONS)} onChange={set('disposition')} />
        {[['containment', 'Containment'], ['rootCause', 'Confirmed root cause'], ['correctiveAction', 'Corrective action']].map(([f, l]) => (
          <Box key={f}>
            <Label labelFor={`n-${f}`}>{l}</Label>
            <TextArea id={`n-${f}`} value={d[f] || ''} onChange={(e) => set(f)(e.target.value)} />
          </Box>
        ))}
      </Section>
      <SaveBar {...state} onSave={() => save({ ...d, defect: (d.defect || '').trim() })} onCancel={onCancel} />
    </Stack>
  );
}

function ChangeForm({ record, onSaved, onCancel }) {
  const [d, setD] = useState({ date: today(), ...record });
  const [state, save] = useSave('change', onSaved);
  const set = (f) => (v) => setD({ ...d, [f]: v });
  return (
    <Stack space="space.150">
      <Heading size="small">Process change</Heading>
      <Inline space="space.200" shouldWrap>
        <Pick id="c-dept" label="Department" value={d.department} options={opts(DEPARTMENTS)} onChange={set('department')} />
        <Field id="c-eq" label="Equipment" value={d.equipment} onChange={set('equipment')} placeholder="Etcher 2" />
        <Field id="c-mat" label="Material lot (if a new lot)" value={d.materialLot} onChange={set('materialLot')} placeholder="C-5521" />
        <DateField id="c-date" label="Date of change" value={d.date} onChange={set('date')} />
      </Inline>
      <Box>
        <Label labelFor="c-change">What changed</Label>
        <TextArea id="c-change" value={d.change || ''} placeholder="Etchant temperature setpoint raised from 49 C to 53 C" onChange={(e) => set('change')(e.target.value)} />
      </Box>
      <SaveBar {...state} onSave={() => save(d)} onCancel={onCancel} />
    </Stack>
  );
}

function LotForm({ record, onSaved, onCancel }) {
  const [d, setD] = useState({ arraysPerPanel: 2, piecesPerArray: 6, steps: [], ...record });
  const [state, save] = useSave('lot', onSaved);
  const set = (f) => (v) => setD({ ...d, [f]: v });
  const ppp = (Number(d.arraysPerPanel) || 0) * (Number(d.piecesPerArray) || 0);
  return (
    <Stack space="space.150">
      <Heading size="small">Lot traveler</Heading>
      <Inline space="space.200" shouldWrap>
        <Field id="l-lot" label="Lot number" value={d.lot} onChange={set('lot')} placeholder="L24-1203" />
        <Field id="l-pn" label="Part number" value={d.partNumber} onChange={set('partNumber')} />
        <Field id="l-cust" label="Customer" value={d.customer} onChange={set('customer')} />
      </Inline>
      <Inline space="space.200" shouldWrap>
        <Field id="l-order" label="Order quantity (pieces)" value={d.orderQty} onChange={set('orderQty')} />
        <Field id="l-panels" label="Panels started" value={d.panelsStarted} onChange={set('panelsStarted')} />
        <Field id="l-arrays" label="Arrays per panel" width="130px" value={d.arraysPerPanel} onChange={set('arraysPerPanel')} />
        <Field id="l-pieces" label="Pieces per array" width="130px" value={d.piecesPerArray} onChange={set('piecesPerArray')} />
      </Inline>
      <Text>{`${ppp || '?'} pieces per panel · ${(Number(d.panelsStarted) || 0) * ppp || '?'} pieces started`}</Text>
      <SaveBar {...state} onSave={() => save(d)} onCancel={onCancel} />
    </Stack>
  );
}

function StepForm({ record, status, onSaved, onCancel }) {
  const done = new Set((record.steps || []).map((s) => s.department));
  const next = DEPARTMENTS.find((x) => !done.has(x)) || DEPARTMENTS[0];
  const [s, setS] = useState({ department: next, date: today(), in: status.goodLeft || '', rework: 0, scrap: 0 });
  const [state, save] = useSave('lot', onSaved);
  const set = (f) => (v) => setS({ ...s, [f]: v });
  return (
    <Stack space="space.150">
      <Heading size="small">Add a department step</Heading>
      <Inline space="space.200" shouldWrap>
        <Pick id="s-dept" label="Department" value={s.department} options={opts(DEPARTMENTS)} onChange={set('department')} />
        <DateField id="s-date" label="Date" value={s.date} onChange={set('date')} />
        <Field id="s-eq" label="Equipment" value={s.equipment} onChange={set('equipment')} placeholder="Etcher 2" />
        <Field id="s-mat" label="Material lot" value={s.materialLot} onChange={set('materialLot')} />
        <Field id="s-shift" label="Shift" width="100px" value={s.shift} onChange={set('shift')} />
      </Inline>
      <Inline space="space.200" shouldWrap>
        <Field id="s-in" label="Pieces in" width="120px" value={s.in} onChange={set('in')} />
        <Field id="s-rw" label="Reworked" width="120px" value={s.rework} onChange={set('rework')} />
        <Field id="s-sc" label="Scrapped" width="120px" value={s.scrap} onChange={set('scrap')} />
        <Field id="s-note" label="Note" width="300px" value={s.note} onChange={set('note')} />
      </Inline>
      <SaveBar {...state} onSave={() => save({ ...record, steps: [...(record.steps || []), s] })} onCancel={onCancel} />
    </Stack>
  );
}

// ---------- shared pieces ----------

function Publish({ issueKey }) {
  const [spaces, setSpaces] = useState(null);
  const [space, setSpace] = useState(null);
  const [state, setState] = useState({ busy: false });
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (!started) return;
    invoke('listSpaces').then((res) => {
      if (!res.ok) return setState({ error: res.error });
      setSpaces(res.spaces);
      if (res.spaces.length === 1) setSpace(res.spaces[0].key);
    });
  }, [started]);

  const publish = async () => {
    setState({ busy: true });
    const res = await invoke('publish8D', { spaceKey: space });
    setState(res.ok ? { page: res.page } : { error: res.error });
  };

  if (!started) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Button onClick={() => setStarted(true)}>Publish 8D report…</Button>
      </Inline>
    );
  }
  if (spaces === null && !state.error) return <Spinner label="Loading Confluence spaces" />;
  return (
    <Stack space="space.100">
      <Inline space="space.100" alignBlock="center">
        <Box xcss={{ width: '240px' }}>
          <Select placeholder="Confluence space" options={(spaces || []).map((x) => ({ label: `${x.name} (${x.key})`, value: x.key }))} onChange={(o) => setSpace(o?.value)} />
        </Box>
        <Button appearance="primary" isDisabled={!space || state.busy} onClick={publish}>{state.busy ? 'Publishing…' : 'Publish 8D report'}</Button>
      </Inline>
      {state.page ? <SectionMessage appearance="success" title="8D report published"><Link href={state.page.url} openNewTab>{state.page.title}</Link></SectionMessage> : null}
      {state.error ? <SectionMessage appearance="error" title="Could not publish"><Text>{state.error}</Text></SectionMessage> : null}
    </Stack>
  );
}

// Opens the agent with an empty chat so people ask their own question; its conversation starters
// (from manifest.yml) are shown as suggestions.
function AskAgent() {
  const [enabled, setEnabled] = useState(null);
  useEffect(() => {
    rovo.isEnabled().then(setEnabled).catch(() => setEnabled(false));
  }, []);
  if (enabled === null) return null;
  if (!enabled) return <Text>Rovo is not enabled on this site, so the FabTrace agent is unavailable. Everything else works.</Text>;
  return <Button onClick={() => rovo.open(AGENT)}>Ask the Root Cause Analyst</Button>;
}

function YieldDrops({ drops }) {
  if (!drops?.length) return null;
  return (
    <SectionMessage appearance="warning" title="Yield drop">
      {drops.map((d) => <Text key={`${d.department}${d.equipment}`}>{d.message}</Text>)}
    </SectionMessage>
  );
}

// ---------- views ----------

const CLOCK_APPEARANCE = { overdue: 'removed', 'due-soon': 'moved', done: 'success', ok: 'default' };
const RISK_LOZENGE = { short: 'removed', 'at-risk': 'moved', ok: 'success', unknown: 'default' };
const riskText = (l) => (l.risk === 'short' ? `${l.lot} SHORT ${-l.spare}` : l.risk === 'at-risk' ? `${l.lot} ${l.spare} spare` : `${l.lot} OK`);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDate = (iso) => (iso ? `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}` : '');
// Lozenges truncate long text, so tags stay short; full dates and steps are in Why and Do next.
const clockText = (name, item) => (item.state === 'done' ? `${name} done` : item.state === 'overdue' ? `${name} OVERDUE` : `${name} due ${shortDate(item.due)}`);

function KeyFacts({ summary }) {
  const lots = (summary.orderRisk?.lots || []).filter((l) => l.risk === 'short' || l.risk === 'at-risk').slice(0, 3);
  const c = summary.clock;
  const tags = [
    ...lots.map((l) => ({ key: `lot-${l.lot}`, appearance: RISK_LOZENGE[l.risk], text: riskText(l) })),
    ...(c ? [{ key: 'contain', appearance: CLOCK_APPEARANCE[c.containment.state], text: clockText('Containment', c.containment) },
      { key: 'close', appearance: CLOCK_APPEARANCE[c.close.state], text: clockText('8D', c.close) }] : []),
    ...(summary.spec?.short ? [{ key: 'spec', appearance: 'removed', text: summary.spec.short }] : []),
    ...(summary.escape?.status === 'escaped' ? [{ key: 'escape', appearance: 'inprogress', text: `Escaped ${summary.escape.escaped?.[0] || 'inspection'}` }] : []),
    ...(summary.mrb ? [{ key: 'mrb', appearance: 'removed', text: 'MRB approval needed' }] : []),
  ];
  if (!tags.length) return null;
  return (
    <Inline space="space.100" shouldWrap>
      {tags.map((t) => <Lozenge key={t.key} appearance={t.appearance} isBold={t.appearance === 'removed'}>{t.text}</Lozenge>)}
    </Inline>
  );
}

// Two-column table: a fixed label column on the left, the text wraps on the right.
const twoCol = (left, right) => ({ cells: [{ key: 'l', content: left, width: 20 }, { key: 'r', content: right, width: 80 }] });

function DoNext({ rows, missingLine }) {
  if (!rows?.length && !missingLine) return null;
  return (
    <Stack space="space.050">
      <Heading size="small">Do next</Heading>
      <DynamicTable
        head={twoCol('Step', 'Action')}
        rows={rows.map((d, i) => ({ key: d.step, cells: [
          { key: 'l', content: <Lozenge appearance={d.step === 'contain' ? 'removed' : d.step === 'remake' ? 'moved' : 'inprogress'}>{`${i + 1}. ${d.label}`}</Lozenge> },
          { key: 'r', content: d.text },
        ] }))}
      />
      {missingLine ? <Text>{missingLine}</Text> : null}
    </Stack>
  );
}

function Why({ summary }) {
  const e = summary.evidence || {};
  const lines = [
    ['Spec vs measured', e.spec],
    ['Process change', e.changeBeforeFirstFailure],
    ['Since the change', e.sinceChange],
    ['Seen before', e.seenBefore],
    ['Machine yield', e.yield],
    ['Lots exposed', e.customerExposure],
    ['Escape', e.escape],
    ['MRB', e.mrb],
  ].filter(([, v]) => v);
  if (!lines.length) return null;
  return (
    <Stack space="space.050">
      <Heading size="small">Why we think so</Heading>
      <DynamicTable
        head={twoCol('Evidence', 'What the data shows')}
        rows={lines.map(([label, v]) => ({ key: label, cells: [
          { key: 'l', content: <Text><Strong>{label}</Strong></Text> },
          { key: 'r', content: v },
        ] }))}
      />
    </Stack>
  );
}

const head = (cells) => ({ cells: cells.map((c, i) => ({ key: `h${i}`, content: c })) });
const rowsOf = (items, cellsFor) => items.map((it, i) => ({ key: `r${i}`, cells: cellsFor(it).map((content, j) => ({ key: `c${j}`, content })) }));

function NcrTabs({ analysis, siteUrl }) {
  const lots = analysis.lotImpact || [];
  const g = analysis.guidance;
  const [tab, setTab] = useState(0);
  return (
    <Tabs id="fabtrace-ncr-tabs" selected={tab} onChange={(i) => setTab(i)}>
      <TabList>
        <Tab>{`Evidence (${analysis.cluster.length})`}</Tab>
        <Tab>Causes to rule out</Tab>
        <Tab>{`Lots (${lots.length})`}</Tab>
      </TabList>
      <TabPanel>
        <Stack space="space.150">
          <DynamicTable
            head={head(['NCR', 'Date', 'Lot', 'Equipment', 'Material lot', 'Shift', 'Pieces', 'Disposition'])}
            rows={rowsOf(analysis.cluster, (n) => [issueLink(siteUrl, n.key), n.date, n.lot || '', n.equipment || '', n.materialLot || '', n.shift || '', String(n.qtyAffected ?? ''), n.disposition || ''])}
          />
          {analysis.factors.length ? (
            <DynamicTable
              head={head(['What the failures share', 'Most common', 'Shared by', 'vs. all NCRs'])}
              rows={rowsOf(analysis.factors, (f) => [f.label, f.value, <Lozenge appearance={analysis.suspects.some((s) => s.field === f.field) ? 'removed' : 'default'}>{`${f.count} of ${f.total}`}</Lozenge>, f.lift ? `${f.lift.toFixed(1)}x` : '-'])}
            />
          ) : null}
        </Stack>
      </TabPanel>
      <TabPanel>
        {g ? (
          <DynamicTable
            head={head(['Possible cause', 'How to check', ''])}
            rows={rowsOf(g.causes, (x) => [x.cause, x.check, x.matchesSuspect ? <Lozenge appearance="removed">Check first</Lozenge> : ''])}
          />
        ) : <Text>This defect is not in the FabTrace library, so there is no checklist for it yet.</Text>}
      </TabPanel>
      <TabPanel>
        {lots.length ? (
          <DynamicTable
            head={head(['Lot', 'Order', 'Started', 'Scrapped', 'Good left', 'Status'])}
            rows={rowsOf(lots, (l) => [l.lot, String(l.orderQty), String(l.started), String(l.scrapped), String(l.goodLeft), <Lozenge appearance={RISK_LOZENGE[l.risk]}>{l.risk === 'short' ? `SHORT, remake ${l.remakePanels}` : l.risk.toUpperCase()}</Lozenge>])}
          />
        ) : <Text>No lot travelers for the lots in this pattern yet.</Text>}
      </TabPanel>
    </Tabs>
  );
}

function NcrView({ res, onEdit, onReload }) {
  const { record, analysis, summary, siteUrl } = res;
  const v = VERDICT[analysis.verdict];
  const title = summary?.suspect && !summary.verdictLine.startsWith('Confirmed') ? `${summary.verdictLabel}: ${summary.suspect.value}` : (summary?.verdictLabel || v.title);
  return (
    <Stack space="space.200">
      <SectionMessage appearance={summary?.verdictLine?.startsWith('Confirmed') ? 'success' : v.appearance} title={title}>
        <Stack space="space.100">
          <Text>{summary?.verdictLine?.startsWith('Confirmed') ? summary.verdictLine : analysis.headline}</Text>
          {summary ? <KeyFacts summary={summary} /> : null}
        </Stack>
      </SectionMessage>
      {summary ? <DoNext rows={summary.doNext} missingLine={summary.missingLine} /> : null}
      {summary ? <Why summary={summary} /> : null}
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <AskAgent />
        <Button appearance="subtle" onClick={onEdit}>Edit</Button>
        <Button appearance="subtle" onClick={onReload}>Re-check</Button>
      </Inline>
      <Publish issueKey={record.key} />
      <NcrTabs analysis={analysis} siteUrl={siteUrl} />
    </Stack>
  );
}

function LotView({ res, onEdit, onAddStep, onReload }) {
  const { record, lot, lotNcrs, yieldDrops, siteUrl } = res;
  const r = RISK[lot.risk];
  const [tab, setTab] = useState(0);
  return (
    <Stack space="space.200">
      <SectionMessage appearance={r.appearance} title={r.title}>
        <Stack space="space.100">
          <Text>{lot.message}</Text>
          <Inline space="space.100" shouldWrap>
            {lot.risk === 'short' ? <Lozenge appearance="removed" isBold>{`${-lot.spare} SHORT`}</Lozenge> : null}
            {lot.risk === 'short' ? <Lozenge appearance="default">{`Remake ${lot.remakePanels} panel${lot.remakePanels === 1 ? '' : 's'}`}</Lozenge> : null}
            {lot.risk === 'at-risk' ? <Lozenge appearance="moved">{`${lot.spare} spare`}</Lozenge> : null}
            {lot.rolledYield != null ? <Lozenge appearance={lot.rolledYield < 0.8 ? 'removed' : lot.rolledYield < 0.95 ? 'moved' : 'success'}>{`Rolled yield ${pct(lot.rolledYield)}`}</Lozenge> : null}
          </Inline>
        </Stack>
      </SectionMessage>
      <Text>{`${record.partNumber || ''} · ${record.customer || ''} · ${lot.panelsStarted} panels × ${lot.piecesPerPanel} pieces = ${lot.started} started for an order of ${lot.orderQty} (${lot.overbuild} extra)`}</Text>
      <YieldDrops drops={yieldDrops} />
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Button appearance="primary" onClick={onAddStep}>Add department step</Button>
        <AskAgent />
        <Button appearance="subtle" onClick={onEdit}>Edit lot</Button>
        <Button appearance="subtle" onClick={onReload}>Re-check</Button>
      </Inline>
      <Tabs id="fabtrace-lot-tabs" selected={tab} onChange={(i) => setTab(i)}>
        <TabList>
          <Tab>{`Traveler (${lot.steps.length})`}</Tab>
          <Tab>{`Nonconformances (${lotNcrs?.length || 0})`}</Tab>
          <Tab>{`Escape trace (${res.trace?.sisters?.length || 0})`}</Tab>
        </TabList>
        <TabPanel>
          {lot.steps.length ? (
            <DynamicTable
              head={head(['Department', 'Date', 'Equipment', 'In', 'Reworked', 'Scrapped', 'First pass yield'])}
              rows={rowsOf(lot.steps, (st) => [
                st.department, st.date || '', st.equipment || '', String(st.in ?? ''), String(st.rework || 0),
                st.scrap ? <Lozenge appearance="removed">{String(st.scrap)}</Lozenge> : '0',
                st.yield == null ? '-' : <Lozenge appearance={st.yield < 0.9 ? 'removed' : st.yield < 0.97 ? 'moved' : 'success'}>{pct(st.yield)}</Lozenge>,
              ])}
            />
          ) : <Text>No department steps yet.</Text>}
        </TabPanel>
        <TabPanel>
          {lotNcrs?.length ? (
            <DynamicTable
              head={head(['NCR', 'Date', 'Department', 'Defect', 'Pieces', 'Disposition'])}
              rows={rowsOf(lotNcrs, (n) => [issueLink(siteUrl, n.key), n.date || '', n.department || '', n.defect || '', String(n.qtyAffected ?? '?'), n.disposition || ''])}
            />
          ) : <Text>No nonconformances on this lot.</Text>}
        </TabPanel>
        <TabPanel>
          <EscapeTrace trace={res.trace} siteUrl={siteUrl} />
        </TabPanel>
      </Tabs>
    </Stack>
  );
}

// If a customer finds a defect on this lot: the other lots that shared its failing machines
// (since their last process change) or its material lots, finished lots first.
function EscapeTrace({ trace, siteUrl }) {
  if (!trace) return <Text>Nothing to trace yet.</Text>;
  return (
    <Stack space="space.100">
      <Text>{trace.line}</Text>
      {trace.checked?.length ? <Text>{`Checked: ${trace.checked.join('; ')}.`}</Text> : null}
      {trace.sisters?.length ? (
        <DynamicTable
          head={head(['Lot', 'Customer', 'Status', 'Shared with this lot', 'Failed too'])}
          rows={rowsOf(trace.sisters, (x) => [
            x.key ? issueLink(siteUrl, x.key) : x.lot,
            x.customer,
            x.finished ? <Lozenge appearance="removed">May have shipped</Lozenge> : <Lozenge appearance="moved">Can be held</Lozenge>,
            x.shared.join('; '),
            x.ncrs.length ? x.ncrs.map((n) => n.key).join(', ') : '',
          ])}
        />
      ) : null}
    </Stack>
  );
}

const WATCH = {
  drop: { appearance: 'error', title: 'Change watch: yield dropped' },
  failures: { appearance: 'warning', title: 'Change watch: failures since this change' },
  watching: { appearance: 'information', title: 'Change watch: watching' },
  ok: { appearance: 'success', title: 'Change watch: no effect seen' },
};

// A process change is watched automatically: yield before vs after, and failures that share it.
function ChangeView({ res, onEdit, onReload }) {
  const { record, watch, siteUrl } = res;
  const w = watch ? WATCH[watch.status] : null;
  return (
    <Stack space="space.200">
      {w ? (
        <SectionMessage appearance={w.appearance} title={w.title}>
          <Stack space="space.100">
            <Text>{watch.headline}</Text>
            <Inline space="space.100" shouldWrap>
              {watch.after?.in ? <Lozenge appearance={watch.status === 'drop' ? 'removed' : 'default'}>{`After ${pct(watch.after.yield)}`}</Lozenge> : null}
              {watch.baseline ? <Lozenge appearance="success">{`Before ${pct(watch.baseline.yield)}`}</Lozenge> : null}
              {watch.failures?.length ? <Lozenge appearance="moved">{`${watch.failures.reduce((a, f) => a + f.count, 0)} NCRs since`}</Lozenge> : null}
              {watch.downstream ? <Lozenge appearance="moved">Downstream</Lozenge> : null}
              {watch.daysSince != null ? <Lozenge>{`${watch.daysSince} days ago`}</Lozenge> : null}
            </Inline>
          </Stack>
        </SectionMessage>
      ) : null}
      <DynamicTable
        head={twoCol('Process change', 'Details')}
        rows={[
          ['Where', [record.department, record.equipment, record.materialLot ? `material lot ${record.materialLot}` : ''].filter(Boolean).join(', ')],
          ['Date', record.date || ''],
          ['What changed', record.change || ''],
          ['Yield', watch?.yieldLine || ''],
          ['Failures since', watch?.failLine || ''],
        ].filter(([, v]) => v).map(([label, v]) => ({ key: label, cells: [{ key: 'l', content: <Text><Strong>{label}</Strong></Text> }, { key: 'r', content: v }] }))}
      />
      {watch?.failures?.length ? (
        <DynamicTable
          head={head(['Defect since the change', 'Failures', 'Pieces', 'Departments', 'NCRs'])}
          rows={rowsOf(watch.failures, (f) => [f.defect, String(f.count), String(f.pieces), f.departments.join(', '), <Inline space="space.050" shouldWrap>{f.keys.map((k) => <Box key={k}>{issueLink(siteUrl, k)}</Box>)}</Inline>])}
        />
      ) : null}
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <AskAgent />
        <Button appearance="subtle" onClick={onEdit}>Edit</Button>
        <Button appearance="subtle" onClick={onReload}>Re-check</Button>
      </Inline>
    </Stack>
  );
}

function Start({ res, onPick, onSample, sample }) {
  const few = (res.counts.ncrs + res.counts.lots) < 3;
  return (
    <Stack space="space.150">
      <Text>What is this work item? FabTrace tracks lots through each department, finds what failures have in common, and writes the 8D.</Text>
      <Inline space="space.100" shouldWrap>
        <Button appearance="primary" onClick={() => onPick('ncr')}>Record a nonconformance</Button>
        <Button onClick={() => onPick('lot')}>Start a lot traveler</Button>
        <Button onClick={() => onPick('change')}>Record a process change</Button>
        {few ? <Button onClick={onSample} isDisabled={sample.busy}>{sample.busy ? 'Loading sample data… (about 20 seconds)' : 'Try it with sample fab data'}</Button> : null}
      </Inline>
      {few ? <Text>Sample data creates 29 example lot travelers, nonconformances and process changes in this project, and turns this work item into today's over-etch on lot L24-1203.</Text> : null}
      {sample.error ? <SectionMessage appearance="error" title="Could not load sample data"><Text>{sample.error}</Text></SectionMessage> : null}
    </Stack>
  );
}

const App = () => {
  const [res, setRes] = useState(null);
  const [mode, setMode] = useState(null); // null | 'ncr' | 'change' | 'lot' | 'step'
  const [sample, setSample] = useState({ busy: false });

  const load = async () => {
    setRes(null);
    setRes(await invoke('getAnalysis'));
  };
  useEffect(() => {
    load();
  }, []);

  const saved = (r) => {
    setRes(r);
    setMode(null);
  };
  const loadSample = async () => {
    setSample({ busy: true });
    const r = await invoke('loadSample');
    if (r.ok) {
      setSample({ busy: false });
      setRes(r);
    } else setSample({ busy: false, error: r.error });
  };

  if (!res) return <Spinner label="Checking for patterns" />;
  if (!res.ok) {
    return (
      <SectionMessage appearance="error" title="FabTrace could not load">
        <Text>{res.error}</Text>
        <Button onClick={load}>Try again</Button>
      </SectionMessage>
    );
  }

  const { record } = res;
  const cancel = () => setMode(null);
  const formRecord = mode === record.kind || !record.kind ? record : {};
  if (mode === 'ncr') return <NcrForm record={formRecord} onSaved={saved} onCancel={cancel} />;
  if (mode === 'change') return <ChangeForm record={formRecord} onSaved={saved} onCancel={cancel} />;
  if (mode === 'lot') return <LotForm record={formRecord} onSaved={saved} onCancel={cancel} />;
  if (mode === 'step') return <StepForm record={record} status={res.lot} onSaved={saved} onCancel={cancel} />;

  if (record.kind === 'lot') return <LotView res={res} onEdit={() => setMode('lot')} onAddStep={() => setMode('step')} onReload={load} />;
  if (record.kind === 'change') return <ChangeView res={res} onEdit={() => setMode('change')} onReload={load} />;
  if (record.kind === 'ncr' && res.analysis) return <NcrView res={res} onEdit={() => setMode('ncr')} onReload={load} />;
  if (record.kind === 'ncr') return <NcrForm record={record} onSaved={saved} onCancel={cancel} />;
  return <Start res={res} onPick={setMode} onSample={loadSample} sample={sample} />;
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
