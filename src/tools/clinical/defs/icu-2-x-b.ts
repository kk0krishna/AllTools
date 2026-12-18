import { banded, heading, logistic, num, pick, round, sum, yes } from "../kit";
import type { Band, Calc } from "../types";

const SAVE_BANDS: Band[] = [
  { upTo: -10, tone: "alarm", verdict: "Risk class V", detail: "Estimated survival to hospital discharge is about 18%." },
  { upTo: -5, tone: "alarm", verdict: "Risk class IV", detail: "Estimated survival to hospital discharge is about 30%." },
  { upTo: 0, tone: "elevated", verdict: "Risk class III", detail: "Estimated survival to hospital discharge is about 42%." },
  { upTo: 5, tone: "caution", verdict: "Risk class II", detail: "Estimated survival to hospital discharge is about 58%." },
  { upTo: Infinity, tone: "ok", verdict: "Risk class I", detail: "Estimated survival to hospital discharge is about 75%." },
];

const SOFA_BANDS: Band[] = [
  { upTo: 1, tone: "ok", verdict: "Minimal organ dysfunction", detail: "In Ferreira 2001, ICU mortality was 0.0% for initial scores of 0 to 1." },
  { upTo: 3, tone: "ok", verdict: "Mild organ dysfunction", detail: "In Ferreira 2001, ICU mortality was 6.4% for initial score 2 to 3 (1.5% for highest score)." },
  { upTo: 5, tone: "caution", verdict: "Moderate organ dysfunction", detail: "In Ferreira 2001, ICU mortality was 20.2% for initial score 4 to 5 (6.7% for highest score)." },
  { upTo: 7, tone: "elevated", verdict: "Significant organ dysfunction", detail: "In Ferreira 2001, ICU mortality was 21.5% for initial score 6 to 7 (18.2% for highest score)." },
  { upTo: 9, tone: "elevated", verdict: "Severe organ dysfunction", detail: "In Ferreira 2001, ICU mortality was 33.3% for initial score 8 to 9 (26.3% for highest score)." },
  { upTo: 11, tone: "alarm", verdict: "Very severe organ dysfunction", detail: "In Ferreira 2001, ICU mortality was 50.0% for initial score 10 to 11 (45.8% for highest score)." },
  { upTo: 14, tone: "alarm", verdict: "Critical multi-organ failure", detail: "In Ferreira 2001, ICU mortality was 95.2% for initial score above 11 (80.0% for highest score 12 to 14)." },
  { upTo: Infinity, tone: "alarm", verdict: "Extreme multi-organ failure", detail: "In Ferreira 2001, ICU mortality was 95.2% for initial score above 11 (89.7% for highest score above 14)." },
];

interface SexShockWeights {
  intercept: number;
  crp: number;
  cr: number;
  stemi: number;
  lvef35_50: number;
  lvefGt50: number;
  age70: number;
  arrest: number;
  killip3: number;
  hr90: number;
  bp: number;
  glucose: number;
  leftMain: number;
  timi: number;
}

const SEX_SHOCK_MODELS: Record<"fullFemale" | "fullMale" | "lightFemale" | "lightMale", SexShockWeights> = {
  fullFemale: {
    intercept: -7.08042535,
    crp: 0.091519247,
    cr: 0.609175556,
    stemi: 0.032769134,
    lvef35_50: -1.095259107,
    lvefGt50: -1.947426861,
    age70: 0.182533294,
    arrest: 1.256698585,
    killip3: 1.050255447,
    hr90: 0.240740964,
    bp: 0.819218972,
    glucose: 0.401892719,
    leftMain: 0.639735341,
    timi: 0.719770781,
  },
  fullMale: {
    intercept: -7.966659951,
    crp: 0.069589203,
    cr: 0.604010175,
    stemi: 0.767955919,
    lvef35_50: -1.272230998,
    lvefGt50: -2.015325176,
    age70: 0.263511391,
    arrest: 1.14593438,
    killip3: 0.684880861,
    hr90: 0.538557699,
    bp: 0.706186026,
    glucose: 0.837549978,
    leftMain: 0.903552475,
    timi: 0.496589182,
  },
  lightFemale: {
    intercept: -7.10191049,
    crp: 0.094658425,
    cr: 0.623783594,
    stemi: 0.071325651,
    lvef35_50: -1.166326971,
    lvefGt50: -2.00779825,
    age70: 0.225822406,
    arrest: 1.231881859,
    killip3: 1.127706685,
    hr90: 0.263606915,
    bp: 0.842855227,
    glucose: 0.422291381,
    leftMain: 0,
    timi: 0,
  },
  lightMale: {
    intercept: -8.000854527,
    crp: 0.077418932,
    cr: 0.622161976,
    stemi: 0.744654373,
    lvef35_50: -1.299423615,
    lvefGt50: -2.067699816,
    age70: 0.283914474,
    arrest: 1.139468733,
    killip3: 0.718468447,
    hr90: 0.534582773,
    bp: 0.720645408,
    glucose: 0.857565834,
    leftMain: 0,
    timi: 0,
  },
};

const calcs: Calc[] = [
  {
    slug: "save-score",
    name: "SAVE (Survival after Veno-Arterial ECMO) Score",
    description: "Estimates hospital survival for adults starting veno-arterial ECMO for refractory cardiogenic shock.",
    category: "critical-care",
    alsoIn: ["cardiology", "surgery", "medicine"],
    keywords: ["save score", "va ecmo", "cardiogenic shock", "ecmo", "survival"],
    kind: "score",
    fields: [
      pick("age", "Age (years)", [
        ["18 to 38", 7],
        ["39 to 52", 4],
        ["53 to 62", 3],
        ["63 or older", 0],
      ]),
      pick("weight", "Weight", [
        ["Below 65 kg (<143 lb)", 1],
        ["65 to 89 kg (143 to 196 lb)", 2],
        ["Above 89 kg (>196 lb)", 0],
      ]),
      heading("Cause of cardiogenic shock", { hint: "Tick any that apply; other causes add 0 points" }),
      yes("myo", "Myocarditis", 3),
      yes("vt", "Refractory ventricular tachycardia or fibrillation", 2),
      yes("post", "After heart or lung transplantation", 3),
      yes("heart", "Congenital heart disease", -3),
      heading("Renal function"),
      yes("renal", "Acute renal failure", -3, { hint: "Serum creatinine exceeding 132.6 µmol/L (1.5 mg/dL), with or without dialysis" }),
      yes("chronic", "Chronic renal failure", -6, { hint: "Structural kidney injury or eGFR under 60 for at least 3 months" }),
      yes("hco", "Bicarbonate ≤15 mmol/L before ECMO", -3, { hint: "Lowest reading during the 6 hours before cannulation" }),
      heading("Respiratory and cardiac status"),
      pick("duration", "Intubation duration before ECMO", [
        ["10 hours or less", 0],
        ["11 to 29 hours", -2],
        ["30 hours or more", -4],
      ]),
      yes("peak", "Peak inspiratory pressure at or below 2.0 kPa (20 cmH₂O)", 3),
      yes("arrest", "Cardiac arrest before ECMO", -2),
      yes("dbp", "Diastolic blood pressure ≥40 mmHg before ECMO", 3, { hint: "Lowest reading during the 6 hours before cannulation" }),
      yes("pulse", "Pulse pressure ≤20 mmHg before ECMO", -2, { hint: "Narrowest reading during the 6 hours before cannulation" }),
      heading("Other pre-ECMO organ failure"),
      yes("liver", "Liver failure", -3, { hint: "ALT or AST above 70 U/L, or serum bilirubin 1.9 mg/dL (33 µmol/L) or higher" }),
      yes("cns", "Central nervous system dysfunction", -3, { hint: "Stroke, brain trauma, encephalopathy, cerebral embolus, or seizure disorder" }),
    ],
    compute: (values) => banded(sum(values) - 6, SAVE_BANDS),
    guide: {
      use: "Use before cannulation in adults with refractory cardiogenic shock being evaluated for VA-ECMO.",
      method: [
        "Add the weighted points across age, weight, shock cause, renal, respiratory, cardiac, and other organ criteria.",
        "Subtract the constant 6 from the sum to obtain the SAVE score.",
      ],
      cautions: [
        "Patients cannulated during active CPR (ECPR) and patients on VV-ECMO were excluded from derivation; use RESCUE-IHCA or RESP instead.",
        "Some summaries report Class I as ≥5 overlapping with Class II (1 to 5); here >5 (6 or more) is Class I and 1 to 5 is Class II.",
      ],
    },
    references: [
      { text: "Schmidt M, Burrell A, Roberts L, et al. Eur Heart J. 2015;36(33):2246-2256.", url: "https://www.ncbi.nlm.nih.gov/pubmed/26033984" },
      { text: "Chen WC, Huang KY, Yao CW, et al. Crit Care. 2016;20(1):336.", url: "https://www.ncbi.nlm.nih.gov/pubmed/27769308" },
    ],
  },
  {
    slug: "sofa-score",
    name: "Sequential Organ Failure Assessment (SOFA) Score",
    description: "Quantifies organ dysfunction across six systems in ICU patients and tracks hospital mortality risk.",
    category: "critical-care",
    alsoIn: ["medicine", "physiology", "nephrology"],
    keywords: ["sofa", "sequential organ failure assessment", "sepsis", "icu", "organ failure", "mortality"],
    kind: "score",
    fields: [
      num("po2", "Arterial PaO₂", "gasPressure", 20, 650),
      num("fio2", "Inspired oxygen (FiO₂)", "percent", 21, 100, { initial: 21, hint: "21% on room air" }),
      yes("mv", "On mechanical ventilation or CPAP"),
      pick(
        "plt",
        "Platelets (×10⁹/L or ×10³/µL)",
        [
          ["150 or higher", 0],
          ["100 to 149", 1],
          ["50 to 99", 2],
          ["20 to 49", 3],
          ["Below 20", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "gcs",
        "Glasgow Coma Scale",
        [
          ["15", 0],
          ["13 to 14", 1],
          ["10 to 12", 2],
          ["6 to 9", 3],
          ["Below 6", 4],
        ],
        { initial: 0, hint: "If sedated, estimate the score off sedation" },
      ),
      pick(
        "bili",
        "Bilirubin, mg/dL (µmol/L)",
        [
          ["Below 1.2 (<20)", 0],
          ["1.2 to 1.9 (20 to 32)", 1],
          ["2.0 to 5.9 (33 to 101)", 2],
          ["6.0 to 11.9 (102 to 204)", 3],
          ["12.0 or higher (>204)", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "map",
        "Mean arterial pressure or vasopressors",
        [
          ["MAP 70 mmHg or higher, no vasopressors", 0],
          ["MAP below 70 mmHg", 1],
          ["Dopamine ≤5 or dobutamine (any dose)", 2],
          ["Dopamine >5, adrenaline ≤0.1 or noradrenaline ≤0.1 µg/kg/min", 3],
          ["Dopamine >15, adrenaline >0.1 or noradrenaline >0.1 µg/kg/min", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "cr",
        "Creatinine, mg/dL (µmol/L) or urine output",
        [
          ["Below 1.2 (<110)", 0],
          ["1.2 to 1.9 (110 to 170)", 1],
          ["2.0 to 3.4 (171 to 299)", 2],
          ["3.5 to 4.9 (300 to 440) or urine <500 mL/day", 3],
          ["5.0 or higher (>440) or urine <200 mL/day", 4],
        ],
        { initial: 0 },
      ),
    ],
    compute: ({ po2, fio2, mv, plt, gcs, bili, map, cr }) => {
      const pf = po2 / (fio2 / 100);
      const respPts = pf >= 400 ? 0 : pf >= 300 ? 1 : pf >= 200 || mv === 0 ? 2 : pf >= 100 ? 3 : 4;
      const total = respPts + plt + gcs + bili + map + cr;
      return banded(total, SOFA_BANDS, {
        rows: [
          ["PaO₂ / FiO₂ ratio", `${round(pf)} mmHg`],
          ["Respiratory subscore", `${respPts} points`],
        ],
      });
    },
    guide: {
      use: "Record on ICU admission and every 24 hours using the worst value in each system, or to identify sepsis under Sepsis-3 (a rise of ≥2 points from baseline).",
      method: [
        "Score respiratory, coagulation, hepatic, cardiovascular, neurological, and renal systems from 0 to 4 each (maximum 24).",
        "PaO₂/FiO₂ below 200 scores 3 or 4 only when respiratory support is provided; otherwise it caps at 2.",
      ],
      cautions: [
        "Use paediatric (pSOFA) or neonatal (nSOFA) scores for children and neonates.",
        "Assume a baseline of 0 only when no chronic organ dysfunction is known; serial trends carry stronger prognostic value than a single measurement.",
      ],
    },
    references: [
      { text: "Vincent JL, Moreno R, Takala J, et al. Intensive Care Med. 1996;22(7):707-710.", url: "https://www.ncbi.nlm.nih.gov/pubmed/8844239" },
      { text: "Ferreira FL, Bota DP, Bross A, et al. JAMA. 2001;286(14):1754-1758." },
      { text: "Singer M, Deutschman CS, Seymour CW, et al. JAMA. 2016;315(8):801-810.", url: "https://pubmed.ncbi.nlm.nih.gov/26903338/" },
    ],
  },
  {
    slug: "sex-shock-score",
    name: "SEX-SHOCK Risk Score for Cardiogenic Shock",
    description: "Predicts sex-specific risk of developing in-hospital cardiogenic shock after acute coronary syndrome.",
    category: "cardiology",
    alsoIn: ["critical-care", "medicine"],
    keywords: ["sex-shock", "cardiogenic shock", "acs", "stemi", "nstemi", "pci"],
    kind: "equation",
    fields: [
      yes("q8", "Age over 70 years"),
      pick("sex", "Sex", [
        ["Male", 0],
        ["Female", 1],
      ]),
      yes("pci", "Underwent PCI", 1, { initial: undefined, hint: "Select No to use the pre-PCI light model" }),
      yes("q1", "Post-PCI TIMI flow below 3", 1, { when: (v) => v.pci === 1 }),
      yes("q2", "Culprit lesion in the left main artery", 1, { when: (v) => v.pci === 1 }),
      yes("q3", "Blood glucose above 10 mmol/L (180 mg/dL)"),
      yes("q4", "Systolic BP below 125 mmHg and pulse pressure below 45 mmHg"),
      yes("q5", "Heart rate above 90 beats/min"),
      yes("q6", "Killip class III on presentation"),
      yes("q7", "Presented with cardiac arrest"),
      pick("q9", "Left ventricular ejection fraction (LVEF)", [
        ["Below 35%", 0],
        ["35% to 50%", 1],
        ["Above 50%", 2],
      ]),
      yes("q10", "ST-segment elevation"),
      num("q11_m", "Creatinine", "creatinine", 0.2, 15, { when: (v) => v.sex === 0 }),
      num("q11_f", "Creatinine", "creatinine", 0.2, 15, { when: (v) => v.sex === 1 }),
      num("q12", "C-reactive protein (CRP)", "crp", 0, 500),
    ],
    compute: ({ q8, sex, pci, q1, q2, q3, q4, q5, q6, q7, q9, q10, q11_m, q11_f, q12 }) => {
      const key =
        pci === 1
          ? sex === 1
            ? "fullFemale"
            : "fullMale"
          : sex === 1
            ? "lightFemale"
            : "lightMale";
      const w = SEX_SHOCK_MODELS[key];
      const crUmol = (sex === 1 ? q11_f : q11_m) * 88.4;
      const y =
        w.intercept +
        w.crp * Math.log2(q12 + 1) +
        w.cr * Math.log2(crUmol) +
        w.stemi * q10 +
        w.lvef35_50 * (q9 === 1 ? 1 : 0) +
        w.lvefGt50 * (q9 === 2 ? 1 : 0) +
        w.age70 * q8 +
        w.arrest * q7 +
        w.killip3 * q6 +
        w.hr90 * q5 +
        w.bp * q4 +
        w.glucose * q3 +
        w.leftMain * (q2 ?? 0) +
        w.timi * (q1 ?? 0);
      const risk = round(logistic(y), 1);
      return {
        value: risk,
        unit: "%",
        tone: "info",
        verdict: "Predicted risk of in-hospital cardiogenic shock",
        detail: "Use alongside clinical assessment; no universal action cut-off has been tested in interventional trials.",
        rows: [
          ["Model applied", pci === 1 ? "SEX-SHOCK (full)" : "SEX-SHOCK (light)"],
          ["Log-odds (Y)", `${round(y, 3)}`],
        ],
      };
    },
    guide: {
      use: "Use in adults presenting with STEMI or NSTE-ACS without cardiogenic shock on arrival, either before PCI (light model) or after PCI (full model).",
      method: [
        "Select the female or male logistic regression weights (full if PCI details are known, light otherwise).",
        "Transform CRP as log₂(mg/L + 1) and creatinine as log₂(µmol/L), sum the linear predictor Y, then take 100 ÷ (1 + e⁻ʸ).",
      ],
      cautions: [
        "Derived in European ACS cohorts largely undergoing PCI; generalisability to non-PCI or non-European groups requires caution.",
        "Patients already in Killip class IV shock at presentation are excluded, and the exact supplementary β coefficients could not be independently verified from open-access tables.",
      ],
    },
    references: [
      { text: "Wang Y, Zeller M, Auffret V, et al. Eur Heart J. 2024;45(43):4564-4578.", url: "https://academic.oup.com/eurheartj/article-lookup/doi/10.1093/eurheartj/ehae593" },
      { text: "Baron SJ, Chou JC, Shah T, et al. J Soc Cardiovasc Angiogr Interv. 2025;4(6):102150.", url: "https://pubmed.ncbi.nlm.nih.gov/40630254/" },
    ],
  },
  {
    slug: "shapiro-rule",
    name: "Shapiro Rule for Blood Cultures",
    description: "Helps decide whether an adult emergency department patient with suspected infection needs blood cultures.",
    category: "critical-care",
    alsoIn: ["microbiology", "medicine"],
    keywords: ["shapiro rule", "blood culture", "bacteraemia", "bacteremia", "sepsis", "emergency"],
    kind: "score",
    fields: [
      heading("Major criteria (1 or more indicates blood culture)"),
      yes("endo", "Suspected endocarditis", 3),
      yes("ivc", "Indwelling vascular catheter", 2),
      pick(
        "temp",
        "Temperature",
        [
          ["Below 38.3°C (101.0°F)", 0],
          ["38.3 to 39.3°C (101.0 to 102.9°F) [minor]", 1],
          ["39.4°C (103.0°F) or higher [major]", 3],
        ],
        { initial: 0 },
      ),
      heading("Minor criteria (2 or more indicate blood culture)"),
      yes("age", "Age over 65 years"),
      yes("chills", "Chills"),
      yes("vomiting", "Vomiting"),
      yes("sbp", "Systolic blood pressure below 90 mmHg"),
      yes("wbc", "White blood cell count >18,000/µL (>18 × 10⁹/L)"),
      yes("neutrophils", "Neutrophils >80%"),
      yes("bands", "Band forms >5%"),
      yes("platelets", "Platelets <150,000/µL (<150 × 10⁹/L)"),
      yes("cr", "Creatinine >2.0 mg/dL (>177 µmol/L)"),
    ],
    bands: [
      {
        upTo: 1,
        tone: "ok",
        verdict: "Blood culture not indicated by Shapiro rule",
        detail: "Neither 1 major criterion nor 2 minor criteria are met; bacteraemia risk is low.",
      },
      {
        upTo: Infinity,
        tone: "alarm",
        verdict: "Blood culture indicated",
        detail: "At least 1 major criterion or 2 minor criteria are met. Obtain blood cultures alongside sepsis evaluation if clinically appropriate.",
      },
    ],
    guide: {
      use: "Use in adults presenting to the emergency department with suspected infection to avoid unnecessary low-yield blood cultures.",
      method: [
        "Major criteria count 2 or 3 points; minor criteria count 1 point each.",
        "A total of 2 or more points matches having at least 1 major criterion or at least 2 minor criteria.",
      ],
      cautions: [
        "Includes neutrophils >80% from Shapiro 2008, which was omitted from some secondary transcriptions.",
        "The original paper defined the high-temperature major cutoff as >39.5°C (103.0°F), whereas many tools round 103.0°F to ≥39.4°C.",
      ],
    },
    references: [
      { text: "Shapiro NI, Wolfe RE, Wright SB, et al. J Emerg Med. 2008;35(3):255-264.", url: "https://pubmed.ncbi.nlm.nih.gov/18486413/" },
      { text: "Jessen MK, Mackenhauer J, Hvass AMSW, et al. Eur J Emerg Med. 2016;23(1):44-49.", url: "https://pubmed.ncbi.nlm.nih.gov/25222426/" },
      { text: "Long B, Koyfman A. J Emerg Med. 2016;51(5):529-539.", url: "https://pubmed.ncbi.nlm.nih.gov/27639424/" },
    ],
  },
  {
    slug: "sipa-score",
    name: "Shock Index, Paediatric Age-Adjusted (SIPA)",
    description: "Detects occult shock and severe injury in children aged 4 to 16 years with blunt trauma using age-specific cut-offs.",
    category: "pediatrics",
    alsoIn: ["critical-care", "surgery", "physiology"],
    keywords: ["sipa", "shock index", "pediatric", "paediatric", "blunt trauma", "haemorrhage", "hemorrhage"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 4, 16, { hint: "Validated only for ages 4 to 16 years" }),
      num("heartrate", "Maximum heart rate", "bpm", 30, 260),
      num("systolic", "Minimum systolic blood pressure", "mmHg", 30, 220),
    ],
    compute: ({ age, heartrate, systolic }) => {
      const sipa = round(heartrate / systolic, 2);
      const [limit, group, riskText] =
        age < 7
          ? [1.22, "4 to 6 years", "22.0%"]
          : age < 13
            ? [1.0, "7 to 12 years", "25.1%"]
            : [0.9, "13 to 16 years", "32.0%"];
      const rows: [string, string][] = [
        ["Age bracket", group],
        ["Upper normal limit", limit.toFixed(2)],
      ];
      if (sipa > limit) {
        return {
          value: sipa,
          tone: "alarm",
          verdict: "Elevated SIPA for age",
          detail: `Exceeds ${limit.toFixed(2)}. In Acker 2015, elevated SIPA carried ${riskText} severe injury rate in this age band and 11% overall mortality.`,
          rows,
        };
      }
      return {
        value: sipa,
        tone: "ok",
        verdict: "Within normal SIPA range for age",
        detail: `At or below the ${limit.toFixed(2)} cut-off for ages ${group}. Reassess serially if bleeding or pain continues.`,
        rows,
      };
    },
    guide: {
      use: "Use on arrival in children aged 4 to 16 years with blunt trauma to catch compensated shock before blood pressure falls.",
      method: [
        "SIPA = maximum heart rate ÷ minimum systolic blood pressure.",
        "Elevated cut-offs: >1.22 (ages 4 to 6), >1.00 (ages 7 to 12), and >0.90 (ages 13 to 16).",
      ],
      cautions: [
        "Not validated in children under 4 years old or in penetrating trauma.",
        "Normal SIPA does not exclude intra-abdominal injury; perform full primary and secondary trauma surveys.",
      ],
    },
    references: [
      { text: "Acker SN, Ross JT, Partrick DA, Tong S, Bensard DD. J Pediatr Surg. 2015;50(2):331-334.", url: "https://www.ncbi.nlm.nih.gov/pubmed/25638631" },
      { text: "Linnaus ME, Notrica DM, Langlais CS, et al. J Pediatr Surg. 2017;52(2):340-344.", url: "https://www.ncbi.nlm.nih.gov/pubmed/27717564" },
    ],
  },
  {
    slug: "shock-index",
    name: "Shock Index",
    description: "Calculates the heart rate to systolic blood pressure ratio to flag occult hypovolaemia and shock in adults.",
    category: "critical-care",
    alsoIn: ["physiology", "surgery", "medicine"],
    keywords: ["shock index", "haemorrhage", "hemorrhage", "trauma", "sepsis", "hypovolaemia", "hypovolemia"],
    kind: "equation",
    fields: [
      num("heart_rate", "Heart rate", "bpm", 20, 260),
      num("systolic_blood_pressure", "Systolic blood pressure", "mmHg", 30, 260),
    ],
    compute: ({ heart_rate, systolic_blood_pressure }) => {
      const si = round(heart_rate / systolic_blood_pressure, 2);
      if (si < 0.5) {
        return {
          value: si,
          tone: "caution",
          verdict: "Below resting adult range",
          detail: "Typical resting adult values sit between 0.50 and 0.70; lower ratios reflect bradycardia or elevated systolic pressure.",
        };
      }
      if (si <= 0.7) {
        return {
          value: si,
          tone: "ok",
          verdict: "Normal resting range (0.50 to 0.70)",
          detail: "Falls within the classic resting adult range described by Allgöwer and Burri.",
        };
      }
      if (si <= 0.9) {
        return {
          value: si,
          tone: "caution",
          verdict: "Borderline (0.71 to 0.90)",
          detail: "Above the resting range; watch closely for early compensated hypovolaemia, pain, fever, or sepsis.",
        };
      }
      if (si <= 1.3) {
        return {
          value: si,
          tone: "elevated",
          verdict: "Elevated shock index (>0.90)",
          detail: "Values above 0.90 predict higher trauma mortality and transfusion need; values ≥1.00 signal overt circulatory compromise.",
        };
      }
      return {
        value: si,
        tone: "alarm",
        verdict: "Markedly elevated (>1.30)",
        detail: "Strongly associated with hospitalisation (LR 6.64) and mortality (LR 5.67) in emergency presentations.",
      };
    },
    guide: {
      use: "Use in adults with trauma, acute haemorrhage, suspected sepsis, or before intubation to detect circulatory stress earlier than hypotension alone.",
      method: ["Shock Index = heart rate (beats/min) ÷ systolic blood pressure (mmHg)."],
      cautions: [
        "Beta-blockers, pacemakers, pain, and chronic hypertension can mask or distort the heart rate to blood pressure ratio.",
        "For children aged 4 to 16 years with blunt trauma, use the age-adjusted SIPA score instead.",
      ],
    },
    references: [
      { text: "Allgöwer M, Burri C. Dtsch Med Wochenschr. 1967;92(43):1947-1950.", url: "https://www.thieme-connect.com/DOI/DOI?10.1055/s-0028-1106070" },
      { text: "Cannon CM, Braxton CC, Kling-Smith M, et al. J Trauma. 2009;67(6):1426-1430.", url: "https://www.ncbi.nlm.nih.gov/pubmed/20009697" },
    ],
  },
];

export default calcs;
