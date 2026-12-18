# 03. Engine, data and Rovo requirements (Senior Developer A)

Scope: engine, data model, backend, Rovo actions. Panel layout and Confluence markup belong to Developer B; both consume the objects defined here. Build window: Dec 17 to Dec 20, one implementer. Rule zero: the 33 existing tests keep passing and every existing output field keeps its name.

## 0. Findings from the code that change the proposals

1. **The sample over-etch did not escape.** Every over-etch NCR in `sample.js` has `detectedAt: 'Etching first-article width check'`, so the mockup "Escaped AOI" would be false. With the sample, only FAB drill NCR on L24-1180 (found at Electrical test) is a real escape (X-ray missed it). The escape feature still has value; the demo must not claim more.
2. **`detectedAt` is free text** ("X-ray after drilling", "Lab thermal stress coupon"). Escape logic needs a keyword normalizer, not an exact lookup.
3. **`DEPARTMENTS` must not be extended.** It feeds three form dropdowns ("Department that caused it" would offer "Customer"), the lot step sort and the `yieldDrops` loop. Add a separate `DETECTION_POINTS` constant instead.
4. **The agent called NCR keys "lots"** (Answer 1: "open lots FAB-9, FAB-18"). Cause: `openNcrsToContain` returns only keys. Do next must name lot numbers and NCR keys separately.
5. **IS / IS NOT from travelers is only partly sound.** Etcher 1 also ran an over-etch lot (L24-1191), so "IS NOT Etcher 1" is false; it must be a rate. Traveler `materialLot` exists only on Multilayer and Via fill steps (the over-etch dry film lots are not on travelers), and traveler shifts are a synthetic A/B/C rotation. Only equipment and date rows give a true distinction.
6. **`NUMERIC` floors to integers**, so `costPerPiece` 12.40 would save as 12.
7. **Any new scope** (for example `storage:app` for configurable clocks) is a major version: both installed sites need an admin upgrade before anything works. No new scopes before Dec 22.
8. **Existing sites cannot reload the sample** (the `alreadyLoaded` guard). Any new sample field shows only in a fresh project.

## 1. One summary object (DO, 5 h, low risk)

New pure module `src/engine/summary.js`, `summarize(record, analysis, { lots, today })`. Panel, 8D and Rovo all read it, so the three surfaces cannot disagree. `analyze()` is unchanged. The lot impact code in `index.js analyzeIssue` moves into a pure `lotImpactFor(analysis, lots)` in `lot.js` so `defectTrendsAction` can reuse it.

```json
{
  "verdict": "common-cause",
  "verdictLabel": "Likely common cause",
  "suspect": { "field": "equipment", "label": "Equipment", "value": "Etcher 2", "count": 4, "total": 5, "lift": 3.2 },
  "verdictLine": "Likely common cause: Etcher 2. 4 of 5 \"Over-etch (trace width below spec)\" failures in 30 days ran on Etcher 2 (3.2x the rest). Suspect, not confirmed.",
  "orderRisk": { "status": "short", "line": "Lot L24-1197 SHORT by 2: start 1 panel now. Lot L24-1203 at risk: 4 spare.", "lots": [{ "lot": "L24-1197", "risk": "short", "spare": -2, "remakePanels": 1 }] },
  "clock": { },
  "escape": { },
  "exposure": { },
  "isIsNot": [],
  "sixM": [],
  "doNext": [],
  "missingLine": "Add equipment, process step on the FabTrace panel."
}
```

Rules: `verdictLine` for possible-pattern is "Possible pattern: N failures in 30 days, no shared factor yet."; isolated is "Isolated failure: no other <defect> in 30 days." The text "Suspect, not confirmed." is dropped when `record.rootCause` is filled, and the line then reads "Confirmed root cause: <rootCause>". `orderRisk.status` is the worst of short, at-risk, ok, unknown; line lists short lots first, then at-risk by spare ascending, max 3 lots then "+N more". No lots: `status: "unknown"`, line null. Tests: `summary: verdict line per verdict`, `summary: confirmed root cause replaces suspect wording`, `summary: order risk lists short lots first`, `summary: no lots gives null order risk line`.

## 2. Do next list (DO, 3 h, low risk)

`doNext: [{ step, label, text, lots, keys }]`, `step` in contain, verify, correct, remake, max 4 rows, always this order, rows with no data omitted.

- **Contain**: lots = `exposure.wip` lot numbers, plus the current lot; keys = `openRelated` keys. Text "Quarantine lots L24-1180, L24-1186, L24-1197, L24-1203 (open NCRs FAB-9, FAB-16, FAB-17, FAB-18) and 100% check <defect feature>." No suspect: current lot and open cluster lots only. Max 6 lots, then "+N more".
- **Verify**: first guidance cause with `matchesSuspect`, else first cause. Text "<check> (rules out: <cause>)."
- **Correct**: disagreement with the proposal (it uses the past fix). If a process change is linked, "If verified, reverse change <key>: <change>" because the change is the current suspect; the past fix becomes an evidence line. Else past fix "As in <key>: <correctiveAction>". Else catalog `fixes[0]` with "(proposed)".
- **Remake**: one row per short lot from `lotImpact`: "Lot X is N short: start M panel(s) now."

Tests: `doNext: contain names lot numbers and NCR keys separately`, `doNext: correct prefers the linked change over the past fix`, `doNext: isolated failure has no remake row`, `doNext: never more than 4 rows`.

## 3. Response clock (DO, 2 h, low risk)

Constants in `summary.js`: `CLOCK = { containmentDays: 1, rootCauseWorkingDays: 10, closeDays: 30 }`.

- **Containment: 24 h (1 day), not +2 days.** The sample customer is avionics, the 8D expert's sources and the proposal's own SIG Sauer source say 24 to 48 h, and a short default is the safe error.
- Basis: `record.date` (detection date, an engineer controlled fact, and the sample is dated relative to today); fallback Jira `created` date; neither gives `clock: null`.
- Working days skip Saturday and Sunday, no holiday calendar. Dates are UTC `YYYY-MM-DD`; `today` is injected for tests.
- Output: `{ basis, opened, containment, rootCause, close }`, each `{ due, daysLeft, state }`; state is `done` (containment filled; rootCause filled; Jira status done), `overdue` (today after due), `due-soon` (daysLeft at most 2), else `ok`.
- `deadlinesLine`: "Containment due 2026-12-18 (1 day). Root cause due 2026-12-31. 8D due 2027-01-16." Done items say "Containment done."
- Configurable: per NCR override fields `dueContainment`, `dueRootCause`, `dueClose` (STRETCH, 1 h backend, needs B's form). Project wide config CUT: it needs a new scope or project admin rights.

Tests: `clock: containment due next day`, `clock: root cause skips weekends`, `clock: filled containment is done even when late`, `clock: overdue state`, `clock: no date and no created gives null`.

## 4. Escape point (DO, 3 h, medium risk: keyword mapping)

`catalog.js` adds `DETECTION_POINTS` in flow order: Imaging, Etching, AOI, Oxide, Multilayer, X-ray, Drilling, Copper plating, Via fill, Solder mask and legend, Gold plating, Electrical test, Final inspection, Lab, Customer. No per defect detection map is needed: the existing `detectedAt` array per defect is already the planned control list, in order.

`normalizeDetection(text, originDept)`: first match of `first-article|first article|in-process|in process` gives `origin`; `aoi`, `x-ray|xray`, `electrical|flying probe|e-test`, `final`, `lab|coupon|cross section|microsection`, `customer|field|return`, then any department name. No match gives `null`.

`escapeFor(ncr, guidance)` returns `{ origin, detectedAt, detectedPoint, planned, escaped, status, line }`:
- point is `origin`, or equals `planned[0]`: status `caught-as-planned`, escaped empty, line "Caught at <point>, the planned control."
- point in `planned` at index i: escaped = `planned.slice(0, i)`, status `escaped`, line "Made in <origin>, caught at <point>, passed <escaped joined by ', '>."
- point not in `planned`: escaped = planned points earlier than it in `DETECTION_POINTS`; empty means `caught-as-planned`.
- unmapped text or no guidance: status `unknown`, line null.

Cluster: `escape.cluster = { escapedCount, total, keys }` for "1 of 4 drill failures escaped X-ray (<key>)". Tests: `escape: first-article check is caught at origin`, `escape: drill found at Electrical test escaped X-ray`, `escape: via cap off at Lab coupon is planned`, `escape: free text is not guessed`.

## 5. Customer exposure and containment by location (DO, 3 h, low risk)

`exposureFor(suspect, change, lots, windowStart)` in `lot.js`. Applies only when the suspect field is `equipment` or `materialLot`. A lot is exposed when any traveler step has that value and a step date on or after the change date (or the window start when no change). Location: WIP when the lot has no Electrical test step, else Finished (shipping data does not exist; B must label it "finished, may have shipped").

Output `{ factor, value, since, wip: [{ lot, customer, goodLeft }], finished: [...], byCustomer: [{ customer, wip, finished, lots }], line }`. Sample check: Etcher 2 gives WIP L24-1180, 1186, 1197, 1203; PI-2290 gives Finished L24-1172 and 1178, a strong demo for D3 and "who to call". Shift, part and customer suspects give `null`. Tests: `exposure: only lots run on the suspect after the change`, `exposure: finished lots split from WIP`, `exposure: shift suspect gives none`.

## 6. Defect Pareto (DO, 1.5 h, low risk)

`pareto(ncrs, today, windowDays)` in `analyze.js`, from NCRs dated within the window, grouped by normalized defect: `[{ defect, failures, piecesAffected, piecesScrapped, percent, cumulativePercent }]`, sorted by piecesAffected desc, then failures desc, then defect name. Missing qty counts 0. Percent of total piecesAffected, rounded to 1 decimal; total 0 gives percent null. `trends()` output unchanged. Tests: `pareto: ranks by pieces and accumulates percent`, `pareto: ties break by failures then name`.

## 7. MRB warning (DO, 0.5 h; IPC class STRETCH, 1 h)

`mrb`: disposition starting "Use as is" gives `{ level: 'warning', line: 'Use as is needs MRB approval and customer authorization when it departs from the contract.' }`. With lot `ipcClass` 3 and disposition Rework or Use as is: level `error`, line adds "Class 3: check the customer allows repair." Sample FAB NCR L24-1186 drill is already Use as is. Test: `mrb: use as is warns, scrap does not`.

## 8. IS / IS NOT (STRETCH, 3 h, medium risk)

Only rows with a real distinction: `[{ dimension, is, isNot, distinction }]`.
- **Equipment**: per machine in the origin department from traveler steps in the window: lots run, lots with this defect. "Etcher 2: 4 of 4 lots failed; Etcher 1: 1 of 3."
- **Date**: "From <first failure>; none in the <N> days before change <key>."
- Material lot and shift: omitted unless the travelers carry that dimension for the origin department.
Tests: `isIsNot: equipment is a rate, not a list`, `isIsNot: no traveler data gives empty list`.

## 9. 6M mapping (DO, 1.5 h, low risk)

`sixM(cause)` in `catalog.js`: explicit `m` on a cause wins; else factor materialLot is Material; shift is Man unless the text has temperature, humidity or room (Milieu); equipment is Machine unless the text has setpoint, hold time, scale, rework or program (Method), or gauge, log, measure or calibration (Measurement). Check order: Measurement words, then Method, then Milieu. Tag `m` by hand only where a test finds a wrong result. Over-etch must give Machine x4, Method (rework etch), Material (thin copper). Test: `sixM: over-etch causes map to Machine, Method and Material`.

## 10. Yield before and after for D6 (baseline DO, after STRETCH)

Baseline: `d6.baseline` = the `yieldDrops` entry for the suspect equipment (78.0% vs 98.6%), already computed. After: needs a new NCR field `actionDate`; yield of suspect steps dated on or after it, shown only when at least `MIN_PIECES_FOR_YIELD` pieces ran. The sample has no data after a fix, so it would demo empty: STRETCH.

## 11. Data model

| Field | Kind | Status | Note |
|---|---|---|---|
| Jira `created`, `resolutiondate`, `duedate` | read | DO | add to `getRecord` fields and the search `fields` list |
| `scarNumber`, `partRevision` | ncr | STRETCH | text, 8D header only |
| `dueContainment`, `dueRootCause`, `dueClose` | ncr | STRETCH | YYYY-MM-DD, override the clock |
| `ipcClass` | lot | STRETCH | '1', '2', '3' |
| `actionDate` | ncr | STRETCH | for D6 after |
| `costPerPiece` | lot | CUT | needs decimal parsing; no data on existing sites; invented dollars invite judge doubt |
| `layer`, `panelPosition` | ncr | CUT | the 8D shows them as engineer fields |

New fields go in the `NCR_FIELDS` / `LOT_FIELDS` whitelists before the UI ships, otherwise `toValue` drops them silently. Test: `jira: new optional fields survive toValue`.

## 12. Rovo

Both actions add an `answer` object of ready lines. Every existing key stays for follow-up questions. `openNcrsToContain` is kept; `lotsToContain` is added.

analyze-nonconformance:
```json
"answer": {
  "template": "ncr",
  "verdictLine": "...", "orderRiskLine": "...", "deadlinesLine": "...",
  "evidence": { "sharedFactor": "...", "changeBeforeFirstFailure": "...", "escape": "...", "seenBefore": "...", "customerExposure": "...", "mrb": null },
  "doNext": ["Contain: ...", "Verify: ...", "Correct: ...", "Remake: ..."],
  "missingDataLine": null
}
```

find-defect-trends:
```json
"answer": {
  "template": "trends",
  "pareto": ["Over-etch (trace width below spec): 5 failures, 38 pieces (50.7%)"],
  "lotsAtRisk": ["Lot L24-1197 SHORT by 2: start 1 panel now."],
  "yieldDrops": ["Etcher 2 in Etching: 78.0% vs 98.6% on the other machines."],
  "topDefect": "Over-etch (trace width below spec)",
  "doNext": ["Contain: ...", "Verify: ...", "Correct: ..."]
}
```
`pareto` holds the top 3 lines. `lotsAtRisk` is sorted short first, then by spare ascending (today it keeps search order). `doNext` comes from `summarize` on the latest NCR of the Pareto top defect.

Action descriptions (231 and 184 characters, under the 255 limit):
- analyze-nonconformance: "Compares one PCB nonconformance with the same defect in the last 30 days. Returns ready answer lines (verdict, order risk, deadlines, evidence, do next) and the details behind them: shared factor, process changes, past fixes, lots."
- find-defect-trends: "Fab overview for a project, last 30 days: defect Pareto by pieces affected, suspected causes, lots short or at risk, machines with low yield, and ready answer lines for the top defect."

Replace the "How to answer" block in the prompt with:

```
How to answer:
- When an action result has an "answer" object, build the reply from it in this order:
  **Verdict:** answer.verdictLine
  **Order risk:** answer.orderRiskLine
  **Deadlines:** answer.deadlinesLine
  **Evidence** then one bullet for each line in answer.evidence that is not null, in the order given
  **Do next** then answer.doNext as a numbered list, in the order given
  **Missing data:** answer.missingDataLine
- For find-defect-trends use: **Top 3 by pieces affected** (answer.pareto), **Lots at risk**
  (answer.lotsAtRisk), **Yield drops** (answer.yieldDrops), then **Do next** for answer.topDefect.
- Copy the lines. You may shorten wording, but never change numbers, keys, lot numbers, dates or
  names, and never add facts that are not in the result.
- Leave out any heading or bullet whose value is null or empty. Never write "none found" or similar.
- Keys such as FAB-9 are nonconformances; values such as L24-1180 are lots. Never call a key a lot.
- No tables, no emojis, no em dashes or en dashes.
- The suspected cause is a data-driven suspect, not a confirmed root cause, unless recordedRootCause is
  filled in. For follow-up questions, use the detailed fields in the result.
```
The "How to work" block and the `conversationStarters` stay unchanged, so the agent still opens without asking anything.

## 13. Regression and migration risks

- `forAgent` and trends: additive only; a test asserts the old keys still exist (`rovo: old fields kept, answer added`). The functions move from `index.js` into the pure `src/engine/agent.js` so they can be tested.
- `render8D(ncr, analysis, opts)` keeps its signature; summary arrives as `opts.summary`, and B renders the old layout when it is missing.
- The clock depends on the date: all engine functions take `today`; tests fix it.
- Existing records on both sites lack the new fields: every rule treats a missing field as "no data", never as zero risk. No migration script is needed. Already published 8D pages stay as they are.
- `sample.js`: do not change the existing stories (the sample tests and the live demo rely on them). New fields only in a fresh project.
- Bigger Rovo payload: lines stay short, max 6 lots per list.
- Manifest: only the prompt and descriptions change, no scopes, so this is a minor version with no reinstall. Run `forge lint` before deploy.

## 14. Plan and totals

DO: summary object 5, Do next 3, clock 2, escape 3, exposure 3, Pareto 1.5, MRB 0.5, 6M 1.5, Jira dates 0.5, D6 baseline 0.5, Rovo answer and prompt 3, tests and refactor 3: about 27 h for engine and backend, finished Dec 19, so Dec 20 is left for B's panel and 8D work. STRETCH: IS/IS NOT, clock overrides, scarNumber and partRevision, ipcClass, D6 after, 8D revision count from remote links. CUT: costPerPiece, layer and panelPosition, extending DEPARTMENTS, project-wide clock settings.
