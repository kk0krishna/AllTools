import { banded, num, pick, round, yes } from "../kit";
import type { Band, Calc, Values } from "../types";

const ISS_BANDS: Band[] = [
  { upTo: 8, tone: "ok", verdict: "Minor overall injury burden", detail: "ISS of 8 or less is usually grouped as minor." },
  { upTo: 15, tone: "caution", verdict: "Moderate injury burden", detail: "ISS of 9 to 15 is usually grouped as moderate. Major trauma is conventionally ISS above 15." },
  { upTo: 24, tone: "elevated", verdict: "Severe injury burden: major trauma", detail: "ISS above 15 is the usual research threshold for major trauma." },
  { upTo: Infinity, tone: "alarm", verdict: "Very severe injury burden", detail: "ISS of 25 or more is associated with high mortality. 75 is the maximum." },
];

const AIS_OPTIONS: [string, number][] = [
  ["No injury", 0],
  ["Minor", 1],
  ["Moderate", 2],
  ["Serious", 3],
  ["Severe", 4],
  ["Critical", 5],
  ["Unsurvivable", 6],
];

const ISS_REGIONS: [id: string, label: string][] = [
  ["head_neck", "Head and neck, worst injury"],
  ["face", "Face, worst injury"],
  ["chest", "Chest, worst injury"],
  ["abdomen", "Abdomen and pelvic contents, worst injury"],
  ["extremity", "Limbs and pelvic girdle, worst injury"],
  ["external", "Skin and soft tissue, worst injury"],
];

const ISS_MAX = 75;

const LEIDEN_LOW_MAX = 6;
const LEIDEN_HIGH_MIN = 8;
const LEIDEN_AGE_FACTOR = 0.02;
const LEIDEN_OTHER_IDS = ["sex", "joints", "symmetric", "stiffness", "tender", "swollen", "crp", "rf", "ccp"] as const;

const MESS_AMPUTATION_CUTOFF = 7;

const MIPSS_PLAIN_IDS = ["q1", "q4", "q5", "q6", "q7", "q8", "q9", "q10", "q11"] as const;

const flag = (value: number | undefined): number => (value ? 1 : 0);

function mipssLabel(score: number, version: "MIPSS70" | "MIPSS70+ v2.0"): { tone: Band["tone"]; verdict: string; detail: string } {
  if (version === "MIPSS70") {
    if (score <= 1) return { tone: "ok", verdict: "Low risk", detail: "Median overall survival about 27.7 years." };
    if (score <= 4) return { tone: "caution", verdict: "Intermediate risk", detail: "Median overall survival about 7.1 years." };
    return { tone: "alarm", verdict: "High risk", detail: "Median overall survival about 2.3 years." };
  }
  if (score === 0) return { tone: "ok", verdict: "Very low risk", detail: "No median survival is given for this group in the source." };
  if (score <= 2) return { tone: "ok", verdict: "Low risk", detail: "Median overall survival about 10.3 years." };
  if (score <= 4) return { tone: "caution", verdict: "Intermediate risk", detail: "Median overall survival about 7.0 years." };
  if (score <= 8) return { tone: "elevated", verdict: "High risk", detail: "Median overall survival about 3.5 years." };
  return { tone: "alarm", verdict: "Very high risk", detail: "Median overall survival about 1.8 years." };
}

function mipssScore(values: Values): { score: number; version: "MIPSS70" | "MIPSS70+ v2.0" } {
  if (values.k === 0) {
    return { score: MIPSS_PLAIN_IDS.reduce((total, id) => total + (values[id] ?? 0), 0), version: "MIPSS70" };
  }
  const anaemia = values.sex === 0 ? values.q2 : values.q3;
  const score =
    (anaemia ?? 0) +
    flag(values.q6) +
    2 * flag(values.q8) +
    2 * flag(values.q9) +
    2 * flag(values.q10) +
    3 * flag(values.q11) +
    (values.q12 ?? 0) +
    (values.q13 ?? 0);
  return { score, version: "MIPSS70+ v2.0" };
}

const calcs: Calc[] = [
  {
    slug: "injury-severity-score",
    name: "Injury Severity Score (ISS)",
    description: "Rates overall severity of multiple trauma from the worst injury in each of six body regions, mainly for audit and research.",
    category: "surgery",
    alsoIn: ["critical-care", "forensic-medicine", "anatomy", "orthopedics"],
    keywords: ["iss", "injury severity", "ais", "trauma score", "polytrauma", "major trauma"],
    kind: "score",
    fields: ISS_REGIONS.map(([id, label]) => pick(id, label, AIS_OPTIONS, { initial: 0, hint: "Abbreviated Injury Scale grade, 0 to 6" })),
    compute: (values) => {
      const grades = ISS_REGIONS.map(([id]) => values[id] ?? 0);
      if (grades.includes(6)) {
        return { ...banded(ISS_MAX, ISS_BANDS), tone: "alarm", verdict: "Very severe injury burden: an unsurvivable injury is present", detail: "Any region graded 6 sets the ISS to 75 by definition." };
      }
      const [first = 0, second = 0, third = 0] = [...grades].sort((a, b) => b - a);
      const score = first ** 2 + second ** 2 + third ** 2;
      return banded(score, ISS_BANDS, { rows: [["Three worst regions", `${first}, ${second}, ${third}`]] });
    },
    guide: {
      use: "Use it to summarise how badly a multiply injured patient was hurt, for registries, audit and research. It is not a bedside triage tool.",
      method: [
        "Grade the single worst injury in each of the six regions from 0 to 6 (AIS).",
        "Take the three highest grades A, B and C.",
        "ISS = A² + B² + C².",
        "Any region graded 6 gives an ISS of 75.",
      ],
      cautions: [
        "Only one injury per region counts, so two severe injuries in the same region are under-represented.",
        "Different grade combinations can give the same ISS with different outcomes.",
        "Do not delay resuscitation to calculate it.",
      ],
    },
    references: [
      { text: "Baker SP, O'Neill B, Haddon W Jr, Long WB. J Trauma. 1974;14(3):187-196.", url: "https://pubmed.ncbi.nlm.nih.gov/4814394/" },
    ],
  },
  {
    slug: "ips-e-cll",
    name: "IPS-E for Early-Stage CLL",
    description: "Estimates the chance that an asymptomatic early-stage CLL patient will need treatment, using three simple findings.",
    category: "hematology",
    alsoIn: ["oncology", "pathology", "medicine"],
    keywords: ["ips-e", "cll", "chronic lymphocytic leukaemia", "leukemia", "igHV", "watch and wait", "binet a"],
    kind: "score",
    fields: [
      yes("q1", "IGHV genes unmutated"),
      yes("q2", "Lymphocyte count above 15 ×10⁹/L", 1, { hint: "Absolute lymphocyte count" }),
      yes("q3", "Palpable lymph nodes"),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low risk of needing treatment", detail: "About 8.4% needed treatment within 5 years in the validation cohort." },
      { upTo: 1, tone: "caution", verdict: "Intermediate risk of needing treatment", detail: "About 28.4% needed treatment within 5 years." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk of needing treatment", detail: "About 61.2% needed treatment within 5 years. Plan closer follow-up." },
    ],
    guide: {
      use: "Use it at diagnosis of Rai 0 to II or Binet A CLL in a patient with no symptoms, to plan how closely to follow them.",
      method: ["Each finding present adds 1 point.", "0 is low, 1 is intermediate, 2 or 3 is high."],
      cautions: [
        "Valid only for early-stage, asymptomatic disease.",
        "IGHV status is needed, and may not be available at diagnosis.",
        "It predicts the need for treatment, not survival.",
      ],
    },
    references: [
      { text: "Condoluci A, Terzi di Bergamo L, Langerbeins P, et al. Blood. 2020;135(21):1859-1869.", url: "https://pubmed.ncbi.nlm.nih.gov/32267500/" },
      { text: "Smolej L, Turcsanyi P, Kubova Z, et al. Br J Haematol. 2021;193(1):133-137.", url: "https://pubmed.ncbi.nlm.nih.gov/33280081/" },
    ],
  },
  {
    slug: "kocher-criteria",
    name: "Kocher Criteria for Septic Arthritis of the Hip",
    description: "Four-item rule giving the chance of septic arthritis rather than transient synovitis when a child has a painful, irritable hip.",
    category: "pediatrics",
    alsoIn: ["orthopedics", "microbiology", "medicine"],
    keywords: ["kocher", "septic arthritis", "transient synovitis", "irritable hip", "child limp"],
    kind: "score",
    fields: [
      yes("weight_bearing_inability", "Cannot bear weight on the leg"),
      yes("temperature", "Fever above 38.5 °C (101.3 °F)"),
      yes("esr_40", "ESR above 40 mm/h"),
      yes("white_blood_cell_count", "White cell count above 12,000 per mm³", 1, { hint: "Above 12 ×10⁹/L" }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Septic arthritis unlikely", detail: "About 0.2% probability in the derivation study." },
      { upTo: 1, tone: "caution", verdict: "Low probability", detail: "About 3% probability of septic arthritis." },
      { upTo: 2, tone: "elevated", verdict: "Intermediate probability", detail: "About 40% probability. Further work-up or aspiration is reasonable." },
      { upTo: 3, tone: "alarm", verdict: "High probability", detail: "About 93% probability. Involve orthopaedics early." },
      { upTo: Infinity, tone: "alarm", verdict: "Very high probability", detail: "About 99.6% probability. Involve orthopaedics early." },
    ],
    guide: {
      use: "Use it for children with an acutely painful hip when septic arthritis and transient synovitis are both possible.",
      method: ["Each finding present adds 1 point.", "The number of findings gives the probability of septic arthritis."],
      cautions: [
        "Probabilities come from one hospital. Later validation found lower figures, so treat the middle scores as grey zones.",
        "A low count does not replace clinical judgement in an ill-looking child.",
      ],
    },
    references: [
      { text: "Kocher MS, Zurakowski D, Kasser JR. J Bone Joint Surg Am. 1999;81(12):1662-1670.", url: "https://pubmed.ncbi.nlm.nih.gov/10608376/" },
      { text: "Kocher MS, Mandiga R, Zurakowski D, Barnewolt C, Kasser JR. J Bone Joint Surg Am. 2004;86(8):1629-1635.", url: "https://pubmed.ncbi.nlm.nih.gov/15292409/" },
    ],
  },
  {
    slug: "leiden-prediction-rule",
    name: "Leiden Prediction Rule for Undifferentiated Arthritis",
    description: "Scores the chance that recent-onset undifferentiated arthritis will progress to rheumatoid arthritis.",
    category: "rheumatology",
    alsoIn: ["medicine", "orthopedics", "pathology"],
    keywords: ["leiden", "undifferentiated arthritis", "rheumatoid arthritis", "early arthritis", "anti-ccp", "prediction rule"],
    kind: "score",
    fields: [
      num("age", "Age", "years", 16, 100),
      pick("sex", "Sex", [["Male", 0], ["Female", 1]]),
      pick("joints", "Joints involved", [["Small joints of hands or feet", 0.5], ["Upper limbs only", 1], ["Upper and lower limbs", 1.5], ["Other pattern", 0]]),
      yes("symmetric", "Symmetrical joint involvement", 0.5),
      pick("stiffness", "Morning stiffness", [["Under 30 min", 0], ["30 to 59 min", 0.5], ["60 min or more", 1]], { initial: 0 }),
      pick("tender", "Tender joints (of 68)", [["Fewer than 4", 0], ["4 to 10", 0.5], ["11 or more", 1]], { initial: 0 }),
      pick("swollen", "Swollen joints (of 66)", [["Fewer than 4", 0], ["4 to 10", 0.5], ["11 or more", 1]], { initial: 0 }),
      pick("crp", "C-reactive protein (mg/L)", [["Under 5", 0], ["5 to 50", 0.5], ["51 or more", 1.5]], { initial: 0 }),
      yes("rf", "Rheumatoid factor positive"),
      yes("ccp", "Anti-CCP antibodies positive", 2),
    ],
    compute: (values) => {
      const score = round(values.age * LEIDEN_AGE_FACTOR + LEIDEN_OTHER_IDS.reduce((total, id) => total + (values[id] ?? 0), 0), 2);
      if (score <= LEIDEN_LOW_MAX) {
        return { value: score, unit: "points", tone: "ok", verdict: "Low risk of progressing to rheumatoid arthritis", detail: "Negative predictive value about 83% in the validation cohorts. Re-score if new joints or results appear." };
      }
      if (score < LEIDEN_HIGH_MIN) {
        return { value: score, unit: "points", tone: "caution", verdict: "Indeterminate risk", detail: "Follow closely, repeat the assessment and consider early rheumatology review." };
      }
      return { value: score, unit: "points", tone: "alarm", verdict: "High risk of rheumatoid arthritis", detail: "Positive predictive value about 97% in the validation cohorts. Refer to rheumatology." };
    },
    guide: {
      use: "Use it for adults with newly started joint swelling that fits no named rheumatic disease yet, to judge the risk of rheumatoid arthritis.",
      method: [
        "Score = age × 0.02 plus the points of the nine other items.",
        "6.0 or less is low risk. Above 6.0 and below 8.0 is indeterminate. 8.0 or more is high risk.",
      ],
      cautions: [
        "Derived in Dutch early-arthritis clinics. Calibration may differ elsewhere.",
        "Take blood tests and joint counts before starting steroids or DMARDs.",
      ],
    },
    references: [
      { text: "van der Helm-van Mil AH, le Cessie S, van Dongen H, et al. Arthritis Rheum. 2007;56(2):433-440.", url: "https://pubmed.ncbi.nlm.nih.gov/17265478/" },
      { text: "van der Helm-van Mil AH, Detert J, le Cessie S, et al. Arthritis Rheum. 2008;58(8):2241-2247.", url: "https://pubmed.ncbi.nlm.nih.gov/18668546/" },
    ],
  },
  {
    slug: "lrinec-score",
    name: "LRINEC Score for Necrotizing Fasciitis",
    description: "Blood-test score that raises or lowers suspicion of necrotising soft tissue infection versus severe cellulitis or abscess.",
    category: "surgery",
    alsoIn: ["microbiology", "critical-care", "dermatology", "pathology"],
    keywords: ["lrinec", "necrotizing fasciitis", "necrotising", "soft tissue infection", "cellulitis", "gangrene"],
    kind: "score",
    fields: [
      pick("crp", "C-reactive protein", [["Below 150 mg/L (15 mg/dL)", 0], ["150 mg/L (15 mg/dL) or more", 4]], { initial: 0 }),
      pick("white_blood_cell_count", "White cell count (×10³/µL)", [["Under 15", 0], ["15 to 25", 1], ["Over 25", 2]], { initial: 0 }),
      pick("hemoglobin", "Haemoglobin (g/dL)", [["Over 13.5", 0], ["11 to 13.5", 1], ["Under 11", 2]], { initial: 0 }),
      pick("sodium", "Sodium (mmol/L)", [["135 or more", 0], ["Under 135", 2]], { initial: 0 }),
      pick("creatinine", "Creatinine", [["1.6 mg/dL (141 µmol/L) or less", 0], ["Over 1.6 mg/dL (141 µmol/L)", 2]], { initial: 0 }),
      pick("glucose", "Glucose", [["180 mg/dL (10 mmol/L) or less", 0], ["Over 180 mg/dL (10 mmol/L)", 1]], { initial: 0 }),
    ],
    bands: [
      { upTo: 5, tone: "ok", verdict: "Low risk (under 50% chance of necrotising infection)", detail: "A low score does not exclude it. Examine the patient and act on clinical suspicion." },
      { upTo: 7, tone: "elevated", verdict: "Intermediate risk (50 to 75% chance)", detail: "Consider early surgical review." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk (over 75% chance)", detail: "Seek urgent surgical assessment." },
    ],
    guide: {
      use: "Use it when a soft tissue infection is severe and the picture is unclear. If suspicion is already high on examination, go to surgery without scoring.",
      method: ["CRP 150 mg/L or more: 4. WBC 15 to 25: 1, over 25: 2.", "Hb 11 to 13.5: 1, under 11: 2. Sodium under 135: 2.", "Creatinine over 1.6 mg/dL: 2. Glucose over 180 mg/dL: 1.", "Add the points. 0 to 5 low, 6 to 7 intermediate, 8 or more high."],
      cautions: [
        "Sensitivity was poor in several external validations, so a low score must not delay surgery.",
        "Derived from a single Singapore hospital.",
      ],
    },
    references: [
      { text: "Wong CH, Khin LW, Heng KS, Tan KC, Low CO. Crit Care Med. 2004;32(7):1535-1541.", url: "https://pubmed.ncbi.nlm.nih.gov/15241098/" },
    ],
  },
  {
    slug: "mess-score",
    name: "Mangled Extremity Severity Score (MESS)",
    description: "Helps judge whether a severely injured limb can be saved or is likely to need amputation.",
    category: "orthopedics",
    alsoIn: ["surgery", "critical-care", "forensic-medicine"],
    keywords: ["mess", "mangled extremity", "amputation", "limb salvage", "open fracture", "trauma"],
    kind: "score",
    fields: [
      yes("ischemia_6_hours", "Limb ischaemia lasting over 6 hours", 1, { initial: undefined, hint: "Doubles the ischaemia points" }),
      pick("limb_ischemia", "Limb perfusion", [
        ["Pulse reduced, perfusion normal", 1],
        ["No pulse, tingling, slow capillary refill", 2],
        ["Cold, paralysed, numb", 3],
      ]),
      pick("age", "Age", [["Under 30", 0], ["30 to 49", 1], ["50 or older", 2]]),
      pick("shock", "Blood pressure", [["Systolic over 90 throughout", 0], ["Brief low pressure", 1], ["Low pressure that persists", 2]]),
      pick("injury", "Energy of injury", [
        ["Low: stab, gunshot, simple fracture", 1],
        ["Medium: dislocation, open or multiple fractures", 2],
        ["High: fast crash or rifle round", 3],
        ["Very high: fast crash with gross contamination", 4],
      ]),
    ],
    compute: ({ ischemia_6_hours, limb_ischemia, age, shock, injury }) => {
      const ischaemiaPoints = limb_ischemia * (ischemia_6_hours === 1 ? 2 : 1);
      const score = ischaemiaPoints + age + shock + injury;
      const rows: [string, string][] = [["Ischaemia points counted", String(ischaemiaPoints)]];
      return score >= MESS_AMPUTATION_CUTOFF
        ? { value: score, unit: "points", tone: "alarm", verdict: "Amputation likely in the original series", detail: "Scores of 7 or more predicted amputation, but this cut-off performed poorly in a large prospective study. Decide with an experienced surgeon.", rows }
        : { value: score, unit: "points", tone: "ok", verdict: "Limb salvage likely", detail: "Scores below 7 were associated with salvage in the original series.", rows };
    },
    guide: {
      use: "Use it in adults with a severe limb injury, mostly of the leg, once they are stabilised and while deciding between salvage and amputation.",
      method: ["Ischaemia points: 1, 2 or 3. If ischaemia lasts over 6 hours, double them.", "Add age points (0 to 2), shock points (0 to 2) and injury energy points (1 to 4).", "7 or more suggests amputation."],
      cautions: [
        "Newer reconstructive methods may justify a higher cut-off.",
        "In arms, salvage is attempted far more readily whatever the score.",
        "The age boundary at exactly 50 differs between sources. Here 50 counts in the older group.",
      ],
    },
    references: [
      { text: "Johansen K, Daines M, Howey T, Helfet D, Hansen ST Jr. J Trauma. 1990;30(5):568-572.", url: "https://pubmed.ncbi.nlm.nih.gov/2342140/" },
      { text: "Togawa S, Yamami N, Nakayama H, Mano Y, Ikegami K, Ozeki S. J Bone Joint Surg Br. 2005;87(11):1516-1519.", url: "https://pubmed.ncbi.nlm.nih.gov/16260670/" },
    ],
  },
  {
    slug: "mekhail-motzer-score",
    name: "Mekhail Extension of the Motzer Score (Renal Cell Carcinoma)",
    description: "Groups patients with untreated metastatic renal cell carcinoma by expected survival using six risk factors.",
    category: "oncology",
    alsoIn: ["nephrology", "hematology", "pathology"],
    keywords: ["mekhail", "motzer", "renal cell carcinoma", "kidney cancer", "msk score", "metastatic rcc"],
    kind: "score",
    fields: [
      yes("ldh", "LDH more than 1.5 times the upper limit", 1, { hint: "Upper limit about 140 U/L in the source" }),
      yes("hgb", "Haemoglobin below the lower limit of normal", 1, { hint: "Roughly under 12 g/dL (120 g/L)" }),
      yes("ca", "Corrected calcium above 10 mg/dL (2.5 mmol/L)"),
      yes("time", "Under 1 year from diagnosis to systemic treatment"),
      yes("radiation", "Earlier radiotherapy"),
      yes("mets", "Two or more metastatic sites"),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Favourable risk", detail: "Median survival about 28 months in the source cohort." },
      { upTo: 2, tone: "elevated", verdict: "Intermediate risk", detail: "Median survival about 14 months." },
      { upTo: Infinity, tone: "alarm", verdict: "Poor risk", detail: "Median survival about 5 months." },
    ],
    guide: {
      use: "Use it for prognosis in previously untreated metastatic renal cell carcinoma, for example when thinking about trial entry.",
      method: ["Each factor present adds 1 point, out of 6.", "0 to 1 favourable, 2 intermediate, 3 or more poor."],
      cautions: [
        "Built on patients treated before modern targeted drugs and immunotherapy, so survival figures are likely out of date.",
        "Later studies did not reproduce the same predictors.",
      ],
    },
    references: [
      { text: "Mekhail TM, Abou-Jawde RM, Boumerhi G, et al. J Clin Oncol. 2005;23(4):832-841.", url: "https://doi.org/10.1200/JCO.2005.05.179" },
    ],
  },
  {
    slug: "mipss70-score",
    name: "MIPSS70 and MIPSS70+ v2.0 for Primary Myelofibrosis",
    description: "Risk score for transplant-age patients with primary myelofibrosis. Uses MIPSS70+ v2.0 if karyotype is available, otherwise MIPSS70.",
    category: "hematology",
    alsoIn: ["oncology", "pathology"],
    keywords: ["mipss70", "mipss70+", "myelofibrosis", "pmf", "transplant", "karyotype", "calr"],
    kind: "score",
    fields: [
      pick("k", "Karyotype result", [["Not available", 0], ["Available", 1]], { initial: 0 }),
      pick("sex", "Sex", [["Male", 0], ["Female", 1]], { when: (v) => v.k === 1 }),
      yes("q12", "Unfavourable karyotype, not very high risk", 3, {
        hint: "Complex pattern, or one or two changes among trisomy 8, loss of 7q, loss of 5 or 5q. If any change from the very high-risk list on the next question is present, answer No here and Yes there.",
        when: (v) => v.k === 1,
      }),
      yes("q13", "Very high-risk karyotype", 4, {
        hint: "Any of: monosomy 7, i(17q), inv(3)/3q21, 12p deletion, 11q deletion or 11q23 change, or autosomal trisomy other than +8 and +9",
        when: (v) => v.k === 1 && v.q12 === 0,
      }),
      yes("q1", "Haemoglobin under 10 g/dL", 1, { when: (v) => v.k === 0 }),
      pick("q2", "Haemoglobin (g/dL), male", [["11 or more", 0], ["9 to 10.9", 1], ["Under 9", 2]], { initial: 0, when: (v) => v.k === 1 && v.sex === 0 }),
      pick("q3", "Haemoglobin (g/dL), female", [["10 or more", 0], ["8 to 9.9", 1], ["Under 8", 2]], { initial: 0, when: (v) => v.k === 1 && v.sex === 1 }),
      yes("q4", "Platelets under 100,000 per µL", 2, { when: (v) => v.k === 0 }),
      yes("q5", "White cells over 25,000 per µL", 2, { when: (v) => v.k === 0 }),
      yes("q6", "Circulating blasts 2% or more"),
      yes("q7", "Marrow fibrosis grade 2 or more", 1, { when: (v) => v.k === 0 }),
      yes("q8", "Constitutional symptoms"),
      yes("q9", "No CALR type 1-like mutation"),
      yes("q10", "High molecular risk mutation", 1, { hint: "ASXL1, EZH2, SRSF2 or IDH1/2. With karyotype also U2AF1 Q157." }),
      yes("q11", "Two or more high-risk mutations", 2, { hint: "Several mutations in one gene count once", when: (v) => v.q10 === 1 }),
    ],
    compute: (values) => {
      const { score, version } = mipssScore(values);
      const { tone, verdict, detail } = mipssLabel(score, version);
      return { value: score, unit: "points", tone, verdict, detail, rows: [["Model used", version]] };
    },
    guide: {
      use: "Use it in primary myelofibrosis, mainly in patients aged 70 or younger being considered for stem cell transplant.",
      method: [
        "Without karyotype, MIPSS70 adds: Hb 1, platelets 2, white cells 2, blasts 1, fibrosis 1, symptoms 1, no CALR type 1 1, HMR 1, two or more HMR 2.",
        "With karyotype, MIPSS70+ v2.0 adds: anaemia 1 or 2, blasts 1, symptoms 2, no CALR type 1 2, HMR 2, two or more HMR 3, unfavourable karyotype 3 or very high risk 4.",
        "MIPSS70: 0 to 1 low, 2 to 4 intermediate, 5 or more high.",
        "MIPSS70+ v2.0: 0 very low, 1 to 2 low, 3 to 4 intermediate, 5 to 8 high, 9 or more very high.",
      ],
      cautions: [
        "Not designed for patients over 70 or frail patients who will not be transplanted.",
        "Two or more mutations is offered only after a high-risk mutation is selected.",
        "Survival figures are medians from the derivation cohorts.",
      ],
    },
    references: [
      { text: "Guglielmelli P, Lasho TL, Rotunno G, et al. J Clin Oncol. 2018;36(4):310-318.", url: "https://pubmed.ncbi.nlm.nih.gov/29226763/" },
      { text: "Tefferi A, Guglielmelli P, Lasho TL, et al. J Clin Oncol. 2018;36(17):1769-1770.", url: "https://pubmed.ncbi.nlm.nih.gov/29708808/" },
    ],
  },
];

export default calcs;
