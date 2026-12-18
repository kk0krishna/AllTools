/** Mood, cognition, trauma and risk screens: HAM-D, MADRS, MDI, PHQ-9, QIDS, MoCA, dementia criteria and more. */
import { banded, heading, num, pick, round, sum, yes } from "../kit";
import type { Band, Calc, Values } from "../types";

const SHORTENED = "Item wording is shortened here. Use the official form for formal scoring.";

// ---------- HAM-D ----------
const HAMD_BANDS: Band[] = [
  { upTo: 7, tone: "ok", verdict: "Normal range", detail: "A score of 7 or less is the usual definition of remission." },
  { upTo: 13, tone: "caution", verdict: "Mild depression" },
  { upTo: 18, tone: "elevated", verdict: "Moderate depression" },
  { upTo: 22, tone: "alarm", verdict: "Severe depression" },
  { upTo: Infinity, tone: "alarm", verdict: "Very severe depression", detail: "Higher scores usually call for more intensive treatment. A fall of 50% or more from baseline is the usual definition of response." },
];

// ---------- MADRS ----------
const MADRS_BANDS: Band[] = [
  { upTo: 8, tone: "ok", verdict: "Depressive symptoms absent" },
  { upTo: 17, tone: "caution", verdict: "Mild depression" },
  { upTo: 34, tone: "elevated", verdict: "Moderate depression" },
  { upTo: Infinity, tone: "alarm", verdict: "Severe depression" },
];

/** MADRS items: anchors at 0, 2, 4 and 6; odd scores sit between two anchors. */
function madrsItem(id: string, label: string, hint: string, anchors: [string, string, string, string]) {
  return pick(
    id,
    label,
    [
      [anchors[0], 0],
      ["Between 0 and 2", 1],
      [anchors[1], 2],
      ["Between 2 and 4", 3],
      [anchors[2], 4],
      ["Between 4 and 6", 5],
      [anchors[3], 6],
    ],
    { initial: 0, hint },
  );
}

// ---------- MDI ----------
const MDI_TIME: [string, number][] = [
  ["At no time", 0],
  ["Some of the time", 1],
  ["Under half of the time", 2],
  ["Over half of the time", 3],
  ["Most of the time", 4],
  ["All of the time", 5],
];
const MDI_PLAIN_ITEMS = ["sad", "lost_interest", "lacking_energy", "self_confident", "guilt", "life", "concentration", "sleeping"] as const;
const MDI_BANDS: Band[] = [
  { upTo: 19, tone: "ok", verdict: "No depression" },
  { upTo: 24, tone: "caution", verdict: "Mild depression" },
  { upTo: 29, tone: "elevated", verdict: "Moderate depression" },
  { upTo: Infinity, tone: "alarm", verdict: "Severe depression" },
];
/** Level of a symptom that counts toward the diagnostic rule: 4 for the first three symptoms, 3 for the rest. */
const MDI_CORE_LEVEL = 4;
const MDI_OTHER_LEVEL = 3;
const MDI_SYMPTOMS_NEEDED = 5;

// ---------- PHQ-9 ----------
const PHQ9_ITEMS = ["interest", "depressed", "sleep", "tired", "appetite", "failure", "concentration", "slow", "death"] as const;
const PHQ9_DAYS: [string, number][] = [
  ["Not at all", 0],
  ["Several days", 1],
  ["More than half the days", 2],
  ["Nearly every day", 3],
];
const PHQ9_IMPACT = ["Not difficult", "Somewhat difficult", "Very difficult", "Extremely difficult"];
const PHQ9_BANDS: Band[] = [
  { upTo: 4, tone: "ok", verdict: "Minimal or no depression", detail: "Monitor. Treatment is usually not needed." },
  { upTo: 9, tone: "caution", verdict: "Mild depression", detail: "Use clinical judgement: how long, and how much it interferes with life, decide whether to treat." },
  { upTo: 14, tone: "elevated", verdict: "Moderate depression", detail: "Active treatment is usually warranted: psychotherapy, medication, or both." },
  { upTo: 19, tone: "alarm", verdict: "Moderately severe depression", detail: "Active treatment with psychotherapy, medication, or both is warranted." },
  { upTo: Infinity, tone: "alarm", verdict: "Severe depression", detail: "Active treatment is warranted, and urgent referral is often needed." },
];

// ---------- QIDS ----------
const QIDS_SLEEP = ["onset_insomnia", "mid_insomnia", "early_insomnia", "hypersomnia"] as const;
const QIDS_WEIGHT = ["appetite_decrease", "appetite_increase", "weight_decrease", "weight_increase"] as const;
const QIDS_PSYCHOMOTOR = ["psychomotor_slowing", "psychomotor_agitation"] as const;
const QIDS_SINGLE = ["mood", "concentration", "outlook", "suicidal_ideation", "involvement", "energy_fatiguability"] as const;
const QIDS_BANDS: Band[] = [
  { upTo: 5, tone: "ok", verdict: "No depression" },
  { upTo: 10, tone: "caution", verdict: "Mild depression" },
  { upTo: 15, tone: "elevated", verdict: "Moderate depression" },
  { upTo: 20, tone: "alarm", verdict: "Severe depression" },
  { upTo: Infinity, tone: "alarm", verdict: "Very severe depression" },
];

/** Highest answer among a set of ids. */
const highest = (values: Values, ids: readonly string[]) => Math.max(...ids.map((id) => values[id] ?? 0));

// ---------- MoCA ----------
const MOCA_ITEMS = [
  "one", "two", "three", "four", "five", "six", "eight", "nine", "ten", "eleven", "twelve",
  "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen",
] as const;
const MOCA_MAX = 30;
const MOCA_BANDS: Band[] = [
  { upTo: 9, tone: "alarm", verdict: "Severe range", detail: "Below 10 is the range usually described as severe impairment." },
  { upTo: 17, tone: "elevated", verdict: "Moderate range", detail: "10 to 17 is the range usually described as moderate impairment." },
  { upTo: 25, tone: "caution", verdict: "Below the cut-off: mild range", detail: "Below 26 is abnormal. 18 to 25 is the range usually described as mild impairment." },
  { upTo: Infinity, tone: "ok", verdict: "Within the normal range", detail: "A score of 26 or more is normal on this screen." },
];
const yesNoPass = (id: string, label: string, hint?: string) =>
  pick(id, label, [["Not correct", 0], ["Correct", 1]], { hint });

// ---------- PSS-3 ----------
const SCREEN_ANSWERS: [string, number][] = [["No", 0], ["Yes", 1], ["Refused to answer", 2]];
const LAST_ATTEMPT = ["Today", "Within 30 days", "1 to 6 months ago", "More than 6 months ago", "Does not know", "Refused to answer"];

// ---------- HEADS-ED ----------
const HEADS_ITEMS: [id: string, name: string][] = [
  ["home", "Home"],
  ["education", "Education and work"],
  ["peers", "Activities and peers"],
  ["drugs", "Drugs and alcohol"],
  ["suicidality", "Suicidality"],
  ["emotions", "Emotions, behaviour and thinking"],
  ["discharge", "Current support"],
];
const HEADS_REFERRAL_TOTAL = 8;
const HEADS_URGENT = 2;

// ---------- Alzheimer criteria ----------
const IWG_EXCLUSIONS = [
  "history1", "history2", "clinical1", "clinical2", "clinical3", "clinical4",
  "other1", "other2", "other3", "other4", "other5",
] as const;
const noExclusion = (values: Values) => IWG_EXCLUSIONS.every((id) => values[id] === 0);

const NINCDS_PROBABLE = ["tests", "deficits", "memory", "disturbance", "onset", "absence"] as const;
const notProbable = (values: Values) => NINCDS_PROBABLE.some((id) => values[id] !== 1);

// ---------- DDS-17 ----------
const DDS_PROBLEM: [string, number][] = [
  ["Not a problem", 1],
  ["A slight problem", 2],
  ["A moderate problem", 3],
  ["A somewhat serious problem", 4],
  ["A serious problem", 5],
  ["A very serious problem", 6],
];
const DDS_AREAS: [name: string, ids: readonly string[]][] = [
  ["Emotional burden", ["q1", "q2", "q3", "q4", "q5"]],
  ["Doctor-related distress", ["q6", "q7", "q8", "q9"]],
  ["Regimen-related distress", ["q10", "q11", "q12", "q13", "q14"]],
  ["Interpersonal distress", ["q15", "q16", "q17"]],
];
const DDS_ITEM_COUNT = 17;
const DDS_BANDS: Band[] = [
  { upTo: 1.99, tone: "ok", verdict: "Little or no diabetes distress" },
  { upTo: 2.99, tone: "caution", verdict: "Moderate diabetes distress", detail: "Worth a conversation. Look at which area scores highest." },
  { upTo: Infinity, tone: "alarm", verdict: "High diabetes distress", detail: "Clinically meaningful. Target the sources of distress, and check for depression." },
];
const DDS_HIGH_MEAN = 3;

// ---------- MDQ ----------
const MDQ_ITEMS = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m"] as const;
const MDQ_SYMPTOMS_NEEDED = 7;
const MDQ_PROBLEM_NEEDED = 2;
const MDQ_PROBLEM = ["No problem", "Minor problem", "Moderate problem", "Serious problem"];

// ---------- BeAM ----------
const BEAM_HIGH = 50;
const MG_DL_PER_MMOL = 18.016;

// ---------- RASS ----------
const RASS_LEVELS: Record<number, { name: string; tone: "ok" | "caution" | "elevated" | "alarm"; detail: string }> = {
  4: { name: "Combative", tone: "alarm", detail: "Not sedated enough. Look for pain, anxiety or delirium and treat the cause." },
  3: { name: "Very agitated", tone: "alarm", detail: "Not sedated enough. Look for pain, anxiety or delirium and treat the cause." },
  2: { name: "Agitated", tone: "elevated", detail: "Above target. Look for pain, anxiety or delirium and treat the cause." },
  1: { name: "Restless", tone: "caution", detail: "Slightly above the usual target of -2 to 0." },
  0: { name: "Alert and calm", tone: "ok", detail: "On target. The usual aim in ventilated patients is -2 to 0." },
  [-1]: { name: "Drowsy", tone: "ok", detail: "On target. The usual aim in ventilated patients is -2 to 0." },
  [-2]: { name: "Light sedation", tone: "ok", detail: "On target. The usual aim in ventilated patients is -2 to 0." },
  [-3]: { name: "Moderate sedation", tone: "caution", detail: "Deeper than the usual target. Consider lightening sedation to reach -2 to 0." },
  [-4]: { name: "Deep sedation", tone: "elevated", detail: "Deeper than the usual target. Lighten or change sedation to reach -2 to 0." },
  [-5]: { name: "Unarousable", tone: "elevated", detail: "Deeper than the usual target. Lighten or change sedation, and consider other causes of unresponsiveness." },
};

const calcs: Calc[] = [
  // ---------------------------------------------------------------- HAM-D
  {
    slug: "ham-d-depression-scale",
    name: "Hamilton Depression Rating Scale (HAM-D)",
    description: "Rates depression severity from 17 clinician-scored items, with bands from normal to very severe, to follow treatment.",
    category: "psychiatry",
    alsoIn: ["medicine", "neurology", "community-medicine"],
    keywords: ["ham-d", "hamd", "hdrs", "hamilton", "depression", "severity", "rating scale"],
    kind: "score",
    fields: [
      pick("depressedmood", "Depressed mood", [["Absent", 0], ["Sadness", 1], ["Occasional weeping", 2], ["Frequent weeping", 3], ["Extreme, in voice, manner and spontaneous weeping", 4]], { initial: 0, hint: "Gloom, pessimism, sadness, tearfulness" }),
      pick("guilt", "Feelings of guilt", [["Absent", 0], ["Self-blame, feels he or she has let others down", 1], ["Ideas of guilt", 2], ["Sees the illness as a punishment, or guilty delusions", 3], ["Accusing voices or hallucinations of guilt", 4]], { initial: 0 }),
      pick("suicide", "Suicide", [["Absent", 0], ["Feels life is not worth living", 1], ["Wishes to be dead", 2], ["Suicidal ideas or gestures", 3], ["Has attempted suicide", 4]], { initial: 0 }),
      pick("initialinsomnia", "Early insomnia", [["Absent", 0], ["Occasional", 1], ["Frequent", 2]], { initial: 0, hint: "Trouble falling asleep" }),
      pick("insomnia", "Middle insomnia", [["Absent", 0], ["Occasional", 1], ["Frequent", 2]], { initial: 0, hint: "Restless or disturbed sleep, waking in the night" }),
      pick("delayed", "Late insomnia", [["Absent", 0], ["Occasional", 1], ["Frequent", 2]], { initial: 0, hint: "Wakes in the small hours and cannot get back to sleep" }),
      pick("workinterests", "Work and interests", [["No difficulty", 0], ["Feels incapable, listless or indecisive", 1], ["Lost interest in hobbies and social life", 2], ["Output at work has fallen", 3], ["Stopped working because of the illness", 4]], { initial: 0, hint: "Time off after treatment or recovery can score lower" }),
      pick("retardation", "Slowing of thought and movement", [["Absent", 0], ["Slight slowing at interview", 1], ["Obvious slowing at interview", 2], ["Interview difficult", 3], ["Complete stupor", 4]], { initial: 0, hint: "Slow thought, speech and activity; apathy" }),
      pick("agitation", "Agitation", [["Absent", 0], ["Mild", 1], ["Severe", 2]], { initial: 0, hint: "Restlessness linked to anxiety" }),
      pick("panxiety", "Psychic anxiety", [["Absent", 0], ["Tense and irritable", 1], ["Worries about small matters", 2], ["Apprehensive manner", 3], ["Fears", 4]], { initial: 0 }),
      pick("sanxiety", "Somatic anxiety", [["Absent", 0], ["Mild", 1], ["Moderate", 2], ["Severe", 3], ["Incapacitating", 4]], { initial: 0, hint: "Palpitations, headache, indigestion, breathlessness, urinary symptoms and similar" }),
      pick("gastrosom", "Gut symptoms", [["Absent", 0], ["Mild", 1], ["Severe", 2]], { initial: 0, hint: "Poor appetite, heavy abdomen, constipation" }),
      pick("somaticsymptoms", "General body symptoms", [["Absent", 0], ["Mild", 1], ["Severe", 2]], { initial: 0, hint: "Heavy limbs or head, backache, loss of energy, fatigue" }),
      pick("genitalsymptoms", "Sexual and menstrual symptoms", [["Absent", 0], ["Mild", 1], ["Severe", 2]], { initial: 0, hint: "Loss of libido, menstrual disturbance" }),
      pick("hypochondriasis", "Hypochondriasis", [["Not present", 0], ["Absorbed in own body", 1], ["Preoccupied with health", 2], ["Frequent complaints and pleas for help", 3], ["Hypochondriacal delusions", 4]], { initial: 0 }),
      pick("weightloss", "Weight loss", [["None", 0], ["Slight", 1], ["Marked or severe", 2]], { initial: 0 }),
      pick("insight", "Insight", [["Fully aware of being ill", 0], ["Partly or doubtfully aware", 1], ["Denies being ill", 2]], { initial: 0, hint: "Judge against the patient's understanding and background" }),
    ],
    bands: HAMD_BANDS,
    guide: {
      use: "Use it in adults with a diagnosed depressive illness to put a number on severity and to track change through treatment.",
      method: [
        "Rate each of the 17 items by interview, using the anchors shown.",
        "Add the 17 item scores. Agitation scores 0 to 2 here, so the highest possible total is 50.",
        "Read the band: 0 to 7 normal, 8 to 13 mild, 14 to 18 moderate, 19 to 22 severe, 23 or more very severe.",
      ],
      cautions: [
        "It is a severity measure for people already diagnosed. It is not a diagnostic test.",
        "It gives heavy weight to sleep and anxiety symptoms, so it can under-rate depression with few of them.",
        "Cut-offs for the bands differ between publications. Use the same version when comparing scores over time.",
      ],
    },
    references: [
      { text: "Hamilton M. A rating scale for depression. J Neurol Neurosurg Psychiatry. 1960;23:56-62.", url: "https://pubmed.ncbi.nlm.nih.gov/14399272/" },
      { text: "Worboys M. The Hamilton Rating Scale for Depression: the making of a gold standard. Chronic Illn. 2013;9(3):202-219.", url: "https://pubmed.ncbi.nlm.nih.gov/23155054/" },
    ],
  },

  // ---------------------------------------------------------------- HEADS-ED
  {
    slug: "heads-ed-screen",
    name: "HEADS-ED Youth Mental Health Screen",
    description: "Seven-item screen for young people in emergency care that flags those who need specialist mental health assessment.",
    category: "psychiatry",
    alsoIn: ["pediatrics", "community-medicine", "medicine"],
    keywords: ["heads-ed", "headsed", "adolescent", "mental health screen", "emergency department", "suicidality", "pediatric psychiatry"],
    kind: "questionnaire",
    fields: [
      pick("home", "Home", [["Supportive", 0], ["Conflict at home", 1], ["Chaotic or dysfunctional", 2]], { initial: 0, hint: "How does the family get along?" }),
      pick("education", "Education and work", [["On track", 0], ["Falling grades or absences", 1], ["Failing or not attending", 2]], { initial: 0, hint: "Attendance, grades, any job" }),
      pick("peers", "Activities and peers", [["No change", 0], ["Doing less, or more conflict with peers", 1], ["Withdrawn, or major conflict with peers", 2]], { initial: 0, hint: "Friendships and interests" }),
      pick("drugs", "Drugs and alcohol", [["None or rare", 0], ["Occasional", 1], ["Frequent or daily", 2]], { initial: 0 }),
      pick("suicidality", "Suicidality", [["No thoughts", 0], ["Thoughts of suicide", 1], ["Plan or attempt", 2]], { initial: 0, hint: "Ask directly about thoughts of ending life" }),
      pick("emotions", "Emotions, behaviour and thinking", [["Mild anxiety, low mood or acting out", 0], ["Moderate anxiety, low mood or acting out", 1], ["Severe distress, unable to cope, out of control, or odd thinking", 2]], { initial: 0, hint: "How has the young person been feeling lately?" }),
      pick("discharge", "Current support", [["Ongoing and well connected", 0], ["Some, but needs not met", 1], ["None, on a wait list, or not engaging", 2]], { initial: 0, hint: "Counselling or other help in place or awaited" }),
    ],
    compute: (values) => {
      const total = sum(values);
      const urgent = HEADS_ITEMS.filter(([id]) => values[id] === HEADS_URGENT).map(([, name]) => name);
      const soon = HEADS_ITEMS.filter(([id]) => values[id] === 1).map(([, name]) => name);
      const rows: [string, string][] = [
        ["Needs urgent action", urgent.length ? urgent.join(", ") : "None"],
        ["Needs non-urgent action", soon.length ? soon.join(", ") : "None"],
      ];
      if (total >= HEADS_REFERRAL_TOTAL || values.suicidality === HEADS_URGENT) {
        return { value: total, unit: "points", tone: "alarm", verdict: "Consider referral for specialist mental health assessment", detail: "The total reached 8, or suicidality scored 2. Act on every item rated 2 without delay.", rows };
      }
      if (urgent.length) return { value: total, unit: "points", tone: "elevated", verdict: "Below the referral threshold, but some items need prompt action", rows };
      if (soon.length) return { value: total, unit: "points", tone: "caution", verdict: "Below the referral threshold; some items need non-urgent follow-up", detail: "Offer community resources for the items rated 1.", rows };
      return { value: total, unit: "points", tone: "ok", verdict: "No needs identified on this screen", rows };
    },
    guide: {
      use: "Use it for young people who come to emergency care with any complaint, to decide who needs specialist mental health assessment.",
      method: [
        "Score each of the seven areas 0, 1 or 2: no action, non-urgent action, urgent action.",
        "Add the scores (0 to 14).",
        "Consider referral if the total is 8 or more, or if suicidality scores 2.",
      ],
      cautions: [
        "Treat any thought of suicide as needing a direct, further assessment, whatever the total.",
        "It is a screen. A low score does not exclude a mental health problem.",
      ],
    },
    references: [
      { text: "Cappelli M, Gray C, Zemek R, et al. The HEADS-ED: a rapid mental health screening tool for pediatric patients in the emergency department. Pediatrics. 2012;130(2):e321-e327.", url: "https://pubmed.ncbi.nlm.nih.gov/22826567/" },
      { text: "Cappelli M, Zemek R, Polihronis C, et al. The HEADS-ED: evaluating the clinical use of a brief, action-oriented, pediatric mental health screening tool. Pediatr Emerg Care. 2020;36(1):9-15.", url: "https://pubmed.ncbi.nlm.nih.gov/28538605/" },
    ],
  },

  // ---------------------------------------------------------------- IWG-2
  {
    slug: "iwg-2-alzheimer-criteria",
    name: "IWG-2 Criteria for Alzheimer's Disease",
    description: "Checks whether a patient meets the research criteria for typical Alzheimer disease, combining clinical picture and biomarker evidence.",
    category: "neurology",
    alsoIn: ["psychiatry", "medicine", "pathology"],
    keywords: ["iwg-2", "alzheimer", "dementia", "diagnostic criteria", "biomarker", "amyloid pet", "csf"],
    kind: "criteria",
    fields: [
      heading("Features that exclude typical Alzheimer disease: history"),
      yes("history1", "Sudden onset"),
      yes("history2", "Early gait disturbance, seizures, or marked behaviour change"),
      heading("Features that exclude typical Alzheimer disease: clinical signs"),
      yes("clinical1", "Focal neurological signs"),
      yes("clinical2", "Early extrapyramidal signs"),
      yes("clinical3", "Early hallucinations"),
      yes("clinical4", "Fluctuating cognition"),
      heading("Features that exclude typical Alzheimer disease: other conditions"),
      yes("other1", "Dementia of another cause"),
      yes("other2", "Major depression"),
      yes("other3", "Cerebrovascular disease"),
      yes("other4", "Toxic, inflammatory or metabolic disorder", 1, { hint: "May need specific tests" }),
      yes("other5", "Medial temporal MRI change that fits infection or vascular injury", 1, { hint: "FLAIR or T2 signal change" }),
      heading("Part A: clinical phenotype (both needed)", { when: noExclusion }),
      yes("parta1", "Gradual, progressive memory decline for more than 6 months", 1, { when: noExclusion }),
      yes("parta2", "Objective hippocampal-type amnestic syndrome", 1, {
        when: noExclusion,
        hint: "Impaired episodic memory on a test with proven specificity for Alzheimer disease, such as cued recall. In late disease, biomarker evidence with a dementia syndrome can be enough.",
      }),
      heading("Part B: in-vivo evidence (at least one)", { when: noExclusion }),
      yes("partb1", "CSF: low amyloid-beta 1-42 with high total or phospho-tau", 1, { when: noExclusion }),
      yes("partb2", "Amyloid PET: raised tracer retention", 1, { when: noExclusion }),
      yes("partb3", "Dominant Alzheimer mutation (PSEN1, PSEN2 or APP)", 1, { when: noExclusion }),
    ],
    compute: (values) => {
      if (IWG_EXCLUSIONS.some((id) => values[id] === 1)) {
        return { value: "Not typical AD", tone: "info", verdict: "An exclusion feature is present, so this is not typical Alzheimer disease", detail: "Consider other causes. Atypical, mixed and preclinical Alzheimer disease have separate criteria." };
      }
      const partA = values.parta1 === 1 && values.parta2 === 1;
      const partB = values.partb1 === 1 || values.partb2 === 1 || values.partb3 === 1;
      const rows: [string, string][] = [["Part A, clinical phenotype", partA ? "Met" : "Not met"], ["Part B, biomarker evidence", partB ? "Present" : "Absent"]];
      if (partA && partB) return { value: "Criteria met", tone: "elevated", verdict: "Meets IWG-2 criteria for typical Alzheimer disease", rows };
      return { value: "Criteria not met", tone: "info", verdict: "Typical Alzheimer disease is not established: both Part A and at least one Part B item are required", rows };
    },
    guide: {
      use: "Use it in memory clinics and research, when a patient has progressive memory loss and biomarker results are available.",
      method: [
        "Any exclusion feature rules out typical Alzheimer disease.",
        "Part A needs both: gradual memory decline over 6 months, and a hippocampal-type amnestic syndrome on testing.",
        "Part B needs at least one: CSF changes, amyloid PET, or a causative gene mutation.",
        "Typical Alzheimer disease needs all of Part A and at least one of Part B.",
      ],
      cautions: [
        "Rule out reversible causes first, such as low vitamin B12, thyroid disease and depression.",
        "Concomitant disease, such as vascular lesions, should also be excluded.",
        "Biomarkers are not available everywhere, so the criteria suit specialist settings more than general practice.",
      ],
    },
    references: [
      { text: "Dubois B, Feldman HH, Jacova C, et al. Advancing research diagnostic criteria for Alzheimer's disease: the IWG-2 criteria. Lancet Neurol. 2014;13(6):614-629.", url: "https://doi.org/10.1016/S1474-4422(14)70090-0" },
    ],
  },

  // ---------------------------------------------------------------- MDI
  {
    slug: "major-depression-index-mdi",
    name: "Major Depression Inventory (MDI)",
    description: "Self-rated depression severity over the past two weeks, plus the DSM-IV style rule for major depression, for primary care and psychiatry.",
    category: "psychiatry",
    alsoIn: ["medicine", "community-medicine"],
    keywords: ["mdi", "major depression inventory", "depression", "self-rating", "dsm-iv", "screening"],
    kind: "questionnaire",
    fields: [
      heading("Over the past two weeks, how much of the time have you..."),
      pick("sad", "Low spirits or sadness", MDI_TIME, { initial: 0 }),
      pick("lost_interest", "Lost interest in activities", MDI_TIME, { initial: 0 }),
      pick("lacking_energy", "Lack of energy and strength", MDI_TIME, { initial: 0 }),
      pick("self_confident", "Reduced self-confidence", MDI_TIME, { initial: 0 }),
      pick("guilt", "Guilt or a bad conscience", MDI_TIME, { initial: 0 }),
      pick("life", "Feeling life is not worth living", MDI_TIME, { initial: 0 }),
      pick("concentration", "Trouble concentrating", MDI_TIME, { initial: 0 }),
      pick("restless", "Very restless", MDI_TIME, { initial: 0 }),
      pick("subdued", "Subdued or slowed down", MDI_TIME, { initial: 0 }),
      pick("sleeping", "Trouble sleeping at night", MDI_TIME, { initial: 0 }),
      pick("reduced_appetite", "Reduced appetite", MDI_TIME, { initial: 0 }),
      pick("increased_appetite", "Increased appetite", MDI_TIME, { initial: 0 }),
    ],
    compute: (values) => {
      const restlessOrSlow = highest(values, ["restless", "subdued"]);
      const appetite = highest(values, ["reduced_appetite", "increased_appetite"]);
      const total = sum(values, MDI_PLAIN_ITEMS) + restlessOrSlow + appetite;
      const present = [
        values.sad >= MDI_CORE_LEVEL,
        values.lost_interest >= MDI_CORE_LEVEL,
        values.lacking_energy >= MDI_CORE_LEVEL,
        highest(values, ["self_confident", "guilt"]) >= MDI_OTHER_LEVEL,
        values.life >= MDI_OTHER_LEVEL,
        values.concentration >= MDI_OTHER_LEVEL,
        restlessOrSlow >= MDI_OTHER_LEVEL,
        values.sleeping >= MDI_OTHER_LEVEL,
        appetite >= MDI_OTHER_LEVEL,
      ].filter(Boolean).length;
      const core = values.sad >= MDI_CORE_LEVEL || values.lost_interest >= MDI_CORE_LEVEL;
      const met = present >= MDI_SYMPTOMS_NEEDED && core;
      return banded(total, MDI_BANDS, {
        rows: [
          ["Diagnostic-level symptoms", `${present} of 9`],
          ["Low mood or lost interest at diagnostic level", core ? "Yes" : "No"],
          ["DSM-IV rule for major depression", met ? "Met" : "Not met"],
        ],
      });
    },
    guide: {
      use: "Use it to grade the severity of depressive symptoms and to see whether the symptom pattern fits major depression.",
      method: [
        "Each item scores 0 (at no time) to 5 (all of the time).",
        "Restlessness and slowing count only the higher of the two. So do reduced and increased appetite. The total runs 0 to 50.",
        "Severity: under 20 none, 20 to 24 mild, 25 to 29 moderate, 30 or more severe.",
        "DSM-IV rule: at least 5 of 9 symptoms at diagnostic level, including low mood or lost interest. Low mood, lost interest and low energy need 'most of the time' (4). The others need 'over half of the time' (3). Self-confidence and guilt count as one symptom, scored by the higher.",
      ],
      cautions: [
        SHORTENED,
        "The rule is a screening aid based on DSM-IV, not a diagnosis. Confirm with a clinical interview.",
        "Always ask about suicidal thoughts and psychosis in anyone who scores high.",
      ],
    },
    references: [
      { text: "Bech P, Rasmussen NA, Olsen LR, Noerholm V, Abildgaard W. The sensitivity and specificity of the Major Depression Inventory, using the Present State Examination as the index of diagnostic validity. J Affect Disord. 2001;66(2-3):159-164.", url: "https://pubmed.ncbi.nlm.nih.gov/11578668/" },
      { text: "Olsen LR, Jensen DV, Noerholm V, Martiny K, Bech P. The internal and external validity of the Major Depression Inventory in measuring severity of depressive states. Psychol Med. 2003;33(2):351-356.", url: "https://pubmed.ncbi.nlm.nih.gov/12622314/" },
    ],
  },

  // ---------------------------------------------------------------- MADRS
  {
    slug: "madrs-depression-scale",
    name: "Montgomery-Asberg Depression Rating Scale (MADRS)",
    description: "Clinician-rated depression severity from ten items chosen for sensitivity to change, for adults being assessed or followed in treatment.",
    category: "psychiatry",
    alsoIn: ["medicine", "neurology"],
    keywords: ["madrs", "montgomery asberg", "depression", "severity", "rating scale", "clinician rated"],
    kind: "score",
    fields: [
      heading("Rate each item from the clinical interview"),
      madrsItem("apparent", "Apparent sadness", "Gloom and despair shown in speech, face and posture", ["No sadness", "Looks dispirited but brightens easily", "Looks sad and unhappy most of the time", "Looks wretched and despondent throughout"]),
      madrsItem("reported", "Reported sadness", "What the patient says about mood, whether or not it shows", ["Occasional sadness that fits the circumstances", "Low but cheers up easily", "Pervasive sadness, still affected by events", "Constant, unchanging misery or despondency"]),
      madrsItem("tension", "Inner tension", "Unease, edginess or turmoil, up to panic or anguish", ["Calm, with only fleeting tension", "Occasional edginess or vague unease", "Constant tension, or panic that is hard to master", "Unrelenting dread, anguish or overwhelming panic"]),
      madrsItem("sleep", "Reduced sleep", "Compared with the patient's own normal sleep when well", ["Sleeps as usual", "Slightly slow to fall asleep, or light, broken sleep", "Sleep shortened or broken by at least 2 hours", "Only 2 to 3 hours of sleep or less"]),
      madrsItem("appetite", "Reduced appetite", "Loss of desire for food, or having to force oneself to eat", ["Normal or increased appetite", "Slightly reduced appetite", "No appetite, food is tasteless", "Must be coaxed to eat"]),
      madrsItem("concentration", "Concentration difficulty", "Gathering thoughts, up to total inability", ["No difficulty", "Occasional trouble collecting thoughts", "Trouble holding attention that limits reading or conversation", "Cannot read or talk without great effort"]),
      madrsItem("lassi", "Lassitude", "Trouble getting started or slowness in daily activities", ["Starts activities easily, not sluggish", "Some difficulty starting activities", "Even simple routines are hard to start and take effort", "Cannot do anything without help"]),
      madrsItem("feel", "Inability to feel", "Reduced interest in surroundings and loss of normal emotional response", ["Normal interest in people and surroundings", "Enjoys usual interests less", "Lost interest in surroundings and in friends", "Emotionally numb, no feeling even for close family"]),
      madrsItem("pessimistic", "Pessimistic thoughts", "Guilt, inferiority, self-reproach, remorse and ruin", ["None", "Passing ideas of failure or self-blame", "Persistent self-accusation, or reasonable guilt with a bleak outlook", "Delusions of ruin, remorse or sin; fixed absurd self-blame"]),
      madrsItem("suicidal", "Suicidal thoughts", "Feeling life is not worth living, wanting death, suicidal thoughts and preparations. A past attempt alone should not change the score.", ["Enjoys life", "Tired of life, only fleeting suicidal thoughts", "Feels better off dead; suicidal thoughts frequent, no plan", "Explicit plan or active preparation"]),
    ],
    bands: MADRS_BANDS,
    guide: {
      use: "Use it in adults with suspected or known depression to grade severity and follow change over time. Rate from a clinical interview.",
      method: [
        "Score each of the 10 items from 0 to 6. Use the anchors at 0, 2, 4 and 6, and an odd number when the patient sits between two anchors.",
        "Add the scores (0 to 60).",
        "Bands: 0 to 8 absent, 9 to 17 mild, 18 to 34 moderate, 35 to 60 severe.",
      ],
      cautions: [
        "Not a diagnostic test for major depression, and not validated for people under 18.",
        "It omits some features covered by the Hamilton scale, such as sexual symptoms and diurnal variation.",
        "Published cut-offs vary. These are from Müller and colleagues (2000).",
        "A non-zero suicide item needs a proper risk assessment.",
      ],
    },
    references: [
      { text: "Montgomery SA, Asberg M. A new depression scale designed to be sensitive to change. Br J Psychiatry. 1979;134:382-389.", url: "https://pubmed.ncbi.nlm.nih.gov/444788/" },
      { text: "Müller MJ, Szegedi A, Wetzel H, Benkert O. Moderate and severe depression: gradations for the Montgomery-Asberg Depression Rating Scale. J Affect Disord. 2000;60(2):137-140." },
    ],
  },

  // ---------------------------------------------------------------- MoCA
  {
    slug: "moca-cognitive-assessment",
    name: "Montreal Cognitive Assessment (MoCA)",
    description: "Adds up Montreal Cognitive Assessment marks, with the education adjustment, to screen adults for mild cognitive impairment.",
    category: "neurology",
    alsoIn: ["psychiatry", "medicine", "community-medicine"],
    keywords: ["moca", "montreal cognitive assessment", "mild cognitive impairment", "mci", "dementia screen", "cognition"],
    kind: "questionnaire",
    fields: [
      // Id kept from the reference. A 1 means 12 years of education or fewer, which earns the extra point.
      pick("age", "More than 12 years of education?", [["No", 1], ["Yes", 0]], { hint: "Do not count kindergarten" }),
      heading("Visuospatial and executive"),
      yesNoPass("one", "Connect-the-points trail"),
      yesNoPass("two", "Copy a cube"),
      pick("three", "Clock drawing", [["All three features correct", 3], ["Two of three features correct", 2], ["Outline only", 1], ["Numbers only", 1], ["Hands only", 1], ["None correct", 0]], { hint: "Features are outline, numbers and hands" }),
      heading("Naming"),
      yesNoPass("four", "First animal"),
      yesNoPass("five", "Second animal"),
      yesNoPass("six", "Third animal"),
      heading("Attention"),
      yesNoPass("eight", "Digits repeated forward"),
      yesNoPass("nine", "Digits repeated backward"),
      pick("ten", "Letter tapping", [["Fewer than 2 errors", 1], ["2 or more errors", 0]]),
      pick("eleven", "Serial sevens", [["4 or 5 correct", 3], ["2 or 3 correct", 2], ["1 correct", 1], ["None correct", 0]]),
      heading("Language"),
      yesNoPass("twelve", "Sentence repetition, first"),
      yesNoPass("thirteen", "Sentence repetition, second"),
      pick("fourteen", "Letter fluency in one minute", [["11 or more words", 1], ["Fewer than 11 words", 0]]),
      heading("Abstraction"),
      yesNoPass("fifteen", "Similarity, first pair"),
      yesNoPass("sixteen", "Similarity, second pair"),
      heading("Delayed recall"),
      pick("seventeen", "Words recalled without cues", [["All 5 words", 5], ["4 words", 4], ["3 words", 3], ["2 words", 2], ["1 word", 1], ["None", 0]]),
      heading("Orientation"),
      pick("eighteen", "Date, month, year, day, place, city", [["All 6 correct", 6], ["5 correct", 5], ["4 correct", 4], ["3 correct", 3], ["2 correct", 2], ["1 correct", 1], ["None correct", 0]]),
    ],
    compute: (values) => {
      const raw = sum(values, MOCA_ITEMS);
      const education = values.age ?? 0;
      const total = Math.min(MOCA_MAX, raw + education);
      return banded(total, MOCA_BANDS, { rows: [["Marks before adjustment", `${raw} of ${MOCA_MAX}`], ["Education point added", education ? "Yes" : "No"]] });
    },
    guide: {
      use: "Use it for adults with memory or thinking concerns that another condition does not explain, to look for mild cognitive impairment.",
      method: [
        "Score each task as instructed on the official MoCA form (30 marks in all).",
        "Add 1 point if the patient had 12 years of education or fewer. The total cannot exceed 30.",
        "A total below 26 is abnormal. Ranges of 18 to 25, 10 to 17 and under 10 are commonly used for mild, moderate and severe impairment.",
      ],
      cautions: [
        SHORTENED,
        "This page adds up marks only. The tasks, stimuli and instructions must come from the official, licensed test.",
        "It screens and does not diagnose. A low score calls for history, examination and tests for the cause.",
        "Low mood, poor sleep, delirium, language barriers and low education can all lower the score.",
      ],
    },
    references: [
      { text: "Nasreddine ZS, Phillips NA, Bedirian V, et al. The Montreal Cognitive Assessment, MoCA: a brief screening tool for mild cognitive impairment. J Am Geriatr Soc. 2005;53(4):695-699.", url: "https://pubmed.ncbi.nlm.nih.gov/15817019/" },
      { text: "Freitas S, Simoes MR, Alves L, Vicente M, Santana I. Montreal Cognitive Assessment: validation study for vascular dementia. J Int Neuropsychol Soc. 2012;18(6):1031-1040.", url: "https://pubmed.ncbi.nlm.nih.gov/22676901/" },
    ],
  },

  // ---------------------------------------------------------------- NINCDS-ADRDA
  {
    slug: "nincds-adrda-alzheimer-criteria",
    name: "NINCDS-ADRDA Criteria for Alzheimer's Disease",
    description: "Classifies suspected Alzheimer disease as definite, probable or possible using the 1984 clinical criteria.",
    category: "neurology",
    alsoIn: ["psychiatry", "medicine", "pathology"],
    keywords: ["nincds-adrda", "alzheimer", "dementia", "probable ad", "possible ad", "mckhann", "diagnostic criteria"],
    kind: "criteria",
    fields: [
      heading("Definite Alzheimer disease also needs tissue proof"),
      yes("histo", "Biopsy or autopsy evidence of Alzheimer disease"),
      heading("Probable Alzheimer disease: all six needed"),
      yes("tests", "Dementia established by examination, bedside testing and neuropsychological tests"),
      yes("deficits", "Deficits in two or more areas of cognition"),
      yes("memory", "Progressive worsening of memory and other cognitive functions"),
      yes("disturbance", "No disturbance of consciousness"),
      yes("onset", "Onset between 40 and 90 years of age", 1, { hint: "Over 40 and under 90" }),
      yes("absence", "No systemic or brain disease that could itself explain the decline"),
      heading("Possible Alzheimer disease: any one of these", { when: notProbable }),
      yes("syndrome", "Dementia syndrome with no other sufficient cause, but atypical onset, presentation or course", 1, { when: notProbable }),
      yes("presence", "A second disorder that could cause dementia is present but is not thought to be the cause", 1, { when: notProbable }),
      yes("other", "A single, slowly progressive, severe cognitive deficit with no other cause found", 1, { when: notProbable }),
    ],
    compute: (values) => {
      if (!notProbable(values)) {
        return values.histo === 1
          ? { value: "Definite AD", tone: "alarm", verdict: "Definite Alzheimer disease: clinical criteria for probable disease plus tissue evidence" }
          : { value: "Probable AD", tone: "elevated", verdict: "Meets clinical criteria for probable Alzheimer disease", detail: "Features that make the diagnosis uncertain: sudden onset, early focal neurological signs, or early seizures or gait disturbance." };
      }
      if (values.syndrome === 1 || values.presence === 1 || values.other === 1) {
        return { value: "Possible AD", tone: "caution", verdict: "Meets criteria for possible Alzheimer disease", detail: "Keep looking for another cause, and review as the illness evolves." };
      }
      return { value: "Criteria not met", tone: "info", verdict: "The criteria for probable or possible Alzheimer disease are not met", detail: values.histo === 1 ? "Tissue evidence alone, without the clinical picture, does not make a definite diagnosis under these criteria." : undefined };
    },
    guide: {
      use: "Use it to grade the certainty of a clinical diagnosis of Alzheimer disease in a patient with dementia.",
      method: [
        "Probable: all six clinical criteria are met.",
        "Definite: all six clinical criteria plus biopsy or autopsy evidence.",
        "Possible: the probable criteria are not all met, but at least one of the three possible-AD situations applies.",
      ],
      cautions: [
        "These 1984 criteria were revised in 2011 and in the IWG criteria, and they leave out CSF and imaging biomarkers.",
        "Exclude reversible and other causes first, such as vitamin B12 deficiency, thyroid disease, medicines, depression and vascular dementia.",
        "In the original paper the three possible-AD situations are alternatives. Any one of them is enough.",
      ],
    },
    references: [
      { text: "McKhann G, Drachman D, Folstein M, Katzman R, Price D, Stadlan EM. Clinical diagnosis of Alzheimer's disease: report of the NINCDS-ADRDA Work Group. Neurology. 1984;34(7):939-944.", url: "https://pubmed.ncbi.nlm.nih.gov/6610841/" },
      { text: "Blacker D, Albert MS, Bassett SS, Go RC, Harrell LE, Folstein MF. Reliability and validity of NINCDS-ADRDA criteria for Alzheimer's disease. Arch Neurol. 1994;51(12):1198-1204.", url: "https://pubmed.ncbi.nlm.nih.gov/7986174/" },
    ],
  },

  // ---------------------------------------------------------------- PSS-3
  {
    slug: "pss-3-suicide-screener",
    name: "ED-SAFE Patient Safety Screener (PSS-3)",
    description: "Three-question emergency department screen for suicide risk, with a follow-up on the timing of any previous attempt.",
    category: "psychiatry",
    alsoIn: ["medicine", "community-medicine", "critical-care"],
    keywords: ["pss-3", "patient safety screener", "ed-safe", "suicide screen", "suicidal ideation", "emergency department"],
    kind: "questionnaire",
    fields: [
      heading("Ask the patient"),
      pick("depressed", "Low or hopeless mood, past two weeks", SCREEN_ANSWERS),
      pick("ideation", "Thoughts of killing yourself, past two weeks", SCREEN_ANSWERS),
      pick("attempt", "Ever attempted suicide", SCREEN_ANSWERS),
      pick("when", "When the last attempt was", LAST_ATTEMPT.map((label, index): [string, number] => [label, index]), { when: (v) => v.attempt === 1 }),
    ],
    compute: (values) => {
      const rows: [string, string][] = [["Low mood", answerText(values.depressed)]];
      if (values.attempt === 1) rows.push(["Last attempt", LAST_ATTEMPT[values.when] ?? "Not answered"]);
      if (values.ideation === 1 || values.attempt === 1) {
        return { value: "Positive", tone: "alarm", verdict: "Positive screen: assess suicide risk further now", detail: "Stay with the patient, make the setting safe, and ask a mental health professional to assess. Use a fuller tool such as the C-SSRS.", rows };
      }
      if (values.ideation === 2 || values.attempt === 2) {
        return { value: "Incomplete", tone: "caution", verdict: "Incomplete screen: a key question was refused", detail: "A refusal does not mean no risk. Use clinical judgement and consider asking again or involving a mental health professional.", rows };
      }
      return { value: "Negative", tone: "ok", verdict: "Negative screen", detail: values.depressed === 1 ? "Low mood was reported. Consider a depression assessment." : undefined, rows };
    },
    guide: {
      use: "Use it for emergency patients with any complaint, including non-psychiatric ones, as a first quick screen for suicide risk.",
      method: [
        "Ask the three questions. Each can be answered yes, no or refused.",
        "Positive screen: yes to thoughts of killing yourself in the past two weeks, or yes to ever having attempted suicide.",
        "If there was an attempt, record when the last one happened.",
      ],
      cautions: [
        SHORTENED,
        "It needs a patient who can talk with you. It cannot be used if the patient is intubated or has altered mental status.",
        "It is a screen and not an end point. A positive screen needs a fuller assessment, and sometimes a mental health specialist.",
        "The validation study focused on recent attempts. Follow your own service's rule for a lifetime attempt that was long ago.",
      ],
    },
    references: [
      { text: "Boudreaux ED, Jaques ML, Brady KM, Matson A, Allen MH. The Patient Safety Screener: validation of a brief suicide risk screener for emergency department settings. Arch Suicide Res. 2015;19(2):151-160.", url: "https://pubmed.ncbi.nlm.nih.gov/25826715/" },
      { text: "Boudreaux ED, Miller I, Goldstein AB, et al. The Emergency Department Safety Assessment and Follow-up Evaluation (ED-SAFE): method and design considerations. Contemp Clin Trials. 2013;36(1):14-24.", url: "https://pubmed.ncbi.nlm.nih.gov/23707435/" },
    ],
  },

  // ---------------------------------------------------------------- PHQ-9
  {
    slug: "phq-9-depression-questionnaire",
    name: "PHQ-9 Depression Questionnaire",
    description: "Scores nine depression symptoms from 0 to 27 and grades severity from minimal to severe, for screening and follow-up.",
    category: "psychiatry",
    alsoIn: ["medicine", "community-medicine"],
    keywords: ["phq-9", "phq9", "patient health questionnaire", "depression screen", "depression severity", "primary care"],
    kind: "questionnaire",
    fields: [
      heading("Over the last 2 weeks, how often has the patient been bothered by..."),
      pick("interest", "Little interest or pleasure", PHQ9_DAYS, { initial: 0 }),
      pick("depressed", "Feeling down or hopeless", PHQ9_DAYS, { initial: 0 }),
      pick("sleep", "Sleep trouble or sleeping too much", PHQ9_DAYS, { initial: 0 }),
      pick("tired", "Tiredness or low energy", PHQ9_DAYS, { initial: 0 }),
      pick("appetite", "Poor appetite or overeating", PHQ9_DAYS, { initial: 0 }),
      pick("failure", "Feeling bad about oneself", PHQ9_DAYS, { initial: 0 }),
      pick("concentration", "Trouble concentrating", PHQ9_DAYS, { initial: 0 }),
      pick("slow", "Slowed down or fidgety", PHQ9_DAYS, { initial: 0 }),
      pick("death", "Thoughts of death or self-harm", PHQ9_DAYS, { initial: 0 }),
      pick("problems_difficult", "How hard these problems make daily life", PHQ9_IMPACT.map((label, index): [string, number] => [label, index]), {
        optional: true,
        hint: "Not part of the score, but it shows the effect on work, home and relationships",
        when: (v) => sum(v, PHQ9_ITEMS) > 0,
      }),
    ],
    compute: (values) => {
      const rows: [string, string][] = [];
      if (values.problems_difficult !== undefined) rows.push(["Effect on daily life", PHQ9_IMPACT[values.problems_difficult]]);
      if (values.death > 0) rows.push(["Thoughts of death or self-harm", "Reported: ask about suicide risk today"]);
      return banded(sum(values, PHQ9_ITEMS), PHQ9_BANDS, { rows });
    },
    guide: {
      use: "Use it to screen for depression, to grade its severity, and to track response to treatment.",
      method: [
        "Score each of the nine items: 0 not at all, 1 several days, 2 more than half the days, 3 nearly every day.",
        "Add them (0 to 27). The tenth question, on daily impact, is not scored.",
        "Bands: 0 to 4 minimal, 5 to 9 mild, 10 to 14 moderate, 15 to 19 moderately severe, 20 to 27 severe.",
        "In the original study a score of 10 or more detected major depression with sensitivity and specificity near 88%.",
      ],
      cautions: [
        SHORTENED,
        "Any answer above zero for thoughts of death or self-harm needs a direct risk assessment, whatever the total.",
        "A positive screen is not a diagnosis. In primary care, many positive screens are false positives, so confirm with an interview.",
        "Bipolar disorder and medical causes of low mood need to be considered.",
      ],
    },
    references: [
      { text: "Kroenke K, Spitzer RL, Williams JB. The PHQ-9: validity of a brief depression severity measure. J Gen Intern Med. 2001;16(9):606-613.", url: "https://pubmed.ncbi.nlm.nih.gov/11556941/" },
      { text: "Arroll B, Goodyear-Smith F, Crengle S, et al. Validation of PHQ-2 and PHQ-9 to screen for major depression in the primary care population. Ann Fam Med. 2010;8(4):348-353.", url: "https://pubmed.ncbi.nlm.nih.gov/20644190/" },
    ],
  },

  // ---------------------------------------------------------------- PC-PTSD-5
  {
    slug: "pc-ptsd-5-screen",
    name: "PC-PTSD-5 Primary Care PTSD Screen",
    description: "Five-question screen for post-traumatic stress disorder in primary care, asked after checking for any traumatic event.",
    category: "psychiatry",
    alsoIn: ["medicine", "community-medicine", "forensic-medicine"],
    keywords: ["pc-ptsd-5", "ptsd", "post-traumatic stress", "trauma screen", "dsm-5", "primary care"],
    kind: "questionnaire",
    fields: [
      pick("q1", "Has the patient ever lived through a traumatic event?", [["No", 0], ["Yes", 1]], { hint: "For example a serious accident, assault or abuse, disaster, war, witnessing a death, or a loved one lost to violence or suicide" }),
      heading("In the past month, has the patient...", { when: (v) => v.q1 === 1 }),
      yes("q2", "Had nightmares or unwanted thoughts of the event", 1, { when: (v) => v.q1 === 1 }),
      yes("q3", "Avoided thinking about it or reminders of it", 1, { when: (v) => v.q1 === 1 }),
      yes("q4", "Felt constantly on guard or easily startled", 1, { when: (v) => v.q1 === 1 }),
      yes("q5", "Felt numb or detached", 1, { when: (v) => v.q1 === 1 }),
      yes("q6", "Felt guilty or blamed self or others", 1, { when: (v) => v.q1 === 1 }),
    ],
    compute: ({ q1, q2, q3, q4, q5, q6 }) => {
      if (q1 === 0) return { value: 0, unit: "points", tone: "ok", verdict: "Negative screen: no traumatic event reported" };
      const score = sum({ q2, q3, q4, q5, q6 });
      return score >= 4
        ? { value: score, unit: "points", tone: "alarm", verdict: "Positive screen", detail: "Follow up with a structured assessment for PTSD." }
        : { value: score, unit: "points", tone: score === 3 ? "caution" : "ok", verdict: "Negative screen", detail: score === 3 ? "One point under the cut-off. Some services use 3 as the threshold to favour sensitivity." : undefined };
    },
    guide: {
      use: "Use it in primary care to screen for post-traumatic stress disorder. A positive result needs a fuller assessment.",
      method: [
        "First ask about any traumatic event. If there was none, the score is 0.",
        "If there was one, add 1 point for each of the five symptoms in the past month (0 to 5).",
        "A score of 4 or more is a positive screen.",
      ],
      cautions: [
        SHORTENED,
        "A screen is not a diagnosis. Confirm with a structured interview such as the CAPS-5.",
        "The cut-off was set in a veteran sample, and the best threshold may differ in other groups.",
      ],
    },
    references: [
      { text: "Prins A, Bovin MJ, Smolenski DJ, et al. The Primary Care PTSD Screen for DSM-5 (PC-PTSD-5): development and evaluation within a veteran primary care sample. J Gen Intern Med. 2016;31(10):1206-1211.", url: "https://pubmed.ncbi.nlm.nih.gov/27170304/" },
      { text: "Bovin MJ, Kimerling R, Weathers FW, et al. Diagnostic accuracy and acceptability of the Primary Care PTSD Screen for DSM-5 among US veterans. JAMA Netw Open. 2021;4(2):e2036733.", url: "https://pubmed.ncbi.nlm.nih.gov/33538826/" },
    ],
  },

  // ---------------------------------------------------------------- QIDS
  {
    slug: "qids-sr-16-depression-inventory",
    name: "QIDS-SR16 Depression Inventory",
    description: "Self-report depression severity from 16 items grouped into nine symptom domains, scored 0 to 27.",
    category: "psychiatry",
    alsoIn: ["medicine", "community-medicine"],
    keywords: ["qids", "qids-sr16", "quick inventory of depressive symptomatology", "depression", "self-report", "severity"],
    kind: "questionnaire",
    fields: [
      heading("Sleep: the highest of the four items counts"),
      pick("onset_insomnia", "Falling asleep", [["Falls asleep within 30 minutes", 0], ["Over 30 minutes, on under half of nights", 1], ["Over 30 minutes, on over half of nights", 2], ["Over 60 minutes, on over half of nights", 3]], { initial: 0 }),
      pick("mid_insomnia", "Sleep during the night", [["Sleeps through", 0], ["Light, restless sleep, few wakings", 1], ["Wakes at least once, drifts off easily", 2], ["Wakes more than once, awake 20 minutes or more, on over half of nights", 3]], { initial: 0 }),
      pick("early_insomnia", "Waking too early", [["Rarely wakes over 30 minutes early", 0], ["Over 30 minutes early on over half of nights", 1], ["An hour or more early on over half of nights", 2], ["Two hours or more early on over half of nights", 3]], { initial: 0 }),
      pick("hypersomnia", "Sleeping too much", [["No more than 7 to 8 hours, no naps", 0], ["Up to 10 hours in 24, naps included", 1], ["Up to 12 hours in 24, naps included", 2], ["Over 12 hours in 24, naps included", 3]], { initial: 0 }),
      heading("Mood"),
      pick("mood", "Feeling sad", [["Not sad", 0], ["Sad on under half of the time", 1], ["Sad on over half of the time", 2], ["Intensely sad nearly all the time", 3]], { initial: 0 }),
      heading("Appetite and weight: the highest of the four items counts"),
      pick("appetite_decrease", "Appetite, decreased", [["Usual appetite", 0], ["Eats a bit less or less often", 1], ["Eats much less, only with effort", 2], ["Rarely eats, only with great effort or urging", 3]], { initial: 0 }),
      pick("appetite_increase", "Appetite, increased", [["Usual appetite", 0], ["Needs to eat more often", 1], ["Regularly eats more, or more often", 2], ["Driven to overeat, at and between meals", 3]], { initial: 0 }),
      pick("weight_decrease", "Weight loss, last 2 weeks", [["No change", 0], ["Feels slightly lighter", 1], ["Lost 2 lb or more", 2], ["Lost 5 lb or more", 3]], { initial: 0 }),
      pick("weight_increase", "Weight gain, last 2 weeks", [["No change", 0], ["Feels slightly heavier", 1], ["Gained 2 lb or more", 2], ["Gained 5 lb or more", 3]], { initial: 0 }),
      heading("Concentration"),
      pick("concentration", "Concentration and decisions", [["No change", 0], ["Sometimes indecisive or distracted", 1], ["Mostly struggles to focus or decide", 2], ["Cannot read, or cannot make small decisions", 3]], { initial: 0 }),
      heading("Self-view"),
      pick("outlook", "View of self", [["Sees self as worthwhile as others", 0], ["Blames self more than usual", 1], ["Mostly believes he or she causes others problems", 2], ["Dwells on faults, large and small", 3]], { initial: 0 }),
      heading("Suicidal thoughts"),
      pick("suicidal_ideation", "Thoughts of suicide or death", [["None", 0], ["Feels life is empty or not worth living", 1], ["Several times a week, for a few minutes", 2], ["Several times a day in depth, or has planned or attempted", 3]], { initial: 0 }),
      heading("Interest"),
      pick("involvement", "Interest in people and activities", [["No change", 0], ["Fewer former interests", 1], ["Only one or two interests left", 2], ["Almost no interest left", 3]], { initial: 0 }),
      heading("Energy"),
      pick("energy_fatiguability", "Energy and tiredness", [["No change", 0], ["Tires more easily", 1], ["Real effort needed to start or keep up daily activities", 2], ["Cannot manage most daily activities", 3]], { initial: 0 }),
      heading("Psychomotor change: the higher of the two items counts"),
      pick("psychomotor_slowing", "Slowed thinking and speech", [["Normal speed", 0], ["Slowed thinking, flatter voice", 1], ["Takes several seconds to answer most questions", 2], ["Barely responds without strong prompting", 3]], { initial: 0 }),
      pick("psychomotor_agitation", "Restlessness", [["No increase in speed or disorganisation", 0], ["Fidgets and shifts position often", 1], ["Urge to move, visibly restless", 2], ["Cannot stay seated, paces", 3]], { initial: 0 }),
    ],
    compute: (values) => {
      const sleep = highest(values, QIDS_SLEEP);
      const weight = highest(values, QIDS_WEIGHT);
      const psychomotor = highest(values, QIDS_PSYCHOMOTOR);
      const total = sleep + weight + psychomotor + sum(values, QIDS_SINGLE);
      return banded(total, QIDS_BANDS, { rows: [["Sleep domain", String(sleep)], ["Appetite and weight domain", String(weight)], ["Psychomotor domain", String(psychomotor)]] });
    },
    guide: {
      use: "Use it to measure depression severity from the patient's own account, and to follow change during treatment.",
      method: [
        "Each of the 16 items scores 0 to 3.",
        "Sleep (4 items), appetite and weight (4 items) and psychomotor change (2 items) each count only their highest item.",
        "Add the nine domain scores: sleep, mood, appetite and weight, concentration, self-view, suicidal thoughts, interest, energy and psychomotor change (0 to 27).",
        "Bands: 0 to 5 none, 6 to 10 mild, 11 to 15 moderate, 16 to 20 severe, 21 to 27 very severe.",
      ],
      cautions: [
        SHORTENED,
        "Any non-zero answer on suicidal thoughts needs a direct risk assessment.",
        "It measures severity and does not diagnose. Confirm depression with a clinical interview.",
      ],
    },
    references: [
      { text: "Rush AJ, Trivedi MH, Ibrahim HM, et al. The 16-item Quick Inventory of Depressive Symptomatology (QIDS), clinician rating (QIDS-C), and self-report (QIDS-SR): a psychometric evaluation in patients with chronic major depression. Biol Psychiatry. 2003;54(5):573-583.", url: "https://pubmed.ncbi.nlm.nih.gov/12946886/" },
      { text: "Rush AJ, Giles DE, Schlesser MA, et al. The Inventory for Depressive Symptomatology (IDS): preliminary findings. Psychiatry Res. 1986;18(1):65-87.", url: "https://pubmed.ncbi.nlm.nih.gov/3737788/" },
    ],
  },

  // ---------------------------------------------------------------- RASS
  {
    slug: "rass-sedation-scale",
    name: "Richmond Agitation-Sedation Scale (RASS)",
    description: "Grades a patient's agitation or sedation from +4 to -5, mainly to guide sedation targets in intensive care.",
    category: "critical-care",
    alsoIn: ["anesthesia", "psychiatry", "neurology"],
    keywords: ["rass", "richmond", "sedation scale", "agitation", "icu", "mechanical ventilation", "delirium"],
    kind: "scale",
    fields: [
      pick("patient_description", "Level of alertness or agitation", [
        ["Combative: violent, an immediate danger to staff", 4],
        ["Very agitated: pulls at tubes or catheters, aggressive", 3],
        ["Agitated: frequent purposeless movement, fights the ventilator", 2],
        ["Restless: anxious, but movements are not forceful", 1],
        ["Alert and calm", 0],
        ["Drowsy: stays awake to voice for more than 10 seconds", -1],
        ["Light sedation: eye contact to voice for under 10 seconds", -2],
        ["Moderate sedation: moves or opens eyes to voice, no eye contact", -3],
        ["Deep sedation: no response to voice, moves or opens eyes to touch", -4],
        ["Unarousable: no response to voice or touch", -5],
      ]),
    ],
    compute: ({ patient_description }) => {
      const level = RASS_LEVELS[patient_description];
      return { value: patient_description, unit: "RASS", tone: level.tone, verdict: level.name, detail: level.detail };
    },
    guide: {
      use: "Use it at the bedside in any hospitalised patient, and especially in ventilated patients, to avoid too much or too little sedation.",
      method: [
        "Watch the patient first. Then call the name and, if needed, apply physical stimulation.",
        "Pick the level that matches: +4 to +1 for agitation, 0 for alert and calm, -1 to -5 for increasing sedation.",
      ],
      cautions: [
        "A target of -2 to 0 is usual in ventilated patients, but set the target for the individual patient.",
        "It is not the same as the sedation levels used in anaesthesia (minimal, moderate, deep), so do not swap them.",
        "Look for pain, delirium or a reversible cause before increasing sedation for agitation.",
      ],
    },
    references: [
      { text: "Sessler CN, Gosnell MS, Grap MJ, et al. The Richmond Agitation-Sedation Scale: validity and reliability in adult intensive care unit patients. Am J Respir Crit Care Med. 2002;166(10):1338-1344." },
      { text: "Ely EW, Truman B, Shintani A, et al. Monitoring sedation status over time in ICU patients: reliability and validity of the Richmond Agitation-Sedation Scale (RASS). JAMA. 2003;289(22):2983-2991.", url: "https://pubmed.ncbi.nlm.nih.gov/12799407/" },
    ],
  },

  // ---------------------------------------------------------------- ACE
  {
    slug: "ace-score",
    name: "Adverse Childhood Experiences (ACE) Score",
    description: "Counts ten categories of childhood abuse, neglect and household difficulty to flag higher lifetime health risk.",
    category: "psychiatry",
    alsoIn: ["pediatrics", "community-medicine", "forensic-medicine"],
    keywords: ["ace", "adverse childhood experiences", "childhood trauma", "abuse", "neglect", "toxic stress"],
    kind: "questionnaire",
    fields: [
      heading("During the first 18 years of life..."),
      yes("q1", "Verbal abuse or threat by an adult at home", 1, { hint: "Often swore at, insulted or humiliated, or acted so you feared being hurt" }),
      yes("q2", "Physical abuse by an adult at home", 1, { hint: "Often pushed, grabbed, slapped or had things thrown, or ever hit hard enough to leave marks" }),
      yes("q3", "Sexual abuse", 1, { hint: "By anyone at least 5 years older: touching, or attempted or actual intercourse" }),
      yes("q4", "Emotional neglect", 1, { hint: "Often felt unloved, or that the family was not close or supportive" }),
      yes("q5", "Physical neglect", 1, { hint: "Often without enough food or clean clothes, or carers too intoxicated to protect or get medical care" }),
      yes("q6", "Parents separated or divorced"),
      yes("q7", "Mother or stepmother treated violently", 1, { hint: "Pushed, slapped or hit, hit hard, repeatedly beaten, or threatened with a weapon" }),
      yes("q8", "Lived with a problem drinker or drug user"),
      yes("q9", "Household member with mental illness or suicide attempt"),
      yes("q10", "Household member went to prison"),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "No adverse childhood experiences reported" },
      { upTo: 3, tone: "caution", verdict: "Some adverse childhood experiences reported", detail: "Risk of poorer health and social outcomes rises with each category. Ask about current effects and supports." },
      { upTo: Infinity, tone: "alarm", verdict: "Four or more: higher health risk", detail: "In the original study, people with 4 or more categories had roughly 4 to 12 times the odds of alcoholism, drug misuse, depression and suicide attempt compared with none." },
    ],
    guide: {
      use: "Use it in primary care, paediatrics and mental health to learn how much early adversity a person has faced, and to guide support and referral.",
      method: ["Score 1 for each of the 10 categories that applies, up to age 18.", "Add them (0 to 10). The count is of categories, not of how often each happened."],
      cautions: [
        SHORTENED,
        "The score shows population risk. It does not predict what will happen to one person, and it should not be over-read.",
        "Asking can distress some people. Ask with care and have support ready.",
      ],
    },
    references: [
      { text: "Felitti VJ, Anda RF, Nordenberg D, et al. Relationship of childhood abuse and household dysfunction to many of the leading causes of death in adults: the Adverse Childhood Experiences (ACE) Study. Am J Prev Med. 1998;14(4):245-258.", url: "https://pubmed.ncbi.nlm.nih.gov/9635069/" },
      { text: "Dong M, Anda RF, Felitti VJ, et al. The interrelatedness of multiple forms of childhood abuse, neglect, and household dysfunction. Child Abuse Negl. 2004;28(7):771-784.", url: "https://pubmed.ncbi.nlm.nih.gov/15261471/" },
    ],
  },

  // ---------------------------------------------------------------- BeAM
  {
    slug: "beam-value",
    name: "BeAM Value (Bedtime minus Morning Glucose)",
    description: "Bedtime minus fasting morning glucose, used to judge whether mealtime insulin may help in type 2 diabetes on basal insulin.",
    category: "endocrinology",
    alsoIn: ["medicine", "pharmacology"],
    keywords: ["beam", "bedtime glucose", "fasting glucose", "prandial insulin", "type 2 diabetes", "basal insulin"],
    kind: "equation",
    fields: [
      num("bedtime", "Bedtime blood glucose", "glucose", 20, 1500),
      num("am", "Pre-breakfast (morning) blood glucose", "glucose", 20, 1500),
    ],
    compute: ({ bedtime, am }) => {
      const diff = round(bedtime - am, 1);
      const rows: [string, string][] = [["Same difference in mmol/L", `${round(diff / MG_DL_PER_MMOL, 1)} mmol/L`]];
      if (diff < 0) return { value: diff, unit: "mg/dL", tone: "ok", verdict: "Low: bedtime glucose is below the morning value", detail: "This measure gives no sign that mealtime insulin is needed.", rows };
      if (diff <= BEAM_HIGH) return { value: diff, unit: "mg/dL", tone: "caution", verdict: "Medium: 0 to 50 mg/dL", detail: "Below the level that suggests added mealtime insulin.", rows };
      return { value: diff, unit: "mg/dL", tone: "elevated", verdict: "High: above 50 mg/dL", detail: "May point to poorly controlled after-meal glucose. Consider adding prandial insulin.", rows };
    },
    guide: {
      use: "Use it in adults with type 2 diabetes who take basal insulin and no mealtime insulin, when deciding whether to add prandial cover.",
      method: ["BeAM value = bedtime glucose minus pre-breakfast glucose.", "Below 0 is low, 0 to 50 mg/dL (2.8 mmol/L) is medium, and above 50 mg/dL is high."],
      cautions: [
        "Use readings from the same day and from the same period of treatment, with a true fasting morning value.",
        "It supports a treatment decision. It does not replace review of the full glucose record and of HbA1c.",
      ],
    },
    references: [
      { text: "Zisman A, Morales F, Stewart J, Stuhr A, Vlajnic A, Zhou R. BeAM value: an indicator of the need to initiate and intensify prandial therapy in patients with type 2 diabetes mellitus receiving basal insulin. BMJ Open Diabetes Res Care. 2016;4(1):e000171.", url: "https://pubmed.ncbi.nlm.nih.gov/27110368/" },
      { text: "Kress S, Borck A, Zisman A, Bramlage P, Siegmund T. A difference between bedtime and pre-breakfast plasma glucose levels indicates the need for prandial insulin in basal insulin-treated type 2 diabetic patients with normal fasting glucose. Diabetes Metab Syndr Obes. 2021;14:1215-1222.", url: "https://pubmed.ncbi.nlm.nih.gov/33776458/" },
    ],
  },

  // ---------------------------------------------------------------- DDS-17
  {
    slug: "dds-17-diabetes-distress",
    name: "Diabetes Distress Scale (DDS-17)",
    description: "Average diabetes-related distress across 17 items and four areas: emotional burden, doctor, regimen and relationships.",
    category: "endocrinology",
    alsoIn: ["psychiatry", "medicine", "community-medicine"],
    keywords: ["dds-17", "dds17", "diabetes distress", "diabetes", "emotional burden", "psychosocial"],
    kind: "questionnaire",
    fields: [
      heading("Past month: how much has each been a problem?"),
      heading("Emotional burden"),
      pick("q1", "Diabetes draining energy", DDS_PROBLEM, { initial: 0 }),
      pick("q2", "Anger, fear or low mood about diabetes", DDS_PROBLEM, { initial: 0 }),
      pick("q3", "Diabetes controlling life", DDS_PROBLEM, { initial: 0 }),
      pick("q4", "Expecting complications whatever I do", DDS_PROBLEM, { initial: 0 }),
      pick("q5", "Overwhelmed by the demands", DDS_PROBLEM, { initial: 0 }),
      heading("Doctor-related distress"),
      pick("q6", "Doctor lacks diabetes knowledge", DDS_PROBLEM, { initial: 0 }),
      pick("q7", "Doctor's directions not clear", DDS_PROBLEM, { initial: 0 }),
      pick("q8", "Concerns not taken seriously", DDS_PROBLEM, { initial: 0 }),
      pick("q9", "No regular diabetes doctor", DDS_PROBLEM, { initial: 0 }),
      heading("Regimen-related distress"),
      pick("q10", "Not checking glucose often enough", DDS_PROBLEM, { initial: 0 }),
      pick("q11", "Often failing the regimen", DDS_PROBLEM, { initial: 0 }),
      pick("q12", "Low confidence managing day to day", DDS_PROBLEM, { initial: 0 }),
      pick("q13", "Not keeping to a meal plan", DDS_PROBLEM, { initial: 0 }),
      pick("q14", "Low motivation for self-care", DDS_PROBLEM, { initial: 0 }),
      heading("Interpersonal distress"),
      pick("q15", "Family or friends not supporting self-care", DDS_PROBLEM, { initial: 0 }),
      pick("q16", "Others not seeing how hard it is", DDS_PROBLEM, { initial: 0 }),
      pick("q17", "Not enough emotional support", DDS_PROBLEM, { initial: 0 }),
    ],
    compute: (values) => {
      const mean = round(sum(values) / DDS_ITEM_COUNT, 2);
      const areaMeans = DDS_AREAS.map(([name, ids]) => [name, sum(values, ids) / ids.length] as const);
      const high = areaMeans.filter(([, areaMean]) => areaMean >= DDS_HIGH_MEAN).map(([name]) => name);
      return banded(mean, DDS_BANDS, {
        unit: "mean item score",
        rows: [...areaMeans.map(([name, areaMean]): [string, string] => [name, round(areaMean, 2).toFixed(2)]), ["Areas with a mean of 3.0 or more", high.length ? high.join(", ") : "None"]],
      });
    },
    guide: {
      use: "Use it for adults with type 1 or type 2 diabetes, at first assessment and at follow-up, to see how much of the burden is emotional and where it comes from.",
      method: [
        "Score each of the 17 items from 1 (not a problem) to 6 (a very serious problem).",
        "Total score = sum of all 17 items divided by 17. Each area score is the mean of its items.",
        "Under 2.0 little or no distress, 2.0 to 2.9 moderate, 3.0 or more high. The same cut-offs apply to each area.",
      ],
      cautions: [
        SHORTENED,
        "It measures distress about diabetes. It does not diagnose depression, so screen for that separately.",
        "Use the official scale for formal scoring and research.",
      ],
    },
    references: [
      { text: "Polonsky WH, Fisher L, Earles J, et al. Assessing psychosocial distress in diabetes: development of the Diabetes Distress Scale. Diabetes Care. 2005;28(3):626-631.", url: "https://pubmed.ncbi.nlm.nih.gov/15735199/" },
      { text: "Fisher L, Hessler DM, Polonsky WH, Mullan J. When is diabetes distress clinically meaningful? Establishing cut points for the Diabetes Distress Scale. Diabetes Care. 2012;35(2):259-264.", url: "https://pubmed.ncbi.nlm.nih.gov/22228744/" },
    ],
  },

  // ---------------------------------------------------------------- MDQ
  {
    slug: "mood-disorder-questionnaire",
    name: "Mood Disorder Questionnaire (MDQ)",
    description: "Screens for bipolar spectrum disorder from lifetime symptoms, whether they clustered, and the problems they caused.",
    category: "psychiatry",
    alsoIn: ["medicine", "community-medicine"],
    keywords: ["mdq", "mood disorder questionnaire", "bipolar", "mania", "hypomania", "bipolar screen"],
    kind: "questionnaire",
    fields: [
      heading("Lifetime check: a period of feeling unlike your usual self, with..."),
      yes("a", "Felt so good or hyper that others noticed, or got into trouble"),
      yes("b", "Was so irritable that you shouted or started fights"),
      yes("c", "Felt much more self-confident"),
      yes("d", "Slept much less and did not miss it"),
      yes("e", "Was much more talkative, or spoke faster"),
      yes("f", "Had racing thoughts"),
      yes("g", "Was easily distracted"),
      yes("h", "Had much more energy"),
      yes("i", "Was much more active"),
      yes("j", "Was much more social or outgoing"),
      yes("k", "Was much more interested in sex"),
      yes("l", "Did unusual, foolish or risky things"),
      yes("m", "Got into money trouble through spending"),
      yes("s2", "More than one of these happened during the same period", 1, { optional: true, when: (v) => sum(v, MDQ_ITEMS) >= 1 }),
      pick("s3", "How much of a problem these caused", MDQ_PROBLEM.map((label, index): [string, number] => [label, index]), { initial: 0, hint: "Trouble at work, with family, money, legal matters, arguments or fights" }),
    ],
    compute: (values) => {
      const count = sum(values, MDQ_ITEMS);
      const together = values.s2 === 1;
      const impact = values.s3 ?? 0;
      const positive = count >= MDQ_SYMPTOMS_NEEDED && together && impact >= MDQ_PROBLEM_NEEDED;
      const rows: [string, string][] = [
        ["Symptoms reported", `${count} of 13`],
        ["Occurred in the same period", count === 0 ? "Not asked" : together ? "Yes" : "No"],
        ["Problems caused", MDQ_PROBLEM[impact]],
      ];
      return positive
        ? { value: "Positive screen", tone: "elevated", verdict: "Positive for bipolar spectrum disorder: arrange a full clinical assessment", detail: "A positive screen is not a diagnosis. Check for bipolar disorder before starting an antidepressant.", rows }
        : { value: "Negative screen", tone: "ok", verdict: "Negative screen", detail: "A negative result does not exclude bipolar disorder, especially type II. Keep your suspicion if the history suggests hypomania.", rows };
    },
    guide: {
      use: "Use it in people with mood symptoms, particularly before starting an antidepressant, to look for a bipolar spectrum disorder.",
      method: [
        "Count the yes answers to the 13 symptoms.",
        "Ask whether several happened in the same period.",
        "Ask how much of a problem they caused.",
        "Positive screen: 7 or more symptoms, symptoms clustered, and a moderate or serious problem.",
      ],
      cautions: [
        SHORTENED,
        "In psychiatric clinics it found about 73% of cases with 90% specificity. In primary care and the general population it missed many cases (sensitivity roughly 0.3 to 0.4).",
        "It finds bipolar II less often than bipolar I, and it cannot separate bipolar disorder from similar conditions such as borderline personality or ADHD.",
      ],
    },
    references: [
      { text: "Hirschfeld RM, Williams JB, Spitzer RL, et al. Development and validation of a screening instrument for bipolar spectrum disorder: the Mood Disorder Questionnaire. Am J Psychiatry. 2000;157(11):1873-1875.", url: "https://pubmed.ncbi.nlm.nih.gov/11058490/" },
      { text: "Hirschfeld RMA, Holzer C, Calabrese JR, et al. Validity of the Mood Disorder Questionnaire: a general population study. Am J Psychiatry. 2003;160(1):178-180.", url: "https://pubmed.ncbi.nlm.nih.gov/12505821/" },
    ],
  },
];

/** Text for a yes, no or refused answer. */
function answerText(answer: number | undefined): string {
  return answer === 1 ? "Yes" : answer === 2 ? "Refused" : "No";
}

export default calcs;
