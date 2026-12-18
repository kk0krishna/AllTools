import { banded, heading, num, pick, round, sum, yes } from "../kit";
import type { Band, Calc, Outcome } from "../types";

const any = (...flags: (number | undefined)[]): boolean => flags.some((flag) => flag === 1);

// 2023 Duke-ISCVID: each major or minor criterion is a category; items inside one category count once.
function dukeIscvid(v: Record<string, number>): Outcome {
  if (any(v.p1, v.p2)) {
    return { value: "Definite", tone: "alarm", verdict: "Definite endocarditis by pathology", detail: "Organisms or active endocarditis found in a vegetation or in tissue from the heart, a prosthesis, a device or an arterial embolus." };
  }
  const major = [any(v.q1, v.q2, v.q3, v.q4, v.q5), any(v.q6, v.q7, v.q8, v.q9), any(v.q10)].filter(Boolean).length;
  const minor = [any(v.q11, v.q12, v.q13, v.q14, v.q15, v.q16, v.q17, v.q18), any(v.q19), any(v.q20), any(v.q21), any(v.q22, v.q23), any(v.q24), any(v.q25)].filter(Boolean).length;
  const rows: [string, string][] = [["Major criteria met", String(major)], ["Minor criteria met", String(minor)]];
  if (major >= 2 || (major === 1 && minor >= 3) || minor >= 5) {
    return { value: "Definite", tone: "alarm", verdict: "Definite endocarditis by clinical criteria", detail: "Treat as endocarditis and involve the endocarditis team.", rows };
  }
  if ((major === 1 && minor >= 1) || minor >= 3) {
    return { value: "Possible", tone: "elevated", verdict: "Possible endocarditis", detail: "Keep looking: repeat cultures and imaging, and reassess.", rows };
  }
  return { value: "Not met", tone: "ok", verdict: "Criteria for definite or possible endocarditis are not met", detail: "By the criteria this counts as rejected. Rejection also applies with a firm alternative diagnosis or with under 4 days of antibiotics and no evidence of endocarditis, which this tool does not ask about.", rows };
}

const ACTION_ICU_RISK: Record<number, string> = { 1: "3.4%", 2: "4.9%", 3: "5.5%", 4: "6.9%", 5: "9.3%", 6: "12%", 7: "14.6%", 8: "17.4%", 9: "20.8%", 10: "23.3%", 11: "27.7%", 12: "31%", 13: "31.5%", 14: "39.3%" };
const ACTION_ICU_BANDS: Band[] = [
  { upTo: 4, tone: "ok", verdict: "Lower risk of needing intensive care" },
  { upTo: 11, tone: "caution", verdict: "Intermediate risk of needing intensive care" },
  { upTo: Infinity, tone: "elevated", verdict: "Higher risk of needing intensive care" },
];

function adaptProtocol(v: Record<string, number>): Outcome {
  const timi = sum(v, ["age_65", "cad_risk_factors", "known_cad", "aspirin_use", "angina"]);
  if (v.abnormal_troponin === 1 || v.abnormal_ekg === 1) {
    return { value: "High", tone: "alarm", verdict: "High risk: troponin or ECG is abnormal", detail: "Major cardiac events within 30 days were most frequent in this group in the derivation study, well above the 15% seen across all patients. Follow your usual chest pain pathway.", rows: [["TIMI points counted", String(timi)]] };
  }
  if (timi === 0) {
    return { value: "Low", tone: "ok", verdict: "Low risk: normal troponin, normal ECG and TIMI 0", detail: "Major cardiac events within 30 days: 0 to 0.3% in the derivation study. Think of other causes of chest pain before discharge.", rows: [["TIMI points counted", "0"]] };
  }
  return {
    value: "Intermediate",
    tone: "caution",
    verdict: timi === 1 ? "Intermediate risk: normal troponin and ECG, TIMI 1" : "Not low risk: normal troponin and ECG but TIMI above 1",
    detail: timi === 1 ? "About 0.8% had a major cardiac event within 30 days in the validation study." : "No risk figure was reported above TIMI 1. Risk is expected to rise with the TIMI points.",
    rows: [["TIMI points counted", String(timi)]],
  };
}

const CCS_GRADES: Outcome[] = [
  { value: "Grade I", tone: "ok", verdict: "Angina only with strenuous, rapid or prolonged effort" },
  { value: "Grade II", tone: "caution", verdict: "Slight limit on ordinary activity" },
  { value: "Grade III", tone: "elevated", verdict: "Marked limit on ordinary activity" },
  { value: "Grade IV", tone: "alarm", verdict: "Angina with any activity, and possibly at rest" },
];

const SYNCOPE_RISK: Record<number, string> = { [-3]: "0.4%", [-2]: "0.7%", [-1]: "1.2%", 0: "1.9%", 1: "3.1%", 2: "5.1%", 3: "8.1%", 4: "12.9%", 5: "19.7%", 6: "28.9%", 7: "40.3%", 8: "52.8%", 9: "65.0%", 10: "75.5%", 11: "83.6%" };
const SYNCOPE_BANDS: Band[] = [
  { upTo: -2, tone: "ok", verdict: "Very low risk" },
  { upTo: 0, tone: "ok", verdict: "Low risk" },
  { upTo: 3, tone: "caution", verdict: "Medium risk", detail: "Further work-up for cardiac and other causes is advised." },
  { upTo: 5, tone: "elevated", verdict: "High risk", detail: "Further work-up for cardiac and other causes is advised." },
  { upTo: Infinity, tone: "alarm", verdict: "Very high risk", detail: "Further work-up for cardiac and other causes is advised." },
];

const FICK_OXYGEN_PER_GRAM = 13.4; // mL O2 per litre of blood per g/dL haemoglobin
const SURVIVAL_SLOPE = Math.log(0.983);

const QTC_FORMULAS = ["Bazett", "Fridericia", "Framingham", "Hodges", "Rautaharju"];
const QTC_BANDS: Band[] = [
  { upTo: 329, tone: "caution", verdict: "Short QTc: in the range where short QT syndrome can be diagnosed" },
  { upTo: 360, tone: "caution", verdict: "Short QTc: short QT syndrome only if other features are present" },
  { upTo: 459, tone: "ok", verdict: "QTc not prolonged by the cut-offs used here" },
  { upTo: 479, tone: "caution", verdict: "Borderline prolonged QTc", detail: "Long QT syndrome is considered at 460 ms or more only after arrhythmic syncope with no secondary cause." },
  { upTo: 499, tone: "elevated", verdict: "Prolonged QTc", detail: "At 480 ms or more, long QT syndrome is diagnosed when no secondary cause explains it." },
  { upTo: Infinity, tone: "alarm", verdict: "Markedly prolonged QTc", detail: "At 500 ms or more the risk of torsades de pointes is especially high. Look for and correct causes." },
];

function qtc(formula: number, heartRate: number, qt: number): number {
  const rr = 60 / heartRate;
  switch (formula) {
    case 0: return qt / Math.sqrt(rr);
    case 1: return qt / Math.cbrt(rr);
    case 2: return qt + 154 * (1 - rr);
    case 3: return qt + 1.75 * (heartRate - 60);
    default: return (qt * (120 + heartRate)) / 180;
  }
}

const DASI_THRESHOLD = 34;

const calcs: Calc[] = [
  {
    slug: "duke-iscvid-2023-criteria",
    name: "2023 Duke-ISCVID Criteria for Infective Endocarditis",
    description: "Classifies suspected infective endocarditis as definite, possible or not met from microbiology, imaging, surgical, clinical and pathology findings.",
    category: "medicine",
    alsoIn: ["cardiology", "microbiology", "critical-care", "pathology"],
    keywords: ["duke criteria", "iscvid", "infective endocarditis", "blood cultures", "vegetation", "pet/ct"],
    kind: "criteria",
    fields: [
      heading("Major criteria: microbiology"),
      yes("q1", "Typical endocarditis organism in 2 or more blood culture sets"),
      yes("q2", "Less typical organism in 3 or more blood culture sets"),
      yes("q3", "Blood PCR or sequencing positive for Coxiella, Bartonella or Tropheryma whipplei"),
      yes("q4", "Coxiella phase I IgG above 1:800, or Coxiella grown from one blood culture"),
      yes("q5", "Bartonella henselae or quintana IgG at 1:800 or more by immunofluorescence"),
      heading("Major criteria: imaging"),
      yes("q6", "Echo or cardiac CT: vegetation, perforation, aneurysm, abscess, pseudoaneurysm or fistula"),
      yes("q7", "New significant valve regurgitation compared with earlier imaging", 1, { hint: "Worse or changed old regurgitation does not count" }),
      yes("q8", "New partial dehiscence of a prosthetic valve compared with earlier imaging"),
      yes("q9", "Abnormal FDG PET/CT uptake at a valve, graft, device lead or other prosthetic material", 1, { hint: "Scan done at least 3 months after a prosthetic valve was implanted" }),
      heading("Major criterion: surgery"),
      yes("q10", "Endocarditis seen directly at heart surgery, without meeting imaging criteria or later proof"),
      heading("Minor criteria"),
      yes("q11", "Previous endocarditis"),
      yes("q12", "Prosthetic valve"),
      yes("q13", "Previous valve repair"),
      yes("q14", "Congenital heart disease"),
      yes("q15", "More than mild valve regurgitation or stenosis, any cause"),
      yes("q16", "Endovascular cardiac device"),
      yes("q17", "Hypertrophic obstructive cardiomyopathy"),
      yes("q18", "Injection drug use"),
      yes("q19", "Documented fever above 38.0 °C (100.4 °F)"),
      yes("q20", "Vascular phenomena", 1, { hint: "Arterial emboli, septic lung infarcts, brain or spleen abscess, mycotic aneurysm, intracranial bleed, conjunctival haemorrhage, Janeway lesions, purulent purpura" }),
      yes("q21", "Immunologic phenomena", 1, { hint: "Rheumatoid factor, Osler nodes, Roth spots, or glomerulonephritis from immune complexes" }),
      yes("q22", "Positive blood cultures that fall short of the major criterion"),
      yes("q23", "Positive culture or molecular test from a sterile site outside the heart, or one skin organism on PCR of a valve or lead"),
      yes("q24", "Abnormal FDG PET/CT uptake within 3 months of implanting prosthetic material"),
      yes("q25", "New regurgitant murmur on listening, only if echo is unavailable"),
      heading("Pathology"),
      yes("p1", "Organisms in a vegetation or tissue, with clinical signs of active endocarditis", 1, { hint: "Heart tissue, explanted prosthesis, device, aortic graft or arterial embolus" }),
      yes("p2", "Active endocarditis seen on histology of a vegetation or tissue", 1, { hint: "Heart tissue, explanted prosthesis, device, aortic graft or arterial embolus" }),
    ],
    compute: dukeIscvid,
    guide: {
      use: "Use it when infective endocarditis is suspected, to sort the case into definite, possible or not met.",
      method: [
        "Pathology proof of organisms or active endocarditis in a vegetation or tissue: definite.",
        "Major criteria are counted by group: microbiology, imaging and surgery, at most 3.",
        "Minor criteria are counted by group: predisposition, fever, vascular, immunologic, weak microbiology, PET/CT, murmur.",
        "Definite: 2 major, or 1 major and 3 minor, or 5 minor. Possible: 1 major and 1 minor, or 3 minor.",
      ],
      cautions: [
        "A firm alternative diagnosis, or less than 4 days of antibiotics with no sign of endocarditis, rejects the diagnosis. This tool does not ask about either.",
        "Criteria support clinical judgement and do not replace it.",
        "Read the paper's footnotes for the exact meaning of each item, including which organisms count as typical.",
      ],
    },
    references: [
      { text: "Fowler VG Jr, Durack DT, Selton-Suty C, et al. The 2023 Duke-ISCVID criteria for infective endocarditis. Clin Infect Dis. 2023;77(4):518-526.", url: "https://pubmed.ncbi.nlm.nih.gov/37138445/" },
    ],
  },
  {
    slug: "action-icu-score",
    name: "ACTION ICU Score for NSTEMI",
    description: "Estimates the chance that a stable patient with NSTEMI will develop a complication needing intensive care.",
    category: "cardiology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["action icu", "nstemi", "intensive care", "acute coronary syndrome", "triage"],
    kind: "score",
    fields: [
      pick("age", "Age", [["Under 70", 0], ["70 or older", 1]], { initial: 0 }),
      pick("cr", "Serum creatinine", [["Under 1.1 mg/dL (97 µmol/L)", 0], ["1.1 mg/dL (97 µmol/L) or more", 1]], { initial: 0 }),
      pick("hr", "Heart rate", [["Under 85 per min", 0], ["85 to 99 per min", 1], ["100 per min or more", 3]], { initial: 0 }),
      pick("bp", "Systolic blood pressure", [["145 mmHg or more", 0], ["125 to 144 mmHg", 1], ["Under 125 mmHg", 3]], { initial: 0 }),
      pick("troponin", "First troponin compared with the upper limit of normal", [["Under 12 times", 0], ["12 times or more", 2]], { initial: 0 }),
      yes("hf", "Signs or symptoms of heart failure", 5),
      yes("stdep", "ST depression on the ECG"),
      pick("pci", "Earlier coronary revascularisation (PCI or bypass)", [["Yes", 0], ["No", 1]]),
      yes("lung", "Chronic lung disease", 2),
    ],
    compute: (values) => {
      const score = sum(values);
      const risk = score <= 1 ? "3.4%" : score > 14 ? "above 39.3%" : ACTION_ICU_RISK[score];
      return banded(score, ACTION_ICU_BANDS, { detail: `Complication needing intensive care during the admission: about ${risk}. Hospitals set their own score for sending patients to intensive care.`, rows: [["Estimated risk of a complication needing ICU care", risk]] });
    },
    guide: {
      use: "Use it on admission for a patient with NSTEMI who is stable, to help decide on the level of monitoring.",
      method: ["Add the points for each answer, 0 to 19.", "Read the risk of a serious complication from the score."],
      cautions: [
        "Not for STEMI, cardiogenic shock or cardiac arrest.",
        "Built in patients aged 65 or older and not yet validated in a separate prospective study.",
        "Complications counted: cardiac arrest, shock, high-grade heart block, respiratory failure, stroke or death. The three risk bands here are only a guide.",
      ],
    },
    references: [
      { text: "Fanaroff AC, Chen AY, Thomas LE, et al. J Am Heart Assoc. 2018;7(11):e008894.", url: "https://www.ahajournals.org/doi/10.1161/JAHA.118.008894" },
    ],
  },
  {
    slug: "adapt-chest-pain-protocol",
    name: "ADAPT 2-Hour Chest Pain Protocol",
    description: "Sorts emergency chest pain patients into low, intermediate or high risk of a cardiac event at 30 days using troponin, ECG and TIMI.",
    category: "cardiology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["adapt", "chest pain", "troponin", "timi", "accelerated diagnostic protocol", "acs"],
    kind: "criteria",
    fields: [
      yes("abnormal_troponin", "Troponin above the local cut-off at 0 or 2 hours"),
      yes("abnormal_ekg", "Ischaemic changes on the ECG"),
      heading("TIMI items (troponin and ST change already asked above)"),
      yes("age_65", "Age 65 or older"),
      yes("cad_risk_factors", "3 or more coronary risk factors", 1, { hint: "Hypertension, high cholesterol, diabetes, family history, current smoking" }),
      yes("known_cad", "Known coronary stenosis of 50% or more"),
      yes("aspirin_use", "Took aspirin in the last 7 days"),
      yes("angina", "Severe angina", 1, { hint: "Two or more episodes in 24 hours, or pain that persists" }),
    ],
    compute: adaptProtocol,
    guide: {
      use: "Use it for patients with possible acute coronary syndrome who have troponin at 0 and 2 hours and an ECG.",
      method: ["Abnormal troponin or ischaemic ECG: high risk.", "Both normal and TIMI items all absent: low risk.", "Both normal and TIMI 1: intermediate."],
      cautions: [
        "Troponin must be normal at both times, using the lab's own cut-off.",
        "Even in the low-risk group, most patients still had follow-up testing within 30 days.",
        "No figure exists for normal troponin and ECG with TIMI above 1.",
      ],
    },
    references: [
      { text: "Than M, Cullen L, Reid CM, et al. J Am Coll Cardiol. 2012;59(23):2091-2098.", url: "https://pubmed.ncbi.nlm.nih.gov/22578923/" },
      { text: "Cullen L, Mueller C, Parsonage WA, et al. J Am Coll Cardiol. 2013;62(14):1242-1249.", url: "https://pubmed.ncbi.nlm.nih.gov/23583250/" },
    ],
  },
  {
    slug: "ccs-angina-grade",
    name: "Canadian Cardiovascular Society (CCS) Angina Grade",
    description: "Grades how much angina limits everyday activity, from grade I to grade IV.",
    category: "cardiology",
    alsoIn: ["medicine", "physiology"],
    keywords: ["ccs", "angina", "angina grade", "canadian cardiovascular society", "chest pain"],
    kind: "scale",
    fields: [
      pick("des", "How much does angina limit activity?", [
        ["Only strenuous, rapid or long effort brings it on; ordinary walking and stairs are fine", 0],
        ["Slight limit: rapid walking or stairs, hills, cold, wind, stress, after meals or soon after waking; more than 2 blocks or 1 flight", 1],
        ["Marked limit: 1 to 2 blocks on the level or 1 flight of stairs at a normal pace", 2],
        ["Any activity brings it on, and it may occur at rest", 3],
      ]),
    ],
    compute: ({ des }) => CCS_GRADES[des],
    guide: {
      use: "Use it to describe angina severity in a standard way in clinic and in studies.",
      method: ["Pick the description that fits the patient's usual limit."],
      cautions: ["It grades symptoms and does not predict outcome.", "Similar in spirit to the NYHA class for heart failure."],
    },
    references: [
      { text: "Campeau L. Grading of angina pectoris. Circulation. 1976;54(3):522-523.", url: "https://pubmed.ncbi.nlm.nih.gov/947585/" },
      { text: "Campeau L. The Canadian Cardiovascular Society grading of angina pectoris revisited 30 years later. Can J Cardiol. 2002;18(4):371-379.", url: "https://pubmed.ncbi.nlm.nih.gov/11992130/" },
    ],
  },
  {
    slug: "canadian-syncope-risk-score",
    name: "Canadian Syncope Risk Score (CSRS)",
    description: "Estimates the 30-day risk of a serious adverse event after syncope in adults assessed in the emergency department.",
    category: "cardiology",
    alsoIn: ["medicine", "neurology"],
    keywords: ["csrs", "syncope", "canadian syncope risk score", "emergency", "adverse events"],
    kind: "score",
    fields: [
      yes("predis", "Likely vasovagal trigger", -1, { hint: "Warm crowded place, long standing, fear, emotion or pain" }),
      yes("hx", "History of heart disease", 1, { hint: "Coronary disease, atrial fibrillation or flutter, heart failure, valve disease" }),
      yes("sys", "Any systolic reading below 90 or above 180 mmHg", 2),
      yes("trop", "Troponin above the 99th percentile", 2),
      yes("abn", "QRS axis below -30° or above 100°"),
      yes("qrs", "QRS longer than 130 ms"),
      yes("cqt", "Corrected QT longer than 480 ms", 2),
      pick("syncope", "Emergency department diagnosis", [["Vasovagal syncope", -2], ["Cardiac syncope", 2], ["Neither", 0]], { initial: 2 }),
    ],
    compute: (values) => {
      const score = sum(values);
      const risk = SYNCOPE_RISK[score];
      return banded(score, SYNCOPE_BANDS, { rows: [["Estimated 30-day serious adverse event risk", risk]] });
    },
    guide: {
      use: "Use it for patients aged 16 or over seen within 24 hours of syncope, once the emergency work-up is done.",
      method: ["Add the points, from -3 to 11.", "Score -3 to -2 very low, -1 to 0 low, 1 to 3 medium, 4 to 5 high, 6 or more very high."],
      cautions: [
        "Not for loss of consciousness over 5 minutes, a change in mental state, an obvious seizure, major trauma, intoxication, head injury or a language barrier.",
        "Serious events include death, arrhythmia, heart attack, structural heart disease, pulmonary embolism, severe bleeding and other serious causes.",
        "Medium risk or above (1 point or more) calls for further investigation.",
      ],
    },
    references: [
      { text: "Thiruganasambandamoorthy V, Kwong K, Wells GA, et al. CMAJ. 2016;188(12):E289-E298.", url: "https://pubmed.ncbi.nlm.nih.gov/27378464/" },
      { text: "Thiruganasambandamoorthy V, Sivilotti MLA, Le Sage N, et al. JAMA Intern Med. 2020;180(5):737-744." },
    ],
  },
  {
    slug: "fick-cardiac-output",
    name: "Cardiac Output by Fick Method (Assumed VO₂)",
    description: "Cardiac output, cardiac index and stroke volume from oxygen saturations, haemoglobin and an assumed oxygen consumption.",
    category: "cardiology",
    alsoIn: ["physiology", "critical-care", "anesthesia"],
    keywords: ["fick", "cardiac output", "cardiac index", "stroke volume", "swan-ganz", "svo2"],
    kind: "equation",
    fields: [
      num("wt", "Weight", "weight", 20, 300),
      num("ht", "Height", "height", 100, 230),
      num("arterialsat", "Arterial oxygen saturation (SaO₂)", "percent", 50, 100),
      num("venoussat", "Mixed venous saturation (SvO₂)", "percent", 10, 100, { hint: "From a pulmonary artery sample" }),
      num("hb", "Haemoglobin", "haemoglobin", 3, 25),
      num("hr", "Heart rate", "bpm", 20, 250),
      pick("age", "Age group", [["Under 70 years", 0], ["70 years or older", 1]]),
    ],
    compute: ({ wt, ht, arterialsat, venoussat, hb, hr, age }) => {
      if (arterialsat <= venoussat) return { value: "Check values", tone: "caution", verdict: "Arterial saturation must be higher than venous saturation", detail: "Recheck both samples." };
      const bsa = Math.sqrt((ht * wt) / 3600);
      const oxygenUse = (age === 1 ? 110 : 125) * bsa;
      const output = oxygenUse / (((arterialsat - venoussat) / 100) * hb * FICK_OXYGEN_PER_GRAM);
      const index = output / bsa;
      const rows: [string, string][] = [
        ["Cardiac index", `${round(index, 1)} L/min/m²`],
        ["Stroke volume", `${round((output * 1000) / hr)} mL/beat`],
        ["Body surface area", `${round(bsa, 2)} m²`],
        ["Assumed oxygen use", `${round(oxygenUse)} mL/min`],
      ];
      const value = round(output, 1);
      if (index < 2.5) return { value, unit: "L/min", tone: "elevated", verdict: "Cardiac index below the usual 2.5 to 4.0", detail: "Usual cardiac output is 4 to 8 L/min.", rows };
      if (index > 4) return { value, unit: "L/min", tone: "caution", verdict: "Cardiac index above the usual 2.5 to 4.0", detail: "Usual cardiac output is 4 to 8 L/min.", rows };
      return { value, unit: "L/min", tone: "ok", verdict: "Cardiac index within the usual 2.5 to 4.0", detail: "Usual cardiac output is 4 to 8 L/min.", rows };
    },
    guide: {
      use: "Use it when a pulmonary artery catheter is in place and a direct measure of oxygen use is not available.",
      method: [
        "BSA = square root of (height in cm × weight in kg ÷ 3600)",
        "Oxygen use = 125 mL/min × BSA (110 mL/min × BSA from age 70)",
        "Output = oxygen use ÷ ((SaO₂ − SvO₂) × Hb × 13.4), saturations as fractions",
        "Index = output ÷ BSA; stroke volume = output ÷ heart rate",
      ],
      cautions: [
        "Oxygen use is assumed, not measured, so error is large in heart failure, pulmonary hypertension or unusual body size.",
        "Use a true arterial gas and a mixed venous sample from the pulmonary artery.",
      ],
    },
    references: [
      { text: "Ragosta M. Textbook of Clinical Hemodynamics. Elsevier; 2017." },
      { text: "LaFarge CG, Miettinen OS. Cardiovasc Res. 1970;4(1):23-30.", url: "https://pubmed.ncbi.nlm.nih.gov/5416840/" },
    ],
  },
  {
    slug: "cardiac-power-output",
    name: "Cardiac Power Output (CPO)",
    description: "Cardiac power in watts from mean arterial pressure and cardiac output, used in heart failure and cardiogenic shock.",
    category: "cardiology",
    alsoIn: ["physiology", "critical-care"],
    keywords: ["cpo", "cardiac power", "cardiogenic shock", "haemodynamics", "heart failure"],
    kind: "equation",
    fields: [num("map", "Mean arterial pressure", "mmHg", 20, 250), num("co", "Cardiac output", "lPerMin", 0.5, 25)],
    compute: ({ map, co }) => {
      const power = round((map * co) / 451, 2);
      return power < 0.6
        ? { value: power, unit: "W", tone: "alarm", verdict: "Below 0.6 W: severe pump failure", detail: "In the SHOCK registry, cardiac power was the strongest haemodynamic predictor of death." }
        : { value: power, unit: "W", tone: "info", verdict: "0.6 W or more: not in the severe range", detail: "Resting power in a stable adult is about 1 W." };
    },
    guide: {
      use: "Use it to judge and follow the heart's pumping in heart failure or cardiogenic shock.",
      method: ["CPO (W) = mean arterial pressure (mmHg) × cardiac output (L/min) ÷ 451"],
      cautions: [
        "Best studied in left-sided cardiogenic shock. It may mislead in isolated right ventricular or distributive shock.",
        "For very large or small patients, divide by body surface area to get cardiac power index.",
      ],
    },
    references: [
      { text: "Fincke R, Hochman JS, Lowe AM, et al. J Am Coll Cardiol. 2004;44(2):340-348.", url: "https://pubmed.ncbi.nlm.nih.gov/15261929/" },
    ],
  },
  {
    slug: "charlson-comorbidity-index",
    name: "Charlson Comorbidity Index (CCI)",
    description: "Adds age and comorbidities into a score that estimates 10-year survival, for research and risk adjustment.",
    category: "medicine",
    alsoIn: ["community-medicine", "oncology", "surgery"],
    keywords: ["cci", "charlson", "comorbidity", "10-year survival", "risk adjustment"],
    kind: "score",
    fields: [
      pick("age", "Age", [["Under 50", 0], ["50 to 59", 1], ["60 to 69", 2], ["70 to 79", 3], ["80 or older", 4]], { initial: 0 }),
      yes("mi", "Previous heart attack"),
      yes("chf", "Heart failure"),
      yes("pvd", "Peripheral vascular disease", 1, { hint: "Claudication, bypass, gangrene, or untreated aneurysm of 6 cm or more" }),
      yes("cva_or_tia", "Stroke or TIA", 1, { hint: "Minor or no lasting deficit" }),
      yes("dementia", "Dementia"),
      yes("cpd", "Chronic lung disease"),
      yes("connective_tissue_disease", "Connective tissue disease"),
      yes("pud", "Peptic ulcer disease"),
      pick("liver", "Liver disease", [["None", 0], ["Mild (chronic hepatitis, or cirrhosis without portal hypertension)", 1], ["Moderate to severe (cirrhosis with portal hypertension)", 3]], { initial: 0 }),
      pick("dm", "Diabetes", [["None, or controlled by diet", 0], ["Without organ damage", 1], ["With organ damage", 2]], { initial: 0 }),
      yes("hemiplegia", "Hemiplegia", 2),
      yes("ckd", "Moderate to severe kidney disease", 2, { hint: "Dialysis, transplant, uraemia, or creatinine above 3 mg/dL (265 µmol/L)" }),
      pick("solid", "Solid tumour", [["None", 0], ["Localised", 2], ["Metastatic", 6]], { initial: 0 }),
      yes("leuk", "Leukaemia", 2),
      yes("lymph", "Lymphoma", 2),
      yes("aids", "AIDS", 6),
    ],
    compute: (values) => {
      const score = sum(values);
      const survival = 100 * 0.983 ** Math.exp(0.9 * score);
      const shown = survival < 1 ? "under 1%" : `${round(survival)}%`;
      return { value: score, unit: "points", tone: "info", verdict: `Estimated 10-year survival: ${shown}`, detail: "A higher score means a lower chance of surviving 10 years. Use it with the patient's own goals.", rows: [["Estimated 10-year survival", shown]] };
    },
    guide: {
      use: "Use it to summarise comorbidity burden, to compare patients in studies, or to frame a prognosis discussion.",
      method: ["Add the points for each condition, plus 1 point per decade over 49 years (up to 4).", "Survival = 0.983 raised to the power exp(0.9 × score)."],
      cautions: [
        "Pick only one liver level and one diabetes level.",
        "Weights come from 1980s data. The AIDS weight predates modern antiretroviral treatment.",
        "Survival is a population average and says little about one person.",
      ],
    },
    references: [
      { text: "Charlson ME, Pompei P, Ales KL, MacKenzie CR. J Chronic Dis. 1987;40(5):373-383.", url: "https://pubmed.ncbi.nlm.nih.gov/3558716/" },
      { text: "Quan H, Li B, Couris CM, et al. Am J Epidemiol. 2011;173(6):676-682.", url: "https://pubmed.ncbi.nlm.nih.gov/21330339/" },
    ],
  },
  {
    slug: "qtc-calculator",
    name: "Corrected QT Interval (QTc)",
    description: "Corrects the QT interval for heart rate with the Bazett, Fridericia, Framingham, Hodges or Rautaharju formula.",
    category: "cardiology",
    alsoIn: ["physiology", "pharmacology", "medicine"],
    keywords: ["qtc", "qt interval", "bazett", "fridericia", "long qt", "torsades"],
    kind: "equation",
    fields: [
      pick("formula", "Correction formula", QTC_FORMULAS.map((name, index): [string, number] => [name, index]), { initial: 0 }),
      num("heart_rate", "Heart rate", "bpm", 30, 250),
      num("qt_interval", "QT interval", "ms", 150, 900, { hint: "Measured in milliseconds" }),
    ],
    compute: ({ formula, heart_rate, qt_interval }) => {
      const corrected = round(qtc(formula, heart_rate, qt_interval));
      const { tone, verdict, detail } = banded(corrected, QTC_BANDS);
      return { value: corrected, unit: "ms", tone, verdict: `${verdict} (${QTC_FORMULAS[formula]})`, detail, rows: [["RR interval", `${round(60 / heart_rate, 3)} s`]] };
    },
    guide: {
      use: "Use it to compare a QT interval with limits when assessing syncope, drug effects or suspected inherited QT disorders.",
      method: [
        "RR (s) = 60 ÷ heart rate",
        "Bazett: QT ÷ √RR. Fridericia: QT ÷ RR^(1/3)",
        "Framingham: QT + 154 × (1 − RR). Hodges: QT + 1.75 × (heart rate − 60)",
        "Rautaharju: QT × (120 + heart rate) ÷ 180",
      ],
      cautions: [
        "Bazett over-corrects at fast rates and under-corrects at slow rates. Fridericia is often preferred above 90 beats/min.",
        "Diagnosis of long or short QT syndrome needs repeated ECGs, the clinical picture and exclusion of secondary causes.",
        "Raise limits only on the advice of a specialist when the QRS is wide.",
      ],
    },
    references: [
      { text: "Bazett HC. An analysis of the time-relations of electrocardiograms. Heart. 1920;7:353-370." },
      { text: "Zeppenfeld K, Tfelt-Hansen J, de Riva M, et al. 2022 ESC guidelines for ventricular arrhythmias and prevention of sudden cardiac death. Eur Heart J. 2022;43(40):3997-4126.", url: "https://pubmed.ncbi.nlm.nih.gov/36017572/" },
    ],
  },
  {
    slug: "duke-activity-status-index",
    name: "Duke Activity Status Index (DASI)",
    description: "Scores self-reported functional capacity and estimates peak oxygen uptake and METs, often before surgery.",
    category: "cardiology",
    alsoIn: ["anesthesia", "physiology", "medicine"],
    keywords: ["dasi", "functional capacity", "mets", "vo2 peak", "preoperative"],
    kind: "questionnaire",
    fields: [
      yes("care", "Self-care", 2.75, { initial: undefined }),
      yes("indoor", "Walk indoors", 1.75, { initial: undefined }),
      yes("level", "Walk 1 to 2 blocks, level", 2.75, { initial: undefined }),
      yes("climb", "Climb stairs or hill", 5.5, { initial: undefined }),
      yes("run", "Run a short distance", 8, { initial: undefined }),
      yes("lightwork", "Light housework", 2.7, { initial: undefined }),
      yes("modwork", "Moderate housework", 3.5, { initial: undefined }),
      yes("heavywork", "Heavy housework", 8, { initial: undefined }),
      yes("yard", "Yard work", 4.5, { initial: undefined }),
      yes("sex", "Sexual activity", 5.25, { initial: undefined }),
      yes("modac", "Moderate recreation", 6, { initial: undefined }),
      yes("strenac", "Strenuous sport", 7.5, { initial: undefined }),
    ],
    compute: (values) => {
      const score = sum(values);
      const vo2 = 0.43 * score + 9.6;
      const rows: [string, string][] = [["Peak oxygen uptake", `${round(vo2, 1)} mL/kg/min`], ["Estimated METs", round(vo2 / 3.5, 1).toString()]];
      return score < DASI_THRESHOLD
        ? { value: score, unit: "points", tone: "caution", verdict: "Below 34: lower functional capacity", detail: "A score under 34 goes with higher risk of complications after surgery.", rows }
        : { value: score, unit: "points", tone: "ok", verdict: "34 or above: better functional capacity", detail: "A score of 34 or more goes with lower risk of complications after surgery.", rows };
    },
    guide: {
      use: "Use it to put a number on what a patient can do, for example before non-cardiac surgery or in rehabilitation.",
      method: ["Add the weight of each activity the patient can do (maximum 58.2).", "Peak VO₂ = 0.43 × score + 9.6 mL/kg/min.", "METs = peak VO₂ ÷ 3.5."],
      cautions: [
        "Item wording is shortened here. Use the official form for formal scoring.",
        "Answers are self-reported and less accurate than an exercise test.",
        "Every item must be answered; none is assumed.",
      ],
    },
    references: [
      { text: "Hlatky MA, Boineau RE, Higginbotham MB, et al. Am J Cardiol. 1989;64(10):651-654.", url: "https://pubmed.ncbi.nlm.nih.gov/2782256/" },
    ],
  },
];

export default calcs;
