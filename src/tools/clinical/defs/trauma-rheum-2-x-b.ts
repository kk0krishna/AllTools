import { banded, num, pick, round, sum, yes } from "../kit";
import type { Band, Calc, Outcome } from "../types";

const NDI_BANDS: Band[] = [
  { upTo: 4, tone: "ok", verdict: "No disability", detail: "Score out of 50. Double it for a percentage." },
  { upTo: 14, tone: "caution", verdict: "Mild disability", detail: "Score out of 50. Double it for a percentage." },
  { upTo: 24, tone: "elevated", verdict: "Moderate disability", detail: "Score out of 50. Double it for a percentage." },
  { upTo: 34, tone: "alarm", verdict: "Severe disability", detail: "Score out of 50. Double it for a percentage." },
  { upTo: Infinity, tone: "alarm", verdict: "Complete disability", detail: "Score out of 50. Double it for a percentage." },
];

const NDI_ITEMS: [id: string, label: string, levels: string[]][] = [
  ["q1", "Pain intensity", ["None", "Very mild", "Moderate", "Fairly severe", "Very severe", "Worst imaginable"]],
  ["q2", "Personal care", ["Normal, no extra pain", "Normal, extra pain", "Painful, slow, careful", "Some help needed", "Help needed daily", "Bed-bound, barely washing"]],
  ["q3", "Lifting", ["Heavy loads, no pain", "Heavy loads, extra pain", "Heavy loads only if table height", "Light to medium loads only", "Very light loads only", "Cannot lift"]],
  ["q4", "Reading", ["As much as wanted, no pain", "Unlimited, slight pain", "Unlimited, moderate pain", "Limited by moderate pain", "Limited by severe pain", "Cannot read"]],
  ["q5", "Headaches", ["None", "Slight, infrequent", "Moderate, infrequent", "Moderate, frequent", "Severe, frequent", "Almost constant"]],
  ["q6", "Concentration", ["Full, no difficulty", "Full, slight difficulty", "Fair difficulty", "A lot of difficulty", "Great difficulty", "Cannot concentrate"]],
  ["q7", "Work", ["As much as wanted", "Usual work only", "Most of usual work", "Not usual work", "Hardly any work", "No work"]],
  ["q8", "Driving", ["No pain", "Unlimited, slight pain", "Unlimited, moderate pain", "Limited by moderate pain", "Limited by severe pain", "Cannot drive"]],
  ["q9", "Sleeping", ["No trouble", "Under 1 h lost", "1 to 2 h lost", "2 to 3 h lost", "3 to 5 h lost", "5 to 7 h lost"]],
  ["q10", "Recreation", ["All activities, no pain", "All activities, some pain", "Most activities", "A few activities", "Hardly any activity", "None"]],
];

const PMP_BANDS: Band[] = [
  { upTo: 5.5, tone: "ok", verdict: "Very low risk of perioperative death", detail: "About 0.1% in the derivation data (scores -1 to 5)." },
  { upTo: 10.5, tone: "ok", verdict: "Low risk of perioperative death", detail: "About 0.6% (scores 6 to 10)." },
  { upTo: 15.5, tone: "caution", verdict: "Moderate risk of perioperative death", detail: "About 2.4% (scores 11 to 15)." },
  { upTo: 20.5, tone: "elevated", verdict: "High risk of perioperative death", detail: "About 12.6% (scores 16 to 20)." },
  { upTo: 25.5, tone: "alarm", verdict: "Very high risk of perioperative death", detail: "About 37.5% (scores 21 to 25)." },
  { upTo: Infinity, tone: "alarm", verdict: "Extreme risk of perioperative death", detail: "About 40.0% (scores 26 to 30)." },
];

const ML_PER_KG_PER_PERCENT = 4;
const PARKLAND_FIRST_PERIOD_HOURS = 8;
const PARKLAND_SECOND_PERIOD_HOURS = 16;

const RTS_WEIGHTS = { gcs: 0.9368, sbp: 0.7326, rr: 0.2908 } as const;
const RTS_MAX = 7.84;
const TRIAGE_RTS_TRAUMA_CENTRE_BELOW = 11;

function codedGcs(gcs: number): number {
  if (gcs >= 13) return 4;
  if (gcs >= 9) return 3;
  if (gcs >= 6) return 2;
  return gcs >= 4 ? 1 : 0;
}

function codedSbp(sbp: number): number {
  if (sbp > 89) return 4;
  if (sbp > 75) return 3;
  if (sbp >= 50) return 2;
  return sbp > 0 ? 1 : 0;
}

function codedRr(rr: number): number {
  if (rr > 29) return 3;
  if (rr >= 10) return 4;
  if (rr >= 6) return 2;
  return rr > 0 ? 1 : 0;
}

const IMAGE_NEEDED = "Image";

function imagingOutcome(needed: boolean, test: string, why: string): Outcome {
  return needed
    ? { value: IMAGE_NEEDED, tone: "alarm", verdict: `${test} needed: ${why}` }
    : { value: "No imaging", tone: "ok", verdict: `${test} not needed by this rule`, detail: "Clinical judgement still applies if the examination is unreliable." };
}

const calcs: Calc[] = [
  {
    slug: "neck-disability-index",
    name: "Neck Disability Index (NDI)",
    description: "Ten-item questionnaire scoring how much neck pain limits daily activities, for baseline and follow-up.",
    category: "orthopedics",
    alsoIn: ["neurology", "rheumatology", "medicine"],
    keywords: ["ndi", "neck pain", "disability", "whiplash", "cervical", "radiculopathy"],
    kind: "questionnaire",
    fields: NDI_ITEMS.map(([id, label, levels]) =>
      pick(id, label, levels.map((text, points): [string, number] => [text, points]), { initial: 0 }),
    ),
    compute: (values) => {
      const score = sum(values);
      return banded(score, NDI_BANDS, { rows: [["Percentage", `${score * 2}%`]] });
    },
    guide: {
      use: "Use it for acute or chronic neck pain, at diagnosis and at follow-up, to track how daily function changes with treatment.",
      method: ["Each of the 10 sections scores 0 to 5.", "Add them for a total out of 50, or double it for a percentage.", "0 to 4 none, 5 to 14 mild, 15 to 24 moderate, 25 to 34 severe, 35 to 50 complete."],
      cautions: [
        "Item wording is shortened here. Use the official form for formal scoring.",
        "A change of about 5 points is generally taken as clinically important.",
        "It measures function, not pain intensity or mood.",
      ],
    },
    references: [
      { text: "Vernon H, Mior S. J Manipulative Physiol Ther. 1991;14(7):409-415.", url: "https://pubmed.ncbi.nlm.nih.gov/1834753/" },
      { text: "Vernon H. J Manipulative Physiol Ther. 2008;31(7):491-502.", url: "https://pubmed.ncbi.nlm.nih.gov/18803999/" },
    ],
  },
  {
    slug: "nexus-c-spine-criteria",
    name: "NEXUS Low-Risk Criteria for C-Spine Imaging",
    description: "Five-point clinical rule to clear the cervical spine without imaging after blunt trauma.",
    category: "orthopedics",
    alsoIn: ["radiology", "surgery", "neurology", "anatomy"],
    keywords: ["nexus", "c-spine", "cervical spine", "blunt trauma", "neck injury", "clearance"],
    kind: "criteria",
    fields: [
      yes("focal_neurologic_deficit", "Focal neurological deficit", 1, { initial: undefined }),
      yes("midline_spinal_tenderness", "Midline neck tenderness", 1, { initial: undefined }),
      yes("altered_consciousness", "Altered level of alertness", 1, { initial: undefined }),
      yes("intoxication", "Signs of intoxication", 1, { initial: undefined }),
      yes("injury", "Painful distracting injury", 1, { initial: undefined }),
    ],
    compute: (values) => {
      const present = sum(values);
      return present > 0
        ? { value: IMAGE_NEEDED, tone: "alarm", verdict: "Imaging needed: at least one criterion is present" }
        : { value: "No imaging", tone: "ok", verdict: "Low risk: cervical spine can be cleared clinically", detail: "All five criteria must be absent." };
    },
    guide: {
      use: "Use it in blunt trauma patients when deciding whether neck imaging can be skipped.",
      method: ["Check the five items: neurological deficit, midline tenderness, altered alertness, intoxication, distracting injury.", "Any item present means imaging. All absent means imaging can be avoided."],
      cautions: [
        "Sensitivity may be lower in people over 65.",
        "Unreliable in patients who cannot be examined well.",
        "Imaging is still needed if clinical suspicion stays high.",
      ],
    },
    references: [
      { text: "Hoffman JR, Wolfson AB, Todd K, Mower WR. Ann Emerg Med. 1998;32(4):461-469.", url: "https://pubmed.ncbi.nlm.nih.gov/9774931/" },
      { text: "Hoffman JR, Mower WR, Wolfson AB, Todd KH, Zucker MI. N Engl J Med. 2000;343(2):94-99.", url: "https://pubmed.ncbi.nlm.nih.gov/10891516/" },
    ],
  },
  {
    slug: "ottawa-ankle-rules",
    name: "Ottawa Ankle Rules",
    description: "Tells whether an ankle or midfoot injury needs an X-ray series, to avoid unnecessary imaging.",
    category: "orthopedics",
    alsoIn: ["radiology", "surgery", "anatomy"],
    keywords: ["ottawa ankle", "ankle fracture", "midfoot", "x-ray rule", "malleolus", "navicular"],
    kind: "criteria",
    fields: [
      pick("location", "Site of pain", [["Malleolar zone (ankle)", 0], ["Midfoot zone", 1]]),
      yes("tender_a", "Bone tenderness at the back edge or tip of the lateral malleolus", 1, { initial: undefined, when: (v) => v.location === 0 }),
      yes("tender_b", "Bone tenderness at the back edge or tip of the medial malleolus", 1, { initial: undefined, when: (v) => v.location === 0 }),
      yes("tender_c", "Bone tenderness at the base of the fifth metatarsal", 1, { initial: undefined, when: (v) => v.location === 1 }),
      yes("tender_d", "Bone tenderness at the navicular", 1, { initial: undefined, when: (v) => v.location === 1 }),
      yes("weightbear", "Could not take four steps, both at injury and in the department", 1, { initial: undefined }),
    ],
    compute: ({ location, tender_a, tender_b, tender_c, tender_d, weightbear }) =>
      location === 0
        ? imagingOutcome(tender_a === 1 || tender_b === 1 || weightbear === 1, "Ankle X-ray series", "malleolar tenderness or inability to bear weight")
        : imagingOutcome(tender_c === 1 || tender_d === 1 || weightbear === 1, "Foot X-ray series", "midfoot tenderness or inability to bear weight"),
    guide: {
      use: "Use it for patients aged 2 or more with acute ankle or midfoot pain after injury.",
      method: ["Malleolar pain: X-ray if lateral or medial malleolar bone tenderness, or cannot bear weight.", "Midfoot pain: X-ray if tenderness at the fifth metatarsal base or navicular, or cannot bear weight.", "Bearing weight means four steps, limping allowed."],
      cautions: [
        "Highly sensitive but not specific: a positive result often shows no fracture.",
        "Judge clinically when the patient is intoxicated, distracted by another injury, or cannot cooperate.",
        "Use with care under age 18.",
      ],
    },
    references: [
      { text: "Stiell IG, Greenberg GH, McKnight RD, et al. Ann Emerg Med. 1992;21(4):384-390.", url: "https://pubmed.ncbi.nlm.nih.gov/1554175/" },
      { text: "Stiell IG, Greenberg GH, McKnight RD, et al. JAMA. 1993;269(9):1127-1132.", url: "https://pubmed.ncbi.nlm.nih.gov/8433468/" },
    ],
  },
  {
    slug: "ottawa-knee-rules",
    name: "Ottawa Knee Rules",
    description: "Five findings that tell whether an acute knee injury needs an X-ray series or can be managed without one.",
    category: "orthopedics",
    alsoIn: ["radiology", "surgery", "anatomy"],
    keywords: ["ottawa knee", "knee fracture", "patella", "fibular head", "x-ray rule"],
    kind: "criteria",
    fields: [
      yes("age_55", "Age 55 or older", 1, { initial: undefined }),
      yes("patella_tenderness", "Tenderness of the patella alone, with no other bony tenderness", 1, { initial: undefined }),
      yes("fibular_tenderness", "Tenderness at the head of the fibula", 1, { initial: undefined }),
      yes("knee_flex_unable", "Cannot bend the knee to 90°", 1, { initial: undefined }),
      yes("bear_weight_unable", "Could not take four steps, at injury and in the department", 1, { initial: undefined, hint: "Limping still counts as bearing weight" }),
    ],
    compute: (values) => imagingOutcome(sum(values) > 0, "Knee X-ray series", "at least one finding is present"),
    guide: {
      use: "Use it for patients aged 2 or more with acute knee injury, seen within 7 days.",
      method: ["X-ray if any one is present: age 55 or more, isolated patellar tenderness, fibular head tenderness, cannot flex to 90°, cannot take four steps."],
      cautions: [
        "Rules rule out fracture well but over-call it: most positive patients have no fracture.",
        "Judge clinically if the examination is unreliable, for example intoxication or another painful injury.",
      ],
    },
    references: [
      { text: "Stiell IG, Greenberg GH, Wells GA, et al. Ann Emerg Med. 1995;26(4):405-413.", url: "https://pubmed.ncbi.nlm.nih.gov/7574120/" },
      { text: "Stiell IG, Greenberg GH, Wells GA, et al. JAMA. 1996;275(8):611-615.", url: "https://pubmed.ncbi.nlm.nih.gov/8594242/" },
    ],
  },
  {
    slug: "peg-pain-scale",
    name: "PEG Pain Scale",
    description: "Three-item average of pain, enjoyment of life and general activity scores for tracking chronic pain in primary care.",
    category: "anesthesia",
    alsoIn: ["medicine", "psychiatry", "orthopedics", "community-medicine"],
    keywords: ["peg", "chronic pain", "pain interference", "pain scale", "primary care"],
    kind: "questionnaire",
    fields: [
      num("avgpain", "Average pain, past week", "none", 0, 10, { hint: "0 is no pain, 10 is as bad as can be imagined" }),
      num("eol", "Interference with enjoyment of life", "none", 0, 10, { hint: "0 is none, 10 is complete" }),
      num("ga", "Interference with general activity", "none", 0, 10, { hint: "0 is none, 10 is complete" }),
    ],
    compute: ({ avgpain, eol, ga }) => {
      const mean = round((avgpain + eol + ga) / 3, 1);
      return {
        value: mean,
        unit: "out of 10",
        tone: "info",
        verdict: "Higher means more pain and more interference",
        detail: "Effective treatment should lower it over time. A fall of about 30% from baseline is generally taken as meaningful.",
      };
    },
    guide: {
      use: "Use it in chronic pain at the first visit and at follow-up, to see whether treatment is helping.",
      method: ["Rate each item from 0 to 10 for the past week.", "PEG = (pain + enjoyment + activity) ÷ 3."],
      cautions: [
        "Item wording is shortened here. Use the official form for formal scoring.",
        "Not meant for acute pain.",
        "No treatment thresholds are defined; follow the trend.",
      ],
    },
    references: [
      { text: "Krebs EE, Lorenz KA, Bair MJ, et al. J Gen Intern Med. 2009;24(6):733-738.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC2686775/" },
    ],
  },
  {
    slug: "parkland-formula",
    name: "Parkland Formula for Burn Fluid Resuscitation",
    description: "Estimates the crystalloid volume to give in the first 24 hours after a burn, and how to split it.",
    category: "surgery",
    alsoIn: ["critical-care", "anesthesia", "pharmacology", "physiology"],
    keywords: ["parkland", "burns", "fluid resuscitation", "tbsa", "baxter", "ringer's lactate"],
    kind: "equation",
    fields: [
      num("weight", "Body weight", "weight", 3, 300),
      num("percentage_body_burned", "Burned body surface area", "percent", 1, 100, { hint: "Partial and full thickness only. Leave out first-degree burns." }),
    ],
    compute: ({ weight, percentage_body_burned }) => {
      const total = round(ML_PER_KG_PER_PERCENT * weight * percentage_body_burned);
      const half = total / 2;
      return {
        value: total,
        unit: "mL in 24 h",
        tone: "info",
        verdict: "Starting estimate of Ringer's lactate for the first 24 hours",
        detail: "Counted from the time of the burn. Adjust the rate hourly to urine output, not to the formula.",
        rows: [
          ["First 8 hours", `${round(half)} mL (${round(half / PARKLAND_FIRST_PERIOD_HOURS)} mL/h)`],
          ["Next 16 hours", `${round(half)} mL (${round(half / PARKLAND_SECOND_PERIOD_HOURS)} mL/h)`],
        ],
      };
    },
    guide: {
      use: "Use it for the first-day fluid plan in an adult with a significant burn, then titrate to response.",
      method: ["Volume = 4 mL × weight in kg × % body surface burned.", "Give half in the first 8 hours after the burn and half over the next 16."],
      cautions: [
        "Over-resuscitation (fluid creep) is common. Titrate to urine output of about 0.5 mL/kg/h in adults.",
        "Children, the elderly, and inhalation or electrical injury may need different volumes.",
        "Estimate burned area with the rule of nines or a Lund and Browder chart.",
      ],
    },
    references: [
      { text: "Baxter CR. Clin Plast Surg. 1974;1(4):693-703.", url: "https://pubmed.ncbi.nlm.nih.gov/4609676/" },
      { text: "Cartotto RC, Innes M, Musgrave MA, Gomez M, Cooper AB. J Burn Care Rehabil. 2002;23(4):258-265." },
    ],
  },
  {
    slug: "pmp-score",
    name: "Preoperative Mortality Predictor (PMP) Score",
    description: "Estimates the risk of death after general surgery from a handful of preoperative factors.",
    category: "surgery",
    alsoIn: ["anesthesia", "medicine", "community-medicine"],
    keywords: ["pmp", "preoperative risk", "perioperative mortality", "general surgery", "nsqip"],
    kind: "score",
    fields: [
      yes("inpatient", "Inpatient before surgery", 6),
      yes("sepsis", "Sepsis", 4),
      yes("pfs", "Poor functional status", 3, { hint: "Needs total help with every daily activity" }),
      yes("cancer", "Disseminated cancer", 1),
      pick("age", "Age", [["Under 65", 0], ["65 to 69", 0.5], ["70 to 79", 1], ["80 or older", 2]]),
      yes("cardiac", "Cardiac comorbidity", 5, { hint: "Breathlessness with heart failure, past MI or angina, peripheral artery disease, treated hypertension" }),
      yes("pulmonary", "Pulmonary comorbidity", 3, { hint: "Ventilated, COPD, or current pneumonia" }),
      yes("renal", "Renal comorbidity", 1, { hint: "Dialysis or renal failure" }),
      yes("liver", "Liver comorbidity", 1, { hint: "Ascites or oesophageal varices" }),
      yes("steroids", "Long-term steroids"),
      yes("loss", "Weight loss", 1, { hint: "More than 10% of body weight in 6 months" }),
      yes("bleeding", "Bleeding disorder"),
      yes("dnr", "Do-not-resuscitate order"),
      yes("obesity", "Obesity", -1),
    ],
    bands: PMP_BANDS,
    guide: {
      use: "Use it in adults before elective or emergency general surgery to put a number on baseline risk.",
      method: ["Add the points: inpatient 6, sepsis 4, poor function 3, cancer 1, cardiac 5, lung 3, kidney 1, liver 1, steroids 1, weight loss 1, bleeding disorder 1, DNR 1, obesity -1.", "Age adds 0, 0.5, 1 or 2 points.", "Score range is -1 to 30."],
      cautions: [
        "Built on a limited set of operations: pancreas, colorectal, hernia and gallbladder.",
        "Half-point totals are placed in the lower band here, because the source table lists whole numbers only.",
        "Age points follow the commonly published table and could not be cross-checked against the paper's tables.",
      ],
    },
    references: [
      { text: "Vaid S, Bell T, Grim R, Ahuja V. Perm J. 2012;16(4):10-17.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3523928/" },
    ],
  },
  {
    slug: "revised-trauma-score",
    name: "Revised Trauma Score (RTS)",
    description: "Weighted physiological trauma score from GCS, systolic blood pressure and respiratory rate.",
    category: "surgery",
    alsoIn: ["critical-care", "forensic-medicine", "anesthesia", "physiology"],
    keywords: ["rts", "revised trauma score", "triage", "trauma", "gcs", "survival"],
    kind: "equation",
    fields: [
      num("glasgow_coma_scale", "Glasgow Coma Scale", "none", 3, 15, { hint: "Whole number, first set of readings" }),
      num("systolic_bp", "Systolic blood pressure", "mmHg", 0, 300),
      num("respiratory_rate", "Respiratory rate", "breaths", 0, 80),
    ],
    compute: ({ glasgow_coma_scale, systolic_bp, respiratory_rate }) => {
      if (!Number.isInteger(glasgow_coma_scale)) {
        return { value: "Check GCS", tone: "caution", verdict: "The Glasgow Coma Scale must be a whole number from 3 to 15" };
      }
      const g = codedGcs(glasgow_coma_scale);
      const s = codedSbp(systolic_bp);
      const r = codedRr(respiratory_rate);
      const rts = round(RTS_WEIGHTS.gcs * g + RTS_WEIGHTS.sbp * s + RTS_WEIGHTS.rr * r, 2);
      const triage = g + s + r;
      const tone = rts < 4 ? "alarm" : triage < TRIAGE_RTS_TRAUMA_CENTRE_BELOW ? "elevated" : triage === TRIAGE_RTS_TRAUMA_CENTRE_BELOW ? "caution" : "ok";
      return {
        value: rts,
        unit: `of ${RTS_MAX}`,
        tone,
        verdict: "Higher scores mean better expected survival",
        detail: "A triage sum under 11 is commonly used to send patients to a trauma centre.",
        rows: [
          ["Coded GCS, SBP, RR", `${g}, ${s}, ${r}`],
          ["Triage sum (unweighted)", String(triage)],
        ],
      };
    },
    guide: {
      use: "Use it with the first set of observations to grade physiological severity and support triage.",
      method: ["Code each of GCS, systolic BP and respiratory rate from 0 to 4.", "RTS = 0.9368 × GCS code + 0.7326 × SBP code + 0.2908 × RR code.", "The maximum is 7.8408, shown here to two decimals. Adding the three codes without weights gives the triage sum."],
      cautions: [
        "Use the first recorded values. Later readings after treatment give a misleading score.",
        "Survival probabilities need coefficients that are not computed here.",
      ],
    },
    references: [
      { text: "Champion HR, Sacco WJ, Copes WS, Gann DS, Gennarelli TA, Flanagan ME. J Trauma. 1989;29(5):623-629.", url: "https://pubmed.ncbi.nlm.nih.gov/2657085/" },
      { text: "Champion HR, Sacco WJ, Carnazzo AJ, Copes W, Fouty WJ. Crit Care Med. 1981;9(9):672-676.", url: "https://pubmed.ncbi.nlm.nih.gov/7273818/" },
    ],
  },
];

export default calcs;
