/** Anticoagulation and clotting calculators, part b: pulmonary embolism rules, stroke and bleeding scores, FH and ESUS criteria. */
import { banded, num, pick, round, sum, yes } from "../kit";
import type { Calc } from "../types";

const AGE_TO_D_DIMER_UG_PER_ML = 0.01;

// ATRIA stroke score: age points with an earlier stroke, keyed by the option value (its points without a stroke).
const ATRIA_AGE_WITH_STROKE: Record<number, number> = { 0: 8, 3: 7, 5: 7, 6: 9 };

// CRUSADE: [upper limit of the band, points], tested in order. The last limit is Infinity.
const CRUSADE_HEMATOCRIT: readonly (readonly [number, number])[] = [[31, 9], [34, 7], [37, 3], [40, 2], [Infinity, 0]];
const CRUSADE_CLEARANCE: readonly (readonly [number, number])[] = [[15, 39], [30, 35], [60, 28], [90, 17], [120, 7], [Infinity, 0]];
const CRUSADE_HEART_RATE: readonly (readonly [number, number])[] = [[70, 0], [80, 1], [90, 3], [100, 6], [110, 8], [120, 10], [Infinity, 11]];
const CRUSADE_SYSTOLIC: readonly (readonly [number, number])[] = [[90, 10], [100, 8], [120, 5], [180, 1], [200, 3], [Infinity, 5]];

/** Points for the first band whose limit is not passed. Hematocrit bands are "below" limits (31 to 33.9), the rest are "up to". */
function lookup(table: readonly (readonly [number, number])[], value: number, inclusive: boolean): number {
  const row = table.find(([limit]) => (inclusive ? value <= limit : value < limit));
  return row ? row[1] : 0;
}

const FOUR_PEPS_IDS = ["sex", "resp", "bpm", "chest", "estrogen", "vte", "sync", "imm", "pulse", "calf", "pediag"] as const;

const FORREST = {
  1: { value: "Class Ia", tone: "alarm", verdict: "Active spurting bleed", detail: "About 55% rebleed and 11% die. Endoscopic treatment is needed." },
  11: { value: "Class Ib", tone: "alarm", verdict: "Active oozing bleed", detail: "About 55% rebleed and 11% die. Endoscopic treatment is needed." },
  2: { value: "Class IIa", tone: "elevated", verdict: "Non-bleeding visible vessel", detail: "About 43% rebleed and 11% die without treatment. Endoscopic treatment is advised." },
  22: { value: "Class IIb", tone: "elevated", verdict: "Adherent clot", detail: "About 22% rebleed and 7% die without treatment. Washing off the clot to treat what lies beneath is reasonable." },
  222: { value: "Class IIc", tone: "caution", verdict: "Flat pigmented spot", detail: "About 10% rebleed and 3% die. Endoscopic treatment is not usually needed." },
  3: { value: "Class III", tone: "ok", verdict: "Clean ulcer base", detail: "About 5% rebleed and 2% die. Endoscopic treatment is not needed." },
} as const;

const calcs: Calc[] = [
  {
    slug: "4peps-score",
    name: "4PEPS Four-Level Pulmonary Embolism Probability Score",
    description: "Sorts suspected pulmonary embolism into four probability levels and sets the D-dimer threshold for each.",
    category: "pulmonology",
    alsoIn: ["critical-care", "cardiology", "medicine"],
    keywords: ["4peps", "pulmonary embolism", "pretest probability", "d-dimer", "pe rule out"],
    kind: "score",
    fields: [
      num("age", "Age", "years", 18, 120),
      pick("sex", "Sex", [["Female", 0], ["Male", 2]]),
      yes("resp", "Chronic respiratory disease", -1),
      yes("bpm", "Heart rate below 80", -1),
      yes("chest", "Chest pain together with sudden breathlessness", 1),
      yes("estrogen", "Taking oestrogen now", 2),
      yes("vte", "Earlier venous thromboembolism", 2),
      yes("sync", "Syncope", 2),
      yes("imm", "Immobility in the last 4 weeks", 2, { hint: "Surgery, a leg cast, or more than 3 days in bed with an acute illness" }),
      yes("pulse", "Oxygen saturation below 95%", 3),
      yes("calf", "Calf pain or swelling of one leg", 3),
      yes("pediag", "Pulmonary embolism is the most likely diagnosis", 5),
    ],
    compute: ({ age, ...others }) => {
      const agePoints = age < 50 ? -2 : age < 65 ? -1 : 0;
      const score = agePoints + sum(others, FOUR_PEPS_IDS);
      const ageDDimer = round(age * AGE_TO_D_DIMER_UG_PER_ML, 2).toFixed(2);
      const rows: [string, string][] = [["Points from age", String(agePoints)]];
      if (score < 0) return { value: score, unit: "points", tone: "ok", verdict: "Very low probability (under 2%)", detail: "Pulmonary embolism can be ruled out without a D-dimer.", rows };
      if (score <= 5) return { value: score, unit: "points", tone: "caution", verdict: "Low probability (2 to 20%)", detail: "Rule out if D-dimer is below 1.0 µg/mL. Otherwise image.", rows };
      if (score <= 12) return { value: score, unit: "points", tone: "elevated", verdict: "Moderate probability (20 to 65%)", detail: `Rule out if D-dimer is below 0.5 µg/mL or below age × 0.01 (${ageDDimer} µg/mL). Otherwise image.`, rows };
      return { value: score, unit: "points", tone: "alarm", verdict: "High probability (over 65%)", detail: "Pulmonary embolism cannot be ruled out without imaging.", rows };
    },
    guide: {
      use: "Use it in the emergency department when pulmonary embolism is suspected, to decide whether a D-dimer or imaging is needed.",
      method: ["Age under 50 is -2 points, 50 to 64 is -1, 65 or over is 0.", "Add the points for each finding, then read the level: below 0, 0 to 5, 6 to 12, 13 or more."],
      cautions: [
        "All checks so far are retrospective. No outcome trial has used it and major guidelines do not yet endorse it.",
        "Not for active cancer, pregnancy, children, acute COPD flare or critically ill inpatients.",
        "The item 'most likely diagnosis' is a judgement, so scores differ between clinicians.",
      ],
    },
    references: [
      { text: "Roy PM, Friou E, Germeau B, et al. JAMA Cardiol. 2021;6(6):669-677." },
      { text: "Stals MAM, Beenen LFM, Coppens M, et al. Thromb Res. 2023;231:65-75.", url: "https://pubmed.ncbi.nlm.nih.gov/37816274/" },
    ],
  },
  {
    slug: "age-adjusted-d-dimer",
    name: "Age-Adjusted D-dimer Cutoff",
    description: "Raises the D-dimer cutoff with age to rule out venous thromboembolism in patients aged 50 and over.",
    category: "hematology",
    alsoIn: ["pulmonology", "medicine", "biochemistry"],
    keywords: ["age-adjusted d-dimer", "d-dimer", "pulmonary embolism", "dvt", "venous thromboembolism"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 50, 120, { hint: "For patients 50 or older" }),
      num("lab", "D-dimer result from the lab", "ngPerMl", 0, 100000, { optional: true, hint: "Optional. In µg/mL multiply by 1000 to get ng/mL. mg/L equals µg/mL." }),
      pick("type", "D-dimer unit type", [["FEU (usual cutoff about 500 µg/L)", 0], ["DDU (usual cutoff about 230 to 250 µg/L)", 1]], { when: (v) => v.lab !== undefined, hint: "Check the lab report." }),
    ],
    compute: ({ age, lab, type }) => {
      const feu = round(age * 10);
      const ddu = round(age * 5);
      const rows: [string, string][] = [["Cutoff, FEU assay", `${feu} µg/L`], ["Cutoff, DDU assay", `${ddu} µg/L`]];
      if (lab === undefined) return { value: feu, unit: "µg/L (FEU)", tone: "info", verdict: "Compare the lab result with the cutoff for its unit type", detail: "Enter the lab value to see the comparison.", rows };
      const cutoff = type === 1 ? ddu : feu;
      const shown = { value: cutoff, unit: type === 1 ? "µg/L (DDU)" : "µg/L (FEU)", rows: [...rows, ["Lab result", `${round(lab, 1)} µg/L`]] as [string, string][] };
      return lab < cutoff
        ? { ...shown, tone: "ok", verdict: "Below the age-adjusted cutoff: VTE unlikely", detail: "In a patient with low or intermediate pretest probability, no imaging is needed." }
        : { ...shown, tone: "alarm", verdict: "At or above the cutoff: VTE possible", detail: "Go on to confirmatory imaging such as CT angiography or V/Q scan." };
    },
    guide: {
      use: "Use it for outpatients aged 50 or more with low or intermediate probability of pulmonary embolism, when a D-dimer is above the standard cutoff.",
      method: ["FEU assays: cutoff = age × 10 µg/L.", "DDU assays: cutoff = age × 5 µg/L.", "µg/L is the same as ng/mL."],
      cautions: [
        "Not for patients at high risk, who go to imaging whatever the D-dimer shows.",
        "Labs report in different units and unit types. Confirm yours before comparing.",
      ],
    },
    references: [
      { text: "Douma RA, Le Gal G, Sohne M, et al. BMJ. 2010;340:c1475.", url: "https://pubmed.ncbi.nlm.nih.gov/20354012/" },
      { text: "Schouten HJ, Geersing GJ, Koek HL, et al. BMJ. 2013;346:f2492." },
      { text: "Righini M, Van Es J, Den Exter PL, et al. JAMA. 2014;311(11):1117-1124." },
    ],
  },
  {
    slug: "altitude-adjusted-perc-rule",
    name: "Altitude-Adjusted PERC Rule",
    description: "Rules out pulmonary embolism in low-risk patients with no PERC criteria, using a lower oxygen cutoff at altitude.",
    category: "pulmonology",
    alsoIn: ["critical-care", "medicine", "cardiology"],
    keywords: ["perc", "altitude", "pulmonary embolism", "rule out", "oxygen saturation"],
    kind: "criteria",
    fields: [
      yes("altitude", "Lives or presents above 4000 ft (1220 m)", 1, { initial: undefined }),
      yes("lowo2", "Oxygen saturation on room air below 95%", 1, { initial: undefined, when: (v) => v.altitude === 0 }),
      yes("higho2", "Oxygen saturation on room air below 90%", 1, { initial: undefined, when: (v) => v.altitude === 1 }),
      yes("age", "Age 50 or older", 1, { initial: undefined }),
      yes("hr", "Heart rate 100 or more", 1, { initial: undefined }),
      yes("leg_swelling", "Swelling of one leg", 1, { initial: undefined }),
      yes("hemoptysis", "Haemoptysis", 1, { initial: undefined }),
      yes("trauma", "Surgery or trauma needing general anaesthesia in the last 4 weeks", 1, { initial: undefined }),
      yes("dvt_pe_history", "Earlier DVT or pulmonary embolism", 1, { initial: undefined }),
      yes("estrogen", "Hormone use", 1, { initial: undefined, hint: "Oral contraceptive, hormone replacement or other oestrogen" }),
    ],
    compute: (values) => {
      const positive = Object.entries(values).some(([id, answer]) => id !== "altitude" && answer === 1);
      return positive
        ? { value: "PERC positive", tone: "alarm", verdict: "Pulmonary embolism is not ruled out", detail: "Go on to D-dimer or imaging, as the pretest probability suggests." }
        : { value: "PERC negative", tone: "ok", verdict: "Pulmonary embolism can be ruled out without testing", detail: "Only if clinical probability is truly low, under about 15%." };
    },
    guide: {
      use: "Use it for patients with chest pain or breathlessness whose clinical chance of pulmonary embolism is already low and who are at high altitude.",
      method: ["Any one criterion present means PERC positive.", "The oxygen cutoff is below 95% at low altitude and below 90% above 4000 ft."],
      cautions: [
        "Only for low-risk patients. An inexperienced clinician can under-rate the risk.",
        "At low altitude use the standard PERC rule.",
      ],
    },
    references: [
      { text: "Wolf SJ, McCubbin TR, Nordenholz KE, et al. Am J Emerg Med. 2008;26(2):181-185.", url: "https://pubmed.ncbi.nlm.nih.gov/18272098/" },
      { text: "Madsen T, Jedick R, Teeples T, et al. Am J Emerg Med. 2019;37(2):281-285." },
    ],
  },
  {
    slug: "atria-stroke-score",
    name: "ATRIA Stroke Risk Score",
    description: "Stroke risk in atrial fibrillation from age, sex and comorbidities, with age points that depend on earlier stroke.",
    category: "cardiology",
    alsoIn: ["neurology", "medicine", "community-medicine"],
    keywords: ["atria", "stroke risk", "atrial fibrillation", "anticoagulation", "thromboembolism"],
    kind: "score",
    fields: [
      yes("stroke", "Earlier stroke"),
      pick("age", "Age", [["Under 65", 0], ["65 to 74", 3], ["75 to 84", 5], ["85 or older", 6]], { hint: "The points shown change if there was an earlier stroke." }),
      yes("female", "Female"),
      yes("diabetes", "Diabetes mellitus"),
      yes("congestive_heart_failure", "Heart failure"),
      yes("hypertension", "Hypertension"),
      yes("proteinuria", "Proteinuria"),
      yes("egfr_esrd", "eGFR below 45 or end-stage kidney disease", 1, { hint: "eGFR by the MDRD equation" }),
    ],
    compute: ({ stroke, age, ...others }) => {
      const agePoints = stroke === 1 ? ATRIA_AGE_WITH_STROKE[age] : age;
      const score = agePoints + sum(others);
      const rows: [string, string][] = [["Points from age", String(agePoints)]];
      if (score <= 5) return { value: score, unit: "points", tone: "ok", verdict: "Low risk", detail: "Under 1% a year had a stroke or embolism.", rows };
      if (score === 6) return { value: score, unit: "points", tone: "caution", verdict: "Intermediate risk", detail: "1% to under 2% a year.", rows };
      return { value: score, unit: "points", tone: "alarm", verdict: "High risk", detail: "2% or more a year.", rows };
    },
    guide: {
      use: "Use it for atrial fibrillation when stroke risk needs to be put into numbers, alongside a bleeding score.",
      method: [
        "Age without earlier stroke: under 65 0, 65 to 74 3, 75 to 84 5, 85 or over 6.",
        "Age with earlier stroke: under 65 8, 65 to 74 7, 75 to 84 7, 85 or over 9.",
        "Female, diabetes, heart failure, hypertension, proteinuria and eGFR below 45 are 1 point each.",
      ],
      cautions: ["Check bleeding risk before starting an anticoagulant.", "Developed in one US health system. Other populations may differ."],
    },
    references: [
      { text: "Singer DE, Chang Y, Borowsky LH, et al. J Am Heart Assoc. 2013;2(3):e000250.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3698792/" },
    ],
  },
  {
    slug: "bova-score",
    name: "Bova Score for Pulmonary Embolism",
    description: "Predicts 30-day complications in normotensive patients with confirmed pulmonary embolism.",
    category: "pulmonology",
    alsoIn: ["critical-care", "cardiology", "medicine"],
    keywords: ["bova", "pulmonary embolism", "risk stratification", "right ventricular dysfunction", "troponin"],
    kind: "score",
    fields: [
      pick("bp", "Systolic blood pressure", [["Above 100 mmHg", 0], ["90 to 100 mmHg", 2]], { initial: 0, hint: "Below 90 mmHg is outside this score." }),
      yes("trop", "Raised cardiac troponin", 2),
      yes("rv", "Right ventricular dysfunction", 2, { hint: "On echo: RV/LV ratio above 0.9, RV dilation, hypokinesis and similar. On CT: RV/LV ratio above 1." }),
      pick("hr", "Heart rate", [["Under 110 beats/min", 0], ["110 or more beats/min", 1]], { initial: 0 }),
    ],
    bands: [
      { upTo: 2, tone: "ok", verdict: "Stage I, low risk", detail: "About 4% had PE-related complications (4.2% in derivation, 4.4% in validation) and 2 to 3% died of PE." },
      { upTo: 4, tone: "elevated", verdict: "Stage II, intermediate risk", detail: "11% to 18% had complications and 5 to 7% died of PE. Consider closer monitoring." },
      { upTo: Infinity, tone: "alarm", verdict: "Stage III, high risk", detail: "29% to 42% had complications and 10 to 15% died of PE. Monitor continuously and plan for rescue treatment." },
    ],
    guide: {
      use: "Use it once pulmonary embolism is confirmed and blood pressure is at least 90 mmHg, to find patients at risk of deteriorating.",
      method: ["Systolic 90 to 100 mmHg 2 points.", "Raised troponin 2 points, right ventricular dysfunction 2 points.", "Heart rate 110 or more 1 point. Stage I 0 to 2, II 3 to 4, III above 4."],
      cautions: [
        "Complications mean PE death, collapse of blood pressure or recurrent PE, not bleeding.",
        "Risks differ between the derivation pool and later validation. Both are shown as a range.",
        "Not for unstable patients or when PE is unconfirmed.",
      ],
    },
    references: [
      { text: "Bova C, Sanchez O, Prandoni P, et al. Eur Respir J. 2014;44(3):694-703.", url: "https://pubmed.ncbi.nlm.nih.gov/24696111/" },
      { text: "Fernandez C, Bova C, Sanchez O, et al. Chest. 2015;148(1):211-218." },
    ],
  },
  {
    slug: "crusade-bleeding-score",
    name: "CRUSADE Bleeding Score After Myocardial Infarction",
    description: "Baseline risk of in-hospital major bleeding in patients with acute coronary syndrome.",
    category: "cardiology",
    alsoIn: ["hematology", "pharmacology", "critical-care"],
    keywords: ["crusade", "bleeding risk", "nstemi", "acute coronary syndrome", "antithrombotic"],
    kind: "score",
    fields: [
      num("heart_rate", "Heart rate", "bpm", 20, 250),
      num("systolic_blood_pressure", "Systolic blood pressure", "mmHg", 40, 300),
      num("hematocrit", "Haematocrit", "percent", 10, 65),
      num("creatinine_clearance", "Creatinine clearance", "mLPerMin", 1, 300, { hint: "Cockcroft-Gault" }),
      pick("sex", "Sex", [["Female", 8], ["Male", 0]]),
      yes("congestive_heart_failure", "Signs of heart failure on arrival", 7, { hint: "Orthopnoea, breathlessness, rales, raised JVP or chest X-ray changes" }),
      yes("vascular_disease", "Earlier vascular disease", 6),
      yes("diabetes", "Diabetes mellitus", 6),
    ],
    compute: (values) => {
      const score =
        lookup(CRUSADE_HEART_RATE, values.heart_rate, true) +
        lookup(CRUSADE_SYSTOLIC, values.systolic_blood_pressure, true) +
        lookup(CRUSADE_HEMATOCRIT, values.hematocrit, false) +
        lookup(CRUSADE_CLEARANCE, values.creatinine_clearance, true) +
        sum(values, ["sex", "congestive_heart_failure", "vascular_disease", "diabetes"]);
      return banded(score, [
        { upTo: 20, tone: "ok", verdict: "Very low risk", detail: "About 3.1% had a major bleed." },
        { upTo: 30, tone: "ok", verdict: "Low risk", detail: "About 5.5% had a major bleed." },
        { upTo: 40, tone: "caution", verdict: "Moderate risk", detail: "About 8.6% had a major bleed." },
        { upTo: 50, tone: "elevated", verdict: "High risk", detail: "About 11.9% had a major bleed." },
        { upTo: Infinity, tone: "alarm", verdict: "Very high risk", detail: "About 19.5% had a major bleed." },
      ]);
    },
    guide: {
      use: "Use it early in acute coronary syndrome, before choosing antithrombotic drugs, to judge bleeding risk.",
      method: ["Points come from the heart rate, systolic pressure, haematocrit and creatinine clearance bands.", "Female sex 8, heart failure signs 7, vascular disease 6, diabetes 6 are added.", "Total of 20 or less is very low, over 50 very high."],
      cautions: [
        "Derived in non-ST-elevation MI. It was later checked in STEMI.",
        "Patients on home warfarin and those who died within 48 hours were left out of the derivation.",
      ],
    },
    references: [
      { text: "Subherwal S, Bach RG, Chen AY, et al. Circulation. 2009;119(14):1873-1882.", url: "https://pubmed.ncbi.nlm.nih.gov/19332461/" },
      { text: "Abu-Assi E, Gracia-Acuna JM, Ferreira-Gonzalez I, et al. Rev Esp Cardiol. 2010;63(5):558-565." },
    ],
  },
  {
    slug: "dash-recurrent-vte-score",
    name: "DASH Score for Recurrent VTE",
    description: "Yearly chance of a second clot after a first unprovoked venous thromboembolism once anticoagulation stops.",
    category: "hematology",
    alsoIn: ["medicine", "pulmonology", "cardiology"],
    keywords: ["dash score", "recurrent vte", "unprovoked dvt", "anticoagulation duration", "d-dimer"],
    kind: "score",
    fields: [
      yes("ddimer", "Abnormal D-dimer", 2, { hint: "Measured about 1 month after stopping anticoagulation" }),
      yes("age_50", "Age 50 or younger"),
      yes("male", "Male"),
      yes("hormone", "Hormone use when the clot first occurred", -2, { when: (v) => v.male === 0 }),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Lower recurrence risk", detail: "About 3.1% a year. Stopping anticoagulation may be considered." },
      { upTo: 2, tone: "elevated", verdict: "Intermediate recurrence risk", detail: "About 6.4% a year. Continuing anticoagulation may be considered." },
      { upTo: Infinity, tone: "alarm", verdict: "Higher recurrence risk", detail: "About 12.3% a year. Continuing anticoagulation may be considered." },
    ],
    guide: {
      use: "Use it to help a patient with a first unprovoked clot decide whether to stop after at least 3 months of treatment.",
      method: ["Abnormal D-dimer 2, age 50 or younger 1, male 1.", "Hormone use at the time of the first clot takes away 2 points, in women only."],
      cautions: [
        "Not for active cancer, pregnancy, antiphospholipid syndrome, antithrombin deficiency, provoked or distal-only clots.",
        "Built on patients treated with warfarin. Recent guidelines advise against relying on scores to set duration.",
        "Risk is still above 5% a year in people over 65, even with low scores.",
      ],
    },
    references: [
      { text: "Tosetto A, Iorio A, Marcucci M, et al. J Thromb Haemost. 2012;10(6):1019-1025.", url: "https://pubmed.ncbi.nlm.nih.gov/22489957/" },
      { text: "Ortel TL, Neumann I, Ageno W, et al. Blood Adv. 2020;4(19):4693-4738." },
    ],
  },
  {
    slug: "dutch-lipid-clinic-criteria-fh",
    name: "Dutch Lipid Clinic Network Criteria for Familial Hypercholesterolaemia",
    description: "Scores the chance that an adult has familial hypercholesterolaemia from family history, signs, LDL and genetics.",
    category: "endocrinology",
    alsoIn: ["cardiology", "biochemistry", "medicine", "pediatrics"],
    keywords: ["dutch criteria", "dlcn", "familial hypercholesterolemia", "ldl", "xanthoma", "lipids"],
    kind: "criteria",
    fields: [
      yes("entry", "Raised cholesterol, or a family history of FH or early cardiac death", 1, { initial: undefined }),
      yes("relative_corvasc", "Close relative with early coronary or vascular disease", 1, { hint: "Man under 55, woman under 60", when: (v) => v.entry === 1 }),
      yes("relative_ldl95", "Close relative with LDL above the 95th percentile", 1, { when: (v) => v.entry === 1 }),
      yes("relative_xan", "Close relative with tendon xanthomata or corneal arcus", 2, { when: (v) => v.entry === 1 }),
      yes("child_ldl95", "Child under 18 with LDL above the 95th percentile", 2, { when: (v) => v.entry === 1 }),
      yes("premcad", "Patient has early coronary disease", 2, { when: (v) => v.entry === 1 }),
      yes("premvasc", "Patient has early cerebral or peripheral vascular disease", 1, { when: (v) => v.entry === 1 }),
      yes("xan", "Tendon xanthomata", 6, { when: (v) => v.entry === 1 }),
      yes("arcus", "Corneal arcus before age 45", 4, { when: (v) => v.entry === 1 }),
      pick(
        "ldl",
        "Untreated LDL cholesterol",
        [
          ["8.5 mmol/L (330 mg/dL) or more", 8],
          ["6.5 to 8.4 mmol/L (250 to 329 mg/dL)", 5],
          ["5.0 to 6.4 mmol/L (190 to 249 mg/dL)", 3],
          ["4.0 to 4.9 mmol/L (155 to 189 mg/dL)", 1],
          ["Below 4.0 mmol/L (155 mg/dL)", 0],
        ],
        { when: (v) => v.entry === 1 },
      ),
      yes("dna", "Disease-causing variant in LDLR, APOB or PCSK9", 8, { when: (v) => v.entry === 1 }),
    ],
    compute: (v) => {
      if (v.entry === 0) return { value: "Not scored", tone: "info", verdict: "Entry criterion not met", detail: "The score applies when cholesterol is raised or there is a relevant family history." };
      const family = Math.max(v.relative_corvasc, v.relative_ldl95, v.relative_xan, v.child_ldl95);
      const history = Math.max(v.premcad, v.premvasc);
      const exam = Math.max(v.xan, v.arcus);
      const score = family + history + exam + v.ldl + v.dna;
      const rows: [string, string][] = [["Family history", String(family)], ["Clinical history", String(history)], ["Examination", String(exam)], ["LDL cholesterol", String(v.ldl)], ["DNA", String(v.dna)]];
      if (score > 8) return { value: score, unit: "points", tone: "alarm", verdict: "Definite familial hypercholesterolaemia", detail: "Manage by current lipid guidelines and screen relatives.", rows };
      if (score >= 6) return { value: score, unit: "points", tone: "elevated", verdict: "Probable familial hypercholesterolaemia", detail: "Consider genetic testing and manage by current guidelines.", rows };
      if (score >= 3) return { value: score, unit: "points", tone: "caution", verdict: "Possible familial hypercholesterolaemia", detail: "Consider genetic testing and a repeat assessment of untreated LDL.", rows };
      return { value: score, unit: "points", tone: "ok", verdict: "Familial hypercholesterolaemia unlikely", rows };
    },
    guide: {
      use: "Use it in adults with suspected FH, such as LDL above about 190 mg/dL, early heart disease in the family or tendon xanthomata.",
      method: ["Within each group, count only the highest item: family history, clinical history, examination.", "Add the group scores to the LDL band and the DNA result.", "Above 8 definite, 6 to 8 probable, 3 to 5 possible, below 3 unlikely."],
      cautions: [
        "Use untreated LDL. Lipid-lowering drugs lower the score and hide the diagnosis.",
        "Not for screening relatives, because it is biased towards index cases.",
        "High lipoprotein(a) can inflate the score.",
      ],
    },
    references: [
      { text: "World Health Organization. Familial hypercholesterolaemia: report of a second WHO consultation. WHO/HGN/FH/CONS/99.2. 1999." },
      { text: "Nordestgaard BG, Chapman MJ, Humphries SE, et al. Eur Heart J. 2013;34(45):3478-3490.", url: "https://pubmed.ncbi.nlm.nih.gov/23956253/" },
    ],
  },
  {
    slug: "esus-criteria",
    name: "ESUS Criteria for Embolic Stroke of Undetermined Source",
    description: "Checks whether an ischaemic stroke fits the four imaging and work-up criteria for ESUS.",
    category: "neurology",
    alsoIn: ["cardiology", "radiology", "medicine"],
    keywords: ["esus", "embolic stroke", "cryptogenic stroke", "undetermined source", "ischemic stroke"],
    kind: "criteria",
    fields: [
      yes("ischemic", "Non-lacunar ischaemic stroke on CT or MRI", 1, { initial: undefined, hint: "A lacunar infarct is a deep infarct up to 1.5 cm on CT, or 2.0 cm on diffusion MRI, in the territory of a small penetrating artery." }),
      yes("arteries", "No atherosclerosis causing 50% or more narrowing of the supplying artery", 1, { initial: undefined, hint: "Extracranial or intracranial" }),
      yes("embolic", "No major cardiac source of embolism", 1, { initial: undefined, hint: "Atrial fibrillation, sustained flutter, cardiac thrombus or tumour, prosthetic valve, mitral stenosis, MI within 4 weeks, ejection fraction under 30%, vegetations or endocarditis" }),
      yes("other", "No other specific cause found", 1, { initial: undefined, hint: "For example arteritis, dissection, vasospasm or drug use" }),
    ],
    compute: ({ ischemic, arteries, embolic, other }) =>
      ischemic + arteries + embolic + other === 4
        ? { value: "ESUS", tone: "caution", verdict: "All four criteria are met", detail: "The label also needs cardiac rhythm monitoring for over 24 hours. Plan further work-up for a hidden source." }
        : { value: "Not ESUS", tone: "info", verdict: "At least one criterion is not met", detail: "Classify by the cause found or by the criterion that failed." },
    guide: {
      use: "Use it for ischaemic stroke when the cause is not clear after standard imaging and cardiac work-up.",
      method: ["All four criteria must be met.", "A minimum work-up is also needed: brain imaging, vascular imaging, echocardiography and over 24 hours of rhythm monitoring."],
      cautions: ["Not for haemorrhagic stroke.", "Some ESUS strokes have a non-embolic cause, and anticoagulation has not been shown to help."],
    },
    references: [
      { text: "Hart RG, Diener HC, Coutts SB, et al. Lancet Neurol. 2014;13(4):429-438.", url: "https://pubmed.ncbi.nlm.nih.gov/24646875/" },
      { text: "Hart RG, Catanese L, Perera KS, et al. Stroke. 2017;48(4):867-872.", url: "https://pubmed.ncbi.nlm.nih.gov/28265016/" },
    ],
  },
  {
    slug: "forrest-classification",
    name: "Forrest Classification of Bleeding Ulcers",
    description: "Grades the endoscopic look of a bleeding peptic ulcer and gives its rebleeding and death rates.",
    category: "gastroenterology",
    alsoIn: ["surgery", "pathology", "medicine"],
    keywords: ["forrest", "peptic ulcer", "upper gi bleed", "endoscopy", "rebleeding"],
    kind: "scale",
    fields: [
      pick("clas", "Endoscopic finding", [
        ["Active spurting", 1],
        ["Active oozing", 11],
        ["Non-bleeding visible vessel", 2],
        ["Adherent clot", 22],
        ["Flat pigmented spot", 222],
        ["Clean ulcer base", 3],
      ]),
    ],
    compute: ({ clas }) => {
      const { value, tone, verdict, detail } = FORREST[clas as keyof typeof FORREST];
      return { value, tone, verdict, detail };
    },
    guide: {
      use: "Use it at endoscopy for an ulcer that is bleeding or has bled, to decide on endoscopic treatment and level of care.",
      method: ["Choose the one finding that fits best. Ia and Ib are active bleeding, IIa to IIc are signs of recent bleeding, III is clean."],
      cautions: [
        "Rates come from 1994 data, before routine proton pump inhibitors and modern endoscopic treatment.",
        "Observers can differ on the grade, so look carefully after washing.",
      ],
    },
    references: [
      { text: "Forrest JA, Finlayson ND, Shearman DJ. Lancet. 1974;2(7877):394-397.", url: "https://pubmed.ncbi.nlm.nih.gov/4136718/" },
      { text: "Laine L, Peterson WL. N Engl J Med. 1994;331(11):717-727." },
      { text: "Laine L, Jensen DM. Am J Gastroenterol. 2012;107(3):345-360.", url: "https://pubmed.ncbi.nlm.nih.gov/22310222/" },
    ],
  },
];

export default calcs;
