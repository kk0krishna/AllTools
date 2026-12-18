import { heading, num, pick, round, yes } from "../kit";
import type { Calc } from "../types";

const NUTRIC_MORTALITY_28D = ["~1%", "~2%", "~3%", "~8%", "~11%", "~20%", "~30%", "~45%", "~58%", "~70%", "~80%"] as const;

// Age-specific MAP thresholds [upper limit for 1 point, lower limit for 1 point]; below the second threshold scores 2 points (Schlapbach 2024).
const PHOENIX_MAP_LIMITS: readonly [number, number][] = [
  [30, 17], // < 1 month
  [38, 25], // 1 to 11 months
  [43, 31], // 1 to < 2 years
  [44, 32], // 2 to < 5 years
  [48, 36], // 5 to < 12 years
  [51, 38], // 12 to 17 years
];

const calcs: Calc[] = [
  {
    slug: "nonverbal-pain-scale",
    name: "Nonverbal Pain Scale (NVPS)",
    description: "Scores pain in critically ill adults who cannot self-report because of intubation, sedation or cognitive impairment.",
    category: "critical-care",
    alsoIn: ["anesthesia", "medicine", "neurology"],
    keywords: ["nvps", "nonverbal pain scale", "icu pain", "intubated", "analgesia"],
    kind: "score",
    fields: [
      pick(
        "face",
        "Facial expression",
        [
          ["Relaxed face or smile", 0],
          ["Occasional grimace, frowning, tearing or furrowed brow", 1],
          ["Frequent grimacing, frowning, tearing or furrowed brow", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "activity",
        "Body movement",
        [
          ["Lying still in normal posture", 0],
          ["Slow, cautious movement or seeking attention", 1],
          ["Restless, agitated or pulling away", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "guard",
        "Guarding and muscle tone",
        [
          ["Relaxed posture without protecting body parts", 0],
          ["Tense or splinting an area", 1],
          ["Rigid or stiff", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "vs",
        "Autonomic vital signs",
        [
          ["Heart rate and blood pressure at baseline", 0],
          ["Systolic BP up >20 mmHg or heart rate up >20 beats/min", 1],
          ["Systolic BP up >30 mmHg or heart rate up >25 beats/min", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "resp",
        "Respiratory pattern",
        [
          ["Baseline rate, SpO₂ and ventilator synchrony", 0],
          ["Rate up >10/min, SpO₂ down 5% or mild ventilator asynchrony", 1],
          ["Rate up >20/min, SpO₂ down 10% or marked ventilator asynchrony", 2],
        ],
        { initial: 0 },
      ),
    ],
    bands: [
      { upTo: 2, tone: "ok", verdict: "No significant pain", detail: "Continue comfort measures and reassess every 4 hours or after procedures." },
      { upTo: 6, tone: "caution", verdict: "Moderate pain", detail: "Consider analgesia after excluding hypoxia, hypovolaemia or sepsis." },
      { upTo: Infinity, tone: "alarm", verdict: "Severe pain", detail: "Analgesic intervention is usually needed once acute physiological causes are addressed." },
    ],
    guide: {
      use: "Use every 4 hours and around painful interventions for adult ICU patients unable to report pain verbally.",
      method: ["Sum the five 0 to 2 subscales (maximum 10): 0 to 2 no pain, 3 to 6 moderate pain, 7 to 10 severe pain."],
      cautions: [
        "Revised NVPS uses the respiratory subscale in place of the 2003 skin/pupil physiology subscale.",
        "Rule out hypoxia, hypotension and sepsis before attributing vital-sign changes to pain.",
      ],
    },
    references: [
      { text: "Odhner M, Wegman D, Freeland N, Steinmetz A, Ingersoll GL. Dimens Crit Care Nurs. 2003;22(6):260-267.", url: "https://pubmed.ncbi.nlm.nih.gov/14639117/" },
    ],
  },
  {
    slug: "nutric-score",
    name: "NUTRIC Nutrition Risk Score",
    description: "Identifies critically ill adults most likely to benefit from aggressive nutrition therapy, with or without IL-6.",
    category: "critical-care",
    alsoIn: ["gastroenterology", "medicine"],
    keywords: ["nutric", "mnutric", "nutrition risk", "icu nutrition", "il-6", "apache ii"],
    kind: "score",
    fields: [
      pick(
        "age",
        "Age",
        [
          ["Under 50 years", 0],
          ["50 to 74 years", 1],
          ["75 years or older", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "apache",
        "APACHE II score",
        [
          ["Below 15", 0],
          ["15 to 19", 1],
          ["20 to 27", 2],
          ["28 or higher", 3],
        ],
        { initial: 0 },
      ),
      pick(
        "sofa",
        "Baseline SOFA score",
        [
          ["Below 6", 0],
          ["6 to 9", 1],
          ["10 or higher", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "num",
        "Number of comorbidities",
        [
          ["0 or 1", 0],
          ["2 or more", 1],
        ],
        { initial: 0 },
      ),
      pick(
        "days",
        "Hospital days before ICU admission",
        [
          ["0 days", 0],
          ["1 day or more", 1],
        ],
        { initial: 0 },
      ),
      pick(
        "il",
        "Interleukin-6 (IL-6), pg/mL (optional)",
        [
          ["0 to 399 pg/mL", 0],
          ["400 pg/mL or higher", 1],
        ],
        { optional: true, hint: "Leave blank to calculate modified NUTRIC (mNUTRIC, 0 to 9)" },
      ),
    ],
    compute: ({ age, apache, sofa, num: comorb, days, il }) => {
      const hasIl6 = il !== undefined;
      const score = age + apache + sofa + comorb + days + (il ?? 0);
      const highCutoff = hasIl6 ? 6 : 5;
      const rows: [string, string][] = [["Variant", hasIl6 ? "Full NUTRIC (0 to 10)" : "Modified NUTRIC (0 to 9)"]];
      if (hasIl6) {
        rows.push(["Estimated 28-day mortality", NUTRIC_MORTALITY_28D[score]]);
      }
      return score >= highCutoff
        ? {
            value: score,
            unit: "points",
            tone: "alarm",
            verdict: "High nutrition risk",
            detail: `Score ${score} (${hasIl6 ? "6 or higher" : "5 or higher without IL-6"}) identifies patients who gain most from early, targeted nutrition support.`,
            rows,
          }
        : {
            value: score,
            unit: "points",
            tone: "ok",
            verdict: "Low nutrition risk",
            detail: `Score ${score} (below ${highCutoff}) carries lower risk of adverse outcomes related to malnutrition.`,
            rows,
          };
    },
    guide: {
      use: "Use on ICU admission to screen critically ill adults for malnutrition risk and prioritise early enteral or parenteral nutrition.",
      method: [
        "Add points for age, APACHE II, SOFA, comorbidities and pre-ICU hospital days, plus IL-6 if measured.",
        "High risk is 6 to 10 with IL-6, or 5 to 9 with modified NUTRIC (without IL-6).",
      ],
      cautions: [
        "Requires APACHE II and SOFA on admission.",
        "Validated in adult ICU cohorts; does not replace clinical assessment of gut tolerance.",
      ],
    },
    references: [
      { text: "Heyland DK, Dhaliwal R, Jiang X, Day AG. Crit Care. 2011;15(6):R268.", url: "https://pubmed.ncbi.nlm.nih.gov/22085763/" },
      { text: "McClave SA, DiBaise JK, Mullin GE, Martindale RG. Am J Gastroenterol. 2016;111(3):315-334.", url: "https://pubmed.ncbi.nlm.nih.gov/26952578/" },
    ],
  },
  {
    slug: "pediatric-ett-size",
    name: "Paediatric Endotracheal Tube (ETT) Size",
    description: "Estimates uncuffed and cuffed endotracheal tube internal diameter by age for children aged 1 to 12 years.",
    category: "pediatrics",
    alsoIn: ["anesthesia", "critical-care", "pulmonology", "anatomy"],
    keywords: ["pediatric ett", "paediatric ett", "endotracheal tube", "cole formula", "khine formula", "intubation"],
    kind: "equation",
    fields: [
      num("age", "Child's age", "years", 1, 12, {
        hint: "Age-based formulas apply to children aged 1 to 12 years",
      }),
    ],
    compute: ({ age }) => {
      const uncuffed = round(age / 4 + 4, 2);
      const cuffedMotoyama = round(age / 4 + 3.5, 2);
      const cuffedKhine = round(age / 4 + 3, 2);
      const nearestHalf = (size: number) => round(size * 2) / 2;
      return {
        value: uncuffed,
        unit: "mm ID (uncuffed)",
        tone: "info",
        verdict: `Uncuffed ${uncuffed} mm; cuffed ${cuffedMotoyama} mm (Motoyama/PALS)`,
        detail: "Keep tubes 0.5 mm larger and 0.5 mm smaller immediately available at the bedside.",
        rows: [
          ["Uncuffed (Cole): age/4 + 4", `${uncuffed} mm (nearest 0.5: ${nearestHalf(uncuffed)} mm)`],
          ["Cuffed (Motoyama/PALS): age/4 + 3.5", `${cuffedMotoyama} mm (nearest 0.5: ${nearestHalf(cuffedMotoyama)} mm)`],
          ["Cuffed (Khine 1997): age/4 + 3.0", `${cuffedKhine} mm (nearest 0.5: ${nearestHalf(cuffedKhine)} mm)`],
        ],
      };
    },
    guide: {
      use: "Use before paediatric airway management in children aged 1 to 12 years to prepare initial endotracheal tube sizes.",
      method: [
        "Uncuffed internal diameter (Cole): (age in years / 4) + 4 mm.",
        "Cuffed internal diameter (Motoyama/PALS): (age in years / 4) + 3.5 mm; Khine 1997 used + 3.0 mm.",
      ],
      cautions: [
        "Under 1 year, use newborn/infant weight-based charts (typically 3.0 to 3.5 mm at term, 4.0 mm near 12 months); above 12 years, adult sizes apply.",
        "Airway oedema from croup, burns or epiglottitis often requires a smaller tube than calculated.",
      ],
    },
    references: [
      { text: "Cole F. AMA J Dis Child. 1957;94(6):672-673.", url: "https://pubmed.ncbi.nlm.nih.gov/13478300/" },
      { text: "Khine HH, Corddry DH, Kettrick RG, et al. Anesthesiology. 1997;86(3):627-631.", url: "https://pubmed.ncbi.nlm.nih.gov/9066329/" },
    ],
  },
  {
    slug: "pediatric-sirs-sepsis",
    name: "Paediatric SIRS, Sepsis and Septic Shock Criteria",
    description: "Classifies paediatric SIRS, sepsis, severe sepsis and septic shock using the 2005 ICCPS consensus definitions.",
    category: "pediatrics",
    alsoIn: ["critical-care", "microbiology", "medicine"],
    keywords: ["pediatric sirs", "paediatric sepsis", "iccps", "goldstein", "septic shock", "organ dysfunction"],
    kind: "criteria",
    fields: [
      heading("SIRS criteria (at least 2 needed, including temperature or white cell count)"),
      yes("temperature", "Core temperature above 38.5 °C or below 36.0 °C"),
      yes("tachycardia", "Age-adjusted tachycardia, or bradycardia if under 1 year"),
      yes("tachypnea", "Age-adjusted tachypnoea, or acute mechanical ventilation"),
      yes("leukocyte", "Age-abnormal white cell count, or >10% immature bands"),
      heading("Infection and organ dysfunction"),
      yes("infection", "Suspected or proven infection"),
      yes("severe_sepsis", "Cardiovascular dysfunction, ARDS, or 2+ other organ dysfunctions"),
      yes("septic_shock", "Cardiovascular dysfunction persisting despite adequate fluid resuscitation"),
    ],
    compute: ({ temperature, tachycardia, tachypnea, leukocyte, infection, severe_sepsis, septic_shock }) => {
      const sirsCount = temperature + tachycardia + tachypnea + leukocyte;
      const hasCoreCriterion = temperature === 1 || leukocyte === 1;
      const hasSirs = sirsCount >= 2 && hasCoreCriterion;
      const rows: [string, string][] = [["SIRS criteria met", `${sirsCount} of 4`]];

      if (!hasSirs) {
        return {
          value: "Not met",
          tone: sirsCount >= 2 ? "caution" : "ok",
          verdict: sirsCount >= 2
            ? "SIRS not met: abnormal temperature or white cell count required"
            : "Paediatric SIRS criteria not met",
          detail: infection === 1 || severe_sepsis === 1 || septic_shock === 1
            ? "Infection or organ dysfunction is ticked without meeting SIRS; treat based on clinical picture and consider Phoenix Sepsis Score."
            : undefined,
          rows,
        };
      }
      if (infection === 0) {
        return {
          value: "SIRS",
          tone: "caution",
          verdict: "Meets paediatric SIRS criteria",
          detail: "Screen closely for an infectious source or non-infectious inflammatory trigger.",
          rows,
        };
      }
      if (septic_shock === 1) {
        return {
          value: "Septic shock",
          tone: "alarm",
          verdict: "Meets paediatric septic shock criteria",
          detail: "Unlike adult definitions, hypotension is not required when other signs of cardiovascular dysfunction persist after fluid resuscitation.",
          rows,
        };
      }
      if (severe_sepsis === 1) {
        return {
          value: "Severe sepsis",
          tone: "alarm",
          verdict: "Meets paediatric severe sepsis criteria",
          detail: "Sepsis accompanied by cardiovascular dysfunction, ARDS, or two or more other failing organ systems.",
          rows,
        };
      }
      return {
        value: "Sepsis",
        tone: "elevated",
        verdict: "Meets paediatric sepsis criteria",
        detail: "SIRS plus suspected or confirmed infection; monitor closely for organ dysfunction.",
        rows,
      };
    },
    guide: {
      use: "Use in children under 18 years to apply the historical 2005 ICCPS definitions of SIRS, sepsis, severe sepsis and septic shock.",
      method: [
        "SIRS requires at least 2 of 4 criteria, one of which must be abnormal temperature or white cell count.",
        "Sepsis adds suspected/proven infection; severe sepsis adds organ dysfunction; septic shock adds fluid-refractory cardiovascular dysfunction.",
      ],
      cautions: [
        "The 2024 Phoenix Sepsis Score has replaced SIRS-based definitions in modern international consensus.",
        "Young infants (especially neonates 28 days or younger) need full sepsis evaluation at lower fever thresholds (38.0 °C or higher).",
      ],
    },
    references: [
      { text: "Goldstein B, Giroir B, Randolph A; International Consensus Conference on Pediatric Sepsis. Pediatr Crit Care Med. 2005;6(1):2-8.", url: "https://pubmed.ncbi.nlm.nih.gov/15636651/" },
    ],
  },
  {
    slug: "phoenix-sepsis-score",
    name: "Phoenix Sepsis Score",
    description: "Scores four organ systems to identify sepsis and septic shock in children under 18 years with suspected infection.",
    category: "pediatrics",
    alsoIn: ["critical-care", "microbiology", "medicine"],
    keywords: ["phoenix sepsis", "pediatric sepsis", "paediatric sepsis", "septic shock", "organ dysfunction"],
    kind: "criteria",
    fields: [
      pick("age", "Age group", [
        ["Under 1 month", 0],
        ["1 to 11 months", 1],
        ["1 to under 2 years", 2],
        ["2 to under 5 years", 3],
        ["5 to under 12 years", 4],
        ["12 to 17 years", 5],
      ]),
      heading("Respiratory (max 3 points)"),
      pick("choice", "Oxygenation measurement", [
        ["PaO₂", 0],
        ["SpO₂", 1],
      ]),
      num("pao2", "Arterial PaO₂", "gasPressure", 10, 700, {
        when: (v) => v.choice === 0,
      }),
      yes("spo2_check", "Is SpO₂ 97% or lower?", 1, {
        initial: undefined,
        when: (v) => v.choice === 1,
        hint: "SpO₂/FiO₂ is only valid when SpO₂ is 97% or below",
      }),
      num("spo2", "Pulse oximetry SpO₂", "percent", 30, 97, {
        when: (v) => v.choice === 1 && v.spo2_check === 1,
      }),
      num("fio2", "Inspired oxygen (FiO₂)", "percent", 21, 100, {
        when: (v) => v.choice === 0 || (v.choice === 1 && v.spo2_check === 1),
      }),
      pick("resp_support", "Respiratory support", [
        ["None", 0],
        ["Any respiratory support other than IMV", 1],
        ["Invasive mechanical ventilation (IMV)", 2],
      ]),
      heading("Cardiovascular (max 6 points)"),
      pick(
        "vaso_meds",
        "Vasoactive medications",
        [
          ["None", 0],
          ["1 agent", 1],
          ["2 or more agents", 2],
        ],
        { initial: 0, hint: "Epinephrine, norepinephrine, dopamine, dobutamine, milrinone or vasopressin for shock" },
      ),
      pick(
        "lactate",
        "Blood lactate (arterial or venous)",
        [
          ["Below 5 mmol/L (45.1 mg/dL)", 0],
          ["5 to 10.9 mmol/L (45.1 to 98.2 mg/dL)", 1],
          ["Above 10.9 mmol/L (98.2 mg/dL)", 2],
        ],
        { initial: 0 },
      ),
      num("map", "Mean arterial pressure (MAP)", "mmHg", 5, 200),
      heading("Coagulation (max 2 points total)"),
      yes("platelets", "Platelets below 100 × 10⁹/L (100 × 10³/µL)"),
      yes("inr", "INR above 1.3"),
      yes("ddimer", "D-dimer above 2 mg/L FEU"),
      yes("fibrinogen", "Fibrinogen below 100 mg/dL"),
      heading("Neurological (max 2 points)"),
      pick(
        "gcs",
        "Glasgow Coma Scale and pupillary response",
        [
          ["GCS above 10 and pupils reactive", 0],
          ["GCS 10 or below", 1],
          ["Bilaterally fixed pupils", 2],
        ],
        { initial: 0 },
      ),
    ],
    compute: ({ age, choice, pao2, spo2_check, spo2, fio2, resp_support, vaso_meds, lactate, map, platelets, inr, ddimer, fibrinogen, gcs }) => {
      const onSupport = resp_support >= 1;
      const onImv = resp_support === 2;
      let respPts = 0;
      if (onSupport) {
        if (choice === 0) {
          const pf = pao2 / (fio2 / 100);
          if (onImv && pf < 100) respPts = 3;
          else if (onImv && pf <= 200) respPts = 2;
          else if (pf < 400) respPts = 1;
        } else if (spo2_check === 1) {
          const sf = spo2 / (fio2 / 100);
          if (onImv && sf < 148) respPts = 3;
          else if (onImv && sf <= 220) respPts = 2;
          else if (sf < 292) respPts = 1;
        }
      }

      const [upperLimit, lowerLimit] = PHOENIX_MAP_LIMITS[age];
      const mapPts = map > upperLimit ? 0 : map >= lowerLimit ? 1 : 2;
      const cvPts = vaso_meds + lactate + mapPts;
      const coagPts = Math.min(2, platelets + inr + ddimer + fibrinogen);
      const neuroPts = gcs;
      const total = respPts + cvPts + coagPts + neuroPts;

      const rows: [string, string][] = [
        ["Respiratory", `${respPts} / 3`],
        ["Cardiovascular", `${cvPts} / 6`],
        ["Coagulation (capped at 2)", `${coagPts} / 2`],
        ["Neurological", `${neuroPts} / 2`],
      ];

      if (total >= 2 && cvPts >= 1) {
        return {
          value: total,
          unit: "points",
          tone: "alarm",
          verdict: "Septic shock (if infection suspected)",
          detail: "Phoenix score 2 or more with cardiovascular dysfunction. In-hospital mortality was 10.8% in higher-resource and 33.5% in lower-resource cohorts.",
          rows,
        };
      }
      if (total >= 2) {
        return {
          value: total,
          unit: "points",
          tone: "elevated",
          verdict: "Sepsis (if infection suspected)",
          detail: "Phoenix score 2 or more without cardiovascular dysfunction. Across all children meeting the sepsis criteria, in-hospital mortality was 7.1% in higher-resource and 28.5% in lower-resource cohorts, and it is lower when the cardiovascular score is 0.",
          rows,
        };
      }
      return {
        value: total,
        unit: "points",
        tone: "ok",
        verdict: "Phoenix sepsis criteria not met",
        detail: "Score below 2. Does not exclude early infection or remove the need for clinical reassessment.",
        rows,
      };
    },
    guide: {
      use: "Use in children under 18 years with suspected infection to assess organ dysfunction and define paediatric sepsis or septic shock.",
      method: [
        "Sum respiratory (0 to 3), cardiovascular (0 to 6), coagulation (capped at 2 from 4 items) and neurological (0 to 2) points.",
        "Sepsis is suspected infection with score 2 or more; septic shock adds at least 1 cardiovascular point.",
      ],
      cautions: [
        "Do not use during birth hospitalisations, in adults 18 years or older, or in infants born before 37 weeks gestation.",
        "A score below 2 does not rule out evolving sepsis if clinical concern remains.",
      ],
    },
    references: [
      { text: "Schlapbach LJ, Watson RS, Sorce LR, et al. JAMA. 2024;331(8):665-674.", url: "https://pubmed.ncbi.nlm.nih.gov/38245889/" },
      { text: "Sanchez-Pinto LN, Bennett TD, DeWitt PE, et al. JAMA. 2024;331(8):675-686.", url: "https://pubmed.ncbi.nlm.nih.gov/38245897/" },
      { text: "Long E, Borland ML, George S, et al. JAMA Netw Open. 2025;8(3):e251412.", url: "https://pubmed.ncbi.nlm.nih.gov/40116825/" },
    ],
  },
  {
    slug: "preset-ecmo-score",
    name: "PRESET Score for VV-ECMO Survival",
    description: "Predicts ICU mortality in adults with ARDS before starting veno-venous ECMO using five extrapulmonary variables.",
    category: "critical-care",
    alsoIn: ["pulmonology", "medicine"],
    keywords: ["preset score", "vv-ecmo", "ecmo", "ards", "mortality prediction"],
    kind: "score",
    fields: [
      pick(
        "one",
        "Mean arterial pressure (mmHg)",
        [
          ["Above 100 mmHg", 0],
          ["91 to 100 mmHg", 1],
          ["81 to 90 mmHg", 2],
          ["71 to 80 mmHg", 3],
          ["70 mmHg or lower", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "two",
        "Lactate concentration (mmol/L)",
        [
          ["1.50 mmol/L or less", 0],
          ["1.51 to 3.00 mmol/L", 1],
          ["3.01 to 6.00 mmol/L", 2],
          ["6.01 to 10.00 mmol/L", 3],
          ["Above 10.00 mmol/L", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "three",
        "Arterial pH",
        [
          ["Above 7.300", 0],
          ["7.201 to 7.300", 1],
          ["7.101 to 7.200", 2],
          ["7.100 or lower", 3],
        ],
        { initial: 0 },
      ),
      pick(
        "four",
        "Platelet count (×10³/µL)",
        [
          ["Above 200", 0],
          ["101 to 200", 1],
          ["100 or below", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "five",
        "Hospital days before ECMO",
        [
          ["2 days or fewer", 0],
          ["3 to 7 days", 1],
          ["More than 7 days", 2],
        ],
        { initial: 0 },
      ),
    ],
    bands: [
      { upTo: 5, tone: "caution", verdict: "Class I: lowest mortality risk on VV-ECMO", detail: "ICU mortality 26% in the derivation cohort." },
      { upTo: 9, tone: "elevated", verdict: "Class II: intermediate mortality risk on VV-ECMO", detail: "ICU mortality 68% in the derivation cohort." },
      { upTo: Infinity, tone: "alarm", verdict: "Class III: highest mortality risk on VV-ECMO", detail: "ICU mortality 93% in the derivation cohort." },
    ],
    guide: {
      use: "Use before cannulation in adults with ARDS being evaluated for veno-venous ECMO to inform prognosis and multidisciplinary discussion.",
      method: ["Add points across MAP (0 to 4), lactate (0 to 4), arterial pH (0 to 3), platelets (0 to 2) and pre-ECMO hospital stay (0 to 2), up to 15."],
      cautions: [
        "Derived in 108 adults at a single centre using one ECMO circuit type.",
        "Should inform rather than solely dictate ECMO candidacy decisions.",
      ],
    },
    references: [
      {
        text: "Hilder M, Herbstreit F, Adamzik M, et al. Crit Care. 2017;21(1):301.",
        url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5728043/",
      },
      {
        text: "Huespe IA, Lockhart C, Kashyap R, et al. Artif Organs. 2023;47(4):714-723.",
        url: "https://pubmed.ncbi.nlm.nih.gov/36582133/",
      },
    ],
  },
];

export default calcs;
