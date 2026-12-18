/** Rheumatology, trauma and rehabilitation scores, first batch. */
import { heading, num, pick, round, sum, yes } from "../kit";
import type { Calc, ChoiceField, Values } from "../types";

const GOUT_CUTOFF = 8;
const PMR_CUTOFF_WITHOUT_ULTRASOUND = 4;
const PMR_CUTOFF_WITH_ULTRASOUND = 5;
const GOUT_POINT_IDS = ["bursa", "charac", "time", "tophus", "urate", "synovial", "decomp", "imaging"] as const;
const NEEDS_POINTS = (v: Values) => v.entry === 1 && v.sufficient === 0;

const AIS_GRADES = [
  { name: "no injury", tone: "ok", detail: "No airway injury seen at bronchoscopy." },
  { name: "mild injury", tone: "caution", detail: "Patchy, minor airway changes." },
  { name: "moderate injury", tone: "elevated", detail: "Obvious airway changes of moderate degree." },
  { name: "severe injury", tone: "alarm", detail: "Inflamed, fragile airway with heavy soot, secretions or obstruction." },
  { name: "massive injury", tone: "alarm", detail: "Mucosa dying or sloughing, or the lumen is blocked." },
] as const;

const ANC_NEUTROPHILIA = 7700;

const FLUID_SODIUM = 154; // mmol/L in 0.9% saline
// Red cells: haematocrit 0.6 behaves as 4 mL of saline per mL of cells, the remaining 0.4 as plasma.
const RBC_SALINE_PER_ML = 0.6 * 4 + 0.4;
const MAX_VOLUME_ML = 20000;

type SodiumFluid = readonly [id: string, label: string, sodium: number];
type Slot = readonly [n: number, volumeId: string, sodiumId: string, shown: (v: Values) => boolean];
interface Line {
  volume: number;
  na: number;
  lost: boolean;
}

// Sodium (mmol/L) of fluids lost, means from the Kaptein review.
const LOSSES: readonly SodiumFluid[] = [
  ["gastric", "Gastric", 49],
  ["bile", "Biliary", 185],
  ["pancreatic", "Pancreatic", 156],
  ["smallbowel", "Small bowel", 117],
  ["diarrhea1", "Diarrhoea, non-osmotic", 69],
  ["diarrhea2", "Diarrhoea, sorbitol-based osmotic", 63],
  ["diarrhea3", "Diarrhoea, lactulose-based osmotic", 26],
  ["diarrhea4", "Diarrhoea, PEG osmotic", 13],
  ["pleural", "Pleural or peritoneal fluid", 137],
  ["wound", "Wound drainage", 137],
  ["dialysis", "Net dialysis ultrafiltrate (not red cells)", 134],
];
const IV: readonly SodiumFluid[] = [
  ["plasma", "Plasma, cryoprecipitate, platelets or IVIG", 154],
  ["albumin", "Albumin 5%, 20% or 25%", 154],
  ["saline1", "0.9% saline", 154],
  ["saline2", "0.45% saline", 77],
  ["plasmalyte", "Plasma-Lyte A", 140],
  ["lactated", "Ringer's lactate", 130],
  ["d5w", "5% dextrose (D5W)", 0],
  ["concentrate1", "Sodium bicarbonate concentrate (50 mEq in 50 mL)", 1000],
  ["concentrate2", "Sodium bicarbonate 100 mEq in 1 L D5W", 100],
  ["injectable", "Injectable sodium phosphates (4 mEq sodium per mL)", 4000],
];
const ENTERAL: readonly SodiumFluid[] = [
  ["pulmocare", "Pulmocare", 57],
  ["nutren", "Nutren 2.0", 56.5],
  ["fibersource", "Fibersource HN", 52.2],
  ["impact", "Impact Peptide 1.5", 50.9],
  ["nutren2", "Nutren Pulmonary", 50.8],
  ["isosource", "Isosource HN", 48.7],
  ["ac", "Diabetisource AC", 46.1],
  ["nova", "Novasource Renal", 41.1],
  ["osmolyte", "Osmolyte", 40.4],
  ["jevity", "Jevity", 40],
  ["replete", "Replete Fiber", 38.1],
  ["ensure", "Ensure", 36.8],
  ["nepro", "Nepro", 36.7],
  ["peptamen", "Peptamen", 35.8],
  ["suplena", "Suplena", 34.3],
  ["vivonex", "Vivonex RTF", 30.4],
  ["twocal", "TwoCal HN", 15],
  ["beneprotein", "Beneprotein", 3.9],
  ["renalcal", "Renalcal", 3.4],
];

// Each further "other" slot appears once the one before it is filled in.
const slots = (base: string): readonly Slot[] => {
  const first = (): boolean => true;
  const second = (v: Values): boolean => v[`${base}_volume`] > 0 && v[`${base}_na`] !== undefined;
  const third = (v: Values): boolean => second(v) && v[`${base}_volume2`] > 0 && v[`${base}_na2`] !== undefined;
  return [
    [1, `${base}_volume`, `${base}_na`, first],
    [2, `${base}_volume2`, `${base}_na2`, second],
    [3, `${base}_volume3`, `${base}_na3`, third],
  ];
};
const OTHER_LOSS_SLOTS = slots("otherbody");
const OTHER_ENTERAL_SLOTS = slots("otherenteral");

const volumeField = (id: string, label: string, shown?: (v: Values) => boolean, hint?: string) =>
  num(id, label, "mL", 0, MAX_VOLUME_ML, { optional: true, when: shown, hint });

const salineOf = ({ volume, na, lost }: Line): number => (lost ? -1 : 1) * ((na * volume) / FLUID_SODIUM);
const waterOf = (line: Line): number => (line.lost ? -line.volume : line.volume) - salineOf(line);
const signed = (n: number): string => (n >= 0 ? `+${n}` : `${n}`);

const bergItem = (id: string, label: string, options: readonly string[], extra: Partial<Pick<ChoiceField, "hint">> = {}) =>
  pick(id, label, options.map((text, points): [string, number] => [text, points]), { initial: 4, ...extra });

function ancGrade(anc: number): string {
  if (anc >= 2000) return "0 (within normal limits)";
  if (anc >= 1500) return "1";
  if (anc >= 1000) return "2";
  if (anc >= 500) return "3";
  return "4";
}

interface BastionPlan {
  surgery: string;
  control: string;
}
const BASTION_PLANS: Record<number, readonly [BastionPlan, BastionPlan]> = {
  1: [
    { surgery: "Debridement, with or without a plaster splint", control: "None needed" },
    { surgery: "Plaster splint, with or without debridement", control: "At most a tourniquet" },
  ],
  2: [
    { surgery: "Most often a low or high transtibial amputation", control: "Tourniquet at any level. One case needed iliac control inside the peritoneum" },
    { surgery: "Debridement, plaster splint and external fixation", control: "At most a tourniquet" },
  ],
  3: [
    { surgery: "Most often a through-knee or low transfemoral amputation", control: "Tourniquet. Sometimes vessel control inside, or less often outside, the peritoneum" },
    { surgery: "Mostly debridement alone. Some needed a splint, external fixation or low transfemoral amputation", control: "Tourniquet at any level. Iliac control inside or outside the peritoneum may be needed" },
  ],
  4: [
    { surgery: "Most often a high transfemoral amputation", control: "Iliac control inside the peritoneum. Less often outside it" },
    { surgery: "Mostly debridement alone. Some needed a high transtibial or transfemoral amputation", control: "Tourniquet, femoral control or iliac control inside the peritoneum" },
  ],
  5: [
    { surgery: "Most often a high transfemoral amputation", control: "Iliac control inside the peritoneum. Less often outside it, or a tourniquet" },
    { surgery: "Debridement only", control: "Vessel control outside the peritoneum" },
  ],
};

const calcs: Calc[] = [
  {
    slug: "acr-eular-ra-criteria",
    name: "2010 ACR/EULAR Rheumatoid Arthritis Classification Criteria",
    description: "Scores joint pattern, serology, acute-phase reactants and symptom length to classify definite rheumatoid arthritis.",
    category: "rheumatology",
    alsoIn: ["medicine", "orthopedics", "pathology"],
    keywords: ["rheumatoid arthritis", "ra", "acr eular 2010", "synovitis", "rheumatoid factor", "anti-ccp"],
    kind: "criteria",
    fields: [
      pick("joint", "Joints involved", [
        ["1 large joint", 0],
        ["2 to 10 large joints", 1],
        ["1 to 3 small joints, with or without large joints", 2],
        ["4 to 10 small joints, with or without large joints", 3],
        ["More than 10 joints, at least 1 small", 5],
      ], { initial: 0, hint: "Swollen or tender joints. Leave out DIP joints, first CMC and first MTP joints. Choose the highest category that fits." }),
      pick("serology", "RF and anti-CCP (ACPA)", [
        ["Both negative", 0],
        ["Low-positive RF or ACPA", 2],
        ["High-positive RF or ACPA", 3],
      ], { initial: 0, hint: "Low-positive is above the upper limit of normal up to 3 times it; high-positive is over 3 times. If RF is reported only as positive, score it low-positive." }),
      pick("acute", "ESR and CRP", [
        ["Both normal", 0],
        ["Either one abnormal", 1],
      ], { initial: 0 }),
      pick("duration", "Symptom duration", [
        ["Under 6 weeks", 0],
        ["6 weeks or longer", 1],
      ], { initial: 0, hint: "Patient's report of how long synovitis symptoms have lasted in the joints involved now." }),
    ],
    bands: [
      { upTo: 5, tone: "caution", verdict: "Not classifiable as RA by these criteria", detail: "This does not exclude RA, especially early on. Review again if symptoms persist or change." },
      { upTo: Infinity, tone: "alarm", verdict: "Definite rheumatoid arthritis", detail: "Meets the classification threshold. Refer to rheumatology for DMARD treatment." },
    ],
    guide: {
      use: "Use it in a patient with at least one swollen joint that no other disease explains, to decide whether the picture counts as rheumatoid arthritis.",
      method: ["Add the points from the four domains.", "Joints 0 to 5, serology 0 to 3, acute-phase reactants 0 to 1, duration 0 to 1.", "A total of 6 or more out of 10 is definite RA."],
      cautions: [
        "These are classification criteria made for research. Many patients with real RA, especially early, will score below 6.",
        "Apply them only after other causes of synovitis, such as gout, lupus or psoriatic arthritis, are considered.",
        "At least one serology result and one acute-phase reactant result are needed.",
      ],
    },
    references: [
      { text: "Aletaha D, Neogi T, Silman AJ, et al. 2010 rheumatoid arthritis classification criteria. Arthritis Rheum. 2010;62(9):2569-2581.", url: "https://pubmed.ncbi.nlm.nih.gov/20872595/" },
    ],
  },
  {
    slug: "acr-eular-pmr-criteria",
    name: "2012 ACR/EULAR Polymyalgia Rheumatica Classification Criteria",
    description: "Classifies polymyalgia rheumatica from stiffness, hip pain, antibodies and other joints, with an optional ultrasound step.",
    category: "rheumatology",
    alsoIn: ["medicine", "radiology"],
    keywords: ["polymyalgia rheumatica", "pmr", "shoulder pain", "acr eular 2012", "ultrasound", "esr"],
    kind: "criteria",
    fields: [
      pick("stiff", "Morning stiffness", [["45 minutes or less", 0], ["More than 45 minutes", 2]], { initial: 0 }),
      pick("hip", "Hip pain or restricted hip movement", [["No", 0], ["Yes", 1]], { initial: 0 }),
      pick("rf", "RF or anti-CCP (ACPA)", [["Present", 0], ["Absent", 2]], { initial: 0 }),
      pick("other", "Pain in other joints", [["Present", 0], ["Absent", 1]], { initial: 0 }),
      heading("Ultrasound (optional)", { hint: "Answer both questions if ultrasound was done. Leave both blank otherwise." }),
      pick("u1", "One shoulder and one hip both show inflammation", [["No", 0], ["Yes", 1]], {
        optional: true,
        hint: "Shoulder: subdeltoid bursitis, biceps tenosynovitis or glenohumeral synovitis. Hip: synovitis or trochanteric bursitis.",
      }),
      pick("u2", "Both shoulders show inflammation", [["No", 0], ["Yes", 1]], {
        optional: true,
        hint: "Subdeltoid bursitis, biceps tenosynovitis or glenohumeral synovitis on each side.",
      }),
    ],
    compute: ({ stiff, hip, rf, other, u1, u2 }) => {
      const withUltrasound = u1 !== undefined || u2 !== undefined;
      const score = stiff + hip + rf + other + (u1 ?? 0) + (u2 ?? 0);
      const cutoff = withUltrasound ? PMR_CUTOFF_WITH_ULTRASOUND : PMR_CUTOFF_WITHOUT_ULTRASOUND;
      const rows: [string, string][] = [["Threshold used", `${cutoff} or more (${withUltrasound ? "with" : "without"} ultrasound)`]];
      return score >= cutoff
        ? { value: score, unit: "points", tone: "alarm", verdict: "Classified as polymyalgia rheumatica", detail: "Treatment is usually a low-dose oral steroid, guided by clinical judgement.", rows }
        : { value: score, unit: "points", tone: "caution", verdict: "Below the threshold for PMR", detail: "Consider other causes of shoulder and hip girdle pain.", rows };
    },
    guide: {
      use: "Use it in a patient aged 50 or over with new pain in both shoulders and a raised ESR or CRP, to classify polymyalgia rheumatica.",
      method: [
        "Stiffness over 45 min = 2, hip pain = 1, RF and ACPA both absent = 2, no other joint pain = 1.",
        "Without ultrasound: 4 or more points classifies as PMR.",
        "With ultrasound, add 1 for each positive finding (maximum 2). Then 5 or more classifies as PMR.",
      ],
      cautions: [
        "Only apply it when age is 50 or over, both shoulders hurt and ESR or CRP is raised.",
        "These are classification criteria for studies, not a diagnostic test.",
        "Giant cell arteritis, rheumatoid arthritis and other conditions can look the same.",
      ],
    },
    references: [
      { text: "Dasgupta B, Cimmino MA, Maradit-Kremers H, et al. 2012 provisional classification criteria for polymyalgia rheumatica. Ann Rheum Dis. 2012;71(4):484-492.", url: "https://pubmed.ncbi.nlm.nih.gov/22388996/" },
      { text: "Dejaco C, Singh YP, Perel P, et al. 2015 recommendations for the management of polymyalgia rheumatica. Ann Rheum Dis. 2015;74(10):1799-1807." },
    ],
  },
  {
    slug: "acr-eular-gout-criteria",
    name: "2015 ACR/EULAR Gout Classification Criteria",
    description: "Classifies gout from entry and sufficient criteria, then a points score from clinical, laboratory and imaging findings.",
    category: "rheumatology",
    alsoIn: ["medicine", "orthopedics", "biochemistry"],
    keywords: ["gout", "urate", "monosodium urate", "msu crystals", "tophus", "acr eular 2015"],
    kind: "criteria",
    fields: [
      yes("entry", "A past or present attack of a hot, painful or swollen peripheral joint or bursa", 1, { initial: 1 }),
      yes("sufficient", "Urate crystals found in an affected joint, bursa or tophus", 1, { hint: "If yes, gout is classified without the points below.", when: (v) => v.entry === 1 }),
      heading("Clinical", { when: NEEDS_POINTS }),
      pick("bursa", "Joints involved during episodes", [
        ["Other joint or bursa, or polyarthritis", 0],
        ["Ankle or midfoot, mono- or oligoarticular, without the big toe", 1],
        ["First MTP joint, mono- or oligoarticular", 2],
      ], { initial: 0, when: NEEDS_POINTS }),
      pick("charac", "Features during episodes", [["None", 0], ["One", 1], ["Two", 2], ["Three", 3]], {
        initial: 0,
        when: NEEDS_POINTS,
        hint: "Count: redness, joint too tender to touch or press, and severe trouble walking or using it.",
      }),
      pick("time", "Episodes with a typical time course", [["None", 0], ["One", 1], ["Recurrent", 2]], {
        initial: 0,
        when: NEEDS_POINTS,
        hint: "Typical means at least two of: pain peaks within 24 hours, settles within 14 days, fully clears between episodes.",
      }),
      pick("tophus", "Tophus", [["Absent", 0], ["Present", 4]], { initial: 0, when: NEEDS_POINTS, hint: "A chalky or discharging lump at a usual site: ear, elbow, finger pad or Achilles tendon." }),
      heading("Laboratory", { when: NEEDS_POINTS }),
      pick("urate", "Serum urate", [
        ["Under 4 mg/dL (0.24 mmol/L)", -4],
        ["4 to under 6 mg/dL (0.24 to under 0.36 mmol/L)", 0],
        ["6 to under 8 mg/dL (0.36 to under 0.48 mmol/L)", 2],
        ["8 to under 10 mg/dL (0.48 to under 0.60 mmol/L)", 3],
        ["10 mg/dL or more (0.60 mmol/L or more)", 4],
      ], { initial: 1, when: NEEDS_POINTS, hint: "Uricase method. Best measured off urate-lowering drugs and over 4 weeks from a flare. Use the highest value." }),
      pick("synovial", "Joint fluid tested from an affected joint or bursa, ever", [["No urate crystals", -2], ["Not done", 0]], { initial: 1, when: NEEDS_POINTS, hint: "Read by a trained observer." }),
      heading("Imaging", { when: NEEDS_POINTS }),
      pick("decomp", "Urate deposition on imaging in a symptomatic joint or bursa", [["Absent or not done", 0], ["Present", 4]], { initial: 0, when: NEEDS_POINTS, hint: "Double-contour sign on ultrasound or urate on dual-energy CT." }),
      pick("imaging", "Gout-related joint damage on imaging", [["Absent", 0], ["Present", 4]], { initial: 0, when: NEEDS_POINTS, hint: "At least one erosion on X-ray of hands or feet." }),
    ],
    compute: (values) => {
      if (values.entry === 0) return { value: "Not applicable", tone: "info", verdict: "Entry criterion not met", detail: "Do not classify as gout without a peripheral joint or bursa episode." };
      if (values.sufficient === 1) return { value: "Gout", tone: "alarm", verdict: "Classified as gout", detail: "Urate crystals in an affected joint, bursa or tophus settle it by themselves." };
      const score = sum(values, GOUT_POINT_IDS);
      return score >= GOUT_CUTOFF
        ? { value: score, unit: "points", tone: "alarm", verdict: "Classified as gout", detail: `Score is ${GOUT_CUTOFF} or more.` }
        : { value: score, unit: "points", tone: "caution", verdict: "Not classified as gout", detail: "Think of pseudogout, septic, reactive, psoriatic or rheumatoid arthritis, and osteoarthritis." };
    },
    guide: {
      use: "Use it for a mono- or oligoarthritis of unclear cause where gout is possible, particularly when joint fluid cannot be obtained.",
      method: [
        "Entry: at least one peripheral joint or bursa episode. If absent, stop.",
        "Sufficient: crystals of urate found in an affected joint, bursa or tophus. If found, it is gout.",
        "Otherwise add clinical, laboratory and imaging points. 8 or more is gout.",
      ],
      cautions: [
        "These are classification criteria. They support, and do not replace, clinical diagnosis.",
        "Septic arthritis can coexist with crystals. Aspirate the joint when infection is possible.",
      ],
    },
    references: [
      { text: "Neogi T, Jansen TLTA, Dalbeth N, et al. 2015 Gout classification criteria. Arthritis Rheumatol. 2015;67(10):2557-2568.", url: "https://doi.org/10.1002/art.39254" },
      { text: "Aggarwal R, Ringold S, Khanna D, et al. Distinctions between diagnostic and classification criteria? Arthritis Care Res. 2015;67(7):891-897.", url: "https://doi.org/10.1002/acr.22583" },
    ],
  },
  {
    slug: "ais-inhalation-injury",
    name: "Abbreviated Injury Score (AIS) for Inhalation Injury",
    description: "Grades smoke inhalation injury from 0 to 4 using what the flexible bronchoscope shows in the airway.",
    category: "critical-care",
    alsoIn: ["pulmonology", "surgery", "forensic-medicine"],
    keywords: ["inhalation injury", "smoke", "burns", "bronchoscopy", "ais", "airway"],
    kind: "scale",
    fields: [
      pick("findings", "Bronchoscopic findings", [
        ["Clear airway: no soot, redness, swelling, secretions or blockage", 0],
        ["Minor or patchy redness, soot, secretions or blockage", 1],
        ["Moderate redness, soot, secretions or blockage", 2],
        ["Severe inflammation, fragile mucosa, heavy soot, secretions or blockage", 3],
        ["Mucosal sloughing, necrosis or blocked lumen", 4],
      ]),
    ],
    compute: ({ findings }) => {
      const grade = AIS_GRADES[findings];
      const survival = findings <= 1 ? "84%" : "57%";
      return {
        value: `Grade ${findings}`,
        tone: grade.tone,
        verdict: `Grade ${findings}: ${grade.name}`,
        detail: grade.detail,
        rows: [["In-hospital survival, grades " + (findings <= 1 ? "0 to 1" : "2 to 4"), survival]],
      };
    },
    guide: {
      use: "Use it in adults with suspected inhalation injury once flexible bronchoscopy has been done.",
      method: ["Pick the grade that matches the worst airway finding seen.", "Survival in hospital was 84% for grades 0 to 1 and 57% for grades 2 to 4 (Endorf and Gamelli)."],
      cautions: [
        "A 5 mm scope sees only the proximal airways. Distal injury can be worse than it looks.",
        "Grade has not tracked mortality consistently in later studies, and it does not predict fluid needs reliably.",
        "Care is mainly supportive, with bronchoscopic clearance of casts and secretions.",
      ],
    },
    references: [
      { text: "Endorf FW, Gamelli RL. Inhalation injury, pulmonary perturbations, and fluid resuscitation. J Burn Care Res. 2007;28(1):80-83.", url: "https://pubmed.ncbi.nlm.nih.gov/17211205/" },
      { text: "Albright JM, Davis CS, Bird MD, et al. The acute pulmonary inflammatory response to the graded severity of smoke inhalation injury. Crit Care Med. 2012;40(4):1113-1121." },
    ],
  },
  {
    slug: "abc-score-massive-transfusion",
    name: "ABC Score for Massive Transfusion",
    description: "Four bedside findings that predict whether an injured patient will need massive blood transfusion.",
    category: "surgery",
    alsoIn: ["critical-care", "hematology", "anesthesia"],
    keywords: ["abc score", "massive transfusion", "trauma", "haemorrhage", "hemorrhage", "fast"],
    kind: "score",
    fields: [
      yes("penetrating_mechanism", "Penetrating injury"),
      yes("ed_systolic_bp_90", "Systolic BP 90 mmHg or less in the ED"),
      yes("ed_hr_120", "Heart rate 120 or more in the ED"),
      yes("positive_fast_exam", "Positive FAST scan", 1, { hint: "Free fluid seen on the focused ultrasound." }),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Massive transfusion unlikely", detail: "Massive transfusion means 10 or more units of red cells in 24 hours." },
      { upTo: Infinity, tone: "alarm", verdict: "Massive transfusion likely", detail: "Consider activating the massive transfusion protocol. The trauma lead makes that call." },
    ],
    guide: {
      use: "Use it early in a trauma resuscitation when deciding whether to activate the massive transfusion protocol.",
      method: ["Each finding present adds 1 point, total 0 to 4.", "2 or more points predicts a need for massive transfusion."],
      cautions: [
        "It leans towards over-calling, so that few true massive transfusions are missed.",
        "FAST results depend on the skill of the operator.",
        "It supports the decision. It does not replace the judgement of the trauma lead.",
      ],
    },
    references: [
      { text: "Nunez TC, Voskresensky IV, Dossett LA, et al. Early prediction of massive transfusion in trauma: simple as ABC? J Trauma. 2009;66(2):346-352.", url: "https://pubmed.ncbi.nlm.nih.gov/19204506/" },
      { text: "Cotton BA, Dossett LA, Haut ER, et al. Multicenter validation of a simplified score to predict massive transfusion in trauma. J Trauma. 2010;69(Suppl 1):S33-S39.", url: "https://pubmed.ncbi.nlm.nih.gov/20622617/" },
    ],
  },
  {
    slug: "abcd2-score",
    name: "ABCD² Score for TIA",
    description: "Estimates the short-term risk of stroke after a suspected transient ischaemic attack.",
    category: "neurology",
    alsoIn: ["medicine", "critical-care"],
    keywords: ["abcd2", "tia", "transient ischemic attack", "transient ischaemic attack", "stroke risk"],
    kind: "score",
    fields: [
      yes("age_60", "Age 60 or over"),
      yes("bp_140", "First BP 140/90 mmHg or higher", 1, { hint: "Systolic 140 or more, or diastolic 90 or more." }),
      pick("tia_features", "Clinical features", [["Weakness on one side", 2], ["Speech disturbance without weakness", 1], ["Other symptoms", 0]], { initial: 2 }),
      pick("duration", "Symptom duration", [["Under 10 minutes", 0], ["10 to 59 minutes", 1], ["60 minutes or more", 2]], { initial: 0 }),
      yes("diabetes", "Diabetes"),
    ],
    bands: [
      { upTo: 3, tone: "ok", verdict: "Low risk", detail: "About 1.0% risk of stroke within 2 days." },
      { upTo: 5, tone: "elevated", verdict: "Moderate risk", detail: "About 4.1% risk of stroke within 2 days." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "About 8.1% risk of stroke within 2 days. Early specialist review and vascular imaging are advised." },
    ],
    guide: {
      use: "Use it after a suspected TIA to help decide how fast the work-up and specialist review should happen.",
      method: ["Age 60 or over 1, BP 140/90 or more 1, weakness 2 or speech only 1, duration 10 to 59 min 1 or 60 min or more 2, diabetes 1.", "Total 0 to 7."],
      cautions: [
        "A low score does not make a patient safe to discharge without work-up. Large emergency department studies found poor sensitivity at the low end.",
        "It performs less well when used by non-specialists or in populations with a low baseline stroke risk.",
        "Carotid disease and atrial fibrillation are not part of the score and should still be looked for.",
      ],
    },
    references: [
      { text: "Johnston SC, Rothwell PM, Nguyen-Huynh MN, et al. Validation and refinement of scores to predict very early stroke risk after transient ischaemic attack. Lancet. 2007;369(9558):283-292.", url: "https://pubmed.ncbi.nlm.nih.gov/17258668/" },
      { text: "Josephson SA, Sidney S, Pham TN, et al. Higher ABCD2 score predicts patients most likely to have true transient ischemic attack. Stroke. 2008;39(11):3096-3098.", url: "https://pubmed.ncbi.nlm.nih.gov/18688003/" },
    ],
  },
  {
    slug: "absolute-neutrophil-count",
    name: "Absolute Neutrophil Count (ANC)",
    description: "Works out the absolute neutrophil count from the white cell count and differential, and grades neutropenia.",
    category: "hematology",
    alsoIn: ["oncology", "pathology", "microbiology", "medicine"],
    keywords: ["anc", "neutropenia", "neutrophils", "febrile neutropenia", "chemotherapy", "bands"],
    kind: "equation",
    fields: [
      num("neutrophils", "Neutrophils (segmented)", "percent", 0, 100),
      num("bands", "Bands", "percent", 0, 100),
      num("white_blood_cell_count", "White cell count", "cells", 0, 500, { hint: "In thousands per µL (×10⁹/L). Type 8.4, not 8400." }),
    ],
    compute: ({ neutrophils, bands, white_blood_cell_count }) => {
      if (neutrophils + bands > 100) return { value: "Check input", tone: "caution", verdict: "Neutrophils and bands add to more than 100%", detail: "Recheck the differential." };
      const anc = round(10 * white_blood_cell_count * (neutrophils + bands));
      const rows: [string, string][] = [["NCI grade", ancGrade(anc)]];
      if (anc < 500) return { value: anc, unit: "cells/µL", tone: "alarm", verdict: "Severe neutropenia", detail: "High risk of serious infection. Fever with this count needs urgent assessment and empirical antibiotics.", rows };
      if (anc < 1000) return { value: anc, unit: "cells/µL", tone: "elevated", verdict: "Moderate neutropenia", rows };
      if (anc < 1500) return { value: anc, unit: "cells/µL", tone: "caution", verdict: "Mild neutropenia", rows };
      if (anc > ANC_NEUTROPHILIA) return { value: anc, unit: "cells/µL", tone: "caution", verdict: "Neutrophilia", detail: "Look for infection, inflammation, steroids or marrow disease.", rows };
      return { value: anc, unit: "cells/µL", tone: "ok", verdict: "No neutropenia", rows };
    },
    guide: {
      use: "Use it to judge infection risk in patients on chemotherapy or with suspected marrow failure, especially when they have a fever.",
      method: ["ANC = 10 × WBC (thousands/µL) × (% neutrophils + % bands)", "Neutropenia is under 1,500/µL: mild 1,000 to 1,499, moderate 500 to 999, severe under 500.", "Neutrophilia is over 7,700/µL."],
      cautions: ["The count changes day to day. It falls to a nadir after chemotherapy, so repeat it.", "Some labs report the absolute count directly. Use that value when you have it."],
    },
    references: [
      { text: "Al-Gwaiz LA, Babay HH. The diagnostic value of absolute neutrophil count, band count and morphologic changes of neutrophils in predicting bacterial infections. Med Princ Pract. 2007;16(5):344-347.", url: "https://pubmed.ncbi.nlm.nih.gov/17709921/" },
    ],
  },
  {
    slug: "acute-gout-diagnosis-rule",
    name: "Acute Gout Diagnosis Rule",
    description: "Scores the chance that a new acute arthritis is gout without joint fluid analysis, to guide who needs aspiration.",
    category: "rheumatology",
    alsoIn: ["medicine", "orthopedics", "biochemistry"],
    keywords: ["gout", "monoarthritis", "janssens", "uric acid", "joint aspiration", "diagnostic rule"],
    kind: "score",
    fields: [
      yes("male", "Male sex", 2),
      yes("attack", "Earlier attack of arthritis reported by the patient", 2),
      yes("onset", "Pain peaked within 1 day", 0.5),
      yes("red", "Joint redness", 1),
      yes("mtp", "First metatarsophalangeal joint involved", 2.5),
      yes("cvd", "Hypertension or at least one cardiovascular disease", 1.5, { hint: "Angina, myocardial infarction, heart failure, stroke or TIA, peripheral vascular disease." }),
      yes("uric", "Serum uric acid above 5.88 mg/dL (0.35 mmol/L)", 3.5),
    ],
    bands: [
      { upTo: 4, tone: "ok", verdict: "Gout unlikely", detail: "About 2.2% had gout at this score. Consider other causes of the arthritis." },
      { upTo: 7.5, tone: "caution", verdict: "Gout possible, not settled", detail: "About 31.2% had gout. Joint fluid analysis for urate crystals is advised." },
      { upTo: Infinity, tone: "alarm", verdict: "Gout likely", detail: "About 80.4% had gout at this score." },
    ],
    guide: {
      use: "Use it for a new, single acutely inflamed joint in primary care when joint fluid is not available or aspiration is being weighed.",
      method: ["Add the points for each finding present.", "4 or less: low. Over 4 and under 8: intermediate. 8 or more: high.", "Highest possible score is 13."],
      cautions: [
        "Built and tested in European primary care. It may not transfer to other settings.",
        "A hot joint can still be septic. Aspirate whenever infection is a real concern.",
        "Scores in the middle range cannot rule gout in or out.",
      ],
    },
    references: [
      { text: "Janssens HJEM, Fransen J, van de Lisdonk EH, et al. A diagnostic rule for acute gouty arthritis in primary care without joint fluid analysis. Arch Intern Med. 2010;170(13):1120-1126.", url: "https://doi.org/10.1001/archinternmed.2010.196" },
      { text: "Kienhorst LBE, van Lochem E, Kievit W, et al. Gout: validation of a diagnostic rule without joint fluid analysis. Rheumatology (Oxford). 2015;54(4):609-614.", url: "https://doi.org/10.1093/rheumatology/keu378" },
    ],
  },
  {
    slug: "age-adjusted-esr-crp",
    name: "Age-Adjusted ESR and CRP Upper Limits",
    description: "Upper limit of normal for ESR and CRP from age and sex, for adults with rheumatoid arthritis or other inflammation.",
    category: "rheumatology",
    alsoIn: ["medicine", "pathology", "biochemistry"],
    keywords: ["esr", "crp", "age adjusted", "upper limit of normal", "inflammatory markers", "rheumatoid arthritis"],
    kind: "equation",
    fields: [
      pick("sex", "Sex", [["Male", 0], ["Female", 1]], { initial: 0 }),
      num("age", "Age", "years", 18, 120),
    ],
    compute: ({ sex, age }) => {
      const esr = round(sex === 1 ? (age + 10) / 2 : age / 2, 1);
      const crp = round(sex === 1 ? age / 50 + 0.6 : age / 50, 2);
      return {
        value: esr,
        unit: "mm/h",
        tone: "info",
        verdict: `Expected upper limit of ESR is ${esr} mm/h`,
        detail: "Readings above these limits are more than age and sex explain.",
        rows: [["CRP upper limit", `${crp} mg/dL (${round(crp * 10, 1)} mg/L)`]],
      };
    },
    guide: {
      use: "Use it to read ESR and CRP in older adults, where fixed cut-offs make healthy people look inflamed.",
      method: ["Men: ESR limit = age ÷ 2. CRP limit = age ÷ 50 (mg/dL).", "Women: ESR limit = (age + 10) ÷ 2. CRP limit = age ÷ 50 + 0.6 (mg/dL)."],
      cautions: [
        "Anaemia, pregnancy, kidney disease and some drugs also move these markers.",
        "A raised value is not diagnostic alone. Infection, cancer and autoimmune disease all raise it.",
        "The CRP rule comes from a US population survey, and the ESR rule from a 1983 clinical letter.",
      ],
    },
    references: [
      { text: "Miller A, Green M, Robinson D. Simple rule for calculating normal erythrocyte sedimentation rate. Br Med J (Clin Res Ed). 1983;286(6361):266.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC1546487/" },
      { text: "Wener MH, Daum PR, McQuillan GM. The influence of age, sex, and race on the upper reference limit of serum C-reactive protein concentration. J Rheumatol. 2000;27(10):2351-2359.", url: "https://pubmed.ncbi.nlm.nih.gov/11036829/" },
    ],
  },
  {
    slug: "ball-score-cll",
    name: "BALL Score for Relapsed or Refractory CLL",
    description: "Four-factor risk score for survival in relapsed or refractory chronic lymphocytic leukaemia on targeted therapy.",
    category: "oncology",
    alsoIn: ["hematology", "medicine"],
    keywords: ["ball score", "cll", "chronic lymphocytic leukemia", "relapsed", "ibrutinib", "beta-2 microglobulin"],
    kind: "score",
    fields: [
      pick("q1", "Beta-2 microglobulin", [["Under 5 mg/L", 0], ["5 mg/L or more", 1]], { initial: 0 }),
      yes("q2", "Anaemia", 1, { hint: "Haemoglobin under 12 g/dL (120 g/L) in men, under 11 g/dL (110 g/L) in women." }),
      pick("q3", "LDH", [["At or below the upper limit of normal", 0], ["Above the upper limit of normal", 1]], { initial: 0 }),
      pick("q4", "Time since the start of the last therapy", [["24 months or more", 0], ["Under 24 months", 1]], { initial: 0 }),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Low risk", detail: "About 89.7% alive at 24 months." },
      { upTo: 3, tone: "elevated", verdict: "Intermediate risk", detail: "About 79.5% alive at 24 months." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "About 55.8% alive at 24 months." },
    ],
    guide: {
      use: "Use it to frame prognosis and trial discussions in relapsed or refractory CLL that needs targeted therapy.",
      method: ["Beta-2 microglobulin 5 mg/L or more = 1, anaemia = 1, raised LDH = 1, last therapy started under 24 months ago = 1.", "0 to 1 low, 2 to 3 intermediate, 4 high."],
      cautions: [
        "Built on patients given ibrutinib, idelalisib or venetoclax. Other treatments were not assessed.",
        "Other prognostic factors are not included. Read it with the whole clinical picture.",
        "Beta-2 microglobulin is given in mg/L here. The source listing showed mg/dL, which looks like a unit slip.",
      ],
    },
    references: [
      { text: "Soumerai JD, Ni A, Darif M, et al. Prognostic risk score for patients with relapsed or refractory CLL treated with targeted therapies or chemoimmunotherapy. Lancet Haematol. 2019;6(7):e366-e374.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6620111/" },
    ],
  },
  {
    slug: "barthel-index",
    name: "Barthel Index of Activities of Daily Living",
    description: "Scores independence in ten daily activities, from 0 to 100, mostly used after stroke and in rehabilitation.",
    category: "neurology",
    alsoIn: ["medicine", "orthopedics", "community-medicine"],
    keywords: ["barthel index", "adl", "activities of daily living", "stroke", "disability", "rehabilitation"],
    kind: "score",
    fields: [
      pick("feed", "Feeding", [["Independent", 10], ["Needs some help", 5], ["Unable", 0]], { initial: 0 }),
      pick("bath", "Bathing", [["Independent", 5], ["Unable", 0]], { initial: 0 }),
      pick("groom", "Grooming", [["Independent", 5], ["Unable", 0]], { initial: 0 }),
      pick("dress", "Dressing", [["Independent", 10], ["Needs some help", 5], ["Unable", 0]], { initial: 0 }),
      pick("bowel", "Bowel control", [["Continent", 10], ["Occasional accident", 5], ["Incontinent, or needs enemas", 0]], { initial: 0 }),
      pick("bladder", "Bladder control", [["Continent", 10], ["Occasional accident", 5], ["Incontinent, catheterised, or cannot manage alone", 0]], { initial: 0 }),
      pick("toilet", "Toilet use", [["Independent", 10], ["Needs some help", 5], ["Unable", 0]], { initial: 0 }),
      pick("transfer", "Transfer from bed to chair and back", [
        ["Independent", 15],
        ["Minor help, spoken or physical", 10],
        ["Major help from 1 or 2 people, can sit", 5],
        ["Unable", 0],
      ], { initial: 0 }),
      pick("mobile", "Mobility on level ground", [
        ["Independent over 50 yards, any aid allowed", 15],
        ["Walks over 50 yards with one helper", 10],
        ["Independent in wheelchair over 50 yards, including corners", 5],
        ["Immobile, or under 50 yards", 0],
      ], { initial: 0 }),
      pick("stairs", "Stairs", [["Independent", 10], ["Needs help, spoken, physical or carrying an aid", 5], ["Unable", 0]], { initial: 0 }),
    ],
    bands: [
      { upTo: 19, tone: "alarm", verdict: "Totally dependent" },
      { upTo: 39, tone: "alarm", verdict: "Very dependent" },
      { upTo: 59, tone: "elevated", verdict: "Partially dependent" },
      { upTo: 79, tone: "caution", verdict: "Minimally dependent" },
      { upTo: Infinity, tone: "ok", verdict: "Independent", detail: "A score of 100 does not mean the person can live alone without support." },
    ],
    guide: {
      use: "Use it to record how much help a person needs with daily activities, and to track change during rehabilitation.",
      method: ["Pick the best description for each of the 10 items.", "Points add up to 0 to 100 in steps of 5.", "Bands follow Sinoff and Zinger: 80 to 100, 60 to 79, 40 to 59, 20 to 39, under 20."],
      cautions: ["Score what the person does, not what they could do.", "The item scores matter as much as the total when planning therapy.", "Other published banding systems exist, so state which one you use."],
    },
    references: [
      { text: "Mahoney FI, Barthel DW. Functional evaluation: the Barthel Index. Md State Med J. 1965;14:61-65.", url: "https://pubmed.ncbi.nlm.nih.gov/14258950/" },
      { text: "Granger CV, Dewis LS, Peters NC, et al. Stroke rehabilitation: analysis of repeated Barthel index measures. Arch Phys Med Rehabil. 1979;60(1):14-17.", url: "https://pubmed.ncbi.nlm.nih.gov/420565/" },
    ],
  },
  {
    slug: "bastion-classification",
    name: "Bastion Classification of Lower Limb Blast Injuries",
    description: "Classes a blast injury of the leg from 1 to 5, with suffixes for segmental and associated injuries, to plan care.",
    category: "surgery",
    alsoIn: ["orthopedics", "critical-care", "forensic-medicine"],
    keywords: ["bastion", "blast injury", "lower limb", "ied", "traumatic amputation", "tourniquet"],
    kind: "scale",
    fields: [
      pick("classification", "Most proximal extent of injury", [
        ["Foot only", 1],
        ["Lower leg, a below-knee tourniquet can work", 2],
        ["Upper lower leg or thigh, an above-knee tourniquet can work", 3],
        ["High thigh, no effective tourniquet possible", 4],
        ["Any injury reaching the buttock", 5],
      ]),
      yes("s", "Segmental injury", 1, { hint: "Potentially viable tissue lies beyond the most proximal injury." }),
      yes("a", "Intraperitoneal abdominal injury"),
      yes("b", "Genital or perineal injury"),
      yes("c", "Pelvic ring injury"),
      yes("d", "Upper limb injury"),
    ],
    compute: ({ classification, s, a, b, c, d }) => {
      const segmental = s === 1;
      const suffix = (segmental ? "S" : "") + (a ? "A" : "") + (b ? "B" : "") + (c ? "C" : "") + (d ? "D" : "");
      const plan = BASTION_PLANS[classification][segmental ? 1 : 0];
      const associated = [a ? "abdomen" : "", b ? "genitalia and perineum" : "", c ? "pelvic ring" : "", d ? "upper limb" : ""].filter(Boolean);
      const rows: [string, string][] = [["Likely surgery", plan.surgery], ["Vascular control", plan.control]];
      if (associated.length > 0) rows.push(["Associated injuries", associated.join(", ")]);
      return {
        value: `${classification}${suffix}`,
        tone: classification >= 4 ? "alarm" : classification === 3 ? "elevated" : classification === 2 ? "caution" : "ok",
        verdict: `Bastion class ${classification}${segmental ? " with segmental injury" : ""}`,
        detail: "Suffixes: S segmental, A abdomen, B genitalia and perineum, C pelvic ring, D upper limb.",
        rows,
      };
    },
    guide: {
      use: "Use it to describe and communicate a leg blast injury, and to anticipate the surgical and vascular resources needed.",
      method: ["Class by the most proximal extent: 1 foot, 2 below-knee tourniquet level, 3 above-knee tourniquet level, 4 no tourniquet possible, 5 buttock.", "Add S for segmental injury, then A, B, C, D for associated injuries."],
      cautions: [
        "The management listed is what was most often done in the validation cohort. It is not a protocol.",
        "It was not built to predict death, transfusion or final amputation level.",
        "It fits traumatic amputations better than segmental injuries.",
      ],
    },
    references: [
      { text: "Jacobs N, Rourke K, Rutherford J, et al. Lower limb injuries caused by improvised explosive devices: proposed 'Bastion Classification' and prospective validation. Injury. 2014;45(9):1422-1428." },
    ],
  },
  {
    slug: "berg-balance-scale",
    name: "Berg Balance Scale (BBS)",
    description: "Fourteen timed or observed tasks that score balance from 0 to 56 and flag fall risk in older or neurological patients.",
    category: "neurology",
    alsoIn: ["medicine", "orthopedics", "community-medicine"],
    keywords: ["berg balance scale", "bbs", "falls", "balance", "geriatrics", "stroke rehabilitation"],
    kind: "score",
    fields: [
      bergItem("q1", "Sit to stand", ["Moderate or maximal help needed", "Minimal help to stand or steady", "Stands with hands after several tries", "Stands alone, using hands", "Stands without hands and steadies alone"]),
      bergItem("q2", "Stand unsupported", ["Cannot stand 30 seconds", "Needs several tries for 30 seconds", "Stands 30 seconds", "Stands 2 minutes with supervision", "Stands 2 minutes safely"]),
      bergItem("q3", "Sit unsupported, feet on floor", ["Cannot sit 10 seconds", "Sits 10 seconds", "Sits 30 seconds", "Sits 2 minutes with supervision", "Sits 2 minutes safely and securely"]),
      bergItem("q4", "Stand to sit", ["Needs help to sit", "Sits alone, descent uncontrolled", "Back of legs on chair controls descent", "Hands control descent", "Sits safely, hands barely used"]),
      bergItem("q5", "Transfers", ["Two helpers or supervision needed", "One helper needed", "Transfers with cues or supervision", "Safe but clearly needs hands", "Safe, hands used a little"]),
      bergItem("q6", "Stand with eyes closed", ["Needs help to avoid falling", "Cannot keep eyes shut 3 seconds, stays steady", "Stands 3 seconds", "Stands 10 seconds with supervision", "Stands 10 seconds safely"]),
      bergItem("q7", "Stand with feet together", ["Needs help into position, holds under 15 seconds", "Needs help into position, holds 15 seconds", "Gets feet together alone, holds under 30 seconds", "Feet together alone, holds 1 minute with supervision", "Feet together alone, holds 1 minute safely"]),
      bergItem("q8", "Reach forward with arm outstretched", ["Loses balance or needs support", "Reaches but needs supervision", "Reaches 5 cm (2 in) safely", "Reaches 12 cm (5 in) safely", "Reaches 25 cm (10 in) confidently"]),
      bergItem("q9", "Pick up an object from the floor", ["Cannot try, or needs help to stay up", "Cannot pick up, needs supervision", "Reaches within 2 to 5 cm (1 to 2 in), keeps balance alone", "Picks up with supervision", "Picks up safely and easily"]),
      bergItem("q10", "Look behind over each shoulder", ["Needs help to avoid falling", "Needs supervision when turning", "Turns sideways only, balance kept", "Looks behind one side only, less weight shift on the other", "Looks behind both sides, weight shifts well"]),
      bergItem("q11", "Turn full circle", ["Needs help turning", "Needs close supervision or cues", "Turns safely but slowly", "Turns safely in 4 seconds or less, one direction only", "Turns safely in 4 seconds or less, both directions"]),
      bergItem("q12", "Alternate feet on a step, unsupported", ["Needs help to stay up, or cannot try", "Completes more than 2 steps, minimal help", "Completes 4 steps unaided, with supervision", "Stands alone, completes 8 steps in over 20 seconds", "Stands alone, completes 8 steps in 20 seconds"]),
      bergItem("q13", "Stand with one foot in front", ["Loses balance stepping or standing", "Needs help to step, holds 15 seconds", "Small step alone, holds 30 seconds", "Foot placed ahead alone, holds 30 seconds", "Tandem placement alone, holds 30 seconds"], {
        hint: "For the second-highest answer the foot must pass the other foot fully and the step width should not exceed shoulder width.",
      }),
      bergItem("q14", "Stand on one leg", ["Cannot try, or needs help to avoid a fall", "Tries to lift, under 3 seconds, stays up alone", "Lifts alone, holds 3 seconds or more", "Lifts alone, holds 5 to 10 seconds", "Lifts alone, holds over 10 seconds"]),
    ],
    bands: [
      { upTo: 44, tone: "elevated", verdict: "Increased fall risk", detail: "Scores under 45 suggest the person is more likely to fall. Target the weakest items in therapy." },
      { upTo: Infinity, tone: "ok", verdict: "Fall risk not increased", detail: "Scale may miss subtle balance problems in mildly affected people (ceiling effect)." },
    ],
    guide: {
      use: "Use it to measure balance in older adults and in people recovering from stroke or other neurological disease, and to follow progress.",
      method: ["Score each of the 14 tasks from 0 (worst) to 4 (best).", "Total 0 to 56. Under 45 means increased fall risk (Berg's original cut-off)."],
      cautions: [
        "Other cut-offs between 40 and 50 are used for people with prior falls or stroke.",
        "It needs a stopwatch, two chairs, a step, a ruler and a shoe.",
        "Not suitable for acutely ill people or those who cannot stand.",
        "All items start on the best answer. Change each one to what the person actually did.",
      ],
    },
    references: [
      { text: "Berg K. Measuring balance in the elderly: preliminary development of an instrument. Physiother Can. 1989;41(6):304-311.", url: "https://doi.org/10.3138/ptc.41.6.304" },
      { text: "Bogle Thorbahn LD, Newton RA. Use of the Berg Balance Test to predict falls in elderly persons. Phys Ther. 1996;76(6):576-583.", url: "https://pubmed.ncbi.nlm.nih.gov/8650273/" },
    ],
  },
  {
    slug: "fluid-balance-calculator",
    name: "Body Fluid Balance by Inputs and Outputs (Saline and Free Water)",
    description: "Turns fluid losses and intake into net 0.9% saline and free water balance, using the sodium content of each fluid.",
    category: "nephrology",
    alsoIn: ["critical-care", "physiology", "biochemistry", "medicine"],
    keywords: ["fluid balance", "free water", "sodium", "hyponatremia", "hypernatremia", "intake output", "saline"],
    kind: "equation",
    fields: [
      heading("Fluid lost (enter positive volumes)"),
      ...LOSSES.map(([id, label]) => volumeField(`${id}_volume`, label)),
      volumeField("urine_volume", "Urine"),
      num("urine_na", "Urine sodium", "electrolyte", 0, 500, { initial: 65, when: (v) => v.urine_volume > 0, hint: "Use 65 mmol/L if it was not measured." }),
      volumeField("insensible_volume", "Insensible losses"),
      ...OTHER_LOSS_SLOTS.flatMap(([n, volumeId, naId, shown]) => [
        volumeField(volumeId, `Other body fluid ${n}`, shown),
        num(naId, `Sodium in other body fluid ${n}`, "electrolyte", 0, 500, { when: (v) => shown(v) && v[volumeId] > 0 }),
      ]),
      heading("Intravenous fluids and blood products given"),
      volumeField("rbcs_volume", "Packed red cells", undefined, "One unit is about 350 mL. Each mL counts as 2.8 mL of 0.9% saline."),
      ...IV.map(([id, label]) => volumeField(`${id}_volume`, label)),
      volumeField("tpn_volume", "TPN"),
      num("tpn_na", "TPN sodium", "electrolyte", 0, 500, { when: (v) => v.tpn_volume > 0 }),
      heading("Enteral feeds given"),
      ...ENTERAL.map(([id, label]) => volumeField(`${id}_volume`, label)),
      ...OTHER_ENTERAL_SLOTS.flatMap(([n, volumeId, naId, shown]) => [
        volumeField(volumeId, `Other enteral solution ${n}`, shown),
        num(naId, `Sodium in other enteral solution ${n}`, "electrolyte", 0, 500, { when: (v) => shown(v) && v[volumeId] > 0, hint: "Check whether IV drugs were given in saline or D5W." }),
      ]),
    ],
    compute: (values) => {
      const volume = (id: string) => values[id] ?? 0;
      const lines: Line[] = [
        ...LOSSES.map(([id, , na]): Line => ({ volume: volume(`${id}_volume`), na, lost: true })),
        { volume: volume("urine_volume"), na: values.urine_na ?? 0, lost: true },
        { volume: volume("insensible_volume"), na: 0, lost: true },
        ...OTHER_LOSS_SLOTS.map(([, v, n]): Line => ({ volume: volume(v), na: values[n] ?? 0, lost: true })),
        ...IV.map(([id, , na]): Line => ({ volume: volume(`${id}_volume`), na, lost: false })),
        { volume: volume("tpn_volume"), na: values.tpn_na ?? 0, lost: false },
        ...ENTERAL.map(([id, , na]): Line => ({ volume: volume(`${id}_volume`), na, lost: false })),
        ...OTHER_ENTERAL_SLOTS.map(([, v, n]): Line => ({ volume: volume(v), na: values[n] ?? 0, lost: false })),
      ];
      if (lines.every((line) => line.volume === 0) && volume("rbcs_volume") === 0) {
        return { value: "No volumes entered", tone: "info", verdict: "Enter at least one volume" };
      }
      const rbcSaline = volume("rbcs_volume") * RBC_SALINE_PER_ML;
      const saline = lines.reduce((total, line) => total + salineOf(line), rbcSaline);
      const water = lines.reduce((total, line) => total + waterOf(line), 0);
      const net = round(saline) + 0;
      const freeWater = round(water) + 0;
      return {
        value: net,
        unit: "mL",
        tone: "info",
        verdict: `Net 0.9% saline ${signed(net)} mL, net free water ${signed(freeWater)} mL`,
        detail: "Positive means gain, negative means loss. Saline relates to extracellular volume, free water to serum sodium.",
        rows: [["Net 0.9% saline equivalent", `${signed(net)} mL`], ["Net free water", `${signed(freeWater)} mL`]],
      };
    },
    guide: {
      use: "Use it in hospitalised patients with measured intake and output to split the balance into sodium-containing fluid and free water, and so reason about volume and sodium disorders.",
      method: [
        "Each fluid is converted to 0.9% saline equivalent: volume × sodium (mmol/L) ÷ 154.",
        "Losses are negative. Free water = the rest of the volume: gain = volume − saline, loss = −volume − saline loss.",
        "Red cells count as 2.8 mL of saline per mL and add no free water. Insensible loss is sodium-free.",
        "Totals are summed over all fluids.",
      ],
      cautions: [
        "Sodium contents of body fluids are mean values from a literature review. Real fluids vary.",
        "Enter red cell volume only as a transfusion given. Do not include it in ultrafiltrate.",
        "Insensible loss is an estimate, so the free water figure is approximate.",
        "Saline is not always the right replacement. Choose fluid by the clinical picture.",
      ],
    },
    references: [
      { text: "Kaptein EM, Sreeramoju D, Kaptein JS, Kaptein MJ. A systematic literature search and review of sodium concentrations of body fluids. Clin Nephrol. 2016;86(10):203-228.", url: "https://pubmed.ncbi.nlm.nih.gov/27616761/" },
    ],
  },
];

export default calcs;
