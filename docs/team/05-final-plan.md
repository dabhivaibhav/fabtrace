# 05. Final build plan (team manager)

Build Dec 17 to 19, one developer, 24 h cap; Dec 20 to 22 video and Devpost. Rules: no new scopes, 33 tests green, sample stories unchanged in outcome, no em or en dashes.

## 1. Decisions

| Topic | Decision | Reason |
|---|---|---|
| Shared object | Dev A's `summarize()` in `src/engine/summary.js`, returned as `summary`. B uses A's names: `clock` (not `due`), `escape.line` (not `text`), `doNext[]` with `step/label/text/lots/keys` (not `nextActions/verb`), `exposure` (not `containment`). | One pure, tested module; panel, 8D and Rovo cannot disagree. |
| 8D due field name | `clock.close` | One name; 03 is the contract. |
| Containment clock | 24 h (+1 calendar day). Root cause +10 working days, 8D close +30 days, base `ncr.date`. Constants only. | 02 sources and the avionics sample customer; short default is the safe error. |
| Configurable clocks | CUT (per NCR override fields too) | Project config needs a new scope; overrides need form work. |
| Detection list | `DETECTION_POINTS` in `catalog.js`; `DEPARTMENTS` untouched | Same idea in 03 and 04; A owns the engine. |
| Sample data | Change one field: over-etch NCR on L24-1197 gets `detectedAt: 'Electrical test'`. Nothing else. | `detectedAt` is not an analysis factor, so 4 of 5 Etcher 2 holds, and the video can show "1 of 5 escaped AOI". Shows only in a fresh project: we record the video there. |
| IS / IS NOT | STRETCH 1, 8D D2 only, equipment rate row and date row only | Only those rows are true (Etcher 1 also failed once). |
| MRB warning | DO, disposition text only; `ipcClass` CUT | 0.5 h, real compliance value, sample L24-1186 drill is already Use as is. |
| Pareto | DO in `find-defect-trends` (top 3 by pieces) | 1.5 h; answers "where to spend the week". |
| 6M | DO as a keyword function and one column in the 8D D4 cause table; not in the panel | Cheap, expected in an industry 8D, no space in the panel. |
| Rovo answer | Dev A's `answer` object of ready lines plus the new "How to answer" prompt block; old fields kept; `lotsToContain` added | Fixes three answer shapes and the "NCR key called a lot" bug. |
| Correct step | Reverse the linked change if one exists; the past fix becomes the "Seen before" evidence line | The change is the live suspect; matches what the engineer actually did. |
| Panel tabs | NCR: Evidence, Causes to rule out, Lots. Lot: Traveler, Nonconformances. No History tab. | One past fix does not earn a tab. |
| Yield display | `Lozenge` with the number, not `ProgressBar` | ProgressBar cannot show red. |
| Escape in panel | Lozenge only when escaped; nothing when caught as planned | Saves header space; "caught as planned" is in the 8D and Rovo. |
| 8D layout | Dev B's: header `two_equal`, strip `single`, summary `two_right_sidebar` with toc, D0 to D8 in `single` | Wide D3/D5 tables are unreadable at 70% width. |
| Status strip | 8D page only; panel shows due lozenges | Nine lozenges do not fit the panel. |
| Other proposals (section 2 CUT list) | CUT | Need a scope, a reinstall or data we lack; the 8D shows engineer cells instead. |
| Old 8D renderer | Keep as `render8DLegacy` for one deploy; used if `opts.summary` is missing | Safety net if Confluence rejects the new storage body. |

## 2. Scope

### DO (in order)

**M1. Summary core** (Dec 17, 5 h). Files: new `src/engine/summary.js`; `src/engine/lot.js` (pure `lotImpactFor` moved from `index.js`); `src/index.js` (attach `summary` to the resolver result). Builds `verdict`, `verdictLabel`, `suspect`, `verdictLine`, `orderRisk`, `clock`, `deadlinesLine`, `doNext`, `missingLine`; `today` injected. Tests (new `test/summary.test.js`): verdict line per verdict; confirmed root cause replaces suspect wording; order risk lists short first; no lots gives null line; clock containment next day; root cause skips weekends; filled containment is done; overdue state; no date gives null; doNext names lots and keys separately; correct prefers linked change; isolated has no remake row; never more than 4 rows. Done when: `npm test` green (33 + 13) and the resolver JSON for the sample current issue shows "4 of 5" and "Lot L24-1197 SHORT by 2".

**M2. Escape, exposure, MRB, 6M** (Dec 18 morning, 4 h). Files: `catalog.js` (`DETECTION_POINTS`, `normalizeDetection`, `sixM`), `summary.js` (`escapeFor`, `escape.cluster`, `mrb`), `lot.js` (`exposureFor`). Tests: first-article caught at origin; drill at Electrical test escaped X-ray; via cap at Lab coupon is planned; free text not guessed; exposure only after the change; finished split from WIP; shift suspect gives none; MRB use as is warns, scrap does not; over-etch 6M gives Machine, Method, Material. Done when: Etcher 2 exposure = WIP L24-1180, 1186, 1197, 1203 and PI-2290 = finished L24-1172, 1178.

**M3. Rovo and Pareto** (Dec 18 midday, 3 h). Files: new `src/engine/agent.js` (`forAgent`, trends shaping moved out of `index.js`), `analyze.js` (`pareto`), `manifest.yml` (prompt "How to answer" block from 03 section 12, two action descriptions; `conversationStarters` and "How to work" unchanged, no prompt auto-sent). Tests: pareto ranks and accumulates; ties break by failures then name; old fields kept, answer added; lotsAtRisk sorted short first. Done when: `forge lint` clean, tests green.

**M4. Panel** (Dec 18 afternoon, 4 h). File: `src/frontend/index.jsx` only. NCR view, lot view, start view copy (section 3). Remove the missing-data box, second header line, green Seen before box, yield SectionMessage, Publish explanation. Done when: esbuild compiles, panel renders on the development site with sample data, `rovo.open(AGENT)` still opens with no prompt.

**M5. Industry 8D** (Dec 19 morning, 6 h). Files: `src/engine/eightd.js` (helpers `section`, `status`, `table`, `kvTable`, `note`, `expand`, `details`, `fill`; `disciplineStatus`; D0 to D8), `src/index.js` (pass `opts.summary`). Tests (new `test/eightd.test.js`): D0. to D8. in order; header has `details`, `8D-FAB-`, customer, lot; 9 status macros; D3 Red OVERDUE past due; cell counts per layout section and nothing outside `ac:layout`; tag-stack well formed, no `<br>` or `&nbsp;`; escaping of `<script>`, `&`, `"`; no em/en dash for sample and isolated; renders with no summary; D5 row per catalog fix plus USED BEFORE; isolated uses `info` and "Optional, isolated". Update old regexes that match `Suspected common cause:</strong>`. Done when: a page publishes to the demo space without a 400 and the PDF export reads cleanly.

**M6. Sample tweak and release** (Dec 19 afternoon, 2 h). File: `src/fab/sample.js` (one `detectedAt`). Then the release checklist (section 6).

Total 24 h.

### STRETCH (only if M6 is done before Dec 19 18:00, in order)
1. IS / IS NOT in 8D D2 (equipment rate, date row), 2 h.
2. D7 read-across rows (other machines in the origin department from travelers), 1 h.
3. NCR form grouped under Where, What, How many, Close out headings, 1 h.

### CUT
Configurable clocks and overrides, `ipcClass`, `costPerPiece`, `scarNumber`, `partRevision`, `layer`, `panelPosition`, D6 yield after a fix, 8D revision count, Jira `created`/`resolutiondate` reads, full width page, cell colours, ProgressTracker, publish Modal, History tab, extending `DEPARTMENTS`, SPC, effectiveness auto check, CSV import.

## 3. Final designs

### Panel, NCR view
```
+----------------------------------------------------------------------+
| [SectionMessage error] Likely common cause: Etcher 2                 |
|  4 of 5 over-etch failures in 30 days ran on Etcher 2 (3.2x).        |
|  [removed] L24-1197 SHORT 2  [moved] L24-1203 4 spare                |
|  [moved] Containment due 2026-12-18  [default] 8D due 2027-01-16     |
|  [inprogress] Escaped AOI, caught at Electrical test  (only if so)   |
|  [removed] MRB approval needed  (only for Use as is)                 |
|  actions: Edit . Re-check                                            |
+----------------------------------------------------------------------+
| Do next                                                              |
|  1 Contain  Quarantine lots L24-1180, L24-1186, L24-1197, L24-1203   |
|             (open NCRs FAB-9, FAB-16, FAB-17, FAB-18)                |
|  2 Verify   Etchant temperature log against setpoint                 |
|  3 Correct  If verified, reverse change FAB-30: 53 C back to 49 C    |
|  4 Remake   Lot L24-1197 is 2 short: start 1 panel now               |
|  Add data: process step  (only if missing)                           |
+----------------------------------------------------------------------+
| Why: Change 2026-12-05, 2 days before first failure: 49 C to 53 C.   |
|      Seen before: FAB-27, fixed by conveyor speed check.             |
|      Yield: Etcher 2 [removed 78.0%] vs 98.6% rest of Etching        |
|      Exposed: Avionics customer 3 WIP lots, Industrial customer 1    |
+----------------------------------------------------------------------+
| [Publish 8D report] [Ask the Root Cause Analyst]                     |
| [Tabs] Evidence | Causes to rule out | Lots                          |
+----------------------------------------------------------------------+
```
Isolated: `information` header, Do next keeps Contain (this lot) and Verify, Lots tab hidden when empty.

### Panel, lot view
```
+----------------------------------------------------------------------+
| [SectionMessage error] Lot is short: remake needed                   |
|  L24-1197: 34 good left for an order of 36.                          |
|  [removed] 2 SHORT  [default] Remake 1 panel  [moved] Rolled yd 91.2%|
|  actions: Edit lot . Re-check                                        |
| PN-10L-0388 . Avionics customer . 4 panels x 12 pieces               |
| [Add department step] [Ask the Root Cause Analyst]                   |
| [Tabs] Traveler | Nonconformances                                    |
+----------------------------------------------------------------------+
```

### 8D page outline
1. Title `8D-FAB-1: <defect>, lot <lot> (<yyyy-mm-dd hh:mm> UTC)`.
2. Header (`two_equal`): Problem identification in `details` (8D no., customer, complaint/SCAR engineer, part/rev, lots, pieces, made in, found at) | Dates and ownership (opened, due D3/D4/D8 with status, champion, overall status).
3. Status strip: D0 to D8 status lozenges.
4. Verdict panel: `warning` / `note` / `info` with the verdict line, shown once.
5. Summary (`two_right_sidebar`): problem statement and Do next | toc and key facts.
6. D0 Emergency response: symptom, 8D required, ERA, customer notified (engineer).
7. D1 Team: roles table, champion and reporter filled.
8. D2 Problem: statement, 5W2H, order impact table, cluster in `expand`.
9. D3 Containment: location table (WIP and Finished from exposure; In transit, At customer engineer), open NCRs, effectiveness note.
10. D4 Root cause: data suspect plus change, escape line, causes table (Cause, 6M, How to check, Matches data, Result), 5 Whys occurrence and escape (Why 1 filled), root cause statements, verification.
11. D5 Actions: table with CHOSEN, USED BEFORE, PROPOSED rows, at least one Escape row.
12. D6 Implement and validate: baseline yield line, implementation table.
13. D7 Prevent recurrence: PFMEA, control plan, work instruction, PM, setpoint change control, training, lessons learned.
14. D8 Closure: effectiveness line, sign off table.
15. Footer `info`: generated by FabTrace on <date> UTC; suspects must be verified in D4.

### Rovo answer template
```
**Verdict:** <verdictLine>
**Order risk:** <orderRiskLine>
**Deadlines:** <deadlinesLine>

**Evidence**
- <sharedFactor> / <changeBeforeFirstFailure> / <escape> / <seenBefore> / <customerExposure> / <mrb>

**Do next**
1. Contain: ...  2. Verify: ...  3. Correct: ...  4. Remake: ...

**Missing data:** <missingDataLine>
```
Trends: **Top 3 by pieces affected**, **Lots at risk** (short first), **Yield drops**, **Do next** for the top defect. Null lines are left out; no "none found" filler.

## 4. Data contract (`summary`)
```json
{
  "verdict": "common-cause|possible-pattern|isolated",
  "verdictLabel": "Likely common cause",
  "suspect": { "field": "equipment", "label": "Equipment", "value": "Etcher 2", "count": 4, "total": 5, "lift": 3.2 },
  "verdictLine": "Likely common cause: Etcher 2. 4 of 5 ... Suspect, not confirmed.",
  "orderRisk": { "status": "short|at-risk|ok|unknown", "line": "...",
    "lots": [{ "lot": "L24-1197", "risk": "short", "spare": -2, "remakePanels": 1 }] },
  "clock": { "basis": "ncr.date", "opened": "2026-12-17",
    "containment": { "due": "2026-12-18", "daysLeft": 1, "state": "due-soon" },
    "rootCause": { "due": "2026-12-31", "daysLeft": 14, "state": "ok" },
    "close": { "due": "2027-01-16", "daysLeft": 30, "state": "ok" } },
  "deadlinesLine": "Containment due 2026-12-18 (1 day). Root cause due 2026-12-31. 8D due 2027-01-16.",
  "escape": { "origin": "Etching", "detectedAt": "Electrical test", "detectedPoint": "Electrical test",
    "planned": ["AOI", "Lab", "Electrical test"], "escaped": ["AOI", "Lab"],
    "status": "caught-as-planned|escaped|unknown", "line": "...",
    "cluster": { "escapedCount": 1, "total": 5, "keys": ["FAB-17"] } },
  "exposure": { "factor": "equipment", "value": "Etcher 2", "since": "2026-12-05",
    "wip": [{ "lot": "L24-1180", "customer": "Avionics customer", "goodLeft": 30 }], "finished": [],
    "byCustomer": [{ "customer": "Avionics customer", "wip": 3, "finished": 0, "lots": ["L24-1180"] }], "line": "..." },
  "mrb": { "level": "warning|error", "line": "..." },
  "doNext": [{ "step": "contain|verify|correct|remake", "label": "Contain", "text": "...", "lots": [], "keys": [] }],
  "evidence": { "sharedFactor": "...", "changeBeforeFirstFailure": "...", "seenBefore": "...", "yield": "..." },
  "missingLine": null
}
```
Every field may be null; consumers fall back (panel hides, 8D shows "Engineer to complete", Rovo omits). 6M is `sixM(cause)` on `guidance.causes[]`, not in `summary`. Rovo `answer` is built from `summary` by `agent.js` (03 section 12 shape); `doNext` there is an array of strings "Contain: ...".

## 5. Demo plan (3.5 min, fresh Jira project loaded with sample data)
- 0:00 Lot fails, 24 h to contain. NCR on L24-1203 (Story 1).
- 0:20 Panel header: verdict, SHORT and at risk lozenges, containment due tomorrow. Do next with real lot numbers. Why lines: change 49 C to 53 C, yield lozenge, exposed customers. Tabs.
- 1:10 Story 3 drill NCR on L24-1180: "Escaped X-ray, caught at Electrical test". Drill NCR on L24-1186: MRB warning.
- 1:35 Story 2 via cap off: exposure shows finished lots L24-1172, L24-1178 "may have shipped": who to call.
- 1:55 Lot view L24-1197: SHORT, remake 1 panel, traveler tab.
- 2:15 Rovo opens empty; ask "Which defects are trending?" (Pareto, lots at risk, yield), then "Root cause of this NCR?" (fixed template).
- 2:55 Publish 8D: header, status strip, D3 location table, D4 6M and 5 Whys, D5 action table, D7 checklist; PDF export.
- 3:30 Close.

## 6. Risks and release checklist

Risks: (1) Confluence 400 on layout: `section()` asserts cell counts, legacy renderer fallback. (2) Overrun: drop STRETCH, then the toc sidebar section; D0 to D8 is never cut. (3) Clock: every function takes `today`. (4) Old records lack fields: missing means no data, never zero risk. (5) Socket hang up on deploy: retry, do not touch the manifest. (6) Old demo project keeps old sample: record in a fresh project.

Checklist (in order):
1. `npm test`: 33 old plus all new tests green.
2. esbuild compile of `src/frontend/index.jsx` and backend `src/index.js` with no errors.
3. `forge lint` clean; manifest diff shows no scope change.
4. Grep `src/` output strings for em and en dashes: none.
5. `forge deploy -e development`; verify on the demo site: panel (NCR, lot, start views), Rovo opens with no auto prompt, both actions answer in the template, publish 8D to the space, open the PDF export.
6. `forge deploy -e production`; check the installation shows a minor update (no admin upgrade); repeat the panel and 8D smoke test.
7. Tag the commit; update the README for Devpost.
