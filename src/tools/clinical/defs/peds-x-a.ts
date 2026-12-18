import { clamp, logistic, num, pick, round, yes } from "../kit";
import type { Calc } from "../types";

const EUPLOIDY_BY_AGE: Record<number, number> = {
  35: 0.574,
  36: 0.564,
  37: 0.486,
  38: 0.466,
  39: 0.44,
  40: 0.359,
  41: 0.327,
  42: 0.285,
  43: 0.206,
  44: 0.127,
};

function euploidProbability(age: number): number {
  const floored = Math.floor(age);
  if (floored <= 35) return EUPLOIDY_BY_AGE[35];
  return EUPLOIDY_BY_AGE[Math.min(44, floored)];
}

function classifyAdolescentBp(sbp: number, dbp: number): { value: string; tone: "ok" | "caution" | "elevated" | "alarm"; verdict: string; detail: string } {
  if (sbp >= 140 || dbp >= 90) {
    return {
      value: "Stage 2 HTN",
      tone: "alarm",
      verdict: "Stage 2 hypertension",
      detail: "BP is at or above 140/90 mmHg. Prompt clinical review and diagnostic evaluation are indicated.",
    };
  }
  if (sbp >= 130 || dbp >= 80) {
    return {
      value: "Stage 1 HTN",
      tone: "elevated",
      verdict: "Stage 1 hypertension",
      detail: "BP falls in the 130 to 139 systolic or 80 to 89 diastolic range. Confirm on repeat auscultatory visits.",
    };
  }
  if (sbp >= 120) {
    return {
      value: "Elevated BP",
      tone: "caution",
      verdict: "Elevated blood pressure",
      detail: "Systolic BP is 120 to 129 mmHg with diastolic below 80 mmHg. Start lifestyle measures and recheck in 6 months.",
    };
  }
  return {
    value: "Normal BP",
    tone: "ok",
    verdict: "Normal blood pressure",
    detail: "Below 120/80 mmHg. Recheck at the next routine visit.",
  };
}

const calcs: Calc[] = [
  {
    slug: "aap-pediatric-hypertension",
    name: "AAP Paediatric Hypertension Guidelines",
    description: "Stages blood pressure for adolescents aged 13 to 17 years and sets out percentile thresholds for children aged 1 to 12.",
    category: "pediatrics",
    alsoIn: ["cardiology", "nephrology", "community-medicine"],
    keywords: ["pediatric hypertension", "paediatric blood pressure", "aap 2017", "bp percentiles", "adolescent hypertension"],
    kind: "criteria",
    fields: [
      num("age", "Age", "years", 1, 17, { hint: "Use decimal years for younger children, such as 5.5 for 5 years 6 months" }),
      pick("sex", "Sex", [
        ["Male", 0],
        ["Female", 1],
      ]),
      num("ht", "Height", "height", 50, 220),
      num("sbp", "Systolic BP", "mmHg", 40, 260, { hint: "Do not use in hypotensive patients" }),
      num("dbp", "Diastolic BP", "mmHg", 20, 160, { hint: "Do not use in hypotensive patients" }),
    ],
    compute: ({ age, sex, ht, sbp, dbp }) => {
      const rows: [string, string][] = [
        ["Reading", `${round(sbp)}/${round(dbp)} mmHg`],
        ["Age and sex", `${round(age, 1)} yr, ${sex === 0 ? "male" : "female"}`],
        ["Height", `${round(ht, 1)} cm`],
      ];
      if (age >= 13) {
        const result = classifyAdolescentBp(sbp, dbp);
        return { ...result, rows };
      }
      return {
        value: "Check table",
        tone: "info",
        verdict: "Compare against AAP 2017 BP percentile tables for ages 1 to 12",
        detail: "Normal <90th, Elevated 90th to <95th (or 120/80 to <95th), Stage 1 >=95th to <95th + 12 mmHg (or 130-139/80-89), Stage 2 >=95th + 12 mmHg (or >=140/90).",
        rows,
      };
    },
    guide: {
      use: "Apply in children and adolescents aged 1 to 17 years when screening or staging elevated blood pressure.",
      method: [
        "Ages 13 to 17 years use fixed cut-offs aligned with adult ACC/AHA categories: <120/80 normal, 120 to 129/<80 elevated, 130 to 139 or 80 to 89 stage 1, >=140 or >=90 stage 2.",
        "Always take the higher stage between systolic and diastolic readings.",
        "Ages 1 to 12 years depend on sex, age and height percentiles from normal-weight reference tables.",
      ],
      cautions: [
        "The Rosner 2008 restricted cubic spline quantile regression tables and CDC height z-score tables for ages 1 to 12 years are not embedded here, so paediatric percentiles are not computed automatically.",
        "Thresholds apply to right-arm auscultatory readings taken after 3 to 5 minutes of quiet seated rest with a proper cuff, not oscillometric or ambulatory readings.",
      ],
    },
    references: [
      { text: "Flynn JT, Kaelber DC, Baker-Smith CM, et al. Pediatrics. 2017;140(3):e20171904.", url: "https://pubmed.ncbi.nlm.nih.gov/28827377/" },
      { text: "Rosner B, Cook N, Portman R, Daniels S, Falkner B. Am J Epidemiol. 2008;167(6):653-666.", url: "https://pubmed.ncbi.nlm.nih.gov/18230679/" },
    ],
  },
  {
    slug: "apgar-score",
    name: "APGAR Score",
    description: "Grades newborn transition at 1 and 5 minutes after birth across five bedside signs.",
    category: "pediatrics",
    alsoIn: ["obstetrics", "critical-care", "anesthesia"],
    keywords: ["apgar", "newborn", "neonate", "resuscitation", "delivery"],
    kind: "score",
    fields: [
      pick("activity", "Muscle tone (activity)", [
        ["Active motion", 2],
        ["Some limb flexion", 1],
        ["Limp", 0],
      ]),
      pick("pulse", "Heart rate (pulse)", [
        ["100 beats/min or faster", 2],
        ["Below 100 beats/min", 1],
        ["Absent", 0],
      ]),
      pick("grimace", "Reflex irritability (grimace)", [
        ["Cough, sneeze or vigorous cry", 2],
        ["Grimace only", 1],
        ["No response", 0],
      ]),
      pick("appearance", "Colour (appearance)", [
        ["Pink throughout", 2],
        ["Pink body with blue extremities", 1],
        ["Blue or pale all over", 0],
      ]),
      pick("respirations", "Breathing effort (respirations)", [
        ["Strong cry, regular breathing", 2],
        ["Slow or irregular breathing", 1],
        ["Absent", 0],
      ]),
    ],
    bands: [
      { upTo: 3, tone: "alarm", verdict: "Critically low score", detail: "Needs immediate resuscitation and ongoing close support." },
      { upTo: 6, tone: "caution", verdict: "Moderately low score", detail: "Needs stimulation, airway clearing or breathing assistance, with repeat scoring." },
      { upTo: Infinity, tone: "ok", verdict: "Reassuring score", detail: "Routine newborn care and observation." },
    ],
    guide: {
      use: "Score every live newborn at 1 and 5 minutes of age, and every 5 minutes up to 20 minutes if the score stays below 7.",
      method: [
        "Assign 0, 1 or 2 points to each of the five domains for a total between 0 and 10.",
        "7 to 10 is reassuring, 4 to 6 is moderately abnormal, and 0 to 3 is low.",
      ],
      cautions: [
        "Never delay resuscitation to wait for the 1-minute score.",
        "Preterm birth, maternal sedatives, trauma and congenital anomalies can lower the score without asphyxia.",
        "Do not use the APGAR score alone to predict long-term neurological outcome.",
      ],
    },
    references: [
      { text: "Apgar V. Curr Res Anesth Analg. 1953;32(4):260-267.", url: "https://pubmed.ncbi.nlm.nih.gov/13083014/" },
      { text: "Finster M, Wood M. Anesthesiology. 2005;102(4):855-857.", url: "https://pubmed.ncbi.nlm.nih.gov/15791116/" },
    ],
  },
  {
    slug: "bacterial-meningitis-score",
    name: "Bacterial Meningitis Score for Children",
    description: "Identifies children with CSF pleocytosis who sit at very low risk of bacterial meningitis.",
    category: "pediatrics",
    alsoIn: ["microbiology", "neurology", "critical-care"],
    keywords: ["bacterial meningitis", "bms", "csf pleocytosis", "lumbar puncture", "pediatric"],
    kind: "score",
    fields: [
      yes("gram", "Positive CSF Gram stain", 2),
      yes("spinal_neut", "CSF ANC 1,000 cells/µL or higher", 1),
      yes("prot", "CSF protein 80 mg/dL (800 mg/L) or higher", 1),
      yes("blood_anc", "Peripheral blood ANC 10,000 cells/µL or higher", 1),
      yes("seizures", "Seizure at or before presentation", 1),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Very low risk for bacterial meningitis", detail: "When none of the exclusions apply, outpatient follow-up within 24 to 48 hours may be considered." },
      { upTo: Infinity, tone: "alarm", verdict: "Not very low risk", detail: "Hospital admission and parenteral antibiotics are generally indicated pending culture results." },
    ],
    guide: {
      use: "Use in children aged 29 days to 19 years who have at least 10 CSF white cells/µL and are not critically ill.",
      method: [
        "Positive CSF Gram stain adds 2 points; each of the other four predictors adds 1 point (maximum 6).",
        "A total of 0 points marks very low risk; 1 point or more is not low risk.",
      ],
      cautions: [
        "Exclude patients who look toxic, received antibiotics within 72 hours of lumbar puncture, are under 2 months old, are immunocompromised, have a VP shunt or recent neurosurgery, or have petechiae or another focal bacterial infection.",
        "Does not rule out viral encephalitis, Lyme meningitis or tuberculous meningitis.",
      ],
    },
    references: [
      { text: "Nigrovic LE, Kuppermann N, Macias CG, et al. JAMA. 2007;297(1):52-60.", url: "https://pubmed.ncbi.nlm.nih.gov/17200475/" },
      { text: "Nigrovic LE, Malley R, Kuppermann N. Arch Dis Child. 2012;97(9):799-805.", url: "https://pubmed.ncbi.nlm.nih.gov/22764093/" },
    ],
  },
  {
    slug: "brue-2-0-criteria",
    name: "BRUE 2.0 Risk Prediction Criteria",
    description: "Confirms BRUE entry criteria and estimates the chance of a serious underlying condition or recurrent event in infants.",
    category: "pediatrics",
    alsoIn: ["critical-care", "cardiology", "neurology"],
    keywords: ["brue 2.0", "brief resolved unexplained event", "infant", "alte", "risk prediction"],
    kind: "equation",
    fields: [
      yes("infant_year", "Infant younger than 1 year"),
      yes("asymptomatic", "Back to baseline and asymptomatic on exam"),
      yes("explanation", "No cause found after history and physical exam"),
      yes("cyanosis", "Sudden brief resolved cyanosis or pallor"),
      yes("absent", "Sudden brief resolved absent, reduced or irregular breathing"),
      yes("marked", "Sudden brief resolved marked change in muscle tone"),
      yes("altered", "Sudden brief resolved altered responsiveness"),
      num("age", "Infant age", "days", 0, 364, {
        when: (v) => v.infant_year === 1 && v.asymptomatic === 1 && v.explanation === 1 && (v.cyanosis === 1 || v.absent === 1 || v.marked === 1 || v.altered === 1),
      }),
      yes("similar", "Prior similar episode", 1, {
        when: (v) => v.infant_year === 1 && v.asymptomatic === 1 && v.explanation === 1 && (v.cyanosis === 1 || v.absent === 1 || v.marked === 1 || v.altered === 1),
      }),
      yes("multiple", "Multiple episodes or clusters", 1, {
        when: (v) => v.infant_year === 1 && v.asymptomatic === 1 && v.explanation === 1 && (v.cyanosis === 1 || v.absent === 1 || v.marked === 1 || v.altered === 1),
      }),
      yes("history", "Abnormal past medical history", 1, {
        when: (v) => v.infant_year === 1 && v.asymptomatic === 1 && v.explanation === 1 && (v.cyanosis === 1 || v.absent === 1 || v.marked === 1 || v.altered === 1),
      }),
      yes("premature", "Premature (<32 weeks, or 32 to 38 weeks with corrected age <45 weeks)", 1, {
        when: (v) => v.infant_year === 1 && v.asymptomatic === 1 && v.explanation === 1 && (v.cyanosis === 1 || v.absent === 1 || v.marked === 1 || v.altered === 1),
      }),
    ],
    compute: (v) => {
      const hasSymptom = v.cyanosis === 1 || v.absent === 1 || v.marked === 1 || v.altered === 1;
      if (v.infant_year !== 1 || v.asymptomatic !== 1 || v.explanation !== 1 || !hasSymptom) {
        return {
          value: "Not BRUE",
          tone: "info",
          verdict: "Does not meet BRUE entry criteria",
          detail: "All entry requirements (under 1 year, asymptomatic now, unexplained, and at least one qualifying episode sign) must hold.",
        };
      }
      const x = -2.9 - 0.0046 * v.age + 1.22 * v.similar + 0.35 * v.history;
      const w = -2.82 + 0.65 * v.similar + 0.98 * v.multiple + 0.28 * v.premature + 0.36 * v.cyanosis + 0.16 * v.absent + 0.23 * v.marked;
      const serious = round(logistic(x), 1);
      const recurrent = round(logistic(w), 1);
      return {
        value: serious,
        unit: "%",
        tone: serious >= 10 ? "elevated" : serious >= 5 ? "caution" : "ok",
        verdict: `${serious}% estimated risk of a serious underlying condition`,
        detail: `Estimated risk of a recurrent episode is ${recurrent}%. Use both figures for shared decision-making with carers.`,
        rows: [
          ["Serious underlying condition", `${serious}%`],
          ["Recurrent event", `${recurrent}%`],
        ],
      };
    },
    guide: {
      use: "Apply to infants under 1 year old who have returned to baseline after a brief unexplained event and have no obvious diagnosis.",
      method: [
        "Confirm all entry requirements plus at least one of cyanosis/pallor, altered breathing, tone change or altered responsiveness.",
        "Serious underlying risk uses logistic(−2.9 − 0.0046 × age in days + 1.22 × similar event + 0.35 × abnormal medical history).",
        "Recurrent event risk uses logistic(−2.82 + 0.65 × similar + 0.98 × multiple + 0.28 × prematurity + 0.36 × cyanosis + 0.16 × breathing + 0.23 × tone).",
      ],
      cautions: [
        "Do not use in symptomatic infants, fever, respiratory distress or when history and exam already identify a cause.",
        "Estimates support, rather than replace, clinical judgement and caregiver education on CPR and follow-up.",
      ],
    },
    references: [
      { text: "Nama N, Hall M, Neuman MI, et al. Hosp Pediatr. 2022;12(9):772-785.", url: "https://pubmed.ncbi.nlm.nih.gov/35965279/" },
      { text: "Nama N, Shen Y, Bone JN, et al. JAMA Pediatr. 2024;178(12):1302-1310." },
    ],
  },
  {
    slug: "brue-criteria",
    name: "AAP BRUE Criteria for Infants",
    description: "Classifies an infant's resolved unexplained episode as a BRUE and separates lower-risk from higher-risk cases.",
    category: "pediatrics",
    alsoIn: ["critical-care", "community-medicine"],
    keywords: ["brue", "aap brue", "alte", "infant event", "lower risk brue"],
    kind: "criteria",
    fields: [
      yes("infant", "Age under 1 year"),
      yes("asx", "Asymptomatic and at baseline on assessment"),
      yes("hp", "Unexplained after full history and physical exam"),
      yes("episode", "Sudden, brief and now resolved episode"),
      yes("cyanosis", "Cyanosis or pallor", 1, { when: (v) => v.infant === 1 && v.asx === 1 && v.hp === 1 && v.episode === 1 }),
      yes("breathing", "Absent, reduced or irregular breathing", 1, { when: (v) => v.infant === 1 && v.asx === 1 && v.hp === 1 && v.episode === 1 }),
      yes("tone", "Marked change in tone (hypertonia or hypotonia)", 1, { when: (v) => v.infant === 1 && v.asx === 1 && v.hp === 1 && v.episode === 1 }),
      yes("altered", "Altered responsiveness", 1, { when: (v) => v.infant === 1 && v.asx === 1 && v.hp === 1 && v.episode === 1 }),
      yes("duration", "Duration under 1 minute", 1, { when: (v) => v.cyanosis === 1 || v.breathing === 1 || v.tone === 1 || v.altered === 1 }),
      yes("age", "Age over 60 days (2 months)", 1, { when: (v) => v.cyanosis === 1 || v.breathing === 1 || v.tone === 1 || v.altered === 1 }),
      yes("prematurity", "No prematurity (born at 32 weeks or later, and 45 weeks or more corrected age)", 1, { when: (v) => v.cyanosis === 1 || v.breathing === 1 || v.tone === 1 || v.altered === 1 }),
      yes("prior", "No previous BRUE", 1, { when: (v) => v.cyanosis === 1 || v.breathing === 1 || v.tone === 1 || v.altered === 1 }),
      yes("cpr", "No CPR performed by a trained clinician", 1, { when: (v) => v.cyanosis === 1 || v.breathing === 1 || v.tone === 1 || v.altered === 1 }),
    ],
    compute: (v) => {
      if (v.infant !== 1 || v.asx !== 1 || v.hp !== 1 || v.episode !== 1) {
        return { value: "Not BRUE", tone: "info", verdict: "Entry requirements not met", detail: "Requires age under 1 year, normal exam now, no explanation and a brief resolved event." };
      }
      if (v.cyanosis !== 1 && v.breathing !== 1 && v.tone !== 1 && v.altered !== 1) {
        return { value: "Not BRUE", tone: "info", verdict: "Qualifying event features absent", detail: "At least one sign (colour change, breathing change, tone change or altered responsiveness) is needed." };
      }
      const lowerRisk = v.duration === 1 && v.age === 1 && v.prematurity === 1 && v.prior === 1 && v.cpr === 1;
      return lowerRisk
        ? {
            value: "Lower risk",
            tone: "ok",
            verdict: "Lower-risk BRUE",
            detail: "Screen for social risks, educate carers, offer CPR training and avoid routine chest X-ray, blood gases, sleep study or echocardiography.",
          }
        : {
            value: "Higher risk",
            tone: "elevated",
            verdict: "Higher-risk BRUE",
            detail: "Does not meet all lower-risk criteria. Consider targeted testing, observation and BRUE 2.0 risk estimation.",
          };
    },
    guide: {
      use: "Evaluate infants under 1 year old presenting well after a sudden, brief, resolved episode with no explanation found on history and exam.",
      method: [
        "All four entry items and at least one qualifying episode feature define a BRUE.",
        "If all five lower-risk conditions also hold, manage conservatively as lower-risk BRUE.",
      ],
      cautions: [
        "Choking, gagging and redness alone are not part of the BRUE definition.",
        "BRUE 2.0 gives continuous risk percentages and generally replaces these binary lower-risk criteria when available.",
      ],
    },
    references: [{ text: "Tieder JS, Bonkowsky JL, Etzel RA, et al. Pediatrics. 2016;137(5):e20160590.", url: "https://pubmed.ncbi.nlm.nih.gov/27244835/" }],
  },
  {
    slug: "bwh-egg-freezing-tool",
    name: "BWH Egg Freezing Counselling Tool (EFCT)",
    description: "Estimates the chance of at least one live birth from elective mature oocyte freezing by maternal age and egg count.",
    category: "obstetrics",
    alsoIn: ["community-medicine"],
    keywords: ["egg freezing", "oocyte cryopreservation", "efct", "fertility", "live birth"],
    kind: "equation",
    fields: [
      num("age", "Age at egg retrieval", "years", 24, 44, { hint: "Validated for ages 24 to 44 years" }),
      num("eggs", "Mature eggs frozen", "none", 1, 80),
    ],
    compute: ({ age, eggs }) => {
      const survival = age < 36 ? 0.95 : 0.85;
      const pBlast = clamp(survival * Math.exp(2.8043 - 0.1112 * age), 0, 1);
      const pEuploid = euploidProbability(age);
      const perEggLiveBirth = 0.6 * pEuploid * pBlast;
      const pLiveBirth = (1 - (1 - perEggLiveBirth) ** eggs) * 100;
      const rounded = round(pLiveBirth, 1);
      return {
        value: rounded,
        unit: "%",
        tone: "info",
        verdict: `${rounded}% estimated chance of at least one live birth`,
        detail: `Based on ${Math.round(survival * 100)}% thaw survival and 60% live birth rate per transferred euploid blastocyst.`,
        rows: [
          ["Blastocyst rate per egg", `${round(pBlast * 100, 1)}%`],
          ["Euploid blastocyst rate", `${round(pEuploid * 100, 1)}%`],
          ["Live birth per frozen egg", `${round(perEggLiveBirth * 100, 1)}%`],
        ],
      };
    },
    guide: {
      use: "Counsel patients aged 24 to 44 years considering or returning to use elective frozen mature oocytes.",
      method: [
        "p(Blast) = thaw survival (0.95 if <36 years, 0.85 if >=36 years) × exp(2.8043 − 0.1112 × age), capped at 100%.",
        "p(Euploid) comes from age-stratified PGS data (0.574 at <=35 years down to 0.127 at 44 years).",
        "p(Live birth) = 1 − [1 − 0.6 × p(Euploid) × p(Blast)]^(mature eggs).",
      ],
      cautions: [
        "Derived retrospectively at a single centre from fertile donor, male-factor and tubal-factor IVF cycles and not externally validated.",
        "No egg count guarantees a live birth, and results may overestimate success in medical fertility preservation or at ages 39 and older.",
        "For age 24, the raw exponential term exceeds 1.0, so p(Blast) is bounded at 100% here.",
      ],
    },
    references: [{ text: "Goldman RH, Racowsky C, Farland LV, et al. Hum Reprod. 2017;32(4):853-859.", url: "https://pubmed.ncbi.nlm.nih.gov/28166330/" }],
  },
  {
    slug: "biophysical-profile",
    name: "Fetal Biophysical Profile (BPP)",
    description: "Scores antenatal ultrasound and nonstress test findings to assess fetal oxygenation and guide delivery timing.",
    category: "obstetrics",
    alsoIn: ["radiology", "pediatrics"],
    keywords: ["bpp", "biophysical profile", "fetal surveillance", "nonstress test", "amniotic fluid"],
    kind: "criteria",
    fields: [
      pick("breathing", "Fetal breathing movements", [
        ["Absent or <30 s in 30 min", 0],
        ["At least 1 episode >=30 s in 30 min", 2],
      ]),
      pick("movement", "Gross body movements", [
        ["Fewer than 3 discrete movements in 30 min", 0],
        ["3 or more discrete movements in 30 min", 2],
      ]),
      pick("tone", "Fetal muscle tone", [
        ["No flexion-extension cycle", 0],
        ["At least 1 limb extension with return to flexion", 2],
      ]),
      pick("volume", "Amniotic fluid volume", [
        ["Deepest vertical pocket <=2 cm", 0],
        ["Pocket >2 cm (2 × 2 cm in perpendicular planes)", 2],
      ]),
      pick("test", "Nonstress test (NST)", [
        ["0 or 1 acceleration in 20 to 40 min", 0],
        ["2 or more accelerations >=15 bpm for >=15 s in 20 to 40 min", 2],
      ], {
        when: (v) => (v.breathing ?? 0) + (v.movement ?? 0) + (v.tone ?? 0) + (v.volume ?? 0) < 8,
      }),
      pick("test_normal", "Nonstress test (NST)", [
        ["0 or 1 acceleration in 20 to 40 min", 0],
        ["2 or more accelerations >=15 bpm for >=15 s in 20 to 40 min", 2],
        ["NST omitted (all 4 ultrasound items normal)", 3],
      ], {
        hint: "May be omitted when all four ultrasound findings score 2 points",
        when: (v) => (v.breathing ?? 0) + (v.movement ?? 0) + (v.tone ?? 0) + (v.volume ?? 0) === 8,
      }),
    ],
    compute: (v) => {
      const usScore = v.breathing + v.movement + v.tone + v.volume;
      if (usScore === 8 && v.test_normal === 3) {
        return {
          value: "8/8",
          tone: "ok",
          verdict: "Normal, non-asphyxiated fetus (NST omitted)",
          detail: "No fetal indication for delivery. Repeat surveillance per protocol.",
        };
      }
      const nst = usScore === 8 ? v.test_normal : v.test;
      const total = usScore + nst;
      const normalAfv = v.volume === 2;
      if (total === 10) {
        return { value: "10/10", tone: "ok", verdict: "Normal, non-asphyxiated fetus", detail: "No fetal indication to intervene. Repeat weekly, or twice weekly in diabetes or post-term." };
      }
      if (total === 8) {
        return normalAfv
          ? { value: "8/10", tone: "ok", verdict: "Normal, non-asphyxiated fetus (normal fluid)", detail: "No fetal indication for delivery. Repeat testing per protocol." }
          : { value: "8/10", tone: "alarm", verdict: "Suspected chronic fetal compromise (low fluid)", detail: "Reduced amniotic fluid despite acute score of 8: consider delivery." };
      }
      if (total === 6) {
        return normalAfv
          ? { value: "6/10", tone: "elevated", verdict: "Equivocal or possible fetal asphyxia", detail: "With normal fluid, consider delivery if >36 weeks with favourable cervix; otherwise repeat test and deliver if <=6." }
          : { value: "6/10", tone: "alarm", verdict: "Equivocal score with oligohydramnios", detail: "Abnormal amniotic fluid with score of 6 warrants delivery." };
      }
      if (total === 4) {
        return { value: "4/10", tone: "alarm", verdict: "Probable fetal asphyxia", detail: "Repeat BPP the same day or deliver; deliver if repeat score stays <=6." };
      }
      return { value: `${total}/10`, tone: "alarm", verdict: "Almost certain fetal asphyxia", detail: "Expedite delivery." };
    },
    guide: {
      use: "Use in third-trimester pregnancies at risk of antepartum stillbirth, interpreted by staff trained in fetal monitoring and ultrasound.",
      method: [
        "Each of the four ultrasound items and the NST scores 0 (abnormal) or 2 (normal).",
        "If all four ultrasound items score 2 (8/8), the NST may be skipped; any score of 8/10 with oligohydramnios still signals concern.",
      ],
      cautions: [
        "Amniotic fluid volume reflects chronic uteroplacental function, whereas the other four items reflect acute oxygenation.",
        "ACOG defines oligohydramnios as deepest vertical pocket <=2 cm and normal fluid as >2 cm; exactly 2.0 cm is classed as abnormal.",
      ],
    },
    references: [
      { text: "Manning FA, Platt LD, Sipos L. Am J Obstet Gynecol. 1980;136(6):787-795.", url: "https://pubmed.ncbi.nlm.nih.gov/7355965/" },
      { text: "ACOG Practice Bulletin No. 145: Antepartum Fetal Surveillance. Obstet Gynecol. 2014;124(1):182-192.", url: "https://pubmed.ncbi.nlm.nih.gov/24945455/" },
    ],
  },
];

export default calcs;
