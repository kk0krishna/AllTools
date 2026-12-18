/** Head injury, stroke severity and subarachnoid haemorrhage tools, part a. */
import { pick, yes } from "../kit";
import type { Calc, Outcome, Values } from "../types";

const allNo = (values: Values, ids: readonly string[]): boolean => ids.every((id) => values[id] === 0);
const anyYes = (values: Values, ids: readonly string[]): boolean => ids.some((id) => values[id] === 1);

// mBIG: the findings are asked in order, and the questions stop at the first Yes.
const MBIG_3_IDS = ["meds", "edh", "ivh", "displaced", "sdh8", "iph8", "sah_bi"] as const;
const MBIG_2_IDS = ["etoh", "nondisplaced", "sdh4", "iph4", "sah1"] as const;
const MBIG_ORDER: readonly string[] = [...MBIG_3_IDS, ...MBIG_2_IDS];
const MBIG_LABELS: Record<string, string> = {
  meds: "Takes a blood thinner or antiplatelet drug",
  edh: "Epidural haematoma",
  ivh: "Blood inside the ventricles",
  displaced: "Displaced skull fracture",
  sdh8: "Subdural haematoma of 8 mm or more",
  iph8: "Bleed in the brain tissue of 8 mm or more, or more than one",
  sah_bi: "Subarachnoid blood over both hemispheres, or thicker than 3 mm",
  etoh: "Blood alcohol above 80 mg/dL (17.4 mmol/L)",
  nondisplaced: "Skull fracture that is not displaced",
  sdh4: "Subdural haematoma over 4 mm and under 8 mm",
  iph4: "Bleed in the brain tissue over 4 mm and under 8 mm",
  sah1: "Subarachnoid blood over one hemisphere, more than 3 sulci, 1 to 3 mm thick",
};

const NOC_IDS = ["headache", "vomiting", "age_60", "alcohol_drug_intoxication", "amnesia", "visible_trauma", "seizure"] as const;
const NEXUS_IDS = ["age", "skull", "scalp", "neuro", "alert", "behavior", "coag", "vomit"] as const;
const OTTAWA_IDS = ["age", "neckpain", "loc", "exertion", "thunderclap", "neckflexion"] as const;
const PALCHAK_IDS = ["ams", "skull", "hx", "scalp", "ache"] as const;

const MRS_BANDS = [
  { upTo: 0, tone: "ok", verdict: "Grade 0: no symptoms", detail: "No symptoms at all." },
  { upTo: 1, tone: "ok", verdict: "Grade 1: no significant disability", detail: "Symptoms are present, but all usual duties and activities can still be done." },
  { upTo: 2, tone: "caution", verdict: "Grade 2: slight disability", detail: "Some earlier activities are not possible, but the patient manages their own affairs without help." },
  { upTo: 3, tone: "elevated", verdict: "Grade 3: moderate disability", detail: "Needs some help, but walks without another person's assistance." },
  { upTo: 4, tone: "elevated", verdict: "Grade 4: moderately severe disability", detail: "Cannot walk or look after bodily needs without help." },
  { upTo: 5, tone: "alarm", verdict: "Grade 5: severe disability", detail: "Bedridden, incontinent, and needs constant nursing care." },
  { upTo: Infinity, tone: "alarm", verdict: "Grade 6: dead" },
] as const;

const MSOAR_RISK: readonly [number, string][] = [
  [0, "1.0%"],
  [1, "1.0%"],
  [2, "1.5%"],
  [3, "6.5%"],
  [4, "9.2%"],
  [5, "19.5%"],
  [6, "26.2%"],
  [7, "49.2%"],
];

const mbigResult = (values: Values): Outcome => {
  if (anyYes(values, MBIG_3_IDS)) {
    return { value: "mBIG 3", tone: "alarm", verdict: "Highest category: follow the usual institutional care for this bleed", detail: "Neurosurgical input, repeat imaging and admission are decided locally. The reduced pathway does not apply." };
  }
  if (anyYes(values, MBIG_2_IDS)) {
    return { value: "mBIG 2", tone: "caution", verdict: "Middle category: admit to a general ward for 24 to 48 hours", detail: "No repeat head CT and no neurosurgery consult are planned. Neurological checks every 2 hours, trauma team review at 3 hours and attending review at 6 to 12 hours. Discharge needs a GCS of 15." };
  }
  return { value: "mBIG 1", tone: "ok", verdict: "Lowest category: observe in the emergency department for 6 hours", detail: "No admission, no repeat head CT and no neurosurgery consult are planned. Neurological checks every 2 hours, trauma team review at 3 hours and attending review at 6 hours. Discharge needs a GCS of 15." };
};

const RULE_OUT_GUIDE_NOTE = "Rules like this one apply only to the group they were built in. Check the inclusion list first.";

const calcs: Calc[] = [
  {
    slug: "mbig-guideline",
    name: "Modified Brain Injury Guideline (mBIG)",
    description: "Sorts mild head injury with a CT-proven bleed into three management categories, from short observation to usual care.",
    category: "surgery",
    alsoIn: ["neurology", "critical-care", "radiology"],
    keywords: ["mbig", "brain injury guideline", "traumatic brain injury", "intracranial haemorrhage", "intracranial hemorrhage", "head trauma"],
    kind: "criteria",
    fields: MBIG_ORDER.map((id, index) =>
      yes(id, MBIG_LABELS[id], 1, { initial: undefined, when: (values) => allNo(values, MBIG_ORDER.slice(0, index)) }),
    ),
    compute: mbigResult,
    guide: {
      use: "Use it for head injury with an intracranial bleed on CT, a GCS of 13 to 15 and no focal neurological or pupil findings. It helps decide who can skip admission or neurosurgical review.",
      method: [
        "Go down the list. Any finding in the first group (mBIG 3) puts the patient in category 3.",
        "If none, any finding in the second group puts the patient in category 2.",
        "No finding in either group means category 1.",
        "Questions stop at the first Yes, because later answers cannot change the category.",
      ],
      cautions: [
        "Only for GCS 13 to 15 with no focal deficit and no abnormal pupils.",
        "Thresholds on bleed size need a careful CT read. Borderline sizes should go to the higher group.",
        "Local protocols may differ. Clinical judgement overrides the category.",
      ],
    },
    references: [{ text: "Khan AD, Elseth AJ, Brosius JA, et al. Multicenter assessment of the Brain Injury Guidelines and a proposal of guideline modifications. Trauma Surg Acute Care Open. 2020;5(1):e000483.", url: "https://pubmed.ncbi.nlm.nih.gov/32537518/" }],
  },
  {
    slug: "modified-fisher-scale",
    name: "Modified Fisher Scale for Subarachnoid Haemorrhage",
    description: "Grades the blood seen on CT after aneurysmal subarachnoid haemorrhage and gives the matching risk of symptomatic vasospasm.",
    category: "neurology",
    alsoIn: ["critical-care", "radiology", "surgery"],
    keywords: ["modified fisher", "subarachnoid hemorrhage", "sah", "vasospasm", "delayed cerebral ischemia", "aneurysm"],
    kind: "scale",
    fields: [
      pick("sah", "Subarachnoid blood on CT", [
        ["None", 0],
        ["Thin, focal or diffuse (under 1 mm)", 1],
        ["Thick, focal or diffuse (1 mm or more)", 2],
      ]),
      yes("ivh", "Blood in the ventricles", 1, { hint: "Intraventricular haemorrhage" }),
    ],
    compute: ({ sah, ivh }) => {
      if (sah === 0 && ivh === 1) {
        return { value: "Not graded", tone: "info", verdict: "Ventricular blood without subarachnoid blood is not part of this scale", detail: "The scale grades aneurysmal subarachnoid haemorrhage. Look for another cause of the intraventricular bleed." };
      }
      const grade = sah === 0 ? 0 : sah === 1 ? (ivh === 1 ? 2 : 1) : ivh === 1 ? 4 : 3;
      const verdicts: readonly Outcome[] = [
        { value: 0, unit: "grade", tone: "ok", verdict: "Grade 0: no subarachnoid or ventricular blood", detail: "No symptomatic vasospasm risk is assigned by this scale." },
        { value: 1, unit: "grade", tone: "caution", verdict: "Grade 1: thin subarachnoid blood, no ventricular blood", detail: "Symptomatic vasospasm in about 6 to 24% across studies." },
        { value: 2, unit: "grade", tone: "elevated", verdict: "Grade 2: thin subarachnoid blood with ventricular blood", detail: "Symptomatic vasospasm in about 15 to 33% across studies." },
        { value: 3, unit: "grade", tone: "elevated", verdict: "Grade 3: thick subarachnoid blood, no ventricular blood", detail: "Symptomatic vasospasm in about 33 to 35% across studies." },
        { value: 4, unit: "grade", tone: "alarm", verdict: "Grade 4: thick subarachnoid blood with ventricular blood", detail: "Symptomatic vasospasm in about 34 to 40% across studies." },
      ];
      return verdicts[grade];
    },
    guide: {
      use: "Use it on the first CT of a patient with aneurysmal subarachnoid haemorrhage to judge the risk of vasospasm and delayed ischaemia.",
      method: ["Thin blood is under 1 mm deep, thick blood is 1 mm or more.", "Grade 1: thin blood only. Grade 2: thin blood with ventricular blood.", "Grade 3: thick blood only. Grade 4: thick blood with ventricular blood."],
      cautions: [
        "Risk figures differ between studies, so treat them as a range and not an exact chance.",
        "Not for traumatic bleeds, vascular malformations or other non-aneurysmal causes.",
        "Do not use it alone to set treatment or goals of care.",
      ],
    },
    references: [
      { text: "Frontera JA, Claassen J, Schmidt JM, et al. Prediction of symptomatic vasospasm after subarachnoid hemorrhage: the modified Fisher scale. Neurosurgery. 2006;59(1):21-27.", url: "https://pubmed.ncbi.nlm.nih.gov/16823296/" },
      { text: "Kramer AH, Hehir M, Nathan B, et al. A comparison of 3 radiographic scales for the prediction of delayed ischemia and prognosis following subarachnoid hemorrhage. J Neurosurg. 2008;109(2):199-207.", url: "https://pubmed.ncbi.nlm.nih.gov/18671630/" },
    ],
  },
  {
    slug: "mnihss",
    name: "Modified NIH Stroke Scale (mNIHSS)",
    description: "Eleven-item shortened version of the NIH Stroke Scale for scoring stroke severity with better agreement between examiners.",
    category: "neurology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["mnihss", "modified nihss", "stroke scale", "stroke severity", "neurological deficit"],
    kind: "score",
    fields: [
      pick("consciousness", "1B: Orientation questions", [["Both right", 0], ["One right", 1], ["Neither right", 2]], { initial: 0, hint: "Ask the month and the age" }),
      pick("commands", "1C: Following commands", [["Both done", 0], ["One done", 1], ["Neither done", 2]], { initial: 0, hint: "Close the eyes and squeeze the hand. Mime them if there is a language barrier" }),
      pick("horizontal_movement", "2: Horizontal eye movements", [["Normal", 0], ["Partial gaze palsy", 1], ["Total gaze palsy", 2]], { initial: 0 }),
      pick("visual_fields", "3: Visual fields", [["No loss", 0], ["Partial hemianopia", 1], ["Complete hemianopia", 2], ["Both sides affected", 3]], { initial: 0 }),
      pick("left_arm_drift", "5A: Left arm drift", [["No drift", 0], ["Drifts within 10 s", 1], ["Falls within 10 s", 2], ["No effort against gravity", 3], ["No movement", 4]], { initial: 0 }),
      pick("right_arm_drift", "5B: Right arm drift", [["No drift", 0], ["Drifts within 10 s", 1], ["Falls within 10 s", 2], ["No effort against gravity", 3], ["No movement", 4]], { initial: 0 }),
      pick("left_leg_drift", "6A: Left leg drift", [["No drift", 0], ["Drifts within 5 s", 1], ["Falls within 5 s", 2], ["No effort against gravity", 3], ["No movement", 4]], { initial: 0 }),
      pick("right_leg_drift", "6B: Right leg drift", [["No drift", 0], ["Drifts within 5 s", 1], ["Falls within 5 s", 2], ["No effort against gravity", 3], ["No movement", 4]], { initial: 0 }),
      pick("sensation", "8: Sensation", [["Normal", 0], ["Sensory loss", 1]], { initial: 0 }),
      pick("language", "9: Language", [["Normal", 0], ["Mild aphasia", 1], ["Severe aphasia", 2], ["Mute or global aphasia", 3]], { initial: 0 }),
      pick("extinction", "11: Neglect or extinction", [["Normal", 0], ["Mild", 1], ["Severe", 2]], { initial: 0 }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "No deficit found on this scale" },
      { upTo: Infinity, tone: "info", verdict: "Deficit present: higher scores mean a more severe stroke", detail: "No official severity bands exist for the modified scale. Compare scores over time." },
    ],
    guide: {
      use: "Use it to quantify stroke severity at the bedside or in trials where agreement between raters matters.",
      method: ["Add the points of the 11 items. The range is 0 to 31.", "Face weakness, ataxia, dysarthria and the first level-of-consciousness item are left out of the original scale.", "Sensation scores 0 or 1 only."],
      cautions: [
        "Guidelines and thrombolysis protocols quote the full NIHSS, so do not swap the two for a cut-off.",
        "Score what the patient does on first attempt, not the best response.",
      ],
    },
    references: [
      { text: "Lyden PD, Lu M, Levine SR, Brott TG, Broderick J. A modified National Institutes of Health Stroke Scale for use in stroke clinical trials: preliminary reliability and validity. Stroke. 2001;32(6):1310-1317.", url: "https://pubmed.ncbi.nlm.nih.gov/11387492/" },
      { text: "Meyer BC, Hemmen TM, Jackson CM, Lyden PD. Modified National Institutes of Health Stroke Scale for use in stroke clinical trials: prospective reliability and validity. Stroke. 2002;33(5):1261-1266.", url: "https://pubmed.ncbi.nlm.nih.gov/11988601/" },
    ],
  },
  {
    slug: "modified-rankin-scale",
    name: "Modified Rankin Scale (mRS)",
    description: "Grades disability or dependence in daily activities after stroke or other neurological injury, from 0 to 6.",
    category: "neurology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["mrs", "rankin", "modified rankin", "disability", "stroke outcome", "functional outcome"],
    kind: "scale",
    fields: [
      pick("baseline_activity", "Best description of the patient's function", [
        ["No symptoms at all", 0],
        ["Symptoms but no significant disability, all usual activities possible", 1],
        ["Slight disability, cannot do everything as before but manages own affairs", 2],
        ["Moderate disability, needs some help but walks unaided", 3],
        ["Moderately severe disability, cannot walk or manage bodily needs unaided", 4],
        ["Severe disability, bedridden, incontinent, needs constant nursing care", 5],
        ["Dead", 6],
      ]),
    ],
    bands: [...MRS_BANDS],
    unit: "grade",
    guide: {
      use: "Use it to record functional outcome after stroke, usually at discharge and at 90 days, and to follow recovery over time.",
      method: ["Pick the single grade that fits best.", "0 is no symptoms, 5 is total dependence, 6 is death."],
      cautions: [
        "Grading has a subjective element. A structured interview improves agreement between raters.",
        "It does not capture cognition, mood or fine hand function.",
      ],
    },
    references: [
      { text: "van Swieten JC, Koudstaal PJ, Visser MC, Schouten HJ, van Gijn J. Interobserver agreement for the assessment of handicap in stroke patients. Stroke. 1988;19(5):604-607.", url: "https://pubmed.ncbi.nlm.nih.gov/3363593/" },
      { text: "Banks JL, Marotta CA. Outcomes validity and reliability of the modified Rankin scale. Stroke. 2007;38(3):1091-1096.", url: "https://pubmed.ncbi.nlm.nih.gov/17272767/" },
    ],
  },
  {
    slug: "msoar-stroke-score",
    name: "Modified SOAR Score for Stroke (mSOAR)",
    description: "Predicts in-hospital death after acute stroke from stroke type, Oxfordshire class, age, prior disability and NIHSS.",
    category: "neurology",
    alsoIn: ["medicine", "critical-care", "community-medicine"],
    keywords: ["msoar", "soar score", "stroke mortality", "inpatient mortality", "oxfordshire classification"],
    kind: "score",
    fields: [
      pick("type", "Stroke type", [["Infarct", 0], ["Haemorrhage", 1]], { initial: 0 }),
      pick("classd", "Oxfordshire classification", [["Lacunar or partial anterior (LACS, PACS)", 0], ["Posterior circulation (POCS)", 1], ["Total anterior circulation (TACS)", 2]], { initial: 0 }),
      pick("age", "Age", [["65 or younger", 0], ["66 to 85", 1], ["Over 85", 2]], { initial: 0 }),
      pick("disability", "Disability before the stroke (mRS)", [["0 to 2", 0], ["3 to 4", 1], ["5", 2]], { initial: 0 }),
      pick("nih", "NIHSS on admission", [["0 to 4", 0], ["5 to 10", 1], ["11 or more", 2]], { initial: 0 }),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Low risk of in-hospital death", detail: `About ${MSOAR_RISK[1][1]} died in hospital at this score in the source cohort.` },
      { upTo: 2, tone: "caution", verdict: "Low to moderate risk of in-hospital death", detail: `About ${MSOAR_RISK[2][1]} died in hospital at this score in the source cohort.` },
      { upTo: 3, tone: "elevated", verdict: "Moderate risk of in-hospital death", detail: `About ${MSOAR_RISK[3][1]} died in hospital at this score in the source cohort.` },
      { upTo: 4, tone: "elevated", verdict: "Moderate risk of in-hospital death", detail: `About ${MSOAR_RISK[4][1]} died in hospital at this score in the source cohort.` },
      { upTo: 5, tone: "alarm", verdict: "High risk of in-hospital death", detail: `About ${MSOAR_RISK[5][1]} died in hospital at this score in the source cohort.` },
      { upTo: 6, tone: "alarm", verdict: "High risk of in-hospital death", detail: `About ${MSOAR_RISK[6][1]} died in hospital at this score in the source cohort.` },
      { upTo: 7, tone: "alarm", verdict: "Very high risk of in-hospital death", detail: `About ${MSOAR_RISK[7][1]} died in hospital at this score in the source cohort.` },
      { upTo: Infinity, tone: "alarm", verdict: "Above the highest reported score", detail: "Scores over 7 were not reported in the source cohort. Risk is at least that of a score of 7." },
    ],
    guide: {
      use: "Use it with admission data in acute ischaemic or haemorrhagic stroke to give an early idea of in-hospital mortality.",
      method: ["Add the points from the five items. The range is 0 to 9.", "Haemorrhage scores 1. Each of the other items scores 0, 1 or 2 as shown.", "Read the death risk from the band."],
      cautions: [
        "Not for transient ischaemic attack, subarachnoid haemorrhage or subdural haemorrhage.",
        "It uses admission data only and does not change as the patient evolves.",
        "The risk table comes from one derivation study. Use it as a guide to prognosis, not as a reason to limit care.",
      ],
    },
    references: [
      { text: "Myint PK, Clark AB, Kwok CS, et al. The SOAR score strongly predicts early outcomes in acute stroke. Int J Stroke. 2014;9(3):278-283.", url: "https://pubmed.ncbi.nlm.nih.gov/23834262/" },
      { text: "Kwok CS, Potter JF, Dalton G, et al. The SOAR stroke score predicts inpatient and 7-day mortality in acute stroke. Stroke. 2013;44(7):2010-2012." },
      { text: "Abdul-Rahim AH, et al. 2016. Source of the modified SOAR mortality table (full citation not confirmed)." },
    ],
  },
  {
    slug: "new-orleans-criteria",
    name: "New Orleans (Charity) Head CT Criteria",
    description: "Seven-item rule that finds neurologically normal adults with minor head injury and loss of consciousness who need a head CT.",
    category: "surgery",
    alsoIn: ["neurology", "radiology", "forensic-medicine"],
    keywords: ["new orleans criteria", "charity rule", "minor head injury", "head ct", "head trauma"],
    kind: "criteria",
    fields: [
      yes("headache", "Headache", 1, { initial: undefined }),
      yes("vomiting", "Vomiting", 1, { initial: undefined }),
      yes("age_60", "Older than 60 years", 1, { initial: undefined }),
      yes("alcohol_drug_intoxication", "Alcohol or drug intoxication", 1, { initial: undefined }),
      yes("amnesia", "Persistent short-term memory loss", 1, { initial: undefined, hint: "Anterograde amnesia" }),
      yes("visible_trauma", "Visible injury above the collarbone", 1, { initial: undefined }),
      yes("seizure", "Seizure", 1, { initial: undefined }),
    ],
    compute: (values) =>
      anyYes(values, NOC_IDS)
        ? { value: "CT advised", tone: "alarm", verdict: "At least one criterion is present: image the head" }
        : { value: "CT not needed", tone: "ok", verdict: "No criterion present: head CT is not needed by this rule", detail: "In the derivation study this rule found every patient with a positive CT." },
    guide: {
      use: "Use it for patients with minor head injury and loss of consciousness who have a GCS of 15 and a normal brief neurological examination.",
      method: ["Ask the seven questions.", "Any Yes means a CT is advised.", "All No means no CT by this rule."],
      cautions: [
        "Not for patients with a GCS below 15 or an abnormal neurological examination.",
        "It is very sensitive but not specific, so many scans are still ordered, mainly because of the broad item on injury above the collarbone.",
        "One study in Tunisia found much lower sensitivity, so local validation matters.",
      ],
    },
    references: [
      { text: "Haydel MJ, Preston CA, Mills TJ, et al. Indications for computed tomography in patients with minor head injury. N Engl J Med. 2000;343(2):100-105.", url: "https://pubmed.ncbi.nlm.nih.gov/10891517/" },
      { text: "Stiell IG, Clement CM, Rowe BH, et al. Comparison of the Canadian CT Head Rule and the New Orleans Criteria in patients with minor head injury. JAMA. 2005;294(12):1511-1518.", url: "https://pubmed.ncbi.nlm.nih.gov/16189364/" },
    ],
  },
  {
    slug: "nexus-head-ct",
    name: "NEXUS II Head CT Decision Instrument",
    description: "Eight-item rule that identifies adults with blunt head trauma in the last 24 hours who need a head CT.",
    category: "surgery",
    alsoIn: ["neurology", "radiology", "critical-care", "forensic-medicine"],
    keywords: ["nexus ii", "head ct", "blunt head trauma", "head injury", "decision instrument"],
    kind: "criteria",
    fields: [
      yes("age", "Age 65 or older", 1, { initial: undefined }),
      yes("skull", "Signs of a significant skull fracture", 1, { initial: undefined, hint: "Bruising around the eyes or behind the ear, blood behind the eardrum, clear fluid from the nose or ear, a palpable step, or a stellate wound" }),
      yes("scalp", "Scalp haematoma", 1, { initial: undefined, hint: "Swelling limited to the face or neck does not count" }),
      yes("neuro", "Neurological deficit", 1, { initial: undefined, hint: "Any abnormal finding on a detailed examination of strength, sensation, cranial nerves, cerebellum or gait" }),
      yes("alert", "Reduced alertness", 1, { initial: undefined, hint: "GCS 14 or less, slow or inappropriate responses, sleepiness, disorientation, or cannot recall three objects at 5 minutes" }),
      yes("behavior", "Abnormal behaviour", 1, { initial: undefined, hint: "Agitation, refusal to cooperate, flat responses or violence" }),
      yes("coag", "Coagulopathy", 1, { initial: undefined, hint: "Any clotting problem, including blood-thinning drugs and liver failure" }),
      yes("vomit", "Persistent vomiting", 1, { initial: undefined, hint: "More than one forceful episode after the injury" }),
    ],
    compute: (values) =>
      anyYes(values, NEXUS_IDS)
        ? { value: "CT advised", tone: "alarm", verdict: "At least one criterion is present: image the head", detail: "Risk of a significant intracranial injury is not low." }
        : { value: "CT not needed", tone: "ok", verdict: "No criterion present: low risk of significant intracranial injury", detail: "Discuss the low risk, consider observation and give clear return advice for confusion or vomiting." },
    guide: {
      use: "Use it in patients aged 18 or more with blunt head trauma in the past 24 hours when a head CT is being considered.",
      method: ["Check the eight criteria.", "Any one present means a CT is advised.", "None present means a significant injury is unlikely and CT can be avoided."],
      cautions: [
        "Built for adults. For children use a paediatric rule.",
        "A negative rule does not replace clinical judgement.",
      ],
    },
    references: [
      { text: "Mower WR, Hoffman JR, Herbert M, et al. Developing a decision instrument to guide computed tomographic imaging of blunt head injury patients. J Trauma. 2005;59(4):954-959.", url: "https://pubmed.ncbi.nlm.nih.gov/16374287/" },
      { text: "Mower WR, Gupta M, Rodriguez R, Hendey GW. Validation of the sensitivity of the NEXUS head CT decision instrument for selective imaging of blunt head injury patients. PLoS Med. 2017;14(7):e1002313.", url: "https://pubmed.ncbi.nlm.nih.gov/28700585/" },
    ],
  },
  {
    slug: "nihss",
    name: "NIH Stroke Scale (NIHSS)",
    description: "Standard 42-point bedside examination that measures stroke severity and tracks neurological change over time.",
    category: "neurology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["nihss", "nih stroke scale", "stroke severity", "stroke score", "thrombolysis"],
    kind: "score",
    fields: [
      pick("consciousness", "1A: Level of consciousness", [["Alert", 0], ["Wakes to minor stimulation", 1], ["Needs repeated stimulation to wake", 2], ["Only movements to pain", 2], ["Posturing or unresponsive", 3]], { initial: 0 }),
      pick("month_age", "1B: Month and age questions", [["Both right", 0], ["One right", 1], ["Neither right", 2], ["Cannot speak clearly, intubated, trauma or language barrier", 1], ["Aphasic", 2]], { initial: 0 }),
      pick("blink_squeeze", "1C: Blink and squeeze commands", [["Both done", 0], ["One done", 1], ["Neither done", 2]], { initial: 0, hint: "Mime the commands if there is a language barrier" }),
      pick("horizontal_movements", "2: Horizontal eye movements", [["Normal", 0], ["Partial gaze palsy that can be overcome", 1], ["Partial gaze palsy that corrects with the head-turn reflex", 1], ["Forced deviation that cannot be overcome", 2]], { initial: 0 }),
      pick("visual_fields", "3: Visual fields", [["No loss", 0], ["Partial hemianopia", 1], ["Complete hemianopia", 2], ["Blind in both eyes", 3], ["Hemianopia on both sides", 3]], { initial: 0 }),
      pick("facial_palsy", "4: Facial palsy", [["Symmetrical", 0], ["Minor, such as a flat fold or uneven smile", 1], ["Partial, lower face", 2], ["Complete on one side", 3], ["Complete on both sides", 3]], { initial: 0, hint: "Use a grimace if the patient is drowsy" }),
      pick("left_arm_drift", "5A: Left arm", [["No drift for 10 s", 0], ["Drifts but does not hit the bed", 1], ["Drifts and hits the bed", 2], ["Some effort against gravity", 2], ["No effort against gravity", 3], ["No movement", 4], ["Amputation or fused joint", 0]], { initial: 0 }),
      pick("right_arm_drift", "5B: Right arm", [["No drift for 10 s", 0], ["Drifts but does not hit the bed", 1], ["Drifts and hits the bed", 2], ["Some effort against gravity", 2], ["No effort against gravity", 3], ["No movement", 4], ["Amputation or fused joint", 0]], { initial: 0 }),
      pick("left_leg_drift", "6A: Left leg", [["No drift for 5 s", 0], ["Drifts but does not hit the bed", 1], ["Drifts and hits the bed", 2], ["Some effort against gravity", 2], ["No effort against gravity", 3], ["No movement", 4], ["Amputation or fused joint", 0]], { initial: 0 }),
      pick("right_leg_drift", "6B: Right leg", [["No drift for 5 s", 0], ["Drifts but does not hit the bed", 1], ["Drifts and hits the bed", 2], ["Some effort against gravity", 2], ["No effort against gravity", 3], ["No movement", 4], ["Amputation or fused joint", 0]], { initial: 0 }),
      pick("limb_ataxia", "7: Limb ataxia", [["None", 0], ["One limb", 1], ["Two limbs", 2], ["Does not understand", 0], ["Paralysed", 0], ["Amputation or fused joint", 0]], { initial: 0, hint: "Finger-to-nose and heel-to-shin" }),
      pick("sensation", "8: Sensation", [["Normal", 0], ["Mild to moderate loss, duller", 1], ["Mild to moderate loss, feels touch only", 1], ["Complete loss, no sense of touch", 2], ["No response and quadriplegic", 2], ["Coma or unresponsive", 2]], { initial: 0 }),
      pick("language", "9: Language", [["Normal", 0], ["Mild to moderate aphasia", 1], ["Severe aphasia", 2], ["Mute or global aphasia", 3], ["Coma or unresponsive", 3]], { initial: 0, hint: "Use the best response, not the first" }),
      pick("dysarthria", "10: Dysarthria", [["Normal", 0], ["Mild to moderate, understandable", 1], ["Severe, unintelligible", 2], ["Mute or anarthric", 2], ["Intubated or cannot be tested", 0]], { initial: 0 }),
      pick("extinction", "11: Neglect or extinction", [["None", 0], ["Inattention to one modality", 1], ["Extinction to simultaneous stimuli", 1], ["Profound hemi-inattention", 2], ["Extinction in more than one modality", 2]], { initial: 0 }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "No stroke symptoms on the scale" },
      { upTo: 4, tone: "caution", verdict: "Minor stroke", detail: "A score of 4 or less usually goes with a good outcome and functional independence." },
      { upTo: 15, tone: "elevated", verdict: "Moderate stroke" },
      { upTo: 20, tone: "alarm", verdict: "Moderate to severe stroke" },
      { upTo: Infinity, tone: "alarm", verdict: "Severe stroke", detail: "Very high scores are linked to a higher risk of bleeding after thrombolysis, but these patients also have the most to gain or lose." },
    ],
    guide: {
      use: "Use it at presentation and then at intervals to measure stroke severity and to see if the patient is getting better or worse.",
      method: ["Add the points for the 15 scored items (items 5 and 6 are scored for each limb). The range is 0 to 42.", "Score what you see, not what you expect, and record the first response except in the language item.", "Do not coach the patient."],
      cautions: [
        "Items such as face, ataxia, dysarthria and consciousness vary most between examiners.",
        "Previous deficits, intubation or language barriers complicate scoring. Use the official NIH instructions in those cases.",
        "Posterior circulation strokes can score low despite serious deficits.",
      ],
    },
    references: [
      { text: "Brott T, Adams HP Jr, Olinger CP, et al. Measurements of acute cerebral infarction: a clinical examination scale. Stroke. 1989;20(7):864-870." },
      { text: "Lyden P, Brott T, Tilley B, et al. Improved reliability of the NIH Stroke Scale using video training. Stroke. 1994;25(11):2220-2226.", url: "https://pubmed.ncbi.nlm.nih.gov/7974549/" },
    ],
  },
  {
    slug: "ottawa-sah-rule",
    name: "Ottawa Subarachnoid Haemorrhage Rule",
    description: "Six-item rule that safely rules out subarachnoid haemorrhage in alert adults with new severe non-traumatic headache.",
    category: "neurology",
    alsoIn: ["medicine", "radiology", "surgery"],
    keywords: ["ottawa sah rule", "subarachnoid hemorrhage", "thunderclap headache", "headache", "rule out"],
    kind: "criteria",
    fields: [
      yes("age", "Age 40 or older", 1, { initial: undefined }),
      yes("neckpain", "Neck pain or stiffness", 1, { initial: undefined }),
      yes("loc", "Witnessed loss of consciousness", 1, { initial: undefined }),
      yes("exertion", "Headache began during exertion", 1, { initial: undefined }),
      yes("thunderclap", "Thunderclap onset", 1, { initial: undefined, hint: "Pain that peaks instantly" }),
      yes("neckflexion", "Limited neck flexion on examination", 1, { initial: undefined }),
    ],
    compute: (values) =>
      anyYes(values, OTTAWA_IDS)
        ? { value: "Not ruled out", tone: "alarm", verdict: "Subarachnoid haemorrhage cannot be ruled out: investigate", detail: "Start with non-contrast head CT. Consider lumbar puncture or angiography if suspicion remains. The rule is not specific, so a positive result does not confirm bleeding." }
        : { value: "Ruled out", tone: "ok", verdict: "No criterion present: subarachnoid haemorrhage is ruled out by this rule", detail: "The rule was fully sensitive in the validation study." },
    guide: {
      use: "Use it in alert patients aged 15 or more with a new severe headache that reached maximal pain within 1 hour and was not caused by trauma.",
      method: ["Ask the six questions.", "Any Yes means bleeding cannot be ruled out.", "All No rules out subarachnoid haemorrhage in the right population."],
      cautions: [
        "Not for new neurological deficits, earlier aneurysm or subarachnoid bleed, known brain tumour, or recurrent headaches of the same kind over 6 months.",
        "Specificity is low, about 15%, so it only rules out and never rules in.",
        RULE_OUT_GUIDE_NOTE,
      ],
    },
    references: [
      { text: "Perry JJ, Stiell IG, Sivilotti ML, et al. High risk clinical characteristics for subarachnoid haemorrhage in patients with acute headache: prospective cohort study. BMJ. 2010;341:c5204.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC2966872/" },
      { text: "Perry JJ, Stiell IG, Sivilotti ML, et al. Clinical decision rules to rule out subarachnoid hemorrhage for acute headache. JAMA. 2013;310(12):1248-1255.", url: "https://pubmed.ncbi.nlm.nih.gov/24065011/" },
    ],
  },
  {
    slug: "palchak-rule",
    name: "Palchak (UC Davis) Rule for Paediatric Head Trauma",
    description: "Five-item rule that finds children with blunt head trauma who are at low risk of brain injury on CT.",
    category: "pediatrics",
    alsoIn: ["neurology", "radiology", "surgery"],
    keywords: ["palchak", "uc davis rule", "pediatric head trauma", "children head injury", "head ct"],
    kind: "criteria",
    fields: [
      yes("ams", "Abnormal mental status", 1, { initial: undefined }),
      yes("skull", "Clinical signs of skull fracture", 1, { initial: undefined, when: (v) => allNo(v, PALCHAK_IDS.slice(0, 1)) }),
      yes("hx", "History of vomiting", 1, { initial: undefined, when: (v) => allNo(v, PALCHAK_IDS.slice(0, 2)) }),
      yes("scalp", "Scalp haematoma", 1, { initial: undefined, hint: "Counts in children aged 2 years or younger", when: (v) => allNo(v, PALCHAK_IDS.slice(0, 3)) }),
      yes("ache", "Headache", 1, { initial: undefined, when: (v) => allNo(v, PALCHAK_IDS.slice(0, 4)) }),
    ],
    compute: (values) =>
      anyYes(values, PALCHAK_IDS)
        ? { value: "Not low risk", tone: "alarm", verdict: "A high-risk feature is present", detail: "Strongly consider head CT. Where imaging is skipped, arrange observation, caregiver advice and follow-up." }
        : { value: "Low risk", tone: "ok", verdict: "Low risk of brain injury on CT", detail: "Observation instead of immediate imaging can be considered. The negative predictive value in the derivation group was close to 100%." },
    guide: {
      use: "Use it for children under 18 with blunt head trauma in the emergency department when deciding on a head CT.",
      method: ["Ask in order: mental status, signs of skull fracture, vomiting, scalp haematoma (age 2 or under), headache.", "Any Yes means the child is not low risk. Later questions are then skipped."],
      cautions: [
        "PECARN is better validated and is usually preferred.",
        "Children with very minor trauma, such as a ground-level fall with only a scalp graze, were excluded from the derivation study.",
        "Not for obvious indications for imaging such as penetrating injury or severe neurological deficit.",
      ],
    },
    references: [{ text: "Palchak MJ, Holmes JF, Vance CW, et al. A decision rule for identifying children at low risk for brain injuries after blunt head trauma. Ann Emerg Med. 2003;42(4):492-506.", url: "https://pubmed.ncbi.nlm.nih.gov/14520320/" }],
  },
];

export default calcs;
