// FabTrace defect library: the defects each PCB fab department really sees, with the causes a process
// engineer rules out first, how to check each one, and the fixes that usually work.
// Each cause is tagged with the data factor that would point to it, so the panel can put the causes
// that match the suspected factor (equipment, material lot, shift) first.

// In the order a multilayer lot usually travels.
export const DEPARTMENTS = [
  'Imaging', 'Etching', 'AOI', 'Oxide', 'Multilayer', 'Drilling', 'Copper plating', 'Via fill',
  'Solder mask and legend', 'Gold plating', 'Electrical test', 'Lab',
];

// Where defects can be found, in flow order. Kept apart from DEPARTMENTS (which feeds the form pickers
// and the traveler step order) because X-ray, Final inspection and Customer are not departments that cause defects.
export const DETECTION_POINTS = [
  'Imaging', 'Etching', 'AOI', 'Oxide', 'Multilayer', 'X-ray', 'Drilling', 'Copper plating', 'Via fill',
  'Solder mask and legend', 'Gold plating', 'Electrical test', 'Final inspection', 'Lab', 'Customer',
];

// What happened to the failed pieces (kept separate from the defect and from the cause).
export const DISPOSITIONS = ['Rework', 'Scrap', 'Use as is (concession)', 'Hold', 'Return to supplier'];

const c = (cause, check, factor = 'equipment') => ({ cause, check, factor });

export const DEFECTS = [
  // ---------- Imaging (dry film, exposure, develop) ----------
  {
    id: 'resist-lift', department: 'Imaging', defect: 'Dry film lift / resist peel', detectedAt: ['AOI', 'Electrical test'],
    causes: [
      c('Poor copper surface prep (scrub or micro-etch not cleaning)', 'Water-break test on prepped panels; micro-etch rate check', 'equipment'),
      c('Laminator roll temperature or pressure too low', 'Check laminator roll temperature and pressure log', 'equipment'),
      c('Too long a hold time between lamination and exposure', 'Check hold-time records against the limit', 'shift'),
      c('Dry film lot out of spec or expired', 'Check film lot and expiry; run an adhesion test with a fresh lot', 'materialLot'),
    ],
    fixes: ['Tighten surface prep control (water-break test each shift)', 'Laminator temperature verification at start of shift', 'Enforce maximum hold time'],
  },
  {
    id: 'under-develop', department: 'Imaging', defect: 'Resist scum / under-development', detectedAt: ['AOI'],
    causes: [
      c('Developer solution loaded with resist (carbonate exhausted)', 'Analyse developer concentration and pH; check breakpoint', 'equipment'),
      c('Conveyor too fast for current breakpoint', 'Run a breakpoint test and compare with the conveyor setting', 'equipment'),
      c('Over-exposure hardening resist in spaces', 'Read the step tablet on the next panel', 'equipment'),
    ],
    fixes: ['Set developer feed and bleed by panel count', 'Breakpoint check every shift'],
  },
  {
    id: 'exposure', department: 'Imaging', defect: 'Line width out of spec after exposure', detectedAt: ['AOI'],
    causes: [
      c('Exposure energy drift (lamp ageing or LDI power)', 'Radiometer reading and step tablet versus target', 'equipment'),
      c('Phototool or LDI scaling wrong for this material', 'Compare measured scale with the job scale factor', 'materialLot'),
    ],
    fixes: ['Daily exposure energy verification', 'Scale factor table by material and core thickness'],
  },
  {
    id: 'image-misreg', department: 'Imaging', defect: 'Image misregistration (low annular ring)', detectedAt: ['AOI', 'Lab'],
    causes: [
      c('Phototool stretch from room temperature or humidity', 'Check clean room temperature and humidity log', 'shift'),
      c('Wrong scale applied for the lamination shrink of this core lot', 'Measure core shrink against the scale used', 'materialLot'),
      c('Camera or tooling pin alignment off on the exposure unit', 'Run the registration test panel', 'equipment'),
    ],
    fixes: ['Scale by measured shrink per core lot', 'Registration test panel each shift'],
  },

  // ---------- Etching ----------
  {
    id: 'over-etch', department: 'Etching', defect: 'Over-etch (trace width below spec)', detectedAt: ['AOI', 'Lab', 'Electrical test'],
    causes: [
      c('Etchant temperature too high', 'Check etcher temperature log against setpoint', 'equipment'),
      c('Conveyor speed too slow or speed controller drift', 'Verify conveyor speed with a tachometer', 'equipment'),
      c('Spray pressure too high or wrong nozzles fitted', 'Check spray pressure gauges and nozzle type', 'equipment'),
      c('Etchant chemistry off (pH, specific gravity, copper content)', 'Analyse etchant pH, specific gravity and copper g/L', 'equipment'),
      c('Panel sent through for rework etch', 'Check traveler for extra etch passes', 'shift'),
      c('Thinner copper than the job assumed', 'Measure base copper on the lot', 'materialLot'),
    ],
    fixes: ['First-article trace width check each shift', 'Weekly conveyor speed verification', 'Etch factor coupon on every lot', 'Lock temperature setpoint changes behind engineering approval'],
  },
  {
    id: 'under-etch', department: 'Etching', defect: 'Under-etch (copper residue / shorts)', detectedAt: ['AOI', 'Electrical test'],
    causes: [
      c('Conveyor too fast', 'Verify conveyor speed', 'equipment'),
      c('Etchant exhausted (copper content high, low regeneration)', 'Analyse etchant copper content and regeneration rate', 'equipment'),
      c('Blocked or worn spray nozzles (uneven etch, puddling on top side)', 'Spray pattern test; inspect nozzles', 'equipment'),
      c('Resist scum or tin strip residue acting as etch resist', 'Inspect panels before etch; check developer and stripper', 'equipment'),
      c('Heavier copper than the job assumed', 'Measure copper thickness after plating', 'materialLot'),
    ],
    fixes: ['Nozzle inspection in preventive maintenance', 'Automatic etchant regeneration control', 'Copper thickness check before etch'],
  },
  {
    id: 'uneven-etch', department: 'Etching', defect: 'Uneven etch across panel (edge vs centre, top vs bottom)', detectedAt: ['AOI'],
    causes: [
      c('Puddling on the top side', 'Compare top and bottom line widths', 'equipment'),
      c('Oscillation stopped or nozzles blocked in one zone', 'Check oscillator and nozzles by zone', 'equipment'),
      c('Uneven plating thickness from the plating line', 'Map copper thickness across the panel', 'equipment'),
    ],
    fixes: ['Zone-by-zone spray pressure check', 'Plating thickness mapping on first article'],
  },

  // ---------- Copper plating (PTH) ----------
  {
    id: 'pth-void', department: 'Copper plating', defect: 'Plating void in PTH', detectedAt: ['Electrical test', 'Lab'],
    causes: [
      c('Brightener or leveller out of range', 'CVS analysis and Hull cell test', 'equipment'),
      c('Poor desmear or electroless copper coverage', 'Backlight test and desmear weight loss', 'equipment'),
      c('Air trapped in holes (agitation or vibration not working)', 'Check agitation, vibration and eductors', 'equipment'),
      c('Drilling debris or rough hole walls', 'Cross-section for hole wall roughness', 'materialLot'),
    ],
    fixes: ['Hull cell after every replenishment', 'Backlight test each shift', 'Additions by CVS analysis only'],
  },
  {
    id: 'thin-copper', department: 'Copper plating', defect: 'Thin copper in hole', detectedAt: ['Lab'],
    causes: [
      c('Low throwing power (chemistry or current density)', 'Hull cell; check rectifier current against panel area', 'equipment'),
      c('Wrong plating area entered for the job', 'Check plating area on traveler against the CAM data', 'shift'),
      c('Anode problems (bags, polarization)', 'Inspect anodes and anode bags', 'equipment'),
    ],
    fixes: ['Verify plating area at job start', 'Anode maintenance schedule'],
  },

  // ---------- Via fill ----------
  {
    id: 'via-cap-off', department: 'Via fill', defect: 'Via cap off (cap plating separation)', detectedAt: ['Lab', 'Customer'],
    causes: [
      c('Plugging ink not fully cured', 'Check cure oven profile; hardness or solvent test on the fill', 'materialLot'),
      c('Plugging ink lot out of spec or past shelf life', 'Check ink lot, mix ratio and shelf life', 'materialLot'),
      c('Poor surface prep before cap plating', 'Water-break test after planarization; micro-etch rate', 'equipment'),
      c('Over-planarization or worn brushes', 'Measure fill height and brush wear', 'equipment'),
      c('Moisture or solvent trapped in the fill, expanding in reflow', 'Bake study; thermal stress test', 'materialLot'),
    ],
    fixes: ['Cure verification per ink lot', 'Incoming inspection of plugging ink', 'Thermal stress test on via-in-pad jobs'],
  },
  {
    id: 'via-dimple', department: 'Via fill', defect: 'Via fill dimple / void', detectedAt: ['Lab', 'AOI'],
    causes: [
      c('Air trapped during filling', 'Check vacuum level on the plugging machine', 'equipment'),
      c('Ink viscosity wrong', 'Measure viscosity of the ink lot', 'materialLot'),
      c('Not enough ink pressure or stroke', 'Check squeegee pressure and stroke settings', 'equipment'),
    ],
    fixes: ['Vacuum plugging with logged vacuum level', 'Viscosity check per ink lot'],
  },

  // ---------- Gold plating (ENIG and hard gold) ----------
  {
    id: 'black-pad', department: 'Gold plating', defect: 'Black pad (ENIG nickel corrosion)', detectedAt: ['Lab', 'Customer'],
    causes: [
      c('Gold bath too aggressive or contaminated', 'Analyse gold bath (gold, pH, nickel build-up)', 'equipment'),
      c('Too long a dwell in the immersion gold bath', 'Check dwell time log', 'shift'),
      c('Nickel phosphorus content out of range', 'Analyse nickel bath; check phosphorus in deposit', 'equipment'),
    ],
    fixes: ['Gold bath turnover limit', 'Dwell time interlock', 'Cross-section sampling (XRF does not show black pad)'],
  },
  {
    id: 'skip-plating', department: 'Gold plating', defect: 'Skip plating (missing nickel/gold on pads)', detectedAt: ['AOI', 'Final inspection'],
    causes: [
      c('Solder mask residue on pads', 'Inspect pads before ENIG; check mask develop', 'equipment'),
      c('Palladium activator weak', 'Analyse activator', 'equipment'),
      c('Isolated pads not activating', 'Check which pads skip (isolated vs connected)', 'materialLot'),
    ],
    fixes: ['Pad cleanliness check before ENIG', 'Activator analysis each shift'],
  },
  {
    id: 'gold-thickness', department: 'Gold plating', defect: 'Nickel or gold thickness out of spec', detectedAt: ['Lab'],
    causes: [
      c('Bath activity drift', 'XRF trend and bath analysis', 'equipment'),
      c('Wrong dwell time for the job', 'Compare dwell time with the job spec', 'shift'),
    ],
    fixes: ['XRF on first article of each lot', 'Dwell time recipes by job'],
  },

  // ---------- Solder mask and legend ----------
  {
    id: 'mask-peel', department: 'Solder mask and legend', defect: 'Solder mask peel / poor adhesion', detectedAt: ['Final inspection', 'Lab'],
    causes: [
      c('Poor surface prep before coating', 'Water-break test after pre-clean', 'equipment'),
      c('Under-cure (oven temperature or time)', 'Cure oven profile; tape test', 'equipment'),
      c('Ink lot or mix ratio wrong', 'Check ink lot and mix records', 'materialLot'),
    ],
    fixes: ['Tape test each lot', 'Oven profiling monthly'],
  },
  {
    id: 'mask-misreg', department: 'Solder mask and legend', defect: 'Solder mask on pads / misregistration', detectedAt: ['AOI', 'Final inspection'],
    causes: [
      c('Phototool or LDI alignment off', 'Registration test panel', 'equipment'),
      c('Under-development', 'Breakpoint check on the mask developer', 'equipment'),
      c('Panel scale changed (lamination shrink)', 'Measure panel scale', 'materialLot'),
    ],
    fixes: ['Scale mask image to the measured panel', 'Breakpoint check each shift'],
  },
  {
    id: 'mask-colour', department: 'Solder mask and legend', defect: 'Colour variation / discoloured mask', detectedAt: ['Final inspection'],
    causes: [
      c('Over-cure or uneven oven temperature', 'Oven profile across shelves', 'equipment'),
      c('Different ink lot', 'Compare ink lots used', 'materialLot'),
    ],
    fixes: ['Ink lot segregation by customer order', 'Oven uniformity check'],
  },

  // ---------- Oxide (bond film "colouring" of inner layers) ----------
  {
    id: 'oxide-uneven', department: 'Oxide', defect: 'Uneven or patchy oxide colour', detectedAt: ['Oxide', 'Multilayer'],
    causes: [
      c('Oxide or bond film chemistry out of range', 'Analyse the bath; check colour against the standard', 'equipment'),
      c('Copper not cleaned before oxide (fingerprints, residue)', 'Water-break test after pre-clean; check handling', 'shift'),
      c('Conveyor speed or temperature off', 'Check line speed and bath temperature log', 'equipment'),
    ],
    fixes: ['Colour check against a standard each shift', 'Gloves and handling rules after cleaning', 'Bath analysis by panel count'],
  },
  {
    id: 'pink-ring', department: 'Oxide', defect: 'Pink ring (oxide attacked around holes)', detectedAt: ['Lab'],
    causes: [
      c('Oxide dissolved by acid in later wet steps (black oxide is acid-sensitive)', 'Cross-section around holes; consider acid-resistant bond film', 'equipment'),
      c('Too much smear removal or drilling heat around the hole', 'Check desmear time and drill parameters', 'equipment'),
    ],
    fixes: ['Switch to acid-resistant bond film', 'Control desmear dwell'],
  },

  // ---------- Multilayer (lamination) ----------
  {
    id: 'delamination', department: 'Multilayer', defect: 'Delamination / blistering', detectedAt: ['Lab', 'Customer'],
    causes: [
      c('Moisture in prepreg or cores', 'Check storage humidity and bake records', 'materialLot'),
      c('Poor oxide or bond film coverage', 'Peel test; inspect oxide colour uniformity', 'equipment'),
      c('Press cycle wrong (heat rate, pressure, kiss cycle)', 'Compare press profile with the material datasheet', 'equipment'),
      c('Prepreg lot with low resin content or flow', 'Check prepreg certificate (resin content, flow, gel time)', 'materialLot'),
    ],
    fixes: ['Bake cores before lamination', 'Peel test on oxide each shift', 'Press profile verification'],
  },
  {
    id: 'resin-starvation', department: 'Multilayer', defect: 'Resin starvation / lamination voids', detectedAt: ['Lab'],
    causes: [
      c('Not enough resin for low copper density areas', 'Check stack-up resin calculation', 'materialLot'),
      c('Press heat-up too slow or pressure too early', 'Check press profile', 'equipment'),
    ],
    fixes: ['Add copper thieving', 'Choose higher resin content prepreg'],
  },
  {
    id: 'layer-shift', department: 'Multilayer', defect: 'Layer-to-layer misregistration (layer shift)', detectedAt: ['X-ray', 'Lab'],
    causes: [
      c('Core shrink different from the scale used (new laminate lot or supplier)', 'Measure shrink on X-ray targets per core lot', 'materialLot'),
      c('Pins or fixture worn in the lay-up', 'Inspect tooling pins and bushings', 'equipment'),
      c('Press pressure uneven', 'Pressure-sensitive film test', 'equipment'),
    ],
    fixes: ['Scale factors by core lot', 'Tooling pin replacement schedule'],
  },

  // ---------- Drilling ----------
  {
    id: 'drill-target-off', department: 'Drilling', defect: 'Drill target off / breakout', detectedAt: ['X-ray', 'Lab', 'Electrical test'],
    causes: [
      c('Lamination shrink not matched by the drill scale (core lot change)', 'Measure X-ray target positions versus nominal per core lot', 'materialLot'),
      c('X-ray target misread or optimizer setting wrong', 'Re-run X-ray target measurement on a sample panel', 'equipment'),
      c('Panel not seated on the tooling pins', 'Check pinning and table cleanliness', 'shift'),
      c('Spindle runout or drill table calibration', 'Run the drill accuracy test panel', 'equipment'),
    ],
    fixes: ['Scale drill program by measured shrink per lot', 'Weekly drill accuracy test', 'Post-drill X-ray check on first panel'],
  },
  {
    id: 'rough-hole', department: 'Drilling', defect: 'Rough hole wall / nail heading', detectedAt: ['Lab'],
    causes: [
      c('Drill bit worn (hit count too high)', 'Check hit count limit and bit regrind records', 'equipment'),
      c('Wrong feed or speed (chip load)', 'Compare parameters with the material table', 'equipment'),
      c('Stack too high or wrong entry/backup material', 'Check stack height and entry/backup used', 'materialLot'),
    ],
    fixes: ['Hit count limits by material', 'Parameter table locked by material'],
  },

  // ---------- Electrical test (where many defects are first found) ----------
  {
    id: 'et-open', department: 'Electrical test', defect: 'Open circuit at electrical test', detectedAt: ['Electrical test'],
    causes: [
      c('Etch-out or nick from imaging or etching', 'Locate the open net; check the inner/outer layer AOI record for that panel', 'equipment'),
      c('Plating void or thin copper in a hole', 'Cross-section the failing hole', 'equipment'),
      c('Drill breakout cutting the connection', 'X-ray or cross-section at the failing hole', 'materialLot'),
    ],
    fixes: ['Feed every ET failure location back to the department that caused it', 'Compare ET failures with AOI calls for escapes'],
  },
  {
    id: 'et-short', department: 'Electrical test', defect: 'Short circuit at electrical test', detectedAt: ['Electrical test'],
    causes: [
      c('Copper residue from under-etch', 'Inspect the shorted area; check etch records for the lot', 'equipment'),
      c('Resist scum or dust in imaging', 'Check imaging clean room and developer records', 'shift'),
      c('Layer shift bringing inner copper too close to a hole', 'Cross-section at the short', 'materialLot'),
    ],
    fixes: ['Escape review against AOI', 'Clean room particle checks'],
  },

  // ---------- AOI ----------
  {
    id: 'aoi-escape', department: 'AOI', defect: 'AOI escape (defect missed, found later)', detectedAt: ['Electrical test', 'Customer'],
    causes: [
      c('Inspection threshold or program too loose for this design', 'Re-inspect the failed panel with the program used', 'equipment'),
      c('Reference (CAD) data not matching the job revision', 'Compare AOI reference with the CAM revision', 'shift'),
      c('Operator verification passed a real defect', 'Review verification images and operator', 'shift'),
    ],
    fixes: ['Escape review for every AOI miss', 'Golden panel check for new part numbers'],
  },
  {
    id: 'aoi-false-calls', department: 'AOI', defect: 'High AOI false call rate', detectedAt: ['AOI'],
    causes: [
      c('Camera or lighting calibration drift', 'Run the calibration target', 'equipment'),
      c('Oxidised or stained copper', 'Check time since etch and cleaning', 'shift'),
    ],
    fixes: ['Daily calibration', 'Clean panels before AOI'],
  },

  // ---------- Lab (reliability and measurement) ----------
  {
    id: 'icd', department: 'Lab', defect: 'Inner layer separation (ICD) after thermal stress', detectedAt: ['Lab'],
    causes: [
      c('Not enough desmear (smear left on inner layer copper)', 'Desmear weight loss; cross-section at the post', 'equipment'),
      c('Electroless copper bond weak', 'Check electroless bath and pre-treatment', 'equipment'),
      c('Drill smear from hot drilling (worn bits)', 'Check hit count and feed/speed', 'equipment'),
    ],
    fixes: ['Desmear control chart', 'Thermal stress coupon on every lot'],
  },
  {
    id: 'barrel-crack', department: 'Lab', defect: 'Barrel crack after thermal stress', detectedAt: ['Lab'],
    causes: [
      c('Thin or brittle copper (plating chemistry)', 'Copper thickness and ductility test', 'equipment'),
      c('High Z-axis expansion material', 'Check laminate Tg and CTE on the certificate', 'materialLot'),
    ],
    fixes: ['Ductility test weekly', 'Material selection for thick boards'],
  },
  {
    id: 'impedance', department: 'Lab', defect: 'Impedance out of tolerance', detectedAt: ['Lab'],
    causes: [
      c('Dielectric thickness off after pressing', 'Cross-section dielectric thickness', 'materialLot'),
      c('Trace width off from etching', 'Measure trace width on the coupon', 'equipment'),
      c('Different Dk in this laminate lot', 'Check laminate certificate', 'materialLot'),
    ],
    fixes: ['Impedance coupon on every lot', 'Etch compensation by line width'],
  },
];

const norm = (v) => String(v || '').trim().toLowerCase();

/** Finds the library entry for a defect name (or id), or null for a custom defect. */
export function findDefect(defect) {
  const d = norm(defect);
  if (!d) return null;
  return DEFECTS.find((x) => x.id === d || norm(x.defect) === d) || null;
}

/**
 * Library guidance for this defect, with the causes that match the suspected factor listed first.
 * For example, if most failures share one material lot, material-related causes come first.
 */
export function guidanceFor(defect, suspectField) {
  const entry = findDefect(defect);
  if (!entry) return null;
  const causes = [...entry.causes].sort((a, b) => (b.factor === suspectField) - (a.factor === suspectField));
  return {
    id: entry.id,
    department: entry.department,
    defect: entry.defect,
    detectedAt: entry.detectedAt,
    causes: causes.map((x) => ({ ...x, matchesSuspect: Boolean(suspectField) && x.factor === suspectField })),
    fixes: entry.fixes,
  };
}

// ---------- Detection points and 6M ----------

const DETECTION_WORDS = [
  [/first[- ]article|in[- ]process/, null], // checked inside the department that made it
  [/\baoi\b|optical/, 'AOI'],
  [/x-?ray/, 'X-ray'],
  [/electrical|flying probe|e-test|\bet\b/, 'Electrical test'],
  [/final/, 'Final inspection'],
  [/\blab\b|coupon|cross[- ]section|microsection|thermal stress/, 'Lab'],
  [/customer|field|return|rma/, 'Customer'],
];

/**
 * Maps free text such as "X-ray after drilling" to a detection point. A first-article or in-process
 * check means the department that made the defect. Text that matches nothing returns null (never guessed).
 */
export function normalizeDetection(text, originDept) {
  const t = norm(text);
  if (!t) return null;
  for (const [re, point] of DETECTION_WORDS) if (re.test(t)) return point || originDept || null;
  return DETECTION_POINTS.find((p) => t.includes(norm(p))) || null;
}

const SIX_M_WORDS = [
  [/gauge|\blog\b|measure|calibrat|step tablet|analy[sz]e/, 'Measurement'],
  [/setpoint|hold time|hold-time|scale|rework|program|traveler|sequence|recipe/, 'Method'],
  [/temperature of the room|humidity|room|ambient/, 'Milieu'],
];

/** The 6M category (Ishikawa) of a library cause: Machine, Method, Material, Man, Measurement, Milieu. */
export function sixM(cause) {
  if (!cause) return null;
  if (cause.m) return cause.m;
  const text = norm(cause.cause);
  if (cause.factor === 'materialLot') return 'Material';
  if (cause.factor === 'shift') {
    if (SIX_M_WORDS[2][0].test(text)) return 'Milieu';
    return SIX_M_WORDS[1][0].test(text) ? 'Method' : 'Man';
  }
  for (const [re, m] of SIX_M_WORDS.slice(0, 2)) if (re.test(text)) return m;
  return 'Machine';
}

// What is measured for a defect, to prefill the spec fields on the NCR form.
const MEASURE = {
  'over-etch': ['Trace width', 'µm'], 'under-etch': ['Spacing', 'µm'], 'uneven-etch': ['Trace width', 'µm'],
  exposure: ['Line width', 'µm'], 'image-misreg': ['Annular ring', 'µm'], 'pth-void': ['Hole wall copper', 'µm'],
  'thin-copper': ['Hole wall copper', 'µm'], 'via-cap-off': ['Cap plating thickness', 'µm'], 'via-dimple': ['Dimple depth', 'µm'],
  'gold-thickness': ['Nickel thickness', 'µm'], 'mask-misreg': ['Mask registration', 'µm'], 'layer-shift': ['Layer registration', 'µm'],
  'drill-target-off': ['Annular ring', 'µm'], 'rough-hole': ['Hole wall roughness', 'µm'], impedance: ['Impedance', 'ohm'],
};
export function measureFor(defectName) {
  const d = findDefect(defectName);
  const m = d && MEASURE[d.id];
  return m ? { characteristic: m[0], unit: m[1] } : null;
}
