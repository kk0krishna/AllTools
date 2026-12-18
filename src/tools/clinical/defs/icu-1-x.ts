import { banded, heading, logistic, num, pick, round, sum, yes } from "../kit";
import type { Band, Calc } from "../types";

/** Each row is [upper limit (exclusive), points]; the last row catches everything above. */
type Steps = readonly (readonly [limit: number, points: number])[];

const pointsFrom = (value: number, steps: Steps): number => (steps.find(([limit]) => value < limit) ?? steps[steps.length - 1])[1];

const CHULA_SLOPE = 0.1;
const CHULA_OFFSET = 4;
const CM_PER_INCH = 2.54;
const MIN_ADULT_HEIGHT_CM = 152.4; // 60 in, where the Devine formula starts

const APACHE_AGE: Steps = [[45, 0], [55, 2], [65, 3], [75, 5], [Infinity, 6]];
const APACHE_TEMPERATURE: Steps = [[30, 4], [32, 3], [34, 2], [36, 1], [38.5, 0], [39, 1], [41, 3], [Infinity, 4]];
const APACHE_MAP: Steps = [[50, 4], [70, 2], [110, 0], [130, 2], [160, 3], [Infinity, 4]];
const APACHE_HEART_RATE: Steps = [[40, 4], [55, 3], [70, 2], [110, 0], [140, 2], [180, 3], [Infinity, 4]];
const APACHE_RESP_RATE: Steps = [[6, 4], [10, 2], [12, 1], [25, 0], [35, 1], [50, 3], [Infinity, 4]];
const APACHE_PH: Steps = [[7.15, 4], [7.25, 3], [7.33, 2], [7.5, 0], [7.6, 1], [7.7, 3], [Infinity, 4]];
const APACHE_SODIUM: Steps = [[111, 4], [120, 3], [130, 2], [150, 0], [155, 1], [160, 2], [180, 3], [Infinity, 4]];
const APACHE_POTASSIUM: Steps = [[2.5, 4], [3, 2], [3.5, 1], [5.5, 0], [6, 1], [7, 3], [Infinity, 4]];
const APACHE_HAEMATOCRIT: Steps = [[20, 4], [30, 2], [46, 0], [50, 1], [60, 2], [Infinity, 4]];
const APACHE_WBC: Steps = [[1, 4], [3, 2], [15, 0], [20, 1], [40, 2], [Infinity, 4]];

/** Creatinine points are doubled when the kidney injury is acute. */
function apacheCreatinine(creatinine: number, acute: boolean): number {
  if (creatinine < 0.6) return 2;
  if (creatinine < 1.5) return 0;
  const chronic = creatinine < 2 ? 2 : creatinine < 3.5 ? 3 : 4;
  return acute ? chronic * 2 : chronic;
}

const APACHE_BANDS: Band[] = [
  { upTo: 4, tone: "ok", verdict: "Lowest severity group", detail: "Reported hospital mortality about 4% without surgery and 1% after surgery." },
  { upTo: 9, tone: "ok", verdict: "Low severity", detail: "Reported hospital mortality about 8% without surgery and 3% after surgery." },
  { upTo: 14, tone: "caution", verdict: "Moderate severity", detail: "Reported hospital mortality about 15% without surgery and 7% after surgery." },
  { upTo: 19, tone: "elevated", verdict: "Raised severity", detail: "Reported hospital mortality about 25% without surgery and 12% after surgery." },
  { upTo: 24, tone: "elevated", verdict: "High severity", detail: "Reported hospital mortality about 40% without surgery and 30% after surgery." },
  { upTo: 29, tone: "alarm", verdict: "Very high severity", detail: "Reported hospital mortality about 55% without surgery and 35% after surgery." },
  { upTo: 34, tone: "alarm", verdict: "Very high severity", detail: "Reported hospital mortality about 73% with or without surgery." },
  { upTo: Infinity, tone: "alarm", verdict: "Highest severity group", detail: "Reported hospital mortality about 85% without surgery and 88% after surgery." },
];

const BPS_BANDS: Band[] = [
  { upTo: 3, tone: "ok", verdict: "No pain behaviours", detail: "Re-score at routine intervals and before painful procedures." },
  { upTo: 5, tone: "caution", verdict: "Mild pain", detail: "Look for a cause and consider comfort measures." },
  { upTo: 11, tone: "elevated", verdict: "Pain at an unacceptable level", detail: "A score of 6 or more is the usual prompt to give or adjust analgesia or sedation." },
  { upTo: Infinity, tone: "alarm", verdict: "Maximum pain behaviours", detail: "Treat promptly and re-score soon after." },
];

const BLAST_BANDS: Band[] = [
  { upTo: 0, tone: "ok", verdict: "Mild blast lung injury", detail: "No ARDS followed in the original small series. Conventional modes, PEEP of 5 cmH₂O or less." },
  { upTo: 4, tone: "elevated", verdict: "Moderate blast lung injury", detail: "About one in three developed ARDS within 24 hours in the original series. PEEP of 5 to 10 cmH₂O is usual." },
  { upTo: Infinity, tone: "alarm", verdict: "Severe blast lung injury", detail: "All developed ARDS and about 75% died in the original series. Rescue ventilation strategies are often needed." },
];

const CAHP_BANDS: Band[] = [
  { upTo: 149, tone: "ok", verdict: "Low risk", detail: "About 39% had a poor neurological outcome (CPC 3 to 5) at discharge in the derivation study." },
  { upTo: 200, tone: "elevated", verdict: "Moderate risk", detail: "About 81% had a poor neurological outcome in the derivation study. Decide case by case." },
  { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "All patients in the derivation study had a poor neurological outcome." },
];

const CART_BANDS: Band[] = [
  { upTo: 20, tone: "ok", verdict: "Lower risk of cardiac arrest within 48 hours" },
  { upTo: Infinity, tone: "alarm", verdict: "High risk of cardiac arrest within 48 hours", detail: "A score above 20 was about 90% specific for arrest in the 48 hours that followed. Consider escalating care." },
];

const CHEOPS_BANDS: Band[] = [
  { upTo: 4, tone: "ok", verdict: "No pain behaviours", detail: "4 is the lowest possible score." },
  { upTo: Infinity, tone: "elevated", verdict: "Pain likely", detail: "Consider analgesia, then re-score 15 to 20 minutes after a drug given into a vein, or 30 to 45 minutes after one given by mouth or rectum." },
];

const CPOT_BANDS: Band[] = [
  { upTo: 2, tone: "ok", verdict: "Little or no pain", detail: "Re-assess at routine intervals." },
  { upTo: Infinity, tone: "elevated", verdict: "Pain at an unacceptable level", detail: "Consider more or different analgesia and sedation." },
];

const calcs: Calc[] = [
  {
    slug: "apache-ii-score",
    name: "APACHE II Score",
    description: "Severity-of-illness score from the worst values in the first ICU day, with the matching hospital mortality for ICU admissions.",
    category: "critical-care",
    alsoIn: ["medicine", "surgery", "anesthesia"],
    keywords: ["apache ii", "icu mortality", "severity of illness", "acute physiology", "chronic health"],
    kind: "score",
    fields: [
      yes("organ_insufficiency", "Severe chronic organ failure or immune suppression", 1, {
        hint: "Examples: NYHA class IV heart failure, biopsy-proven cirrhosis, severe chronic lung disease, long-term dialysis, chemotherapy, advanced leukaemia, lymphoma or AIDS",
      }),
      pick("surgery", "Admission type", [["Emergency operation", 0], ["Elective operation", 1], ["No operation", 2]], { when: (v) => v.organ_insufficiency === 1 }),
      num("age", "Age", "years", 0, 120),
      num("temperature", "Rectal temperature, worst value", "temperature", 20, 45, { hint: "Furthest from normal in the first 24 hours" }),
      num("mean_arterial_pressure", "Mean arterial pressure, worst value", "mmHg", 10, 250),
      num("ph", "Arterial pH, worst value", "none", 6.5, 8),
      num("heart_rate", "Heart rate, worst value", "bpm", 10, 300),
      num("respiratory_rate", "Respiratory rate, worst value", "breaths", 1, 90),
      num("sodium", "Serum sodium, worst value", "electrolyte", 90, 220),
      num("potassium", "Serum potassium, worst value", "electrolyte", 1, 12),
      num("creatinine", "Serum creatinine, worst value", "creatinine", 0.1, 30),
      yes("acute_renal_failure", "Acute kidney injury", 1, { hint: "Judge clinically. It doubles the creatinine points when creatinine is 1.5 mg/dL or more" }),
      num("hematocrit", "Haematocrit, worst value", "percent", 5, 75),
      num("white_blood_cell_count", "White cell count, worst value", "cells", 0.1, 200),
      num("glasgow_coma_scale", "Glasgow Coma Scale", "none", 3, 15, { hint: "Points are 15 minus the GCS" }),
      pick("fio2", "Inspired oxygen (FiO₂)", [["Under 50%, or breathing room air", 0], ["50% or more", 1]]),
      pick("pao2", "Arterial PaO₂, mmHg", [["Above 70", 0], ["61 to 70", 1], ["55 to 60", 3], ["Below 55", 4]], { when: (v) => v.fio2 === 0 }),
      pick("aa_grad", "A-a oxygen gradient, mmHg", [["Below 200", 0], ["200 to 349", 2], ["350 to 499", 3], ["500 or more", 4]], { when: (v) => v.fio2 === 1 }),
    ],
    compute: (v) => {
      const chronic = v.organ_insufficiency === 1 ? (v.surgery === 1 ? 2 : 5) : 0;
      const oxygen = v.fio2 === 0 ? v.pao2 : v.aa_grad;
      const total =
        pointsFrom(v.age, APACHE_AGE) +
        chronic +
        pointsFrom(v.temperature, APACHE_TEMPERATURE) +
        pointsFrom(v.mean_arterial_pressure, APACHE_MAP) +
        pointsFrom(v.heart_rate, APACHE_HEART_RATE) +
        pointsFrom(v.respiratory_rate, APACHE_RESP_RATE) +
        oxygen +
        pointsFrom(v.ph, APACHE_PH) +
        pointsFrom(v.sodium, APACHE_SODIUM) +
        pointsFrom(v.potassium, APACHE_POTASSIUM) +
        apacheCreatinine(v.creatinine, v.acute_renal_failure === 1) +
        pointsFrom(v.hematocrit, APACHE_HAEMATOCRIT) +
        pointsFrom(v.white_blood_cell_count, APACHE_WBC) +
        (15 - round(v.glasgow_coma_scale));
      return banded(total, APACHE_BANDS);
    },
    guide: {
      use: "Use it on a newly admitted ICU patient to describe how sick the group is and to compare units. It does not guide treatment of one patient.",
      method: [
        "Take the worst value of each measurement in the first 24 hours.",
        "Add acute physiology points for temperature, pressure, heart rate, breathing, oxygenation, pH, sodium, potassium, creatinine, haematocrit and white cells.",
        "Add 15 minus the GCS.",
        "Add 0 to 6 points for age and 2 or 5 points for chronic organ failure (2 for elective surgery, 5 otherwise).",
        "Oxygenation uses PaO₂ when FiO₂ is under 50% and the A-a gradient otherwise.",
      ],
      cautions: [
        "Mortality figures come from 1980s data and need local recalibration. They are not a prediction for one person.",
        "Not accurate for patients transferred in from another ward or hospital, because the clock has already started.",
        "Acute kidney injury was never defined by the authors. Use clinical judgement.",
      ],
    },
    references: [{ text: "Knaus WA, Draper EA, Wagner DP, Zimmerman JE. APACHE II: a severity of disease classification system. Crit Care Med. 1985;13(10):818-829.", url: "https://pubmed.ncbi.nlm.nih.gov/3928249/" }],
  },
  {
    slug: "behavioral-pain-scale",
    name: "Behavioral Pain Scale (BPS)",
    description: "Scores pain in sedated, ventilated patients from facial expression, arm posture and ventilator behaviour.",
    category: "critical-care",
    alsoIn: ["anesthesia", "neurology", "medicine"],
    keywords: ["bps", "pain", "intubated", "sedated", "ventilated", "icu"],
    kind: "score",
    fields: [
      pick("face", "Facial expression", [["Relaxed", 1], ["Slightly tightened, such as a lowered brow", 2], ["Fully tightened, such as closed eyelids", 3], ["Grimacing", 4]]),
      pick("limb", "Upper limb movement", [["No movement", 1], ["Partly bent", 2], ["Fully bent with flexed fingers", 3], ["Held in permanent retraction", 4]]),
      pick("vent", "Ventilator compliance", [["Accepts the movement of the machine", 1], ["Coughs, but tolerates ventilation most of the time", 2], ["Fights the ventilator", 3], ["Ventilation cannot be controlled", 4]]),
    ],
    bands: BPS_BANDS,
    unit: "points",
    guide: {
      use: "Use it for ventilated patients who cannot report pain, at rest and before and after painful care such as suctioning.",
      method: ["Score each of the three items from 1 to 4.", "Add them: 3 is the lowest possible total, 12 the highest."],
      cautions: ["Self-report remains the gold standard whenever the patient can give it.", "Behaviour can have causes other than pain, such as agitation, delirium or deep sedation."],
    },
    references: [{ text: "Payen JF, Bru O, Bosson JL, et al. Assessing pain in critically ill sedated patients by using a behavioral pain scale. Crit Care Med. 2001;29(12):2258-2263.", url: "https://pubmed.ncbi.nlm.nih.gov/11801819/" }],
  },
  {
    slug: "blast-lung-injury-score",
    name: "Blast Lung Injury Severity Score",
    description: "Grades primary blast lung injury as mild, moderate or severe to help plan ventilator settings after an explosion.",
    category: "critical-care",
    alsoIn: ["pulmonology", "surgery", "forensic-medicine"],
    keywords: ["blast lung", "blast injury", "explosion", "ards", "bronchopleural fistula", "trauma"],
    kind: "score",
    fields: [
      pick("ratio", "PaO₂/FiO₂", [["Above 200", 0], ["60 to 200", 1], ["Below 60", 2]]),
      pick("chest", "Chest X-ray", [["Localised infiltrates", 0], ["Unilateral or bilateral infiltrates", 1], ["Massive bilateral infiltrates", 2]]),
      yes("bronchial", "Bronchopleural fistula"),
    ],
    bands: BLAST_BANDS,
    unit: "points",
    guide: {
      use: "Use it in a patient with breathing symptoms after blast exposure, such as cough, cyanosis, breathlessness or coughing blood.",
      method: ["PaO₂/FiO₂ scores 0, 1 or 2.", "Chest X-ray scores 0, 1 or 2.", "A bronchopleural fistula adds 1.", "Total 0 is mild, 1 to 4 moderate, 5 severe."],
      cautions: ["The risk figures come from a series of only 10 patients.", "Suspicion should be high after blasts in enclosed spaces, where the wave is amplified."],
    },
    references: [
      { text: "Pizov R, Oppenheim-Eden A, Matot I, et al. Blast lung injury from an explosion on a civilian bus. Chest. 1999;115(1):165-172.", url: "https://pubmed.ncbi.nlm.nih.gov/9925079/" },
    ],
  },
  {
    slug: "cahp-score",
    name: "CAHP Score (Cardiac Arrest Hospital Prognosis)",
    description: "Estimates the chance of poor neurological outcome after out-of-hospital cardiac arrest of presumed cardiac cause.",
    category: "cardiology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["cahp", "cardiac arrest", "ohca", "rosc", "neurological outcome", "post-arrest"],
    kind: "score",
    fields: [
      num("age", "Age", "years", 18, 110),
      pick("setting", "Where the arrest happened", [["Public place", 0], ["Home", 24]], { initial: 0 }),
      pick("shockable", "First rhythm", [["Shockable", 0], ["Non-shockable", 27]], { initial: 0 }),
      num("collapse", "Minutes from collapse to start of CPR", "minutes", 0, 90),
      num("rosc", "Minutes from start of CPR to return of circulation", "minutes", 0, 180),
      num("ph", "Arterial pH on admission", "none", 6.5, 7.8),
      pick("epi", "Total adrenaline (epinephrine) given, mg", [["None", 0], ["1 to 2", 27], ["3 or more", 43]], { initial: 0 }),
    ],
    compute: (v) => {
      const total = round(1.1 * (v.age - 10) + v.setting + v.shockable + 2.8 * v.collapse + 0.8 * v.rosc + (585 - 77 * v.ph) + v.epi);
      return banded(total, CAHP_BANDS);
    },
    guide: {
      use: "Use it in adults who regained circulation after an out-of-hospital arrest thought to be cardiac. It supports, but never replaces, clinical judgement.",
      method: [
        "Age: 1.1 × (age − 10).",
        "Home 24, non-shockable rhythm 27.",
        "2.8 × minutes without CPR, plus 0.8 × minutes of CPR before circulation returned.",
        "pH: 585 − 77 × pH.",
        "Adrenaline: 0, 27 (1 to 2 mg) or 43 (3 mg or more). Add everything.",
      ],
      cautions: [
        "Not for trauma, hanging, drowning, overdose or other non-cardiac causes.",
        "Coefficients here follow the published calculator. They could not be cross-checked against the paper's supplement, and one independent implementation uses different weights.",
        "A STEMI still needs urgent angiography whatever the score.",
      ],
    },
    references: [
      { text: "Maupain C, Bougouin W, Lamhaut L, et al. The CAHP score. Eur Heart J. 2016;37(42):3222-3228.", url: "https://pubmed.ncbi.nlm.nih.gov/26497161/" },
      { text: "Bougouin W, Dumas F, Karam N, et al. JACC Cardiovasc Interv. 2018;11(3):249-256.", url: "https://pubmed.ncbi.nlm.nih.gov/29413238/" },
    ],
  },
  {
    slug: "cart-score",
    name: "CART Score (Cardiac Arrest Risk Triage)",
    description: "Flags ward patients at risk of in-hospital cardiac arrest in the next 48 hours from three vital signs and age.",
    category: "critical-care",
    alsoIn: ["cardiology", "medicine"],
    keywords: ["cart", "cardiac arrest", "early warning", "deterioration", "ward", "vital signs"],
    kind: "score",
    fields: [
      pick("rr", "Respiratory rate, breaths/min", [["Under 21", 0], ["21 to 23", 8], ["24 to 25", 12], ["26 to 29", 15], ["30 or more", 22]], { initial: 0 }),
      pick("hr", "Heart rate, beats/min", [["Under 110", 0], ["110 to 139", 4], ["140 or more", 13]], { initial: 0 }),
      pick("bp", "Diastolic blood pressure, mmHg", [["Above 49", 0], ["40 to 49", 4], ["35 to 39", 6], ["Under 35", 13]], { initial: 0 }),
      pick("age", "Age, years", [["Under 55", 0], ["55 to 69", 4], ["70 or more", 9]]),
    ],
    bands: CART_BANDS,
    unit: "points",
    guide: {
      use: "Use it on hospital wards to spot patients who may deteriorate, so that they can be reviewed or moved to higher-level care.",
      method: ["Pick the band for each of the four items.", "Add the points. Above 20 is high risk."],
      cautions: ["Needs an accurately counted respiratory rate.", "Evidence that early warning scores improve outcomes is still limited. Use judgement as well."],
    },
    references: [
      { text: "Churpek MM, Yuen TC, Park SY, et al. Derivation of a cardiac arrest prediction model using ward vital signs. Crit Care Med. 2012;40(7):2102-2108.", url: "https://pubmed.ncbi.nlm.nih.gov/22584764/" },
      { text: "Churpek MM, Yuen TC, Edelson DP. Risk stratification of hospitalized patients on the wards. Chest. 2013;143(6):1758-1765.", url: "https://pubmed.ncbi.nlm.nih.gov/23732584/" },
    ],
  },
  {
    slug: "cheops-pain-scale",
    name: "CHEOPS Pain Scale (Children's Hospital of Eastern Ontario)",
    description: "Observer score of pain after surgery in children aged about 1 to 5 years, from six behaviours.",
    category: "pediatrics",
    alsoIn: ["anesthesia", "surgery", "critical-care"],
    keywords: ["cheops", "postoperative pain", "paediatric pain", "pediatric pain", "child", "behavioural scale"],
    kind: "score",
    fields: [
      pick("cry", "Cry", [["Not crying", 1], ["Moaning or quiet vocalising", 2], ["Crying gently or whimpering", 2], ["Full screaming or sobbing", 3]]),
      pick("face", "Face", [["Clearly smiling", 0], ["Neutral", 1], ["Clearly grimacing", 2]]),
      pick("verbal", "What the child says", [["Positive or unrelated talk", 0], ["Says nothing", 1], ["Complains, but not of pain", 1], ["Complains of pain", 2], ["Complains of pain and other things", 2]]),
      pick("torso", "Torso", [["Resting", 1], ["Shifting about", 2], ["Arched or rigid", 2], ["Shivering", 2], ["Upright", 2], ["Restrained", 2]]),
      pick("touch", "Touching the wound", [["Not touching", 1], ["Reaching for it", 2], ["Gently touching", 2], ["Grabbing hard", 2], ["Arms restrained", 2]]),
      pick("legs", "Legs", [["Relaxed", 1], ["Squirming or kicking", 2], ["Drawn up and tense", 2], ["Standing or kneeling", 2], ["Held down", 2]]),
    ],
    bands: CHEOPS_BANDS,
    unit: "points",
    guide: {
      use: "Use it to rate postoperative pain in young children who cannot describe it, every 3 hours and after analgesia.",
      method: ["Score each of six behaviours.", "Add them: 4 is the lowest possible total and 13 the highest.", "5 or more suggests analgesia is needed."],
      cautions: ["Published cut-offs vary between centres. 5 follows common bedside use.", "Fear, hunger or restraint can raise the score without pain."],
    },
    references: [
      { text: "McGrath PJ, Johnson G, Goodman JT, et al. CHEOPS: a behavioral scale for rating postoperative pain in children. Adv Pain Res Ther. 1985;9:395-402." },
      { text: "Tyler DC, Tu A, Douthit J, Chapman CR. Toward validation of pain measurement tools for children: a pilot study. Pain. 1993;52(3):301-309.", url: "https://pubmed.ncbi.nlm.nih.gov/8460048/" },
    ],
  },
  {
    slug: "cpot",
    name: "Critical-Care Pain Observation Tool (CPOT)",
    description: "Rates pain in critically ill adults who cannot speak, from face, movement, muscle tension and ventilator or voice.",
    category: "critical-care",
    alsoIn: ["anesthesia", "neurology", "medicine"],
    keywords: ["cpot", "pain", "icu", "intubated", "nonverbal", "observation"],
    kind: "score",
    fields: [
      yes("intubated", "Patient is intubated", 1, { initial: undefined }),
      pick("vent", "Ventilator behaviour", [["Accepts the ventilator, alarms quiet", 0], ["Coughs, alarms stop by themselves", 1], ["Fights the ventilator, alarms often sound", 2]], { when: (v) => v.intubated === 1 }),
      pick("vocal", "Voice", [["Normal speech, or silent", 0], ["Sighing or moaning", 1], ["Crying out or sobbing", 2]], { when: (v) => v.intubated === 0 }),
      pick("face", "Facial expression", [["Relaxed", 0], ["Tense: frowning, brow lowered", 1], ["Grimacing with eyes tightly shut", 2]]),
      pick("body", "Body movement", [["No movement", 0], ["Guarded, slow, touching the painful area", 1], ["Restless: pulling tubes, thrashing, not following commands", 2]]),
      pick("muscle", "Muscle tension on passive arm movement", [["No resistance", 0], ["Some resistance", 1], ["Strong resistance, movement cannot be completed", 2]]),
    ],
    compute: (v) => banded(sum(v, ["vent", "vocal", "face", "body", "muscle"]), CPOT_BANDS),
    guide: {
      use: "Use it for critically ill adults who cannot report pain, at rest and during care.",
      method: ["Score face, body movement and muscle tension from 0 to 2 each.", "Add ventilator behaviour if intubated, or voice if not. Total 0 to 8.", "A total above 2 means unacceptable pain."],
      cautions: ["No movement does not mean no pain, for example in deep sedation or paralysis.", "Self-report is the gold standard whenever possible."],
    },
    references: [
      { text: "Gélinas C, Fillion L, Puntillo KA, Viens C, Fortier M. Validation of the Critical-Care Pain Observation Tool in adult patients. Am J Crit Care. 2006;15(4):420-427.", url: "https://pubmed.ncbi.nlm.nih.gov/16823021/" },
    ],
  },
  {
    slug: "ett-depth-tidal-volume",
    name: "ETT Depth and Tidal Volume by Height",
    description: "Estimates oral endotracheal tube depth at the teeth, ideal body weight and a 6 to 8 mL/kg tidal volume from height and sex.",
    category: "anesthesia",
    alsoIn: ["critical-care", "pulmonology", "anatomy"],
    keywords: ["endotracheal tube", "ett depth", "chula formula", "ideal body weight", "tidal volume", "devine", "intubation"],
    kind: "equation",
    fields: [
      num("height", "Height", "height", 100, 250),
      pick("gender", "Sex", [["Female", 0], ["Male", 1]]),
    ],
    compute: ({ height, gender }) => {
      const depth = round(CHULA_SLOPE * height + CHULA_OFFSET, 1);
      const ibw = (gender === 1 ? 50 : 45.5) + 2.3 * (height / CM_PER_INCH - 60);
      const short = height < MIN_ADULT_HEIGHT_CM;
      // The Devine formula can go to zero or below for short adults, so no weight or volume is shown there.
      const rows: [string, string][] = short ? [] : [
        ["Ideal body weight", `${round(ibw, 1)} kg`],
        ["Tidal volume at 6 mL/kg", `${round(ibw * 6)} mL`],
        ["Tidal volume at 8 mL/kg", `${round(ibw * 8)} mL`],
      ];
      return {
        value: depth,
        unit: "cm",
        tone: short ? "caution" : "info",
        verdict: `Place the tube so the mark at the front teeth reads about ${depth} cm`,
        detail: short ? "Below 152 cm (60 in) the ideal body weight formula does not hold, so no weight or tidal volume is given. Set volumes by clinical judgement, and check tube position clinically and on X-ray." : "Confirm the position by capnography, auscultation and chest X-ray.",
        rows,
      };
    },
    guide: {
      use: "Use it before or just after oral intubation of an adult to choose a first tube depth and set the tidal volume from ideal body weight.",
      method: ["Depth at the teeth (cm) = 0.1 × height in cm + 4.", "Ideal body weight (Devine): men 50 + 2.3 × (inches over 60), women 45.5 + 2.3 × (inches over 60).", "Tidal volume = 6 to 8 mL × ideal body weight."],
      cautions: ["Measure depth at the front teeth, not the molars.", "Built for adults at least 60 in (152 cm) tall. Always confirm tube position.", "Some patients, for example with severe metabolic acidosis, may need larger volumes for a time."],
    },
    references: [
      { text: "Techanivate A, Kumwilaisak K, Samranrean S. Estimation of the proper length of orotracheal intubation by Chula formula. J Med Assoc Thai. 2005;88(12):1838-1846.", url: "https://pubmed.ncbi.nlm.nih.gov/16518983/" },
      { text: "ARDS Network. Ventilation with lower tidal volumes as compared with traditional tidal volumes for acute lung injury and ARDS. N Engl J Med. 2000;342(18):1301-1308.", url: "https://pubmed.ncbi.nlm.nih.gov/10793162/" },
    ],
  },
  {
    slug: "flacc-scale",
    name: "FLACC Pain Scale (Face, Legs, Activity, Cry, Consolability)",
    description: "Observer score of pain in young children who cannot report it, from five behaviours rated 0 to 2.",
    category: "pediatrics",
    alsoIn: ["anesthesia", "critical-care", "surgery"],
    keywords: ["flacc", "pain", "paediatric", "pediatric", "postoperative", "nonverbal child", "behavioural"],
    kind: "score",
    fields: [
      pick("q1", "Face", [["No special expression, or smiling", 0], ["Occasional grimace or frown, withdrawn", 1], ["Constant quivering chin or clenched jaw", 2]], { initial: 0 }),
      pick("q2", "Legs", [["Relaxed or usual position", 0], ["Uneasy, restless or tense", 1], ["Kicking or drawn up", 2]], { initial: 0 }),
      pick("q3", "Activity", [["Lying quietly and moving easily", 0], ["Squirming, shifting, tense", 1], ["Arched, rigid or jerking", 2]], { initial: 0 }),
      pick("q4", "Cry", [["No crying", 0], ["Moaning or whimpering, some complaints", 1], ["Steady crying, screams or sobs", 2]], { initial: 0 }),
      pick("q5", "Consolability", [["Content and relaxed", 0], ["Settles with touch, holding or talk, can be distracted", 1], ["Hard to console", 2]], { initial: 0 }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Relaxed and comfortable" },
      { upTo: 3, tone: "caution", verdict: "Mild discomfort", detail: "Try comfort measures and re-score." },
      { upTo: 6, tone: "elevated", verdict: "Moderate pain", detail: "Treat, then re-score after the drug has had time to act." },
      { upTo: Infinity, tone: "alarm", verdict: "Severe pain or distress", detail: "Treat promptly and review the cause." },
    ],
    unit: "points",
    guide: {
      use: "Use it for children from about 2 months to 7 years, or any child who cannot give a pain score. It adds to self-report and never replaces it.",
      method: ["Watch an awake child for 1 to 5 minutes, or a sleeping child for 5 minutes or more, with legs and body uncovered.", "Rate each of the five items 0, 1 or 2 and add them: 0 to 10."],
      cautions: ["Hunger, fear or other distress can raise the score without pain.", "A revised version exists for children with cognitive impairment.", "Staff need training to score consistently."],
    },
    references: [
      { text: "Merkel SI, Voepel-Lewis T, Shayevitz JR, Malviya S. The FLACC: a behavioral scale for scoring postoperative pain in young children. Pediatr Nurs. 1997;23(3):293-297.", url: "https://pubmed.ncbi.nlm.nih.gov/9220806/" },
      { text: "Voepel-Lewis T, Zanotti J, Dammeyer JA, Merkel S. Am J Crit Care. 2010;19(1):55-61.", url: "https://pubmed.ncbi.nlm.nih.gov/20045849/" },
    ],
  },
  {
    slug: "hacor-score",
    name: "HACOR Score for NIV Failure",
    description: "Predicts failure of non-invasive ventilation in hypoxaemic respiratory failure, scored one hour after starting NIV.",
    category: "pulmonology",
    alsoIn: ["critical-care", "medicine", "cardiology"],
    keywords: ["hacor", "niv failure", "non-invasive ventilation", "noninvasive ventilation", "intubation", "hypoxemic", "respiratory failure"],
    kind: "score",
    fields: [
      pick("hr", "Heart rate, beats/min", [["120 or less", 0], ["121 or more", 1]], { initial: 0 }),
      pick("ph", "Arterial pH", [["7.35 or higher", 0], ["7.30 to 7.34", 2], ["7.25 to 7.29", 3], ["Below 7.25", 4]], { initial: 0 }),
      pick("gcs", "Glasgow Coma Scale", [["15", 0], ["13 to 14", 2], ["11 to 12", 5], ["10 or less", 10]], { initial: 0 }),
      pick("pao2", "PaO₂/FiO₂, mmHg", [["201 or more", 0], ["176 to 200", 2], ["151 to 175", 3], ["126 to 150", 4], ["101 to 125", 5], ["100 or less", 6]], { initial: 0 }),
      pick("resp", "Respiratory rate, breaths/min", [["30 or less", 0], ["31 to 35", 1], ["36 to 40", 2], ["41 to 45", 3], ["46 or more", 4]], { initial: 0 }),
    ],
    bands: [
      { upTo: 5, tone: "ok", verdict: "Lower risk of NIV failure", detail: "Keep monitoring closely and re-score as the picture changes." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk of NIV failure", detail: "Early intubation may be better than waiting. Weigh this with the whole clinical picture." },
    ],
    unit: "points",
    guide: {
      use: "Use it 1 hour after NIV starts in an adult with acute hypoxaemic respiratory failure, to see who may need early intubation.",
      method: ["Score heart rate, pH, GCS, PaO₂/FiO₂ and respiratory rate at 1 hour.", "Add the points: 0 to 25. Above 5 is high risk."],
      cautions: ["It is not the only reason to intubate. Use it with clinical judgement.", "Accuracy differs by cause. It was built mostly in pneumonia, pulmonary oedema, COPD and ARDS."],
    },
    references: [
      { text: "Duan J, Han X, Bai L, Zhou L, Huang S. Intensive Care Med. 2017;43(2):192-199.", url: "https://pubmed.ncbi.nlm.nih.gov/27812731/" },
      { text: "Carrillo A, Lopez A, Carrillo L, et al. J Crit Care. 2020;60:152-158.", url: "https://pubmed.ncbi.nlm.nih.gov/32814270/" },
    ],
  },
  {
    slug: "pf-ratio",
    name: "P/F Ratio (Horowitz Index)",
    description: "PaO₂ divided by FiO₂, with the Berlin severity group for ARDS and the mortality that went with it.",
    category: "pulmonology",
    alsoIn: ["critical-care", "physiology", "medicine"],
    keywords: ["p/f ratio", "pao2/fio2", "horowitz", "ards", "berlin definition", "oxygenation index"],
    kind: "equation",
    fields: [
      num("pa", "Arterial PaO₂", "gasPressure", 10, 700),
      num("fi", "Inspired oxygen (FiO₂)", "percent", 21, 100, { initial: 21, hint: "21% on room air" }),
    ],
    compute: ({ pa, fi }) => {
      const ratio = round(pa / (fi / 100));
      if (ratio > 300) return { value: ratio, unit: "mmHg", tone: "ok", verdict: "Above the ARDS range", detail: "A ratio over 300 does not meet the Berlin oxygenation criterion." };
      if (ratio > 200) return { value: ratio, unit: "mmHg", tone: "caution", verdict: "Mild ARDS range", detail: "Mortality was about 27% in the Berlin dataset. ARDS also needs PEEP of 5 cmH₂O or more." };
      if (ratio > 100) return { value: ratio, unit: "mmHg", tone: "elevated", verdict: "Moderate ARDS range", detail: "Mortality was about 32% in the Berlin dataset." };
      return { value: ratio, unit: "mmHg", tone: "alarm", verdict: "Severe ARDS range", detail: "Mortality was about 45% in the Berlin dataset. Think of proning, paralysis and ECMO." };
    },
    guide: {
      use: "Use it to follow gas exchange in ventilated or oxygen-treated patients and to grade ARDS severity.",
      method: ["P/F = PaO₂ (mmHg) ÷ FiO₂ (as a fraction).", "Above 300: no ARDS range. 201 to 300 mild, 101 to 200 moderate, 100 or less severe."],
      cautions: ["Needs a measured FiO₂. Values estimated from flow rates on masks or prongs are rough.", "It cannot tell hypoventilation from V/Q mismatch.", "ARDS also needs acute onset, bilateral opacities and PEEP of at least 5 cmH₂O."],
    },
    references: [
      { text: "Horovitz JH, Carrico CJ, Shires GT. Pulmonary response to major injury. Arch Surg. 1974;108(3):349-355.", url: "https://pubmed.ncbi.nlm.nih.gov/4813333/" },
      { text: "ARDS Definition Task Force, Ranieri VM, Rubenfeld GD, et al. Acute respiratory distress syndrome: the Berlin Definition. JAMA. 2012;307(23):2526-2533.", url: "https://pubmed.ncbi.nlm.nih.gov/22797452/" },
    ],
  },
  {
    slug: "hope-score",
    name: "HOPE Score (Hypothermia Outcome Prediction after ECLS)",
    description: "Survival chance after rewarming with extracorporeal support in accidental hypothermic cardiac arrest.",
    category: "critical-care",
    alsoIn: ["cardiology", "medicine"],
    keywords: ["hope", "hypothermia", "cardiac arrest", "ecls", "ecmo", "rewarming", "avalanche"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Female", 0], ["Male", 1]]),
      yes("asp", "Hypothermia with asphyxia", 1, { initial: undefined, hint: "For a fully buried avalanche victim in doubt, answer No so survival is not underestimated" }),
      num("age", "Age", "years", 0, 100),
      num("k", "Serum potassium", "electrolyte", 1, 15),
      num("cpr", "CPR duration", "minutes", 1, 1000, { hint: "From the start of CPR to the start of ECLS" }),
      num("temp", "Core temperature", "temperature", 10, 32),
    ],
    compute: ({ sex, asp, age, k, cpr, temp }) => {
      const linear =
        2.44 - 1.55 * sex - 1.95 * asp - 0.0191 * age - 2.07 * Math.log2(k) - 0.573 * Math.log2(cpr) + 0.937 * temp - 0.0247 * temp ** 2;
      const survival = round(logistic(linear), 1);
      return survival < 10
        ? { value: survival, unit: "%", tone: "alarm", verdict: "Survival below 10%", detail: "ECLS is unlikely to help unless other favourable factors exist. Discuss goals of care. A 10% cut-off had a 97% negative predictive value in the derivation." }
        : { value: survival, unit: "%", tone: "ok", verdict: "Survival 10% or more", detail: "Contact an ECLS-capable centre and begin or continue ECLS rewarming, with good CPR and insulation." };
    },
    guide: {
      use: "Use it for an adult or child in accidental hypothermic arrest who may go on to ECLS rewarming, before transfer or major resources are committed.",
      method: ["Linear score = 2.44 − 1.55 × male − 1.95 × asphyxia − 0.0191 × age − 2.07 × log₂(K) − 0.573 × log₂(CPR minutes) + 0.937 × T − 0.0247 × T².", "Survival % = 100 × e^x ÷ (1 + e^x)."],
      cautions: ["Not for mild hypothermia without arrest, or arrest from trauma, sepsis or other causes.", "Use a measured core temperature.", "Built from retrospective data, mostly in adults. Witnessed arrest and a shockable rhythm were not included."],
    },
    references: [
      { text: "Pasquier M, Hugli O, Paal P, et al. Hypothermia outcome prediction after extracorporeal life support for hypothermic cardiac arrest patients: the HOPE score. Resuscitation. 2018;126:58-64.", url: "https://pubmed.ncbi.nlm.nih.gov/29481910/" },
      { text: "Pasquier M, Rousson V, Darocha T, et al. Resuscitation. 2019;139:321-328.", url: "https://pubmed.ncbi.nlm.nih.gov/30940473/" },
    ],
  },
  {
    slug: "lips-score",
    name: "Lung Injury Prediction Score (LIPS)",
    description: "Screens at-risk adults for later acute lung injury or ARDS from predisposing conditions, surgery, trauma and bedside modifiers.",
    category: "critical-care",
    alsoIn: ["pulmonology", "surgery", "anesthesia"],
    keywords: ["lips", "lung injury", "ards", "ali", "risk prediction", "sepsis", "pneumonia"],
    kind: "score",
    fields: [
      heading("Predisposing conditions"),
      yes("one", "Shock", 2),
      yes("two", "Aspiration", 2),
      yes("three", "Sepsis", 1),
      yes("four", "Pneumonia", 1.5),
      heading("High-risk surgery"),
      yes("five", "Spine surgery", 1),
      yes("six", "Acute abdomen", 2),
      yes("seven", "Cardiac surgery", 2.5),
      yes("eight", "Aortic vascular surgery", 3.5),
      yes("nine", "Operation was an emergency", 1.5, { hint: "Only with one of the operations above" }),
      heading("High-risk trauma"),
      yes("ten", "Traumatic brain injury", 2),
      yes("eleven", "Smoke inhalation", 2),
      yes("twelve", "Near drowning", 2),
      yes("thirteen", "Lung contusion", 1.5),
      yes("fourteen", "Multiple fractures", 1.5),
      heading("Risk modifiers"),
      yes("fifteen", "Alcohol misuse", 1),
      yes("sixteen", "Obesity, BMI above 30", 1),
      yes("seventeen", "Low albumin", 1),
      yes("eighteen", "Chemotherapy", 1),
      yes("nineteen", "FiO₂ above 0.35 (over 4 L/min)", 2),
      yes("twenty", "Respiratory rate above 30", 1.5),
      yes("twentyone", "SpO₂ below 95%", 1),
      yes("twentytwo", "Acidosis, pH below 7.35", 1.5),
      yes("twentythree", "Diabetes mellitus", -1, { hint: "Counts only when sepsis is present", when: (v) => v.three === 1 }),
    ],
    bands: [
      { upTo: 4, tone: "ok", verdict: "Lower risk of lung injury", detail: "Continue standard care and routine monitoring." },
      { upTo: Infinity, tone: "elevated", verdict: "Higher risk of lung injury", detail: "At a cut-off of 4, sensitivity was about 69% and specificity 78%. Consider lung-protective care, restrictive fluids and transfusion, and close watch on oxygen and work of breathing." },
    ],
    unit: "points",
    guide: {
      use: "Use it in adults with at least one classic risk factor for ARDS, in the first hours at triage, theatre hand-over, admission or ICU review.",
      method: ["Add the points of each risk factor present, including the modifiers.", "Diabetes subtracts 1 and only counts with sepsis.", "A total above 4 is high risk."],
      cautions: ["Adults only. Pregnant patients were excluded from the studies.", "Discrimination is good (AUC about 0.8) but not enough to decide care alone."],
    },
    references: [
      { text: "Trillo-Alvarez C, Cartin-Ceba R, Kor DJ, et al. Acute lung injury prediction score: derivation and validation in a population-based sample. Eur Respir J. 2011;37(3):604-609.", url: "https://pubmed.ncbi.nlm.nih.gov/20562130/" },
      { text: "Gajic O, Dabbagh O, Park PK, et al. Early identification of patients at risk of acute lung injury. Am J Respir Crit Care Med. 2011;183(4):462-470.", url: "https://pubmed.ncbi.nlm.nih.gov/20802164/" },
    ],
  },
  {
    slug: "macocha-score",
    name: "MACOCHA Score for Difficult Intubation",
    description: "Predicts difficult intubation in ICU patients from airway, illness and operator factors, scored 0 to 12.",
    category: "anesthesia",
    alsoIn: ["critical-care", "pulmonology", "ent"],
    keywords: ["macocha", "difficult intubation", "difficult airway", "mallampati", "icu intubation"],
    kind: "score",
    fields: [
      heading("Patient"),
      yes("mal", "Mallampati class III or IV", 5),
      yes("osa", "Obstructive sleep apnoea", 2),
      yes("spine", "Limited neck movement", 1),
      yes("open", "Mouth opening under 3 cm", 1),
      heading("Illness"),
      yes("coma", "Coma", 1),
      yes("o2", "Severe hypoxaemia, SpO₂ under 80%", 1),
      heading("Operator"),
      yes("doc", "Intubator is not an anaesthetist", 1),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "No predictor of difficulty present" },
      { upTo: Infinity, tone: "caution", verdict: "Difficulty becomes more likely as the score rises", detail: "In the validation cohort the score had an AUC of 0.86, sensitivity 73%, specificity 89%, and a negative predictive value of 98%. If difficulty is expected, bring extra staff and airway equipment." },
    ],
    unit: "points",
    guide: {
      use: "Use it before intubating an ICU patient to plan staff, equipment and technique.",
      method: ["Mallampati III or IV adds 5, sleep apnoea 2.", "Neck stiffness, mouth opening under 3 cm, coma, SpO₂ under 80% and a non-anaesthetist operator add 1 each.", "Total 0 (easy) to 12 (very difficult)."],
      cautions: ["This page does not set a single cut-off. The paper's full text should be checked for the threshold behind the quoted sensitivity and specificity.", "Mallampati needs a cooperative patient, which is often not possible in the ICU."],
    },
    references: [{ text: "De Jong A, Molinari N, Terzi N, et al. Early identification of patients at risk for difficult intubation in the intensive care unit: development and validation of the MACOCHA score. Am J Respir Crit Care Med. 2013;187(8):832-839.", url: "https://pubmed.ncbi.nlm.nih.gov/23348979/" }],
  },
];

export default calcs;
