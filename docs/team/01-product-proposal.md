# 01. Product proposal (product researcher)

Goal: make FabTrace the place a PCB fab quality engineer opens first when a lot fails, and make every
answer readable in 5 seconds. Build window: Dec 17 to Dec 20, 2026. Everything below favors data we
already store.

## Top 5 needs of a PCB fab quality team

1. **Contain fast, on a customer clock.** Customers set the deadlines, not the standards: containment
   is commonly due in 48 hours to 10 working days, the full corrective action in about 30 days
   (Lockheed Martin: acknowledge in 5 days, respond in 30; L3Harris: containment in 7 days, plan in 30;
   SIG Sauer: containment under 48 hours). IATF 16949 10.2.3 requires a documented problem solving
   process but leaves timing to the customer. [1][2][3][4]
2. **Answer "why did it escape", not only "why did it happen".** 8D D4 has two paths: occurrence and
   escape. The escape point is the first control that should have caught the defect. AS9100 also asks
   whether more nonconforming product exists. [5][6][2]
3. **Know which customer and which order is hurt.** Disposition (rework, scrap, use as is) depends on
   the customer: use as is or repair needs customer authorization when it departs from contract, and the
   MRB records the decision. Class 3 tightens acceptance and often forbids repair. [7][8]
4. **See the biggest loss first.** Cost of poor quality is commonly quoted at 10 to 25 percent of sales
   (weakly sourced, but every fab tracks scrap and rework). FPY and rolled yield are the standard lens. [9][10]
5. **Close the loop with evidence.** 8D D6/D7 ask for verified effectiveness; customers want the escape
   fixed and proof there are no new escapes. MES suites (Aegis FactoryLogix, Siemens Opcenter) sell
   NCR lifecycle, MRB, CAPA and SPC, but the cross-lot investigation still lives in spreadsheets and
   heads. FabTrace's gap: the investigation and the 8D, inside Jira and Confluence. [11][12][13]

## Feature list

### Must (build by Dec 19)

| # | Feature | User problem | What FabTrace shows or does | Data | Size |
|---|---|---|---|---|---|
| M1 | **Verdict header** | Engineer must read 8 blocks to get the point | One SectionMessage at top: verdict, suspect, order risk, first action (see mockup) | Exists | S |
| M2 | **Escape point** | Customers ask why the defect got past us | Compare `department` (where it was made) with `detectedAt`. If AOI or a later inspection sits between them, say "Escaped AOI; caught at Electrical test". Also in 8D D4 as "Why it escaped" | Exists (needs a dept order map; DEPARTMENTS already ordered) | S |
| M3 | **Next actions checklist** | Advice is scattered across suspects, guidance and lots | Numbered list: 1 Contain (open lots that share the suspect, by key), 2 Verify (top "check first" guidance row), 3 Correct (past fix if any), 4 Remake (if short). Same order everywhere: panel, agent, 8D | Exists | S |
| M4 | **Response clock** | Containment and 8D deadlines are missed | Lozenges: "Containment due in 1 day", "8D due in 27 days", from NCR date + 2 and + 30 days (defaults, editable later) | Date exists | S |
| M5 | **Fixed Rovo answer template** | Three answers had three shapes | See template below | Exists | S |
| M6 | **Industry 8D layout** | Report looks too simple | Header block (customer, part, lot, NCR, status, due dates), D0 to D8 with D3 table (lot, location, qty, result), D4 split into Occurrence and Escape, 5 Why stub, D5/D6 action table (action, owner, due, verified), D7 FMEA / control plan / traveler update checklist, D8 sign off. Owned by the 8D expert | Mostly exists | M |

### Should (Dec 20 if time)

| # | Feature | User problem | What it does | Data | Size |
|---|---|---|---|---|---|
| S1 | **Defect Pareto** in find-defect-trends | Where to spend the week | Top defects by pieces lost in 30 days, with cumulative percent; agent shows top 3 | Exists (qtyAffected) | S |
| S2 | **Customer exposure** | Who to call | On NCR: "Customer X has 3 open lots with Etcher 2 in their route". Uses lot travelers' step equipment | Exists | S |
| S3 | **MRB disposition guard** | Use as is on a Class 3 order without customer OK | If disposition is "Use as is" or "Repair", warning: "Needs customer approval (MRB)". Optional IPC class field on lot | New optional field | S |
| S4 | **Scrap cost** | Managers think in dollars | Optional "cost per piece" on lot; show "$1,240 scrapped" next to pieces | New optional field | S |

### Could (after the hackathon)

- SPC-lite: etch width, plating thickness readings per lot with a run chart (needs new data, L).
- Effectiveness check: 30 days after corrective action, auto check for recurrence of the same defect on the same factor and mark D7 verified (M, data exists).
- MES/CSV import of NCRs and traveler steps (L).
- Jira automation: create a sub-task per containment lot (M).

## (a) Issue panel structure

Principle: verdict, order risk and next action above the fold; evidence one click down; reference
material collapsed. Use `Tabs` for the lower half so the panel stops scrolling forever.

```
+--------------------------------------------------------------------------+
| [SectionMessage error]  Likely common cause: Etcher 2                    |
|  4 of 5 over-etch failures in 30 days ran on Etcher 2 (3.2x).            |
|  [Lozenge removed] LOT SHORT   [Lozenge moved] Containment due in 1 day  |
|  [Lozenge default] 8D due in 27 days   [Lozenge] Escaped AOI             |
+--------------------------------------------------------------------------+
| Do next                                                                  |
|  1. Contain   Quarantine open lots FAB-9, FAB-16, FAB-17, FAB-18         |
|  2. Verify    Etchant temp log vs setpoint (Check first)                 |
|  3. Correct   Last time (FAB-27): reset conveyor speed controller        |
|  4. Remake    L24-1197 is 2 short: start 1 panel now                     |
+--------------------------------------------------------------------------+
| Why we think so                                                          |
|  Change 2026-12-05, 2 days before first failure: etch temp 49 C to 53 C |
|  Yield: Etcher 2 FPY [ProgressBar 78%] vs department 98.6%               |
+--------------------------------------------------------------------------+
| [Tabs]  Evidence | Rule out | Lot | History                              |
|   Evidence: Same defect table (NCR, date, lot, equipment, pieces)        |
|             Factor table (factor, value, shared by, lift)                |
|   Rule out: usual causes with "Check first" lozenge                      |
|   Lot:      traveler status for this lot                                 |
|   History:  past fixes                                                   |
+--------------------------------------------------------------------------+
| [Publish 8D report] [Ask the Root Cause Analyst]  Edit  Re-check         |
+--------------------------------------------------------------------------+
```

Rules:
- Header text is fixed grammar: `<Verdict>: <suspect value>` then one evidence sentence.
- Lozenge colors: removed = short / overdue, moved = at risk / due within 2 days, success = ok.
- "Do next" uses `Stack` of `Inline` rows: bold verb (`Text` with `Strong`) + plain text. Max 4 rows.
- Missing data warning moves to the bottom of "Do next" as one line, not a top SectionMessage.
- Lot view: same header (risk + rolled yield), then traveler table, then NCRs on the lot.

## (b) Rovo answer template

The prompt must require this exact shape (headings in bold, no tables, no em dashes):

```
**Verdict:** <Likely common cause | Possible pattern | Isolated failure>: <suspect>. (suspect, not confirmed)
**Order risk:** <Lot X SHORT by N: remake N panels | Lot X at risk: N spare | Lots cover their orders>
**Deadlines:** Containment due <date>. 8D due <date>.

**Evidence**
- Shared factor: <N of M failures> on <value>, <lift>x the rest.
- Change before first failure: <date>, <N days before>: <what changed>.
- Escape: made in <department>, caught at <detectedAt>, passed <control>.
- Seen before: <key>, fixed by <action>.

**Do next**
1. Contain: <lots/keys>.
2. Verify: <one check>.
3. Correct: <action>.

**Missing data:** <fields> (only if any)
```

For find-defect-trends: `**Top 3 by pieces lost**` (Pareto lines), then `**Lots at risk**`
(SHORT first), then `**Yield drops**`, then the same **Do next** block covering the top defect only.
Every line that has a bullet omits it if there is no data; never write "none found" filler.

## Cut or simplify

- Remove the top "Missing process data" SectionMessage; fold it into Do next.
- Collapse "What the failures have in common", "Same defect" and "Usual causes" into Tabs; today they
  push the 8D button below the fold.
- Drop the second header line (department, defect, lot, equipment, counts); the verdict already says it.
- Turn the "Seen before" success box into one Do next row; green made a past problem look like good news.
- The Publish button explanation text: shorten to "Publish 8D report" only.
- NCR form: group into three headed rows (Where, What, How many) and move containment / root cause /
  corrective action TextAreas under a "Close out" heading, since they are filled days later.

## Sources

1. Lockheed Martin, Corrective Action Request levels webinar. https://www.lockheedmartin.com/content/dam/lockheed-martin/aero/documents/scm/Quality-Requirements/Information/Webinar-CorrectiveActionRequest%20Levels-Criteria.pdf
2. L3Harris SCAR example. https://suppliers.bcs.l3harris.com/docs/quality/scar/scar-example
3. SIG Sauer SCAR form. https://www.sigsauer.com/pub/media/sigsauer/resources/SIG4-004-Supplier-Corrective-Action-Report-SCAR-Rev-03.pdf
4. iFactory, automotive CAPA and IATF 10.2.3. https://ifactoryapp.com/blog/automotive-capa-deviation-management
5. Wikipedia, Eight disciplines problem solving (escape point). https://en.wikipedia.org/wiki/Eight_disciplines_problem_solving
6. Siemens, 8D report. https://www.siemens.com/en-us/technology/8d-report/
7. Circuitnet expert panel on customer approval for repair. https://www.circuitnet.com/experts/87486.html
8. I-Connect007, IPC-6012 Class 3 and high reliability. https://iconnect007.com/article/150869/fresh-pcb-concepts-ipc6012-class-3-and-highreliability-pcb-manufacturing/150866/milaero
9. ALLPCB, hidden costs of poor PCB quality. https://www.allpcb.com/allelectrohub/the-hidden-costs-of-poor-pcb-quality-a-financial-impact-analysis/
10. I-Connect007, Marcy's Musings: Engineering Economics. https://iconnect007.com/article/143051/marcys-musings-engineering-economics/143048/smt
11. Aegis FactoryLogix quality (CAPA, MRB, FRACAS). https://www.electronicdesign.com/home/article/21208170/aegis-software-to-unveil-quality-management-system-at-apex-2018
12. Siemens Opcenter Execution Electronics. https://plm.sw.siemens.com/en-US/opcenter/execution/electronics
13. ASQ, Eight Disciplines (8D). https://asq.org/-/media/public/wqm/ASQ-WQM26-01_EightDisciplines-8D.pdf
