/** Neurology scores (SAH, ICH, head injury outcome, stroke scales, headache), plus cardiac and cancer risk tools. */
import { banded, logistic, num, pick, round, sum, yes } from "../kit";
import type { Band, Calc } from "../types";

// EuroSCORE II (Nashef 2012): logistic model, full-precision coefficients.
const EURO_INTERCEPT = -5.324537;
const EURO_AGE_COEFFICIENT = 0.0285181;
const EURO_AGE_FREE_YEARS = 60;
const EURO_OTHER_IDS = ["sex", "diabetes", "pulmonary", "neuro", "renal", "one", "nyha", "ccs", "eca", "previous", "endo", "lv", "mi", "sbp", "urgency", "weight", "aorta"] as const;

// GRACE in-hospital model (Granger 2003): [exclusive upper limit, points]; the last step has no limit.
type Steps = readonly (readonly [limit: number, points: number])[];
const GRACE_AGE: Steps = [[30, 0], [40, 8], [50, 25], [60, 41], [70, 58], [80, 75], [90, 91], [Infinity, 100]];
const GRACE_HEART_RATE: Steps = [[50, 0], [70, 3], [90, 9], [110, 15], [150, 24], [200, 38], [Infinity, 46]];
const GRACE_SYSTOLIC: Steps = [[80, 58], [100, 53], [120, 43], [140, 34], [160, 24], [200, 10], [Infinity, 0]];
const GRACE_CREATININE: Steps = [[0.4, 1], [0.8, 4], [1.2, 7], [1.6, 10], [2, 13], [4, 21], [Infinity, 28]];
const GRACE_KILLIP_POINTS: Record<number, number> = { 1: 0, 2: 20, 3: 39, 4: 59 };
const GRACE_ARREST_POINTS = 39;
const GRACE_ST_POINTS = 28;
const GRACE_ENZYME_POINTS = 14;
const GRACE_LOW_MAX = 108;
const GRACE_INTERMEDIATE_MAX = 140;
// Nomogram readings: [score, in-hospital death %].
const GRACE_NOMOGRAM: readonly (readonly [number, number])[] = [
  [60, 0.2], [70, 0.3], [80, 0.4], [90, 0.6], [100, 0.8], [110, 1.1], [120, 1.6], [130, 2.1], [140, 2.9], [150, 3.9],
  [160, 5.4], [170, 7.3], [180, 9.8], [190, 13], [200, 18], [210, 23], [220, 29], [230, 36], [240, 44], [250, 52],
];

const pointsFor = (value: number, steps: Steps): number => (steps.find(([limit]) => value < limit) ?? steps[steps.length - 1])[1];

function graceNomogramReading(score: number): string {
  const first = GRACE_NOMOGRAM[0];
  const last = GRACE_NOMOGRAM[GRACE_NOMOGRAM.length - 1];
  if (score <= first[0]) return `${first[1]}% or less`;
  if (score >= last[0]) return `${last[1]}% or more`;
  const index = Math.floor(score / 10) - GRACE_NOMOGRAM[0][0] / 10;
  const [low, high] = [GRACE_NOMOGRAM[index], GRACE_NOMOGRAM[index + 1]];
  return score === low[0] ? `about ${low[1]}%` : `${low[1]}% to ${high[1]}%`;
}

// GCS-Pupils (Brennan 2018): [death at 6 months %, unfavourable outcome at 6 months %] for scores 1 to 15.
const GCS_PUPILS_OUTCOMES: readonly (readonly [number, number])[] = [
  [74.45, 89.59], [64.62, 85.22], [40.92, 65.53], [39.47, 68.9], [32.57, 57.75], [24.97, 46.26], [19.17, 37.2], [20.04, 33.55],
  [18.75, 30.32], [17.35, 28.88], [11.6, 21.81], [9.43, 19.92], [7.07, 15.85], [5.64, 14.39], [2.54, 11.75],
];
const gcsPupilsBands: Band[] = GCS_PUPILS_OUTCOMES.map(([death, poor], index) => ({
  upTo: index + 1 === GCS_PUPILS_OUTCOMES.length ? Infinity : index + 1,
  tone: death >= 40 ? "alarm" : death >= 18 ? "elevated" : death >= 9 ? "caution" : "ok",
  verdict: `Death at 6 months about ${death.toFixed(2)}%`,
  detail: `About ${poor.toFixed(2)}% are dead, vegetative or severely disabled at 6 months.`,
}));

// HFA-ICOS, RAF and MEK inhibitors. Medium factors carry 1 or 2 points.
const HFA_VERY_HIGH = ["a"] as const;
const HFA_HIGH = ["b", "c", "d", "m"] as const;
const HFA_MEDIUM_POINTS: Record<string, number> = { e: 2, f: 1, g: 2, h: 2, i: 1, j: 2, k: 1, l: 1, n: 2, o: 1, p: 1 };
const HFA_HIGH_POINTS = 5;
const HFA_MEDIUM_POINTS_FROM = 2;

const MASCC_LOW_FROM = 21;
const MIDAS_DAY_LIMIT = 92;

const gradeNames = ["I", "II", "III", "IV", "V"] as const;

const hintExtras = { initial: 0 } as const;

const calcs: Calc[] = [
  {
    slug: "delta-p-score",
    name: "DELTA-P Score for Lung Cancer in LEMS",
    description: "Six-item score that estimates the chance of small cell lung cancer in Lambert-Eaton myasthenic syndrome and guides screening.",
    category: "neurology",
    alsoIn: ["oncology", "pulmonology"],
    keywords: ["delta-p", "lems", "lambert-eaton", "small cell lung cancer", "paraneoplastic", "screening"],
    kind: "score",
    fields: [
      yes("q1", "Bulbar weakness", 1, { hint: "Slurred speech, trouble swallowing or chewing, or weak neck" }),
      pick("q2", "Erectile dysfunction", [["Female", 0], ["Male, absent", 0], ["Male, present", 1]], hintExtras),
      pick("q3", "Weight loss", [["None, or under 5%", 0], ["5% or more", 1]], hintExtras),
      yes("q4", "Smoking at onset of symptoms"),
      pick("q5", "Age at onset", [["Under 50 years", 0], ["50 years or older", 1]], hintExtras),
      pick("q6", "Karnofsky performance score", [["70 to 100", 0], ["0 to 60", 1]], hintExtras),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Low risk of small cell lung cancer", detail: "Screening can stop after two adequate negative screens: the second about 6 months after the first." },
      { upTo: 2, tone: "caution", verdict: "Intermediate risk of small cell lung cancer", detail: "After a negative first screen, repeat every 6 months for at least 2 years." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk of small cell lung cancer", detail: "After a negative first screen, repeat at 3 months, then every 6 months for at least 2 years." },
    ],
    guide: {
      use: "Use it in a patient with Lambert-Eaton myasthenic syndrome, mainly after a first negative cancer screen, to plan how long to keep looking for small cell lung cancer.",
      method: ["Add 1 point for each: bulbar weakness, erectile dysfunction in men, weight loss of 5% or more, smoking at onset, onset at 50 or older, Karnofsky 60 or lower.", "Total 0 to 6."],
      cautions: [
        "It targets small cell lung cancer only, not other cancers linked to LEMS.",
        "It was built in Dutch and British patients, so it may fit other groups less well.",
        "The risk percentage for each score is not reproduced here.",
      ],
    },
    references: [
      { text: "Titulaer MJ, Maddison P, Sont JK, et al. J Clin Oncol. 2011;29(7):902-908.", url: "https://pubmed.ncbi.nlm.nih.gov/21245427/" },
      { text: "Maddison P, Lipka AF, Gozzard P, et al. Sci Rep. 2020;10(1):10546.", url: "https://pubmed.ncbi.nlm.nih.gov/32601396/" },
    ],
  },
  {
    slug: "euroscore-ii",
    name: "EuroSCORE II",
    description: "Predicted in-hospital mortality for an adult having major cardiac surgery, from patient, heart and operation factors.",
    category: "cardiology",
    alsoIn: ["surgery", "anesthesia", "community-medicine"],
    keywords: ["euroscore", "euroscore ii", "cardiac surgery", "operative mortality", "cabg", "valve surgery"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 16, 110),
      pick("sex", "Sex", [["Male", 0], ["Female", 0.2196434]]),
      yes("diabetes", "Diabetes treated with insulin", 0.3542749),
      yes("pulmonary", "Chronic pulmonary dysfunction", 0.1886564, { hint: "Long-term bronchodilators or steroids for lung disease" }),
      yes("neuro", "Neurological or musculoskeletal dysfunction that severely limits mobility", 0.2407181),
      pick(
        "renal",
        "Kidney function (Cockcroft-Gault creatinine clearance)",
        [["Above 85 mL/min", 0], ["51 to 85 mL/min", 0.303553], ["50 mL/min or less", 0.8592256], ["On dialysis, whatever the creatinine", 0.6421508]],
        { initial: 0 },
      ),
      yes("one", "Critical state before the operation", 1.086517, {
        hint: "During this admission and before the operation: a life-threatening rhythm or resuscitated arrest, chest compressions, ventilation, inotropes, IABP or VAD support, or acute renal failure with anuria or urine output below 10 mL/h",
      }),
      pick(
        "nyha",
        "NYHA class",
        [["I: no symptoms on moderate exertion", 0], ["II: symptoms on moderate exertion", 0.1070545], ["III: symptoms on light exertion", 0.2958358], ["IV: symptoms at rest", 0.5597929]],
        { initial: 0 },
      ),
      yes("ccs", "Angina class 4 (CCS)", 0.2226147, { hint: "Angina at rest, or unable to do any activity without angina" }),
      yes("eca", "Extracardiac arteriopathy", 0.5360268, {
        hint: "Claudication, carotid occlusion or stenosis over 50%, amputation for arterial disease, or a past or planned operation on the abdominal aorta, limb arteries or carotids",
      }),
      yes("previous", "Previous cardiac surgery", 1.118599, { hint: "One or more earlier major cardiac operations that opened the pericardium" }),
      yes("endo", "Active endocarditis", 0.6194522, { hint: "Still on antibiotics for it at the time of surgery" }),
      pick(
        "lv",
        "Left ventricular function",
        [["Good: LVEF 51% or more", 0], ["Moderate: LVEF 31 to 50%", 0.3150652], ["Poor: LVEF 21 to 30%", 0.8084096], ["Very poor: LVEF 20% or less", 0.9346919]],
        { initial: 0 },
      ),
      yes("mi", "Recent myocardial infarction", 0.1528943, { hint: "Within 90 days before the operation" }),
      pick("sbp", "Pulmonary artery systolic pressure", [["Under 31 mmHg", 0], ["31 to 54 mmHg", 0.1788899], ["55 mmHg or more", 0.3491475]], { initial: 0 }),
      pick(
        "urgency",
        "Urgency",
        [["Elective", 0], ["Urgent", 0.3174673], ["Emergency", 0.7039121], ["Salvage", 1.362947]],
        {
          initial: 0,
          hint: "Urgent: needs surgery in this admission for medical reasons and cannot go home first. Emergency: operation before the start of the next working day. Salvage: external CPR on the way to theatre or before induction",
        },
      ),
      pick(
        "weight",
        "Extent of the operation",
        [
          ["Isolated CABG", 0],
          ["One major procedure other than CABG", 0.0062118],
          ["Two major procedures", 0.5521478],
          ["Three or more major procedures", 0.9724533],
        ],
        { initial: 0, hint: "Counts as three or more: aortic root replacement with valve work, coronary reimplantation, or root plus ascending aorta replacement" },
      ),
      yes("aorta", "Surgery on the thoracic aorta", 0.6527205),
    ],
    compute: (values) => {
      const ageTerm = values.age <= EURO_AGE_FREE_YEARS ? 1 : Math.floor(values.age) - (EURO_AGE_FREE_YEARS - 1);
      const linear = EURO_INTERCEPT + EURO_AGE_COEFFICIENT * ageTerm + EURO_OTHER_IDS.reduce((total, id) => total + values[id], 0);
      const risk = round(logistic(linear), 2);
      return {
        value: risk,
        unit: "%",
        tone: "info",
        verdict: `Predicted in-hospital mortality ${risk}%`,
        detail: "This is a model estimate for a group of similar patients. Use it with the whole clinical picture.",
        rows: [["Linear predictor", String(round(linear, 3))]],
      };
    },
    guide: {
      use: "Use it before adult cardiac surgery, such as CABG, valve surgery or combined operations, to estimate in-hospital mortality.",
      method: [
        "Predicted mortality = e^y ÷ (1 + e^y).",
        "y = −5.324537 + sum of coefficients.",
        "Age: x = 1 up to 60, then +1 for each year; the term is 0.0285181 × x.",
        "Other factors add their coefficients, for example female 0.2196434, previous cardiac surgery 1.118599.",
      ],
      cautions: [
        "It estimates risk for a group, not the outcome for one patient.",
        "Option values are the full coefficients from the paper; the source page rounds them.",
        "Other variables that are not in the model should also shape the decision.",
      ],
    },
    references: [
      { text: "Nashef SAM, Roques F, Sharples LD, et al. Eur J Cardiothorac Surg. 2012;41(4):734-744.", url: "https://pubmed.ncbi.nlm.nih.gov/22378855/" },
      { text: "Chalmers J, Pullan M, Fabri B, et al. Eur J Cardiothorac Surg. 2013;43(4):688-694.", url: "https://pubmed.ncbi.nlm.nih.gov/22833541/" },
    ],
  },
  {
    slug: "fisher-grade-sah",
    name: "Fisher Grade for Subarachnoid Haemorrhage",
    description: "Grades the amount and spread of blood on the first CT in aneurysmal subarachnoid haemorrhage to gauge vasospasm risk.",
    category: "neurology",
    alsoIn: ["radiology", "critical-care", "surgery"],
    keywords: ["fisher scale", "subarachnoid hemorrhage", "sah", "vasospasm", "aneurysm", "ct"],
    kind: "scale",
    fields: [
      pick("fisher", "Blood on CT", [
        ["No subarachnoid blood seen", 1],
        ["Diffuse blood or layers thinner than 1 mm", 2],
        ["Clot or vertical layer thicker than 1 mm", 3],
        ["Intracerebral or intraventricular clot, with diffuse or no subarachnoid blood", 4],
      ]),
    ],
    compute: ({ fisher }) =>
      (
        [
          { value: "Grade 1", tone: "ok", verdict: "Low vasospasm risk", detail: "Reported vasospasm rates in series ranged from 0 to 21%." },
          { value: "Grade 2", tone: "ok", verdict: "Low vasospasm risk", detail: "Reported rates ranged from 0 to 25%." },
          { value: "Grade 3", tone: "alarm", verdict: "Vasospasm risk low to high, highest of the four grades", detail: "Reported rates ranged from 23 to 96%." },
          { value: "Grade 4", tone: "elevated", verdict: "Vasospasm risk low to moderate", detail: "Reported rates ranged from 0 to 35%." },
        ] as const
      )[fisher - 1],
    guide: {
      use: "Use it on the first CT of an aneurysmal SAH to describe the blood pattern and its link to delayed vasospasm.",
      method: ["Choose the one description that fits the CT: grade 1 to 4."],
      cautions: [
        "Rates differ widely between studies, so do not quote a single figure.",
        "It ignores thick cisternal blood and intraventricular blood as risk factors, and the Modified Fisher scale is often preferred.",
        "It is based on CT alone and must not be the only basis for care decisions.",
      ],
    },
    references: [
      { text: "Fisher CM, Kistler JP, Davis JM. Neurosurgery. 1980;6(1):1-9.", url: "https://pubmed.ncbi.nlm.nih.gov/7354892/" },
      { text: "Kistler JP, Crowell RM, Davis KR, et al. Neurology. 1983;33(4):424-436.", url: "https://pubmed.ncbi.nlm.nih.gov/6682190/" },
    ],
  },
  {
    slug: "func-score-ich",
    name: "FUNC Score for Intracerebral Haemorrhage",
    description: "Chance of functional independence at 90 days after a primary intracerebral haemorrhage, from five admission findings.",
    category: "neurology",
    alsoIn: ["critical-care", "surgery"],
    keywords: ["func score", "intracerebral hemorrhage", "ich", "functional independence", "prognosis"],
    kind: "score",
    fields: [
      pick("ichvol", "Haematoma volume", [["Under 30 cm³", 4], ["30 to 60 cm³", 2], ["Over 60 cm³", 0]]),
      pick("age", "Age", [["Under 70 years", 2], ["70 to 79 years", 1], ["80 years or older", 0]]),
      pick("location", "Location of the bleed", [["Lobar", 2], ["Deep", 1], ["Infratentorial", 0]]),
      pick("gcs", "GCS on admission", [["9 or more", 2], ["8 or less", 0]]),
      pick("cog", "Cognitive impairment before the bleed", [["No", 1], ["Yes", 0]]),
    ],
    bands: [
      { upTo: 4, tone: "alarm", verdict: "Independence at 90 days was not seen in this range", detail: "0% of patients with scores of 4 or below were independent at 90 days." },
      { upTo: 7, tone: "elevated", verdict: "About 13% independent at 90 days", detail: "About 29% of survivors." },
      { upTo: 8, tone: "caution", verdict: "About 42% independent at 90 days", detail: "About 48% of survivors." },
      { upTo: 10, tone: "ok", verdict: "About 66% independent at 90 days", detail: "About 75% of survivors." },
      { upTo: Infinity, tone: "ok", verdict: "About 82% independent at 90 days", detail: "About 95% of survivors." },
    ],
    guide: {
      use: "Use it once, when primary ICH is diagnosed, to inform talks about goals of care. It does not track change over time.",
      method: ["Volume: under 30 cm³ 4, 30 to 60 cm³ 2, over 60 cm³ 0.", "Age: under 70 2, 70 to 79 1, 80 or more 0.", "Location: lobar 2, deep 1, infratentorial 0.", "GCS 9 or more 2, 8 or less 0. No earlier cognitive impairment 1.", "Total 0 to 11."],
      cautions: [
        "Only for primary ICH, not trauma, tumour, vascular malformation, vasculitis, bleeding disorder or INR above 3.",
        "Do not decide on withdrawing care from the score alone.",
        "Functional independence means a good functional state on the study scale at 90 days.",
      ],
    },
    references: [
      { text: "Rost NS, Smith EE, Chang Y, et al. Stroke. 2008;39(8):2304-2309.", url: "https://doi.org/10.1161/STROKEAHA.107.512202" },
      { text: "Garrett JS, Zarghouni M, Layton KF, Graybeal D, Daoud YA. Neurocrit Care. 2013;19(3):329-335.", url: "https://pubmed.ncbi.nlm.nih.gov/24132566/" },
    ],
  },
  {
    slug: "gcs-pupils-score",
    name: "GCS-Pupils Score (GCS-P)",
    description: "Glasgow Coma Scale adjusted for pupil reactivity, with 6-month death and poor-outcome rates after traumatic brain injury.",
    category: "neurology",
    alsoIn: ["critical-care", "surgery", "forensic-medicine"],
    keywords: ["gcs-p", "gcs pupils", "traumatic brain injury", "tbi", "prognosis", "pupil reactivity"],
    kind: "score",
    fields: [
      pick("eye", "Eye response", [
        ["Opens eyes spontaneously", 4],
        ["Opens eyes to voice", 3],
        ["Opens eyes to pain", 2],
        ["No eye opening", 1],
        ["Cannot be assessed", 1],
      ]),
      pick("verbal", "Verbal response", [
        ["Oriented", 5],
        ["Confused", 4],
        ["Inappropriate words", 3],
        ["Incomprehensible sounds", 2],
        ["No verbal response", 1],
        ["Intubated", 1],
      ]),
      pick("motor", "Motor response", [
        ["Obeys commands", 6],
        ["Localises pain", 5],
        ["Withdraws from pain", 4],
        ["Flexion to pain", 3],
        ["Extension to pain", 2],
        ["No motor response", 1],
      ]),
      pick("pupil", "Pupil reaction to light", [
        ["Neither pupil reacts", -2],
        ["One pupil does not react", -1],
        ["Both pupils react", 0],
      ]),
    ],
    bands: gcsPupilsBands,
    guide: {
      use: "Use it in traumatic brain injury to add pupil findings to the GCS, which helps most at very low GCS.",
      method: ["GCS = eye + verbal + motor (3 to 15).", "GCS-P = GCS minus the pupil score: 2 if neither pupil reacts, 1 if one does not, 0 if both react.", "Eye closed by swelling and intubation score 1, as in the source."],
      cautions: [
        "It was derived retrospectively from the IMPACT and CRASH databases.",
        "It adds to the GCS and does not replace its use to follow a patient over time.",
        "The percentages come from the groups studied and do not fit every patient.",
      ],
    },
    references: [{ text: "Brennan PM, Murray GD, Teasdale GM. J Neurosurg. 2018;128(6):1612-1620.", url: "https://pubmed.ncbi.nlm.nih.gov/29631516/" }],
  },
  {
    slug: "grace-score",
    name: "GRACE ACS Risk Score (in-hospital)",
    description: "Points score for in-hospital death in acute coronary syndrome from age, vitals, creatinine, Killip class and three findings.",
    category: "cardiology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["grace", "acute coronary syndrome", "nstemi", "mortality risk", "killip", "risk stratification"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 110),
      num("heart_rate", "Heart rate", "bpm", 20, 250),
      num("systolic_blood_pressure", "Systolic blood pressure", "mmHg", 30, 300),
      num("creatinine", "Serum creatinine", "creatinine", 0.1, 30),
      yes("cardiac_arrest", "Cardiac arrest at admission", 1, { initial: undefined }),
      yes("st_segment_deviation", "ST-segment deviation on the ECG", 1, { initial: undefined }),
      yes("elevated_cardiac_enzymes", "Raised cardiac enzymes or troponin", 1, { initial: undefined }),
      pick("signs_symptoms", "Killip class", [
        ["I: no heart failure", 1],
        ["II: crackles or raised JVP", 2],
        ["III: pulmonary oedema", 3],
        ["IV: cardiogenic shock", 4],
      ]),
    ],
    compute: (values) => {
      const score =
        pointsFor(values.age, GRACE_AGE) +
        pointsFor(values.heart_rate, GRACE_HEART_RATE) +
        pointsFor(values.systolic_blood_pressure, GRACE_SYSTOLIC) +
        pointsFor(values.creatinine, GRACE_CREATININE) +
        GRACE_KILLIP_POINTS[values.signs_symptoms] +
        values.cardiac_arrest * GRACE_ARREST_POINTS +
        values.st_segment_deviation * GRACE_ST_POINTS +
        values.elevated_cardiac_enzymes * GRACE_ENZYME_POINTS;
      const rows: [string, string][] = [["In-hospital death, nomogram", graceNomogramReading(score)]];
      if (score <= GRACE_LOW_MAX) return { value: score, unit: "points", tone: "ok", verdict: "Low risk: in-hospital death under 1%", rows };
      if (score <= GRACE_INTERMEDIATE_MAX) return { value: score, unit: "points", tone: "elevated", verdict: "Intermediate risk: in-hospital death 1 to 3%", rows };
      return {
        value: score,
        unit: "points",
        tone: "alarm",
        verdict: "High risk: in-hospital death over 3%",
        detail: "A score above 140 supports an early invasive strategy in guidelines. In STEMI it must not delay reperfusion.",
        rows,
      };
    },
    guide: {
      use: "Use it in confirmed acute coronary syndrome to grade in-hospital risk and support the timing of invasive care.",
      method: [
        "Add points for age (0 to 100), heart rate (0 to 46), systolic pressure (0 to 58), creatinine (1 to 28) and Killip class (0 to 59).",
        "Add 39 for cardiac arrest, 28 for ST deviation and 14 for raised enzymes.",
        "Risk groups: 108 or less low, 109 to 140 intermediate, above 140 high.",
      ],
      cautions: [
        "This is the in-hospital model. Six-month mortality uses other point values that could not be confirmed, so it is not computed here.",
        "Do not use it for undifferentiated chest pain before ACS is diagnosed.",
        "It leaves out frailty and other illnesses, and calibration can drift between settings.",
      ],
    },
    references: [
      { text: "Granger CB, Goldberg RJ, Dabbous O, et al. Arch Intern Med. 2003;163(19):2345-2353.", url: "https://pubmed.ncbi.nlm.nih.gov/14581255/" },
      { text: "Fox KAA, Dabbous OH, Goldberg RJ, et al. BMJ. 2006;333(7578):1091.", url: "https://pubmed.ncbi.nlm.nih.gov/17032691/" },
      { text: "Byrne RA, Rossello X, Coughlan JJ, et al. Eur Heart J. 2023;44(38):3720-3826.", url: "https://pubmed.ncbi.nlm.nih.gov/37622654/" },
    ],
  },
  {
    slug: "hat-score-thrombolysis",
    name: "HAT Score (Haemorrhage After Thrombolysis)",
    description: "Risk of haemorrhage after IV thrombolysis for stroke from diabetes or glucose, NIHSS and early CT hypodensity.",
    category: "neurology",
    alsoIn: ["pharmacology", "critical-care", "medicine"],
    keywords: ["hat score", "thrombolysis", "tpa", "alteplase", "symptomatic ich", "stroke"],
    kind: "score",
    fields: [
      yes("hist", "Diabetes, or first glucose above 200 mg/dL (11.1 mmol/L)"),
      pick("nihss_score", "NIHSS before treatment", [["Below 15", 0], ["15 to 19", 1], ["20 or more", 2]], { initial: 0 }),
      pick("hypodensity", "Clearly visible hypodensity on the first CT", [["None", 0], ["Yes, under one third of the MCA territory", 1], ["Yes, one third or more of the MCA territory", 2]], { initial: 0 }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Symptomatic haemorrhage about 2%", detail: "Any haemorrhage about 6%, fatal haemorrhage 0%." },
      { upTo: 1, tone: "caution", verdict: "Symptomatic haemorrhage about 5%", detail: "Any haemorrhage about 16%, fatal haemorrhage about 3%." },
      { upTo: 2, tone: "elevated", verdict: "Symptomatic haemorrhage about 10%", detail: "Any haemorrhage about 23%, fatal haemorrhage about 7%." },
      { upTo: 3, tone: "elevated", verdict: "Symptomatic haemorrhage about 15%", detail: "Any haemorrhage about 36%, fatal haemorrhage about 6%." },
      { upTo: Infinity, tone: "alarm", verdict: "Symptomatic haemorrhage about 44%", detail: "Any haemorrhage about 78%, fatal haemorrhage about 33%." },
    ],
    guide: {
      use: "Use it in borderline thrombolysis decisions, and to decide who needs the closest monitoring after treatment.",
      method: ["Diabetes or glucose above 200 mg/dL: 1.", "NIHSS 15 to 19: 1, 20 or more: 2.", "Hypodensity under one third of the MCA territory: 1, one third or more: 2.", "Total 0 to 5; the top band covers 4 and 5."],
      cautions: [
        "Definitions of symptomatic haemorrhage vary between studies.",
        "The figures come from one derivation cohort, and the top band is small.",
        "The source page lists NIHSS 15 to 20 and 20 or more, which overlap; the paper's cut-off of 20 is used for the top group.",
      ],
    },
    references: [
      { text: "Lou M, Safdar A, Mehdiratta M, et al. Neurology. 2008;71(18):1417-1423.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC2676961/" },
      { text: "Tsivgoulis G, Saqqur M, Barreto A, et al. Cerebrovasc Dis. 2011;31(5).", url: "https://pubmed.ncbi.nlm.nih.gov/21372569/" },
    ],
  },
  {
    slug: "hfa-icos-raf-mek-risk",
    name: "HFA-ICOS Cardiotoxicity Risk: RAF and MEK Inhibitors",
    description: "Baseline cardiovascular risk before RAF and MEK inhibitor therapy, from heart disease, biomarkers and risk factors.",
    category: "cardiology",
    alsoIn: ["oncology", "pharmacology", "dermatology"],
    keywords: ["hfa-icos", "cardio-oncology", "braf", "mek inhibitor", "cardiotoxicity", "baseline risk"],
    kind: "criteria",
    fields: [
      yes("a", "Heart failure or cardiomyopathy"),
      yes("b", "Myocardial infarction or CABG"),
      yes("c", "Stable angina"),
      yes("d", "Severe valve disease"),
      yes("e", "Borderline LVEF 50 to 54%"),
      yes("f", "Arrhythmia", 1, { hint: "Atrial fibrillation or flutter, ventricular tachycardia or fibrillation" }),
      yes("g", "Raised baseline troponin", 1, { hint: "Above the local upper limit" }),
      yes("h", "Raised baseline BNP or NT-proBNP", 1, { hint: "Above the local upper limit" }),
      yes("i", "Age 65 or older"),
      yes("j", "Hypertension", 1, { hint: "Systolic above 140 or diastolic above 90 mmHg, or on treatment" }),
      yes("k", "Diabetes", 1, { hint: "HbA1c above 7.0% (53 mmol/mol) or on treatment" }),
      yes("l", "Chronic kidney disease", 1, { hint: "eGFR below 60 mL/min/1.73 m²" }),
      yes("m", "Earlier anthracycline treatment"),
      yes("n", "Earlier radiotherapy to the left chest or mediastinum"),
      yes("o", "Current or heavy past smoker"),
      yes("p", "Obesity", 1, { hint: "BMI above 30 kg/m²" }),
    ],
    compute: (values) => {
      const points = Object.entries(HFA_MEDIUM_POINTS).reduce((total, [id, weight]) => total + (values[id] === 1 ? weight : 0), 0);
      const rows: [string, string][] = [["Medium-factor points", String(points)]];
      if (HFA_VERY_HIGH.some((id) => values[id] === 1)) {
        return { value: "Very high", tone: "alarm", verdict: "Very high baseline cardiotoxicity risk", detail: "Discuss benefit and risk, monitor the heart closely and refer to cardio-oncology or cardiology.", rows };
      }
      if (HFA_HIGH.some((id) => values[id] === 1) || points >= HFA_HIGH_POINTS) {
        return { value: "High", tone: "alarm", verdict: "High baseline cardiotoxicity risk", detail: "Discuss benefit and risk, monitor the heart closely and refer to cardio-oncology or cardiology.", rows };
      }
      if (points >= HFA_MEDIUM_POINTS_FROM) {
        return { value: "Medium", tone: "elevated", verdict: "Medium baseline cardiotoxicity risk", detail: "Monitor cardiovascular health more closely, treat risk factors and consider referral.", rows };
      }
      return { value: "Low", tone: "ok", verdict: "Low baseline cardiotoxicity risk", detail: "Continue treatment with routine cardiovascular surveillance.", rows };
    },
    guide: {
      use: "Use it before an adult starts a RAF or MEK inhibitor, without delaying cancer treatment, to set the level of cardiac monitoring.",
      method: [
        "Any very high factor (heart failure or cardiomyopathy): very high.",
        "Any high factor (MI or CABG, angina, severe valve disease, earlier anthracycline) or 5 or more points: high.",
        "Medium factors carry 1 or 2 points. 2 to 4 points: medium. 0 or 1 point: low.",
      ],
      cautions: [
        "It rests on expert consensus and a literature review, and does not use genetic risk.",
        "The weights follow the source page; they could not be checked against the position paper here.",
        "It covers RAF and MEK inhibitors only. Other drug classes have their own HFA-ICOS tools.",
      ],
    },
    references: [{ text: "Lyon AR, Dent S, Stanway S, et al. Eur J Heart Fail. 2020;22(11):1945-1960.", url: "https://pubmed.ncbi.nlm.nih.gov/32463967/" }],
  },
  {
    slug: "hunt-hess-scale",
    name: "Hunt and Hess Scale for Subarachnoid Haemorrhage",
    description: "Grades the clinical severity of subarachnoid haemorrhage from I to V and gives the commonly quoted mortality.",
    category: "neurology",
    alsoIn: ["surgery", "critical-care"],
    keywords: ["hunt and hess", "subarachnoid hemorrhage", "sah", "aneurysm", "neurosurgery", "grading"],
    kind: "scale",
    fields: [
      pick("signs_symptoms", "Clinical picture", [
        ["Mild or no headache, alert, little or no neck stiffness", 1],
        ["Moderate to severe headache, stiff neck, alert, no deficit except a cranial nerve palsy", 2],
        ["Drowsy or confused, mild focal deficit", 3],
        ["Stuporous, more severe focal deficit", 4],
        ["Comatose, with posturing or other severe neurological impairment", 5],
      ]),
    ],
    compute: ({ signs_symptoms }) => {
      const mortality = [30, 40, 50, 80, 90][signs_symptoms - 1];
      const tones = ["ok", "caution", "elevated", "alarm", "alarm"] as const;
      return {
        value: `Grade ${gradeNames[signs_symptoms - 1]}`,
        tone: tones[signs_symptoms - 1],
        verdict: `Mortality about ${mortality}% in the figures usually quoted`,
        detail: "Higher grades mean more severe bleeding and neurological dysfunction. Grade can change during the stay.",
      };
    },
    guide: {
      use: "Use it at admission for aneurysmal subarachnoid haemorrhage to describe severity and relate it to surgical outcome.",
      method: ["Pick the description that fits best: grade I to V."],
      cautions: [
        "Not for SAH from trauma, AVM, cavernous angioma, dural fistula, venous thrombosis or mycotic aneurysm.",
        "Patients may show a mix of findings: use judgment for the final grade.",
        "The mortality figures are old and approximate, from before modern care.",
      ],
    },
    references: [
      { text: "Hunt WE, Hess RM. J Neurosurg. 1968;28(1):14-20.", url: "https://pubmed.ncbi.nlm.nih.gov/5635959/" },
      { text: "Oshiro EM, Walter KA, Piantadosi S, Witham TF, Tamargo RJ. Neurosurgery. 1997;41(1):140-148.", url: "https://pubmed.ncbi.nlm.nih.gov/9218306/" },
    ],
  },
  {
    slug: "ich-score",
    name: "ICH Score for Intracerebral Haemorrhage",
    description: "Five-item grade of intracerebral haemorrhage severity with the 30-day mortality seen at each score.",
    category: "neurology",
    alsoIn: ["critical-care", "surgery"],
    keywords: ["ich score", "intracerebral hemorrhage", "30-day mortality", "hemphill", "stroke", "prognosis"],
    kind: "score",
    fields: [
      pick("glasgow_coma_score", "Glasgow Coma Scale", [["3 to 4", 2], ["5 to 12", 1], ["13 to 15", 0]], { initial: 2 }),
      yes("age_80", "Age 80 or older"),
      yes("ich_volume_30", "Haematoma volume 30 mL or more"),
      yes("intraventricular_hemorrhage", "Blood in the ventricles"),
      yes("infratentorial_hemorrhage", "Bleed originates below the tentorium"),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "30-day mortality about 0%" },
      { upTo: 1, tone: "caution", verdict: "30-day mortality about 13%" },
      { upTo: 2, tone: "elevated", verdict: "30-day mortality about 26%" },
      { upTo: 3, tone: "alarm", verdict: "30-day mortality about 72%" },
      { upTo: 4, tone: "alarm", verdict: "30-day mortality about 97%" },
      { upTo: Infinity, tone: "alarm", verdict: "30-day mortality about 100%", detail: "No patient in the original series scored 6; the figure is an estimate." },
    ],
    guide: {
      use: "Use it after the diagnosis of ICH to grade severity in a shared way and to support talks with families.",
      method: ["GCS 3 to 4: 2 points, 5 to 12: 1, 13 to 15: 0.", "1 point each for age 80 or more, volume 30 mL or more, intraventricular blood, infratentorial origin.", "Total 0 to 6."],
      cautions: [
        "It is a grading and communication tool, not a sole prognosis.",
        "Early care limits in the derivation cohort may have raised the observed mortality.",
        "Do not decide on withdrawing care from the score alone.",
      ],
    },
    references: [
      { text: "Hemphill JC 3rd, Bonovich DC, Besmertis L, Manley GT, Johnston SC. Stroke. 2001;32(4):891-897.", url: "https://pubmed.ncbi.nlm.nih.gov/11283388/" },
      { text: "Clarke JL, Johnston SC, Farrant M, Bernstein R, Tong D, Hemphill JC 3rd. Neurocrit Care. 2004;1(1):53-60.", url: "https://pubmed.ncbi.nlm.nih.gov/16174898/" },
    ],
  },
  {
    slug: "lams-stroke-scale",
    name: "Los Angeles Motor Scale (LAMS)",
    description: "Three-item motor scale, 0 to 5, for stroke severity in the field; 4 or more suggests a large vessel occlusion.",
    category: "neurology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["lams", "los angeles motor scale", "prehospital stroke", "large vessel occlusion", "lvo", "triage"],
    kind: "score",
    fields: [
      pick("facial", "Facial droop", [["Absent", 0], ["Present", 1]], { initial: 0 }),
      pick("arm", "Arm drift", [["Absent", 0], ["Drifts down", 1], ["Falls rapidly", 2]], { initial: 0 }),
      pick("grip", "Grip strength", [["Normal", 0], ["Weak", 1], ["No grip", 2]], { initial: 0 }),
    ],
    bands: [
      { upTo: 3, tone: "caution", verdict: "LVO less likely", detail: "The stroke is probably minor or moderate, but may still gain from acute treatment." },
      { upTo: Infinity, tone: "alarm", verdict: "LVO likely", detail: "Severe stroke likely. Go to a stroke centre that can give thrombectomy." },
    ],
    guide: {
      use: "Use it in ambulance or triage settings for patients with stroke symptoms, where it takes about 20 to 30 seconds.",
      method: ["Facial droop: 0 or 1.", "Arm drift: none 0, drifts down 1, falls rapidly 2.", "Grip: normal 0, weak 1, none 2.", "Total 0 to 5; 4 or more suggests LVO."],
      cautions: [
        "A score of 4 or more had about 81% sensitivity and 89% specificity for LVO.",
        "It does not replace the NIHSS or a full assessment.",
        "Check glucose and note the time last seen well.",
      ],
    },
    references: [
      { text: "Llanes JN, Kidwell CS, Starkman S, Leary MC, Eckstein M, Saver JL. Prehosp Emerg Care. 2004;8(1):46-50.", url: "https://pubmed.ncbi.nlm.nih.gov/14691787/" },
      { text: "Kim JT, Chung PW, Starkman S, et al. Stroke. 2017;48(2):298-306." },
    ],
  },
  {
    slug: "mascc-risk-index",
    name: "MASCC Risk Index for Febrile Neutropenia",
    description: "Splits adults with febrile neutropenia into low and high risk of complications, to help decide on outpatient care.",
    category: "oncology",
    alsoIn: ["hematology", "microbiology", "medicine"],
    keywords: ["mascc", "febrile neutropenia", "chemotherapy", "outpatient antibiotics", "risk index"],
    kind: "score",
    fields: [
      pick("burden", "Burden of illness at presentation", [["None or mild", 5], ["Moderate", 3], ["Severe", 0]], { initial: 0, hint: "As judged by the treating doctor" }),
      yes("bp", "Hypotension", 0, { no: 5, hint: "Systolic below 90 mmHg" }),
      yes("copd", "Active COPD", 0, { no: 4, hint: "Chronic bronchitis or emphysema with reduced lung function, or needing oxygen, steroids or bronchodilators" }),
      pick("solid", "Type of cancer", [["Solid tumour", 4], ["Blood cancer, no earlier fungal infection", 4], ["Blood cancer, earlier fungal infection", 0]], { initial: 0 }),
      yes("hyd", "Dehydration needing IV fluids", 0, { no: 3 }),
      pick("outpt", "Setting when the fever began", [["Outpatient", 3], ["Inpatient", 0]], { initial: 0 }),
      pick("age", "Age", [["Under 60 years", 2], ["60 years or older", 0]], { initial: 0 }),
    ],
    bands: [
      { upTo: MASCC_LOW_FROM - 1, tone: "alarm", verdict: "High risk of complications", detail: "Admit for empirical IV antibiotics if not already an inpatient." },
      { upTo: Infinity, tone: "ok", verdict: "Low risk of complications", detail: "Oral or outpatient empirical antibiotics can be considered." },
    ],
    guide: {
      use: "Use it at the onset of fever in a neutropenic adult on cancer treatment, after urgent problems are dealt with.",
      method: ["Add the points of each answer, maximum 26.", "21 or more is low risk. 20 or less is high risk."],
      cautions: [
        "Adults only. Not for acute leukaemia in induction or allogeneic transplant conditioning.",
        "It gives a low or not-low result only.",
        "Expected long or deep neutropenia and other illnesses are not scored, so specialist judgment still applies.",
      ],
    },
    references: [
      { text: "Klastersky J, Paesmans M, Rubenstein EB, et al. J Clin Oncol. 2000;18(16):3038-3051.", url: "https://pubmed.ncbi.nlm.nih.gov/10944139/" },
      { text: "Freifeld AG, Bow EJ, Sepkowitz KA, et al. Clin Infect Dis. 2011;52(4):e56-e93.", url: "https://pubmed.ncbi.nlm.nih.gov/21258094/" },
    ],
  },
  {
    slug: "midas-migraine-disability",
    name: "MIDAS Migraine Disability Assessment",
    description: "Counts days lost to headache over 3 months in five areas and grades migraine disability from I to IV.",
    category: "neurology",
    alsoIn: ["medicine", "community-medicine"],
    keywords: ["midas", "migraine", "headache disability", "questionnaire", "disability grade"],
    kind: "questionnaire",
    fields: [
      num("q1", "Days missed at work or school", "days", 0, MIDAS_DAY_LIMIT),
      num("q2", "Days work or school output halved", "days", 0, MIDAS_DAY_LIMIT, { hint: "Do not count days already in the first answer" }),
      num("q3", "Days with no household work", "days", 0, MIDAS_DAY_LIMIT),
      num("q4", "Days household output halved", "days", 0, MIDAS_DAY_LIMIT, { hint: "Do not count days already in the third answer" }),
      num("q5", "Days of missed family, social or leisure activity", "days", 0, MIDAS_DAY_LIMIT),
    ],
    compute: (values) =>
      banded(
        sum(values),
        [
          { upTo: 5, tone: "ok", verdict: "Grade I: little or no disability" },
          { upTo: 10, tone: "caution", verdict: "Grade II: mild disability" },
          { upTo: 20, tone: "elevated", verdict: "Grade III: moderate disability" },
          { upTo: Infinity, tone: "alarm", verdict: "Grade IV: severe disability" },
        ],
        { unit: "days" },
      ),
    guide: {
      use: "Use it at first and follow-up visits to measure headache-related disability and to help decide on preventive treatment.",
      method: ["Ask about the last 3 months for all headaches.", "Add the days from the five questions.", "Grades: 0 to 5 I, 6 to 10 II, 11 to 20 III, 21 or more IV."],
      cautions: [
        "Item wording is shortened here. Use the official form for formal scoring.",
        "Days counted in a question should not be counted again in its paired question.",
        "It does not replace a headache diary when one is needed.",
      ],
    },
    references: [
      { text: "Stewart WF, Lipton RB, Simon D, Liberman J, Von Korff M. Pain. 1999;79(2-3):291-301.", url: "https://pubmed.ncbi.nlm.nih.gov/10068175/" },
      { text: "Stewart WF, Lipton RB, Kolodner KB, et al. Pain. 2000;88(1):41-52.", url: "https://pubmed.ncbi.nlm.nih.gov/11098098/" },
    ],
  },
  {
    slug: "mtoq-4-migraine",
    name: "mTOQ-4 Migraine Treatment Optimization",
    description: "Four questions, scored 0 to 8, that show how well the current acute migraine treatment is working.",
    category: "neurology",
    alsoIn: ["pharmacology", "medicine"],
    keywords: ["mtoq", "mtoq-4", "migraine", "acute treatment", "treatment efficacy", "questionnaire"],
    kind: "questionnaire",
    fields: [
      pick("q1", "Pain-free within 2 hours", [["Rarely or never", 0], ["Under half of attacks", 1], ["Half or more of attacks", 2]]),
      pick("q2", "One dose gives 24 hours of relief", [["Rarely or never", 0], ["Under half of attacks", 1], ["Half or more of attacks", 2]]),
      pick("q3", "Confidence to plan the day", [["Rarely or never", 0], ["Under half of attacks", 1], ["Half or more of attacks", 2]]),
      pick("q4", "In control, able to function again", [["Rarely or never", 0], ["Under half of attacks", 1], ["Half or more of attacks", 2]]),
    ],
    bands: [
      { upTo: 0, tone: "alarm", verdict: "Very poor treatment efficacy", detail: "Consider changing the acute treatment." },
      { upTo: 5, tone: "elevated", verdict: "Poor treatment efficacy", detail: "Consider changing or adding to the acute treatment." },
      { upTo: 7, tone: "caution", verdict: "Moderate treatment efficacy", detail: "Review whether the treatment can be improved." },
      { upTo: Infinity, tone: "ok", verdict: "Maximum treatment efficacy", detail: "The current acute treatment is working well." },
    ],
    guide: {
      use: "Use it to check how well a patient's acute migraine medicine controls attacks and whether to change it.",
      method: ["Each of the four answers scores 0, 1 or 2.", "Total 0 to 8: 0 very poor, 1 to 5 poor, 6 to 7 moderate, 8 maximum."],
      cautions: [
        "Item wording is shortened here. Use the official form for formal scoring.",
        "This is the 4-item version; other versions exist.",
        "A low score calls for review of the whole plan, not only a change of drug.",
      ],
    },
    references: [{ text: "Lipton RB, Kolodner K, Bigal ME, et al. Cephalalgia. 2009;29(7):751-759.", url: "https://pubmed.ncbi.nlm.nih.gov/19239676/" }],
  },
];

export default calcs;
