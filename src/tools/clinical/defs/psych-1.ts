/** Delirium, cognition, dementia, mood, anxiety and trauma tools, plus the Berlin ARDS definition. */
import { banded, heading, num, pick, round, sum, yes } from "../kit";
import type { Band, Calc, ChoiceField, Outcome, Values } from "../types";

const count = (values: Values, ids: readonly string[]): number => ids.filter((id) => values[id] === 1).length;
const allYes = (values: Values, ids: readonly string[]): boolean => ids.every((id) => values[id] === 1);
const SHORTENED = "Item wording is shortened here. Use the official form for formal scoring.";

// ---------------------------------------------------------------- Abbey
const ABBEY_LEVELS: [string, number][] = [["Absent", 0], ["Mild", 1], ["Moderate", 2], ["Severe", 3]];
const abbeyItem = (id: string, label: string, hint: string): ChoiceField => pick(id, label, ABBEY_LEVELS, { initial: 0, hint });

// ---------------------------------------------------------------- AMT-10
const amtItem = (id: string, label: string, hint?: string): ChoiceField =>
  pick(id, label, [["Correct", 1], ["Incorrect", 0]], hint ? { hint } : {});

// ---------------------------------------------------------------- CDR
const CDR_SECONDARY = ["o", "jps", "ca", "hh", "pc"] as const;
const CDR_ALL = ["m", ...CDR_SECONDARY] as const;
const CDR_STAGES: Band[] = [
  { upTo: 0, tone: "ok", verdict: "No dementia" },
  { upTo: 0.5, tone: "caution", verdict: "Questionable or very mild dementia" },
  { upTo: 1, tone: "elevated", verdict: "Mild dementia" },
  { upTo: 2, tone: "alarm", verdict: "Moderate dementia" },
  { upTo: Infinity, tone: "alarm", verdict: "Severe dementia" },
];
const CDR_SUM_STAGES: Band[] = [
  { upTo: 0, tone: "ok", verdict: "Normal" },
  { upTo: 4, tone: "caution", verdict: "Questionable to very mild" },
  { upTo: 9, tone: "elevated", verdict: "Mild" },
  { upTo: 15.5, tone: "alarm", verdict: "Moderate" },
  { upTo: Infinity, tone: "alarm", verdict: "Severe" },
];

/** The most frequent score on one side of memory; a tie goes to the score closest to memory. */
function commonestScore(scores: readonly number[], memory: number): number {
  const tally = new Map<number, number>();
  scores.forEach((score) => tally.set(score, (tally.get(score) ?? 0) + 1));
  const top = Math.max(...tally.values());
  const tied = [...tally].filter(([, n]) => n === top).map(([score]) => score);
  return tied.reduce((best, score) => (Math.abs(score - memory) < Math.abs(best - memory) ? score : best));
}

/** Morris 1993 scoring rules: memory is primary, the other five are secondary. */
function cdrGlobal(memory: number, secondary: readonly number[]): number {
  if (memory === 0) return secondary.filter((s) => s >= 0.5).length >= 2 ? 0.5 : 0;
  if (memory === 0.5) return secondary.filter((s) => s >= 1).length >= 3 ? 1 : 0.5;
  if (secondary.filter((s) => s === memory).length >= 3) return memory;
  const above = secondary.filter((s) => s > memory);
  const below = secondary.filter((s) => s < memory);
  const most = Math.max(above.length, below.length);
  const least = Math.min(above.length, below.length);
  if (most <= 2 || (most === 3 && least === 2)) return memory;
  const majority = commonestScore(above.length > below.length ? above : below, memory);
  return majority === 0 ? 0.5 : majority; // with memory 1 or more the rating cannot be 0
}

const cdrOptions = (labels: string[], points: number[]): [string, number][] => labels.map((label, i) => [label, points[i]]);
const HALF_STEPS = [0, 0.5, 1, 2, 3];

// ---------------------------------------------------------------- CAPD
const CAPD_AGES: [string, number][] = [["Newborn", 1], ["4 weeks", 2], ["6 weeks", 3], ["8 weeks", 4], ["28 weeks", 5], ["1 year", 6], ["2 years", 7]];
const CAPD_ALWAYS: [string, number][] = [["Always", 0], ["Often", 1], ["Sometimes", 2], ["Rarely", 3], ["Never", 4]];
const CAPD_NEVER: [string, number][] = [["Never", 0], ["Rarely", 1], ["Sometimes", 2], ["Often", 3], ["Always", 4]];
const CAPD_ITEMS = [
  { key: "eye", label: "Eye contact with caregiver", options: CAPD_ALWAYS },
  { key: "purpose", label: "Purposeful actions", options: CAPD_ALWAYS },
  { key: "aware", label: "Aware of surroundings", options: CAPD_ALWAYS },
  { key: "communication", label: "Communicates needs", options: CAPD_ALWAYS },
  { key: "restless", label: "Restless", options: CAPD_NEVER },
  { key: "incon", label: "Inconsolable", options: CAPD_NEVER },
  { key: "under", label: "Underactive when awake", options: CAPD_NEVER },
  { key: "time", label: "Slow to respond", options: CAPD_NEVER },
] as const;
// What each item looks like at each anchor age, in the order of CAPD_ITEMS.
const CAPD_ANCHORS: readonly (readonly string[])[] = [
  ["Fixes on the face", "Turns the head to the side; movements mostly primitive reflexes", "Calm while awake", "Cries when hungry or uncomfortable", "Never settles into an alert state", "Not soothed by rocking, singing, feeding or comfort", "Little change between flexed and relaxed posture; should sleep comfortably most of the time", "Few of the expected sounds or reflexes (grasp, suck, Moro)"],
  ["Holds gaze briefly and follows to 90 degrees", "Reaches, with some clumsiness", "Alert when awake; turns to the caregiver's voice or smell", "Cries when hungry or uncomfortable", "Never calm for long", "Not soothed by rocking, singing, feeding or comfort", "Little reaching, kicking or grasping, though still clumsy", "Few of the expected sounds or reflexes (grasp, suck, Moro)"],
  ["Holds gaze", "Reaches", "More alert time; turns to the caregiver's voice or smell", "Cries when hungry or uncomfortable", "Never calm for long", "Not soothed by rocking, singing, feeding or comfort", "Little reaching, kicking or grasping, though movements are getting steadier", "No kicking or crying to unpleasant stimuli"],
  ["Follows an object or caregiver past the midline, looks at the examiner's hand, focused", "Symmetric movements; passively grasps an offered object", "Brightens or smiles to a nodding head, frowns to a bell, coos", "Cries when hungry or uncomfortable", "Never calm for long", "Not soothed by rocking, singing, feeding or comfort", "Little purposeful grasping, head and arm control, or pushing away unpleasant things", "No cooing, smiling or focused gaze when interacted with"],
  ["Holds gaze, prefers the main parent, looks at the speaker", "Reaches with smooth, coordinated movement", "Clearly prefers mother, then familiar people; tells new from familiar objects", "Vocalises or shows needs such as hunger, discomfort or interest in objects", "Never calm for long", "Not soothed by usual means such as singing, holding or talking", "Little reaching, grasping, moving in bed or pushing away", "No babbling, smiling or laughing in social play, or actively rejects it"],
  ["Holds gaze, prefers the main parent, looks at the speaker", "Reaches and handles objects; tries to change position or get up if mobile", "Prefers the main parent, then familiar people; upset when separated; comforted by a favourite blanket or toy", "Uses single words or signs", "Never calm for long", "Not soothed by usual means such as singing, holding, talking or reading", "Little play, sitting up, pulling up, crawling or walking", "Does not follow simple directions; if talking, no simple back-and-forth in words or jargon"],
  ["Holds gaze, prefers the main parent, looks at the speaker", "Reaches and handles objects; tries to change position, or to stand and walk if able", "Prefers the main parent, then familiar people; upset when separated; comforted by a favourite blanket or toy", "Uses 3 to 4 word sentences or signs; may signal toilet needs or name themselves", "Never calm for long", "Not soothed by usual means such as singing, holding, talking or reading (a tantrum the child can organise is acceptable)", "Little elaborate play, moving about, or standing, walking and jumping if able", "Does not follow 1 to 2 step commands; if talking, no more complex conversation"],
];
const capdId = (key: string, age: number): string => `${key}${age}`;
const CAPD_FIELDS: ChoiceField[] = CAPD_AGES.flatMap(([, age]) =>
  CAPD_ITEMS.map(({ key, label, options }, i) =>
    pick(capdId(key, age), label, [...options], { initial: 0, hint: CAPD_ANCHORS[age - 1][i], when: (v) => v.age === age }),
  ),
);
const CAPD_ITEM_IDS = CAPD_AGES.flatMap(([, age]) => CAPD_ITEMS.map(({ key }) => capdId(key, age)));

// ---------------------------------------------------------------- DSM-5 mood episodes
const MANIC_SYMPTOMS = ["manicsymptom1", "manicsymptom2", "manicsymptom3", "manicsymptom4", "manicsymptom5", "manicsymptom6", "manicsymptom7"];
const HYPOMANIC_SYMPTOMS = ["hypomanicsymptom1", "hypomanicsymptom2", "hypomanicsymptom3", "hypomanicsymptom4", "hypomanicsymptom5", "hypomanicsymptom6", "hypomanicsymptom7"];
const DEPRESSIVE_SYMPTOMS = ["mood", "loss", "weight", "insomnia", "psycho", "fatigue", "guilt", "concentration", "suicide"];
const ELEVATED_MOOD_SYMPTOMS: [string, string][] = [
  ["Inflated self-esteem or grandiosity", ""],
  ["Less need for sleep", "For example, rested after about 3 hours"],
  ["More talkative, or pressured speech", ""],
  ["Flight of ideas or racing thoughts", ""],
  ["Easily distracted", "By unimportant things, as reported or seen"],
  ["More goal-directed activity or agitation", "Social, work, school or sexual activity, or purposeless restlessness"],
  ["Risky activities with painful consequences", "For example, spending sprees, sexual indiscretion, reckless business deals"],
];
const elevatedSymptoms = (prefix: string): ChoiceField[] =>
  ELEVATED_MOOD_SYMPTOMS.map(([label, hint], i) => yes(`${prefix}${i + 1}`, label, 1, hint ? { hint } : {}));
const DEPRESSIVE_FIELDS = (): ChoiceField[] => [
  yes("mood", "Depressed mood", 1, { optional: true, hint: "Most of the day, nearly daily; felt (sad, empty, hopeless) or seen (tearful). Can be irritability in young people" }),
  yes("loss", "Loss of interest or pleasure", 1, { optional: true, hint: "In almost all activities, most of the day, nearly daily" }),
  yes("weight", "Weight or appetite change", 1, { optional: true, hint: "Unplanned loss, or gain of more than 5% in a month, or appetite change nearly daily. In children, failure to gain as expected" }),
  yes("insomnia", "Insomnia or oversleeping", 1, { optional: true, hint: "Nearly daily" }),
  yes("psycho", "Slowed or agitated movement", 1, { optional: true, hint: "Nearly daily and visible to others" }),
  yes("fatigue", "Tiredness or loss of energy", 1, { optional: true, hint: "Nearly daily" }),
  yes("guilt", "Worthlessness or excessive guilt", 1, { optional: true, hint: "Nearly daily; may be delusional; not just guilt about being ill" }),
  yes("concentration", "Poor concentration or indecision", 1, { optional: true, hint: "Nearly daily" }),
  yes("suicide", "Thoughts of death or suicide", 1, { optional: true, hint: "Recurrent thoughts of death, ideation without a plan, an attempt, or a plan" }),
];
const TWO_WEEKS = "Present together during the same 2 weeks and a change from usual";
const hasDepressiveEpisode = (v: Values): boolean =>
  count(v, DEPRESSIVE_SYMPTOMS) >= 5 && (v.mood === 1 || v.loss === 1) && v.two === 1 && v.three === 1;

const met = (value: string, verdict: string, rows: [string, string][], detail?: string): Outcome => ({ value, tone: "elevated", verdict, detail, rows });
const notMet = (verdict: string, rows: [string, string][], detail?: string): Outcome => ({ value: "Not met", tone: "info", verdict, detail, rows });
const yn = (flag: boolean): string => (flag ? "Yes" : "No");

// ---------------------------------------------------------------- Severity tools
const FREQ_2WEEKS: [string, number][] = [["Not at all", 0], ["Several days", 1], ["More than half the days", 2], ["Nearly every day", 3]];
const GAD_IDS = ["nervous", "control_worrying", "worrying", "trouble_relaxing", "restless", "irritable", "afraid"];
const GAD_BANDS: Band[] = [
  { upTo: 4, tone: "ok", verdict: "Minimal anxiety", detail: "Below the usual screening threshold." },
  { upTo: 9, tone: "caution", verdict: "Mild anxiety", detail: "Monitor and review. A cut-off of 8 is sometimes used to screen for panic disorder, social anxiety and PTSD." },
  { upTo: 14, tone: "elevated", verdict: "Moderate anxiety", detail: "At or above the usual cut-off of 10. A clinically significant anxiety disorder is possible: assess further." },
  { upTo: Infinity, tone: "alarm", verdict: "Severe anxiety", detail: "Active treatment is probably warranted after full assessment." },
];

const EPDS_BANDS: Band[] = [
  { upTo: 9, tone: "ok", verdict: "Negative screen", detail: "Depression is less likely. Repeat if symptoms develop." },
  { upTo: 12, tone: "elevated", verdict: "Positive screen: possible depression", detail: "At or above the common cut-off of 10. Assess further. Some services use a higher cut-off." },
  { upTo: Infinity, tone: "alarm", verdict: "Positive screen: depression likely", detail: "A score of 13 or more is the usual threshold for probable depression. Arrange a full assessment." },
];

const GDS_BANDS: Band[] = [
  { upTo: 4, tone: "ok", verdict: "No clinically significant depressive symptoms" },
  { upTo: 9, tone: "elevated", verdict: "Positive screen: possible depression", detail: "Scores of 5 or more call for a formal assessment before any treatment." },
  { upTo: Infinity, tone: "alarm", verdict: "Positive screen: likely moderate to severe depression", detail: "Severity bands differ between studies. Confirm with a clinical assessment." },
];

const HAMA_LEVELS: [string, number][] = [["Not present", 0], ["Mild", 1], ["Moderate", 2], ["Severe", 3], ["Very severe", 4]];
const hamaItem = (id: string, label: string, hint: string): ChoiceField => pick(id, label, HAMA_LEVELS, { initial: 0, hint });

const gdsItem = (id: string, label: string, scoresOnYes: boolean): ChoiceField =>
  pick(id, label, scoresOnYes ? [["No", 0], ["Yes", 1]] : [["Yes", 0], ["No", 1]], { initial: 0 });

const epdsItem = (id: string, label: string, options: [string, string, string, string]): ChoiceField =>
  pick(id, label, options.map((text, points): [string, number] => [text, points]), { initial: 0 });

const calcs: Calc[] = [
  // ------------------------------------------------------------ 4AT
  {
    slug: "4at-delirium-screen",
    name: "4AT Delirium Screen",
    description: "Quick four-item screen for delirium and cognitive impairment in older hospital patients, scored 0 to 12.",
    category: "psychiatry",
    alsoIn: ["medicine", "neurology", "community-medicine"],
    keywords: ["4at", "4 a's test", "delirium", "screening", "cognitive impairment", "older adults"],
    kind: "score",
    fields: [
      pick("alert", "Alertness", [["Normal", 0], ["Mildly drowsy for under 10 seconds after waking, then normal", 0], ["Clearly abnormal", 4]], { initial: 0, hint: "Asking the patient to give their name and address can help." }),
      pick("amt", "Short orientation test (AMT-4)", [["No mistakes", 0], ["1 mistake", 1], ["2 or more mistakes, or cannot be tested", 2]], { initial: 0, hint: "Age, date of birth, place, current year." }),
      pick("atte", "Attention: months backwards", [["Names 7 or more months correctly", 0], ["Starts but names fewer than 7, or refuses", 1], ["Cannot be tested (unwell, drowsy or inattentive)", 2]], { initial: 0, hint: "Ask for the months of the year in reverse, from December." }),
      yes("acute", "Acute change or fluctuating course", 4, { hint: "A clear change or fluctuation in alertness, cognition or behaviour within 2 weeks that is still present in the last 24 hours." }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Delirium or severe cognitive impairment unlikely", detail: "Delirium is still possible if the history of acute change is incomplete." },
      { upTo: 3, tone: "caution", verdict: "Possible cognitive impairment", detail: "Look for dementia or other cognitive problems, and recheck for delirium." },
      { upTo: Infinity, tone: "alarm", verdict: "Possible delirium, cognitive impairment or both", detail: "Do a full delirium assessment and look for the underlying cause." },
    ],
    guide: {
      use: "Use it at admission or when confusion is suspected in older inpatients. It needs no training and takes about two minutes.",
      method: ["Alertness: 0 if normal, 4 if clearly abnormal.", "AMT-4: 0 for no errors, 1 for one, 2 for two or more or untestable.", "Attention: 0 for 7 or more months, 1 for fewer or refusal, 2 if untestable.", "Acute change or fluctuation: 4 if present.", "Add the four. 4 or more is positive."],
      cautions: ["It screens and does not diagnose. A positive result needs a clinical assessment.", "There is no agreed method for testing attention, and external validation is limited in some groups, such as acute stroke.", "A score of 0 does not exclude delirium when collateral history is missing."],
    },
    references: [
      { text: "Bellelli G, Morandi A, Davis DH, et al. Validation of the 4AT, a new instrument for rapid delirium screening. Age Ageing. 2014;43(4):496-502.", url: "https://pubmed.ncbi.nlm.nih.gov/24590568/" },
      { text: "Lees R, Corbet S, Johnston C, et al. Test accuracy of short screening tests for diagnosis of delirium or cognitive impairment in an acute stroke unit setting. Stroke. 2013;44(11):3078-3083.", url: "https://pubmed.ncbi.nlm.nih.gov/23988641/" },
    ],
  },
  // ------------------------------------------------------------ Abbey
  {
    slug: "abbey-pain-scale",
    name: "Abbey Pain Scale (advanced dementia)",
    description: "Observer-rated pain score for people with advanced dementia who cannot report pain themselves.",
    category: "neurology",
    alsoIn: ["psychiatry", "anesthesia", "medicine"],
    keywords: ["abbey pain scale", "dementia", "pain", "nonverbal", "observational", "palliative"],
    kind: "score",
    fields: [
      abbeyItem("vocal", "Vocalisation", "Whimpering, groaning, crying."),
      abbeyItem("face", "Facial expression", "Tense, frowning, grimacing, frightened look."),
      abbeyItem("body", "Body language", "Fidgeting, rocking, guarding a body part, withdrawal."),
      abbeyItem("behav", "Behaviour change", "More confusion, refusing food, a change in usual patterns."),
      abbeyItem("physio", "Physiological change", "Temperature, pulse or blood pressure outside normal limits, sweating, flushing, pallor."),
      abbeyItem("physical", "Physical findings", "Skin tears, pressure areas, arthritis, contractures, old injuries."),
    ],
    bands: [
      { upTo: 2, tone: "ok", verdict: "No pain", detail: "A low score does not fully exclude pain in someone who moves little or has muted responses." },
      { upTo: 7, tone: "caution", verdict: "Mild pain", detail: "Look for a cause and consider analgesia and non-drug measures." },
      { upTo: 13, tone: "elevated", verdict: "Moderate pain", detail: "Treat, look for the cause, and rescore after treatment." },
      { upTo: Infinity, tone: "alarm", verdict: "Severe pain", detail: "Treat promptly, look for the cause, and rescore after treatment." },
    ],
    guide: {
      use: "Use it for residents or inpatients with advanced dementia, observing during movement or care when you can.",
      method: ["Rate each of six areas from 0 (absent) to 3 (severe).", "Add them: 0 to 2 no pain, 3 to 7 mild, 8 to 13 moderate, 14 or more severe."],
      cautions: ["Familiarity with the person's usual behaviour improves accuracy.", "The behaviours can also come from infection, urinary retention, distress or drug effects.", "The score shows likelihood and severity of pain, not its cause."],
    },
    references: [
      { text: "Abbey J, Piller N, De Bellis A, et al. The Abbey pain scale: a 1-minute numerical indicator for people with end-stage dementia. Int J Palliat Nurs. 2004;10(1):6-13.", url: "https://pubmed.ncbi.nlm.nih.gov/14966439/" },
      { text: "Liu JY, Briggs M, Closs SJ. The psychometric qualities of four observational pain tools for the assessment of pain in elderly people with osteoarthritic pain. J Pain Symptom Manage. 2010;40(4):582-598.", url: "https://pubmed.ncbi.nlm.nih.gov/20692806/" },
    ],
  },
  // ------------------------------------------------------------ AMT-4
  {
    slug: "amt-4",
    name: "Abbreviated Mental Test, 4 items (AMT-4)",
    description: "Four-question orientation check for cognitive impairment or delirium in older people.",
    category: "neurology",
    alsoIn: ["psychiatry", "medicine", "community-medicine"],
    keywords: ["amt-4", "amt4", "abbreviated mental test", "cognition", "delirium", "elderly"],
    kind: "score",
    fields: [
      pick("age", "Own age", [["Incorrect", 0], ["Correct", 1]], { initial: 1 }),
      pick("birth", "Date of birth", [["Incorrect", 0], ["Correct", 1]], { initial: 1 }),
      pick("place", "Where they are", [["Incorrect", 0], ["Correct", 1]], { initial: 1, hint: "Name of the hospital or building." }),
      pick("year", "Current year", [["Incorrect", 0], ["Correct", 1]], { initial: 1 }),
    ],
    bands: [
      { upTo: 3, tone: "caution", verdict: "Abnormal cognition", detail: "Look for reversible causes of altered mental state, including delirium." },
      { upTo: Infinity, tone: "ok", verdict: "Normal cognition on this screen" },
    ],
    guide: {
      use: "Use it as a very fast screen for older inpatients and outpatients when confusion is possible.",
      method: ["Score 1 for each correct answer: age, date of birth, place, year.", "4 is normal. Less than 4 is abnormal."],
      cautions: ["It is a screen. A normal score does not exclude mild cognitive impairment.", "Deafness, language barriers and low education can lower the score."],
    },
    references: [
      { text: "Swain DG, Nightingale PG. Evaluation of a shortened version of the Abbreviated Mental Test in a series of elderly patients. Clin Rehabil. 1997;11(3):243-248.", url: "https://pubmed.ncbi.nlm.nih.gov/9360037/" },
      { text: "Locke T, Keat S, Tate M, et al. Assessing the performance of the four question abbreviated mental test in the acute geriatric setting. Acute Med. 2013;12(1):13-17.", url: "https://pubmed.ncbi.nlm.nih.gov/23539371/" },
    ],
  },
  // ------------------------------------------------------------ AMT-10
  {
    slug: "amt-10",
    name: "Abbreviated Mental Test, 10 items (AMT-10)",
    description: "Ten-question bedside screen for cognitive impairment in older patients, scored 0 to 10.",
    category: "neurology",
    alsoIn: ["psychiatry", "medicine", "community-medicine"],
    keywords: ["amt", "amts", "abbreviated mental test score", "hodkinson", "cognitive impairment", "dementia screen"],
    kind: "score",
    fields: [
      heading("Ask the patient"),
      amtItem("age", "Own age"),
      amtItem("time", "Time of day", "To the nearest hour."),
      heading("Give an address to remember", { hint: "Say the address 42 West Street and have the patient repeat it. Ask for it again at the end." }),
      amtItem("year", "Current year"),
      amtItem("homeaddress", "Place", "Where they are now, or the home address, depending on the version used."),
      amtItem("jobs", "Recognises two people by role", "Some versions show pictures of a postman and a cook."),
      amtItem("date", "Date of birth"),
      amtItem("ww1", "Year the First World War began"),
      amtItem("president", "Current head of state", "Use the local equivalent, such as the monarch in the UK."),
      amtItem("count", "Counts backwards from 20 to 1"),
      amtItem("recall", "Recalls the address given earlier"),
    ],
    bands: [
      { upTo: 3, tone: "alarm", verdict: "Severe cognitive impairment", detail: "Assess for delirium and dementia." },
      { upTo: 6, tone: "elevated", verdict: "Moderate cognitive impairment", detail: "Below 7 suggests impairment. Look for reversible causes and do further cognitive testing." },
      { upTo: Infinity, tone: "ok", verdict: "No impairment on this screen", detail: "7 or more is above the usual cut-off. Some authors use 8." },
    ],
    guide: {
      use: "Use it to screen older inpatients and outpatients for cognitive impairment, including delirium.",
      method: ["Score 1 for each correct answer, 0 for each wrong or missing answer.", "0 to 3 severe, 4 to 6 moderate, 7 or more no impairment."],
      cautions: ["It screens only and cannot diagnose dementia.", "Two items differ between published versions (place or home address, and recognising two people or naming jobs from pictures).", "Cut-offs of 6, 7 and 8 are all used. Know your local one."],
    },
    references: [
      { text: "Hodkinson HM. Evaluation of a mental test score for assessment of mental impairment in the elderly. Age Ageing. 1972;1(4):233-238.", url: "https://pubmed.ncbi.nlm.nih.gov/4669880/" },
      { text: "Bonaiuto S, Rocca WA, Lippi A, et al. Validity of the Hodkinson Abbreviated Mental Test Score in detecting dementia in Appignano, Italy. Arch Gerontol Geriatr. 1992;15 Suppl 1:75-85.", url: "https://pubmed.ncbi.nlm.nih.gov/18647677/" },
    ],
  },
  // ------------------------------------------------------------ AWOL
  {
    slug: "awol-delirium-score",
    name: "AWOL Delirium Risk Score",
    description: "Four-item score that predicts the chance of delirium during a hospital stay in medical patients.",
    category: "medicine",
    alsoIn: ["psychiatry", "neurology", "community-medicine"],
    keywords: ["awol", "delirium risk", "hospitalised patients", "prediction", "age", "orientation"],
    kind: "score",
    fields: [
      pick("age", "Age", [["Under 80 years", 0], ["80 years or more", 1]]),
      pick("world", "Spells WORLD backwards correctly", [["Yes", 0], ["No", 1]], { initial: 0 }),
      pick("orient", "Oriented to place", [["Yes", 0], ["No", 1]], { initial: 0, hint: "City, state, county, hospital name and floor." }),
      pick("nursing", "Nurse-rated illness severity", [["Not ill", 0], ["Mildly ill", 0], ["Moderately ill", 1], ["Severely ill", 1], ["Moribund", 1]], { initial: 0 }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low delirium risk", detail: "About 2% developed delirium in the derivation study." },
      { upTo: 1, tone: "ok", verdict: "Low delirium risk", detail: "About 4% developed delirium in the derivation study." },
      { upTo: 2, tone: "caution", verdict: "Intermediate delirium risk", detail: "About 14% developed delirium in the derivation study." },
      { upTo: 3, tone: "elevated", verdict: "High delirium risk", detail: "About 20% developed delirium in the derivation study." },
      { upTo: Infinity, tone: "alarm", verdict: "Very high delirium risk", detail: "About 64% developed delirium in the derivation study." },
    ],
    guide: {
      use: "Use it on admission to decide who should get delirium-prevention measures.",
      method: ["Age 80 or more: 1 point.", "Cannot spell WORLD backwards: 1 point.", "Not oriented to place: 1 point.", "Nurse rates moderately ill or worse: 1 point.", "Add the points, 0 to 4."],
      cautions: ["Validated for English speakers. In other languages use a translated word, or serial sevens where words are written in characters.", "The risk figures come from one derivation cohort and may differ in your patients."],
    },
    references: [
      { text: "Douglas VC, Hessler CS, Dhaliwal G, et al. The AWOL tool: derivation and validation of a delirium prediction rule. J Hosp Med. 2013;8(9):493-499.", url: "https://pubmed.ncbi.nlm.nih.gov/23922253/" },
      { text: "Brown EG, Josephson SA, Anderson N, et al. Predicting inpatient delirium: the AWOL delirium risk-stratification score in clinical practice. Geriatr Nurs. 2017;38(6):567-572.", url: "https://pubmed.ncbi.nlm.nih.gov/28533062/" },
    ],
  },
  // ------------------------------------------------------------ Berlin
  {
    slug: "berlin-ards-criteria",
    name: "Berlin Definition of ARDS",
    description: "Checks the Berlin criteria for acute respiratory distress syndrome and grades severity by oxygenation.",
    category: "pulmonology",
    alsoIn: ["critical-care", "medicine", "physiology"],
    keywords: ["ards", "berlin definition", "acute respiratory distress syndrome", "pao2/fio2", "peep", "hypoxaemia"],
    kind: "criteria",
    fields: [
      heading("All three are required"),
      yes("req1", "Onset within 1 week", 1, { hint: "Of a known clinical insult, or new or worsening respiratory symptoms." }),
      yes("req2", "Bilateral chest opacities", 1, { hint: "On chest imaging, not fully explained by effusions, lobar or lung collapse, or nodules." }),
      yes("req3", "Failure not due to heart failure or fluid overload", 1, { hint: "Respiratory failure is not fully explained by cardiac failure or fluid overload." }),
      heading("Risk factor"),
      pick("risk1", "Risk factor or objective exclusion of cardiac cause", [
        ["A known ARDS risk factor is present, such as pneumonia, trauma, sepsis or pancreatitis", 1],
        ["No risk factor, but echocardiography or similar excludes hydrostatic oedema", 1],
        ["Neither", 0],
      ]),
      heading("Oxygenation"),
      pick("severity", "PaO₂/FiO₂ ratio with PEEP or CPAP", [
        ["Mild: above 200 up to 300 mmHg, PEEP or CPAP of 5 cmH₂O or more", 1],
        ["Moderate: above 100 up to 200 mmHg, PEEP of 5 cmH₂O or more", 2],
        ["Severe: 100 mmHg or less, PEEP of 5 cmH₂O or more", 3],
        ["None of these", 0],
      ]),
    ],
    compute: ({ req1, req2, req3, risk1, severity }) => {
      const missing: string[] = [];
      if (req1 !== 1) missing.push("onset within 1 week");
      if (req2 !== 1) missing.push("bilateral opacities");
      if (req3 !== 1) missing.push("failure not explained by cardiac cause");
      if (risk1 !== 1) missing.push("risk factor or objective exclusion of cardiac cause");
      if (severity === 0) missing.push("oxygenation grade");
      if (missing.length > 0) return { value: "Not met", tone: "info", verdict: "Berlin criteria are not met", detail: `Missing: ${missing.join(", ")}.` };
      const grades = [
        { value: "Mild ARDS", tone: "caution", mortality: "27%" },
        { value: "Moderate ARDS", tone: "elevated", mortality: "32%" },
        { value: "Severe ARDS", tone: "alarm", mortality: "45%" },
      ] as const;
      const grade = grades[severity - 1];
      return {
        value: grade.value,
        tone: grade.tone,
        verdict: "Berlin criteria are met",
        detail: "Use lung-protective ventilation: tidal volume 4 to 8 mL/kg predicted body weight, plateau pressure under 30 cmH₂O. Prone positioning helps in moderate to severe disease.",
        rows: [["Hospital mortality in the Berlin cohort", grade.mortality]],
      };
    },
    guide: {
      use: "Use it for adults with acute hypoxaemic respiratory failure on invasive or non-invasive ventilation with PEEP or CPAP of at least 5 cmH₂O.",
      method: ["Onset within 1 week, bilateral opacities and failure not due to a cardiac cause must all be present.", "A risk factor, or an objective test such as echocardiography that excludes hydrostatic oedema, is needed.", "Grade by PaO₂/FiO₂ on PEEP of 5 or more: above 200 to 300 mild, above 100 to 200 moderate, 100 or less severe."],
      cautions: ["It needs an arterial blood gas and does not cover high-flow nasal oxygen. The 2023 global definition and the Kigali modification relax these limits.", "Exclude other causes of opacities such as isolated lobar pneumonia, atelectasis or interstitial lung disease flares."],
    },
    references: [
      { text: "ARDS Definition Task Force, Ranieri VM, Rubenfeld GD, et al. Acute respiratory distress syndrome: the Berlin Definition. JAMA. 2012;307(23):2526-2533.", url: "https://pubmed.ncbi.nlm.nih.gov/22797452/" },
      { text: "Fan E, Brodie D, Slutsky AS. Acute respiratory distress syndrome: advances in diagnosis and treatment. JAMA. 2018;319(7):698-710.", url: "https://pubmed.ncbi.nlm.nih.gov/29466596/" },
    ],
  },
  // ------------------------------------------------------------ CDR
  {
    slug: "cdr-dementia-rating",
    name: "Clinical Dementia Rating (CDR and CDR-SB)",
    description: "Stages dementia from six domains, giving the global CDR rating and the sum of boxes.",
    category: "neurology",
    alsoIn: ["psychiatry", "medicine"],
    keywords: ["cdr", "cdr-sb", "sum of boxes", "dementia staging", "alzheimer disease", "global rating"],
    kind: "scale",
    fields: [
      pick("m", "Memory", cdrOptions(["No loss, or slight inconsistent forgetfulness", "Mild, consistent forgetfulness; partial recall of events", "Moderate loss, worse for recent events, interferes with daily life", "Severe loss; only well-learned material kept", "Severe loss; only fragments remain"], HALF_STEPS), { initial: 0 }),
      pick("o", "Orientation", cdrOptions(["Fully oriented", "Slight difficulty with time relationships only", "Moderate difficulty with time; oriented to place and person when examined, may lose way elsewhere", "Severe difficulty with time; usually disoriented to time, often to place", "Oriented to person only"], HALF_STEPS), { initial: 0 }),
      pick("jps", "Judgement and problem solving", cdrOptions(["Solves everyday problems well; judgement matches past performance", "Slight difficulty with problems, similarities and differences", "Moderate difficulty with complex problems; social judgement usually kept", "Severe difficulty; social judgement usually impaired", "Cannot make judgements or solve problems"], HALF_STEPS), { initial: 0 }),
      pick("ca", "Community affairs", cdrOptions(["Independent at usual level in work, shopping, finances, groups", "Slight impairment in these activities", "Cannot function independently though may still take part; looks normal at a glance", "No pretence of independence outside home; well enough to be taken out", "No pretence of independence outside home; too ill to be taken out"], HALF_STEPS), { initial: 0 }),
      pick("hh", "Home and hobbies", cdrOptions(["Home life, hobbies and interests well kept", "Home life, hobbies and interests slightly impaired", "Mild but definite impairment; harder chores and hobbies given up", "Only simple chores kept; very limited interests", "No significant function at home"], HALF_STEPS), { initial: 0 }),
      pick("pc", "Personal care", cdrOptions(["Fully capable of self-care", "Needs prompting", "Needs help with dressing, hygiene and personal effects", "Needs much help; frequent incontinence"], [0, 1, 2, 3]), { initial: 0 }),
    ],
    compute: (values) => {
      const memory = values.m;
      const global = cdrGlobal(memory, CDR_SECONDARY.map((id) => values[id]));
      const boxes = sum(values, CDR_ALL);
      const stage = CDR_STAGES.find((band) => global <= band.upTo) ?? CDR_STAGES[CDR_STAGES.length - 1];
      const boxStage = CDR_SUM_STAGES.find((band) => boxes <= band.upTo) ?? CDR_SUM_STAGES[CDR_SUM_STAGES.length - 1];
      return {
        value: round(global, 1),
        unit: "global CDR",
        tone: stage.tone,
        verdict: stage.verdict,
        detail: "Score only decline from the person's usual level that is due to cognitive loss.",
        rows: [["Sum of boxes (CDR-SB)", `${boxes} of 18`], ["Stage by sum of boxes", boxStage.verdict]],
      };
    },
    guide: {
      use: "Use it to stage dementia and follow progression, from an interview with the patient and an informant.",
      method: [
        "Memory is the primary domain. The other five are secondary.",
        "Memory 0: global 0, unless two or more secondary domains are 0.5 or more, then 0.5.",
        "Memory 0.5: global 1 if three or more secondary domains are 1 or more, otherwise 0.5.",
        "Memory 1 or more: global equals memory when three or more secondary domains match it, or when no more than two lie on either side. A 3 to 2 split also gives memory.",
        "Otherwise use the commonest secondary score on the side with more domains (ties go to the score nearest memory). It cannot be 0, so use 0.5.",
        "Sum of boxes is the six domain scores added, 0 to 18.",
      ],
      cautions: ["Option wording is shortened here. Use the official form for formal scoring.", "The published rules do not cover every possible combination of scores, so unusual patterns need clinical judgement.", "Ratings rely on clinician and informant judgement, so they are partly subjective."],
    },
    references: [
      { text: "Morris JC. The Clinical Dementia Rating (CDR): current version and scoring rules. Neurology. 1993;43(11):2412-2414.", url: "https://pubmed.ncbi.nlm.nih.gov/8232972/" },
      { text: "Hughes CP, Berg L, Danziger WL, Coben LA, Martin RL. A new clinical scale for the staging of dementia. Br J Psychiatry. 1982;140:566-572.", url: "https://pubmed.ncbi.nlm.nih.gov/7104545/" },
      { text: "O'Bryant SE, Waring SC, Cullum CM, et al. Staging dementia using Clinical Dementia Rating Scale Sum of Boxes scores. Arch Neurol. 2008;65(8):1091-1095.", url: "https://pubmed.ncbi.nlm.nih.gov/18695059/" },
    ],
  },
  // ------------------------------------------------------------ C-SSRS
  {
    slug: "c-ssrs-screener",
    name: "Columbia Suicide Severity Rating Scale (C-SSRS) Screener",
    description: "Six-question emergency screen that sorts suicide risk into low, moderate or high.",
    category: "psychiatry",
    alsoIn: ["medicine", "forensic-medicine", "community-medicine"],
    keywords: ["c-ssrs", "columbia", "suicide risk", "suicidal ideation", "screening", "emergency"],
    kind: "criteria",
    fields: [
      yes("a", "Wished to be dead", 1, { hint: "Or wished to go to sleep and not wake up." }),
      yes("b", "Thoughts of killing themselves", 1),
      yes("c", "Thought about a method", 1, { hint: "Asked only if the last answer was yes.", when: (v) => v.b === 1 }),
      yes("d", "Some intent to act", 1, { hint: "Asked only if thoughts of killing themselves were present.", when: (v) => v.b === 1 }),
      yes("e", "Plan with details worked out", 1, { hint: "Started or finished working out how, and intended to carry it out.", when: (v) => v.b === 1 }),
      yes("f", "Ever acted or prepared to end life", 1, { hint: "Did something, started to, or prepared to." }),
      yes("g", "Within the past 3 months", 1, { when: (v) => v.f === 1 }),
    ],
    compute: ({ a, b, c, d, e, f, g }) => {
      const high = d === 1 || e === 1 || (f === 1 && g === 1);
      const moderate = c === 1 || (f === 1 && g === 0);
      if (high) return { value: "High risk", tone: "alarm", verdict: "Tell the physician or behavioural health team at once and take safety precautions", detail: "Most protocols advise full psychiatric assessment and consider admission." };
      if (moderate) return { value: "Moderate risk", tone: "elevated", verdict: "Refer to behavioural health at discharge", detail: "Reassess by a trained clinician." };
      if (a === 1 || b === 1) return { value: "Low risk", tone: "caution", verdict: "Refer to behavioural health at discharge", detail: "Wish to be dead or suicidal thoughts only, with no method, intent, plan or behaviour." };
      return { value: "No risk identified", tone: "ok", verdict: "No ideation or behaviour reported on this screen", detail: "Reassess if the situation changes." };
    },
    guide: {
      use: "Use it in emergency and acute settings when there is concern about suicidality.",
      method: ["Question 2 (thoughts of killing themselves) leads to questions 3 to 5. If no, go to question 6.", "High: yes to intent or plan, or suicidal behaviour within 3 months.", "Moderate: yes to method, or behaviour more than 3 months ago.", "Low: yes to question 1 or 2 only."],
      cautions: [SHORTENED, "This is the emergency screener. Other versions and settings need the official Columbia material.", "Institutional pathways differ. A screen supports clinical judgement and does not replace it."],
    },
    references: [
      { text: "Posner K, Brown GK, Stanley B, et al. The Columbia-Suicide Severity Rating Scale: initial validity and internal consistency findings. Am J Psychiatry. 2011;168(12):1266-1277.", url: "https://pubmed.ncbi.nlm.nih.gov/22193671/" },
      { text: "Bjureberg J, Dahlin M, Carlborg A, et al. Columbia-Suicide Severity Rating Scale Screen Version: initial screening for suicide risk in a psychiatric emergency department. Psychol Med. 2022;52(16):3904-3912.", url: "https://pubmed.ncbi.nlm.nih.gov/33766155/" },
    ],
  },
  // ------------------------------------------------------------ CAM-ICU
  {
    slug: "cam-icu",
    name: "CAM-ICU Delirium Assessment",
    description: "Stepwise check for delirium in critically ill patients, including those on a ventilator.",
    category: "critical-care",
    alsoIn: ["psychiatry", "neurology", "medicine"],
    keywords: ["cam-icu", "confusion assessment method", "delirium", "icu", "rass", "inattention"],
    kind: "criteria",
    fields: [
      heading("Level of consciousness"),
      yes("rass_3", "Responsive enough: RASS of -3 or higher", 1, { initial: undefined, hint: "Or another scale shows enough responsiveness." }),
      heading("Feature 1: acute onset or fluctuating course", { when: (v) => v.rass_3 === 1 }),
      yes("baseline_status", "Mental state differs from before admission", 1, { initial: undefined, when: (v) => v.rass_3 === 1 }),
      yes("mental_status", "Alertness or sedation level fluctuated in the last 24 hours", 1, { initial: undefined, when: (v) => v.rass_3 === 1 }),
      heading("Feature 2: inattention", { when: (v) => v.rass_3 === 1 && (v.baseline_status === 1 || v.mental_status === 1) }),
      yes("attention_test", "More than 2 errors on the letter attention test", 1, {
        initial: undefined,
        hint: "Use the official CAM-ICU worksheet for the letter list. The patient squeezes on each target letter; an error is a miss or a squeeze on another letter.",
        when: (v) => v.rass_3 === 1 && (v.baseline_status === 1 || v.mental_status === 1),
      }),
      heading("Feature 3: altered level of consciousness", { when: (v) => v.attention_test === 1 }),
      yes("rass_score", "RASS is not 0 (not alert and calm)", 1, { initial: undefined, when: (v) => v.attention_test === 1 }),
      heading("Feature 4: disorganised thinking", { when: (v) => v.attention_test === 1 }),
      yes("error_questions", "More than 1 error on the questions and command", 1, {
        initial: undefined,
        hint: "Four yes/no questions plus a two-part finger command, as set out in the official worksheet.",
        when: (v) => v.attention_test === 1,
      }),
    ],
    compute: ({ rass_3, baseline_status, mental_status, attention_test, rass_score, error_questions }) => {
      if (rass_3 !== 1) return { value: "Not assessable", tone: "info", verdict: "Too deeply sedated to assess", detail: "Reassess when the patient responds to voice (RASS -3 or higher)." };
      if (baseline_status !== 1 && mental_status !== 1) return { value: "Negative", tone: "ok", verdict: "No delirium by CAM-ICU", detail: "Feature 1 (acute change or fluctuation) is absent. Repeat daily." };
      if (attention_test !== 1) return { value: "Negative", tone: "ok", verdict: "No delirium by CAM-ICU", detail: "Feature 2 (inattention) is absent. Repeat daily." };
      return rass_score === 1 || error_questions === 1
        ? { value: "Positive", tone: "alarm", verdict: "Delirium is present", detail: "Look for and treat the cause. Keep assessing daily to follow resolution." }
        : { value: "Negative", tone: "ok", verdict: "No delirium by CAM-ICU", detail: "Features 3 and 4 are both absent. Repeat daily." };
    },
    guide: {
      use: "Use it daily on ICU patients, including those who are ventilated, who respond at least to voice.",
      method: ["Step 0: RASS of -3 or higher, otherwise stop.", "Feature 1: acute change from baseline or fluctuation over 24 hours.", "Feature 2: more than 2 errors on the letter attention test.", "Positive when features 1 and 2 are present, plus either feature 3 (RASS not 0) or feature 4 (more than 1 error on the questions and command)."],
      cautions: ["Test items are not reproduced here. Use the official CAM-ICU worksheet.", "A baseline is hard to judge when the pre-admission state is unknown. Use a new baseline after a new neurological event.", "Deep sedation makes the test unreliable."],
    },
    references: [
      { text: "Ely EW, Margolin R, Francis J, et al. Evaluation of delirium in critically ill patients: validation of the Confusion Assessment Method for the ICU (CAM-ICU). Crit Care Med. 2001;29(7):1370-1379.", url: "https://pubmed.ncbi.nlm.nih.gov/11445689/" },
      { text: "Inouye SK, van Dyck CH, Alessi CA, et al. Clarifying confusion: the Confusion Assessment Method. Ann Intern Med. 1990;113(12):941-948.", url: "https://pubmed.ncbi.nlm.nih.gov/2240918/" },
    ],
  },
  // ------------------------------------------------------------ CAPD
  {
    slug: "capd-pediatric-delirium",
    name: "Cornell Assessment of Pediatric Delirium (CAPD)",
    description: "Observer-rated delirium screen for critically ill children from newborn to 2 years and older, with age anchors.",
    category: "pediatrics",
    alsoIn: ["psychiatry", "critical-care", "neurology"],
    keywords: ["capd", "pediatric delirium", "paediatric delirium", "picu", "children", "screening"],
    kind: "questionnaire",
    fields: [
      pick("age", "Developmental age anchor", CAPD_AGES, { hint: "Choose the closest. It decides which descriptions apply." }),
      ...CAPD_FIELDS,
    ],
    compute: (values) =>
      banded(sum(values, CAPD_ITEM_IDS), [
        { upTo: 8, tone: "ok", verdict: "Delirium screen negative", detail: "Continue usual care and monitoring." },
        { upTo: Infinity, tone: "alarm", verdict: "Delirium screen positive", detail: "Look for and treat the cause. Involve parents and child life services, and consider psychiatry input." },
      ]),
    guide: {
      use: "Use it once per nursing shift for children in intensive care, aged 0 to 21 years, including those with developmental delay.",
      method: ["Rate eight behaviours over the shift using the descriptions for the child's developmental age.", "The first four score 0 for always up to 4 for never. The last four score 0 for never up to 4 for always.", "Add them. 9 or more is a positive screen."],
      cautions: [SHORTENED, "Do not use it when the child is deeply sedated (RASS -4 or lower).", "Children may be quiet and underactive rather than agitated, and still be delirious."],
    },
    references: [
      { text: "Traube C, Silver G, Kearney J, et al. Cornell Assessment of Pediatric Delirium: a valid, rapid, observational tool for screening delirium in the PICU. Crit Care Med. 2014;42(3):656-663.", url: "https://pubmed.ncbi.nlm.nih.gov/24145848/" },
      { text: "Silver G, Kearney J, Traube C, Hertzig M. Delirium screening anchored in child development: the Cornell Assessment for Pediatric Delirium. Palliat Support Care. 2015;13(4):1005-1011.", url: "https://pubmed.ncbi.nlm.nih.gov/25127028/" },
    ],
  },
  // ------------------------------------------------------------ DSM-5 bipolar
  {
    slug: "dsm5-bipolar-disorder",
    name: "DSM-5 Criteria for Bipolar I and II Disorder",
    description: "Works through manic, hypomanic and depressive episode criteria to see whether bipolar I or II criteria are met.",
    category: "psychiatry",
    alsoIn: ["medicine", "pharmacology"],
    keywords: ["bipolar", "dsm-5", "mania", "hypomania", "major depressive episode", "mood disorder"],
    kind: "criteria",
    fields: [
      heading("Manic episode symptoms", { hint: "During a period of raised mood and energy, 3 or more must be present and clearly different from usual (4 if the mood is only irritable)." }),
      ...elevatedSymptoms("manicsymptom"),
      yes("manic_irritable_only", "Mood is only irritable, not elevated", 1, { initial: undefined, when: (v) => count(v, MANIC_SYMPTOMS) === 3, hint: "Asked only when exactly 3 symptoms are present." }),
      heading("Manic episode: other required criteria"),
      yes("manic1", "Distinct mood and energy disturbance lasting a week", 1, { hint: "Abnormally and persistently elevated, expansive or irritable mood with raised activity or energy, most of the day nearly every day. Any duration if admitted." }),
      yes("manic2", "Severe enough to impair function, need admission, or include psychosis", 1),
      yes("manic3", "Not due to a substance or medical condition", 1),
      heading("Hypomanic episode symptoms", { hint: "Same list: 3 or more (4 if only irritable)." }),
      ...elevatedSymptoms("hypomanicsymptom"),
      yes("hypomanic_irritable_only", "Mood is only irritable, not elevated", 1, { initial: undefined, when: (v) => count(v, HYPOMANIC_SYMPTOMS) === 3, hint: "Asked only when exactly 3 symptoms are present." }),
      heading("Hypomanic episode: other required criteria"),
      yes("hypomanic1", "Distinct mood and energy disturbance lasting 4 days", 1, { hint: "Four or more consecutive days, most of the day nearly every day." }),
      yes("hypomanic2", "Clear change in functioning, unlike the person when well", 1),
      yes("hypomanic3", "Change is observable by others", 1),
      yes("hypomanic4", "Not severe enough for marked impairment or admission", 1, { hint: "If psychosis is present the episode counts as manic." }),
      yes("hypomanic5", "Not due to a substance or medical condition", 1),
      heading("Major depressive episode symptoms", { hint: TWO_WEEKS + ". Five or more, including depressed mood or loss of interest." }),
      ...DEPRESSIVE_FIELDS(),
      heading("Major depressive episode: other required criteria"),
      yes("two", "Significant distress or impairment", 1, { optional: true }),
      yes("three", "Not due to a substance or medical condition", 1, { optional: true }),
      heading("Exclusion"),
      yes("not_psychotic", "Not better explained by a psychotic disorder", 1, { hint: "Schizoaffective disorder, schizophrenia, schizophreniform disorder, delusional disorder or another psychotic disorder." }),
    ],
    compute: (values) => {
      const manicThreshold = values.manic_irritable_only === 1 ? 4 : 3;
      const hypomanicThreshold = values.hypomanic_irritable_only === 1 ? 4 : 3;
      const manic = allYes(values, ["manic1", "manic2", "manic3"]) && count(values, MANIC_SYMPTOMS) >= manicThreshold;
      const hypomanic = allYes(values, ["hypomanic1", "hypomanic2", "hypomanic3", "hypomanic4", "hypomanic5"]) && count(values, HYPOMANIC_SYMPTOMS) >= hypomanicThreshold;
      const depressive = hasDepressiveEpisode(values);
      const rows: [string, string][] = [["Manic episode", yn(manic)], ["Hypomanic episode", yn(hypomanic)], ["Major depressive episode", yn(depressive)]];
      const excluded = values.not_psychotic !== 1;
      if (excluded && (manic || (hypomanic && depressive))) return notMet("Episodes may be better explained by a psychotic disorder", rows, "Bipolar criteria require that this is excluded.");
      if (manic) return met("Bipolar I", "Criteria for bipolar I disorder are met", rows);
      if (hypomanic && depressive) return met("Bipolar II", "Criteria for bipolar II disorder are met", rows, "There has been no manic episode.");
      return notMet("Criteria for bipolar I or II disorder are not met", rows, "Answer the manic section for any past episode as well, not only the current one.");
    },
    guide: {
      use: "Use it when assessing suspected bipolar disorder, at first evaluation or when the diagnosis is being reconsidered.",
      method: ["Manic episode: one week (or admission), 3 or more symptoms (4 if irritable only), marked impairment, admission or psychosis, and no substance or medical cause.", "Hypomanic episode: 4 days, same symptom count, a visible change in function that is not severe, and no substance or medical cause.", "Bipolar I: one manic episode. Bipolar II: a hypomanic and a major depressive episode and never a manic one.", "Both need the episodes not to be better explained by a psychotic disorder."],
      cautions: ["Criteria are summarised in our own words. The DSM-5 text is the reference for diagnosis.", "The extra DSM-5 requirement in bipolar II, that depression or frequent mood swings cause distress or impairment, is covered here by the depressive episode impairment question.", "A diagnosis needs a clinical interview and collateral history, and a specialist for complex cases."],
    },
    references: [{ text: "American Psychiatric Association. Diagnostic and Statistical Manual of Mental Disorders, 5th ed. Arlington, VA: American Psychiatric Publishing; 2013." }],
  },
  // ------------------------------------------------------------ DSM-5 MDD
  {
    slug: "dsm5-major-depressive-disorder",
    name: "DSM-5 Criteria for Major Depressive Disorder",
    description: "Checks the DSM-5 criteria for a major depressive episode and major depressive disorder.",
    category: "psychiatry",
    alsoIn: ["medicine", "pharmacology", "community-medicine"],
    keywords: ["major depression", "mdd", "dsm-5", "depressive episode", "depression diagnosis"],
    kind: "criteria",
    fields: [
      heading("Depressive symptoms", { hint: TWO_WEEKS + ". Five or more, including depressed mood or loss of interest. Leave out symptoms clearly due to another medical condition." }),
      ...DEPRESSIVE_FIELDS(),
      heading("Other required criteria"),
      yes("two", "Significant distress or impairment", 1, { optional: true }),
      yes("three", "Not due to a substance or medical condition", 1, { optional: true }),
      yes("four", "Not better explained by a psychotic disorder", 1, { optional: true, hint: "Schizoaffective disorder, schizophrenia, schizophreniform disorder, delusional disorder or another psychotic disorder." }),
      yes("five", "No history of mania or hypomania", 1, { optional: true, hint: "This does not apply if all such episodes were caused by a substance or another medical condition." }),
    ],
    compute: (values) => {
      const symptoms = count(values, DEPRESSIVE_SYMPTOMS);
      const core = values.mood === 1 || values.loss === 1;
      const rows: [string, string][] = [["Symptoms present", `${symptoms} of 9`], ["Mood or interest symptom present", yn(core)]];
      const complete = symptoms >= 5 && core && allYes(values, ["two", "three", "four", "five"]);
      return complete
        ? met("Met", "Criteria for major depressive disorder are met", rows, "Plan treatment (psychotherapy, medication or both) and discuss a safety plan, especially if there is suicidal thinking.")
        : notMet("Criteria for major depressive disorder are not met", rows);
    },
    guide: {
      use: "Use it to check a diagnosis of major depressive disorder after a clinical interview.",
      method: ["At least 5 of 9 symptoms in the same 2 weeks, including low mood or loss of interest.", "Distress or impairment must be present.", "Not caused by a substance or medical condition, not better explained by a psychotic disorder, and no history of mania or hypomania."],
      cautions: ["Criteria are summarised in our own words. The DSM-5 text is the reference for diagnosis.", "Grief, adjustment disorder and bipolar depression need separate thought.", "Always ask about suicidal thinking."],
    },
    references: [{ text: "American Psychiatric Association. Diagnostic and Statistical Manual of Mental Disorders, 5th ed. Arlington, VA: American Psychiatric Publishing; 2013." }],
  },
  // ------------------------------------------------------------ DSM-5 PTSD
  {
    slug: "dsm5-ptsd",
    name: "DSM-5 Criteria for PTSD",
    description: "Checks the DSM-5 criteria for post-traumatic stress disorder in adults, adolescents and children over 6.",
    category: "psychiatry",
    alsoIn: ["medicine", "forensic-medicine", "community-medicine"],
    keywords: ["ptsd", "posttraumatic stress disorder", "post-traumatic stress", "dsm-5", "trauma", "flashbacks"],
    kind: "criteria",
    fields: [
      heading("Exposure", { hint: "Real or threatened death, serious injury or sexual assault, met in one or more of the following ways." }),
      yes("exp1", "Experienced it directly"),
      yes("exp2", "Saw it happen to others in person"),
      yes("exp3", "Learned it happened to a close relative or friend", 1, { hint: "If death, it must have been violent or accidental." }),
      yes("exp4", "Repeated or extreme exposure to distressing details", 1, { hint: "For example first responders. Media exposure counts only if work-related." }),
      heading("Intrusion", { hint: "One or more, starting after the event." }),
      yes("int1", "Unwanted distressing memories", 1, { hint: "Children may show repetitive play." }),
      yes("int2", "Distressing dreams about the event", 1, { hint: "Children may have frightening dreams without clear content." }),
      yes("int3", "Flashbacks or other dissociative reactions", 1, { hint: "Feeling or acting as if it is happening again." }),
      yes("int4", "Intense or prolonged distress at reminders"),
      yes("int5", "Marked physical reactions to reminders"),
      heading("Avoidance", { hint: "One or more, starting after the event." }),
      yes("av1", "Avoids memories, thoughts or feelings about it"),
      yes("av2", "Avoids external reminders", 1, { hint: "People, places, conversations, activities, objects, situations." }),
      heading("Negative changes in thinking and mood", { hint: "Two or more, starting or worsening after the event." }),
      yes("mo1", "Cannot recall an important part of the event", 1, { hint: "Because of dissociative amnesia, not head injury, alcohol or drugs." }),
      yes("mo2", "Persistent, exaggerated negative beliefs", 1, { hint: "About oneself, others or the world." }),
      yes("mo3", "Distorted blame of self or others for the event"),
      yes("mo4", "Persistent negative emotions", 1, { hint: "Fear, horror, anger, guilt or shame." }),
      yes("mo5", "Much less interest in important activities"),
      yes("mo6", "Feeling detached or estranged from others"),
      yes("mo7", "Unable to feel positive emotions"),
      heading("Arousal and reactivity", { hint: "Two or more, starting or worsening after the event." }),
      yes("alt1", "Irritability or angry outbursts", 1, { hint: "Little or no provocation." }),
      yes("alt2", "Reckless or self-destructive behaviour"),
      yes("alt3", "Hypervigilance"),
      yes("alt4", "Exaggerated startle response"),
      yes("alt5", "Problems concentrating"),
      yes("alt6", "Sleep disturbance"),
      heading("Other required criteria"),
      yes("req1", "Lasts more than 1 month"),
      yes("req2", "Significant distress or impairment"),
      yes("req3", "Not due to a substance or medical condition"),
    ],
    compute: (values) => {
      const exposure = count(values, ["exp1", "exp2", "exp3", "exp4"]) >= 1;
      const intrusion = count(values, ["int1", "int2", "int3", "int4", "int5"]);
      const avoidance = count(values, ["av1", "av2"]);
      const mood = count(values, ["mo1", "mo2", "mo3", "mo4", "mo5", "mo6", "mo7"]);
      const reactivity = count(values, ["alt1", "alt2", "alt3", "alt4", "alt5", "alt6"]);
      const rest = allYes(values, ["req1", "req2", "req3"]);
      const rows: [string, string][] = [
        ["Exposure (1 needed)", yn(exposure)],
        ["Intrusion (1 needed)", `${intrusion}`],
        ["Avoidance (1 needed)", `${avoidance}`],
        ["Mood and thinking (2 needed)", `${mood}`],
        ["Arousal (2 needed)", `${reactivity}`],
        ["Duration, impairment, exclusions", yn(rest)],
      ];
      return exposure && intrusion >= 1 && avoidance >= 1 && mood >= 2 && reactivity >= 2 && rest
        ? met("Met", "Criteria for PTSD are met", rows, "Treatment usually combines trauma-focused psychotherapy, and an SSRI may be added.")
        : notMet("Criteria for PTSD are not met", rows);
    },
    guide: {
      use: "Use it after a clinical interview to check whether PTSD criteria are met in people older than 6 years.",
      method: ["Exposure: 1 or more. Intrusion: 1 or more. Avoidance: 1 or more.", "Negative mood and thinking: 2 or more. Arousal and reactivity: 2 or more.", "Symptoms last over a month, cause distress or impairment, and are not due to a substance or medical condition."],
      cautions: ["Criteria are summarised in our own words. The DSM-5 text is the reference for diagnosis.", "Children aged 6 or under use separate criteria.", "Symptoms before 1 month may meet criteria for acute stress disorder instead."],
    },
    references: [{ text: "American Psychiatric Association. Diagnostic and Statistical Manual of Mental Disorders, 5th ed. Arlington, VA: American Psychiatric Publishing; 2013." }],
  },
  // ------------------------------------------------------------ DSM-5 BED
  {
    slug: "dsm5-binge-eating-disorder",
    name: "DSM-5 Criteria for Binge Eating Disorder",
    description: "Checks the DSM-5 criteria for binge eating disorder and grades severity by episodes per week.",
    category: "psychiatry",
    alsoIn: ["gastroenterology", "medicine"],
    keywords: ["binge eating disorder", "bed", "dsm-5", "eating disorder", "binge"],
    kind: "criteria",
    fields: [
      heading("Recurrent binge episodes", { hint: "Each episode has both features." }),
      yes("a", "Eats an amount clearly larger than most would, in a set period", 1, { hint: "For example within any 2 hours." }),
      yes("b", "Feels unable to stop or control the eating"),
      heading("Associated features", { hint: "Three or more." }),
      yes("c", "Eating much faster than usual"),
      yes("d", "Eating until uncomfortably full"),
      yes("e", "Eating a lot when not physically hungry"),
      yes("f", "Eating alone out of embarrassment"),
      yes("g", "Disgust, depression or guilt afterwards"),
      heading("Other required criteria"),
      yes("h", "Marked distress about the binge eating"),
      yes("i", "Weekly or more, averaged over 3 months"),
      yes("j", "No regular compensatory behaviour, and not only during bulimia or anorexia nervosa", 1, { hint: "Compensatory behaviour means purging, fasting or excess exercise." }),
      pick("episodes", "Binge episodes per week", [["1 to 3", 1], ["4 to 7", 2], ["8 to 13", 3], ["14 or more", 4]], { optional: true, hint: "Only used to grade severity." }),
    ],
    compute: ({ a, b, c, d, e, f, g, h, i, j, episodes }) => {
      const features = count({ c, d, e, f, g }, ["c", "d", "e", "f", "g"]);
      const rows: [string, string][] = [["Associated features", `${features} of 5 (3 needed)`]];
      if (!(a === 1 && b === 1 && features >= 3 && h === 1 && i === 1 && j === 1)) return notMet("Criteria for binge eating disorder are not met", rows);
      const severity = [undefined, "Mild", "Moderate", "Severe", "Extreme"][episodes ?? 0];
      if (severity) rows.push(["Severity", severity]);
      return met("Met", "Criteria for binge eating disorder are met", rows, severity ? undefined : "Add the weekly episode count to grade severity.");
    },
    guide: {
      use: "Use it after a clinical interview when binge eating is a concern.",
      method: ["Binge episodes with both an unusually large amount and loss of control.", "Three or more of five associated features.", "Marked distress, at least weekly for 3 months, and no regular compensatory behaviour.", "Severity by episodes a week: 1 to 3 mild, 4 to 7 moderate, 8 to 13 severe, 14 or more extreme."],
      cautions: ["Criteria are summarised in our own words. The DSM-5 text is the reference for diagnosis.", "Look for depression, anxiety and obesity-related illness that often come with it."],
    },
    references: [{ text: "American Psychiatric Association. Diagnostic and Statistical Manual of Mental Disorders, 5th ed. Arlington, VA: American Psychiatric Publishing; 2013." }],
  },
  // ------------------------------------------------------------ EPDS
  {
    slug: "epds-postnatal-depression",
    name: "Edinburgh Postnatal Depression Scale (EPDS)",
    description: "Ten-item self-report screen for depression in the weeks after childbirth, scored 0 to 30.",
    category: "psychiatry",
    alsoIn: ["obstetrics", "community-medicine", "medicine"],
    keywords: ["epds", "edinburgh", "postnatal depression", "postpartum depression", "perinatal", "screening"],
    kind: "questionnaire",
    fields: [
      heading("In the past 7 days"),
      epdsItem("q1", "Able to laugh and see the funny side", ["As much as ever", "A little less", "Clearly less", "Not at all"]),
      epdsItem("q2", "Looked forward with enjoyment", ["As much as ever", "A bit less", "Clearly less", "Hardly at all"]),
      epdsItem("q3", "Blamed myself unnecessarily", ["Never", "Not often", "Sometimes", "Most of the time"]),
      epdsItem("q4", "Anxious or worried for no reason", ["Not at all", "Hardly ever", "Sometimes", "Very often"]),
      epdsItem("q5", "Scared or panicky for no reason", ["Not at all", "Not much", "Sometimes", "Quite a lot"]),
      epdsItem("q6", "Things getting on top of me", ["Coping as well as ever", "Coping fairly well", "Sometimes not coping", "Mostly not coping at all"]),
      epdsItem("q7", "Unhappy, with poor sleep", ["Not at all", "Not often", "Sometimes", "Most of the time"]),
      epdsItem("q8", "Sad or miserable", ["Not at all", "Not often", "Quite often", "Most of the time"]),
      epdsItem("q9", "Crying from unhappiness", ["Never", "Only now and then", "Quite often", "Most of the time"]),
      epdsItem("q10", "Thoughts of harming myself", ["Never", "Hardly ever", "Sometimes", "Quite often"]),
    ],
    compute: (values) => {
      const score = sum(values);
      const base = banded(score, EPDS_BANDS);
      if (values.q10 === 0) return base;
      return {
        ...base,
        detail: `${base.detail ?? ""} The self-harm item was not "never": ask about safety today, whatever the total.`.trim(),
        rows: [["Self-harm item", `Scored ${values.q10} of 3`]],
      };
    },
    guide: {
      use: "Use it for women within about 12 months of delivery, usually at the 2 to 12 week visits, with a clinician following up any positive result.",
      method: ["Each of 10 items scores 0 to 3 according to the answer chosen.", "Add them for a total of 0 to 30.", "10 or more is a positive screen. 13 or more suggests probable depression."],
      cautions: [SHORTENED, "It screens and does not diagnose. It does not detect bipolar disorder or postpartum psychosis.", "Cut-offs differ between services and languages."],
    },
    references: [
      { text: "Cox JL, Holden JM, Sagovsky R. Detection of postnatal depression: development of the 10-item Edinburgh Postnatal Depression Scale. Br J Psychiatry. 1987;150:782-786.", url: "https://pubmed.ncbi.nlm.nih.gov/3651732/" },
      { text: "Cox JL, Chapman G, Murray D, Jones P. Validation of the Edinburgh Postnatal Depression Scale (EPDS) in non-postnatal women. J Affect Disord. 1996;39(3):185-189.", url: "https://pubmed.ncbi.nlm.nih.gov/8856422/" },
    ],
  },
  // ------------------------------------------------------------ GAD-7
  {
    slug: "gad-7",
    name: "GAD-7 Anxiety Severity Scale",
    description: "Seven-item questionnaire that rates anxiety severity from 0 to 21 over the past 2 weeks.",
    category: "psychiatry",
    alsoIn: ["medicine", "community-medicine", "pharmacology"],
    keywords: ["gad-7", "gad7", "generalized anxiety disorder", "generalised anxiety", "anxiety screening", "phq"],
    kind: "questionnaire",
    fields: [
      heading("Over the past 2 weeks, how often bothered by"),
      pick("nervous", "Nervous or on edge", FREQ_2WEEKS, { initial: 0 }),
      pick("control_worrying", "Cannot stop worrying", FREQ_2WEEKS, { initial: 0 }),
      pick("worrying", "Worrying about many things", FREQ_2WEEKS, { initial: 0 }),
      pick("trouble_relaxing", "Trouble relaxing", FREQ_2WEEKS, { initial: 0 }),
      pick("restless", "Too restless to sit still", FREQ_2WEEKS, { initial: 0 }),
      pick("irritable", "Easily annoyed or irritable", FREQ_2WEEKS, { initial: 0 }),
      pick("afraid", "Afraid something awful may happen", FREQ_2WEEKS, { initial: 0 }),
      pick("problems_difficult", "Difficulty these problems cause in daily life", [["Not difficult", 0], ["Somewhat difficult", 1], ["Very difficult", 2], ["Extremely difficult", 3]], {
        optional: true,
        hint: "Not part of the score, but a useful measure of impairment.",
        when: (v) => GAD_IDS.reduce((total, id) => total + (v[id] ?? 0), 0) > 0,
      }),
    ],
    compute: (values) => {
      const rows: [string, string][] = [];
      if (values.problems_difficult !== undefined) rows.push(["Functional difficulty (0 to 3, not scored)", `${values.problems_difficult}`]);
      return banded(sum(values, GAD_IDS), GAD_BANDS, { rows });
    },
    guide: {
      use: "Use it in primary care and mental health settings to screen for anxiety disorders and to follow severity over time.",
      method: ["Each of 7 items scores 0 (not at all) to 3 (nearly every day).", "Add them for 0 to 21: 0 to 4 minimal, 5 to 9 mild, 10 to 14 moderate, 15 to 21 severe.", "The difficulty question is not scored."],
      cautions: [SHORTENED, "A score of 10 or more has about 89% sensitivity and 82% specificity for generalised anxiety disorder, so it is a prompt for assessment, not a diagnosis.", "It is meant to be used within a clinical assessment, not on its own."],
    },
    references: [
      { text: "Spitzer RL, Kroenke K, Williams JBW, Lowe B. A brief measure for assessing generalized anxiety disorder: the GAD-7. Arch Intern Med. 2006;166(10):1092-1097.", url: "https://pubmed.ncbi.nlm.nih.gov/16717171/" },
      { text: "Ruiz MA, Zamorano E, Garcia-Campayo J, et al. Validity of the GAD-7 scale as an outcome measure of disability in patients with generalized anxiety disorders in primary care. J Affect Disord. 2011;128(3):277-286.", url: "https://pubmed.ncbi.nlm.nih.gov/20692043/" },
    ],
  },
  // ------------------------------------------------------------ GDS-15
  {
    slug: "gds-15",
    name: "Geriatric Depression Scale, 15 items (GDS-15)",
    description: "Yes or no screen for depression in people aged 65 and over, scored 0 to 15.",
    category: "psychiatry",
    alsoIn: ["medicine", "neurology", "community-medicine"],
    keywords: ["gds-15", "gds", "geriatric depression scale", "late-life depression", "older adults", "screening"],
    kind: "questionnaire",
    fields: [
      heading("Over the past week"),
      gdsItem("q1", "Satisfied with life", false),
      gdsItem("q2", "Dropped activities and interests", true),
      gdsItem("q3", "Life feels empty", true),
      gdsItem("q4", "Often bored", true),
      gdsItem("q5", "In good spirits", false),
      gdsItem("q6", "Afraid something bad will happen", true),
      gdsItem("q7", "Feels happy most of the time", false),
      gdsItem("q8", "Often feels helpless", true),
      gdsItem("q9", "Prefers staying in", true),
      gdsItem("q10", "More memory problems than most", true),
      gdsItem("q11", "Glad to be alive now", false),
      gdsItem("q12", "Feels worthless", true),
      gdsItem("q13", "Full of energy", false),
      gdsItem("q14", "Situation feels hopeless", true),
      gdsItem("q15", "Others seem better off", true),
    ],
    bands: GDS_BANDS,
    guide: {
      use: "Use it to screen older adults for depression in clinic, ward or long-term care, by self-report or interview.",
      method: ["Each item scores 1 for the depressive answer and 0 otherwise. Questions 1, 5, 7, 11 and 13 score on No. The rest score on Yes.", "Add them for 0 to 15. 5 or more is a positive screen."],
      cautions: [SHORTENED, "The cut-off of 5 is the best supported. Severity bands differ between studies.", "Accuracy falls with significant cognitive impairment (many studies required a mini-mental score above 10 to 15).", "It does not diagnose depression."],
    },
    references: [
      { text: "Yesavage JA, Brink TL, Rose TL, et al. Development and validation of a geriatric depression screening scale: a preliminary report. J Psychiatr Res. 1982;17(1):37-49.", url: "https://pubmed.ncbi.nlm.nih.gov/7183759/" },
      { text: "Almeida OP, Almeida SA. Short versions of the geriatric depression scale: a study of their validity for the diagnosis of a major depressive episode according to ICD-10 and DSM-IV. Int J Geriatr Psychiatry. 1999;14(10):858-865.", url: "https://pubmed.ncbi.nlm.nih.gov/10521885/" },
    ],
  },
  // ------------------------------------------------------------ HAM-A
  {
    slug: "hamilton-anxiety-scale",
    name: "Hamilton Anxiety Rating Scale (HAM-A)",
    description: "Clinician-rated 14-item scale of anxiety severity, scored 0 to 56, for baseline and follow-up.",
    category: "psychiatry",
    alsoIn: ["medicine", "pharmacology"],
    keywords: ["ham-a", "hama", "hamilton anxiety", "anxiety rating", "clinician rated", "treatment response"],
    kind: "questionnaire",
    fields: [
      hamaItem("mood", "Anxious mood", "Worry, expecting the worst, fearful anticipation, irritability."),
      hamaItem("tension", "Tension", "Feeling tense, tiring easily, startling, tearfulness, trembling, restlessness, unable to relax."),
      hamaItem("fears", "Fears", "Of the dark, strangers, being alone, animals, traffic, crowds."),
      hamaItem("insomnia", "Insomnia", "Trouble falling asleep, broken or unrefreshing sleep, tiredness on waking, nightmares, night terrors."),
      hamaItem("intellectual", "Concentration and memory", "Difficulty concentrating, poor memory."),
      hamaItem("depressed_mood", "Depressed mood", "Loss of interest, no pleasure in hobbies, early waking, mood worse at one time of day."),
      hamaItem("somatic_muscular", "Muscular symptoms", "Aches, twitching, stiffness, jerks, teeth grinding, shaky voice, raised muscle tone."),
      hamaItem("somatic_sensory", "Sensory symptoms", "Tinnitus, blurred vision, hot and cold flushes, weakness, pricking sensations."),
      hamaItem("cardiovascular", "Cardiovascular symptoms", "Fast heartbeat, palpitations, chest pain, throbbing vessels, faint feelings, missed beats."),
      hamaItem("respiratory", "Respiratory symptoms", "Chest pressure or tightness, choking feelings, sighing, breathlessness."),
      hamaItem("gastrointestinal", "Gastrointestinal symptoms", "Trouble swallowing, wind, abdominal pain, burning, fullness, nausea, vomiting, loose or hard stools, weight loss."),
      hamaItem("genitourinary", "Genitourinary symptoms", "Frequent or urgent urination, missed or heavy periods, loss of libido, sexual dysfunction."),
      hamaItem("autonomic", "Autonomic symptoms", "Dry mouth, flushing, pallor, sweating, dizziness, tension headache, hair standing on end."),
      hamaItem("behavior", "Behaviour at interview", "Fidgeting, pacing, hand tremor, furrowed brow, strained face, sighing or fast breathing, pallor, swallowing."),
    ],
    bands: [
      { upTo: 17, tone: "ok", verdict: "Mild anxiety severity" },
      { upTo: 24, tone: "caution", verdict: "Mild to moderate anxiety severity" },
      { upTo: 30, tone: "elevated", verdict: "Moderate to severe anxiety severity" },
      { upTo: Infinity, tone: "alarm", verdict: "Severe anxiety" },
    ],
    guide: {
      use: "Use it at a new assessment and to follow anxiety over time or during treatment.",
      method: ["Rate 14 items from 0 (not present) to 4 (very severe).", "Add them for 0 to 56: up to 17 mild, 18 to 24 mild to moderate, 25 to 30 moderate to severe, over 30 severe."],
      cautions: ["Item descriptions are shortened here. Rate against the full original descriptions.", "It rates severity and does not diagnose an anxiety disorder.", "Somatic items overlap with medical illness and drug effects."],
    },
    references: [
      { text: "Hamilton M. The assessment of anxiety states by rating. Br J Med Psychol. 1959;32(1):50-55.", url: "https://pubmed.ncbi.nlm.nih.gov/13638508/" },
      { text: "Maier W, Buller R, Philipp M, Heuser I. The Hamilton Anxiety Scale: reliability, validity and sensitivity to change in anxiety and depressive disorders. J Affect Disord. 1988;14(1):61-68.", url: "https://pubmed.ncbi.nlm.nih.gov/2963053/" },
    ],
  },
];

export default calcs;
