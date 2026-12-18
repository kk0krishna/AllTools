import { bandFor, banded, heading, num, pick, round, sum, yes } from "../kit";
import type { Band, Calc, Values } from "../types";

type Step = readonly [minimum: number, points: number];

/** Looks up the points of the first step whose lower limit the value reaches. Steps run from high to low. */
function pointsFor(value: number, steps: readonly Step[]): number {
  return (steps.find(([minimum]) => value >= minimum) ?? steps[steps.length - 1])[1];
}

// Points read from the published nomogram (Graesslin 2010). Lower limits in whole years or months.
const BRAIN_MET_AGE_POINTS: readonly Step[] = [[95, 0], [85, 10], [75, 22], [65, 34], [55, 45], [45, 55], [35, 65], [25, 77], [15, 88], [0, 100]];
const BRAIN_MET_DELAY_POINTS: readonly Step[] = [[92, 0], [72, 15], [54, 35], [42, 45], [30, 60], [22, 65], [10, 70], [0, 73]];

const BRAIN_MET_BANDS: Band[] = [
  { upTo: 79, tone: "ok", verdict: "Risk of brain metastasis below 4%" },
  { upTo: 89, tone: "ok", verdict: "Risk of brain metastasis about 4%" },
  { upTo: 124, tone: "ok", verdict: "Risk of brain metastasis about 5%" },
  { upTo: 162, tone: "caution", verdict: "Risk of brain metastasis about 10%" },
  { upTo: 187, tone: "caution", verdict: "Risk of brain metastasis about 15%" },
  { upTo: 212, tone: "elevated", verdict: "Risk of brain metastasis about 21%" },
  { upTo: 237, tone: "elevated", verdict: "Risk of brain metastasis about 27%" },
  { upTo: 262, tone: "alarm", verdict: "Risk of brain metastasis about 38%" },
  { upTo: Infinity, tone: "alarm", verdict: "Risk of brain metastasis about 47%" },
];

// TASH: logistic model, probability of massive transfusion = 1 / (1 + exp(4.9 - 0.3 * score)).
const TASH_INTERCEPT = -4.9;
const TASH_SLOPE = 0.3;

const TASH_BANDS: Band[] = [
  { upTo: 9, tone: "ok", verdict: "Massive transfusion unlikely" },
  { upTo: 15, tone: "caution", verdict: "Intermediate chance of massive transfusion", detail: "Many centres start preparing blood products from about 10 points." },
  { upTo: Infinity, tone: "alarm", verdict: "Massive transfusion likely", detail: "From 16 points the chance is about 50% or more, and the usual trigger to activate the protocol." },
];

// Each question checks every earlier answer too, because hidden answers are only dropped after all visibility checks have run on the raw answers.
const tdnAsksMore = (v: Values) => v.therapy !== undefined && v.therapy < 4;
const tdnAsksNeuro = (v: Values) => tdnAsksMore(v) && (v.d1 === 0 || (v.d1 === 1 && (v.d2 === 0 || (v.d2 === 1 && v.d3 !== undefined))));

const TDN_LABELS = ["I", "II", "III", "IV", "V"] as const;
const TDN_TEXT = [
  { tone: "ok", verdict: "Minor event: no real treatment, no loss of daily function, no new deficit" },
  { tone: "caution", verdict: "Event needing drug treatment, or limiting daily activities, or causing a new deficit" },
  { tone: "elevated", verdict: "Event needing a procedure, or limiting walking and self-care" },
  { tone: "alarm", verdict: "Life-threatening event, or one leaving the patient bedridden and dependent" },
  { tone: "alarm", verdict: "Death" },
] as const;

const THRIVE_BANDS: Band[] = [
  { upTo: 2, tone: "ok", verdict: "Low THRIVE risk group", detail: "At 0 points, 79 to 88% reach a good outcome and 0 to 2% die by 90 days." },
  { upTo: 5, tone: "caution", verdict: "Intermediate THRIVE risk group" },
  { upTo: Infinity, tone: "alarm", verdict: "High THRIVE risk group", detail: "At 9 points, 7 to 16% reach a good outcome and 38 to 58% die by 90 days." },
];

const TPA_DOSE_PER_KG = 0.9;
const TPA_MAX_DOSE = 90;
const TPA_VIAL = 100;
const TPA_BOLUS_SHARE = 0.1;

const SUDBURY_BANDS: Band[] = [
  { upTo: 4, tone: "ok", verdict: "Low risk of a serious cause", detail: "No serious diagnosis was found at this level in the derivation study. Imaging is usually unnecessary if there are no other red flags." },
  { upTo: 8, tone: "elevated", verdict: "Moderate risk of a serious cause", detail: "About 2 to 4% had a serious diagnosis. If a peripheral cause is uncertain, consider MRI." },
  { upTo: Infinity, tone: "alarm", verdict: "High risk of a serious cause", detail: "Up to 41% or more had a serious diagnosis. Arrange urgent evaluation and neuroimaging." },
];

const DRAGON_BANDS: Band[] = [
  { upTo: 1, tone: "ok", verdict: "Score 0 to 1", detail: "Good outcome (mRS 0 to 2) in 96%. Miserable outcome (mRS 5 to 6) in 0%." },
  { upTo: 2, tone: "ok", verdict: "Score 2", detail: "Good outcome in 88%. Miserable outcome in 2%." },
  { upTo: 3, tone: "caution", verdict: "Score 3", detail: "Good outcome in 74%. Miserable outcome in 5%." },
  { upTo: 4, tone: "caution", verdict: "Score 4", detail: "Good outcome in about 54 to 56%. Miserable outcome in about 9 to 11%." },
  { upTo: 5, tone: "elevated", verdict: "Score 5", detail: "Good outcome in about 45 to 47%. Miserable outcome in about 16 to 18%." },
  { upTo: 6, tone: "elevated", verdict: "Score 6", detail: "Good outcome in about 25 to 27%. Miserable outcome in about 31 to 33%." },
  { upTo: 7, tone: "alarm", verdict: "Score 7", detail: "Good outcome in about 12 to 14%. Miserable outcome in about 55 to 57%." },
  { upTo: 8, tone: "alarm", verdict: "Score 8", detail: "Good outcome in 0%. Miserable outcome in 70%." },
  { upTo: Infinity, tone: "alarm", verdict: "Score 9 to 10", detail: "Good outcome in 0%. Miserable outcome in 100% of the derivation cohort." },
];

const PRE_BENEFIT_LIMIT = 50;
const PRE_STUDIED_FLOOR = -24;

const calcs: Calc[] = [
  {
    slug: "breast-cancer-brain-metastasis-nomogram",
    name: "Nomogram for Brain Metastasis in Breast Cancer",
    description: "Estimates the chance that a woman with stage IV breast cancer goes on to develop brain metastases.",
    category: "oncology",
    alsoIn: ["neurology", "medicine", "pathology"],
    keywords: ["breast cancer", "brain metastasis", "nomogram", "her2", "stage iv", "graesslin"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 10, 100),
      pick("grade", "Histological grade", [["Grade 1 or 2", 0], ["Grade 3", 25]]),
      pick("receptor", "Receptor status", [["ER or PR positive, HER2 negative", 0], ["ER negative, HER2 negative", 20], ["HER2 positive", 60]]),
      num("delay", "Time from diagnosis to first metastasis", "months", 0, 360),
      pick("sites", "Metastatic sites outside the brain", [["One site", 0], ["More than one site", 35]]),
    ],
    compute: ({ age, grade, receptor, delay, sites }) => {
      const agePoints = pointsFor(Math.floor(age), BRAIN_MET_AGE_POINTS);
      const delayPoints = pointsFor(Math.floor(delay), BRAIN_MET_DELAY_POINTS);
      const score = agePoints + delayPoints + grade + receptor + sites;
      return banded(score, BRAIN_MET_BANDS, {
        rows: [["Points for age", String(agePoints)], ["Points for delay", String(delayPoints)], ["Points for grade, receptor and sites", String(grade + receptor + sites)]],
      });
    },
    guide: {
      use: "Use it in metastatic breast cancer to discuss the chance of later brain involvement and how closely to look for it.",
      method: [
        "Age gives 100 points at 10 to 14 years, falling to 0 at 95 or more.",
        "Delay to first metastasis gives 73 points at under 10 months, falling to 0 at 92 months or more.",
        "Grade 3 adds 25. HER2-positive adds 60 and ER and HER2 negative adds 20. More than one other site adds 35.",
        "The total is read off the nomogram scale as a probability, from below 4% up to 47%.",
      ],
      cautions: [
        "Points are bands read from a printed nomogram, so a patient near a band edge may sit one band away from the paper chart.",
        "Derived in patients with metastatic disease only. Not for early breast cancer.",
      ],
    },
    references: [{ text: "Graesslin O, Abdulkarim BS, Coutant C, et al. Nomogram to predict subsequent brain metastasis in patients with metastatic breast cancer. J Clin Oncol. 2010;28(12):2032-2037.", url: "https://pubmed.ncbi.nlm.nih.gov/20308667/" }],
  },
  {
    slug: "tash-score",
    name: "TASH Score (Trauma Associated Severe Hemorrhage)",
    description: "Predicts the need for massive transfusion in a bleeding trauma patient from simple bedside and laboratory findings.",
    category: "surgery",
    alsoIn: ["critical-care", "hematology", "anesthesia", "medicine"],
    keywords: ["tash", "massive transfusion", "trauma", "haemorrhage", "hemorrhage", "polytrauma"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Female", 0], ["Male", 1]]),
      pick("hemoglobin", "Haemoglobin", [["Below 7 g/dL", 8], ["Below 9 g/dL", 6], ["Below 10 g/dL", 4], ["Below 11 g/dL", 3], ["Below 12 g/dL", 2], ["12 g/dL or more", 0]]),
      pick("base_excess", "Base excess", [["Below -10 mmol/L", 4], ["Below -6 mmol/L", 3], ["Below -2 mmol/L", 1], ["-2 mmol/L or higher", 0]]),
      pick("systolic_bp", "Systolic blood pressure", [["Below 100 mmHg", 4], ["Below 120 mmHg", 1], ["120 mmHg or higher", 0]]),
      pick("heart_rate", "Heart rate", [["Above 120 beats/min", 2], ["120 beats/min or less", 0]]),
      yes("fast", "Free fluid in the abdomen on FAST", 3),
      yes("pelvic_fracture", "Clinically unstable pelvic fracture", 6),
      yes("femur_fracture", "Open or dislocated femur fracture", 3),
    ],
    compute: (values) => {
      const score = sum(values);
      const chance = 100 / (1 + Math.exp(-(TASH_INTERCEPT + TASH_SLOPE * score)));
      const { tone, verdict, detail } = bandFor(score, TASH_BANDS);
      return { value: score, unit: "points", tone, verdict, detail, rows: [["Chance of massive transfusion", `${round(chance, 1)}%`]] };
    },
    guide: {
      use: "Use it early in the care of a multiply injured, bleeding patient to decide whether to activate the massive transfusion protocol.",
      method: [
        "Add the points for sex, haemoglobin, base excess, systolic pressure, heart rate, FAST and the two fracture items.",
        "Chance of massive transfusion = 1 / (1 + e^(4.9 - 0.3 × score)).",
        "A score of 16 gives about a 50% chance.",
      ],
      cautions: [
        "It says whether the massive transfusion pathway is likely to be needed, not whether blood should be given at all.",
        "Haemoglobin and base excess may lag behind blood loss in the first minutes. Repeat the score when new results arrive.",
        "Built on German registry data. Trigger values differ between centres.",
      ],
    },
    references: [
      { text: "Yucel N, Lefering R, Maegele M, et al. Trauma Associated Severe Hemorrhage (TASH) score: probability of mass transfusion as surrogate for life threatening hemorrhage after multiple trauma. J Trauma. 2006;60(6):1228-1236.", url: "https://pubmed.ncbi.nlm.nih.gov/16766965/" },
      { text: "Maegele M, Lefering R, Wafaisade A, et al. Revalidation and update of the TASH score. Vox Sang. 2011;100(2):231-238.", url: "https://pubmed.ncbi.nlm.nih.gov/20735809/" },
    ],
  },
  {
    slug: "tdn-grade",
    name: "Therapy-Disability-Neurology (TDN) Grade",
    description: "Grades how severe an adverse event after neurosurgery was, from the treatment it needed, the disability and any new deficit.",
    category: "neurology",
    alsoIn: ["surgery", "community-medicine"],
    keywords: ["tdn", "neurosurgery", "adverse event", "complication grading", "clavien-dindo", "postoperative"],
    kind: "scale",
    fields: [
      heading("Therapy"),
      pick("therapy", "Treatment the adverse event needed", [
        ["Nothing beyond simple supportive drugs (antiemetic, antipyretic, analgesic, diuretic, electrolytes) or bedside wound opening", 0],
        ["Other drugs, blood transfusion or parenteral nutrition", 1],
        ["Surgical, endoscopic or radiological procedure", 2],
        ["Life-threatening, managed in intensive care", 3],
        ["Death", 4],
      ]),
      heading("Disability", { when: tdnAsksMore }),
      yes("d1", "Limits at least one daily activity", 1, { initial: undefined, when: tdnAsksMore }),
      yes("d2", "Limits walking or looking after own bodily needs", 1, { initial: undefined, when: (v) => tdnAsksMore(v) && v.d1 === 1 }),
      yes("d3", "Leaves the patient bedridden, needing constant help or incontinent", 1, { initial: undefined, when: (v) => tdnAsksMore(v) && v.d1 === 1 && v.d2 === 1 }),
      heading("Neurology", { when: tdnAsksNeuro }),
      yes("neuro", "Any new neurological deficit", 1, { initial: undefined, when: tdnAsksNeuro }),
    ],
    compute: ({ therapy, d1, d2, d3, neuro }) => {
      const therapyGrade = therapy + 1;
      const disabilityGrade = d3 === 1 ? 4 : d2 === 1 ? 3 : d1 === 1 ? 2 : 1;
      const neuroGrade = neuro === 1 ? 2 : 1;
      const grade = Math.max(therapyGrade, disabilityGrade, neuroGrade);
      const { tone, verdict } = TDN_TEXT[grade - 1];
      return { value: `Grade ${TDN_LABELS[grade - 1]}`, tone, verdict, rows: [["Therapy grade", TDN_LABELS[therapyGrade - 1]], ["Disability grade", TDN_LABELS[disabilityGrade - 1]], ["Neurology grade", TDN_LABELS[neuroGrade - 1]]] };
    },
    guide: {
      use: "Use it after a neurosurgical procedure to record how serious a complication was, for audit, quality work and research.",
      method: [
        "Treatment: none or simple drugs is I, other drugs or transfusion II, a procedure III, intensive care IV, death V.",
        "Disability: one daily activity limited is II, walking or self-care limited is III, bedridden or dependent is IV.",
        "A new neurological deficit is at least II.",
        "The final grade is the highest of the three.",
      ],
      cautions: [
        "Disability and deficit count only when they are new since before the operation and caused by the event.",
        "It grades the event, not how difficult the operation was or how ill the patient was beforehand.",
        "Duration of the deficit is not captured.",
      ],
    },
    references: [{ text: "Terrapon APR, Zattra CM, Voglis S, et al. Adverse events in neurosurgery: the novel therapy-disability-neurology grade. Neurosurgery. 2021;89(2):236-245.", url: "https://pubmed.ncbi.nlm.nih.gov/33887774/" }],
  },
  {
    slug: "thrive-score",
    name: "THRIVE Score for Stroke Outcome",
    description: "Estimates the chance of a good 90-day outcome after ischaemic stroke from age, stroke severity and chronic disease.",
    category: "neurology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["thrive", "thrive-c", "ischemic stroke", "stroke prognosis", "endovascular", "mrs"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 110),
      num("nihss", "NIH Stroke Scale score", "none", 0, 42, { hint: "0 to 42" }),
      yes("ht", "History of hypertension"),
      yes("db", "History of diabetes"),
      yes("af", "History of atrial fibrillation"),
      yes("lvo", "Large vessel occlusion", 1, { hint: "Leave on No if absent or unknown" }),
      pick("aspects", "ASPECTS on CT", [["Unknown", -1], ["10", 10], ["9", 9], ["8", 8], ["7", 7], ["6", 6], ["5", 5], ["4", 4], ["3", 3], ["2", 2], ["1", 1], ["0", 0]], { when: (v) => v.lvo === 1 }),
      yes("evt", "Treated with endovascular therapy", 1, { when: (v) => v.lvo === 1 }),
    ],
    compute: ({ age, nihss, ht, db, af, lvo, aspects, evt }) => {
      const score = (age >= 80 ? 2 : age >= 60 ? 1 : 0) + (nihss >= 21 ? 4 : nihss >= 11 ? 2 : 0) + ht + db + af;
      const cds = ht + db + af;
      const [c1, c2, c3] = [cds === 1 ? 1 : 0, cds === 2 ? 1 : 0, cds === 3 ? 1 : 0];
      let linear: number;
      if (lvo === 0) linear = 4.942 - 0.035 * age - 0.19 * nihss - 0.105 * c1 - 0.408 * c2 - 0.702 * c3;
      else if (aspects === -1) linear = 2.864 - 0.025 * age - 0.106 * nihss - 0.469 * c1 - 0.502 * c2 - 1.665 * c3 + 0.753 * evt;
      else linear = 1.828 - 0.031 * age - 0.097 * nihss - 0.462 * c1 - 0.419 * c2 - 1.798 * c3 + 0.848 * evt + 0.153 * aspects;
      const chance = 100 / (1 + Math.exp(-linear));
      return banded(score, THRIVE_BANDS, { rows: [["Chance of a good outcome (mRS 0 to 2 at 90 days)", `${round(chance)}%`]] });
    },
    guide: {
      use: "Use it in acute ischaemic stroke to give families and teams an early, rough idea of recovery at 3 months.",
      method: [
        "Points: age 60 to 79 is 1 and 80 or more is 2. NIHSS 11 to 20 is 2 and 21 or more is 4.",
        "Hypertension, diabetes and atrial fibrillation add 1 each. The range is 0 to 9.",
        "The percentage comes from the continuous THRIVE-c logistic equation, which uses exact age and NIHSS.",
        "Its coefficients differ when a large vessel occlusion is present, and with the ASPECTS and endovascular treatment.",
      ],
      cautions: [
        "Validated on stroke databases, not prospectively.",
        "The percentage is an estimate for groups of patients and should not decide on its own whether to treat.",
        "Treatment status is a field here because the equation needs it when an occlusion is present.",
      ],
    },
    references: [
      { text: "Flint AC, Cullen SP, Faigeles BS, Rao VA. Predicting long-term outcome after endovascular stroke treatment: the totaled health risks in vascular events score. AJNR Am J Neuroradiol. 2010;31(7):1192-1196.", url: "https://pubmed.ncbi.nlm.nih.gov/20223889/" },
      { text: "Flint AC, Kamel H, Rao VA, et al. Validation of the THRIVE score for outcome prediction in endovascular stroke treatment. Int J Stroke. 2014;9(1):32-39.", url: "https://pubmed.ncbi.nlm.nih.gov/22928705/" },
    ],
  },
  {
    slug: "alteplase-stroke-dose",
    name: "Alteplase (tPA) Dose for Ischemic Stroke",
    description: "Works out the total, bolus and infusion dose of alteplase for acute ischaemic stroke from body weight, as a double check.",
    category: "neurology",
    alsoIn: ["pharmacology", "critical-care", "medicine"],
    keywords: ["alteplase", "tpa", "thrombolysis", "stroke", "dose", "bolus"],
    kind: "equation",
    fields: [num("weight", "Weight", "weight", 30, 300)],
    compute: ({ weight }) => {
      const total = Math.min(TPA_DOSE_PER_KG * weight, TPA_MAX_DOSE);
      const bolus = total * TPA_BOLUS_SHARE;
      return {
        value: round(total, 1),
        unit: "mg",
        tone: "info",
        verdict: "Total alteplase dose",
        detail: weight > TPA_MAX_DOSE / TPA_DOSE_PER_KG ? "The dose is capped at 90 mg, reached at about 100 kg." : undefined,
        rows: [
          ["Bolus over 1 minute", `${round(bolus, 1)} mg`],
          ["Infusion over 60 minutes", `${round(total - bolus, 1)} mg`],
          ["Left over from a 100 mg vial", `${round(TPA_VIAL - total, 1)} mg`],
        ],
      };
    },
    guide: {
      use: "Use it to check an alteplase order for acute ischaemic stroke. It is not the main way to order the drug.",
      method: ["Total dose = 0.9 mg/kg, up to 90 mg.", "10% as a bolus over 1 minute, the rest over 60 minutes.", "Left over = 100 mg vial minus the total dose."],
      cautions: [
        "For ischaemic stroke only. The dose differs in coronary syndromes and pulmonary embolism.",
        "Some drug stays in the tubing, so flush with saline after the infusion as local practice sets.",
        "Follow the product label and the stroke team's protocol.",
      ],
    },
    references: [{ text: "Alteplase (Activase) prescribing information, Genentech.", url: "https://www.accessdata.fda.gov/drugsatfda_docs/label/2015/103172s5203lbl.pdf" }],
  },
  {
    slug: "sudbury-vertigo-risk-score",
    name: "Sudbury Vertigo Risk Score",
    description: "Sorts adults with acute vertigo in the emergency department by their risk of a serious central cause.",
    category: "neurology",
    alsoIn: ["ent", "medicine", "critical-care"],
    keywords: ["vertigo", "dizziness", "stroke", "posterior circulation", "emergency", "bppv"],
    kind: "score",
    fields: [
      yes("male", "Male sex", 1, { initial: undefined }),
      yes("age", "Older than 65 years", 1, { initial: undefined }),
      yes("diabetes", "Diabetes"),
      yes("hypertension", "Hypertension", 3),
      yes("motor_sensory", "Motor or sensory deficit", 5),
      yes("cerebellar", "Cerebellar sign", 6, { hint: "Double vision, slurred speech, trouble swallowing, poor limb coordination or ataxia" }),
      yes("bppv", "Clinical diagnosis of BPPV", -5, { hint: "Lowers the score" }),
    ],
    bands: SUDBURY_BANDS,
    guide: {
      use: "Use it in adults aged 18 or over seen within 14 days of acute vertigo, dizziness or imbalance, before deciding on neuroimaging.",
      method: ["Male 1, age over 65 1, diabetes 1, hypertension 3.", "Motor or sensory deficit 5, cerebellar sign 6.", "BPPV diagnosed subtracts 5."],
      cautions: [
        "Only for alert (GCS 15), stable patients without recent head or neck injury, syncope or active cancer.",
        "Deficits must be looked for on a focused neurological exam, or the risk is underestimated.",
        "Developed and checked in Canadian emergency departments. Elsewhere it is less certain.",
      ],
    },
    references: [
      { text: "Ohle R, Savage DW, Roy D, et al. Development of a clinical risk score to risk stratify for a serious cause of vertigo in patients presenting to the emergency department. Ann Emerg Med. 2025;85(2):122-131.", url: "https://pubmed.ncbi.nlm.nih.gov/39093245/" },
      { text: "van Patot ET, Roy D, Baraku E, et al. Validation of the Sudbury Vertigo Risk Score. Acad Emerg Med. 2025.", url: "https://pubmed.ncbi.nlm.nih.gov/40070159/" },
    ],
  },
  {
    slug: "dragon-score",
    name: "DRAGON Score for Stroke Outcome After Thrombolysis",
    description: "Predicts the 3-month outcome of ischaemic stroke patients about to receive intravenous alteplase.",
    category: "neurology",
    alsoIn: ["critical-care", "medicine", "radiology"],
    keywords: ["dragon", "thrombolysis", "alteplase", "stroke outcome", "mrs", "hyperdense artery"],
    kind: "score",
    fields: [
      pick("cerebral_artery", "Hyperdense cerebral artery or early infarct signs on CT", [["Neither", 0], ["One of the two", 1], ["Both", 2]], { initial: 0 }),
      yes("mrs_prestroke", "Rankin score above 1 before the stroke"),
      pick("age", "Age", [["Under 65", 0], ["65 to 79", 1], ["80 or older", 2]]),
      yes("glucose", "Baseline glucose above 144 mg/dL (8 mmol/L)"),
      yes("treatment_onset", "Treatment starting more than 90 minutes after onset"),
      pick("baseline_nihss", "Baseline NIHSS", [["0 to 4", 0], ["5 to 9", 1], ["10 to 15", 2], ["16 or more", 3]], { initial: 0 }),
    ],
    bands: DRAGON_BANDS,
    guide: {
      use: "Use it just before thrombolysis, from data available on arrival, to estimate who will recover well and who will do badly at 3 months.",
      method: ["Add the six items, from 0 to 10.", "Good outcome means mRS 0 to 2 at 90 days. Miserable outcome means mRS 5 to 6."],
      cautions: [
        "Derived in patients treated with intravenous alteplase. It was not studied in basilar artery occlusion.",
        "It should not be used to withhold treatment.",
        "Percentages are from the derivation cohort, with ranges where a later cohort differed.",
      ],
    },
    references: [
      { text: "Strbian D, Meretoja A, Ahlhelm FJ, et al. Predicting outcome of IV thrombolysis-treated ischemic stroke patients: the DRAGON score. Neurology. 2012;78(6):427-432.", url: "https://pubmed.ncbi.nlm.nih.gov/22311929/" },
      { text: "Strbian D, Seiffge DJ, Breuer L, et al. Validation of the DRAGON score in 12 stroke centers in anterior and posterior circulation. Stroke. 2013;44(10):2718-2721." },
    ],
  },
  {
    slug: "bjh-dysphagia-screen",
    name: "Barnes-Jewish Hospital Stroke Dysphagia Screen (BJH-SDS)",
    description: "Bedside swallowing screen after stroke that a non-specialist can use to decide who needs a speech pathologist.",
    category: "neurology",
    alsoIn: ["medicine", "critical-care", "ent"],
    keywords: ["dysphagia", "swallowing", "stroke", "aspiration", "water swallow test", "bjh-sds"],
    kind: "criteria",
    fields: [
      heading("Screening questions"),
      yes("glasgow_coma_scale_13", "Glasgow Coma Scale below 13"),
      yes("facial", "Facial asymmetry or weakness"),
      yes("tongue", "Tongue asymmetry or weakness"),
      yes("palatal", "Palatal asymmetry or weakness"),
      heading("3 oz (90 mL) water test", { hint: "Only if all four answers above are No.", when: (v) => v.glasgow_coma_scale_13 + v.facial + v.tongue + v.palatal === 0 }),
      yes("aspiration_signs", "Throat clearing, cough or voice change during the drinks or 1 minute after", 1, {
        initial: undefined,
        optional: true,
        when: (v) => v.glasgow_coma_scale_13 + v.facial + v.tongue + v.palatal === 0,
      }),
    ],
    compute: ({ glasgow_coma_scale_13, facial, tongue, palatal, aspiration_signs }) => {
      if (glasgow_coma_scale_13 + facial + tongue + palatal > 0) return { value: "Refer", tone: "alarm", verdict: "Refer to speech pathology: stop the screen here" };
      if (aspiration_signs === undefined) return { value: "Water test", tone: "info", verdict: "Give the water test and record whether any signs appear" };
      return aspiration_signs === 1
        ? { value: "Refer", tone: "alarm", verdict: "Refer to speech pathology: signs of aspiration on the water test" }
        : { value: "Passed", tone: "ok", verdict: "Screen passed: a regular diet may be started" };
    },
    guide: {
      use: "Use it in acute stroke, before the first food or drink by mouth, when a speech pathologist is not immediately available.",
      method: [
        "Any one of the four bedside findings means refer, with no water test.",
        "If all four are absent, the patient drinks 3 oz of water in sequential sips.",
        "Cough, throat clearing or a changed voice during or 1 minute after means refer. Otherwise a regular diet can start.",
      ],
      cautions: [
        "Sensitivity was 94% for dysphagia and 95% for aspiration, but specificity was only 66% and 50%, so some patients are referred who swallow safely.",
        "In the validation study the speech assessment came up to 24 hours after the screen.",
      ],
    },
    references: [
      { text: "Edmiaston J, Connor LT, Loehr L, Nassief A. Validation of a dysphagia screening tool in acute stroke patients. Am J Crit Care. 2010;19(4):357-364.", url: "https://pubmed.ncbi.nlm.nih.gov/19875722/" },
      { text: "Donovan NJ, Daniels SK, Edmiaston J, et al. Dysphagia screening: state of the art. Stroke. 2013;44(4):e24-e31.", url: "https://www.ahajournals.org/doi/10.1161/STR.0b013e3182877f57" },
    ],
  },
  {
    slug: "pre-score-endovascular",
    name: "Pittsburgh Response to Endovascular Therapy (PRE) Score",
    description: "Flags patients with an anterior circulation large vessel occlusion who are unlikely to gain from endovascular thrombectomy.",
    category: "neurology",
    alsoIn: ["radiology", "critical-care", "medicine"],
    keywords: ["pre score", "thrombectomy", "endovascular", "large vessel occlusion", "aspects", "nihss"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 110),
      num("nih", "NIHSS score", "none", 0, 42),
      num("asp", "ASPECTS", "none", 0, 10),
    ],
    compute: ({ age, nih, asp }) => {
      const score = round(age + 2 * nih - 10 * asp);
      if (score >= PRE_BENEFIT_LIMIT) return { value: score, tone: "alarm", verdict: "Not likely to benefit from endovascular therapy", detail: "In the derivation data, good outcome and final infarct size did not improve with successful reperfusion at this level." };
      if (score < PRE_STUDIED_FLOOR) return { value: score, tone: "ok", verdict: "Likely to benefit if reperfusion is achieved", detail: "This score is lower than the range studied, so the finding is an extension of the published one." };
      return { value: score, tone: "ok", verdict: "Likely to benefit if reperfusion is achieved", detail: "Benefit applies when good reperfusion (TICI 2b or 3) is reached." };
    },
    guide: {
      use: "Use it for adults seen within 8 hours with an internal carotid, M1 or M2 occlusion, together with the rest of the thrombectomy assessment.",
      method: ["PRE = age + 2 × NIHSS − 10 × ASPECTS.", "From -24 to 49: likely to benefit if reperfusion succeeds.", "50 or more: unlikely to benefit."],
      cautions: [
        "ASPECTS has only moderate agreement between readers.",
        "It ignores the patient's function before the stroke and perfusion imaging.",
        "Tested with older devices. Newer trials may support treating more patients.",
      ],
    },
    references: [
      { text: "Rangaraju S, Aghaebrahim A, Streib C, et al. Pittsburgh Response to Endovascular therapy (PRE) score: optimizing patient selection for endovascular therapy for large vessel occlusion strokes. J Neurointerv Surg. 2015;7(11):783-788.", url: "https://jnis.bmj.com/content/7/11/783.long" },
      { text: "Raza SA, Xiang B, Jovin TG, et al. Pittsburgh response to endovascular therapy score as a pre-treatment prognostic tool: external validation in Trevo2. Int J Stroke. 2017." },
    ],
  },
];

export default calcs;
