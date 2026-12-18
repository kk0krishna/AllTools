import { heading, pick, yes } from "../kit";
import type { Calc, Outcome, Values } from "../types";

interface HfaIcosSpec {
  veryHigh: readonly [id: string, match?: number][];
  high: readonly [id: string, match?: number][];
  medium: readonly [id: string, points: number, match?: number][];
}

function countMatches(values: Values, items: readonly [id: string, match?: number][]): number {
  return items.reduce((total, [id, match = 1]) => total + (values[id] === match ? 1 : 0), 0);
}

/** Stratifies baseline cardiovascular risk using the HFA-ICOS tier hierarchy. */
function hfaIcosOutcome(values: Values, spec: HfaIcosSpec): Outcome {
  const veryHighCount = countMatches(values, spec.veryHigh);
  const highCount = countMatches(values, spec.high);
  const mediumPoints = spec.medium.reduce((pts, [id, weight, match = 1]) => pts + (values[id] === match ? weight : 0), 0);
  const rows: [string, string][] = [
    ["Medium-risk points", `${mediumPoints}`],
    ["High-risk factors", `${highCount}`],
    ["Very high-risk factors", `${veryHighCount}`],
  ];

  if (veryHighCount > 0) {
    return {
      value: "Very high",
      tone: "alarm",
      verdict: "Very high baseline cardiotoxicity risk",
      detail: "Estimated risk >20%. Weigh oncology benefit against cardiac hazard and refer to cardio-oncology for closer surveillance.",
      rows,
    };
  }
  if (highCount > 0 || mediumPoints >= 5) {
    return {
      value: "High",
      tone: "alarm",
      verdict: "High baseline cardiotoxicity risk",
      detail: "Estimated risk 10 to 19%. Weigh oncology benefit against cardiac hazard and refer to cardio-oncology for closer surveillance.",
      rows,
    };
  }
  if (mediumPoints >= 2) {
    return {
      value: "Medium",
      tone: "elevated",
      verdict: "Medium baseline cardiotoxicity risk",
      detail: "Estimated risk 2 to 9%. Optimise modifiable risk factors, intensify cardiac follow-up and consider cardiology input.",
      rows,
    };
  }
  return {
    value: "Low",
    tone: "ok",
    verdict: "Low baseline cardiotoxicity risk",
    detail: "Estimated risk under 2%. Proceed with planned therapy alongside standard cardiac surveillance.",
    rows,
  };
}

const HFA_ICOS_SPEC_HER2: HfaIcosSpec = {
  veryHigh: [["a"], ["p"]],
  high: [["b"], ["c"], ["d"], ["e", 2], ["j", 2], ["o", 2]],
  medium: [
    ["e", 2, 1],
    ["g", 2],
    ["h", 2],
    ["i", 2],
    ["j", 2, 1],
    ["l", 1],
    ["m", 1],
    ["n", 1],
    ["o", 1, 1],
    ["q", 2],
    ["r", 2],
    ["s", 1],
    ["t", 1],
  ],
};

const HFA_ICOS_SPEC_CML: HfaIcosSpec = {
  veryHigh: [["a"], ["b"]],
  high: [["c"], ["d"], ["e"], ["f"], ["g"], ["j", 2], ["l", 3], ["o"], ["u"]],
  medium: [
    ["h", 2],
    ["i", 2],
    ["j", 2, 1],
    ["l", 1, 1],
    ["l", 2, 2],
    ["p", 2],
    ["q", 1],
    ["r", 1],
    ["s", 1],
    ["t", 1],
    ["w", 1],
  ],
};

const HFA_ICOS_SPEC_MYELOMA: HfaIcosSpec = {
  veryHigh: [["a"], ["b"], ["c"], ["d"], ["e"]],
  high: [["f"], ["g", 2], ["l"], ["m", 2], ["t"]],
  medium: [
    ["g", 2, 1],
    ["i", 2],
    ["j", 1],
    ["k", 2],
    ["m", 1, 1],
    ["o", 1],
    ["p", 1],
    ["q", 1],
    ["r", 1],
    ["s", 1],
    ["u", 1],
    ["v", 1],
    ["w", 1],
    ["x", 1],
  ],
};

const HFA_ICOS_SPEC_VEGF: HfaIcosSpec = {
  veryHigh: [["a"], ["b"]],
  high: [["c"], ["d", 2], ["f", 2], ["k", 2], ["m"], ["r"]],
  medium: [
    ["d", 2, 1],
    ["f", 2, 1],
    ["h", 2],
    ["i", 1],
    ["j", 1],
    ["k", 1, 1],
    ["n", 1],
    ["o", 1],
    ["p", 1],
    ["q", 1],
    ["s", 1],
    ["t", 1],
    ["u", 1],
  ],
};

const LYON_REF = {
  text: "Lyon AR, Dent S, Stanway S, et al. Eur J Heart Fail. 2020;22(11):1945-1960.",
  url: "https://pubmed.ncbi.nlm.nih.gov/32463967/",
};

const SHARED_CAUTIONS = [
  "Based on expert consensus and literature synthesis rather than prospective outcome derivation across every regimen.",
  "Does not capture genetic susceptibility; low-risk patients can still develop cardiotoxicity.",
];

const calcs: Calc[] = [
  {
    slug: "hfa-icos-her2-cardiotoxicity",
    name: "HFA-ICOS Cardiotoxicity Risk (HER2-Targeted Therapy)",
    description: "Stratifies baseline cardiovascular toxicity risk before starting HER2-targeted cancer treatment.",
    category: "cardiology",
    alsoIn: ["oncology", "pharmacology", "medicine"],
    keywords: ["hfa-icos", "her2", "trastuzumab", "cardiotoxicity", "cardio-oncology"],
    kind: "criteria",
    fields: [
      heading("Previous cardiovascular disease"),
      yes("a", "Heart failure or cardiomyopathy", 1, { hint: "Very high-risk factor" }),
      yes("b", "Severe valvular heart disease", 1, { hint: "High-risk factor" }),
      yes("c", "Myocardial infarction or CABG", 1, { hint: "High-risk factor" }),
      yes("d", "Stable angina", 1, { hint: "High-risk factor" }),
      pick(
        "e",
        "Baseline LVEF",
        [
          [">54%", 0],
          ["50 to 54%", 1],
          ["<50%", 2],
        ],
        { initial: 0, hint: "50 to 54% scores 2 medium points; <50% is high risk" },
      ),
      yes("g", "Arrhythmia", 1, { hint: "Atrial fibrillation or flutter, or ventricular tachycardia or fibrillation (2 medium points)" }),
      heading("Cardiac biomarkers"),
      yes("h", "Elevated baseline troponin", 1, { hint: "Above local upper reference limit (2 medium points)" }),
      yes("i", "Elevated baseline BNP or NT-proBNP", 1, { hint: "Above local upper reference limit (2 medium points)" }),
      heading("Demographics and cardiovascular risk factors"),
      pick(
        "j",
        "Age",
        [
          ["<65 years", 0],
          ["65 to 79 years", 1],
          ["≥80 years", 2],
        ],
        { initial: 0, hint: "65 to 79 years scores 2 medium points; ≥80 years is high risk" },
      ),
      yes("l", "Hypertension", 1, { hint: "BP >140/90 mmHg or on antihypertensive therapy (1 medium point)" }),
      yes("m", "Diabetes mellitus", 1, { hint: "HbA1c >7.0% (>53 mmol/mol) or on glucose-lowering therapy (1 medium point)" }),
      yes("n", "Chronic kidney disease", 1, { hint: "eGFR <60 mL/min/1.73 m² (1 medium point)" }),
      heading("Current and prior cancer treatment"),
      pick(
        "o",
        "Current anthracycline regimen",
        [
          ["No anthracycline", 0],
          ["Sequential anthracycline before HER2 therapy", 1],
          ["Concurrent anthracycline and trastuzumab", 2],
        ],
        { initial: 0, hint: "Sequential scores 1 medium point; concurrent delivery is high risk" },
      ),
      yes("p", "Prior trastuzumab cardiotoxicity", 1, { hint: "Very high-risk factor" }),
      yes("q", "Prior anthracycline exposure", 1, { hint: "Remote exposure for a previous malignancy (2 medium points)" }),
      yes("r", "Prior left chest or mediastinal radiotherapy", 1, { hint: "2 medium points" }),
      heading("Lifestyle factors"),
      yes("s", "Current smoker or heavy smoking history", 1, { hint: "1 medium point" }),
      yes("t", "Obesity (BMI >30 kg/m²)", 1, { hint: "1 medium point" }),
    ],
    compute: (values) => hfaIcosOutcome(values, HFA_ICOS_SPEC_HER2),
    guide: {
      use: "Apply before initiating trastuzumab or other HER2-targeted agents in adults to judge baseline risk of left-ventricular dysfunction or heart failure.",
      method: [
        "Any very high-risk factor gives Very high risk.",
        "Any high-risk factor, or 5 or more medium points, gives High risk.",
        "2 to 4 medium points give Medium risk; 0 to 1 medium point gives Low risk.",
      ],
      cautions: [
        "Use the concurrent anthracycline option rather than sequential if trastuzumab is given alongside anthracyclines.",
        ...SHARED_CAUTIONS,
      ],
    },
    references: [LYON_REF],
  },
  {
    slug: "hfa-icos-cml-tki-cardiotoxicity",
    name: "HFA-ICOS Cardiotoxicity Risk (BCR-ABL TKIs for CML)",
    description: "Stratifies baseline cardiovascular toxicity risk before starting BCR-ABL tyrosine kinase inhibitors in CML.",
    category: "cardiology",
    alsoIn: ["hematology", "oncology", "pharmacology"],
    keywords: ["hfa-icos", "bcr-abl", "cml", "leukaemia", "leukemia", "tyrosine kinase inhibitor"],
    kind: "criteria",
    fields: [
      heading("Previous cardiovascular disease"),
      yes("a", "Arterial vascular disease", 1, { hint: "Ischaemic heart disease, PCI, CABG, stable angina, TIA, stroke or peripheral vascular disease (very high risk)" }),
      yes("b", "Prior arterial thrombosis with a TKI", 1, { hint: "Very high-risk factor" }),
      yes("c", "Heart failure or LVSD", 1, { hint: "High-risk factor" }),
      yes("d", "Prior BCR-ABL TKI-mediated LVSD", 1, { hint: "High-risk factor" }),
      yes("e", "Abnormal ankle-brachial index (≤0.9)", 1, { hint: "High-risk factor" }),
      yes("f", "Pulmonary arterial hypertension", 1, { hint: "Resting echocardiographic systolic PA pressure ≥35 mmHg (high risk)" }),
      yes("g", "Baseline LVEF <50%", 1, { hint: "High-risk factor" }),
      yes("h", "Venous thromboembolism (DVT or PE)", 1, { hint: "2 medium points" }),
      yes("i", "Arrhythmia", 1, { hint: "Atrial fibrillation or flutter, or ventricular tachycardia or fibrillation (2 medium points)" }),
      pick(
        "j",
        "Baseline QTc interval",
        [
          ["<450 ms (men) or <460 ms (women)", 0],
          ["450 to 479 ms (men) or 460 to 479 ms (women)", 1],
          ["≥480 ms", 2],
        ],
        { initial: 0, hint: "Borderline prolongation scores 2 medium points; ≥480 ms is high risk" },
      ),
      heading("Demographics and cardiovascular risk factors"),
      pick(
        "l",
        "Age",
        [
          ["<60 years", 0],
          ["60 to 64 years", 1],
          ["65 to 74 years", 2],
          ["≥75 years", 3],
        ],
        { initial: 0, hint: "60 to 64 scores 1 medium point, 65 to 74 scores 2, ≥75 is high risk" },
      ),
      yes("o", "10-year cardiovascular disease risk >20%", 1, { hint: "High-risk factor" }),
      yes("p", "Hypertension", 1, { hint: "BP >140/90 mmHg or on antihypertensive therapy (2 medium points)" }),
      yes("q", "Diabetes mellitus", 1, { hint: "HbA1c >7.0% (>53 mmol/mol) or on glucose-lowering therapy (1 medium point)" }),
      yes("r", "Hyperlipidaemia", 1, { hint: "Non-HDL cholesterol >3.8 mmol/L (>145 mg/dL) (1 medium point)" }),
      yes("s", "Chronic kidney disease", 1, { hint: "eGFR <60 mL/min/1.73 m² (1 medium point)" }),
      yes("t", "Family history of thrombophilia", 1, { hint: "1 medium point" }),
      heading("Lifestyle factors"),
      yes("u", "Current smoker or heavy smoking history", 1, { hint: "High-risk factor" }),
      yes("w", "Obesity (BMI >30 kg/m²)", 1, { hint: "1 medium point" }),
    ],
    compute: (values) => hfaIcosOutcome(values, HFA_ICOS_SPEC_CML),
    guide: {
      use: "Apply before starting second- or third-generation BCR-ABL TKIs in adults with CML to gauge vascular, arrhythmic and heart failure risks.",
      method: [
        "Any very high-risk factor gives Very high risk.",
        "Any high-risk factor, or 5 or more medium points, gives High risk.",
        "2 to 4 medium points give Medium risk; 0 to 1 medium point gives Low risk.",
      ],
      cautions: [
        "Toxicity profiles vary across individual TKIs (such as dasatinib-associated pulmonary hypertension or nilotinib/ponatinib arterial events).",
        ...SHARED_CAUTIONS,
      ],
    },
    references: [LYON_REF],
  },
  {
    slug: "hfa-icos-myeloma-cardiotoxicity",
    name: "HFA-ICOS Cardiotoxicity Risk (Multiple Myeloma)",
    description: "Stratifies baseline cardiovascular toxicity risk before starting proteasome inhibitors or immunomodulators in myeloma.",
    category: "cardiology",
    alsoIn: ["hematology", "oncology", "pharmacology"],
    keywords: ["hfa-icos", "multiple myeloma", "proteasome inhibitor", "carfilzomib", "amyloidosis"],
    kind: "criteria",
    fields: [
      heading("Previous cardiovascular disease"),
      yes("a", "Heart failure or cardiomyopathy", 1, { hint: "Very high-risk factor" }),
      yes("b", "Prior proteasome inhibitor cardiotoxicity", 1, { hint: "Very high-risk factor" }),
      yes("c", "Venous thrombosis (DVT or PE)", 1, { hint: "Very high-risk factor" }),
      yes("d", "Cardiac amyloidosis", 1, { hint: "Very high-risk factor" }),
      yes("e", "Arterial vascular disease", 1, { hint: "Ischaemic heart disease, PCI, CABG, stable angina, TIA, stroke or peripheral vascular disease (very high risk)" }),
      yes("f", "Prior immunomodulatory drug cardiovascular toxicity", 1, { hint: "High-risk factor" }),
      pick(
        "g",
        "Baseline LVEF",
        [
          [">54%", 0],
          ["50 to 54%", 1],
          ["<50%", 2],
        ],
        { initial: 0, hint: "50 to 54% scores 2 medium points; <50% is high risk" },
      ),
      yes("i", "Arrhythmia", 1, { hint: "Atrial fibrillation or flutter, or ventricular tachycardia or fibrillation (2 medium points)" }),
      yes("j", "Left ventricular hypertrophy", 1, { hint: "LV wall thickness >1.2 cm (1 medium point)" }),
      heading("Cardiac biomarkers"),
      yes("k", "Elevated baseline troponin", 1, { hint: "Above local upper reference limit (2 medium points)" }),
      yes("l", "Elevated baseline BNP or NT-proBNP", 1, { hint: "Above local upper reference limit (high risk)" }),
      heading("Demographics and cardiovascular risk factors"),
      pick(
        "m",
        "Age",
        [
          ["<65 years", 0],
          ["65 to 74 years", 1],
          ["≥75 years", 2],
        ],
        { initial: 0, hint: "65 to 74 scores 1 medium point; ≥75 is high risk" },
      ),
      yes("o", "Hypertension", 1, { hint: "BP >140/90 mmHg or on antihypertensive therapy (1 medium point)" }),
      yes("p", "Diabetes mellitus", 1, { hint: "HbA1c >7.0% (>53 mmol/mol) or on glucose-lowering therapy (1 medium point)" }),
      yes("q", "Hyperlipidaemia", 1, { hint: "Non-HDL cholesterol >3.8 mmol/L (>145 mg/dL) (1 medium point)" }),
      yes("r", "Chronic kidney disease", 1, { hint: "eGFR <60 mL/min/1.73 m² (1 medium point)" }),
      yes("s", "Family history of thrombophilia", 1, { hint: "1 medium point" }),
      heading("Cancer treatment history and regimen"),
      yes("t", "Prior anthracycline exposure", 1, { hint: "High-risk factor" }),
      yes("u", "Prior thoracic spine radiotherapy", 1, { hint: "1 medium point" }),
      yes("v", "High-dose dexamethasone (>160 mg/month)", 1, { hint: "1 medium point" }),
      heading("Lifestyle factors"),
      yes("w", "Current smoker or heavy smoking history", 1, { hint: "1 medium point" }),
      yes("x", "Obesity (BMI >30 kg/m²)", 1, { hint: "1 medium point" }),
    ],
    compute: (values) => hfaIcosOutcome(values, HFA_ICOS_SPEC_MYELOMA),
    guide: {
      use: "Use before initiating proteasome inhibitors, immunomodulatory drugs, alkylators or monoclonal antibodies in adults with multiple myeloma.",
      method: [
        "Any very high-risk factor gives Very high risk.",
        "Any high-risk factor, or 5 or more medium points, gives High risk.",
        "2 to 4 medium points give Medium risk; 0 to 1 medium point gives Low risk.",
      ],
      cautions: [
        "Age 64 falls into the under-65 low-risk band per the published HFA-ICOS proforma.",
        ...SHARED_CAUTIONS,
      ],
    },
    references: [LYON_REF],
  },
  {
    slug: "hfa-icos-vegf-cardiotoxicity",
    name: "HFA-ICOS Cardiotoxicity Risk (VEGF Inhibitors)",
    description: "Stratifies baseline cardiovascular toxicity risk before starting VEGF inhibitor cancer therapy.",
    category: "cardiology",
    alsoIn: ["oncology", "pharmacology", "nephrology"],
    keywords: ["hfa-icos", "vegf inhibitor", "bevacizumab", "hypertension", "cardiotoxicity"],
    kind: "criteria",
    fields: [
      heading("Previous cardiovascular disease"),
      yes("a", "Heart failure or cardiomyopathy", 1, { hint: "Very high-risk factor" }),
      yes("b", "Arterial vascular disease", 1, { hint: "Ischaemic heart disease, PCI, CABG, stable angina, TIA, stroke or peripheral vascular disease (very high risk)" }),
      yes("c", "Venous thrombosis (DVT or PE)", 1, { hint: "High-risk factor" }),
      pick(
        "d",
        "Baseline LVEF",
        [
          [">54%", 0],
          ["50 to 54%", 1],
          ["<50%", 2],
        ],
        { initial: 0, hint: "50 to 54% scores 2 medium points; <50% is high risk" },
      ),
      pick(
        "f",
        "Baseline QTc interval",
        [
          ["<450 ms (men) or <460 ms (women)", 0],
          ["450 to 479 ms (men) or 460 to 479 ms (women)", 1],
          ["≥480 ms", 2],
        ],
        { initial: 0, hint: "Borderline prolongation scores 2 medium points; ≥480 ms is high risk" },
      ),
      yes("h", "Arrhythmia", 1, { hint: "Atrial fibrillation or flutter, or ventricular tachycardia or fibrillation (2 medium points)" }),
      heading("Cardiac biomarkers"),
      yes("i", "Elevated baseline troponin", 1, { hint: "Above local upper reference limit (1 medium point)" }),
      yes("j", "Elevated baseline BNP or NT-proBNP", 1, { hint: "Above local upper reference limit (1 medium point)" }),
      heading("Demographics and cardiovascular risk factors"),
      pick(
        "k",
        "Age",
        [
          ["<65 years", 0],
          ["65 to 74 years", 1],
          ["≥75 years", 2],
        ],
        { initial: 0, hint: "65 to 74 scores 1 medium point; ≥75 is high risk" },
      ),
      yes("m", "Hypertension", 1, { hint: "BP >140/90 mmHg or on antihypertensive therapy (high risk)" }),
      yes("n", "Diabetes mellitus", 1, { hint: "HbA1c >7.0% (>53 mmol/mol) or on glucose-lowering therapy (1 medium point)" }),
      yes("o", "Hyperlipidaemia", 1, { hint: "Non-HDL cholesterol >3.8 mmol/L (>145 mg/dL) (1 medium point)" }),
      yes("p", "Chronic kidney disease", 1, { hint: "eGFR <60 mL/min/1.73 m² (1 medium point)" }),
      yes("q", "Proteinuria", 1, { hint: "1 medium point" }),
      heading("Prior cardiotoxic cancer treatment"),
      yes("r", "Prior anthracycline exposure", 1, { hint: "High-risk factor" }),
      yes("s", "Prior left chest or mediastinal radiotherapy", 1, { hint: "1 medium point" }),
      heading("Lifestyle factors"),
      yes("t", "Current smoker or heavy smoking history", 1, { hint: "1 medium point" }),
      yes("u", "Obesity (BMI >30 kg/m²)", 1, { hint: "1 medium point" }),
    ],
    compute: (values) => hfaIcosOutcome(values, HFA_ICOS_SPEC_VEGF),
    guide: {
      use: "Use before initiating anti-VEGF monoclonal antibodies or VEGF tyrosine kinase inhibitors in adults to plan blood pressure and cardiac surveillance.",
      method: [
        "Any very high-risk factor gives Very high risk.",
        "Any high-risk factor, or 5 or more medium points, gives High risk.",
        "2 to 4 medium points give Medium risk; 0 to 1 medium point gives Low risk.",
      ],
      cautions: [
        "Baseline hypertension carries a high-risk weight because VEGF inhibition commonly precipitates severe blood pressure rises.",
        ...SHARED_CAUTIONS,
      ],
    },
    references: [LYON_REF],
  },
];

export default calcs;
