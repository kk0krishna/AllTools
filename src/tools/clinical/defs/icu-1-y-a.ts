import { num, pick, round, yes } from "../kit";
import type { Calc, Outcome } from "../types";

const MALLAMPATI_OUTCOMES: readonly Outcome[] = [
  { value: "Class I", tone: "ok", verdict: "Easy laryngoscopy expected", detail: "Full view of soft palate, fauces, uvula and tonsillar pillars." },
  { value: "Class II", tone: "ok", verdict: "Usually straightforward laryngoscopy", detail: "Soft palate, fauces and most of the uvula remain visible; pillars are obscured." },
  { value: "Class III", tone: "caution", verdict: "Moderate difficulty predicted", detail: "Only the soft palate and base of the uvula are visible." },
  { value: "Class IV", tone: "alarm", verdict: "Difficult laryngoscopy predicted", detail: "Soft palate is obscured completely; only the hard palate is seen." },
];

// Kaiser Permanente 0.5 per 1,000 baseline incidence logistic regression coefficients (Puopolo 2011; Kuzniewicz 2016).
const EOS_INTERCEPT = 40.5656;
const EOS_COEFF = {
  ga: -6.9325,
  gaSq: 0.0877,
  tempF: 0.868,
  trom: 1.2256,
  gbsPos: 0.5771,
  gbsUnk: 0.0427,
  abxBroad4: -1.1861,
  abxBroad2: -1.0488,
  abxGbs2: -1.0488,
} as const;

const EOS_EXAM_LR = {
  well: 0.41,
  equivocal: 5,
  illness: 21.2,
} as const;

function newsTier(total: number, hasRedScore: boolean): Outcome {
  if (total >= 7) {
    return {
      value: total,
      unit: "points",
      tone: "alarm",
      verdict: "High clinical risk",
      detail: "Continuous vital-sign monitoring and urgent critical care review; consider transfer to higher-level care.",
    };
  }
  if (total >= 5) {
    return {
      value: total,
      unit: "points",
      tone: "elevated",
      verdict: "Medium clinical risk",
      detail: "At least hourly observations and urgent assessment by a ward doctor or acute care nurse.",
    };
  }
  if (hasRedScore) {
    return {
      value: total,
      unit: "points",
      tone: "caution",
      verdict: "Low-medium clinical risk (single parameter 3)",
      detail: "At least hourly observations and urgent review by a ward doctor to decide on escalation.",
    };
  }
  if (total >= 1) {
    return {
      value: total,
      unit: "points",
      tone: "ok",
      verdict: "Low clinical risk",
      detail: "Observe at least every 4 to 6 hours; registered nurse to decide whether escalation is needed.",
    };
  }
  return {
    value: 0,
    unit: "points",
    tone: "ok",
    verdict: "Low clinical risk",
    detail: "Continue routine observations at least every 12 hours.",
  };
}

const calcs: Calc[] = [
  {
    slug: "mews-score",
    name: "Modified Early Warning Score (MEWS)",
    description: "Bedside physiological track-and-trigger score to flag adult inpatients at risk of clinical deterioration.",
    category: "critical-care",
    alsoIn: ["medicine", "cardiology", "surgery", "physiology"],
    keywords: ["mews", "early warning score", "deterioration", "icu admission", "vital signs"],
    kind: "score",
    fields: [
      pick(
        "systolic_bp",
        "Systolic blood pressure",
        [
          ["70 mmHg or less", 3],
          ["71 to 80 mmHg", 2],
          ["81 to 100 mmHg", 1],
          ["101 to 199 mmHg", 0],
          ["200 mmHg or more", 2],
        ],
        { initial: 3 },
      ),
      pick(
        "heart_rate",
        "Heart rate",
        [
          ["40 beats/min or less", 2],
          ["41 to 50 beats/min", 1],
          ["51 to 100 beats/min", 0],
          ["101 to 110 beats/min", 1],
          ["111 to 129 beats/min", 2],
          ["130 beats/min or more", 3],
        ],
        { initial: 2 },
      ),
      pick(
        "respiratory_rate",
        "Respiratory rate",
        [
          ["Below 9 breaths/min", 2],
          ["9 to 14 breaths/min", 0],
          ["15 to 20 breaths/min", 1],
          ["21 to 29 breaths/min", 2],
          ["30 breaths/min or more", 3],
        ],
        { initial: 1 },
      ),
      pick(
        "temperature",
        "Body temperature",
        [
          ["Below 35.0 °C (95.0 °F)", 2],
          ["35.0 to 38.4 °C (95.0 to 101.1 °F)", 0],
          ["38.5 °C (101.3 °F) or higher", 2],
        ],
        { initial: 1 },
      ),
      pick(
        "avpu_score",
        "Consciousness (AVPU)",
        [
          ["Alert", 0],
          ["Responds to voice", 1],
          ["Responds to pain", 2],
          ["Unresponsive", 3],
        ],
        { initial: 0 },
      ),
    ],
    compute: ({ systolic_bp, heart_rate, respiratory_rate, temperature, avpu_score }) => {
      const scores = [systolic_bp, heart_rate, respiratory_rate, temperature, avpu_score];
      const total = scores.reduce((acc, n) => acc + n, 0);
      const maxSingle = Math.max(...scores);
      if (total >= 5) {
        return {
          value: total,
          unit: "points",
          tone: "alarm",
          verdict: "High risk of deterioration",
          detail: "Scores of 5 or more carry higher odds of ICU admission (OR 10.9) and death (OR 5.4). Escalate assessment promptly.",
        };
      }
      if (maxSingle === 3) {
        return {
          value: total,
          unit: "points",
          tone: "elevated",
          verdict: "Single parameter at 3: consider higher care",
          detail: "Total is under 5, but any parameter scoring 3 warrants prompt medical review.",
        };
      }
      if (total >= 3) {
        return {
          value: total,
          unit: "points",
          tone: "caution",
          verdict: "Borderline score: monitor closely",
          detail: "Increase observation frequency and watch for a rising trend.",
        };
      }
      return {
        value: total,
        unit: "points",
        tone: "ok",
        verdict: "Low risk",
        detail: "Continue routine ward monitoring alongside clinical assessment.",
      };
    },
    guide: {
      use: "Use on adult hospital wards for routine vital-sign screening and early recognition of acute deterioration.",
      method: [
        "Score each of the five physiological domains from 0 to 3 and add them together.",
        "Total 5 or more signals high risk; any single parameter of 3 also prompts escalation review.",
      ],
      cautions: [
        "Many hospitals use local adaptations or have replaced MEWS with NEWS2.",
        "Does not replace bedside judgement when a patient looks unwell despite a low score.",
      ],
    },
    references: [
      { text: "Subbe CP, Kruger M, Rutherford P, Gemmel L. QJM. 2001;94(10):521-526.", url: "https://pubmed.ncbi.nlm.nih.gov/11588210/" },
    ],
  },
  {
    slug: "modified-mallampati",
    name: "Modified Mallampati Classification",
    description: "Pre-intubation airway grading from visible oropharyngeal structures to estimate laryngoscopy difficulty.",
    category: "anesthesia",
    alsoIn: ["critical-care", "surgery", "pulmonology", "anatomy"],
    keywords: ["mallampati", "airway", "difficult intubation", "laryngoscopy", "anesthesia", "anaesthesia"],
    kind: "scale",
    fields: [
      pick("classm", "Structures visible with mouth open and tongue protruded", [
        ["Soft palate, fauces, uvula and tonsillar pillars visible", 1],
        ["Soft palate, fauces and most of uvula visible; pillars obscured", 2],
        ["Soft palate and base of uvula visible", 3],
        ["Only hard palate visible; soft palate obscured", 4],
      ]),
    ],
    compute: ({ classm }) => MALLAMPATI_OUTCOMES[classm - 1],
    guide: {
      use: "Examine the seated patient with mouth opened maximally and tongue protruded without phonation before airway management.",
      method: ["Assign Class I to IV from the furthest posterior pharyngeal structures seen."],
      cautions: [
        "Has modest sensitivity alone; combine with thyromental distance, neck mobility and mouth opening.",
        "A low grade does not guarantee an easy intubation.",
      ],
    },
    references: [
      { text: "Samsoon GL, Young JR. Anaesthesia. 1987;42(5):487-490.", url: "https://pubmed.ncbi.nlm.nih.gov/3592174/" },
      { text: "Mallampati SR, Gatt SP, Gugino LD, et al. Can Anaesth Soc J. 1985;32(4):429-434.", url: "https://pubmed.ncbi.nlm.nih.gov/4027773/" },
      { text: "Lee A, Fan LT, Gin T, Karmakar MK, Ngan Kee WD. Anesth Analg. 2006;102(6):1867-1878.", url: "https://pubmed.ncbi.nlm.nih.gov/16717341/" },
    ],
  },
  {
    slug: "murray-lung-injury-score",
    name: "Murray Lung Injury Score",
    description: "Grades acute lung injury and ARDS severity from oxygenation, radiology, PEEP and compliance, used in ECMO screening.",
    category: "critical-care",
    alsoIn: ["pulmonology", "medicine", "physiology", "surgery"],
    keywords: ["murray score", "lung injury score", "ards", "ecmo", "acute lung injury"],
    kind: "equation",
    fields: [
      pick("cxr", "Alveolar consolidation on chest X-ray", [
        ["Not recorded", 5],
        ["No consolidation", 0],
        ["1 quadrant", 1],
        ["2 quadrants", 2],
        ["3 quadrants", 3],
        ["4 quadrants", 4],
      ]),
      pick("ratio", "PaO₂/FiO₂ ratio", [
        ["Not recorded", 5],
        ["300 or higher", 0],
        ["225 to 299", 1],
        ["175 to 224", 2],
        ["100 to 174", 3],
        ["Below 100", 4],
      ]),
      pick("peep", "PEEP (cmH₂O)", [
        ["Not recorded", 5],
        ["5 or less", 0],
        ["6 to 8", 1],
        ["9 to 11", 2],
        ["12 to 14", 3],
        ["15 or more", 4],
      ]),
      pick("comp", "Respiratory compliance, Vt / (PIP - PEEP), mL/cmH₂O", [
        ["Not recorded", 5],
        ["80 or more", 0],
        ["60 to 79", 1],
        ["40 to 59", 2],
        ["20 to 39", 3],
        ["19 or less", 4],
      ]),
    ],
    compute: ({ cxr, ratio, peep, comp }) => {
      const scored = [cxr, ratio, peep, comp].filter((v) => v !== 5);
      if (scored.length === 0) {
        return {
          value: "No data",
          tone: "info",
          verdict: "Score at least one component",
          detail: "Select a recorded value for at least one of the four lung injury domains.",
        };
      }
      const total = scored.reduce((acc, n) => acc + n, 0);
      const mean = round(total / scored.length, 2);
      const rows: [string, string][] = [["Components scored", `${scored.length} of 4`]];
      if (mean === 0) {
        return { value: mean, unit: "points", tone: "ok", verdict: "No lung injury", rows };
      }
      if (mean <= 2.5) {
        return { value: mean, unit: "points", tone: "elevated", verdict: "Mild to moderate lung injury", rows };
      }
      return {
        value: mean,
        unit: "points",
        tone: "alarm",
        verdict: mean >= 3 ? "Severe lung injury (ARDS): consider ECMO referral" : "Severe lung injury (ARDS)",
        detail: mean >= 3 ? "A score of 3.0 or above met CESAR trial entry criteria for ECMO consideration." : "Scores above 2.5 indicate severe ARDS.",
        rows,
      };
    },
    guide: {
      use: "Use in acute hypoxaemic respiratory failure to grade ARDS severity and support ECMO referral discussions.",
      method: [
        "Score each available domain from 0 to 4, then divide the sum by the number of domains scored.",
        "0 indicates no injury, 0.1 to 2.5 mild-to-moderate injury, and above 2.5 severe ARDS.",
      ],
      cautions: [
        "Not a standalone rule for ECMO candidacy; weigh age, comorbidities, ventilator duration and reversibility.",
        "Not validated for cardiac failure ECMO selection.",
      ],
    },
    references: [
      { text: "Murray JF, Matthay MA, Luce JM, Flick MR. Am Rev Respir Dis. 1988;138(3):720-723.", url: "https://pubmed.ncbi.nlm.nih.gov/3202424/" },
      { text: "Peek GJ, Mugford M, Tiruvoipati R, et al. Lancet. 2009;374(9698):1351-1363.", url: "https://pubmed.ncbi.nlm.nih.gov/19762075/" },
    ],
  },
  {
    slug: "news2-score",
    name: "National Early Warning Score 2 (NEWS2)",
    description: "Standardised adult acute-illness severity score with a dedicated SpO₂ scale for hypercapnic respiratory failure.",
    category: "critical-care",
    alsoIn: ["medicine", "pulmonology", "surgery", "physiology"],
    keywords: ["news2", "early warning score", "hypercapnia", "sepsis screening", "rcp"],
    kind: "criteria",
    fields: [
      pick(
        "resp",
        "Respiratory rate",
        [
          ["8 breaths/min or less", 3],
          ["9 to 11 breaths/min", 1],
          ["12 to 20 breaths/min", 0],
          ["21 to 24 breaths/min", 2],
          ["25 breaths/min or more", 3],
        ],
        { initial: 2 },
      ),
      yes("failure", "Documented hypercapnic respiratory failure (use Scale 2)", 1, {
        hint: "Use Scale 2 only when a clinician specifies a target SpO₂ of 88 to 92%",
      }),
      pick(
        "scale1",
        "SpO₂ (Scale 1: standard)",
        [
          ["91% or less", 3],
          ["92 to 93%", 2],
          ["94 to 95%", 1],
          ["96% or higher", 0],
        ],
        { initial: 3, when: (v) => v.failure === 0 },
      ),
      pick(
        "scale2",
        "SpO₂ (Scale 2: hypercapnic target)",
        [
          ["83% or less", 3],
          ["84 to 85%", 2],
          ["86 to 87%", 1],
          ["88 to 92%, or 93% or higher on air", 0],
          ["93 to 94% on oxygen", 1],
          ["95 to 96% on oxygen", 2],
          ["97% or higher on oxygen", 3],
        ],
        { initial: 3, when: (v) => v.failure === 1 },
      ),
      pick(
        "room",
        "Inspired gas",
        [
          ["Supplemental oxygen", 2],
          ["Room air", 0],
        ],
        { initial: 1 },
      ),
      pick(
        "temp",
        "Body temperature",
        [
          ["35.0 °C (95.0 °F) or lower", 3],
          ["35.1 to 36.0 °C (95.1 to 96.8 °F)", 1],
          ["36.1 to 38.0 °C (96.9 to 100.4 °F)", 0],
          ["38.1 to 39.0 °C (100.5 to 102.2 °F)", 1],
          ["39.1 °C (102.3 °F) or higher", 2],
        ],
        { initial: 2 },
      ),
      pick(
        "bp",
        "Systolic blood pressure",
        [
          ["90 mmHg or less", 3],
          ["91 to 100 mmHg", 2],
          ["101 to 110 mmHg", 1],
          ["111 to 219 mmHg", 0],
          ["220 mmHg or more", 3],
        ],
        { initial: 3 },
      ),
      pick(
        "pulse",
        "Heart rate",
        [
          ["40 beats/min or less", 3],
          ["41 to 50 beats/min", 1],
          ["51 to 90 beats/min", 0],
          ["91 to 110 beats/min", 1],
          ["111 to 130 beats/min", 2],
          ["131 beats/min or more", 3],
        ],
        { initial: 2 },
      ),
      pick(
        "acvpu",
        "Consciousness (ACVPU)",
        [
          ["Alert", 0],
          ["New confusion, voice, pain or unresponsive", 3],
        ],
        { initial: 0 },
      ),
    ],
    compute: ({ resp, failure, scale1, scale2, room, temp, bp, pulse, acvpu }) => {
      const spo2 = failure === 1 ? scale2 : scale1;
      const total = resp + spo2 + room + temp + bp + pulse + acvpu;
      const hasRedScore = [resp, spo2, temp, bp, pulse, acvpu].some((s) => s === 3);
      const outcome = newsTier(total, hasRedScore);
      return { ...outcome, rows: [["SpO₂ scale", failure === 1 ? "Scale 2 (hypercapnic)" : "Scale 1 (standard)"]] };
    },
    guide: {
      use: "Use in patients aged 16 years or older across prehospital, emergency and ward care to detect acute illness severity and guide escalation.",
      method: [
        "Score six physiological observations plus 2 points for any supplemental oxygen.",
        "Use SpO₂ Scale 2 only when hypercapnic respiratory failure with an 88 to 92% target is confirmed.",
        "Total 0 to 4 is low risk (unless a single parameter scores 3), 5 to 6 medium, and 7 or above high.",
      ],
      cautions: [
        "Do not use in pregnancy or patients under 16 years.",
        "May be unreliable in spinal cord injury because autonomic responses are blunted.",
      ],
    },
    references: [
      {
        text: "Royal College of Physicians. National Early Warning Score (NEWS) 2: Standardising the assessment of acute-illness severity in the NHS. 2017.",
        url: "https://www.rcplondon.ac.uk/projects/outputs/national-early-warning-score-news-2",
      },
    ],
  },
  {
    slug: "news-score",
    name: "National Early Warning Score (NEWS)",
    description: "Original 2012 Royal College of Physicians bedside score for grading acute illness severity in adults.",
    category: "critical-care",
    alsoIn: ["medicine", "pulmonology", "surgery"],
    keywords: ["news", "early warning score", "rcp 2012", "red score", "vital signs"],
    kind: "score",
    fields: [
      pick(
        "respiratory_rate",
        "Respiratory rate",
        [
          ["8 breaths/min or less", 3],
          ["9 to 11 breaths/min", 1],
          ["12 to 20 breaths/min", 0],
          ["21 to 24 breaths/min", 2],
          ["25 breaths/min or more", 3],
        ],
        { initial: 2 },
      ),
      pick(
        "oxygen",
        "Oxygen saturation (SpO₂)",
        [
          ["91% or less", 3],
          ["92 to 93%", 2],
          ["94 to 95%", 1],
          ["96% or higher", 0],
        ],
        { initial: 3 },
      ),
      yes("oxygen_supplemental", "Receiving supplemental oxygen", 2),
      pick(
        "temperature",
        "Body temperature",
        [
          ["35.0 °C (95.0 °F) or lower", 3],
          ["35.1 to 36.0 °C (95.1 to 96.8 °F)", 1],
          ["36.1 to 38.0 °C (96.9 to 100.4 °F)", 0],
          ["38.1 to 39.0 °C (100.5 to 102.2 °F)", 1],
          ["39.1 °C (102.3 °F) or higher", 2],
        ],
        { initial: 2 },
      ),
      pick(
        "systolic_bp",
        "Systolic blood pressure",
        [
          ["90 mmHg or less", 3],
          ["91 to 100 mmHg", 2],
          ["101 to 110 mmHg", 1],
          ["111 to 219 mmHg", 0],
          ["220 mmHg or more", 3],
        ],
        { initial: 3 },
      ),
      pick(
        "heart_rate",
        "Heart rate",
        [
          ["40 beats/min or less", 3],
          ["41 to 50 beats/min", 1],
          ["51 to 90 beats/min", 0],
          ["91 to 110 beats/min", 1],
          ["111 to 130 beats/min", 2],
          ["131 beats/min or more", 3],
        ],
        { initial: 2 },
      ),
      pick(
        "avpu_score",
        "Consciousness (AVPU)",
        [
          ["Alert", 0],
          ["Responds to voice, pain or unresponsive", 3],
        ],
        { initial: 0 },
      ),
    ],
    compute: ({ respiratory_rate, oxygen, oxygen_supplemental, temperature, systolic_bp, heart_rate, avpu_score }) => {
      const total = respiratory_rate + oxygen + oxygen_supplemental + temperature + systolic_bp + heart_rate + avpu_score;
      const hasRedScore = [respiratory_rate, oxygen, temperature, systolic_bp, heart_rate, avpu_score].some((s) => s === 3);
      return newsTier(total, hasRedScore);
    },
    guide: {
      use: "Use for adult inpatients when tracking acute illness where local practice still uses the original 2012 NEWS rather than NEWS2.",
      method: [
        "Sum points across six physiological parameters and add 2 points for any supplemental oxygen.",
        "Total 0 to 4 is low risk unless one parameter scores 3 (Red score), 5 to 6 is medium, and 7 or more is high.",
      ],
      cautions: [
        "Superseded by NEWS2, which adds a dedicated hypercapnic SpO₂ scale and scores new-onset confusion.",
        "Not validated in children under 16 years or pregnant patients.",
      ],
    },
    references: [
      { text: "Royal College of Physicians. National Early Warning Score (NEWS): Standardising the assessment of acute-illness severity in the NHS. 2012." },
      { text: "Smith GB, Prytherch DR, Meredith P, Schmidt PE, Featherstone PI. Resuscitation. 2013;84(4):465-470.", url: "https://pubmed.ncbi.nlm.nih.gov/23295778/" },
    ],
  },
  {
    slug: "neonatal-eos-calculator",
    name: "Neonatal Early-Onset Sepsis (EOS) Calculator",
    description: "Estimates early-onset sepsis risk per 1,000 births from maternal risk factors and updates it by newborn exam.",
    category: "pediatrics",
    alsoIn: ["obstetrics", "critical-care", "microbiology"],
    keywords: ["neonatal sepsis", "early-onset sepsis", "eos calculator", "kaiser permanente", "newborn", "gbs"],
    kind: "equation",
    fields: [
      num("gestational_age", "Gestational age", "weeks", 34, 43, {
        hint: "Decimal weeks for infants born at 34 weeks or later (e.g. 38.4 for 38 weeks 3 days)",
      }),
      num("temp", "Highest maternal intrapartum temperature", "temperature", 35, 42, {
        hint: "Recorded before birth; converted to °F inside the logistic equation",
      }),
      num("rom", "Duration of membrane rupture", "hours", 0, 240, {
        hint: "Hours elapsed from rupture of membranes until delivery",
      }),
      pick("gbs", "Maternal Group B Streptococcus (GBS) status", [
        ["Negative", 0],
        ["Positive", 1],
        ["Unknown", 2],
      ]),
      pick(
        "antibiotics",
        "Intrapartum antibiotic prophylaxis",
        [
          ["Broad-spectrum >4 hours before birth", 0],
          ["Broad-spectrum 2 to 3.9 hours before birth", 1],
          ["GBS-specific >2 hours before birth", 2],
          ["None, or any antibiotic <2 hours before birth", 3],
        ],
        { hint: "If both broad-spectrum and GBS-specific agents were given, choose the broad-spectrum timing" },
      ),
    ],
    compute: ({ gestational_age, temp, rom, gbs, antibiotics }) => {
      const tempF = temp * 1.8 + 32;
      const trom = (rom + 0.05) ** 0.2;
      const linear =
        EOS_INTERCEPT +
        EOS_COEFF.ga * gestational_age +
        EOS_COEFF.gaSq * gestational_age * gestational_age +
        EOS_COEFF.tempF * tempF +
        EOS_COEFF.trom * trom +
        (gbs === 1 ? EOS_COEFF.gbsPos : 0) +
        (gbs === 2 ? EOS_COEFF.gbsUnk : 0) +
        (antibiotics === 0 ? EOS_COEFF.abxBroad4 : 0) +
        (antibiotics === 1 ? EOS_COEFF.abxBroad2 : 0) +
        (antibiotics === 2 ? EOS_COEFF.abxGbs2 : 0);

      const probBirth = 1 / (1 + Math.exp(-linear));
      const oddsBirth = Math.exp(linear);
      const birthPer1000 = round(probBirth * 1000, 2);

      const postExam = (lr: number) => round((1000 * lr * oddsBirth) / (1 + lr * oddsBirth), 2);
      const rows: [string, string][] = [
        ["Well-appearing exam (LR 0.41)", `${postExam(EOS_EXAM_LR.well)} per 1,000`],
        ["Equivocal exam (LR 5.0)", `${postExam(EOS_EXAM_LR.equivocal)} per 1,000`],
        ["Clinical illness (LR 21.2)", `${postExam(EOS_EXAM_LR.illness)} per 1,000`],
      ];

      if (birthPer1000 >= 3) {
        return {
          value: birthPer1000,
          unit: "per 1,000 births",
          tone: "alarm",
          verdict: "High baseline risk: empiric antibiotics usually indicated",
          detail: "Risk at birth is 3 or more per 1,000. Update with the newborn exam to confirm culture and antibiotic steps.",
          rows,
        };
      }
      if (birthPer1000 >= 1) {
        return {
          value: birthPer1000,
          unit: "per 1,000 births",
          tone: "caution",
          verdict: "Intermediate baseline risk: consider blood culture",
          detail: "Risk at birth is 1 to under 3 per 1,000. Combine with the newborn clinical exam for final care decisions.",
          rows,
        };
      }
      return {
        value: birthPer1000,
        unit: "per 1,000 births",
        tone: "ok",
        verdict: "Low baseline risk: routine care if well-appearing",
        detail: "Risk at birth is below 1 per 1,000. Escalate only if the baby appears equivocal or clinically ill.",
        rows,
      };
    },
    guide: {
      use: "Use at birth for newborns delivered at 34 weeks gestation or later to estimate baseline early-onset sepsis risk and post-exam probabilities.",
      method: [
        "Compute the baseline log-odds using the 0.5 per 1,000 intercept (40.5656) and maternal predictors.",
        "Multiply baseline odds by the exam likelihood ratio (0.41 well, 5.0 equivocal, 21.2 ill) to obtain post-exam risk.",
        "Threshold guide: 1 or more per 1,000 prompts blood culture; 3 or more prompts empiric antibiotics.",
      ],
      cautions: [
        "Not validated below 34 weeks gestation.",
        "Assumes a background incidence of 0.5 per 1,000 live births; local rates may differ.",
      ],
    },
    references: [
      { text: "Puopolo KM, Draper D, Wi S, et al. Pediatrics. 2011;128(5):e1155-e1163.", url: "https://pubmed.ncbi.nlm.nih.gov/22025590/" },
      { text: "Kuzniewicz MW, Walsh EM, Li S, Fischer A, Escobar GJ. Jt Comm J Qual Patient Saf. 2016;42(5):232-239.", url: "https://pubmed.ncbi.nlm.nih.gov/27066927/" },
    ],
  },
  {
    slug: "nivo-score",
    name: "Noninvasive Ventilation Outcomes (NIVO) Score",
    description: "Predicts in-hospital and 90-day mortality for COPD exacerbations requiring assisted ventilation.",
    category: "pulmonology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["nivo", "copd", "noninvasive ventilation", "niv", "hypercapnic respiratory failure", "emrcd"],
    kind: "score",
    fields: [
      yes("q1", "Consolidation on chest radiograph"),
      yes("q2", "Glasgow Coma Scale 14 or less"),
      yes("q3", "Atrial fibrillation", 1, { hint: "Counts new-onset, paroxysmal or persistent atrial fibrillation" }),
      yes("q4", "Arterial pH below 7.25"),
      yes("q5", "More than 12 hours from arrival to index acidaemia", 2),
      pick(
        "q6",
        "Baseline eMRCD dyspnoea grade (good day in past 3 months)",
        [
          ["Able to leave house (eMRCD 1 to 4)", 0],
          ["Too breathless to leave house, washes and dresses unaided (eMRCD 5a)", 2],
          ["Too breathless to leave house and needs help washing or dressing (eMRCD 5b)", 3],
        ],
        { initial: 0 },
      ),
    ],
    bands: [
      { upTo: 2, tone: "ok", verdict: "Low mortality risk", detail: "In-hospital mortality 5.0%; 90-day mortality 15.8%." },
      { upTo: 4, tone: "caution", verdict: "Medium mortality risk", detail: "In-hospital mortality 16.8%; 90-day mortality 32.5%." },
      { upTo: 6, tone: "elevated", verdict: "High mortality risk", detail: "In-hospital mortality 41.2%; 90-day mortality 50.1%." },
      { upTo: Infinity, tone: "alarm", verdict: "Very high mortality risk", detail: "In-hospital mortality 71.4%; 90-day mortality 80.0%." },
    ],
    guide: {
      use: "Use when initiating noninvasive or invasive ventilation for acute hypercapnic respiratory failure in COPD.",
      method: [
        "Add 1 point each for consolidation, GCS 14 or less, atrial fibrillation and pH below 7.25; 2 points if acidaemia began over 12 hours after arrival; and 0, 2 or 3 for eMRCD.",
      ],
      cautions: [
        "Derived and validated for COPD exacerbations; accuracy in other causes of respiratory failure is uncertain.",
        "Should support rather than replace escalation and goals-of-care decisions.",
      ],
    },
    references: [
      { text: "Hartley T, Lane ND, Steer J, et al. Eur Respir J. 2021;58(2):2004042.", url: "https://pubmed.ncbi.nlm.nih.gov/33479109/" },
      { text: "Alzaabi O, Guerot E, Planquette B, Diehl JL, Soumagne T. Ann Intensive Care. 2024;14(1):159.", url: "https://pubmed.ncbi.nlm.nih.gov/39427276/" },
    ],
  },
];

export default calcs;
