/** Paediatric head injury, coma scales and stroke prognosis tools, part b. */
import { heading, num, pick, round, yes } from "../kit";
import type { Calc, Outcome, Values } from "../types";

const anyYes = (values: Values, ids: readonly string[]): boolean => ids.some((id) => values[id] === 1);

const PNEXUS_IDS = ["skull", "scalp", "deficit", "alert", "behavior", "vomit", "coag"] as const;

// PLAN table rows: [30-day death %, severe disability % (mRS 5 to 6 at discharge), 1-year death %].
const PLAN_BELOW_6: readonly number[] = [0.7, 0.9, 2.1];
const PLAN_ROWS: readonly (readonly number[])[] = [
  [1.9, 1.2, 4.8], // 6
  [1.4, 1.3, 4.5], // 7
  [2.1, 2.5, 6.4], // 8
  [4.4, 4.3, 13.1], // 9
  [4.4, 6.0, 16.2], // 10
  [7.6, 9.8, 21.7], // 11
  [10.9, 14.8, 26.3], // 12
  [15.3, 20.3, 32.0], // 13
  [21.7, 30.7, 42.2], // 14
  [29.0, 35.8, 46.0], // 15
  [35.4, 43.9, 57.7], // 16
  [42.5, 54.4, 63.3], // 17
  [50.5, 65.0, 74.3], // 18
  [61.2, 73.2, 73.8], // 19
];
const PLAN_ABOVE_19: readonly number[] = [65.9, 78.4, 83.6];
const PLAN_MAX_AGE_POINTS = 10;

// RACE: [sensitivity %, specificity %] for a score at or above each value from 1 to 9.
const RACE_CUTOFFS: readonly (readonly [number, number])[] = [
  [100, 13],
  [97, 27],
  [93, 40],
  [89, 55],
  [85, 68],
  [72, 77],
  [53, 89],
  [32, 95],
  [7, 99],
];
const RACE_USUAL_CUTOFF = 5;

const SICH_BANDS = [
  { upTo: 0, tone: "ok", verdict: "Underlying vascular cause very unlikely", detail: "0% had a vascular abnormality on CTA in the validation cohort." },
  { upTo: 1, tone: "ok", verdict: "Underlying vascular cause unlikely", detail: "About 1.5% had a vascular abnormality on CTA in the validation cohort." },
  { upTo: 2, tone: "caution", verdict: "Underlying vascular cause uncommon", detail: "About 4.4% had a vascular abnormality on CTA in the validation cohort." },
  { upTo: 3, tone: "elevated", verdict: "Vascular cause possible: vascular imaging is reasonable", detail: "About 20% had a vascular abnormality on CTA in the validation cohort." },
  { upTo: 4, tone: "elevated", verdict: "Vascular cause likely: vascular imaging advised", detail: "About 38% had a vascular abnormality on CTA in the validation cohort." },
  { upTo: 5, tone: "alarm", verdict: "Vascular cause very likely: vascular imaging advised", detail: "About 80% had a vascular abnormality on CTA in the validation cohort." },
  { upTo: Infinity, tone: "alarm", verdict: "Vascular cause almost certain: vascular imaging advised", detail: "All patients at this score had a vascular abnormality on CTA in the validation cohort." },
] as const;

// SEDAN symptomatic bleed risk (%), by score 0 to 5: derivation cohort, then validation cohort.
const SEDAN_DERIVATION: readonly number[] = [1.4, 2.9, 8.5, 12.2, 21.7, 33.3];
const SEDAN_VALIDATION: readonly number[] = [1.0, 3.5, 5.1, 9.2, 16.9, 27.8];

const SET_BANDS = [
  { upTo: 7, tone: "ok", verdict: "Below the cut-off: tracheostomy less likely", detail: "Prolonged ventilation and ICU stay are less likely at this score." },
  { upTo: 10, tone: "caution", verdict: "At or above 8: tracheostomy more likely", detail: "The source tool flags a score of 8 or more for longer ventilation, longer ICU stay and tracheostomy." },
  { upTo: Infinity, tone: "elevated", verdict: "Above 10: tracheostomy likely", detail: "Later validation work and a trial of early tracheostomy used a score above 10 as the threshold." },
] as const;

const pecarnOutcome = (values: Values): Outcome => {
  const younger = values.age === 0;
  const highRisk = younger ? values.gcs_palpable_fracture_ams === 1 : values.gcs_basilar_fracture_ams === 1;
  if (highRisk) {
    return { value: "CT recommended", tone: "alarm", verdict: younger ? "Risk of important brain injury about 4.4%" : "Risk of important brain injury about 4.3%", detail: "Head CT is recommended." };
  }
  const intermediate = younger ? values.hematoma_loc_injury === 1 : values.loc_vomiting_headache_injury === 1;
  if (intermediate) {
    return { value: "Observe or CT", tone: "caution", verdict: "Risk of important brain injury about 0.9%", detail: "Choose between observation and CT using clinical judgement: several findings versus one, worsening symptoms, age under 3 months, and parental preference." };
  }
  return { value: "CT not recommended", tone: "ok", verdict: younger ? "Risk of important brain injury below 0.02%" : "Risk of important brain injury below 0.05%", detail: "Head CT is not recommended for this child." };
};

const componentLabel = (points: number): string => (points === 0 ? "T" : String(points));

const gcsOutcome = (values: Values): Outcome => {
  const eye = values.eyePed ?? values.eyeInfant;
  const verbal = values.verbalPed ?? values.verbalInfant;
  const motor = values.motorPed ?? values.motorInfant;
  const parts = `E${componentLabel(eye)} V${componentLabel(verbal)} M${componentLabel(motor)}`;
  if (eye === 0 || verbal === 0 || motor === 0) {
    return { value: parts, tone: "info", verdict: "No total score: a component could not be tested", detail: "Report the component scores alone. T means not testable." };
  }
  const total = eye + verbal + motor;
  const rows: [string, string][] = [["Components", parts]];
  if (total >= 13) return { value: total, unit: "points", tone: "ok", verdict: "Minor head injury", detail: "Scores of 13 to 15.", rows };
  if (total >= 9) return { value: total, unit: "points", tone: "elevated", verdict: "Moderate head injury", detail: "Scores of 9 to 12.", rows };
  return { value: total, unit: "points", tone: "alarm", verdict: "Severe head injury", detail: "Scores of 8 or less. Consider securing the airway.", rows };
};

const planOutcome = (values: Values): Outcome => {
  const decades = Math.min(PLAN_MAX_AGE_POINTS, Math.floor(values.age / 10));
  const total = round(
    values.pread + values.cancer + values.chf + values.afib + values.loc + decades + values.armweak + values.legweak + values.neglect,
    1,
  );
  const level = Math.round(total);
  const [death30, severe, death365] = level < 6 ? PLAN_BELOW_6 : level > 19 ? PLAN_ABOVE_19 : PLAN_ROWS[level - 6];
  const tone = death30 < 5 ? "ok" : death30 < 15 ? "caution" : death30 < 30 ? "elevated" : "alarm";
  return {
    value: total,
    unit: "points",
    tone,
    verdict: `About ${death30}% chance of death within 30 days`,
    detail: "Figures are for ischaemic stroke patients in the derivation registry.",
    rows: [
      ["Age points", String(decades)],
      ["Death within 30 days", `${death30}%`],
      ["Severe disability at discharge (mRS 5 to 6)", `${severe}%`],
      ["Death within 1 year", `${death365}%`],
    ],
  };
};

const raceOutcome = (values: Values): Outcome => {
  const total = values.facpal + values.arm + values.leg + values.gaze + (values.hemi === 1 ? values.aph : values.agn);
  const rows: [string, string][] = [];
  if (total >= 1) {
    const [sensitivity, specificity] = RACE_CUTOFFS[total - 1];
    rows.push([`Cut-off of ${total} or more`, `sensitivity ${sensitivity}%, specificity ${specificity}%`]);
  }
  if (total >= RACE_USUAL_CUTOFF) {
    return { value: total, unit: "points", tone: "alarm", verdict: "Large vessel occlusion likely", detail: "A score of 5 or more is the usual trigger to take the patient straight to a centre that offers thrombectomy, where local protocols allow.", rows };
  }
  if (total === 0) {
    return { value: total, unit: "points", tone: "ok", verdict: "Large vessel occlusion very unlikely", detail: "All large vessel occlusions in the study scored 1 or more.", rows };
  }
  return { value: total, unit: "points", tone: "caution", verdict: "Below the usual cut-off for large vessel occlusion", detail: "Occlusion is still possible. Follow the local stroke pathway.", rows };
};

const sedanOutcome = (values: Values): Outcome => {
  const score = values.gluc + values.infarct + values.ct + values.age + values.nihss;
  const tone = score <= 1 ? "ok" : score <= 3 ? "caution" : score === 4 ? "elevated" : "alarm";
  if (score >= SEDAN_DERIVATION.length) {
    return { value: score, unit: "points", tone, verdict: "Highest score: risk above that of 5 points", detail: "The published series did not report a risk for 6 points. At 5 points it was 33% in the derivation cohort and 28% in the validation cohort.", rows: [["Risk at 6 points", "Not reported"]] };
  }
  return {
    value: score,
    unit: "points",
    tone,
    verdict: `Symptomatic haemorrhage risk about ${SEDAN_DERIVATION[score]}% to ${SEDAN_VALIDATION[score]}%`,
    detail: "The range spans the derivation and the validation cohort. It applies to thrombolysis within 4.5 hours without thrombectomy.",
    rows: [
      ["Derivation cohort", `${SEDAN_DERIVATION[score]}%`],
      ["Validation cohort", `${SEDAN_VALIDATION[score]}%`],
    ],
  };
};

const fourOutcome = (values: Values): Outcome => {
  const { eyeresponse: eye, motorresponse: motor, brainstemreflex: brainstem, respirationpattern: respiration } = values;
  const total = eye + motor + brainstem + respiration;
  const rows: [string, string][] = [["Components", `E${eye} M${motor} B${brainstem} R${respiration}`]];
  if (total === 16) return { value: total, unit: "points", tone: "ok", verdict: "Full responsiveness on all four components", rows };
  if (total === 0) return { value: total, unit: "points", tone: "alarm", verdict: "Lowest possible score", detail: "This fits total brainstem failure. Brain death is confirmed only with formal criteria and the tests required locally.", rows };
  if (total <= 4) return { value: total, unit: "points", tone: "alarm", verdict: "Very low score", detail: "Scores of 4 or less predict in-hospital death better than the lowest GCS does.", rows };
  return { value: total, unit: "points", tone: "info", verdict: "Reduced responsiveness: lower scores mean deeper coma", detail: "No official severity bands exist. Follow the score over time: a rise of more than 2 points predicted survival after cardiac arrest.", rows };
};

const AMPUTATION_NOTE = "Amputation or fused joint (not scored)";

const calcs: Calc[] = [
  {
    slug: "pecarn-head-injury-rule",
    name: "PECARN Paediatric Head Injury Rule",
    description: "Finds children with minor head trauma and a GCS of 14 or 15 who need a CT, can be observed, or can safely skip imaging.",
    category: "pediatrics",
    alsoIn: ["neurology", "radiology", "surgery"],
    keywords: ["pecarn", "pediatric head injury", "head trauma children", "citbi", "head ct rule"],
    kind: "criteria",
    fields: [
      pick("age", "Age group", [["Younger than 2 years", 0], ["2 years or older", 1]]),
      yes("gcs_palpable_fracture_ams", "GCS 14 or less, altered mental status, or a palpable skull fracture", 1, {
        initial: undefined,
        hint: "Altered mental status means agitation, sleepiness, repeated questions or slow responses",
        when: (v) => v.age === 0,
      }),
      yes("gcs_basilar_fracture_ams", "GCS 14 or less, altered mental status, or signs of a basilar skull fracture", 1, {
        initial: undefined,
        hint: "Altered mental status means agitation, sleepiness, repeated questions or slow responses",
        when: (v) => v.age === 1,
      }),
      yes("hematoma_loc_injury", "Occipital, parietal or temporal scalp haematoma, loss of consciousness for 5 s or more, not acting normally per parent, or severe mechanism", 1, {
        initial: undefined,
        hint: "Severe mechanism: ejection, death of another occupant, rollover, unhelmeted pedestrian or cyclist struck by a vehicle, fall over 0.9 m (3 ft), or a high-impact object",
        when: (v) => v.age === 0 && v.gcs_palpable_fracture_ams === 0,
      }),
      yes("loc_vomiting_headache_injury", "Any loss of consciousness, vomiting, severe headache, or severe mechanism", 1, {
        initial: undefined,
        hint: "Severe mechanism: ejection, death of another occupant, rollover, unhelmeted pedestrian or cyclist struck by a vehicle, fall over 1.5 m (5 ft), or a high-impact object",
        when: (v) => v.age === 1 && v.gcs_basilar_fracture_ams === 0,
      }),
    ],
    compute: pecarnOutcome,
    guide: {
      use: "Use it for children under 18 with blunt head trauma and a GCS of 14 or 15 to decide between CT, observation and no imaging.",
      method: [
        "Under 2 years: GCS 14 or less, altered mental status or palpable skull fracture means CT (about 4.4% risk).",
        "Under 2 years otherwise: scalp haematoma, loss of consciousness of 5 s or more, abnormal behaviour or severe mechanism means observe or CT (about 0.9%). None means no CT (under 0.02%).",
        "2 years or older: GCS 14 or less, altered mental status or basilar skull fracture means CT (about 4.3%).",
        "2 years or older otherwise: loss of consciousness, vomiting, severe headache or severe mechanism means observe or CT (about 0.9%). None means no CT (under 0.05%).",
      ],
      cautions: [
        "Only for a GCS of 14 or 15. Not for penetrating injury, known brain disease or trivial injury.",
        "Sensitivity for important injury was 100% under 2 years and 96.8% from 2 years up.",
        "Risk is for clinically important brain injury, which means death, neurosurgery, intubation over 24 hours or admission of 2 nights or more for the injury.",
      ],
    },
    references: [
      { text: "Kuppermann N, Holmes JF, Dayan PS, et al. Identification of children at very low risk of clinically-important brain injuries after head trauma: a prospective cohort study. Lancet. 2009;374(9696):1160-1170.", url: "https://pubmed.ncbi.nlm.nih.gov/19758692/" },
      { text: "Schonfeld D, Bressan S, Da Dalt L, et al. Pediatric Emergency Care Applied Research Network head injury clinical prediction rules are reliable in practice. Arch Dis Child. 2014;99(5):427-431.", url: "https://pubmed.ncbi.nlm.nih.gov/24431418/" },
    ],
  },
  {
    slug: "pediatric-gcs",
    name: "Paediatric Glasgow Coma Scale (pGCS)",
    description: "Scores eye, verbal and motor response in infants and young children, with age-adjusted verbal and motor descriptions.",
    category: "pediatrics",
    alsoIn: ["neurology", "critical-care", "surgery"],
    keywords: ["pediatric gcs", "pgcs", "paediatric glasgow coma scale", "child coma", "infant head injury"],
    kind: "scale",
    fields: [
      pick("age", "Age group", [["2 years or younger", 1], ["Older than 2 years", 0]]),
      pick("eyePed", "Eye opening", [["Spontaneous", 4], ["To voice", 3], ["To pain only", 2], ["None", 1], ["Not testable (swelling, injury)", 0]], { when: (v) => v.age === 0 }),
      pick("eyeInfant", "Eye opening", [["Spontaneous", 4], ["To voice", 3], ["To pain only", 2], ["None", 1]], { when: (v) => v.age === 1 }),
      pick("verbalPed", "Verbal response", [["Oriented, appropriate", 5], ["Confused", 4], ["Inappropriate words", 3], ["Incomprehensible sounds", 2], ["None", 1], ["Not testable (intubated)", 0]], { when: (v) => v.age === 0 }),
      pick("verbalInfant", "Verbal response", [["Coos or babbles", 5], ["Irritable cries", 4], ["Cries to pain", 3], ["Moans to pain", 2], ["None", 1]], { when: (v) => v.age === 1 }),
      pick("motorPed", "Motor response", [["Obeys commands", 6], ["Localises pain", 5], ["Withdraws from pain", 4], ["Flexion to pain", 3], ["Extension to pain", 2], ["None", 1], ["Not testable (sedated, paralysed)", 0]], { when: (v) => v.age === 0 }),
      pick("motorInfant", "Motor response", [["Moves spontaneously and purposefully", 6], ["Withdraws from touch", 5], ["Withdraws from pain", 4], ["Flexion to pain", 3], ["Extension to pain", 2], ["None", 1]], { when: (v) => v.age === 1 }),
    ],
    compute: gcsOutcome,
    guide: {
      use: "Use it for infants and young children with head injury or altered consciousness, at first assessment and then at intervals.",
      method: ["Add eye (1 to 4), verbal (1 to 5) and motor (1 to 6). The total runs from 3 to 15.", "13 to 15 is minor, 9 to 12 is moderate and 8 or less is severe.", "Report the parts too, for example E3 V4 M5."],
      cautions: [
        "A total is valid only when all three parts can be tested. Otherwise report the parts alone.",
        "Score before sedatives or pain relief when possible.",
        "Versions of the paediatric scale use different age limits. Follow your local protocol.",
      ],
    },
    references: [
      { text: "James HE. Neurologic evaluation and support in the child with an acute brain insult. Pediatr Ann. 1986;15(1):16-22." },
      { text: "Borgialli DA, Mahajan P, Hoyle JD Jr, et al. Performance of the Pediatric Glasgow Coma Scale Score in the evaluation of children with blunt head trauma. Acad Emerg Med. 2016;23(8):878-884.", url: "https://pubmed.ncbi.nlm.nih.gov/27197686/" },
    ],
  },
  {
    slug: "pediatric-nexus-ii-head-ct",
    name: "Paediatric NEXUS II Head CT Instrument",
    description: "Seven-item rule that flags children with blunt head trauma in the last 24 hours who may need a head CT.",
    category: "pediatrics",
    alsoIn: ["neurology", "radiology", "surgery"],
    keywords: ["pediatric nexus ii", "head ct", "children blunt head trauma", "decision instrument"],
    kind: "criteria",
    fields: [
      yes("skull", "Signs of a skull fracture", 1, { initial: undefined, hint: "Bruising around the eyes or behind the ear, blood behind the eardrum, clear fluid from the nose or ear, a palpable step, a stellate wound, or injury from a small hard object" }),
      yes("scalp", "Scalp haematoma", 1, { initial: undefined, hint: "Swelling limited to the face or neck does not count" }),
      yes("deficit", "Neurological deficit", 1, { initial: undefined, hint: "Any abnormal finding on a detailed examination of strength, sensation, cranial nerves, cerebellum or gait" }),
      yes("alert", "Abnormal alertness", 1, { initial: undefined, hint: "GCS 14 or less, slow or inappropriate responses, sleepiness, disorientation, or cannot recall three objects at 5 minutes" }),
      yes("behavior", "Abnormal behaviour", 1, { initial: undefined, hint: "Agitation, inconsolability, refusal to cooperate, flat responses or violence" }),
      yes("vomit", "Persistent vomiting", 1, { initial: undefined, hint: "More than one forceful episode after the injury" }),
      yes("coag", "Coagulopathy", 1, { initial: undefined, hint: "Any clotting problem, including blood-thinning drugs, haemophilia and liver failure" }),
    ],
    compute: (values) =>
      anyYes(values, PNEXUS_IDS)
        ? { value: "Consider CT", tone: "alarm", verdict: "At least one criterion is present: risk of significant injury is not low" }
        : { value: "CT not needed", tone: "ok", verdict: "No criterion present: low risk of significant intracranial injury", detail: "No injury needing neurosurgical intervention was missed in the validation study." },
    guide: {
      use: "Use it in children under 18 with blunt head trauma in the past 24 hours when a CT is already being considered.",
      method: ["Check the seven criteria.", "Any one present means consider CT.", "None present means low risk."],
      cautions: [
        "PECARN is better validated in low-risk children and is usually preferred.",
        "Only children who were going to have a CT were studied, so sensitivity in children never scanned is unknown.",
        "Sensitivity may be lower at GCS 14 or 15, which was not recorded.",
      ],
    },
    references: [
      { text: "Oman JA, Cooper RJ, Holmes JF, et al. Performance of a decision rule to predict need for computed tomography among children with blunt head trauma. Pediatrics. 2006;117(2):e238-e246.", url: "https://pubmed.ncbi.nlm.nih.gov/16418311/" },
      { text: "Gupta M, Mower WR, Rodriguez RM, Hendey GW. Validation of the pediatric NEXUS II head computed tomography decision instrument. Acad Emerg Med. 2018.", url: "https://pubmed.ncbi.nlm.nih.gov/29665151/" },
    ],
  },
  {
    slug: "plan-score-stroke",
    name: "PLAN Score for Stroke Outcome",
    description: "Bedside score from admission data that estimates 30-day death, severe disability and 1-year death after ischaemic stroke.",
    category: "neurology",
    alsoIn: ["medicine", "critical-care", "community-medicine"],
    keywords: ["plan score", "stroke prognosis", "stroke mortality", "severe disability", "ischemic stroke"],
    kind: "score",
    fields: [
      yes("pread", "Dependent in daily activities before admission", 1.5),
      yes("cancer", "Cancer", 1.5),
      yes("chf", "Heart failure", 1),
      yes("afib", "Atrial fibrillation", 1),
      pick("loc", "Level of consciousness", [["Normal", 0], ["Reduced", 5]], { initial: 0 }),
      num("age", "Age", "years", 18, 110, { hint: "Adds 1 point for each full decade, up to 10" }),
      yes("armweak", "Significant or total arm weakness", 2),
      yes("legweak", "Significant or total leg weakness", 2),
      yes("neglect", "Neglect or aphasia", 1),
    ],
    compute: planOutcome,
    guide: {
      use: "Use it at admission for adults with acute ischaemic stroke to frame prognosis. Use it beside the NIHSS, imaging and clinical judgement.",
      method: [
        "Dependence before admission 1.5, cancer 1.5, heart failure 1, atrial fibrillation 1.",
        "Reduced consciousness 5, arm weakness 2, leg weakness 2, neglect or aphasia 1.",
        "Age adds 1 point per full decade, to a maximum of 10.",
        "The total is rounded to a whole number (half up) to read the risk table.",
      ],
      cautions: [
        "Do not use it to support or withhold reperfusion treatment.",
        "It was built before widespread thrombectomy and excluded thrombolysed patients, though later studies show similar performance.",
        "It ignores imaging, laboratory results and many other illnesses.",
      ],
    },
    references: [
      { text: "O'Donnell MJ, Fang J, D'Uva C, et al. The PLAN score: a bedside prediction rule for death and severe disability following acute ischemic stroke. Arch Intern Med. 2012;172(20):1548-1556.", url: "https://jamanetwork.com/journals/jamainternalmedicine/fullarticle/1391071" },
      { text: "Du W, Zhao X, Wang Y, et al. The PLAN score can predict poor outcomes of intracerebral hemorrhage. Ann Transl Med. 2020;8(1):14.", url: "https://pubmed.ncbi.nlm.nih.gov/32055605/" },
    ],
  },
  {
    slug: "race-scale-stroke",
    name: "RACE Scale for Large Vessel Occlusion",
    description: "Prehospital stroke scale from 0 to 9 that predicts large vessel occlusion and helps route patients to thrombectomy centres.",
    category: "neurology",
    alsoIn: ["medicine", "critical-care", "community-medicine"],
    keywords: ["race scale", "large vessel occlusion", "lvo", "prehospital stroke", "thrombectomy"],
    kind: "score",
    fields: [
      pick("facpal", "Facial palsy", [["Absent", 0], ["Mild", 1], ["Moderate to severe", 2]], { initial: 0 }),
      pick("arm", "Arm weakness", [["Normal to mild", 0], ["Moderate", 1], ["Severe", 2]], { initial: 0 }),
      pick("leg", "Leg weakness", [["Normal to mild", 0], ["Moderate", 1], ["Severe", 2]], { initial: 0 }),
      yes("gaze", "Head and gaze deviation", 1),
      pick("hemi", "Side of the weakness", [["Left (test for agnosia)", 0], ["Right (test for aphasia)", 1]], { hint: "Tests the side-specific item that follows" }),
      pick("aph", "Aphasia", [["Does both tasks correctly", 0], ["Does one task correctly", 1], ["Does neither task", 2]], { hint: "Ask the patient to close the eyes and to make a fist", when: (v) => v.hemi === 1 }),
      pick("agn", "Agnosia", [["Knows the weak arm and the weakness", 0], ["Fails to recognise either the arm or the weakness", 1], ["Fails to recognise both", 2]], { hint: "Ask whose arm it is, and ask the patient to lift both arms and clap", when: (v) => v.hemi === 0 }),
    ],
    compute: raceOutcome,
    guide: {
      use: "Use it in the field or the emergency department for suspected stroke to estimate the chance of a large vessel occlusion.",
      method: ["Add facial palsy (0 to 2), arm (0 to 2), leg (0 to 2) and gaze deviation (0 or 1).", "Add aphasia (0 to 2) if the weakness is on the right, or agnosia (0 to 2) if it is on the left.", "The total is 0 to 9. A score of 5 or more is the usual cut-off."],
      cautions: [
        "A low score does not exclude large vessel occlusion.",
        "Local protocols set the cut-off and the destination. Follow them.",
        "It predicts occlusion and does not diagnose stroke.",
      ],
    },
    references: [{ text: "Perez de la Ossa N, Carrera D, Gorchs M, et al. Design and validation of a prehospital stroke scale to predict large arterial occlusion: the rapid arterial occlusion evaluation scale. Stroke. 2014;45(1):87-91.", url: "https://stroke.ahajournals.org/content/45/1/87.full" }],
  },
  {
    slug: "sich-score",
    name: "Secondary Intracerebral Haemorrhage (sICH) Score",
    description: "Estimates the chance that an intracerebral haemorrhage has an underlying vascular cause, to guide vascular imaging.",
    category: "neurology",
    alsoIn: ["radiology", "critical-care", "surgery"],
    keywords: ["sich score", "secondary ich", "intracerebral hemorrhage", "vascular malformation", "cta"],
    kind: "score",
    fields: [
      pick("ncct", "Chance of a vascular cause on non-contrast CT", [["Low", 0], ["Indeterminate", 1], ["High", 2]], {
        hint: "Low: ICH in the basal ganglia, thalamus or brainstem and no high-probability sign. High: enlarged vessels or calcification along the margin of the bleed, or a bright dural sinus or cortical vein along its drainage. Indeterminate: neither",
      }),
      pick("age", "Age", [["18 to 45 years", 2], ["46 to 70 years", 1], ["71 years or older", 0]]),
      pick("sex", "Sex", [["Male", 0], ["Female", 1]]),
      yes("htn", "No hypertension and no clotting abnormality", 1, { hint: "Clotting abnormality: INR above 3, aPTT above 80 s, platelets below 50,000 or daily antiplatelet drug" }),
    ],
    bands: [...SICH_BANDS],
    guide: {
      use: "Use it in patients with intracerebral haemorrhage and a non-contrast CT to judge whether vascular imaging is likely to find a cause.",
      method: ["CT pattern: low 0, indeterminate 1, high 2.", "Age: 18 to 45 scores 2, 46 to 70 scores 1, 71 or more scores 0.", "Female sex 1. No hypertension and no clotting abnormality 1.", "A score above 2 had 85.8% sensitivity and 72.3% specificity for a vascular cause."],
      cautions: [
        "Not for basal cistern subarachnoid blood, haemorrhage within a clear infarct, known vascular lesion or mass, or probable amyloid angiopathy.",
        "It does not predict outcome.",
        "Percentages come from one validation cohort with CTA.",
      ],
    },
    references: [
      { text: "Almandoz JED, Schaefer PW, Goldstein JN, et al. Practical scoring system for the identification of patients with intracerebral hemorrhage at highest risk of harboring an underlying vascular etiology: the secondary intracerebral hemorrhage score. AJNR Am J Neuroradiol. 2010;31(9):1653-1660.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3682824/" },
      { text: "Delgado Almandoz JE, Jagadeesan BD, Moran CJ, et al. Independent validation of the secondary intracerebral hemorrhage score with catheter angiography and findings of emergent hematoma evacuation. Neurosurgery. 2012;70(1):131-140.", url: "https://pubmed.ncbi.nlm.nih.gov/21808219/" },
    ],
  },
  {
    slug: "sedan-score",
    name: "SEDAN Score for Haemorrhage After Thrombolysis",
    description: "Estimates the risk of symptomatic intracerebral haemorrhage after intravenous thrombolysis for ischaemic stroke.",
    category: "neurology",
    alsoIn: ["pharmacology", "critical-care", "medicine"],
    keywords: ["sedan score", "post-tpa hemorrhage", "symptomatic ich", "alteplase", "thrombolysis"],
    kind: "score",
    fields: [
      pick("gluc", "Blood glucose on admission", [["Below 145 mg/dL (8.1 mmol/L)", 0], ["145 to 216 mg/dL (8.1 to 12.0 mmol/L)", 1], ["Above 216 mg/dL (12.0 mmol/L)", 2]], { initial: 0 }),
      yes("infarct", "Early infarct signs on the first CT", 1, { hint: "Low density over less than a third of the MCA territory, a blurred lentiform nucleus or Sylvian fissure, a lost basal ganglia outline or insular ribbon, or effaced sulci" }),
      yes("ct", "Hyperdense cerebral artery sign on the first CT", 1),
      yes("age", "Age over 75 years", 1),
      yes("nihss", "NIHSS of 10 or more", 1),
    ],
    compute: sedanOutcome,
    guide: {
      use: "Use it before or during thrombolysis to put a number on the bleeding risk when talking with patients and families.",
      method: ["Glucose 145 to 216 mg/dL scores 1 and above 216 scores 2.", "Early infarct signs, hyperdense artery sign, age over 75 and NIHSS of 10 or more score 1 each.", "The range is 0 to 6."],
      cautions: [
        "Built for thrombolysis within 4.5 hours. It does not cover thrombectomy.",
        "Definitions of symptomatic haemorrhage differ between studies. Risk figures vary between cohorts, so a range is shown.",
        "Use it to inform the decision, not to make it alone.",
      ],
    },
    references: [
      { text: "Strbian D, Engelter S, Michel P, et al. Symptomatic intracranial hemorrhage after stroke thrombolysis: the SEDAN score. Ann Neurol. 2012;71(5):634-641.", url: "https://pubmed.ncbi.nlm.nih.gov/22522478/" },
      { text: "Mazya MV, Bovi P, Castillo J, et al. External validation of the SEDAN score for prediction of intracerebral hemorrhage in stroke thrombolysis. Stroke. 2013;44(6):1595-1600.", url: "https://pubmed.ncbi.nlm.nih.gov/23632975/" },
    ],
  },
  {
    slug: "setscore-tracheostomy",
    name: "SETscore for Tracheostomy After Stroke",
    description: "Fifteen-item score that predicts the need for tracheostomy in ventilated stroke patients in neurocritical care.",
    category: "neurology",
    alsoIn: ["critical-care", "pulmonology", "medicine"],
    keywords: ["setscore", "tracheostomy", "stroke", "neurocritical care", "prolonged ventilation"],
    kind: "score",
    fields: [
      heading("Neurological function"),
      yes("dysphagia", "Dysphagia", 4),
      yes("aspiration", "Aspiration observed", 3),
      yes("gcs", "GCS on admission below 10", 3),
      heading("Neurological lesion"),
      yes("brainstem", "Brainstem lesion", 4),
      yes("space", "Space-occupying cerebellar lesion", 3),
      yes("mca", "Infarct over two thirds of the MCA territory", 4),
      yes("ich", "Intracerebral haemorrhage over 25 mL", 4),
      yes("lesion", "Diffuse lesion", 3),
      yes("hydro", "Hydrocephalus", 4),
      heading("General condition and procedures"),
      yes("neurosurgery", "Neurosurgical or other surgical intervention", 2),
      yes("resp", "Additional respiratory disease", 3),
      yes("pao2", "PaO₂/FiO₂ below 150", 2),
      yes("apache", "APACHE II acute physiology score above 20", 4),
      yes("lung", "Lung injury score above 1", 2),
      yes("sepsis", "Sepsis", 3),
    ],
    bands: [...SET_BANDS],
    guide: {
      use: "Use it in a severe stroke patient who is on a ventilator in the neurointensive care unit to anticipate prolonged ventilation and tracheostomy.",
      method: ["Add the points of the 15 items. The range is 0 to 48.", "8 or more flags a higher chance of tracheostomy and longer stay.", "Later work and one trial used a score above 10."],
      cautions: [
        "Item weights here follow the source tool. Check them against the original paper before research use.",
        "External validation found moderate accuracy, so the score supports the decision and does not make it.",
        "Only for patients with stroke on mechanical ventilation.",
      ],
    },
    references: [
      { text: "Schonenberger S, Al-Suwaidan F, Kieser M, Uhlmann L, Bosel J. The SETscore to predict tracheostomy need in cerebrovascular neurocritical care patients. Neurocrit Care. 2016;25(1):94-104.", url: "https://pubmed.ncbi.nlm.nih.gov/26842719/" },
      { text: "Alsherbini K, Goyal N, Metter EJ, et al. Predictors for tracheostomy with external validation of the stroke-related early tracheostomy score (SETscore). Neurocrit Care. 2019;30(1):185-192.", url: "https://pubmed.ncbi.nlm.nih.gov/30167898/" },
    ],
  },
  {
    slug: "four-score",
    name: "FOUR Score (Full Outline of UnResponsiveness)",
    description: "Four-part coma scale covering eyes, motor response, brainstem reflexes and breathing, usable in intubated patients.",
    category: "neurology",
    alsoIn: ["critical-care", "medicine", "physiology"],
    keywords: ["four score", "coma scale", "full outline of unresponsiveness", "glasgow alternative", "brainstem reflexes"],
    kind: "score",
    fields: [
      pick("eyeresponse", "Eye response", [
        ["Eyes open, tracking or blinking to command", 4],
        ["Eyes open but not tracking", 3],
        ["Eyes closed, open to loud voice", 2],
        ["Eyes closed, open to pain", 1],
        ["Eyes stay closed with pain", 0],
      ]),
      pick("motorresponse", "Motor response (upper limbs)", [
        ["Thumbs-up, fist or peace sign", 4],
        ["Localises pain", 3],
        ["Flexion to pain", 2],
        ["Extension to pain", 1],
        ["No response, or generalised myoclonus status", 0],
      ]),
      pick("brainstemreflex", "Brainstem reflexes", [
        ["Pupil and corneal reflexes present", 4],
        ["One pupil wide and fixed", 3],
        ["Pupil or corneal reflex absent", 2],
        ["Pupil and corneal reflexes absent", 1],
        ["Pupil, corneal and cough reflexes absent", 0],
      ]),
      pick("respirationpattern", "Breathing pattern", [
        ["Not intubated, regular", 4],
        ["Not intubated, Cheyne-Stokes", 3],
        ["Not intubated, irregular", 2],
        ["Breathes above the ventilator rate", 1],
        ["Breathes at the ventilator rate, or apnoea", 0],
      ]),
    ],
    compute: fourOutcome,
    guide: {
      use: "Use it in unresponsive or ventilated patients, where the GCS verbal score cannot be given, to grade coma depth and follow change.",
      method: ["Give the best response in each of the four parts, each scored 0 to 4.", "Add them. The total runs from 0 to 16, and lower means deeper coma.", "Report the parts too, for example E4 M3 B4 R4."],
      cautions: [
        "Sedatives can lower the score without brain injury.",
        "Do not base management on the score alone.",
        "The eye and pupil parts carry much of the weight.",
      ],
    },
    references: [
      { text: "Wijdicks EFM, Bamlet WR, Maramattom BV, Manno EM, McClelland RL. Validation of a new coma scale: the FOUR score. Ann Neurol. 2005;58(4):585-593.", url: "https://pubmed.ncbi.nlm.nih.gov/16178024/" },
      { text: "Iyer VN, Mandrekar JN, Danielson RD, et al. Validity of the FOUR score coma scale in the medical intensive care unit. Mayo Clin Proc. 2009;84(8):694-701.", url: "https://pubmed.ncbi.nlm.nih.gov/19648386/" },
    ],
  },
  {
    slug: "pediatric-nihss",
    name: "Paediatric NIH Stroke Scale (PedNIHSS)",
    description: "Child-adapted NIH Stroke Scale for scoring stroke severity in patients aged 2 to 18 years.",
    category: "pediatrics",
    alsoIn: ["neurology", "critical-care", "medicine"],
    keywords: ["pednihss", "pediatric nihss", "childhood stroke", "stroke scale children", "pediatric stroke"],
    kind: "score",
    fields: [
      pick("onea", "1A: Level of consciousness", [["Alert", 0], ["Wakes to minor stimulation", 1], ["Needs repeated or strong stimulation", 2], ["Only reflex responses or unresponsive", 3]], { initial: 0 }),
      pick("oneb", "1B: Age and pointing to a family member", [["Both correct", 0], ["One correct", 1], ["Neither correct", 2]], { initial: 0, hint: "Accept the right number of fingers for age, and a purposeful point or gaze toward the family member" }),
      pick("onec", "1C: Blink and touch nose", [["Both done", 0], ["One done", 1], ["Neither done", 2]], { initial: 0 }),
      pick("two", "2: Horizontal eye movements", [["Normal", 0], ["Partial gaze palsy", 1], ["Forced deviation, not overcome by the head-turn reflex", 2]], { initial: 0 }),
      pick("three", "3: Visual fields", [["No loss", 0], ["Partial hemianopia", 1], ["Complete hemianopia", 2], ["Blind in both fields", 3]], { initial: 0, hint: "Finger counting over 6 years, visual threat at 2 to 6 years" }),
      pick("four", "4: Facial palsy", [["Symmetrical", 0], ["Minor", 1], ["Partial, lower face", 2], ["Complete on one or both sides", 3]], { initial: 0 }),
      pick("fivea", "5A: Left arm", [["No drift for 10 s", 0], ["Drifts but does not reach the bed", 1], ["Drifts to the bed, some effort against gravity", 2], ["No effort against gravity", 3], ["No movement", 4], [AMPUTATION_NOTE, 0]], { initial: 0, hint: "In young or uncooperative children, grade by watching spontaneous movement" }),
      pick("fiveb", "5B: Right arm", [["No drift for 10 s", 0], ["Drifts but does not reach the bed", 1], ["Drifts to the bed, some effort against gravity", 2], ["No effort against gravity", 3], ["No movement", 4], [AMPUTATION_NOTE, 0]], { initial: 0, hint: "In young or uncooperative children, grade by watching spontaneous movement" }),
      pick("sixa", "6A: Left leg", [["No drift for 5 s", 0], ["Drifts but does not reach the bed", 1], ["Falls to the bed, some effort against gravity", 2], ["No effort against gravity", 3], ["No movement", 4], [AMPUTATION_NOTE, 0]], { initial: 0 }),
      pick("sixb", "6B: Right leg", [["No drift for 5 s", 0], ["Drifts but does not reach the bed", 1], ["Falls to the bed, some effort against gravity", 2], ["No effort against gravity", 3], ["No movement", 4], [AMPUTATION_NOTE, 0]], { initial: 0 }),
      pick("seven", "7: Limb ataxia", [["Absent", 0], ["One limb", 1], ["Two limbs", 2]], { initial: 0, hint: "Ask the child to reach for or kick a toy" }),
      pick("eight", "8: Sensation", [["Normal", 0], ["Mild to moderate loss", 1], ["Severe to total loss", 2]], { initial: 0 }),
      pick("nine", "9: Language", [["Normal", 0], ["Mild to moderate aphasia", 1], ["Severe aphasia", 2], ["Mute or global aphasia", 3]], { initial: 0, hint: "At 2 to 6 years, judge from understanding and speech during the exam" }),
      pick("ten", "10: Dysarthria", [["Normal", 0], ["Mild to moderate", 1], ["Severe or mute", 2], ["Intubated or other barrier (not scored)", 0]], { initial: 0 }),
      pick("eleven", "11: Neglect or extinction", [["None", 0], ["One modality", 1], ["Profound, or more than one modality", 2]], { initial: 0 }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "No deficit found on the scale" },
      { upTo: Infinity, tone: "info", verdict: "Deficit present: higher scores mean a worse prognosis", detail: "No severity bands are defined for this scale. Follow the score over time." },
    ],
    guide: {
      use: "Use it for children aged 2 to 18 with signs of acute ischaemic stroke to measure severity and track change.",
      method: ["Add the points of the 15 scored items. The range is 0 to 42.", "Ask the questions in order and ask relatives not to prompt the child.", "Items that cannot be scored, such as an amputated limb or an intubated patient, add nothing."],
      cautions: [
        "Consider the child's developmental age before scoring.",
        "Not validated in haemorrhagic stroke.",
        "Stroke can look subtle in young children, with drowsiness or apnoea.",
      ],
    },
    references: [
      { text: "Ichord RN, Bastian R, Abraham L, et al. Interrater reliability of the Pediatric National Institutes of Health Stroke Scale (PedNIHSS) in a multicenter study. Stroke. 2011;42(3):613-617.", url: "https://pubmed.ncbi.nlm.nih.gov/21317270/" },
      { text: "Beslow LA, Kasner SE, Smith SE, et al. Concurrent validity and reliability of retrospective scoring of the Pediatric NIHSS. Stroke. 2012;43(2):341-345.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3265644/" },
    ],
  },
];

export default calcs;
