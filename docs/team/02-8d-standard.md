# 02. Industry grade 8D: target standard for FabTrace

Author: 8D quality expert. Status: specification for the developers. No code changed.

## 0. What the standards agree on

- **Disciplines.** VDA lists D1 Team, D2 Problem description, D3 Immediate measures, D4 Failure causes, D5 Planned corrective measures, D6 Implemented corrective measures, D7 Prevent recurrence, D8 Acknowledge the team [1]. Ford Global 8D adds **D0**: decide if an 8D is needed and record Emergency Response Actions taken to protect the customer before the team forms [2]. AIAG CQI-20 (2nd ed., 2018) is the automotive problem solving guide behind both [3].
- **Two root cause paths.** Every serious customer format asks for the **occurrence** cause (why it was made) and the **non-detection / escape** cause (why it was not caught), each verified [4][5]. VDA also asks to assign each verified cause a **failure cause category and location** (lifecycle phase, then causative process) [1].
- **Clock.** Typical customer clocks: containment within 24 h, root cause in about 10 working days, full closure 30 days. These are customer specific (one aerospace prime asks 10 days for containment, 30 days for the corrective action plan) [6][7]. So FabTrace must make the due dates configurable, default 24 h / 10 days / 30 days.
- **Aerospace (AS9100 / AS13000).** Same disciplines, stronger on evidence of effectiveness and read-across [8].

## 1. Target structure, field by field

Legend: **AUTO** = copied from existing data. **DERIVED** = computed by FabTrace. **ENGINEER** = fill-in box, clearly marked.

### Header block
| Field | Source |
|---|---|
| 8D number | DERIVED: `8D-<NCR key>` (8D-FAB-1) |
| Revision of this report | DERIVED: count of earlier 8D pages linked to the NCR, plus one |
| Customer complaint / SCAR no. | ENGINEER (internal NCR if blank) |
| Customer | AUTO: `ncr.customer` |
| Part number / revision | AUTO part number; revision ENGINEER |
| Lot(s) / date codes | AUTO: cluster lots; date codes ENGINEER |
| Pieces affected / in lot | AUTO: `qtyAffected` / `qtyLot`; cluster total from `analysis.affectedQty` |
| Defect / department of origin | AUTO: `ncr.defect`; department from catalog `guidance.department` |
| Detected at | AUTO: `ncr.detectedAt` |
| Opened | AUTO: Jira `created` (add to the fields fetched in `src/fab/jira.js`) |
| Due D3 / D4 / D8 | DERIVED: opened + 24 h / 10 working days / 30 days (configurable) |
| Closed | AUTO: Jira resolution date when status is done, else blank |
| Champion | AUTO: Jira assignee |
| Overall status | DERIVED from the discipline strip (below) |

### Status strip (one status lozenge per discipline)
DERIVED rules: D0 Green if `containment` recorded, else Red. D1 Yellow (owner only) until the engineer adds roles. D2 Blue "DATA FILLED". D3 Green if `containment`, Red "OVERDUE" past the D3 due date, else Yellow. D4 Yellow "SUSPECT" when `verdict = common-cause`, Green "VERIFIED" when `rootCause` is filled, Grey otherwise. D5 Green if `correctiveAction`. D6 to D7 Grey "OPEN". D8 Green when Jira status is done.

### D0. Emergency response
- Symptom (one line): AUTO, from defect, lot, pieces.
- Is an 8D required? DERIVED: "Yes, pattern" for common-cause or possible-pattern; "Optional, isolated" otherwise.
- Emergency response actions: AUTO from `containment`; ENGINEER otherwise.
- Customer notified (Y/N, date, by whom): ENGINEER.

### D1. Team
Table: Name | Role | Department | Contact. Champion = assignee (AUTO), Reporter (AUTO). Rows for Process engineer (department of origin), Quality engineer, Production supervisor (shift of the cluster), Maintenance (if suspect is equipment): role and department DERIVED, names ENGINEER.

### D2. Problem description
- **Problem statement**: DERIVED sentence: "<qty> of <qtyLot> pieces of <part> lot <lot> failed <defect> at <detectedAt> on <date>; <n> similar failures in <window> days."
- **5W2H table**: What = defect (AUTO); Where made = department + equipment (AUTO); Where found = detectedAt (AUTO); When = first to last cluster date (DERIVED); Who = customer, shift (AUTO); How detected = detectedAt plus catalog check (DERIVED); How many = pieces, lots, cluster total (AUTO).
- **IS / IS NOT table** (section 3). DERIVED.
- **Evidence** (expand): cluster table as today.
- **Order impact**: lot traveler table as today (AUTO, `lotStatus`).

### D3. Interim containment
- **Suspect material by location** table: Location | Lots | Pieces | Action | Owner | Result.
  - WIP: DERIVED from lot travelers: lots whose steps passed the suspect factor (for example Etcher 2 since the change date) and have not reached the final step. Pieces = `goodLeft`.
  - Finished goods, in transit, at customer: ENGINEER (no shipping data).
- Related open NCRs: AUTO (`openRelated`).
- **Effectiveness check**: ENGINEER (for example "100% width check on next 3 lots, 0 rejects"). Note: containment stays until D6 is verified.

### D4. Root cause
- **Data suspect**: AUTO, as today (factor, share, lift, linked process change).
- **Ishikawa 6M table**: rows Man, Machine, Material, Method, Measurement, Milieu; each row lists catalog causes in that M with "How to check", "Matches data" lozenge, "Result" ENGINEER. Mapping in section 3.
- **5 Whys, occurrence**: Why 1 DERIVED ("trace width below spec because etch removed too much copper", from catalog defect plus top cause); Why 2 DERIVED from the matching cause; Why 3 to 5 ENGINEER.
- **5 Whys, escape**: Why 1 DERIVED from escape point (section 3); rest ENGINEER.
- **Root cause statements**: Occurrence AUTO from `rootCause` else ENGINEER; Escape ENGINEER; Systemic (why the system allowed it, for example unlocked setpoint) ENGINEER.
- **Verification**: ENGINEER: method (cross section, recreate on/off, chemistry), evidence link, result. FabTrace pre-fills the method from the catalog check of the top cause.
- **Failure cause category** (VDA style): DERIVED "Production / <department>"; ENGINEER may override.

### D5. Permanent corrective actions
Action table: # | Action | Addresses (Occurrence / Escape) | Owner | Due | Verification evidence | Status.
- Rows pre-filled from the past fix (AUTO) and catalog `fixes` (DERIVED, marked "Proposed"). At least one row each for Occurrence and Escape.
- Risk of the action (side effects): ENGINEER.

### D6. Implement and validate
- Implementation date per action: ENGINEER.
- **Validation data**: DERIVED: first pass yield of the suspect machine before vs after the implementation date, from `yieldDrops` logic (for Etcher 2: 78.0% vs 98.6% for the rest of Etching). Before the action is dated, show baseline only.
- Containment removed (date, by): ENGINEER.

### D7. Prevent recurrence
Checklist table: Document | Needed? | Ref / revision | Owner | Done.
Rows: PFMEA (occurrence and detection rating), Control plan, Work instruction, Maintenance / PM schedule, Setpoint change control, Training, Lessons learned. Rows DERIVED from the catalog fixes (for example "Lock temperature setpoint" points at change control).
**Read-across**: DERIVED list of other equipment in the same department from the lot travelers (Etcher 1 and any others), each with Yes/No ENGINEER.

### D8. Closure
Effectiveness confirmed (no recurrence in N lots, DERIVED from NCR search over the 30 days after D6), team recognition ENGINEER, sign-off table: Champion, Quality manager, Production manager, Customer (if SCAR): Name, Date, Signature ENGINEER.

## 2. Confluence layout (storage format)

All elements below are documented storage format and render in Confluence Cloud: `ac:layout` / `ac:layout-section` with `ac:type` `single`, `two_equal`, `two_left_sidebar`, `two_right_sidebar`, `three_equal`, `three_with_sidebars` [9]; macros `status` (colours Grey, Red, Yellow, Green, Blue), `info`, `note`, `warning`, `tip`, `panel`, `expand`, `toc`, `details` (Page Properties); tables with `<th>` header cells. Rules: if `ac:layout` is used it must be the top level element of the whole body, every section must contain exactly the number of `ac:layout-cell` its type needs [9]. Unsure: cell background colour (`data-highlight-colour`) and full width page appearance render only in the new editor; pages created through the v2 API in storage format may open in the legacy editor. Do not rely on them.

Page plan:
1. `two_equal`: left "Problem identification" table, right "Dates and ownership" table, both inside one `details` macro so a Page Properties Report can list every 8D in the space.
2. `single`: status strip table (one row, D0 to D8), then the verdict `info` panel (Red verdict uses `warning`) with the headline.
3. `two_right_sidebar`: main = D0 to D8; sidebar = `toc` plus "Key facts" (pieces at risk, suspect, due D3).
4. Each discipline: `h2`, data tables, evidence in `expand`, engineer fields in a `note` panel titled "Engineer to complete".
5. Footer `single`: small `info` "Generated by FabTrace from Jira on <date>. Data suspects must be verified in D4."

### ASCII mockup (page top; values illustrative, from the sample data style)

```
8D-FAB-1  Over-etch (trace width below spec)  lot L24-1203          Rev 1
+---------------------------------------+---------------------------------------+
| PROBLEM IDENTIFICATION                | DATES AND OWNERSHIP                   |
| Customer        Avionics customer         | Opened      2026-12-17                |
| Complaint/SCAR  [engineer]            | Due D3      2026-12-18  (24 h)        |
| Part / rev      PN-4471 / [rev]       | Due D4      2026-12-31  (10 wd)       |
| Lot(s)          L24-1203 +3 in cluster| Due D8      2027-01-16  (30 d)        |
| Pieces          4 of 36 (cluster 19)  | Champion    (assignee)                  |
| Made in         Etching / Etcher 2    | Status      [CONTAINMENT DUE]         |
| Found at        AOI                   |                                       |
+---------------------------------------+---------------------------------------+
| D0 [OPEN] D1 [OWNER] D2 [DATA FILLED] D3 [DUE] D4 [SUSPECT] D5 [OPEN] D6 D7 D8 |
+--------------------------------------------------------------------------------+
| (!) LIKELY COMMON CAUSE  4 of 5 failures share Etcher 2. Setpoint raised       |
|     49 C to 53 C on 2026-12-05, 2 days before the first failure. Verify in D4. |
+--------------------------------------------------------------+-----------------+
| D0. Emergency response ...                                   | CONTENTS (toc)  |
|                                                              | KEY FACTS       |
|                                                              | At risk: 4 lots |
|                                                              | Short: L24-1197 |
+--------------------------------------------------------------+-----------------+
```

### Header block (copy pattern)

```xml
<ac:layout>
 <ac:layout-section ac:type="two_equal">
  <ac:layout-cell>
   <ac:structured-macro ac:name="details"><ac:rich-text-body>
    <table><tbody>
     <tr><th>8D number</th><td>8D-FAB-1</td></tr>
     <tr><th>Customer</th><td>Avionics customer</td></tr>
     <tr><th>Complaint / SCAR</th><td><em>Engineer to complete</em></td></tr>
     <tr><th>Part / rev</th><td>PN-4471 / <em>rev</em></td></tr>
     <tr><th>Made in / found at</th><td>Etching, Etcher 2 / AOI</td></tr>
    </tbody></table>
   </ac:rich-text-body></ac:structured-macro>
  </ac:layout-cell>
  <ac:layout-cell>
   <table><tbody>
    <tr><th>Opened</th><td>2026-12-17</td></tr>
    <tr><th>Due D3</th><td>2026-12-18 <ac:structured-macro ac:name="status"><ac:parameter ac:name="colour">Yellow</ac:parameter><ac:parameter ac:name="title">DUE</ac:parameter></ac:structured-macro></td></tr>
    <tr><th>Champion</th><td>(assignee)</td></tr>
   </tbody></table>
  </ac:layout-cell>
 </ac:layout-section>
 <!-- more sections follow; nothing may sit outside ac:layout -->
</ac:layout>
```

### One discipline (D3) pattern

```xml
<h2>D3. Interim containment</h2>
<table><tbody>
 <tr><th>Location</th><th>Lots</th><th>Pieces</th><th>Action</th><th>Owner</th><th>Result</th></tr>
 <tr><td>WIP</td><td>L24-1203, L24-1180</td><td>54</td><td>Quarantine, 100% width check</td><td><em>to fill</em></td><td><em>to fill</em></td></tr>
 <tr><td>Finished goods</td><td colspan="5"><em>Engineer to complete</em></td></tr>
</tbody></table>
<ac:structured-macro ac:name="note">
 <ac:parameter ac:name="title">Engineer to complete</ac:parameter>
 <ac:rich-text-body><p>Effectiveness check: method, sample, result.</p></ac:rich-text-body>
</ac:structured-macro>
<ac:structured-macro ac:name="expand">
 <ac:parameter ac:name="title">Evidence: related open NCRs</ac:parameter>
 <ac:rich-text-body><p>FAB-9, FAB-16, FAB-17, FAB-18</p></ac:rich-text-body>
</ac:structured-macro>
```

## 3. PCB specific logic

**IS / IS NOT dimensions.** For each: IS = value(s) in the cluster; IS NOT = values of the same dimension seen in the window without this defect; Distinction = what differs.

| Dimension | IS source | IS NOT source |
|---|---|---|
| Equipment | cluster `equipment` | other machines of the same department in lot traveler steps with no NCR of this defect (Etcher 1) |
| Material lot | cluster `materialLot` | other material lots in traveler steps of that department |
| Shift | cluster `shift` | shifts that ran the department without failures |
| Part number / customer | cluster values | other parts run on the same machine |
| Date range | first to last cluster date | before the linked process change date |
| Layer, panel position, side | ENGINEER (not in the NCR; recommend optional fields `layer`, `panelPosition`) | ENGINEER |

**Escape point.** Origin = catalog `department`. Planned detection points = catalog `detectedAt` in flow order, with the in-process check of the origin department first. Extend `DEPARTMENTS` order with X-ray (after Multilayer), Final inspection (after Electrical test) and Customer (last). Rule: if `ncr.detectedAt` is the earliest planned point, "No escape: caught at the planned control"; else the escape point is every planned point between origin and `ncr.detectedAt`. Examples:
- Over-etch: made in Etching; should be caught at the etch first-article width check, then inner layer AOI. Found at Lab or Electrical test means AOI escaped.
- Drill target off: cause in Multilayer (shrink), made in Drilling; should be caught at X-ray first panel check.
- Via cap off: made in Via fill; should be caught by Lab cross section; found at Customer is a lab sampling escape.
- Black pad: made in Gold plating; should be caught by Lab; at Customer is an escape.

**6M mapping of catalog causes.** Add an optional `m` tag per cause in `catalog.js`; until then, derive: factor `materialLot` = Material; factor `shift` = Man, except environment words (temperature, humidity, room) = Milieu; factor `equipment` = Machine, except causes whose text has "setpoint", "hold time", "scale", "rework", "program" = Method, and "gauge", "log", "measure", "calibration" = Measurement. Over-etch example: temperature too high, conveyor speed, spray pressure, chemistry = Machine; rework etch pass = Method; thin base copper = Material.

## 4. What to drop or change

- Drop the long "Generated by FabTrace..." paragraph at the top; move to the footer info panel.
- Drop the plain bullet team list; use the D1 roles table.
- Drop italic "To complete:" lines; replace with note panels and empty table cells.
- Drop the factor table rows with lift at or below 1 (customer, part number noise); the useful part moves into IS / IS NOT.
- Merge "Process step / equipment" and "Lot / part number" combined cells into separate header fields.
- Move the cluster table and catalog cause table into `expand` macros; keep the main page scannable.
- Turn "Corrective actions that usually work" bullets into proposed rows of the D5 action table.
- Do not repeat the headline: it appears once, in the verdict panel.
- Keep no em or en dashes in generated text.

## Sources

1. VDA QMC, 8D failure cause categories (Volume 8D V1.0 EN): https://vda-qmc.de/wp-content/uploads/2023/01/VDA_Volume_8D__V1.0__EN__English.pdf
2. Eight Disciplines Problem Solving (Ford G8D, D0 and ERA): https://reference.org/facts/Eight_Disciplines_Problem_Solving/gzLSuLfc
3. AIAG, CQI-20 Effective Problem Solving Guide: https://aiag.org/about/news/2018/09/14/aiag-releases-new-cqi-20-effective-problem-solving-guide
4. Siemens, 8D report (escape cause path): https://www.siemens.com/en-gb/technology/8d-report/
5. BSH, Problem solving with the 8D method (occur / not detected paths): https://media3.bsh-group.com/Documents/Overview_ProblemSolving_with_8D_Method_EN.pdf
6. Curtiss-Wright, RCCA supplier guidelines rev 2: https://www.curtisswrightds.com/system/files/2023-10/RCCA-Supplier-Guidelines-rev-2.pdf
7. Symestic, 8D report (24 h reaction, 10 working days, VDA practice): https://www.symestic.com/pl-pl/blog/raport-8d
8. SAE AS13000A preview (aerospace 8D): https://webstore.ansi.org/preview-pages/sae/preview_as13000a.pdf
9. Atlassian, Confluence storage format: https://confluence.atlassian.com/conf94/confluence-storage-format-1540721792.html
