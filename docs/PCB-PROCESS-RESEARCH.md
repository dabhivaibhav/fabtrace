# PCB fab departments: process steps, defects and records

Research notes behind FabTrace's defect library and sample data. Sources are listed at the end. Most are
fabricator and trade articles (I-Connect007, Altium, IPC tables of contents); parameters and limits must be
checked against the fab's own procedures and the customer's IPC class.

## Typical flow of a multilayer board

1. **Inner layer imaging**: clean copper, laminate dry film, expose (film or LDI), develop.
2. **Inner layer etching (DES line)**: develop, etch (often cupric chloride), strip resist.
3. **Inner layer AOI**: compare copper to the CAM data, verify and repair. Last chance to see inner copper.
4. **Punch / post-etch tooling holes** for lay-up registration.
5. **Oxide or bond film** (brown/black "colouring" of inner layers) to roughen copper for resin bonding.
6. **Multilayer (lay-up and lamination)**: stack cores and prepreg, press (heat, pressure, vacuum).
7. **X-ray target drilling and drilling**: find inner targets, correct for shrink, drill.
8. **Desmear and electroless copper (PTH)**, then panel or pattern **copper plating**.
9. **Via fill (if VIPPO)**: plug, cure, planarize, cap plate.
10. **Outer layer imaging**, **pattern plating** (copper + tin), **SES** (strip, etch, strip).
11. **Outer layer AOI**.
12. **Solder mask** (pre-clean, coat, tack dry, expose, develop, final cure) and **legend**.
13. **Surface finish**: ENIG (clean, micro-etch, Pd activator, electroless nickel, immersion gold), hard gold for tabs, or others.
14. **Routing / profiling**, **electrical test** (flying probe or fixture, opens and shorts, retest).
15. **Final inspection** and **lab** (microsection, thermal stress, solderability, peel, ionic cleanliness, impedance).

## Department by department

| Department | Key steps | Defects it creates or catches | What is usually recorded |
|---|---|---|---|
| Imaging | Surface prep, dry film lamination, exposure, develop | Resist lift, under-development (scum), line width off, image misregistration | Breakpoint, exposure energy (step tablet), laminator temperature, hold time |
| Etching | Develop, etch, strip (inner); strip, etch, strip (outer) | Over-etch (width below spec), under-etch (copper residue, shorts), uneven etch, etch-out | Etchant temp, pH, specific gravity, copper g/L, conveyor speed, spray pressure, first-article width |
| AOI | Scan, verify (real vs false call), repair | Opens, shorts, nicks, protrusions, missing copper; escapes; false calls | Panels scanned, defects per panel, false calls, repaired, scrapped |
| Multilayer | Oxide/bond film, lay-up, press | Delamination, blisters, resin starvation, voids, measling, layer shift | Press profile, prepreg lot (resin content, flow), oxide peel test, shrink per core lot |
| Drilling | X-ray targets, drill program scaling, stack with entry/backup, drill | Drill target off / breakout, rough holes, nail heading, burrs, missing holes | Hit count, tool ID, stack height, X-ray offsets, first-panel check |
| Copper plating | Desmear, electroless copper, electroplate | Voids in PTH, thin copper, nodules, burning | CVS / Hull cell, current density, plating area, backlight result, thickness |
| Via fill | Plug, cure, planarize, cap plate | Via cap off (cap separation), dimple, voids in fill, resin recession | Ink lot, vacuum level, cure profile, fill height, dimple depth |
| Solder mask and legend | Pre-clean, coat, tack dry, expose, develop, cure, legend | Mask peel, mask on pads, misregistration, colour variation, skips | Ink lot, oven profile, tape test, registration |
| Gold plating | ENIG chemistry line; hard gold for tabs | Black pad, skip plating, thickness out of spec, staining | XRF Ni/Au thickness, bath analysis, dwell time |
| Electrical test | Flying probe or fixture; retest; repair | Opens, shorts; false fails from warped panels | Tested, passed, failed, retested, repaired, scrapped |
| Lab | Coupons: microsection, thermal stress, solderability, peel, ionic, impedance | ICD (inner layer separation), barrel cracks, thin plating, impedance off | Pass/fail per test, measured values, coupon ID per lot |

## Records: yield, rework and pass/fail

General traveler practice (not PCB-specific) records, **per operation**: quantity in, good out, rework,
scrap and hold, with operator, date and sign-off. First pass yield = (started - scrap - rework) / started,
and rolled throughput yield is the product of each step's FPY, which shows the true line yield even when each
step looks fine on its own. Flying probe test cycles record pass/fail for every net, which helps map failures
to a board region or a process step.

## Software PCB fabs use today, and what it lets them configure

| Kind | Examples | What it lets a fab configure |
|---|---|---|
| Engineering and CAM | KLA Frontline InCAM Pro, InPlan, InStack, InFlow | Stack-up rules, automatic process planning, travelers and BOMs generated from the job, CAM guides; sync with ERP |
| Shop floor data from machines | KLA Frontline InShop | Data from AOI/verification (VRS), direct imaging, electrical test, drill and rout |
| PCB MES / MOM + ERP | SymTeq Blueprint, Unisoft CELLS | Digital traveler per lot, routing (operation list per part number), station tracking, WIP, SPC, quality tracking, repair loop, traceability |
| General MES / ERP | CAI ShopVue, Epicor, SAP, NetSuite (often with add-ons) | Routings with planned yield per operation, scrap and rework reason codes, OEE from machines |

Patterns these systems share that matter for FabTrace:

- **Three separate things per failure:** the observed **defect** (code), the suspected or confirmed **cause**,
  and the **disposition** (rework, scrap, use-as-is with concession, hold, return to supplier). Code the defect
  as seen on the part, not the guessed cause.
- **Record at the point of loss:** operation, lot, quantity, reason code. Scrap and rework are separate events.
- **Rework loop:** the step where it was found, the step to redo, the quantity, the reason; after rework, accepted
  plus scrapped must equal the reworked quantity.
- **Short code lists:** 8 to 12 codes per area, with an "Other" code whose share is watched as a data quality check.
- **Where the gap is:** these systems collect yield and defect data, but the investigation (which lots share a
  factor, which process change came first, how it was fixed last time) and the 8D usually happen in spreadsheets,
  email and people's heads. FabTrace sits there, in Jira and Confluence, and could later receive defect records
  from the MES automatically.

## Sources

- Altium: PCB fabrication process, part 1. https://resources.altium.com/p/pcb-fabrication-process-what-every-design-engineer-needs-know-part-1
- Altium: Overview of PCB outer layer processing. https://resources.altium.com/p/overview-pcb-outer-layer-processing
- APT PCB: Inner layer etching control. https://aptpcb.com/en/blog/inner-layer-etching-control
- I-Connect007, Trouble in Your Tank: etching defects part 3. https://iconnect007.com/article/126038/trouble-in-your-tank-a-process-engineers-guide-to-etching-defectspart-3/126041/pcb
- I-Connect007, Trouble in Your Tank: lamination and delamination. https://iconnect007.com/article/123746/trouble-in-your-tank-lamination-and-delamination/123749/pcb
- I-Connect007, Trouble in Your Tank: microvias part 4. https://iconnect007.com/article/118777/trouble-in-your-tank-moving-into-microvias-part-4/118780/pcb
- I-Connect007, Happy's Tech Talk 40: PTH reliability and hole voids. https://iconnect007.com/article/146051/happys-tech-talk-40-factors-in-pth-reliabilityhole-voids/146048/pcb
- I-Connect007: Why do my drilled holes not line up with the copper pads? https://iconnect007.com/article/102722/ladle-on-manufacturing-drilling-deep/102725/pcb
- I-Connect007, Happy's Tech Talk 22: bare board testing. https://iconnect007.com/article/137946/happys-tech-talk-22-computeraided-bare-board-testing-revisited/137943/pcb
- Circuitnet board talk: via-in-pad dimples. https://www.circuitnet.com/board-talk/52921.html
- IPC-9121 AM1 (troubleshooting) table of contents. https://www.en-standard.eu/publicdoc/ipc_previews/IPC-9121-AM1-toc.pdf
- IPC-6012E table of contents. https://www.ipc.org/TOC/IPC-6012E-toc.pdf
- Emerald: Is black pad still an issue for ENIG? https://emeraldinsight.com/insight/content/doi/10.1108/03056121011015040/full/html
- IPC (electronics.org) technical paper on scale factors. https://www.electronics.org/system/files/technical_resource/E8%26S25_03.pdf
- Element: PCB failure modes and testing. https://www.element.com/nucleus/2023/an-explanation-of-common-pcb-failure-modes
- Carbon: What is a router / job traveler. https://carbon.ms/learn/what-is-a-router-traveler
- Precision Federal: Scrap and rework, measured properly. https://precisionfederal.com/insights/scrap-and-rework-measured-properly
- KLA Frontline product overview. https://kla.com/wp-content/uploads/Frontline-Product-overview-en.pdf
- KLA InFlow brochure. https://kla.com/wp-content/uploads/Inflow.pdf
- I-Connect007: Cibel chooses Frontline InCAM. https://iconnect007.com/article/103687/cibel-chooses-frontline-pcb-solutions-incam-as-its-leading-cam-solution/103690/ein
- SymTeq Blueprint MOM and ERP for PCB manufacturing. https://symteq.io/
- Unisoft CELLS MES. https://unisoft-cim.com/cells.php
- CAI ShopVue MES. https://caisoft.com/product/shopvue-mes/
- Fabrico: Scrap reason code taxonomy. https://www.fabrico.io/blog/scrap-reason-code-taxonomy/
- Sharpen: Scrap reason codes starter list. https://www.sharpenmfg.com/blog/scrap-reason-code-list
- OpenMES: rework routing from non-conformances. https://github.com/Mes-Open/OpenMes/pull/442
