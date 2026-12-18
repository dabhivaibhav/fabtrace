import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSample } from '../src/fab/sample.js';
import { analyzeNcr } from '../src/engine/summary.js';
import { render8D, isIsNot } from '../src/engine/eightd.js';

const TODAY = '2026-12-17';
const sample = buildSample(new Date(`${TODAY}T12:00:00Z`));
let n = 0;
const all = sample.records.map((r) => ({ ...r.data, kind: r.kind, key: `FAB-${++n}`, status: r.closed ? 'done' : 'open' }));
const current = { ...sample.current.data, kind: 'ncr', key: 'FAB-99', status: 'open', assignee: 'Vaibhav Dabhi', reporter: 'Vaibhav Dabhi' };
const data = { ncrs: [...all.filter((r) => r.kind === 'ncr'), current], changes: all.filter((r) => r.kind === 'change'), lots: all.filter((r) => r.kind === 'lot'), today: TODAY };
const page = (rec, today = TODAY) => {
  const { analysis, summary } = analyzeNcr(rec, { ...data, today });
  return render8D(rec, analysis, { siteUrl: 'https://x.atlassian.net', generatedAt: `${today}T10:00:00Z`, summary });
};
const html = page(current);

test('8D: disciplines D0 to D8 then the appendix, in order', () => {
  const idx = ['D0.', 'D1.', 'D2.', 'D3.', 'D4.', 'D5.', 'D6.', 'D7.', 'D8.', 'Appendix'].map((d) => html.indexOf(`<h2>${d}`));
  assert.ok(idx.every((i) => i > 0), JSON.stringify(idx));
  assert.deepEqual([...idx].sort((a, b) => a - b), idx);
});

test('8D: compact form, single column, no contents list, no wall of placeholders', () => {
  assert.ok(!html.includes('ac:layout'));
  assert.ok(!html.includes('ac:name="toc"'));
  assert.ok(!html.includes('Engineer to complete'));
  assert.match(html, /Blank fields are completed by the 8D team/);
});

test('8D: header has page properties, the 8D number, customer and lot', () => {
  assert.match(html, /ac:name="details"/);
  assert.match(html, /8D-FAB-99/);
  assert.match(html, /Avionics customer/);
  assert.match(html, /L24-1203/);
});

test('8D: status strip has nine discipline statuses', () => {
  const strip = html.slice(html.indexOf('<th>D0</th>'), html.indexOf('</table>', html.indexOf('<th>D0</th>')));
  assert.equal((strip.match(/ac:name="status"/g) || []).length, 9);
});

test('8D: containment shows OVERDUE when past due', () => {
  assert.match(page({ ...current, date: '2026-12-10' }), /D3 containment due<\/th><td>2026-12-11 .*?OVERDUE/);
});

test('8D: exactly one CHECK FIRST, on the cause that matches the change', () => {
  assert.equal((html.match(/CHECK FIRST/g) || []).length, 1);
  assert.match(html, /Etchant temperature too high<\/td><td>[^<]*<\/td><td><ac:structured-macro ac:name="status"><ac:parameter ac:name="colour">Red<\/ac:parameter><ac:parameter ac:name="title">CHECK FIRST/);
  assert.match(html, /<col style="width: \d+\.0px;"\/>/);
});

test('8D: 6M lists all six Ms', () => {
  for (const m of ['Man', 'Machine', 'Method', 'Material', 'Measurement', 'Milieu']) assert.match(html, new RegExp(`<td><strong>${m}:</strong>`));
});

test('8D: escape why names the escaped failure, D5 has O, E and S actions', () => {
  assert.match(html, /escaped AOI, caught at Electrical test\. Origin control caught 4 of 5/);
  assert.match(html, /1\. Occurrence:/);
  assert.match(html, /2\. Escape:/);
  assert.match(html, /3\. Systemic:/);
  assert.match(html, /Add a check for over-etch at AOI/);
});

test('8D: IS / IS NOT points at Etcher 2 and the change date', () => {
  const { analysis } = analyzeNcr(current, data);
  const rows = isIsNot(analysis, analysis.changes[0]);
  assert.deepEqual(rows.find((r) => r[0] === 'Equipment').slice(0, 2), ['Equipment', 'Etcher 2 (4 of 5 failures)']);
  assert.match(rows[0][2], /^Before 2026-12-05/);
});

test('8D: customer notification is required when lots are exposed', () => {
  assert.match(html, /REQUIRED.*Avionics customer: 3 lots exposed/);
});

test('8D: tags are balanced XHTML, no <br> or &nbsp;', () => {
  assert.ok(!/<br>|&nbsp;/.test(html));
  const stack = [];
  for (const m of html.matchAll(/<(\/?)([a-z:-]+)[^>]*?(\/?)>/gi)) {
    if (m[3] === '/') continue;
    if (m[1]) assert.equal(stack.pop(), m[2], `unbalanced </${m[2]}>`);
    else stack.push(m[2]);
  }
  assert.equal(stack.length, 0);
});

test('8D: escapes engineer text', () => {
  const evil = page({ ...current, containment: '<script>alert("x")</script> & more' });
  assert.ok(!evil.includes('<script>'));
  assert.match(evil, /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt; &amp; more/);
});

test('8D: no em or en dashes, also for an isolated failure', () => {
  const lone = page({ key: 'X-1', kind: 'ncr', defect: 'Black pad (ENIG nickel corrosion)', date: TODAY, equipment: 'ENIG line', processStep: 'ENIG', lot: 'L9', status: 'open' });
  assert.ok(!/[\u2013\u2014]/.test(html + lone));
  assert.match(lone, /Optional: isolated failure/);
});

test('8D: renders the old layout when no summary is given', () => {
  const { analysis } = analyzeNcr(current, data);
  const old = render8D(current, analysis, {});
  assert.match(old, /D1\. Team/);
  assert.ok(!old.includes('Blank fields are completed'));
});

test('8D: spec line filled in D2 with OUT OF SPEC, and measured values in the appendix', () => {
  assert.match(html, /Spec \/ measured<\/th><td>Trace width measured 72 .m vs spec 100 . 20 .m/);
  assert.match(html, /OUT OF SPEC/);
  assert.match(html, /Worst measured/);
  assert.match(html, /<td>68 .m<\/td>/);
});

test('8D: IS / IS NOT says what the count is based on', () => {
  assert.match(html, /Based on the 5 over-etch failures in the last 30 days\./);
  assert.match(html, /IS \(failures with this value\)/);
});
