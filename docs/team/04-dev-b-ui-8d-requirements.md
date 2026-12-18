# 04. Requirements: issue panel UI and Confluence 8D page (Senior Developer B)

Scope: `src/frontend/index.jsx`, `src/engine/eightd.js`, tests. Build owner: one developer, done by Dec 20.
Rule for all user-facing text: no em or en dashes, plain words, numbers first.

## 0. Feasibility checks (verified)

Forge UI Kit (`@forge/react` 12.x, checked with the Forge component reference):

| Component | Verdict | Notes |
|---|---|---|
| `Tabs` / `TabList` / `Tab` / `TabPanel` | OK | `Tabs` needs `id`. Panels stay mounted by default. |
| `SectionMessage` `actions` | OK | Takes `SectionMessageAction` (link-style, `onClick` or `href`). Use for "Edit" and "Re-check" only. |
| `Lozenge` | OK | Use the classic appearances `removed`, `moved`, `success`, `inprogress`, `default` (also listed: `danger`, `warning`). `isBold` available. |
| `Badge`, `Tag`, `Tooltip`, `Checkbox`, `Modal`, `Heading` (xxsmall to xxlarge), `Inline`/`Stack`/`Box xcss`, `List`, `Strong` | OK | |
| `ProgressBar` | Not used | Only `default`, `inverse`, `success`: cannot show red. |
| `ProgressTracker` | Not used | 9 stages wrap badly in the panel. |

Panel height: `jira:issuePanel` with no `viewportSize` auto-sizes to content (keep it that way). Switching tabs changes height, so the panel will jump; acceptable. Do not add a fixed height (double scroll bar).

Confluence storage format via `POST /wiki/api/v2/pages` (`representation: storage`): `ac:layout`, `status`, `info`, `note`, `warning`, `tip`, `expand`, `toc`, `details` and `<th>` header rows are documented storage elements and render in view mode in both editors. The current page already renders `status` macros (confirmed by the user's exported PDF). Uncertain, so not relied on:
- Cell background colour (`data-highlight-colour`): may not render in the legacy editor. Use `status` lozenges for colour instead.
- Full width: needs a page content property (`content-appearance-published`), which needs a new scope (`read:page:confluence`) and a reinstall. CUT.
- PDF export of `expand`: may print collapsed. Put nothing a customer must read inside `expand`; only raw evidence tables.

Storage format is XHTML: every tag closed, `<br/>` not `<br>`, `&#160;` not `&nbsp;`. If `ac:layout` is used, it must hold the whole body and each section must have exactly its cell count.

## 1. Issue panel

Principle: verdict, order risk, due dates, escape point and next action fit in the first ~420 px. Evidence goes into tabs.

### (a) NCR view

```
+----------------------------------------------------------------------+
| [SectionMessage error] Likely common cause: Etcher 2                 |
|  4 of 5 over-etch failures in 30 days ran on Etcher 2 (3.2x).        |
|  [Lozenge removed] L24-1197 SHORT 2  [Lozenge moved] L24-1203 4 spare|
|  [Lozenge moved] Containment due 2026-12-18  [default] 8D due 01-16  |
|  [Lozenge inprogress] Escaped AOI, caught at Lab                     |
|  actions: Edit . Re-check                                            |
+----------------------------------------------------------------------+
| Heading xsmall "Do next"   (Stack of Inline rows, max 4 + 1)         |
|  1 Contain  Quarantine open lots FAB-9, FAB-16, FAB-17, FAB-18       |
|  2 Verify   Etchant temperature log against setpoint                 |
|  3 Correct  Last time (FAB-27): conveyor speed controller replaced   |
|  4 Remake   L24-1197: start 1 panel now                              |
|  Add data: process step  (only if analysis.missing)                  |
+----------------------------------------------------------------------+
| Why: Change 2026-12-05 (2 days before first failure): 49 C to 53 C.  |
|      Yield: Etcher 2 78.0% vs 98.6% rest of Etching [Lozenge removed]|
+----------------------------------------------------------------------+
| [Publish 8D report] [Ask the Root Cause Analyst]                     |
+----------------------------------------------------------------------+
| [Tabs] Evidence | Causes to rule out | Lots                          |
|  Evidence: Same defect table; factor table (lift > 1 only)           |
|  Causes:   cause, how to check, "Check first" lozenge                |
|  Lots:     lotImpact table: lot, order, good left, status lozenge    |
+----------------------------------------------------------------------+
```

Components: header = `SectionMessage` (appearance from `VERDICT`) with two `Text` lines and an `Inline shouldWrap` of `Lozenge`; actions = `SectionMessageAction` x2. Do next = `Stack` of `Inline` rows: `Text` with `Strong` verb plus `Text`, issue keys as `Link`. Why = two `Text` lines. Buttons = `Inline` with the existing `Publish` and `AskAgent` (unchanged behaviour: `rovo.open(AGENT)` with no prompt). Tabs = `Tabs id="ft-ncr"`, each panel a `DynamicTable`.

Lozenge rules: `removed` = short or overdue; `moved` = at risk or due within 2 days; `success` = ok; `default` = later due date; `inprogress` = escape point. Lozenge text max ~30 characters.

Cut from today's panel: "Missing process data" SectionMessage (folded into Do next), the second header line (department, defect, lot, counts), the green "Seen before" box (becomes Do next row 3), the separate "Yield drop" SectionMessage (becomes the Why line), the "Suspected cause" heading block (the header says it), the Publish explanation sentence. "History" tab from 01 is cut: one past fix does not justify a tab.

Isolated verdict: header `information`, no Lots tab if `lotImpact` is empty, Do next keeps Contain (this lot only) and Verify.

### (b) Lot traveler view

```
+----------------------------------------------------------------------+
| [SectionMessage error] Lot is short: remake needed                   |
|  L24-1197: 36 started, 2 scrapped, 34 left for an order of 36.       |
|  [removed] 2 SHORT  [default] Remake 1 panel  [moved] Rolled yd 91.2%|
|  actions: Edit lot . Re-check                                        |
+----------------------------------------------------------------------+
| PN-4471 . Avionics customer . 3 panels x 12 pieces                   |
| Yield: Etcher 2 78.0% vs 98.6% (only if a drop on this lot's machine)|
| [Add department step] [Ask the Root Cause Analyst]                   |
| [Tabs] Traveler | Nonconformances                                    |
|  Traveler: department, date, equipment, in, reworked, scrapped, FPY  |
|  Nonconformances: DynamicTable key, date, department, defect, pieces |
+----------------------------------------------------------------------+
```

Change view: unchanged.

### (c) Start view

```
| Heading small "What is this work item?"                              |
| Text: one sentence value line                                        |
| [Record a nonconformance] [Start a lot traveler] [Record a change]    |
| [Try it with sample fab data]   (only when fewer than 3 records)     |
| Text: sample note (shortened to one line)                            |
```

No behaviour change; copy only.

## 2. The 8D page

### Page order and layout

Disagreement with 02: do not put D0 to D8 in a `two_right_sidebar` main cell. The D3, D5 and cluster tables have 6 to 8 columns and become unreadable at 70% width. Use:

1. `two_equal`: left `details` macro with Problem identification table; right Dates and ownership table (D3, D4, D8 due with `status`).
2. `single`: status strip (one table, header row D0 to D8, second row `status` per discipline), then the verdict panel (`warning` for common cause, `note` for possible pattern, `info` for isolated).
3. `two_right_sidebar`: main = Problem statement and Do next (ordered list); sidebar = `toc` (`maxLevel` 2) plus Key facts table.
4. `single`: D0 to D8, each `<h2>Dn. Title</h2>` followed by its content.
5. `single`: footer `info`: "Generated by FabTrace from Jira on <date> UTC. Data suspects must be verified in D4."

Title: `8D-FAB-1: <defect>, lot <lot> (<yyyy-mm-dd hh:mm> UTC)`. The timestamp keeps titles unique in a space. Revision numbering is CUT (needs remote link reads).

### Per discipline

| D | Content | AUTO / DERIVED | ENGINEER |
|---|---|---|---|
| D0 | Table: Symptom, 8D required?, Emergency response | symptom, required, containment if set | Customer notified (Y/N, date, by) |
| D1 | Table Name, Role, Department, Contact | Champion = assignee, Reporter; role rows derived | names, contacts |
| D2 | Problem statement sentence; 5W2H table; IS / IS NOT table (STRETCH); `expand` "Evidence: same defect" (cluster table); Order impact table (lotImpact) | all | Layer, panel position |
| D3 | Table Location, Lots, Pieces, Action, Owner, Result: WIP row derived; Finished goods, In transit, At customer rows empty; related open NCRs line | WIP, open NCRs | owner, result, effectiveness check |
| D4 | Data suspect paragraph + change; Escape point line; causes table (Cause, 6M, How to check, Matches data, Result); 5 Whys table with two columns Occurrence and Escape, Why 1 filled; Root cause statements table (Occurrence, Escape, Systemic); Verification table | suspect, change, escape, Why 1, method pre-fill | Why 2 to 5, statements, evidence |
| D5 | Action table #, Action, Addresses, Owner, Due, Evidence, Status: past fix row (`status` Green "USED BEFORE"), catalog fixes (`status` Grey "PROPOSED"), recorded corrective action (`status` Blue "CHOSEN"); at least one Escape row | rows | owner, due, evidence |
| D6 | Baseline yield line from yieldDrops; table Action, Implemented on, Yield after, Containment removed | baseline | all cells |
| D7 | Checklist Document, Needed?, Ref / rev, Owner, Done: PFMEA, Control plan, Work instruction, PM schedule, Setpoint change control, Training, Lessons learned | "Needed?" Yes where a catalog fix matches | ref, owner, done |
| D8 | Effectiveness line; sign off table Champion, Quality manager, Production manager, Customer: Name, Date, Signature | champion name | rest |

Fill-in look: an ENGINEER cell holds `<em>Engineer to complete</em>`; blocks of engineer text use a `note` macro titled "Engineer to complete". Never a bare "To complete:" paragraph. Discipline status: `status` macro, colours Grey, Red, Yellow, Green, Blue as in 02 section 1, with titles OPEN, DUE, OVERDUE, SUSPECT, VERIFIED, DONE, DATA FILLED.

### Functions in eightd.js

Helpers (pure, exported for tests): `esc`, `status(colour, title)`, `table(headers, rows, {firstColHeader})`, `kvTable(pairs)` (`<th>` left column), `macro(name, params, body)`, `note(title, html)`, `info(html)`, `warning(html)`, `expand(title, html)`, `toc()`, `details(html)`, `section(type, cells[])` (asserts cell count: single 1, two_* 2, three_* 3), `fill()` returns the engineer placeholder, `addDays(date, n)`, `addWorkdays(date, n)`.

Blocks: `header(ncr, a, ctx)`, `statusStrip(ncr, a, today)`, `disciplineStatus(ncr, a, today)` (returns `{D0..D8: [colour, title]}`, exported and tested), `verdictPanel(a)`, `summary(ncr, a)`, `d0()` to `d8()` each `(ncr, a, ctx)`, `footer(ctx)`, and `render8D(ncr, a, ctx)` keeping its current signature so `src/index.js` does not change except the title.

Data needed. Existing: `verdict`, `headline`, `cluster`, `affectedQty`, `suspects`, `factors`, `changes`, `pastFixes`, `openRelated`, `guidance` (`department`, `detectedAt`, `causes[].matchesSuspect`, `fixes`), `lotImpact`, `yieldDrops`, `windowDays`; `ncr.assignee`, `ncr.reporter`, `ncr.status`. 03 did not exist when I wrote this, so these names are proposed for Senior Developer A, flagged:

- `a.due = { containment, rootCause, closure }` (YYYY-MM-DD; base `ncr.date`, +1 day, +10 working days, +30 days; constants in `analyze.js`).
- `a.escape = { origin, detectedAt, planned: [..], escaped: [..], text }`, e.g. text "Escaped AOI, caught at Lab". Use a new `CONTROL_POINTS` order list in `catalog.js`; do NOT add X-ray, Final inspection or Customer to `DEPARTMENTS`, which feeds the form pickers and the traveler step order.
- `a.nextActions = [{ verb: 'Contain'|'Verify'|'Correct'|'Remake', text, keys: [] }]`, max 4, shared by panel, 8D and the Rovo payload.
- `a.containment = { wip: [{ lot, key, goodLeft }], pieces }`.
- `guidance.causes[].m` (6M, derived by keywords per 02 section 3).
- STRETCH: `a.isIsNot = [{ dimension, is, isNot, distinction }]`, `a.readAcross = [equipment]`.

eightd.js must tolerate every new field being absent (fall back to `fill()`), so the two developers can merge in any order.

## 3. Disagreements and recommendation

1. Due dates: 01 says +2 / +30 days, 02 says 24 h / 10 wd / 30 d. Use 02 (customer standard language), base on `ncr.date`, constants only; configurable UI is CUT.
2. Sidebar layout for the whole page (02): rejected, see section 2.
3. Extending `DEPARTMENTS` (02): rejected, use `CONTROL_POINTS`.
4. `ProgressBar` for FPY (01): rejected, it cannot show red; use a `Lozenge` with the number.
5. Status strip in the panel (implied by 02): not in the panel; the 8D page has it. The panel shows only the two due dates.
6. Revision number and Jira `created` date (02): CUT for Dec 20; `ncr.date` is good enough.
7. Agree with 01 on cutting the missing-data box and moving Seen before into Do next.

## 4. Effort, risks, scope

| Item | Hours | Call |
|---|---|---|
| eightd helpers + `section` + layout skeleton | 2 | DO |
| header, statusStrip, disciplineStatus, verdictPanel, summary, footer | 3 | DO |
| D0, D1, D2 (5W2H, evidence, order impact), D3 | 3 | DO |
| D4 (suspect, escape, causes with 6M, 5 Whys, statements) | 2.5 | DO |
| D5 action table, D6 baseline, D7 checklist, D8 sign off | 2.5 | DO |
| Panel NCR view: header, Do next, Why, buttons, tabs | 4 | DO |
| Panel lot view tabs + NCR table | 1.5 | DO |
| Start view copy | 0.3 | DO |
| Tests | 2 | DO |
| IS / IS NOT table, read-across | 2 | STRETCH |
| Publish in a `Modal` from the header | 1.5 | STRETCH |
| Full width page, cell colours, revision number, configurable due dates, ProgressTracker | | CUT |

Total DO about 21 h. Risks: (1) a malformed layout section makes Confluence reject the page with 400: `section()` asserts cell count and a test checks it; keep the old renderer reachable for one deploy via `render8DLegacy` if publish fails on the demo site. (2) Dev A fields arrive late: fallbacks in place. (3) Existing test regexes (`Suspected common cause:</strong>`) will break: update them in the same commit. (4) Panel jump on tab change: accepted. (5) Adding scopes forces reinstall: no new scopes.

## 5. Tests to add (test/eightd.test.js)

- Every heading D0. to D8. present, in order.
- Header contains `ac:name="details"`, customer, lot, 8D number `8D-FAB-`.
- Status strip has 9 `status` macros; `disciplineStatus` returns Red OVERDUE for D3 when `today` is past `due.containment` and no containment.
- Each `ac:layout-section` has the right number of `ac:layout-cell`; nothing outside `<ac:layout>`.
- Well formed: a small tag-stack checker over the output (ignoring self-closed tags) ends empty; no `<br>`, no `&nbsp;`.
- Escaping: `<script>`, `&`, `"` in defect, customer, containment, change text are escaped everywhere.
- No `—` or `–` (em, en dash) in the output for the sample case and an isolated case.
- Missing Dev A fields: render with only today's analysis fields does not throw and shows "Engineer to complete".
- D5 has a row per catalog fix and a USED BEFORE row when `pastFixes` is not empty.
- Isolated verdict uses the `info` panel and D0 says "Optional, isolated".
