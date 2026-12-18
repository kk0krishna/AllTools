import { heading, logistic, num, pick, round, sum, yes } from "../kit";
import type { Calc } from "../types";

const SAPS3_OFFSET = 16;

const LOCAL_ANAESTHETIC_DATA: Record<number, { name: string; plain: number; epi: number }> = {
  1: { name: "Bupivacaine or levobupivacaine", plain: 2, epi: 2 },
  2: { name: "Lidocaine", plain: 5, epi: 7 },
  3: { name: "Mepivacaine", plain: 5, epi: 7 },
  3.5: { name: "Prilocaine", plain: 6, epi: 6 },
  4: { name: "Ropivacaine", plain: 3, epi: 3 },
};

const calcs: Calc[] = [
  {
    slug: "saps-3-score",
    name: "SAPS 3 (Simplified Acute Physiology Score 3)",
    description: "Predicts in-hospital mortality for adult ICU patients using data from within one hour of admission.",
    category: "critical-care",
    alsoIn: ["medicine", "surgery", "physiology"],
    keywords: ["saps 3", "saps-3", "icu mortality", "severity score", "critical care", "prognosis"],
    kind: "equation",
    fields: [
      pick("age", "Age (years)", [
        ["Under 40", 0],
        ["40 to 59", 5],
        ["60 to 69", 9],
        ["70 to 74", 13],
        ["75 to 79", 15],
        ["80 or older", 18],
      ]),
      pick(
        "stay",
        "Hospital stay before ICU admission (days)",
        [
          ["Under 14", 0],
          ["14 to 27", 6],
          ["28 or more", 7],
        ],
        { initial: 0 },
      ),
      pick("location", "Hospital location before ICU transfer", [
        ["Operating room", 0],
        ["Emergency department", 5],
        ["Another ICU", 7],
        ["General ward or other unit", 8],
      ]),
      pick(
        "therapy",
        "Vasoactive drugs before ICU admission",
        [
          ["None or other", 0],
          ["Vasoactive therapy given", 3],
        ],
        { initial: 0 },
      ),
      pick(
        "unplanned",
        "ICU admission urgency",
        [
          ["Planned", 0],
          ["Unplanned", 3],
        ],
        { initial: 0 },
      ),
      pick("surgerystatus", "Surgical status at ICU entry", [
        ["Scheduled surgery", 0],
        ["No surgery", 5],
        ["Emergency surgery", 6],
      ]),
      pick(
        "surgerysite",
        "Operative site",
        [
          ["Transplant surgery", -11],
          ["Trauma surgery", -8],
          ["CABG without valve repair", -6],
          ["Other operation", 0],
          ["Neurosurgery for stroke", 5],
        ],
        { when: (v) => v.surgerystatus === 0 || v.surgerystatus === 6 },
      ),
      pick(
        "acuteinf",
        "Acute infection at ICU entry",
        [
          ["None or other site", 0],
          ["Nosocomial infection", 4],
          ["Respiratory infection", 5],
        ],
        { initial: 0 },
      ),
      pick(
        "gcs",
        "Glasgow Coma Scale (lowest within 1 h)",
        [
          ["13 to 15", 0],
          ["7 to 12", 2],
          ["6", 7],
          ["5", 10],
          ["3 to 4", 15],
        ],
        { initial: 0 },
      ),
      pick(
        "bilirubin",
        "Total bilirubin (highest within 1 h)",
        [
          ["< 2.0 mg/dL (< 34.2 µmol/L)", 0],
          ["2.0 to 5.9 mg/dL (34.2 to 102.5 µmol/L)", 4],
          [">= 6.0 mg/dL (>= 102.6 µmol/L)", 5],
        ],
        { initial: 0 },
      ),
      pick(
        "temp",
        "Body temperature (highest within 1 h)",
        [
          [">= 35.0 °C (>= 95.0 °F)", 0],
          ["< 35.0 °C (< 95.0 °F)", 7],
        ],
        { initial: 0 },
      ),
      pick(
        "creatinine",
        "Serum creatinine (highest within 1 h)",
        [
          ["< 1.2 mg/dL (< 106.1 µmol/L)", 0],
          ["1.2 to 1.9 mg/dL (106.1 to 176.7 µmol/L)", 2],
          ["2.0 to 3.4 mg/dL (176.8 to 309.3 µmol/L)", 7],
          [">= 3.5 mg/dL (>= 309.4 µmol/L)", 8],
        ],
        { initial: 0 },
      ),
      pick(
        "hr",
        "Heart rate (highest within 1 h)",
        [
          ["< 120 beats/min", 0],
          ["120 to 159 beats/min", 5],
          [">= 160 beats/min", 7],
        ],
        { initial: 0 },
      ),
      pick(
        "leukocytes",
        "White blood cell count (highest within 1 h)",
        [
          ["< 15 ×10⁹/L", 0],
          [">= 15 ×10⁹/L", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "hydrogen",
        "Arterial pH (lowest within 1 h)",
        [
          ["> 7.25", 0],
          ["<= 7.25", 3],
        ],
        { initial: 0 },
      ),
      pick(
        "platelets",
        "Platelet count (lowest within 1 h)",
        [
          [">= 100 ×10⁹/L", 0],
          ["50 to 99 ×10⁹/L", 5],
          ["20 to 49 ×10⁹/L", 8],
          ["< 20 ×10⁹/L", 13],
        ],
        { initial: 0 },
      ),
      pick(
        "sbp",
        "Systolic blood pressure (lowest within 1 h)",
        [
          [">= 120 mmHg", 0],
          ["70 to 119 mmHg", 3],
          ["40 to 69 mmHg", 8],
          ["< 40 mmHg", 11],
        ],
        { initial: 0 },
      ),
      pick(
        "oxygen",
        "Oxygenation status",
        [
          ["PaO₂ >= 60 mmHg, not ventilated", 0],
          ["PaO₂ < 60 mmHg, not ventilated", 5],
          ["PaO₂/FiO₂ >= 100, ventilated", 7],
          ["PaO₂/FiO₂ < 100, ventilated", 11],
        ],
        { initial: 0 },
      ),
      heading("Comorbidities"),
      yes("cancertherapy", "Chemotherapy, radiation or immunosuppressive steroids", 3),
      yes("chronichf", "NYHA class IV heart failure", 6),
      yes("hemcancer", "Haematological malignancy", 6),
      yes("cirrhosis", "Liver cirrhosis", 8),
      yes("aids", "AIDS", 8),
      yes("metacancer", "Metastatic solid tumour", 11),
      heading("Reasons for ICU admission"),
      pick(
        "cardioneuro",
        "Rhythm disturbance or seizures",
        [
          ["Neither present", 0],
          ["Cardiac rhythm disturbance", -5],
          ["Seizures", -4],
        ],
        { initial: 0, hint: "If both apply, choose seizures (-4)" },
      ),
      yes("cardiohem", "Hypovolaemic shock (haemorrhagic or non-haemorrhagic)", 3),
      yes("cardioseptic", "Septic shock", 5),
      yes("cardioshock", "Anaphylactic, mixed or undefined shock", 5),
      yes("neurocoma", "Coma, stupor, delirium or altered consciousness", 4),
      yes("neurofocal", "Focal neurological deficit", 7),
      yes("neuromass", "Intracranial mass effect", 10),
      yes("digestiveacute", "Acute abdomen or other digestive reason", 3),
      yes("digestivepan", "Severe pancreatitis", 9),
      yes("hepatic", "Acute or chronic liver failure", 6),
    ],
    compute: (values) => {
      const score = SAPS3_OFFSET + sum(values);
      const linear = -32.6659 + Math.log(score + 20.5958) * 7.3068;
      const mortality = round(logistic(linear), 1);
      const rows: [string, string][] = [["SAPS 3 total score", `${score} points`]];
      if (mortality < 10) {
        return { value: mortality, unit: "%", tone: "ok", verdict: "Low estimated hospital mortality", detail: "Baseline SAPS 3 offset of 16 points is included in the total.", rows };
      }
      if (mortality < 30) {
        return { value: mortality, unit: "%", tone: "caution", verdict: "Moderate estimated hospital mortality", detail: "Calculated using the SAPS 3 global admission equation.", rows };
      }
      if (mortality < 60) {
        return { value: mortality, unit: "%", tone: "elevated", verdict: "High estimated hospital mortality", detail: "Calculated using the SAPS 3 global admission equation.", rows };
      }
      return { value: mortality, unit: "%", tone: "alarm", verdict: "Very high estimated hospital mortality", detail: "Calculated using the SAPS 3 global admission equation.", rows };
    },
    guide: {
      use: "Apply at ICU admission in adults to estimate cohort hospital mortality and benchmark unit case-mix severity.",
      method: [
        "Start with the baseline admission constant of 16 points, then add points across demographics, comorbidities, admission circumstances and first-hour physiology.",
        "Global hospital mortality logit = -32.6659 + 7.3068 × ln(score + 20.5958).",
        "Predicted mortality (%) = 100 ÷ (1 + e^(-logit)).",
      ],
      cautions: [
        "Record acute physiological variables from within 1 hour before or after ICU entry, not across the full first day.",
        "The global logit may miscalibrate in specific regions; Moreno et al. also published seven regional calibration equations.",
        "Designed for population risk adjustment and prognosis discussions, not to dictate withdrawal of care for an individual.",
      ],
    },
    references: [
      {
        text: "Moreno RP, Metnitz PGH, Almeida E, et al. Intensive Care Med. 2005;31(10):1345-1355.",
        url: "https://pubmed.ncbi.nlm.nih.gov/16132892/",
      },
    ],
  },
  {
    slug: "saps-ii-score",
    name: "SAPS II (Simplified Acute Physiology Score II)",
    description: "Estimates in-hospital mortality risk for adult ICU patients using worst values from the first 24 hours.",
    category: "critical-care",
    alsoIn: ["medicine", "physiology"],
    keywords: ["saps ii", "saps 2", "saps-ii", "icu mortality", "apache", "critical care"],
    kind: "equation",
    fields: [
      pick(
        "age",
        "Age (years)",
        [
          ["Under 40", 0],
          ["40 to 59", 7],
          ["60 to 69", 12],
          ["70 to 74", 15],
          ["75 to 79", 16],
          ["80 or older", 18],
        ],
        { initial: 0 },
      ),
      pick(
        "heartrate",
        "Heart rate (worst in 24 h)",
        [
          ["< 40 beats/min", 11],
          ["40 to 69 beats/min", 2],
          ["70 to 119 beats/min", 0],
          ["120 to 159 beats/min", 4],
          [">= 160 beats/min", 7],
        ],
        { initial: 2, hint: "Score 11 points if both cardiac arrest and severe tachycardia occurred" },
      ),
      pick(
        "bloodpressure",
        "Systolic blood pressure (worst in 24 h)",
        [
          ["< 70 mmHg", 13],
          ["70 to 99 mmHg", 5],
          ["100 to 199 mmHg", 0],
          [">= 200 mmHg", 2],
        ],
        { initial: 2 },
      ),
      yes("temperature", "Peak temperature >= 39.0 °C (102.2 °F)", 3, { hint: "Highest reading within 24 h" }),
      pick(
        "gcs",
        "Glasgow Coma Scale (lowest in 24 h)",
        [
          ["14 to 15", 0],
          ["11 to 13", 5],
          ["9 to 10", 7],
          ["6 to 8", 13],
          ["< 6", 26],
        ],
        { initial: 0, hint: "For sedated patients, estimate the GCS before sedation" },
      ),
      pick(
        "mmhg",
        "PaO₂/FiO₂ if ventilated or on CPAP",
        [
          ["< 100 mmHg (< 13.3 kPa)", 11],
          ["100 to 199 mmHg (13.3 to 26.5 kPa)", 9],
          [">= 200 mmHg (>= 26.6 kPa)", 6],
          ["No mechanical ventilation or CPAP in 24 h", 0],
        ],
        { initial: 3, hint: "Use the lowest ratio during respiratory support in the past 24 h" },
      ),
      pick(
        "bun",
        "Highest BUN or serum urea in 24 h",
        [
          ["BUN < 28 mg/dL (urea < 10.0 mmol/L)", 0],
          ["BUN 28 to 83 mg/dL (urea 10.0 to 29.9 mmol/L)", 6],
          ["BUN >= 84 mg/dL (urea >= 30.0 mmol/L)", 10],
        ],
        { initial: 0 },
      ),
      pick(
        "urine",
        "24-hour urine output",
        [
          ["< 500 mL/day", 11],
          ["500 to 999 mL/day", 4],
          [">= 1000 mL/day", 0],
        ],
        { initial: 2, hint: "Scale proportionally to 24 h if observed for less than a full day" },
      ),
      pick(
        "sodium",
        "Serum sodium (worst in 24 h)",
        [
          ["< 125 mmol/L", 5],
          ["125 to 144 mmol/L", 0],
          [">= 145 mmol/L", 1],
        ],
        { initial: 1 },
      ),
      pick(
        "potassium",
        "Serum potassium (worst in 24 h)",
        [
          ["< 3.0 mmol/L", 3],
          ["3.0 to 4.9 mmol/L", 0],
          [">= 5.0 mmol/L", 3],
        ],
        { initial: 1 },
      ),
      pick(
        "bicarbonate",
        "Serum bicarbonate (lowest in 24 h)",
        [
          ["< 15 mmol/L", 6],
          ["15 to 19 mmol/L", 3],
          [">= 20 mmol/L", 0],
        ],
        { initial: 2 },
      ),
      pick(
        "bilirubin",
        "Total bilirubin (highest in 24 h)",
        [
          ["< 4.0 mg/dL (< 68.4 µmol/L)", 0],
          ["4.0 to 5.9 mg/dL (68.4 to 102.5 µmol/L)", 4],
          [">= 6.0 mg/dL (>= 102.6 µmol/L)", 9],
        ],
        { initial: 0 },
      ),
      pick(
        "wbc",
        "White blood cell count (worst in 24 h)",
        [
          ["< 1.0 ×10⁹/L", 12],
          ["1.0 to 19.9 ×10⁹/L", 0],
          [">= 20.0 ×10⁹/L", 3],
        ],
        { initial: 1 },
      ),
      pick(
        "chronic",
        "Chronic underlying illness",
        [
          ["None", 0],
          ["Metastatic cancer", 9],
          ["Haematological malignancy", 10],
          ["AIDS", 17],
        ],
        { initial: 0 },
      ),
      pick(
        "admission",
        "Admission type",
        [
          ["Scheduled surgical (>= 24 h notice)", 0],
          ["Medical (no surgery within 1 week)", 6],
          ["Unscheduled surgical (<= 24 h notice)", 8],
        ],
        { initial: 0 },
      ),
    ],
    compute: (values) => {
      const score = sum(values);
      const linear = -7.7631 + 0.0737 * score + 0.9971 * Math.log(score + 1);
      const mortality = round(logistic(linear), 1);
      const rows: [string, string][] = [["SAPS II total score", `${score} points`]];
      if (mortality < 10) {
        return { value: mortality, unit: "%", tone: "ok", verdict: "Low estimated hospital mortality", detail: "Derived from first-24-hour worst physiological and admission variables.", rows };
      }
      if (mortality < 30) {
        return { value: mortality, unit: "%", tone: "caution", verdict: "Moderate estimated hospital mortality", detail: "Derived from first-24-hour worst physiological and admission variables.", rows };
      }
      if (mortality < 60) {
        return { value: mortality, unit: "%", tone: "elevated", verdict: "High estimated hospital mortality", detail: "Derived from first-24-hour worst physiological and admission variables.", rows };
      }
      return { value: mortality, unit: "%", tone: "alarm", verdict: "Very high estimated hospital mortality", detail: "Derived from first-24-hour worst physiological and admission variables.", rows };
    },
    guide: {
      use: "Use after the first 24 hours of adult ICU care to estimate group hospital mortality and compare illness severity.",
      method: [
        "Sum the worst points recorded during the first 24 hours across age, 12 physiological items, chronic disease and admission type.",
        "Logit = -7.7631 + 0.0737 × score + 0.9971 × ln(score + 1).",
        "Predicted hospital mortality (%) = 100 ÷ (1 + e^(-logit)).",
      ],
      cautions: [
        "The original 1993 cohort excluded burn patients, coronary care patients and post-cardiac surgery patients.",
        "Reflects 1990s mortality calibration; modern ICU survival at a given score is often better, so check local validation.",
        "Intended for group benchmarking rather than individual life-or-death prediction.",
      ],
    },
    references: [
      {
        text: "Le Gall JR, Lemeshow S, Saulnier F. JAMA. 1993;270(24):2957-2963.",
        url: "https://pubmed.ncbi.nlm.nih.gov/8254858/",
      },
      {
        text: "Beck DH, Smith GB, Pappachan JV, Millar B. Intensive Care Med. 2003;29(2):249-256.",
        url: "https://pubmed.ncbi.nlm.nih.gov/12536271/",
      },
    ],
  },
  {
    slug: "sirs-sepsis-criteria",
    name: "SIRS, Sepsis, and Septic Shock Criteria",
    description: "Classifies adults along the traditional ACCP/SCCM sepsis spectrum from SIRS to septic shock and MODS.",
    category: "critical-care",
    alsoIn: ["medicine", "microbiology", "pathology"],
    keywords: ["sirs", "sepsis", "severe sepsis", "septic shock", "mods", "infection"],
    kind: "criteria",
    fields: [
      heading("SIRS criteria (2 or more needed)"),
      yes("temperature", "Core temperature < 36 °C or > 38 °C", 1, { hint: "Below 96.8 °F or above 100.4 °F" }),
      yes("heart_rate", "Tachycardia (heart rate > 90 beats/min)"),
      yes("respiratory_rate", "Tachypnoea (> 20 breaths/min) or low PaCO₂ (< 32 mmHg)"),
      yes("white_blood_cell_count", "Leukocyte count < 4.0 or > 12.0 ×10⁹/L, or > 10% bands"),
      heading("Infection and organ hypoperfusion"),
      yes("infection", "Suspected or confirmed infection"),
      yes("lactic_acidosis", "Hypotension (SBP < 90 mmHg or >= 40 mmHg drop) or lactic acidosis"),
      yes("severe_sepsis", "Fluid-refractory hypotension despite adequate resuscitation"),
      yes("organ_failure", "Failure of two or more organ systems"),
    ],
    compute: ({
      temperature,
      heart_rate,
      respiratory_rate,
      white_blood_cell_count,
      infection,
      lactic_acidosis,
      severe_sepsis,
      organ_failure,
    }) => {
      const sirsCount = temperature + heart_rate + respiratory_rate + white_blood_cell_count;
      const hasSirs = sirsCount >= 2;
      const hasSepsis = hasSirs && infection === 1;
      // Severe sepsis is sepsis with organ dysfunction, hypoperfusion or hypotension; septic shock is a subset of it.
      const hasSevereSepsis = hasSepsis && (lactic_acidosis === 1 || severe_sepsis === 1 || organ_failure === 1);
      const hasSepticShock = hasSepsis && severe_sepsis === 1;
      const hasMods = hasSirs && organ_failure === 1;

      const rows: [string, string][] = [
        ["SIRS criteria met", `${sirsCount} of 4 (${hasSirs ? "positive" : "negative"})`],
        ["Sepsis", hasSepsis ? "Met" : "Not met"],
        ["Severe sepsis", hasSevereSepsis ? "Met" : "Not met"],
        ["Septic shock", hasSepticShock ? "Met" : "Not met"],
        ["MODS", hasMods ? "Met" : "Not met"],
      ];

      if (hasSepticShock) {
        return {
          value: "Septic shock",
          tone: "alarm",
          verdict: hasMods ? "Septic shock with MODS criteria met" : "Septic shock criteria met",
          detail: "Persistent sepsis-induced hypotension despite fluid resuscitation requires urgent vasopressor support and antimicrobials.",
          rows,
        };
      }
      if (hasSevereSepsis) {
        return {
          value: "Severe sepsis",
          tone: "alarm",
          verdict: hasMods ? "Severe sepsis with MODS criteria met" : "Severe sepsis criteria met",
          detail: "Sepsis accompanied by hypoperfusion or hypotension warrants immediate resuscitation and lactate monitoring.",
          rows,
        };
      }
      if (hasSepsis) {
        return {
          value: "Sepsis",
          tone: "elevated",
          verdict: hasMods ? "Sepsis with MODS criteria met" : "Sepsis criteria met",
          detail: "At least two SIRS features plus suspected infection; assess for organ dysfunction and serum lactate.",
          rows,
        };
      }
      if (hasSirs) {
        return {
          value: "SIRS",
          tone: "caution",
          verdict: hasMods ? "SIRS with multi-organ failure" : "SIRS criteria met without confirmed infection",
          detail: "Two or more systemic inflammatory features are present; investigate infectious and non-infectious causes.",
          rows,
        };
      }
      if (infection || lactic_acidosis || severe_sepsis || organ_failure) {
        return {
          value: "Incomplete",
          tone: "caution",
          verdict: "Fewer than two SIRS criteria selected",
          detail: "Traditional ACCP/SCCM sepsis definitions require at least two SIRS features alongside infection.",
          rows,
        };
      }
      return {
        value: "No SIRS",
        tone: "ok",
        verdict: "Criteria not met",
        detail: "Fewer than two SIRS criteria and no sepsis markers selected.",
        rows,
      };
    },
    guide: {
      use: "Use to review the classic 1992 ACCP/SCCM framework for systemic inflammation, sepsis, severe sepsis, septic shock and MODS.",
      method: [
        "SIRS requires at least 2 of the 4 physiological abnormalities.",
        "Sepsis = SIRS plus suspected or confirmed infection; severe sepsis adds hypoperfusion or hypotension; septic shock adds fluid-refractory hypotension.",
        "MODS reflects failure of 2 or more organ systems alongside systemic inflammation.",
      ],
      cautions: [
        "Sepsis-3 (2016) replaced SIRS and the term severe sepsis with an acute SOFA rise >= 2 for sepsis and vasopressor need plus lactate > 2 mmol/L for septic shock.",
        "SIRS lacks specificity: viral illness, trauma, pancreatitis and post-operative pain commonly trigger two or more criteria.",
        "Not for patients under 18 years; use paediatric age-adjusted thresholds instead.",
      ],
    },
    references: [
      {
        text: "Bone RC, Balk RA, Cerra FB, et al. Chest. 1992;101(6):1644-1655.",
        url: "https://pubmed.ncbi.nlm.nih.gov/1303622/",
      },
      {
        text: "Evans L, Rhodes A, Alhazzani W, et al. Crit Care Med. 2021;49(11):e1063-e1143.",
        url: "https://pubmed.ncbi.nlm.nih.gov/34605781/",
      },
    ],
  },
  {
    slug: "spo2-fio2-ratio",
    name: "SpO₂/FiO₂ (S/F) Ratio",
    description: "Calculates the pulse-oximetry oxygenation ratio as a non-invasive surrogate for PaO₂/FiO₂ in respiratory failure.",
    category: "pulmonology",
    alsoIn: ["critical-care", "physiology", "anesthesia"],
    keywords: ["spo2 fio2", "s/f ratio", "ards", "oxygenation", "hypoxemia", "hypoxaemia"],
    kind: "equation",
    fields: [
      num("spo2", "Pulse oximetry (SpO₂)", "percent", 30, 100),
      num("fio2", "Inspired oxygen (FiO₂)", "percent", 21, 100, { initial: 21, hint: "Room air is 21%" }),
    ],
    compute: ({ spo2, fio2 }) => {
      const ratio = round((spo2 / fio2) * 100, 0);
      const rows: [string, string][] = [["Global ARDS cut-offs (SpO₂ <= 97%)", "Mild <= 315, Moderate <= 235, Severe <= 148"]];
      if (spo2 > 97) {
        return {
          value: ratio,
          tone: "info",
          verdict: "SpO₂ above 97%: P/F surrogate is unreliable",
          detail: "Above 97%, the oxyhaemoglobin dissociation curve flattens, so S/F ratio should not replace PaO₂/FiO₂ or grade ARDS.",
          rows,
        };
      }
      if (ratio > 315) {
        return {
          value: ratio,
          tone: "ok",
          verdict: "Above ARDS oxygenation threshold",
          detail: "An S/F ratio above 315 roughly corresponds to a PaO₂/FiO₂ ratio above 300 mmHg.",
          rows,
        };
      }
      if (ratio > 235) {
        return {
          value: ratio,
          tone: "caution",
          verdict: "Mild hypoxaemia range",
          detail: "Corresponds to Global ARDS mild oxygenation (> 235 to <= 315; roughly PaO₂/FiO₂ 200 to 300 mmHg) on qualifying support.",
          rows,
        };
      }
      if (ratio > 148) {
        return {
          value: ratio,
          tone: "elevated",
          verdict: "Moderate hypoxaemia range",
          detail: "Corresponds to Global ARDS moderate oxygenation (> 148 to <= 235; roughly PaO₂/FiO₂ 100 to 200 mmHg) on qualifying support.",
          rows,
        };
      }
      return {
        value: ratio,
        tone: "alarm",
        verdict: "Severe hypoxaemia range",
        detail: "Corresponds to Global ARDS severe oxygenation (<= 148; roughly PaO₂/FiO₂ <= 100 mmHg) on qualifying support.",
        rows,
      };
    },
    guide: {
      use: "Use when arterial blood gases are unavailable or for continuous bedside tracking of hypoxaemic respiratory failure.",
      method: [
        "S/F ratio = SpO₂ (%) ÷ (FiO₂ (%) ÷ 100), equal to (SpO₂ ÷ FiO₂) × 100.",
        "Under the 2024 Global Definition of ARDS (with SpO₂ <= 97%): mild is > 235 to <= 315, moderate is > 148 to <= 235, and severe is <= 148.",
      ],
      cautions: [
        "Valid as a PaO₂/FiO₂ surrogate only when SpO₂ is 97% or lower; above 97%, saturation plateaus regardless of high PaO₂.",
        "Pulse oximetry accuracy drops with poor perfusion, motion, dark skin pigmentation, nail polish and dysregulated haemoglobins.",
        "Global ARDS non-intubated criteria require high-flow nasal oxygen >= 30 L/min or NIV/CPAP with PEEP >= 5 cmH₂O.",
      ],
    },
    references: [
      {
        text: "Rice TW, Wheeler AP, Bernard GR, et al. Chest. 2007;132(2):410-417.",
        url: "https://pubmed.ncbi.nlm.nih.gov/17573487/",
      },
      {
        text: "Matthay MA, Arabi Y, Arroliga AC, et al. Am J Respir Crit Care Med. 2024;209(1):37-47.",
        url: "https://pubmed.ncbi.nlm.nih.gov/37487152/",
      },
    ],
  },
  {
    slug: "newsom-chest-pain-rule",
    name: "Newsom Chest Pain Rule",
    description: "Identifies adults with non-traumatic chest pain in the emergency department who do not require a chest X-ray.",
    category: "medicine",
    alsoIn: ["radiology", "cardiology", "pulmonology"],
    keywords: ["newsom", "chest pain", "chest x-ray", "radiography", "decision rule"],
    kind: "criteria",
    fields: [
      yes("age", "Age 60 years or older"),
      yes("chf", "History of heart failure"),
      yes("smoking", "Smoking history"),
      yes("hemoptysis", "Haemoptysis"),
      yes("tuberculosis", "History of tuberculosis"),
      yes("thrombo", "Prior venous thromboembolism"),
      yes("alc", "Current or past alcohol misuse"),
      yes("fever", "Fever >= 38.0 °C (100.4 °F)"),
      yes("o2", "Oxygen saturation < 90%"),
      yes("respiratory", "Respiratory rate > 24 breaths/min"),
      yes("breath", "Reduced breath sounds on auscultation"),
      yes("rales", "Crackles (rales) on auscultation"),
    ],
    compute: (values) => {
      const count = sum(values);
      const rows: [string, string][] = [["Risk predictors present", `${count} of 12`]];
      if (count === 0) {
        return {
          value: "No CXR needed",
          tone: "ok",
          verdict: "Low risk: routine chest X-ray not indicated",
          detail: "All 12 predictors are absent (negative predictive value 98.4% in the Newsom validation cohort).",
          rows,
        };
      }
      return {
        value: "Consider CXR",
        tone: "elevated",
        verdict: "Not low risk: consider chest radiography",
        detail: "Presence of one or more predictors places the patient outside the low-risk rule-out group.",
        rows,
      };
    },
    guide: {
      use: "Apply in adult emergency patients presenting with non-traumatic chest pain to decide whether a screening chest radiograph can be safely omitted.",
      method: [
        "Screen the 12 historical, vital-sign and chest examination items.",
        "If zero items are positive, the patient is low risk and routine chest X-ray is not required; any single positive item prompts considering radiography.",
      ],
      cautions: [
        "Even with zero criteria met, the rule missed five clinically relevant findings (three pneumonias and two pleural effusions) in the 2018 study.",
        "Negative predictive value (98.4% at 6.4% prevalence) falls in populations with higher cardiopulmonary disease prevalence.",
        "Does not replace ECG, troponin testing or dedicated imaging when acute coronary syndrome or aortic dissection is suspected.",
      ],
    },
    references: [
      {
        text: "Newsom C, Jeanmonod R, Woolley W, et al. Acad Emerg Med. 2018;25(6):650-656.",
        url: "https://pubmed.ncbi.nlm.nih.gov/29427301/",
      },
      {
        text: "Rothrock SG, Green SM, Costanzo KA, et al. J Emerg Med. 2002;23(2):117-124.",
        url: "https://pubmed.ncbi.nlm.nih.gov/12359278/",
      },
    ],
  },
  {
    slug: "local-anaesthetic-dose",
    name: "Local Anaesthetic Maximum Dose Calculator",
    description: "Estimates weight-based maximum local anaesthetic doses in milligrams and millilitres for infiltration and blocks.",
    category: "anesthesia",
    alsoIn: ["pharmacology", "surgery", "critical-care"],
    keywords: ["local anesthetic", "local anaesthetic", "lidocaine", "bupivacaine", "ropivacaine", "last", "max dose"],
    kind: "equation",
    fields: [
      pick("drug_1", "Anaesthetic agent", [
        ["Bupivacaine or levobupivacaine", 1],
        ["Lidocaine", 2],
        ["Mepivacaine", 3],
        ["Prilocaine", 3.5],
        ["Ropivacaine", 4],
      ]),
      num("weight", "Dosing body weight", "weight", 1, 250, { hint: "Use ideal or lean body weight in obesity" }),
      pick(
        "concentration",
        "Solution concentration",
        [
          ["0.25% (2.5 mg/mL)", 2.5],
          ["0.5% (5 mg/mL)", 5],
          ["0.75% (7.5 mg/mL)", 7.5],
          ["1% (10 mg/mL)", 10],
          ["1.5% (15 mg/mL)", 15],
          ["2% (20 mg/mL)", 20],
          ["3% (30 mg/mL)", 30],
          ["4% (40 mg/mL)", 40],
        ],
        { when: (v) => v.drug_1 !== 4 },
      ),
      pick(
        "con_ropi",
        "Solution concentration",
        [
          ["0.2% (2 mg/mL)", 2],
          ["0.25% (2.5 mg/mL)", 2.5],
          ["0.5% (5 mg/mL)", 5],
          ["0.75% (7.5 mg/mL)", 7.5],
          ["1% (10 mg/mL)", 10],
          ["1.5% (15 mg/mL)", 15],
          ["2% (20 mg/mL)", 20],
          ["3% (30 mg/mL)", 30],
          ["4% (40 mg/mL)", 40],
        ],
        { when: (v) => v.drug_1 === 4 },
      ),
      yes("epi", "Contains epinephrine", 1, { when: (v) => v.drug_1 === 2 || v.drug_1 === 3 }),
    ],
    compute: ({ drug_1, weight, concentration, con_ropi, epi }) => {
      const drug = LOCAL_ANAESTHETIC_DATA[drug_1];
      const concMgMl = drug_1 === 4 ? con_ropi : concentration;
      const withEpi = (drug_1 === 2 || drug_1 === 3) && epi === 1;
      const mgPerKg = withEpi ? drug.epi : drug.plain;
      const maxMg = round(mgPerKg * weight, 1);
      const maxMl = round((mgPerKg * weight) / concMgMl, 1);
      const rows: [string, string][] = [
        ["Maximum dose (mass)", `${maxMg} mg`],
        ["Weight-based limit", `${mgPerKg} mg/kg`],
      ];
      if (withEpi) {
        const plainMg = round(drug.plain * weight, 1);
        const plainMl = round(plainMg / concMgMl, 1);
        rows.push(["Conservative plain limit (5 mg/kg)", `${plainMg} mg (${plainMl} mL)`]);
      }
      return {
        value: maxMl,
        unit: "mL",
        tone: "info",
        verdict: `${drug.name}: ${maxMl} mL (${maxMg} mg) weight-based ceiling`,
        detail: "Always use the lowest effective volume, verify institutional adult caps, and monitor for systemic toxicity.",
        rows,
      };
    },
    guide: {
      use: "Use before large-volume local infiltration or regional blocks to check the weight-based ceiling against local anaesthetic systemic toxicity (LAST).",
      method: [
        "Maximum mass (mg) = maximum dose (mg/kg) × weight (kg), using 2 mg/kg for bupivacaine/levobupivacaine, 3 for ropivacaine, 6 for prilocaine, and 5 plain (or 7 with epinephrine) for lidocaine and mepivacaine.",
        "Maximum volume (mL) = maximum mass (mg) ÷ concentration (mg/mL), where 1% equals 10 mg/mL.",
      ],
      cautions: [
        "Recent Goldfrank editions removed epinephrine dose increases because systemic absorption varies with injection site; the plain limit is shown for safety.",
        "Does not apply to liposomal bupivacaine formulations, and does not enforce single-dose adult caps (for example 300 mg plain lidocaine).",
        "Use lean or ideal body weight in obesity, and reduce doses in hepatic, cardiac or renal impairment and pregnancy.",
      ],
    },
    references: [
      {
        text: "Sztajnkrycer MD. In: Goldfrank's Toxicologic Emergencies. 11th ed. McGraw-Hill; 2019.",
      },
      {
        text: "Association of Anaesthetists. Quick Reference Handbook: Local Anaesthetic Toxicity.",
        url: "https://anaesthetists.org/Home/Resources-publications/Safety-alerts/Anaesthesia-emergencies/Quick-Reference-Handbook",
      },
    ],
  },
  {
    slug: "sic-score",
    name: "Sepsis-Induced Coagulopathy (SIC) Score",
    description: "Diagnoses sepsis-induced coagulopathy using INR, platelet count and four organ-system SOFA scores.",
    category: "critical-care",
    alsoIn: ["hematology", "medicine", "pathology"],
    keywords: ["sic score", "sepsis-induced coagulopathy", "dic", "coagulopathy", "sepsis", "sofa"],
    kind: "criteria",
    fields: [
      pick(
        "inr",
        "Prothrombin time INR",
        [
          ["<= 1.2", 0],
          ["> 1.2 to 1.4", 1],
          ["> 1.4", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "platelet",
        "Platelet count (×10⁹/L)",
        [
          [">= 150", 0],
          ["100 to < 150", 1],
          ["< 100", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "sofa",
        "Total of 4 SOFA organ subscores",
        [
          ["0", 0],
          ["1", 1],
          [">= 2", 2],
        ],
        { initial: 0, hint: "Sum respiratory, cardiovascular, hepatic and renal SOFA points" },
      ),
    ],
    compute: ({ inr, platelet, sofa }) => {
      const total = inr + platelet + sofa;
      const coagSubtotal = inr + platelet;
      const met = total >= 4 && coagSubtotal >= 3;
      const rows: [string, string][] = [
        ["Coagulation subtotal (INR + platelets)", `${coagSubtotal} of 4 (need >= 3)`],
        ["SOFA component", `${sofa} of 2`],
      ];
      if (met) {
        return {
          value: total,
          unit: "points",
          tone: "alarm",
          verdict: "SIC criteria met",
          detail: "Both total >= 4 and INR + platelet subtotal >= 3 are satisfied; consider evaluating for overt DIC.",
          rows,
        };
      }
      if (total >= 4) {
        return {
          value: total,
          unit: "points",
          tone: "caution",
          verdict: "SIC criteria not met",
          detail: "Total score is 4, but the INR plus platelet subtotal is only 2 (at least 3 is required for SIC).",
          rows,
        };
      }
      return {
        value: total,
        unit: "points",
        tone: total >= 2 ? "caution" : "ok",
        verdict: "SIC criteria not met",
        detail: "Total score is below 4; monitor coagulation and organ function serially in sepsis.",
        rows,
      };
    },
    guide: {
      use: "Use in adults with sepsis when early sepsis-associated coagulopathy is suspected, before progression to overt DIC.",
      method: [
        "Score 0 to 2 points each for INR, platelet count and the sum of four SOFA subscores (respiratory, cardiovascular, hepatic, renal).",
        "SIC is diagnosed only when the total score is 4 or higher AND the INR plus platelet subtotal is at least 3.",
      ],
      cautions: [
        "A total of 4 driven by 2 SOFA points plus only 2 coagulation points (1 INR + 1 platelet) does not meet SIC criteria.",
        "SOFA excludes neurological and coagulation subscores here to avoid double-counting platelets.",
        "Cohort 28-day mortality was 38.4% among SIC-positive patients in the 2017 derivation study, though individual prognosis varies.",
      ],
    },
    references: [
      {
        text: "Iba T, Nisio MD, Levy JH, Kitamura N, Thachil J. BMJ Open. 2017;7(9):e017046.",
        url: "https://pubmed.ncbi.nlm.nih.gov/28963294/",
      },
      {
        text: "Yamakawa K, Yoshimura J, Ito T, et al. Thromb Haemost. 2019;119(2):203-212.",
        url: "https://pubmed.ncbi.nlm.nih.gov/30593085/",
      },
    ],
  },
];

export default calcs;
