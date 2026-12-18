import { num, pick, round, yes } from "../kit";
import type { Calc } from "../types";

const calcs: Calc[] = [
  {
    slug: "qsofa-score",
    name: "qSOFA (Quick SOFA) Score",
    description: "Screens adults outside the ICU with suspected infection for a high risk of hospital death.",
    category: "critical-care",
    alsoIn: ["medicine", "microbiology"],
    keywords: ["qsofa", "quick sofa", "sepsis", "sepsis-3", "infection", "mortality"],
    kind: "score",
    fields: [
      yes("ams", "Altered mental status", 1, { hint: "Glasgow Coma Scale below 15" }),
      yes("rr", "Respiratory rate 22 breaths/min or higher"),
      yes("sbp", "Systolic blood pressure 100 mmHg or lower"),
    ],
    bands: [
      {
        upTo: 1,
        tone: "ok",
        verdict: "Not high risk by qSOFA",
        detail: "Hospital mortality risk is lower, though infection can still progress. Reassess vital signs if clinical concern persists.",
      },
      {
        upTo: Infinity,
        tone: "alarm",
        verdict: "High risk of hospital death",
        detail: "Hospital mortality is 3 to 14 times higher than with a score below 2. Check for organ dysfunction and escalate care promptly.",
      },
    ],
    guide: {
      use: "Use at the bedside in adults with confirmed or suspected infection on a general ward, in the emergency department, or before hospital arrival.",
      method: [
        "Assign 1 point for each of the three clinical findings present, for a total from 0 to 3.",
        "A score of 2 or more flags a high risk of hospital death or an ICU stay of at least 3 days.",
      ],
      cautions: [
        "qSOFA predicts poor outcomes rather than diagnosing sepsis. Surviving Sepsis 2021 guidelines recommend against using it alone to screen for sepsis.",
        "The original derivation cohort defined altered mentation as GCS 13 or less, whereas the Sepsis-3 consensus document uses GCS below 15.",
      ],
    },
    references: [
      { text: "Seymour CW, Liu VX, Iwashyna TJ, et al. JAMA. 2016;315(8):762-774.", url: "https://jamanetwork.com/journals/jama/fullarticle/2492875" },
      { text: "Singer M, Deutschman CS, Seymour CW, et al. JAMA. 2016;315(8):801-810.", url: "https://pubmed.ncbi.nlm.nih.gov/26903338/" },
      { text: "Evans L, Rhodes A, Alhazzani W, et al. Crit Care Med. 2021;49(11):e1063-e1143." },
    ],
  },
  {
    slug: "rems-score",
    name: "Rapid Emergency Medicine Score (REMS)",
    description: "Estimates in-hospital mortality in non-surgical adults arriving at the emergency department.",
    category: "critical-care",
    alsoIn: ["medicine", "physiology"],
    keywords: ["rems", "rapid emergency medicine score", "mortality", "triage", "emergency"],
    kind: "score",
    fields: [
      pick("age", "Age (years)", [
        ["Below 45", 0],
        ["45 to 54", 2],
        ["55 to 64", 3],
        ["65 to 74", 5],
        ["Above 74", 6],
      ]),
      pick(
        "map",
        "Mean arterial pressure (mmHg)",
        [
          ["Above 159", 4],
          ["130 to 159", 3],
          ["110 to 129", 2],
          ["70 to 109", 0],
          ["50 to 69", 2],
          ["49 or lower", 4],
        ],
        { initial: 3 },
      ),
      pick(
        "hr",
        "Heart rate (beats/min)",
        [
          ["Above 179", 4],
          ["140 to 179", 3],
          ["110 to 139", 2],
          ["70 to 109", 0],
          ["55 to 69", 2],
          ["40 to 54", 3],
          ["39 or lower", 4],
        ],
        { initial: 3 },
      ),
      pick(
        "resp",
        "Respiratory rate (breaths/min)",
        [
          ["Above 49", 4],
          ["35 to 49", 3],
          ["25 to 34", 1],
          ["12 to 24", 0],
          ["10 to 11", 1],
          ["6 to 9", 2],
          ["5 or lower", 4],
        ],
        { initial: 3 },
      ),
      pick(
        "o2",
        "Peripheral oxygen saturation (SpO₂)",
        [
          ["Below 75%", 4],
          ["75% to 85%", 3],
          ["86% to 89%", 1],
          ["Above 89%", 0],
        ],
        { initial: 3 },
      ),
      pick(
        "gcs",
        "Glasgow Coma Scale",
        [
          ["Below 5", 4],
          ["5 to 7", 3],
          ["8 to 10", 2],
          ["11 to 13", 1],
          ["Above 13", 0],
        ],
        { initial: 4 },
      ),
    ],
    bands: [
      { upTo: 2, tone: "ok", verdict: "Very low mortality risk", detail: "Observed hospital mortality was about 0%." },
      { upTo: 5, tone: "ok", verdict: "Low mortality risk", detail: "Observed hospital mortality was about 1%." },
      { upTo: 9, tone: "caution", verdict: "Mildly raised mortality risk", detail: "Observed hospital mortality was about 3%." },
      { upTo: 11, tone: "elevated", verdict: "Moderate mortality risk", detail: "Observed hospital mortality was about 4%, with risk rising sharply above 10." },
      { upTo: 13, tone: "elevated", verdict: "Substantial mortality risk", detail: "Observed hospital mortality was about 10%." },
      { upTo: 15, tone: "alarm", verdict: "High mortality risk", detail: "Observed hospital mortality was about 17%." },
      { upTo: 17, tone: "alarm", verdict: "Very high mortality risk", detail: "Observed hospital mortality was about 38%." },
      { upTo: 19, tone: "alarm", verdict: "Critical mortality risk", detail: "Observed hospital mortality was about 75%." },
      { upTo: 21, tone: "alarm", verdict: "Critical mortality risk", detail: "Observed hospital mortality was about 56% in this small high-score subgroup." },
      { upTo: 23, tone: "alarm", verdict: "Critical mortality risk", detail: "Observed hospital mortality was about 66% in this small high-score subgroup." },
      { upTo: Infinity, tone: "alarm", verdict: "Extreme mortality risk", detail: "Observed hospital mortality reached 100% at scores of 24 to 26." },
    ],
    guide: {
      use: "Use on emergency department arrival for non-surgical adults to gauge acute illness severity and hospital mortality risk.",
      method: [
        "Sum points from age (0 to 6) and five physiological measures (0 to 4 each), for a maximum of 26.",
        "Each 1-point rise carried an odds ratio of 1.40 for hospital death in the original cohort.",
      ],
      cautions: [
        "Not validated in children or surgical trauma cohorts.",
        "Fewer than 0.3% of patients scored above 19, explaining why observed band mortality dips slightly above 19.",
      ],
    },
    references: [
      { text: "Olsson T, Terent A, Lind L. J Intern Med. 2004;255(5):579-587.", url: "https://www.ncbi.nlm.nih.gov/pubmed/15078500" },
    ],
  },
  {
    slug: "rapid-shallow-breathing-index",
    name: "Rapid Shallow Breathing Index (RSBI)",
    description: "Assesses readiness for weaning from mechanical ventilation using respiratory rate and tidal volume.",
    category: "critical-care",
    alsoIn: ["pulmonology", "physiology", "anesthesia"],
    keywords: ["rsbi", "rapid shallow breathing index", "tobin index", "extubation", "weaning", "ventilator"],
    kind: "equation",
    fields: [
      num("f", "Respiratory rate", "breaths", 1, 80, { hint: "Measured during spontaneous breathing" }),
      num("vt", "Tidal volume", "litres", 0.05, 3, { hint: "In litres, or switch unit to mL" }),
    ],
    compute: ({ f, vt }) => {
      const rsbi = round(f / vt, 1);
      if (rsbi < 105) {
        return {
          value: rsbi,
          unit: "breaths/min/L",
          tone: "ok",
          verdict: "Favourable for weaning (<105)",
          detail: "In the original cohort, a value below 105 had 97% sensitivity for successful extubation when clinical weaning criteria were met.",
        };
      }
      if (rsbi === 105) {
        return {
          value: rsbi,
          unit: "breaths/min/L",
          tone: "caution",
          verdict: "Borderline (at the 105 threshold)",
          detail: "The 1991 study did not classify 105 as positive or negative; weigh spontaneous breathing trial tolerance and clinical context.",
        };
      }
      return {
        value: rsbi,
        unit: "breaths/min/L",
        tone: "elevated",
        verdict: "Higher risk of weaning failure (>105)",
        detail: "Rapid, shallow breathing suggests fatigue or readiness issues, though small endotracheal tubes and female sex can raise RSBI independently.",
      };
    },
    guide: {
      use: "Calculate during a spontaneous breathing trial in intubated adults who already meet general criteria for ventilator liberation.",
      method: ["RSBI = respiratory rate (breaths/min) ÷ tidal volume (L)."],
      cautions: [
        "Only valid during unassisted or minimally supported spontaneous breathing, not mandatory ventilator modes.",
        "Never use RSBI in isolation; combine it with mental status, airway protection, secretions, and oxygenation.",
      ],
    },
    references: [
      { text: "Yang KL, Tobin MJ. N Engl J Med. 1991;324(21):1445-1450.", url: "https://www.nejm.org/doi/full/10.1056/NEJM199105233242101" },
      { text: "Bien Udos S, Souza GF, Campos ES, et al. J Phys Ther Sci. 2015;27(12):3723-3727.", url: "https://www.ncbi.nlm.nih.gov/pubmed/26834339" },
    ],
  },
  {
    slug: "resp-score",
    name: "RESP (Respiratory ECMO Survival Prediction) Score",
    description: "Estimates hospital survival for adults starting ECMO for severe acute respiratory failure.",
    category: "critical-care",
    alsoIn: ["pulmonology", "surgery", "medicine"],
    keywords: ["resp score", "ecmo", "vv ecmo", "respiratory failure", "ards", "survival"],
    kind: "score",
    fields: [
      pick("age", "Age (years)", [
        ["18 to 49", 0],
        ["50 to 59", -2],
        ["60 or older", -3],
      ]),
      yes("status", "Immunocompromised at ECMO start", -2, { hint: "Any malignancy, solid organ transplant, HIV or cirrhosis" }),
      pick("venti", "Mechanical ventilation before ECMO", [
        ["More than 7 days", 0],
        ["48 hours to 7 days", 1],
        ["Less than 48 hours", 3],
      ]),
      pick("diag", "Primary respiratory diagnosis", [
        ["Viral pneumonia", 3],
        ["Bacterial pneumonia", 3],
        ["Asthma", 11],
        ["Trauma or burn", 3],
        ["Aspiration pneumonitis", 5],
        ["Other acute respiratory diagnosis", 1],
        ["Non-respiratory or chronic respiratory diagnosis", 0],
      ]),
      yes("cns", "History of central nervous system dysfunction", -7, { hint: "Neurotrauma, stroke, encephalopathy, cerebral embolism or seizures" }),
      yes("acute", "Acute non-pulmonary infection", -3, { hint: "Bacterial, viral, fungal or parasitic infection outside the lungs" }),
      yes("ecmo", "Neuromuscular blockade before ECMO", 1),
      yes("nitric", "Inhaled nitric oxide before ECMO", -1),
      yes("bicarb", "Bicarbonate infusion before ECMO", -2),
      yes("cardiac", "Cardiac arrest before ECMO", -2),
      yes("pa", "PaCO₂ 75 mmHg (10 kPa) or higher", -1),
      yes("peak", "Peak inspiratory pressure 42 cmH₂O (4.1 kPa) or higher", -1),
    ],
    bands: [
      { upTo: -6, tone: "alarm", verdict: "Risk class V", detail: "Estimated survival to hospital discharge is about 18%." },
      { upTo: -2, tone: "alarm", verdict: "Risk class IV", detail: "Estimated survival to hospital discharge is about 33%." },
      { upTo: 2, tone: "elevated", verdict: "Risk class III", detail: "Estimated survival to hospital discharge is about 57%." },
      { upTo: 5, tone: "caution", verdict: "Risk class II", detail: "Estimated survival to hospital discharge is about 76%." },
      { upTo: Infinity, tone: "ok", verdict: "Risk class I", detail: "Estimated survival to hospital discharge is about 92%." },
    ],
    guide: {
      use: "Use for adults receiving veno-venous or veno-arterial ECMO for acute respiratory failure.",
      method: [
        "Add the positive and negative points across age, ventilation duration, diagnosis, pre-ECMO support, and organ dysfunction.",
        "Map the total to risk classes I (≥6) through V (≤−6).",
      ],
      cautions: [
        "Do not apply to VA-ECMO initiated for cardiogenic shock; use the SAVE score for that indication.",
        "Predicts survival to discharge only, not long-term neurological outcome, and prone positioning was not captured in derivation.",
      ],
    },
    references: [
      { text: "Schmidt M, Bailey M, Sheldrake J, et al. Am J Respir Crit Care Med. 2014;189(11):1374-1382.", url: "https://www.ncbi.nlm.nih.gov/pubmed/24693864" },
      { text: "Brunet J, Valette X, Buklas D, et al. Respir Care. 2017;62(7):912-919.", url: "https://www.ncbi.nlm.nih.gov/pubmed/28536282" },
    ],
  },
  {
    slug: "rescue-ihca-score",
    name: "RESCUE-IHCA Score",
    description: "Scores pre-cannulation risk factors for in-hospital mortality after ECPR for in-hospital cardiac arrest.",
    category: "critical-care",
    alsoIn: ["cardiology", "surgery", "medicine"],
    keywords: ["rescue-ihca", "ecpr", "ecmo", "cardiac arrest", "ihca", "mortality"],
    kind: "score",
    fields: [
      num("age", "Age", "years", 18, 100),
      yes("renal", "Pre-existing renal insufficiency", 8),
      pick("time", "Time of arrest", [
        ["7:00 AM to 2:59 PM", 0],
        ["3:00 PM to 10:59 PM", 4],
        ["11:00 PM to 6:59 AM", 13],
      ]),
      pick("illness", "Illness category", [
        ["Surgical cardiac", -11],
        ["Surgical non-cardiac", -6],
        ["Medical cardiac", -2],
        ["Medical non-cardiac", 0],
      ]),
      pick("rhythm", "Presenting rhythm", [
        ["Ventricular fibrillation", -8],
        ["Pulseless ventricular tachycardia or initial pulse", -5],
        ["Pulseless electrical activity", -1],
        ["Asystole", 0],
      ]),
      num("duration", "Duration of cardiac arrest", "minutes", 1, 180),
    ],
    compute: ({ age, renal, time, illness, rhythm, duration }) => {
      const agePts = age <= 20 ? 2 : 2 + Math.floor((age - 20) / 10) * 2;
      const durationPts = Math.floor(duration / 10) * 2;
      const total = agePts + renal + time + illness + rhythm + durationPts;
      return {
        value: total,
        unit: "points",
        tone: "info",
        verdict: "RESCUE-IHCA point total",
        detail: "Higher scores correspond to higher predicted hospital mortality across the published range (roughly -15 to +40).",
        rows: [
          ["Age points", `${agePts}`],
          ["Arrest duration points", `${durationPts}`],
        ],
      };
    },
    guide: {
      use: "Use after cannulation in adults who have received ECPR for an in-hospital cardiac arrest.",
      method: [
        "Age adds 2 points at 20 years or younger plus 2 points per additional 10 years; arrest duration adds 2 points per 10 minutes.",
        "Add the points for renal insufficiency, time of day, illness category, and initial rhythm.",
      ],
      cautions: [
        "Predicted hospital mortality percentage is not computed here because the exact Bayesian intercept and probability mapping from Tonna 2022 could not be verified from open sources.",
        "Age and arrest duration are stepped by completed 10-year and 10-minute increments here, as the exact continuous vs stepped rule could not be confirmed.",
        "Intended for post-cannulation prognosis, not as a stand-alone rule to withhold ECPR, and does not predict neurological outcome.",
      ],
    },
    references: [
      { text: "Tonna JE, Selzman CH, Girotra S, et al. JACC Cardiovasc Interv. 2022;15(3):237-247.", url: "https://pubmed.ncbi.nlm.nih.gov/35033471/" },
    ],
  },
  {
    slug: "roth-score",
    name: "Roth Score for Hypoxia Screening",
    description: "Screens for possible hypoxia from a patient's single-breath counting number and duration when oximetry is unavailable.",
    category: "pulmonology",
    alsoIn: ["critical-care", "medicine", "community-medicine"],
    keywords: ["roth score", "hypoxia", "hypoxaemia", "hypoxemia", "dyspnoea", "dyspnea", "breath count"],
    kind: "criteria",
    fields: [
      num("max", "Highest number reached in one breath", "none", 1, 30, {
        hint: "Ask the patient to take a deep breath and count from 1 to 30 as fast as possible",
      }),
      num("total", "Time counted before next breath", "seconds", 0.5, 60, {
        hint: "Seconds elapsed until reaching 30 or needing another breath",
      }),
    ],
    compute: ({ max, total }) => {
      const rows: [string, string][] = [
        ["Count reached", `${round(max)} of 30`],
        ["Counting time", `${round(total, 1)} s`],
      ];
      if (max < 7 || total < 5) {
        return {
          value: "Screen positive (<90% SpO₂)",
          tone: "alarm",
          verdict: "Suggests SpO₂ may be below 90%",
          detail: "In Chorin 2016, a count below 7 had 87% sensitivity and counting time under 5 s had 82% sensitivity for SpO₂ < 90%.",
          rows,
        };
      }
      if (max < 10 || total < 7) {
        return {
          value: "Screen positive (<95% SpO₂)",
          tone: "elevated",
          verdict: "Suggests SpO₂ may be below 95%",
          detail: "In Chorin 2016, a count below 10 had 91% sensitivity and counting time under 7 s had 83% sensitivity for SpO₂ < 95%.",
          rows,
        };
      }
      return {
        value: "Screen negative",
        tone: "ok",
        verdict: "Less suggestive of hypoxia",
        detail: "Does not exclude hypoxia; assess breathing effort, speech, and clinical risk directly.",
        rows,
      };
    },
    guide: {
      use: "Use only when pulse oximetry or an in-person exam is unavailable to screen a dyspnoeic patient remotely.",
      method: [
        "Count below 7 or duration under 5 seconds flags possible SpO₂ below 90%.",
        "Count 7 to 9 or duration 5 to under 7 seconds flags possible SpO₂ below 95%.",
      ],
      cautions: [
        "Derived in 93 patients with controls and not externally validated; never substitute it for pulse oximetry when oximetry is available.",
        "The original table left count 10 and time 7 s uncategorised; here values of 10 or more and 7 s or more fall in the negative group.",
      ],
    },
    references: [
      { text: "Chorin E, Padegimas A, Havakuk O, et al. Clin Cardiol. 2016;39(11):636-639.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6490799/pdf/CLC-39-636.pdf" },
    ],
  },
  {
    slug: "rox-index",
    name: "ROX Index for High-Flow Nasal Cannula",
    description: "Predicts high-flow nasal cannula success or need for intubation from SpO₂, FiO₂ and respiratory rate.",
    category: "critical-care",
    alsoIn: ["pulmonology", "physiology", "medicine"],
    keywords: ["rox index", "hfnc", "high flow nasal cannula", "intubation", "respiratory failure"],
    kind: "equation",
    fields: [
      num("spo2", "Oxygen saturation (SpO₂)", "percent", 50, 100),
      num("fio2", "Inspired oxygen (FiO₂)", "percent", 21, 100, { hint: "21% on room air, up to 100%" }),
      num("rr", "Respiratory rate", "breaths", 4, 70),
    ],
    compute: ({ spo2, fio2, rr }) => {
      const sfRatio = spo2 / (fio2 / 100);
      const rox = round(sfRatio / rr, 2);
      const rows: [string, string][] = [["SpO₂ / FiO₂ ratio", `${round(sfRatio)}`]];
      if (rox >= 4.88) {
        return {
          value: rox,
          tone: "ok",
          verdict: "Low risk of HFNC failure",
          detail: "Values of 4.88 or higher at 2, 6 or 12 hours predict successful high-flow nasal cannula therapy.",
          rows,
        };
      }
      if (rox >= 3.85) {
        return {
          value: rox,
          tone: "caution",
          verdict: "Indeterminate zone (3.85 to 4.87)",
          detail: "Optimise HFNC flow and interface fit, treat reversible causes, and repeat the ROX index in 1 to 2 hours.",
          rows,
        };
      }
      return {
        value: rox,
        tone: "alarm",
        verdict: "High risk of HFNC failure",
        detail: "Below 3.85 at 12 hours (or <2.85 at 2 hours and <3.47 at 6 hours) warns of likely failure; prepare for intubation.",
        rows,
      };
    },
    guide: {
      use: "Recalculate serially at 2, 6 and 12 hours after starting high-flow nasal cannula for acute hypoxaemic respiratory failure.",
      method: ["ROX index = (SpO₂ ÷ FiO₂ fraction) ÷ respiratory rate (breaths/min)."],
      cautions: [
        "Validated in pneumonia-related hypoxaemic respiratory failure; trends over time matter more than a single reading.",
        "Always interpret alongside work of breathing, mental status, and haemodynamic stability.",
      ],
    },
    references: [
      { text: "Roca O, Messika J, Caralt B, et al. J Crit Care. 2016;35:200-205." },
      { text: "Roca O, Caralt B, Messika J, et al. Am J Respir Crit Care Med. 2019;199(11):1368-1376.", url: "https://www.ncbi.nlm.nih.gov/pubmed/30576221" },
    ],
  },
];

export default calcs;
