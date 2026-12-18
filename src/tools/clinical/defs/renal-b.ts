/** Kidney and electrolyte calculators, part two: obstruction score, GFR equations, ECG rules, RIFLE, LDL, osmolality, sodium. */
import { bandFor, num, pick, round, yes } from "../kit";
import type { Band, Calc, Outcome } from "../types";

const GFR_UNIT = "mL/min/1.73 m²";
const GFR_STAGES: Band[] = [
  { upTo: 14, tone: "alarm", verdict: "Stage G5: kidney failure range", detail: "Below 15. Planning for dialysis or transplant is usually under way." },
  { upTo: 29, tone: "alarm", verdict: "Stage G4: severely reduced", detail: "Specialist care is advised. Check drug doses." },
  { upTo: 44, tone: "elevated", verdict: "Stage G3b: moderately to severely reduced", detail: "Review drug doses and complications of CKD." },
  { upTo: 59, tone: "caution", verdict: "Stage G3a: mildly to moderately reduced", detail: "Check urine albumin as well, since the two together set the risk." },
  { upTo: 89, tone: "ok", verdict: "Stage G2: mildly reduced", detail: "Counts as CKD only if there are other signs of kidney damage." },
  { upTo: Infinity, tone: "ok", verdict: "Stage G1: normal or high", detail: "Counts as CKD only if there are other signs of kidney damage." },
];
/** A GFR result: whole number, staged on the figure shown. */
function gfrOutcome(egfr: number, rows?: [string, string][]): Outcome {
  const value = round(egfr, 0);
  const { tone, verdict, detail } = bandFor(value, GFR_STAGES);
  return { value, unit: GFR_UNIT, tone, verdict, detail, rows };
}

const LDL_BANDS: Band[] = [
  { upTo: 99, tone: "ok", verdict: "Optimal LDL-C", detail: "Below 100 mg/dL." },
  { upTo: 129, tone: "ok", verdict: "Near optimal or above optimal", detail: "100 to 129 mg/dL." },
  { upTo: 159, tone: "caution", verdict: "Borderline high LDL-C", detail: "130 to 159 mg/dL." },
  { upTo: 189, tone: "elevated", verdict: "High LDL-C", detail: "160 to 189 mg/dL." },
  { upTo: Infinity, tone: "alarm", verdict: "Very high LDL-C", detail: "190 mg/dL or more." },
];

// Licurse score: chance of hydronephrosis on ultrasound, and of needing a stent or nephrostomy.
const LICURSE_BANDS: Band[] = [
  { upTo: 2, tone: "ok", verdict: "Low risk of hydronephrosis", detail: "About 4.0% have hydronephrosis on ultrasound, and about 1.1% need a stent or nephrostomy. Ultrasound can often wait." },
  { upTo: 3, tone: "caution", verdict: "Medium risk of hydronephrosis", detail: "About 6.8% have hydronephrosis, and 0.5% needed an intervention in the validation study. That figure is oddly lower than for low risk, so weigh imaging against other clues." },
  { upTo: Infinity, tone: "alarm", verdict: "High risk of hydronephrosis", detail: "About 20.9% have hydronephrosis, and about 4.9% need a stent or nephrostomy. Get a renal ultrasound." },
];

const RENAL_BANDS: Band[] = [
  { upTo: 6, tone: "ok", verdict: "Low complexity", detail: "About 6.4% had a major complication (Clavien-Dindo grade 3 to 5) in the validating series." },
  { upTo: 9, tone: "caution", verdict: "Intermediate complexity", detail: "About 11.1% had a major complication in the validating series." },
  { upTo: Infinity, tone: "alarm", verdict: "High complexity", detail: "About 21.9% had a major complication in the validating series." },
];
const RENAL_LOCATION_POINTS = [1, 2, 3, 3, 3] as const;
const RENAL_SUFFIX = ["A", "P", "X"] as const;

const SGARBOSSA_BANDS: Band[] = [
  { upTo: 2, tone: "caution", verdict: "Score below 3: MI is not excluded", detail: "The rule is specific but not sensitive (about 36%). Keep a high index of suspicion if the story fits." },
  { upTo: Infinity, tone: "alarm", verdict: "Score of 3 or more: specific for acute MI", detail: "About 90% specific. Treat as an acute MI and call cardiology." },
];

const RIFLE_NAMES = ["", "Risk (R)", "Injury (I)", "Failure (F)"] as const;
const RIFLE_TONES = ["ok", "caution", "elevated", "alarm"] as const;

const calcs: Calc[] = [
  {
    slug: "licurse-score",
    name: "Licurse Score for Renal Ultrasound in AKI",
    description: "Chance of hydronephrosis in a hospitalised adult with acute kidney injury, to decide if a renal ultrasound is needed.",
    category: "nephrology",
    alsoIn: ["radiology", "medicine", "surgery"],
    keywords: ["licurse", "renal ultrasound", "hydronephrosis", "acute kidney injury", "obstruction"],
    kind: "score",
    fields: [
      yes("hn", "Earlier hydronephrosis", 1, { initial: undefined, hint: "Recorded in the notes, or seen on any imaging in the last 2 years" }),
      pick("race", "Race", [["Non-Black", 1], ["Black", 0]], { when: (v) => v.hn === 0 }),
      yes("uti", "Recurrent urinary tract infections", 1, { when: (v) => v.hn === 0 }),
      yes("obs", "A condition that could obstruct", 1, { when: (v) => v.hn === 0, hint: "For example prostate enlargement, abdominal or pelvic cancer, neurogenic bladder, one working kidney, or earlier pelvic surgery" }),
      yes("chf", "Heart failure", 0, { no: 1, when: (v) => v.hn === 0 }),
      yes("aki", "Sepsis, prerenal injury, pressor use or low blood pressure", 0, { no: 1, when: (v) => v.hn === 0 }),
      yes("exposure", "Kidney-harming drug before the injury", 0, { no: 1, when: (v) => v.hn === 0, hint: "Aspirin above 81 mg a day, a diuretic, an ACE inhibitor or intravenous vancomycin" }),
    ],
    compute: ({ hn, race, uti, obs, chf, aki, exposure }) => {
      if (hn === 1) return { value: "High-risk group", tone: "alarm", verdict: "Earlier hydronephrosis puts the patient in the high-risk group", detail: "Obtain a renal ultrasound." };
      const score = race + uti + obs + chf + aki + exposure;
      const { tone, verdict, detail } = bandFor(score, LICURSE_BANDS);
      return { value: score, unit: "points", tone, verdict, detail };
    },
    guide: {
      use: "Use it in hospitalised adults with new or worsening AKI to decide whether screening ultrasound for obstruction is worthwhile.",
      method: [
        "Earlier hydronephrosis: high-risk group, no score needed.",
        "Otherwise add 1 point each for non-Black race, recurrent UTI and a possible obstructing diagnosis.",
        "Add 1 point each when heart failure, sepsis or low blood pressure, and kidney-harming drugs are absent.",
        "Score 2 or less low, 3 medium, above 3 high.",
      ],
      cautions: [
        "Made and checked in hospital adults with AKI only. Pregnancy, transplant and known hydronephrosis were excluded.",
        "Best at ruling obstruction out. Its race item improved fit in the derivation group but may not hold elsewhere, so use it with care.",
        "The medium group had a lower intervention rate than the low group in the validation study, so take that figure as uncertain.",
      ],
    },
    references: [
      { text: "Licurse A, Kim MC, Dziura J, et al. Arch Intern Med. 2010;170(21):1900-1907.", url: "https://jamanetwork.com/journals/jamainternalmedicine/fullarticle/226252" },
      { text: "Ip IK, Silveira PC, Alper EC, Benson CB, Khorasani R. J Hosp Med. 2016;11(11):763-767.", url: "https://onlinelibrary.wiley.com/doi/pdf/10.1002/jhm.2598" },
    ],
  },
  {
    slug: "mdrd-egfr",
    name: "MDRD eGFR (4-variable)",
    description: "Estimated GFR from creatinine, age and sex with the MDRD study equation, for adults with stable chronic kidney disease.",
    category: "nephrology",
    alsoIn: ["physiology", "medicine", "pharmacology"],
    keywords: ["mdrd", "egfr", "glomerular filtration rate", "ckd", "creatinine"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Female", 1], ["Male", 0]]),
      num("age", "Age", "years", 18, 120),
      num("creatinine", "Serum creatinine", "creatinine", 0.1, 30),
      pick("black_race", "Black race", [["No", 2], ["Yes", 1]], { optional: true, hint: "Optional" }),
    ],
    compute: ({ sex, age, creatinine, black_race }) =>
      gfrOutcome(175 * creatinine ** -1.154 * age ** -0.203 * (black_race === 1 ? 1.212 : 1) * (sex === 1 ? 0.742 : 1)),
    guide: {
      use: "Use it to estimate kidney function in adults with stable chronic kidney disease. CKD-EPI is now preferred for most purposes.",
      method: ["eGFR = 175 × creatinine^−1.154 × age^−0.203 × 0.742 if female × 1.212 if Black", "Creatinine in mg/dL"],
      cautions: [
        "Not for acute kidney injury. It tends to underestimate measured GFR, especially above 60.",
        "Uses the 175 constant, which suits IDMS-standardised creatinine assays.",
        "Race is optional here. Leave it blank if you prefer not to use it.",
      ],
    },
    references: [
      { text: "Levey AS, Bosch JP, Lewis JB, Greene T, Rogers N, Roth D. Ann Intern Med. 1999;130(6):461-470.", url: "https://www.ncbi.nlm.nih.gov/pubmed/10075613" },
      { text: "Levey AS, Coresh J, Greene T, et al. Ann Intern Med. 2006;145(4):247-254.", url: "https://pubmed.ncbi.nlm.nih.gov/16908915/" },
    ],
  },
  {
    slug: "modified-sgarbossa-criteria",
    name: "Modified Sgarbossa Criteria for MI in LBBB",
    description: "Smith-modified ECG rule for acute myocardial infarction in a patient with left bundle branch block or a paced rhythm.",
    category: "cardiology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["sgarbossa", "modified sgarbossa", "lbbb", "stemi", "ecg", "smith"],
    kind: "criteria",
    fields: [
      yes("concordant_st_elevation", "Concordant ST elevation of at least 1 mm", 1, { initial: undefined, hint: "In any lead with a mainly upright QRS" }),
      yes("concordant_st_depression", "Concordant ST depression of at least 1 mm in V1 to V3", 1, { initial: undefined }),
      yes("discordant_st_elevation", "Large discordant ST elevation compared with the S wave", 1, {
        initial: undefined,
        hint: "At least 1 mm of ST elevation at the J point that is also 25% or more of the preceding S wave. A ratio of 0.20 is nearly as specific.",
      }),
    ],
    compute: ({ concordant_st_elevation, concordant_st_depression, discordant_st_elevation }) =>
      concordant_st_elevation + concordant_st_depression + discordant_st_elevation > 0
        ? { value: "Positive", tone: "alarm", verdict: "Criteria met: acute MI is likely", detail: "About 80% sensitive and 99% specific. Consider immediate reperfusion with cardiology." }
        : { value: "Negative", tone: "caution", verdict: "No criterion met: MI is not excluded", detail: "If suspicion remains, repeat the ECG, check serial troponin and consider echocardiography." },
    guide: {
      use: "Use it for suspected MI when left bundle branch block or ventricular pacing hides the usual ST changes.",
      method: ["The rule is positive if any one of the three findings is present."],
      cautions: [
        "A negative result does not exclude infarction. Pair it with serial ECGs, troponin and the clinical picture.",
        "Replaces the fixed 5 mm discordance threshold of the 1996 rule with the ST to S ratio.",
        "Measure the ST elevation at the J point against the start of the QRS.",
      ],
    },
    references: [
      { text: "Smith SW, Dodd KW, Henry TD, Dvorak DM, Pearce LA. Ann Emerg Med. 2012;60(6):766-776.", url: "https://www.ncbi.nlm.nih.gov/pubmed/22939607" },
      { text: "Sgarbossa EB, Pinski SL, Barbagelata A, et al. N Engl J Med. 1996;334(8):481-487.", url: "https://www.ncbi.nlm.nih.gov/pubmed/8559200" },
    ],
  },
  {
    slug: "renal-nephrometry-score",
    name: "R.E.N.A.L. Nephrometry Score",
    description: "Scores the anatomical complexity of a renal mass on CT or MRI, for surgical planning and standard reporting.",
    category: "surgery",
    alsoIn: ["nephrology", "oncology", "radiology", "anatomy"],
    keywords: ["renal nephrometry", "renal mass", "partial nephrectomy", "kidney tumour", "kidney tumor", "renal cell carcinoma"],
    kind: "criteria",
    fields: [
      pick("radius", "Largest diameter (R)", [["4 cm or less", 1], ["Over 4 cm and under 7 cm", 2], ["7 cm or more", 3]], { hint: "In any single plane on CT or MRI" }),
      pick("exo", "Exophytic or endophytic (E)", [["50% or more exophytic", 1], ["Less than 50% exophytic", 2], ["Entirely endophytic", 3]]),
      pick("nearness", "Nearness to the collecting system or sinus (N)", [["7 mm or more", 1], ["Over 4 mm and under 7 mm", 2], ["4 mm or less", 3]], { hint: "Shortest distance" }),
      pick("ant", "Anterior or posterior (A)", [["Anterior", 0], ["Posterior", 1], ["Neither", 2]], { hint: "Relative to the coronal plane through the hilar vessels" }),
      pick("loc", "Position against the polar lines (L)", [
        ["Entirely above or below the polar lines", 1],
        ["Crosses a polar line", 2],
        ["More than half the mass across a polar line", 3],
        ["Crosses the axial midline of the kidney", 4],
        ["Entirely between the polar lines", 5],
      ]),
      yes("hilum", "Mass touches the renal artery or vein (hilar)"),
    ],
    compute: ({ radius, exo, nearness, ant, loc, hilum }) => {
      const total = radius + exo + nearness + RENAL_LOCATION_POINTS[loc - 1];
      const { tone, verdict, detail } = bandFor(total, RENAL_BANDS);
      const suffix = `${RENAL_SUFFIX[ant]}${hilum === 1 ? "H" : ""}`;
      return { value: `${total}${suffix}`, tone, verdict, detail, rows: [["Score", `${total} points`], ["Suffix", suffix]] };
    },
    guide: {
      use: "Use it to describe a renal mass the same way every time and to help choose between partial and radical surgery.",
      method: [
        "R, E and N each score 1 to 3.",
        "L scores 1 for a mass fully above or below the polar lines, 2 if it crosses one, 3 if over half crosses, or it lies between the lines, or it crosses the axial midline.",
        "Add the four. Write A, P or X after the number, and H if the mass is hilar.",
        "4 to 6 low, 7 to 9 intermediate, 10 to 12 high.",
      ],
      cautions: [
        "It describes anatomy only and does not dictate treatment. View the images yourself before surgery.",
        "Assess coronal and sagittal views as well as axial ones. Use CT or MRI, not ultrasound.",
        "The complication figures come from a single series.",
      ],
    },
    references: [
      { text: "Kutikov A, Uzzo RG. J Urol. 2009;182(3):844-853.", url: "https://www.ncbi.nlm.nih.gov/pubmed/19616235" },
      { text: "Simhan J, Smaldone MC, Tsai KJ, et al. Eur Urol. 2011;60(4):724-730.", url: "https://pubmed.ncbi.nlm.nih.gov/21621910/" },
      { text: "Canter D, Kutikov A, Manley B, et al. Urology. 2011;78(5):1089-1094.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3477543/" },
    ],
  },
  {
    slug: "schwartz-egfr",
    name: "Revised (Bedside) Schwartz eGFR for Children",
    description: "Estimated GFR for infants, children and adolescents from height and serum creatinine.",
    category: "nephrology",
    alsoIn: ["pediatrics", "physiology", "pharmacology"],
    keywords: ["schwartz", "bedside schwartz", "pediatric gfr", "paediatric", "children", "egfr"],
    kind: "equation",
    fields: [num("ht", "Height", "height", 30, 220), num("cr", "Serum creatinine", "creatinine", 0.1, 20)],
    compute: ({ ht, cr }) => gfrOutcome((0.413 * ht) / cr),
    guide: {
      use: "Use it to estimate GFR in children with or without chronic kidney disease.",
      method: ["eGFR = 0.413 × height in cm ÷ creatinine in mg/dL", "Staging uses the adult KDIGO bands."],
      cautions: [
        "Not for acute kidney injury, where creatinine has not reached a steady state.",
        "The constant 0.413 suits enzymatic creatinine assays.",
        "Newborns carry maternal creatinine for several days, and normal GFR rises through the first years, so read staging with age in mind.",
      ],
    },
    references: [
      { text: "Schwartz GJ, Muñoz A, Schneider MF, et al. J Am Soc Nephrol. 2009;20(3):629-637.", url: "https://www.ncbi.nlm.nih.gov/pubmed/19158356" },
      { text: "Staples A, LeBlond R, Watkins S, Wong C, Brandt J. Pediatr Nephrol. 2010;25(11):2321-2326.", url: "https://www.ncbi.nlm.nih.gov/pubmed/20652327" },
    ],
  },
  {
    slug: "rifle-criteria",
    name: "RIFLE Criteria for Acute Kidney Injury",
    description: "Classifies acute kidney injury as Risk, Injury, Failure, Loss or End-stage from creatinine, GFR and urine output.",
    category: "nephrology",
    alsoIn: ["critical-care", "medicine", "physiology"],
    keywords: ["rifle", "acute kidney injury", "aki", "adqi", "renal failure classification"],
    kind: "criteria",
    fields: [
      yes("esrd", "Dialysis for more than 3 months (end-stage disease)", 1, { hint: "Kidney replacement therapy beyond 3 months" }),
      yes("arf", "Persistent kidney failure on replacement therapy for over 4 weeks", 1, { when: (v) => v.esrd === 0 }),
      pick("cr", "Serum creatinine", [
        ["Not changed enough", 0],
        ["1.5 to 2 times baseline", 1],
        ["More than 2 and up to 3 times baseline", 2],
        ["More than 3 times baseline, or 4 mg/dL (350 µmol/L) and above after a sudden rise of 0.5 mg/dL (44 µmol/L) or more", 3],
      ], { when: (v) => v.esrd === 0 && v.arf === 0 }),
      pick("gfr", "GFR", [["Not changed enough", 0], ["Fall of more than 25%", 1], ["Fall of more than 50%", 2], ["Fall of more than 75%", 3]], { when: (v) => v.esrd === 0 && v.arf === 0 }),
      pick("uo", "Urine output", [
        ["Not low enough", 0],
        ["Under 0.5 mL/kg/h for 6 hours", 1],
        ["Under 0.5 mL/kg/h for 12 hours", 2],
        ["Under 0.3 mL/kg/h for 24 hours, or no urine for 12 hours", 3],
      ], { when: (v) => v.esrd === 0 && v.arf === 0 }),
    ],
    compute: ({ esrd, arf, cr, gfr, uo }) => {
      if (esrd === 1) return { value: "E", tone: "alarm", verdict: "End-stage kidney disease (E)", detail: "Dialysis for more than 3 months." };
      if (arf === 1) return { value: "L", tone: "alarm", verdict: "Loss of kidney function (L)", detail: "Replacement therapy needed for more than 4 weeks." };
      const grade = Math.max(cr, gfr, uo);
      if (grade === 0) return { value: "None", tone: "ok", verdict: "No RIFLE class reached" };
      const letter = RIFLE_NAMES[grade];
      const oliguric = grade === 3 && uo === 3;
      return {
        value: oliguric ? "F (FO)" : letter.slice(-2, -1),
        tone: RIFLE_TONES[grade],
        verdict: oliguric ? "Failure (F), with oliguria (FO)" : letter,
        detail: "The class is the worst of the three criteria. AKI can be present with a normal creatinine if GFR or urine output is clearly worse.",
      };
    },
    guide: {
      use: "Use it to grade the severity of acute kidney injury, and to follow the outcome through Loss and End-stage disease.",
      method: [
        "Risk: creatinine 1.5 to 2 times baseline, GFR fall over 25%, or urine output under 0.5 mL/kg/h for 6 hours.",
        "Injury: creatinine over 2 to 3 times, GFR fall over 50%, or under 0.5 mL/kg/h for 12 hours.",
        "Failure: creatinine over 3 times, or 4 mg/dL after a sudden rise of 0.5 or more, GFR fall over 75%, or under 0.3 mL/kg/h for 24 hours or anuria for 12 hours.",
        "Loss: replacement therapy over 4 weeks. End-stage: over 3 months.",
      ],
      cautions: [
        "It needs a baseline creatinine, which is often unknown.",
        "GFR criteria assume the MDRD equation, which is not valid in acute kidney injury.",
        "Failure with oliguria is written FO.",
      ],
    },
    references: [
      { text: "Bellomo R, Ronco C, Kellum JA, Mehta RL, Palevsky P. Crit Care. 2004;8(4):R204-R212.", url: "https://ccforum.biomedcentral.com/articles/10.1186/cc2872" },
      { text: "Van Biesen W, Vanholder R, Lameire N. Clin J Am Soc Nephrol. 2006;1(6):1314-1319.", url: "https://cjasn.asnjournals.org/content/1/6/1314.full" },
    ],
  },
  {
    slug: "sampson-ldl",
    name: "Sampson-NIH LDL Cholesterol (original and modified)",
    description: "Estimates LDL cholesterol with the Sampson-NIH equations, which hold up at low LDL and with raised triglycerides.",
    category: "cardiology",
    alsoIn: ["biochemistry", "endocrinology", "medicine"],
    keywords: ["sampson", "nih equation", "ldl-c", "hypertriglyceridemia", "lipid profile", "non-fasting"],
    kind: "equation",
    fields: [num("tc", "Total cholesterol", "cholesterol", 50, 1000), num("hdl", "HDL cholesterol", "cholesterol", 5, 200), num("tg", "Triglycerides", "triglycerides", 10, 5000)],
    compute: ({ tc, hdl, tg }) => {
      const nonHdl = tc - hdl;
      if (nonHdl <= 0) return { value: "Check values", tone: "caution", verdict: "HDL cholesterol cannot be as high as total cholesterol", detail: "Recheck what was typed." };
      if (tg > 1000) return { value: "Not reliable", tone: "caution", verdict: "Triglycerides above 1000 mg/dL: neither equation is validated", detail: "Measure LDL directly." };
      const original = tc / 0.948 - hdl / 0.971 - (tg / 8.56 + (tg * nonHdl) / 2140 - tg ** 2 / 16100) - 9.44;
      const modified = nonHdl - tg / 8.37 - (tg * nonHdl) / 2640 + tg ** 2 / 17400;
      const useOriginal = tg <= 800;
      const headline = round(useOriginal ? original : modified, 0);
      if (headline < 0) return { value: "Check values", tone: "caution", verdict: "The result would be negative", detail: "Recheck the values, or measure LDL directly." };
      const { tone, verdict, detail } = bandFor(headline, LDL_BANDS);
      const rows: [string, string][] = useOriginal
        ? [["Modified Sampson", `${round(modified, 0)} mg/dL`], ["Non-HDL cholesterol", `${round(nonHdl, 0)} mg/dL`]]
        : [["Original Sampson", "Not validated above 800 mg/dL"], ["Non-HDL cholesterol", `${round(nonHdl, 0)} mg/dL`]];
      return { value: headline, unit: "mg/dL", tone, verdict: `${verdict} (${useOriginal ? "original" : "modified"} equation)`, detail, rows };
    },
    guide: {
      use: "Use it for an estimated LDL when direct measurement is not available, especially with raised triglycerides or a low LDL target.",
      method: [
        "Original: take TC over 0.948, subtract HDL-C over 0.971, subtract a triglyceride term, then subtract 9.44.",
        "The triglyceride term is TG over 8.56, plus TG times non-HDL-C over 2140, minus TG squared over 16100.",
        "Modified: start from non-HDL-C, subtract TG over 8.37, subtract TG times non-HDL-C over 2640, then add TG squared over 17400.",
        "Non-HDL-C = TC − HDL-C. All values in mg/dL. Original shown to TG 800, modified to TG 1000.",
      ],
      cautions: [
        "Patients with type III hyperlipoproteinaemia were left out of the original study. Accuracy falls at very high triglycerides.",
        "The modified equation (2025) has had little independent validation, and may be less accurate above LDL 300 mg/dL.",
        "Category bands follow ATP III. The modified formula was taken from a published calculator and could not be re-checked against the paper in this build.",
      ],
    },
    references: [
      { text: "Sampson M, Ling C, Sun Q, et al. JAMA Cardiol. 2020;5(5):540-548.", url: "https://pubmed.ncbi.nlm.nih.gov/32101259/" },
      { text: "Sampson M, Zubiran R, Wolska A, et al. Clin Chem. 2025;71(11):1125-1137.", url: "https://pubmed.ncbi.nlm.nih.gov/40629956/" },
      { text: "Ertürk Zararsız G, Bolat S, Cephe A, et al. PLoS One. 2022;17(5):e0263860.", url: "https://pubmed.ncbi.nlm.nih.gov/35559957/" },
    ],
  },
  {
    slug: "serum-osmolality",
    name: "Calculated Serum Osmolality and Osmolar Gap",
    description: "Expected serum osmolality from sodium, urea and glucose, and the gap to a measured value, to look for unmeasured solutes.",
    category: "nephrology",
    alsoIn: ["biochemistry", "physiology", "forensic-medicine", "critical-care"],
    keywords: ["osmolality", "osmolarity", "osmolar gap", "toxic alcohol", "ethylene glycol", "methanol"],
    kind: "equation",
    fields: [
      num("sodium", "Sodium", "electrolyte", 90, 200),
      num("bun", "Blood urea nitrogen", "bun", 1, 300),
      num("glucose", "Glucose", "glucose", 20, 2500),
      num("ethanol", "Serum ethanol (mg/dL)", "none", 0, 1000, { optional: true, hint: "Optional. Adds the ethanol contribution." }),
      num("measured_serum", "Measured serum osmolality", "osmolality", 150, 800, { optional: true, hint: "Optional. Gives the osmolar gap." }),
    ],
    compute: ({ sodium, bun, glucose, ethanol = 0, measured_serum }) => {
      const basis = 2 * sodium + bun / 2.8 + glucose / 18;
      const traditional = basis + ethanol / 4.6;
      const purssell = basis + ethanol / 3.7;
      const rows: [string, string][] = [["Traditional equation", `${round(traditional, 0)} mOsm/kg`], ["Purssell equation", `${round(purssell, 0)} mOsm/kg`]];
      if (measured_serum === undefined) return { value: round(traditional, 0), unit: "mOsm/kg", tone: "info", verdict: "Calculated osmolality. Add a measured value to see the gap.", rows };
      const gap = round(measured_serum - purssell, 0);
      return gap > 10
        ? { value: gap, unit: "mOsm/kg", tone: "elevated", verdict: "Raised osmolar gap (above 10)", detail: "Think of toxic alcohols, mannitol, and propylene glycol from lorazepam infusions. Isopropanol raises the gap without acidosis.", rows }
        : { value: gap, unit: "mOsm/kg", tone: "ok", verdict: "Osmolar gap not raised (10 or less)", rows };
    },
    guide: {
      use: "Use it to look for unmeasured osmotically active substances, such as toxic alcohols, when a measured osmolality is available.",
      method: [
        "Calculated = 2 × Na + BUN ÷ 2.8 + glucose ÷ 18, plus ethanol ÷ 4.6 (traditional) or ethanol ÷ 3.7 (Purssell)",
        "Osmolar gap = measured − calculated, using the Purssell version",
        "A gap above 10 is raised.",
      ],
      cautions: [
        "At extreme glucose, as in hyperosmolar states, the gap can mislead.",
        "Osmolality is what the laboratory measures. Osmolarity is calculated, and the two numbers are close in plasma.",
        "Glucose and BUN in mg/dL, ethanol in mg/dL.",
      ],
    },
    references: [
      { text: "Purssell RA, Pudek M, Brubacher J, Abu-Laban RB. Ann Emerg Med. 2001;38(6):653-659.", url: "https://www.sciencedirect.com/science/article/pii/S0196064401166667" },
      { text: "Siervo M, Bunn D, Prado CM, Hooper L. Am J Clin Nutr. 2014;100(3):867-876.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4135495/" },
    ],
  },
  {
    slug: "sgarbossa-criteria",
    name: "Sgarbossa Criteria for MI in LBBB",
    description: "Scored ECG rule for acute myocardial infarction in a patient with left bundle branch block.",
    category: "cardiology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["sgarbossa", "lbbb", "myocardial infarction", "ecg", "stemi equivalent"],
    kind: "score",
    fields: [
      yes("concordant_st_elevation", "Concordant ST elevation of at least 1 mm", 5, { initial: undefined, hint: "In leads with an upright QRS" }),
      yes("concordant_st_depression", "Concordant ST depression of at least 1 mm in V1 to V3", 3, { initial: undefined }),
      yes("discordant_st_elevation", "Large discordant ST shift compared with the S or R wave", 2, {
        initial: undefined,
        hint: "In leads with a negative QRS: at least 1 mm and 25% or more of the preceding S wave (the 1996 paper used a fixed 5 mm)",
      }),
    ],
    bands: SGARBOSSA_BANDS,
    guide: {
      use: "Use it when left bundle branch block makes a suspected MI hard to read on the ECG.",
      method: ["Concordant ST elevation 5 points, concordant ST depression in V1 to V3 3 points, excessive discordant ST elevation 2 points.", "A total of 3 or more is specific for infarction."],
      cautions: [
        "Not sensitive: a low score does not rule out MI. Specificity at 3 or more is about 90%, sensitivity about 36%.",
        "Smith's ST to S ratio replaces the original fixed 5 mm discordance, as the modified rule does.",
        "Always read with the symptoms, serial ECGs and troponin.",
      ],
    },
    references: [
      { text: "Sgarbossa EB, Pinski SL, Barbagelata A, et al. N Engl J Med. 1996;334(8):481-487.", url: "https://www.ncbi.nlm.nih.gov/pubmed/8559200" },
      { text: "Smith SW, Dodd KW, Henry TD, Dvorak DM, Pearce LA. Ann Emerg Med. 2012;60(6):766-776.", url: "https://www.ncbi.nlm.nih.gov/pubmed/22939607" },
    ],
  },
  {
    slug: "corrected-sodium-hyperglycemia",
    name: "Corrected Sodium for Hyperglycaemia",
    description: "Sodium corrected for a high glucose, with the Katz and Hillier correction factors.",
    category: "nephrology",
    alsoIn: ["endocrinology", "biochemistry", "critical-care", "medicine"],
    keywords: ["corrected sodium", "hyperglycemia", "hyperglycaemia", "pseudohyponatremia", "katz", "hillier"],
    kind: "equation",
    fields: [num("sodium", "Measured sodium", "electrolyte", 90, 200), num("glucose", "Glucose", "glucose", 20, 2500)],
    compute: ({ sodium, glucose }) => {
      if (glucose <= 100) return { value: round(sodium, 1), unit: "mmol/L", tone: "info", verdict: "Glucose is not above 100 mg/dL, so no correction is made" };
      const katz = round(sodium + 0.016 * (glucose - 100), 1);
      const hillier = round(sodium + 0.024 * (glucose - 100), 1);
      const rows: [string, string][] = [["Hillier factor (2.4 per 100)", `${hillier} mmol/L`]];
      const detail = "Act on the corrected value, treat the cause of the high glucose, and recheck sodium as fluids and insulin shift it.";
      if (katz < 135) return { value: katz, unit: "mmol/L", tone: "caution", verdict: "Still low after Katz correction", detail, rows };
      if (katz > 145) return { value: katz, unit: "mmol/L", tone: "caution", verdict: "High after Katz correction", detail, rows };
      return { value: katz, unit: "mmol/L", tone: "ok", verdict: "In the usual range after Katz correction", detail, rows };
    },
    guide: {
      use: "Use it when glucose is high and sodium looks low, to see what the sodium would be at a normal glucose.",
      method: ["Katz: corrected Na = Na + 0.016 × (glucose − 100)", "Hillier: corrected Na = Na + 0.024 × (glucose − 100)", "Glucose in mg/dL. The headline figure uses Katz."],
      cautions: [
        "The 1.6 factor was challenged in 1999, and 2.4 is sometimes used, especially at very high glucose. Both are shown.",
        "Check osmolality to exclude pseudohyponatraemia from a measured osmolar gap.",
        "A corrected sodium that is still low may be true hyponatraemia, which carries worse outcomes.",
      ],
    },
    references: [
      { text: "Katz MA. N Engl J Med. 1973;289(16):843-844.", url: "https://www.ncbi.nlm.nih.gov/pubmed/4763428" },
      { text: "Hillier TA, Abbott RD, Barrett EJ. Am J Med. 1999;106(4):399-403.", url: "https://www.ncbi.nlm.nih.gov/pubmed/10225241" },
    ],
  },
];

export default calcs;
