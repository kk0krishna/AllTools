/** Stroke, brain haemorrhage on CT and head injury rules, febrile neutropenia (CISNE). */
import { banded, heading, num, pick, round, sum, yes } from "../kit";
import type { Calc, Values } from "../types";

const anyYes = (values: Values, ids: readonly string[]): boolean => ids.some((id) => values[id] === 1);
const countYes = (values: Values, ids: readonly string[]): number => ids.filter((id) => values[id] === 1).length;

const ASPECTS_REGIONS = ["C", "IC", "L", "I", "M1", "M2", "M3", "M4", "M5", "M6"] as const;

const ASCOD_GRADES: [label: string, value: number][] = [
  ["Work-up incomplete", 9],
  ["Potentially causal", 1],
  ["Causal link uncertain", 2],
  ["Disease present, causal link unlikely", 3],
  ["Not detected or ruled out", 0],
];
const ASCOD_GRADE_TEXT: Record<number, string> = {
  9: "Work-up incomplete",
  1: "Potentially causal",
  2: "Causal link uncertain",
  3: "Present, causal link unlikely",
  0: "Not detected",
};
const ASCOD_CATEGORIES = [
  ["a", "A", "Atherothrombosis"],
  ["s", "S", "Small-vessel disease"],
  ["c", "C", "Cardiac pathology"],
  ["o", "O", "Other cause"],
  ["d", "D", "Dissection"],
] as const;

const ASTRAL_ID_BY_YEARS = 5;

const CCHR_EXCLUSIONS = ["age", "blood", "seizure"] as const;
const CCHR_HIGH = ["glasgow_coma_score", "fracture", "basilar_fracture", "vomiting", "age_65"] as const;
const CCHR_MEDIUM = ["amnesia", "danger_mechanism"] as const;
const CCHR_OPEN = (v: Values): boolean => v.age === 0 && v.blood === 0 && v.seizure === 0;

const CATCH_HIGH = ["gcs", "susopen", "hx", "irrit"] as const;
const CATCH_MEDIUM = ["basal", "boggy", "moi"] as const;

const CHALICE_IDS = ["wit", "hx", "abn", "vomit", "nai", "seiz", "gcs", "sus", "sign", "pos", "pres", "road", "fall", "high"] as const;

const IVT_ELIGIBILITY = ["age_18", "diagnosis", "symptom_onset"] as const;
const IVT_ABSOLUTE: [id: string, label: string, hint?: string][] = [
  ["a", "CT shows extensive clear hypodensity", "Darker than the normal white matter on the other side, over the area that explains the symptoms"],
  ["b", "CT shows acute intracranial haemorrhage"],
  ["c", "Moderate or severe head injury in the last 14 days", "More than 30 minutes unconscious with GCS below 13, or bleeding, contusion or skull fracture on imaging"],
  ["d", "Brain or spine surgery in the last 14 days"],
  ["e", "Acute spinal cord injury in the last 3 months"],
  ["f", "Intra-axial brain tumour"],
  ["g", "Infective endocarditis"],
  ["h", "Severe coagulopathy", "INR above 1.7, aPTT above 40 s or PT above 15 s. Treatment may start before results if no clotting problem is suspected"],
  ["i", "Severe thrombocytopenia", "Platelets below 100,000/mm³"],
  ["j", "Aortic arch dissection"],
  ["k", "Amyloid-related imaging abnormalities (ARIA)", "Linked to amyloid-directed antibody treatment"],
];
const IVT_RELATIVE: [id: string, label: string, hint?: string][] = [
  ["l", "Existing disability or frailty", "Decide for each patient"],
  ["m", "DOAC taken within 48 hours", "Weigh the last dose, kidney function, stroke severity and access to thrombectomy and reversal agents"],
  ["n", "Ischaemic stroke in the last 3 months"],
  ["o", "Earlier intracranial haemorrhage"],
  ["p", "Major non-CNS trauma 14 days to 3 months ago", "Ask a surgeon"],
  ["q", "Major non-CNS surgery in the last 10 days", "Ask a surgeon"],
  ["r", "GI or GU bleeding in the last 21 days", "Ask a surgeon"],
  ["s", "Intracranial arterial dissection"],
  ["t", "Intracranial vascular malformation"],
  ["u", "STEMI in the last 3 months", "Discuss risk and benefit and call cardiology urgently"],
  ["v", "STEMI in the last few days", "Think of haemopericardium and call cardiology urgently"],
  ["w", "STEMI at the same time as the stroke", "A dose suited to brain ischaemia may be used, with urgent cardiology input"],
  ["x", "Acute pericarditis", "Seek specialist advice"],
  ["y", "Thrombus in the left atrium or left ventricle", "Seek specialist advice"],
  ["z", "Active systemic cancer", "Seek specialist advice"],
  ["aa", "Pregnancy or the postpartum period", "Seek specialist advice"],
  ["ab", "Dural puncture or procedure in the last 7 days", "Seek specialist advice"],
  ["ac", "Arterial puncture in the last 7 days", "Seek specialist advice, mainly for a site that cannot be compressed"],
  ["ad", "Moderate or severe head injury 14 days to 3 months ago", "Seek specialist advice"],
  ["ae", "Brain or spine surgery 14 days to 3 months ago", "Seek specialist advice"],
];
const ivtOpen = (v: Values): boolean => IVT_ELIGIBILITY.every((id) => v[id] === 1);
const ivtNames = (values: Values, list: typeof IVT_ABSOLUTE): string =>
  list.filter(([id]) => values[id] === 1).map(([, label]) => label).join("; ");

const calcs: Calc[] = [
  {
    slug: "2helps2b-score",
    name: "2HELPS2B Seizure Risk Score",
    description: "Seizure risk from the first hour of continuous EEG in acutely ill adults, with a suggested monitoring time.",
    category: "neurology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["2helps2b", "eeg", "cEEG", "seizure risk", "nonconvulsive seizure", "icu"],
    kind: "score",
    fields: [
      yes("birds", "Brief potentially ictal rhythmic discharges (BIRDs)", 2),
      yes("lpds", "Lateralised periodic discharges, lateralised rhythmic delta activity or bilateral independent periodic discharges"),
      yes("prior", "Earlier seizure"),
      yes("spor", "Sporadic epileptiform discharges"),
      yes("freq", "A periodic or rhythmic pattern faster than 2 Hz"),
      yes("plus", "Plus features", 1, { hint: "Extra fast, sharp or rhythmic activity riding on the pattern" }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Seizure risk under 5%", detail: "No extra monitoring is needed if no seizure has been seen and suspicion is low." },
      { upTo: 1, tone: "caution", verdict: "Seizure risk about 12%", detail: "Monitor for about 12 hours, then stop if nothing is seen and suspicion is low." },
      { upTo: 2, tone: "elevated", verdict: "Seizure risk about 27%", detail: "Monitor for at least 24 hours." },
      { upTo: 3, tone: "elevated", verdict: "Seizure risk about 50%", detail: "Monitor for at least 24 hours." },
      { upTo: 4, tone: "alarm", verdict: "Seizure risk about 73%", detail: "Monitor for at least 24 hours." },
      { upTo: 5, tone: "alarm", verdict: "Seizure risk about 88%", detail: "Monitor for at least 24 hours." },
      { upTo: Infinity, tone: "alarm", verdict: "Seizure risk over 95%", detail: "Monitor for at least 24 hours." },
    ],
    guide: {
      use: "Use it in hospitalised adults on continuous EEG for suspected non-convulsive seizures. It can be scored after the first hour of recording.",
      method: ["Add 2 points for BIRDs.", "Add 1 point for each of: LPDs, LRDA or BIPDs; earlier seizure; sporadic epileptiform discharges; frequency above 2 Hz; plus features.", "Read the seizure risk from the total (0 to 7)."],
      cautions: [
        "Scoring needs a reader who knows the ACNS critical care EEG terms.",
        "Not meant for EEG done for other reasons, such as ischaemia monitoring or prognosis after cardiac arrest.",
        "IV sedation can change the EEG, so keep it as low as is safe.",
      ],
    },
    references: [
      { text: "Struck AF, Ustun B, Ruiz AR, et al. JAMA Neurol. 2017;74(12):1419-1424.", url: "https://pubmed.ncbi.nlm.nih.gov/29052706/" },
      { text: "Struck AF, Tabaeizadeh M, Schmitt SE, et al. JAMA Neurol. 2020;77(4):500-507.", url: "https://pubmed.ncbi.nlm.nih.gov/31930362/" },
    ],
  },
  {
    slug: "abc-2-ich-volume",
    name: "ABC/2 Intracerebral Haemorrhage Volume",
    description: "Quick bedside estimate of haematoma volume in mL from the CT slice with the largest bleed.",
    category: "radiology",
    alsoIn: ["neurology", "critical-care", "anatomy"],
    keywords: ["abc/2", "ich volume", "haematoma volume", "hematoma", "intracerebral hemorrhage", "ct"],
    kind: "equation",
    fields: [
      pick("hemm_shape", "Shape of the bleed", [
        ["Round or oval", 2],
        ["Irregular, split or multinodular", 3],
      ]),
      num("bl_length", "Longest diameter (A)", "cm", 0.1, 15, { hint: "On the slice with the largest area of blood" }),
      num("bl_width", "Widest diameter at right angles to A (B)", "cm", 0.1, 15),
      num("slices", "Slices with blood, counted (C)", "none", 0.5, 100, {
        hint: "A slice with at least 75% of the largest area counts 1, with 25 to 75% counts 0.5, with under 25% counts 0",
      }),
      num("sl_thick", "CT slice thickness", "mm", 0.5, 20),
    ],
    compute: ({ hemm_shape, bl_length, bl_width, slices, sl_thick }) => {
      const depthCm = (slices * sl_thick) / 10;
      const volume = round((bl_length * bl_width * depthCm) / hemm_shape, 1);
      const rows: [string, string][] = [
        ["Depth (C)", `${round(depthCm, 2)} cm`],
        ["Divisor", hemm_shape === 2 ? "2 (ABC/2)" : "3 (ABC/3)"],
      ];
      return volume >= 30
        ? { value: volume, unit: "mL", tone: "elevated", verdict: "Large bleed, 30 mL or more", detail: "Volume at or above 30 mL is a poor-prognosis marker in the ICH score.", rows }
        : { value: volume, unit: "mL", tone: "info", verdict: "Estimated volume under 30 mL", detail: "Volume of 30 mL or more is the cut-off used in the ICH score.", rows };
    },
    guide: {
      use: "Use it to put a number on an intracerebral haemorrhage seen on CT when planimetry software is not at hand.",
      method: [
        "Pick the slice with the largest bleed and measure A (longest) and B (widest, at right angles) in cm.",
        "C = counted slices × slice thickness in cm.",
        "Volume = A × B × C ÷ 2 for a round or oval bleed, or ÷ 3 for an irregular one.",
      ],
      cautions: [
        "Slice thickness is usually in mm: the tool converts it to cm.",
        "The estimate tends to overshoot for irregular bleeds, which is why they use the divisor 3.",
        "Not for bleeds with blood in the ventricles or large subdural collections.",
      ],
    },
    references: [
      { text: "Kothari RU, Brott T, Broderick JP, et al. Stroke. 1996;27(8):1304-1305.", url: "https://pubmed.ncbi.nlm.nih.gov/8711791/" },
      { text: "Huttner HB, Steiner T, Hartmann M, et al. Stroke. 2006;37(2):404-408.", url: "https://pubmed.ncbi.nlm.nih.gov/16373654/" },
    ],
  },
  {
    slug: "aspects-score",
    name: "ASPECTS (Alberta Stroke Program Early CT Score)",
    description: "Scores early ischaemic change in the MCA territory on a plain CT head, from 10 (normal) down to 0.",
    category: "neurology",
    alsoIn: ["radiology", "critical-care", "medicine"],
    keywords: ["aspects", "stroke", "mca", "early ct changes", "ischemic stroke", "thrombectomy"],
    kind: "score",
    fields: [
      heading("Deep structures (3 points)"),
      yes("C", "Caudate: early ischaemic change", -1),
      yes("IC", "Internal capsule: early ischaemic change", -1),
      yes("L", "Lentiform nucleus: early ischaemic change", -1),
      heading("MCA cortex (7 points)"),
      yes("I", "Insular ribbon: early ischaemic change", -1),
      yes("M1", "M1, anterior MCA cortex: early ischaemic change", -1),
      yes("M2", "M2, MCA cortex lateral to the insula: early ischaemic change", -1),
      yes("M3", "M3, posterior MCA cortex: early ischaemic change", -1),
      yes("M4", "M4, anterior cortex just above M1: early ischaemic change", -1),
      yes("M5", "M5, lateral cortex just above M2: early ischaemic change", -1),
      yes("M6", "M6, posterior cortex just above M3: early ischaemic change", -1),
    ],
    compute: (values) => {
      const score = 10 + sum(values, ASPECTS_REGIONS);
      return banded(score, [
        { upTo: 7, tone: "alarm", verdict: "Extensive early ischaemic change", detail: "Scores of 7 or lower were linked to dependence or death at 3 months and to more symptomatic haemorrhage after thrombolysis." },
        { upTo: 9, tone: "caution", verdict: "Limited early ischaemic change", detail: "Scores of 8 or more give a better chance of an independent outcome." },
        { upTo: Infinity, tone: "ok", verdict: "No early ischaemic change seen", detail: "A normal CT scores 10. It does not exclude a stroke." },
      ]);
    },
    guide: {
      use: "Use it on the first CT of a suspected MCA stroke to size the early damage.",
      method: ["Start at 10.", "Subtract 1 for each of the 10 regions with early ischaemic change, such as low density or swelling.", "The change should show on at least two consecutive slices."],
      cautions: [
        "It does not reliably predict treatment response or haemorrhage on its own.",
        "It was studied mainly in patients treated or eligible for reperfusion.",
        "Reader agreement is moderate, so use the same window settings and viewing method each time.",
      ],
    },
    references: [
      { text: "Barber PA, Demchuk AM, Zhang J, Buchan AM. Lancet. 2000;355(9216):1670-1674.", url: "https://pubmed.ncbi.nlm.nih.gov/10905241/" },
      { text: "Pexman JH, Barber PA, Hill MD, et al. AJNR Am J Neuroradiol. 2001;22(8):1534-1542.", url: "https://pubmed.ncbi.nlm.nih.gov/11559501/" },
    ],
  },
  {
    slug: "ascod-stroke-phenotype",
    name: "ASCOD Phenotyping of Ischaemic Stroke",
    description: "Grades how likely each of five mechanisms caused an ischaemic stroke, and how complete the work-up was.",
    category: "neurology",
    alsoIn: ["cardiology", "medicine", "pathology"],
    keywords: ["ascod", "ischemic stroke", "etiology", "toast", "atherosclerosis", "small vessel", "dissection"],
    kind: "criteria",
    fields: [
      pick(
        "a",
        "A: atherothrombosis",
        ASCOD_GRADES,
        {
          initial: 0,
          hint: "Grade 1: 50 to 99% stenosis of an artery feeding the infarct, a thrombus in a less narrowed one, a mobile thrombus in the aortic arch, or occlusion over plaque. Grade 2: 30 to 50% stenosis there, or aortic plaque of 4 mm or more. Grade 3: milder stenosis, aortic plaque under 4 mm, disease in arteries not feeding the infarct, or earlier MI, coronary revascularisation or peripheral arterial disease. Grade 0: neck and head arteries imaged normally and the aortic arch assessed. Grade 9: that imaging not done.",
        },
      ),
      pick("s", "S: small-vessel disease", ASCOD_GRADES, {
        initial: 0,
        hint: "Grade 1: a small deep infarct under 15 mm matching the symptoms, plus an older lacune, severe white-matter change, microbleeds or enlarged perivascular spaces, or repeated TIAs in the last month in the same territory. Grade 2: a single recent lacune with nothing else, or a lacunar syndrome without a visible lesion. Grade 3: those background findings without a matching recent lacune. Grade 0: normal MRI and no lacunar syndrome. Grade 9: no MRI or CT.",
      }),
      pick("c", "C: cardiac pathology", ASCOD_GRADES, {
        initial: 0,
        hint: "Grade 1: a major embolic source, such as mitral stenosis, mechanical valve, MI within 4 weeks, ventricular thrombus or aneurysm, atrial fibrillation or flutter, cardiomyopathy, ejection fraction under 35%, endocarditis, cardiac mass, or a PFO with thrombus or a preceding PE or proximal DVT. Grade 2: PFO with atrial septal aneurysm, spontaneous echo contrast, apical akinesia with reduced ejection fraction above 35%, or multiple infarcts in different territories or systemic emboli with no source found. Grade 3: a minor finding alone, such as PFO, valve calcification or a brief atrial fibrillation under 60 s. Grade 0: ECG and cardiac review normal. Grade 9: less than that done.",
      }),
      pick("o", "O: other cause", ASCOD_GRADES, {
        initial: 0,
        hint: "Grade 1: a clear alternative cause, such as a clotting or inflammatory disorder, lupus, antiphospholipid syndrome, Fabry disease, sickle cell disease, meningitis, vasculitis, moyamoya, platelets above 800,000/mm³, severe hyperhomocysteinaemia or a ruptured aneurysm. Grade 2: saccular aneurysm with suspected embolism, or migraine aura lasting over 60 minutes. Grade 3: milder findings such as an AVM, platelets under 800,000/mm³, homocysteine under 40 µmol/L or cancer-related hypercoagulability. Grade 0: other causes tested for and excluded. Grade 9: not reasonably excluded.",
      }),
      pick("d", "D: arterial dissection", ASCOD_GRADES, {
        initial: 0,
        hint: "Grade 1: dissection shown directly, by a wall haematoma on fat-suppressed MRI, CT or ultrasound, or indirectly by a long stenosis beyond the carotid bifurcation or in a vertebral artery that recanalises. Grade 2: suggestive history, such as a painful Horner syndrome, or fibromuscular dysplasia of a feeding artery. Grade 3: kinking, dolichoectasia or fibromuscular dysplasia of other arteries. Grade 0: negative fat-suppressed MRI or good angiography. Grade 9: not done within 15 days in a patient under 60 with no other cause.",
      }),
    ],
    compute: (values) => {
      const grades = ASCOD_CATEGORIES.map(([id, letter, name]) => ({ letter, name, grade: values[id] }));
      const causal = grades.filter(({ grade }) => grade === 1).map(({ name }) => name.toLowerCase());
      return {
        value: grades.map(({ letter, grade }) => `${letter}${grade}`).join(" "),
        tone: "info",
        verdict: causal.length ? `Potentially causal: ${causal.join(", ")}` : "No mechanism graded as potentially causal",
        detail: "More than one mechanism can be graded. The code lists the grade of each, with 9 meaning the work-up was not enough.",
        rows: grades.map(({ name, grade }): [string, string] => [name, ASCOD_GRADE_TEXT[grade]]),
      };
    },
    guide: {
      use: "Use it to record, for every possible mechanism of an ischaemic stroke, how likely it is and how well it was looked for.",
      method: ["Grade each of A, S, C, O and D: 1 potentially causal, 2 uncertain link, 3 unlikely link, 0 absent, 9 work-up incomplete.", "The phenotype is the five grades together, for example A1 S0 C2 O0 D9."],
      cautions: [
        "There is no cryptogenic category: a 9 shows where the work-up fell short.",
        "It describes presence and likelihood. It does not rank one cause above another.",
        "Hints here are condensed. Use the published definitions for borderline findings.",
      ],
    },
    references: [
      { text: "Amarenco P, Bogousslavsky J, Caplan LR, Donnan GA, Wolf ME, Hennerici MG. Cerebrovasc Dis. 2013;36(1):1-5.", url: "https://pubmed.ncbi.nlm.nih.gov/23899749/" },
      { text: "Sirimarco G, Lavallee PC, Labreuche J, et al. Stroke. 2013;44(9):2427-2433." },
    ],
  },
  {
    slug: "astral-score",
    name: "ASTRAL Score for Ischaemic Stroke",
    description: "Integer score for acute ischaemic stroke seen within 24 hours, linked to a poor 3-month outcome (mRS 3 to 6).",
    category: "neurology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["astral", "ischemic stroke", "prognosis", "mrs", "functional outcome", "nihss"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 110),
      num("severe", "NIHSS on admission", "none", 0, 42),
      yes("time", "More than 3 hours from onset (or last seen well) to arrival", 2),
      yes("defect", "New visual field defect", 2),
      yes("glucose", "Admission glucose above 131 mg/dL (7.3 mmol/L) or below 66 mg/dL (3.7 mmol/L)", 1),
      yes("loc", "Reduced level of consciousness", 3),
    ],
    compute: ({ age, severe, time, defect, glucose, loc }) => {
      const agePoints = round(age / ASTRAL_ID_BY_YEARS);
      const total = round(agePoints + severe + time + defect + glucose + loc, 1);
      return {
        value: total,
        unit: "points",
        tone: "info",
        verdict: "A higher score means a higher chance of a poor outcome at 3 months",
        detail: "Poor outcome is mRS 3 to 6. The score does not predict death alone or gains from rehabilitation, and it is not a stroke severity measure.",
        rows: [["Age points", String(agePoints)], ["NIHSS points", String(severe)]],
      };
    },
    guide: {
      use: "Use it in acute ischaemic stroke admitted within 24 hours of onset to grade the expected 3-month outcome.",
      method: ["Age: 1 point per 5 years (age ÷ 5, rounded).", "NIHSS: 1 point per NIHSS point.", "More than 3 hours to arrival 2, visual field defect 2, abnormal glucose 1, reduced consciousness 3."],
      cautions: [
        "This tool gives the score only. The probability table from the paper is not computed here.",
        "How to round the age points is not stated in the source text we used, so a patient can differ by one point from other calculators.",
        "It predicts a yes/no outcome (mRS above 2), not a specific mRS.",
      ],
    },
    references: [
      { text: "Ntaios G, Faouzi M, Ferrari J, Lang W, Vemmos K, Michel P. Neurology. 2012;78(24):1916-1922.", url: "https://pubmed.ncbi.nlm.nih.gov/22649218/" },
      { text: "Cooray C, Mazya M, Bottai M, et al. Stroke. 2016;47(6):1493-1499." },
    ],
  },
  {
    slug: "canadian-ct-head-rule",
    name: "Canadian CT Head Rule (CCHR)",
    description: "Decides whether an adult with minor head injury needs a CT head, using high- and medium-risk findings.",
    category: "neurology",
    alsoIn: ["radiology", "surgery", "forensic-medicine"],
    keywords: ["cchr", "canadian ct head rule", "minor head injury", "head trauma", "ct head", "concussion"],
    kind: "criteria",
    fields: [
      heading("Exclusions: if any is yes, the rule does not apply"),
      yes("age", "Younger than 16 years", 1, { initial: undefined }),
      yes("blood", "Takes an anticoagulant or has a bleeding disorder", 1, { initial: undefined }),
      yes("seizure", "Seizure after the injury", 1, { initial: undefined }),
      heading("High-risk findings (need for neurosurgery)", { when: CCHR_OPEN }),
      yes("glasgow_coma_score", "GCS below 15 two hours after injury", 1, { initial: undefined, when: CCHR_OPEN }),
      yes("fracture", "Suspected open or depressed skull fracture", 1, { initial: undefined, when: CCHR_OPEN }),
      yes("basilar_fracture", "Any sign of a skull base fracture", 1, { initial: undefined, when: CCHR_OPEN, hint: "Blood behind the eardrum, raccoon eyes, Battle sign, or CSF from the ear or nose" }),
      yes("vomiting", "Vomited twice or more", 1, { initial: undefined, when: CCHR_OPEN }),
      yes("age_65", "Aged 65 or older", 1, { initial: undefined, when: CCHR_OPEN }),
      heading("Medium-risk findings (brain injury on CT)", { when: CCHR_OPEN }),
      yes("amnesia", "Memory gap for events before the impact of 30 minutes or more", 1, { initial: undefined, when: CCHR_OPEN }),
      yes("danger_mechanism", "Dangerous mechanism", 1, {
        initial: undefined,
        when: CCHR_OPEN,
        hint: "Pedestrian hit by a vehicle, ejection from a vehicle, or a fall from over 3 feet (about 1 m) or 5 stairs",
      }),
    ],
    compute: (values) => {
      if (anyYes(values, CCHR_EXCLUSIONS)) return { value: "Not applicable", tone: "info", verdict: "Rule does not apply: an exclusion is present", detail: "Decide on imaging by clinical judgment or another pathway." };
      if (anyYes(values, CCHR_HIGH)) return { value: "CT needed", tone: "alarm", verdict: "High-risk finding: CT head needed", detail: "The high-risk findings picked up every patient who needed neurosurgery in the derivation and validation studies." };
      if (anyYes(values, CCHR_MEDIUM)) return { value: "CT needed", tone: "elevated", verdict: "Medium-risk finding: CT head needed", detail: "Medium-risk findings add detection of clinically important brain injury that does not need surgery." };
      return { value: "CT not required", tone: "ok", verdict: "No high or medium-risk finding: CT not required by the rule", detail: "Use clinical judgment. Give the patient written advice on warning signs." };
    },
    guide: {
      use: "Use it for alert adults seen within 24 hours of a head injury with loss of consciousness, amnesia or witnessed disorientation, and GCS 13 to 15.",
      method: ["Check the exclusions first.", "Any high-risk finding means CT.", "Any medium-risk finding also means CT.", "None of these: CT is not needed by the rule."],
      cautions: [
        "Not validated for patients on anticoagulants or antiplatelets, and alcohol intoxication lowers its sensitivity.",
        "Do not use it for patients with minimal injury (no loss of consciousness, amnesia or disorientation).",
        "A failed rule is not an order: use clinical judgment.",
      ],
    },
    references: [
      { text: "Stiell IG, Wells GA, Vandemheen K, et al. Lancet. 2001;357(9266):1391-1396.", url: "https://pubmed.ncbi.nlm.nih.gov/11356436/" },
      { text: "Stiell IG, Clement CM, Rowe BH, et al. JAMA. 2005;294(12):1511-1518.", url: "https://pubmed.ncbi.nlm.nih.gov/16189364/" },
    ],
  },
  {
    slug: "catch-head-injury-rule",
    name: "CATCH Rule for Paediatric Head Injury",
    description: "Says whether a child with minor head injury needs a CT head, using high- and medium-risk findings.",
    category: "pediatrics",
    alsoIn: ["neurology", "radiology", "surgery"],
    keywords: ["catch", "paediatric head injury", "pediatric head trauma", "ct head", "children", "minor head injury"],
    kind: "criteria",
    fields: [
      heading("High-risk findings (need for neurological intervention)"),
      yes("gcs", "GCS below 15 two hours after injury", 1, { initial: undefined }),
      yes("susopen", "Suspected open or depressed skull fracture", 1, { initial: undefined }),
      yes("hx", "Headache that is getting worse", 1, { initial: undefined }),
      yes("irrit", "Irritable on examination", 1, { initial: undefined }),
      heading("Medium-risk findings (brain injury on CT)"),
      yes("basal", "Any sign of a skull base fracture", 1, { initial: undefined, hint: "Blood behind the eardrum, raccoon eyes, CSF from the ear or nose, Battle sign" }),
      yes("boggy", "Large boggy swelling of the scalp", 1, { initial: undefined }),
      yes("moi", "Dangerous mechanism", 1, { initial: undefined, hint: "Road crash, a fall from 3 feet (91 cm) or more or 5 stairs, or a fall from a bicycle without a helmet" }),
    ],
    compute: (values) => {
      if (anyYes(values, CATCH_HIGH)) return { value: "CT needed", tone: "alarm", verdict: "High-risk finding: CT head needed", detail: "These findings predict the need for neurological intervention." };
      if (anyYes(values, CATCH_MEDIUM)) return { value: "CT needed", tone: "elevated", verdict: "Medium-risk finding: CT head needed", detail: "These findings predict brain injury on CT." };
      return { value: "CT not required", tone: "ok", verdict: "No high or medium-risk finding: CT not required by the rule", detail: "Observe and use clinical judgment. PECARN is more widely validated and may be used as well." };
    },
    guide: {
      use: "Use it for children up to 16 years with minor head injury: GCS 13 or more, injury within 24 hours, plus witnessed loss of consciousness, amnesia, disorientation, repeated vomiting, or irritability under 2 years.",
      method: ["Any high-risk finding: CT.", "Any medium-risk finding: CT.", "None: CT is not required by the rule."],
      cautions: [
        "Not for penetrating or depressed skull injury, focal deficit, developmental delay, suspected abuse, a return visit for the same injury or pregnancy.",
        "It is less sensitive than PECARN and was studied with strict entry criteria.",
        "Intoxication can make the GCS unreliable.",
      ],
    },
    references: [{ text: "Osmond MH, Klassen TP, Wells GA, et al. CMAJ. 2010;182(4):341-348.", url: "https://pubmed.ncbi.nlm.nih.gov/20142371/" }],
  },
  {
    slug: "chalice-head-injury-rule",
    name: "CHALICE Rule for Paediatric Head Injury",
    description: "Says whether a child under 16 with a head injury needs a CT head, from history, examination and mechanism.",
    category: "pediatrics",
    alsoIn: ["neurology", "radiology", "surgery"],
    keywords: ["chalice", "paediatric head injury", "pediatric head trauma", "ct head", "children", "head injury"],
    kind: "criteria",
    fields: [
      heading("History"),
      yes("wit", "Witnessed loss of consciousness for more than 5 minutes", 1, { initial: undefined }),
      yes("hx", "Memory loss for more than 5 minutes", 1, { initial: undefined, hint: "Before or after the injury" }),
      yes("abn", "Abnormal drowsiness", 1, { initial: undefined, hint: "More than the examiner would expect" }),
      yes("vomit", "Three or more vomits after the injury", 1, { initial: undefined }),
      yes("nai", "Any suspicion of non-accidental injury", 1, { initial: undefined }),
      yes("seiz", "Seizure after the injury, with no history of epilepsy", 1, { initial: undefined }),
      heading("Examination"),
      yes("gcs", "GCS below 14 (below 15 if under 1 year)", 1, { initial: undefined }),
      yes("sus", "Suspected penetrating or depressed skull injury, or tense fontanelle", 1, { initial: undefined }),
      yes("sign", "Signs of a skull base fracture", 1, { initial: undefined, hint: "Blood or CSF from the ear or nose, panda eyes, Battle sign, blood behind the eardrum, facial crepitus or serious facial injury" }),
      yes("pos", "Focal neurological sign", 1, { initial: undefined, hint: "Motor, sensory, coordination or reflex abnormality" }),
      yes("pres", "Bruise, swelling or laceration of the head over 5 cm (under 1 year)", 1, { initial: undefined }),
      heading("Mechanism"),
      yes("road", "High-speed road crash as pedestrian, cyclist or occupant", 1, { initial: undefined, hint: "Over 40 mph (64 km/h)" }),
      yes("fall", "Fall from over 3 m", 1, { initial: undefined }),
      yes("high", "High-speed injury from a projectile or object", 1, { initial: undefined }),
    ],
    compute: (values) => {
      const met = countYes(values, CHALICE_IDS);
      return met > 0
        ? { value: "CT needed", tone: "alarm", verdict: "At least one criterion met: CT head needed", detail: "Any single criterion is enough.", rows: [["Criteria met", String(met)]] }
        : { value: "Low risk", tone: "ok", verdict: "No criterion met: low risk of significant intracranial injury", detail: "Observe and discharge with advice if it is otherwise safe.", rows: [["Criteria met", "0"]] };
    },
    guide: {
      use: "Use it for children under 16 with a history or signs of head injury in the emergency department.",
      method: ["Answer all 14 criteria.", "Any one present: CT head.", "None present: low risk."],
      cautions: [
        "In the derivation study it was 98% sensitive and 87% specific for clinically significant injury.",
        "PECARN is the more widely validated rule.",
        "It does not replace clinical judgment about the child and the family.",
      ],
    },
    references: [{ text: "Dunning J, Daly JP, Lomas JP, et al. Arch Dis Child. 2006;91(11):885-891.", url: "https://pubmed.ncbi.nlm.nih.gov/17056862/" }],
  },
  {
    slug: "chip-head-ct-rule",
    name: "CHIP Rule (CT in Head Injury Patients)",
    description: "Points-based rule that says whether an adult with minor head injury needs a CT head.",
    category: "neurology",
    alsoIn: ["radiology", "surgery", "critical-care"],
    keywords: ["chip", "head injury", "ct head", "minor head trauma", "prediction rule"],
    kind: "score",
    fields: [
      pick("age", "Age", [["Under 40 years", 0], ["40 to under 60 years", 1], ["60 years or older", 2]], { initial: 0 }),
      yes("gcs", "GCS below 15", 2),
      pick("gcsd", "GCS drop at 1 hour after arrival", [["None", 0], ["1 point", 1], ["2 or more points", 2]], { initial: 0 }),
      pick(
        "skull",
        "Skull injury",
        [
          ["None", 0],
          ["Skull contusion", 1],
          ["Sign of a skull fracture", 2],
        ],
        { initial: 0, hint: "Contusion means a clear break in the skin or extensive bruising. Fracture signs include palpable skull step, CSF leak, raccoon eyes or bleeding from the ear" },
      ),
      pick("amnesia", "Amnesia for the injury", [["None", 0], ["2 to under 4 hours", 1], ["4 hours or more", 2]], { initial: 0, hint: "Cannot recall the whole event" }),
      yes("ped", "Pedestrian or cyclist hit by a vehicle", 2),
      yes("eject", "Thrown out of a vehicle", 2),
      yes("vomit", "Vomiting after the injury", 2),
      yes("anti", "Takes an anticoagulant", 2),
      yes("seiz", "Seizure after the injury", 3),
      yes("fall", "Fall from any height", 1),
      yes("per", "Persistent short-term memory deficit", 1),
      yes("neuro", "Focal neurological deficit", 1),
      yes("loc", "Loss of consciousness", 1),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Low risk: CT not required by the rule", detail: "No major criterion and at most one minor criterion. Observe if stable and give warning-sign advice." },
      { upTo: Infinity, tone: "alarm", verdict: "CT head recommended", detail: "At least one major criterion, or two or more minor criteria." },
    ],
    guide: {
      use: "Use it for adults aged 16 or more within 24 hours of blunt head injury with GCS 13 to 15.",
      method: [
        "Major criteria carry 2 points (seizure 3). Minor criteria carry 1 point.",
        "A total of 2 or more means at least one major or two minor criteria: CT.",
        "A total of 0 or 1: low risk.",
      ],
      cautions: [
        "The Canadian CT Head Rule has had wider validation.",
        "It relies on spotting subtle signs, such as a skull fracture or scalp haematoma.",
        "Not for children: use a paediatric rule.",
      ],
    },
    references: [
      { text: "Smits M, Dippel DWJ, Steyerberg EW, et al. Ann Intern Med. 2007;146(6):397-405.", url: "https://pubmed.ncbi.nlm.nih.gov/17371884/" },
      { text: "Foks KA, van den Brand CL, Lingsma HF, et al. BMJ. 2018;362:k3527.", url: "https://www.bmj.com/content/362/bmj.k3527" },
    ],
  },
  {
    slug: "cp-sss-stroke-scale",
    name: "Cincinnati Prehospital Stroke Severity Scale (CP-SSS)",
    description: "Four-point bedside scale that flags a likely large vessel occlusion or severe stroke (NIHSS 15 or more).",
    category: "neurology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["cp-sss", "cincinnati", "large vessel occlusion", "lvo", "stroke severity", "nihss"],
    kind: "scale",
    fields: [
      yes("gaze", "Conjugate gaze deviation", 2, { initial: undefined }),
      pick("ask", "Asked age and current month", [["Both right", 0], ["One right", 1], ["Neither right", 2]]),
      pick("close", "Asked to close eyes and open and close the hand", [["Does both", 0], ["Does one", 1], ["Does neither", 2]]),
      yes("instruct", "Cannot hold the arm (either) up for 10 seconds", 1, { initial: undefined, hint: "The arm falls to the bed" }),
    ],
    compute: ({ gaze, ask, close, instruct }) => {
      const consciousness = ask >= 1 && close >= 1 ? 1 : 0;
      const total = gaze + consciousness + instruct;
      return total >= 2
        ? { value: total, unit: "points", tone: "alarm", verdict: "LVO and NIHSS of 15 or more likely", detail: "Consider a centre that can give thrombectomy and arrange vessel imaging at once.", rows: [["Consciousness point", String(consciousness)]] }
        : { value: total, unit: "points", tone: "ok", verdict: "LVO and NIHSS of 15 or more less likely", detail: "A low score does not rule out a stroke or a large vessel occlusion.", rows: [["Consciousness point", String(consciousness)]] };
    },
    guide: {
      use: "Use it in patients with signs of acute ischaemic stroke to pick out those who may have a large vessel occlusion.",
      method: ["Gaze deviation: 2 points.", "Wrong answer to at least one of the two questions AND at least one of the two commands not followed: 1 point.", "Arm falls within 10 seconds: 1 point."],
      cautions: [
        "Accuracy has not been tested when ambulance crews do the scoring.",
        "A score of 0 or 1 does not exclude a large vessel occlusion.",
      ],
    },
    references: [
      { text: "Katz BS, McMullan JT, Sucharew H, Adeoye O, Broderick JP. Stroke. 2015;46(6):1508-1512.", url: "https://pubmed.ncbi.nlm.nih.gov/25899242/" },
      { text: "Kummer BR, Gialdini G, Sevush JL, et al. J Stroke Cerebrovasc Dis. 2016;25(5):1270-1274.", url: "https://pubmed.ncbi.nlm.nih.gov/26971037/" },
    ],
  },
  {
    slug: "cisne-febrile-neutropenia",
    name: "CISNE Febrile Neutropenia Index",
    description: "Risk of serious complications in a clinically stable adult with a solid tumour and febrile neutropenia.",
    category: "oncology",
    alsoIn: ["hematology", "medicine", "microbiology"],
    keywords: ["cisne", "febrile neutropenia", "chemotherapy", "outpatient management", "solid tumour"],
    kind: "score",
    fields: [
      pick("ecog", "ECOG performance status", [["Below 2", 0], ["2 or more", 2]], { initial: 0, hint: "ECOG 2: self-caring but unable to work, up and about more than half the day" }),
      yes("stress", "Stress hyperglycaemia", 2, { hint: "Blood sugar at first assessment of 121 mg/dL (6.7 mmol/L) or above; the limit is 250 mg/dL (13.9 mmol/L) in diabetes or steroid treatment" }),
      yes("copd", "COPD on treatment", 1, { hint: "Needs steroids, oxygen or bronchodilators" }),
      yes("cvd", "Chronic cardiovascular disease", 1, { hint: "Heart failure, cardiomyopathy, cor pulmonale, hypertensive heart disease, arrhythmia, valve or structural disease. A single uncomplicated episode of atrial fibrillation does not count" }),
      yes("nci", "Mucositis grade 2 or worse (NCI)", 1, { hint: "Painful redness, swelling or ulcers, but able to eat and swallow" }),
      pick("mono", "Monocyte count", [["200/µL or more", 0], ["Under 200/µL", 1]], { initial: 0 }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Class I: low risk", detail: "About 1.1% had a serious complication. Early discharge on oral antibiotics can be considered after discussion with oncology." },
      { upTo: 2, tone: "elevated", verdict: "Class II: intermediate risk", detail: "About 6.2% had a serious complication. Decide on admission by clinical judgment and consider asking oncology." },
      { upTo: Infinity, tone: "alarm", verdict: "Class III: high risk", detail: "About 36% had a serious complication. Admit, and investigate, including blood cultures." },
    ],
    guide: {
      use: "Use it in adult outpatients with a solid tumour, fever of 38 °C or more and neutropenia who look stable.",
      method: ["ECOG 2 or more: 2. Stress hyperglycaemia: 2.", "COPD, chronic heart disease, mucositis grade 2 or more, monocytes under 200/µL: 1 each.", "0 is class I, 1 to 2 class II, 3 or more class III."],
      cautions: [
        "Not for patients who are clearly unwell: organ failure, septic shock, systolic BP under 90 mmHg or known severe infection.",
        "The complication figures cover serious events within 7 days of arrival.",
        "It was built on solid tumours, though low-risk patients with blood cancers did similarly in a validation.",
      ],
    },
    references: [
      { text: "Carmona-Bayonas A, Gomez J, Gonzalez-Billalabeitia E, et al. Br J Cancer. 2011;105(5):612-617.", url: "https://pubmed.ncbi.nlm.nih.gov/21811253/" },
      { text: "Carmona-Bayonas A, Jimenez-Fonseca P, Virizuela Echaburu J, et al. J Clin Oncol. 2015;33(5):465-471.", url: "https://pubmed.ncbi.nlm.nih.gov/25559804/" },
    ],
  },
  {
    slug: "ivt-contraindications-stroke",
    name: "Contraindications to IV Thrombolysis in Ischaemic Stroke",
    description: "Checklist of absolute and relative contraindications to IV thrombolysis, after basic eligibility is confirmed.",
    category: "neurology",
    alsoIn: ["pharmacology", "critical-care", "medicine"],
    keywords: ["thrombolysis", "ivt", "alteplase", "tenecteplase", "ischemic stroke", "contraindications", "tpa"],
    kind: "criteria",
    fields: [
      heading("Basic eligibility"),
      yes("age_18", "Aged 18 years or older", 1, { initial: undefined }),
      yes("diagnosis", "Clinical diagnosis of ischaemic stroke with a neurological deficit", 1, { initial: undefined }),
      yes("symptom_onset", "Less than 4.5 hours since onset or last seen well", 1, { initial: undefined }),
      heading("Absolute contraindications", { when: ivtOpen }),
      ...IVT_ABSOLUTE.map(([id, label, hint]) => yes(id, label, 1, { optional: true, when: ivtOpen, hint })),
      heading("Relative contraindications", { when: ivtOpen }),
      ...IVT_RELATIVE.map(([id, label, hint]) => yes(id, label, 1, { optional: true, when: ivtOpen, hint })),
    ],
    compute: (values) => {
      if (IVT_ELIGIBILITY.some((id) => values[id] === 0)) {
        return { value: "Not eligible", tone: "info", verdict: "Basic criteria for IV thrombolysis are not met", detail: "Check age, diagnosis and time window again, and follow local protocol." };
      }
      const absolute = ivtNames(values, IVT_ABSOLUTE);
      const relative = ivtNames(values, IVT_RELATIVE);
      const rows: [string, string][] = [];
      if (absolute) rows.push(["Absolute", absolute]);
      if (relative) rows.push(["Relative", relative]);
      if (absolute) return { value: "Contraindicated", tone: "alarm", verdict: "Absolute contraindication present: IV thrombolysis is not advised", detail: "Confirm with neurology and local protocol.", rows };
      if (relative) return { value: "Relative risk", tone: "elevated", verdict: "Relative contraindication present: decide case by case", detail: "Weigh the risk against the deficit with neurology and the patient or family.", rows };
      return { value: "None listed", tone: "ok", verdict: "No listed contraindication", detail: "Treat as fast as possible once the decision is made. Other criteria and local protocol still apply.", rows };
    },
    guide: {
      use: "Run through it for any acute ischaemic stroke in which thrombolysis is being considered.",
      method: ["Confirm adult age, a stroke diagnosis and onset within 4.5 hours.", "Tick any absolute contraindication: thrombolysis is not advised.", "Tick any relative one: decide for each patient with specialist input."],
      cautions: [
        "It is a quick reference. Local protocol and neurology advice come first.",
        "Thrombolysis is considered for any disabling deficit, whatever the NIHSS.",
        "It follows the 2026 AHA/ASA list. We could not check the guideline text again before writing this tool.",
      ],
    },
    references: [{ text: "Prabhakaran S, Gonzalez NR, Zachrison KS, et al. 2026 guideline for the early management of patients with acute ischemic stroke. Stroke. 2026." }],
  },
];

export default calcs;
