import { heading, pick, yes } from "../kit";
import type { Calc, Outcome } from "../types";

const ASCO_IRAE_REF = {
  text: "Brahmer JR, Lacchetti C, Schneider BJ, et al. J Clin Oncol. 2018;36(17):1714-1768.",
  url: "https://pubmed.ncbi.nlm.nih.gov/29442540/",
};

const SHARED_IRAE_CAUTION = "Involve the oncology team prescribing checkpoint blockade whenever an immune-related toxicity is suspected.";

function gradeLookup(outcomes: readonly Outcome[]) {
  return ({ grading }: Record<string, number>): Outcome => outcomes[grading - 1];
}

const calcs: Calc[] = [
  {
    slug: "irae-diabetes-mellitus",
    name: "ASCO irAE Grading: Diabetes Mellitus",
    description: "Grades immune checkpoint inhibitor-induced hyperglycaemia and diabetes severity in adults.",
    category: "endocrinology",
    alsoIn: ["oncology", "pharmacology", "medicine"],
    keywords: ["irae", "checkpoint inhibitor", "diabetes mellitus", "hyperglycaemia", "hyperglycemia", "dka"],
    kind: "scale",
    fields: [
      pick("grading", "Symptoms, glucose and ketosis findings", [
        ["No or mild symptoms; fasting glucose above normal up to 160 mg/dL (8.9 mmol/L); no ketosis or type 1 diabetes markers", 1],
        ["Moderate symptoms with preserved daily activities; fasting glucose >160 to 250 mg/dL (>8.9 to 13.9 mmol/L), or ketosis or type 1 diabetes markers at any glucose level", 2],
        ["Severe symptoms limiting daily activities; fasting glucose >250 to 500 mg/dL (>13.9 to 27.8 mmol/L)", 3],
        ["Life-threatening consequences or severe symptoms limiting daily activities; fasting glucose >500 mg/dL (>27.8 mmol/L)", 4],
      ]),
    ],
    compute: gradeLookup([
      {
        value: "Grade 1",
        tone: "caution",
        verdict: "Mild checkpoint inhibitor hyperglycaemia",
        detail: "Checkpoint therapy may continue with close monitoring; consider oral therapy for new type 2 diabetes and screen for type 1 diabetes if onset is abrupt.",
      },
      {
        value: "Grade 2",
        tone: "elevated",
        verdict: "Moderate hyperglycaemia or early type 1 diabetes",
        detail: "Consider holding checkpoint therapy until glucose is controlled; start insulin immediately and request urgent endocrine input if type 1 diabetes is suspected.",
      },
      {
        value: "Grade 3",
        tone: "alarm",
        verdict: "Severe checkpoint inhibitor diabetes",
        detail: "Hold checkpoint therapy until metabolic control returns; evaluate for ketoacidosis and initiate insulin with endocrine consultation.",
      },
      {
        value: "Grade 4",
        tone: "alarm",
        verdict: "Life-threatening hyperglycaemia or ketoacidosis",
        detail: "Hold checkpoint therapy and admit urgently for ketoacidosis resuscitation, intravenous insulin and electrolyte correction.",
      },
    ]),
    guide: {
      use: "Apply in adults developing new or worsening hyperglycaemia while receiving PD-1, PD-L1 or CTLA-4 blockade.",
      method: [
        "Select the highest severity tier matching symptoms, fasting glucose and ketosis or type 1 diabetes testing.",
        "Any ketosis or autoimmune type 1 diabetes finding places the patient in at least Grade 2 regardless of glucose level.",
      ],
      cautions: [
        "Checkpoint-related type 1 diabetes can present abruptly with diabetic ketoacidosis and is usually irreversible.",
        SHARED_IRAE_CAUTION,
      ],
    },
    references: [ASCO_IRAE_REF],
  },
  {
    slug: "irae-hypothyroidism",
    name: "ASCO irAE Grading: Hypothyroidism",
    description: "Grades primary hypothyroidism severity caused by immune checkpoint inhibitor therapy in adults.",
    category: "endocrinology",
    alsoIn: ["oncology", "pharmacology", "medicine"],
    keywords: ["irae", "checkpoint inhibitor", "hypothyroidism", "tsh", "thyroid"],
    kind: "scale",
    fields: [
      pick("grading", "Symptoms and TSH findings", [
        ["Asymptomatic with TSH elevated below 10 mIU/L", 1],
        ["Moderate symptoms with preserved daily activities, or TSH persistently >10 mIU/L", 2],
        ["Severe symptoms, medically significant or life-threatening features, unable to perform daily activities", 3],
      ]),
    ],
    compute: gradeLookup([
      {
        value: "Grade 1",
        tone: "caution",
        verdict: "Mild asymptomatic hypothyroidism",
        detail: "Continue checkpoint therapy and monitor TSH and free thyroxine closely.",
      },
      {
        value: "Grade 2",
        tone: "elevated",
        verdict: "Moderate hypothyroidism",
        detail: "Consider holding checkpoint therapy until symptoms settle; start levothyroxine if symptomatic or if TSH stays >10 mIU/L, and consider endocrine input.",
      },
      {
        value: "Grade 3-4",
        tone: "alarm",
        verdict: "Severe or life-threatening hypothyroidism",
        detail: "Hold checkpoint therapy, request urgent endocrine consultation and consider inpatient thyroid replacement.",
      },
    ]),
    guide: {
      use: "Use when adults on PD-1, PD-L1 or CTLA-4 inhibitors show abnormal TSH or free thyroxine levels or hypothyroid symptoms.",
      method: ["Match symptom burden, daily function and TSH threshold to Grade 1, Grade 2 or Grade 3-4."],
      cautions: [
        "Rule out central hypothyroidism and concomitant adrenal insufficiency before starting levothyroxine, so an adrenal crisis is not precipitated.",
        SHARED_IRAE_CAUTION,
      ],
    },
    references: [ASCO_IRAE_REF],
  },
  {
    slug: "irae-hepatitis",
    name: "ASCO irAE Grading: Hepatitis",
    description: "Grades immune-mediated liver toxicity severity in adults receiving checkpoint inhibitors.",
    category: "gastroenterology",
    alsoIn: ["oncology", "pharmacology", "medicine"],
    keywords: ["irae", "checkpoint inhibitor", "hepatitis", "transaminitis", "liver toxicity"],
    kind: "scale",
    fields: [
      pick("grading", "Clinical status and liver biochemistry", [
        ["No symptoms; transaminases (AST or ALT) >1 to 3.0× ULN, or bilirubin >1 to 1.5× ULN", 1],
        ["No symptoms; transaminases (AST or ALT) >3.0 to 5.0× ULN, or bilirubin >1.5 to 3.0× ULN", 2],
        ["Symptomatic hepatic dysfunction, biopsy fibrosis, compensated cirrhosis or hepatitis flare; transaminases >5 to 20× ULN, or bilirubin >3 to 10× ULN", 3],
        ["Decompensated hepatic failure (ascites, coagulopathy, encephalopathy or coma), transaminases >20× ULN, or bilirubin >10× ULN", 4],
      ]),
    ],
    compute: gradeLookup([
      {
        value: "Grade 1",
        tone: "caution",
        verdict: "Mild transaminase or bilirubin rise",
        detail: "Usually continue checkpoint therapy with frequent liver test monitoring while excluding viral or drug causes.",
      },
      {
        value: "Grade 2",
        tone: "elevated",
        verdict: "Moderate immune-mediated hepatitis",
        detail: "Hold checkpoint therapy, exclude competing causes and consider prednisone 0.5 to 1 mg/kg/day if values fail to improve.",
      },
      {
        value: "Grade 3",
        tone: "alarm",
        verdict: "Severe immune-mediated hepatitis",
        detail: "Permanently discontinue checkpoint therapy and start systemic corticosteroids at 1 to 2 mg/kg/day.",
      },
      {
        value: "Grade 4",
        tone: "alarm",
        verdict: "Life-threatening hepatic injury",
        detail: "Permanently discontinue checkpoint therapy, admit to hospital and start intravenous methylprednisolone 1 to 2 mg/kg/day with hepatology input.",
      },
    ]),
    guide: {
      use: "Use in adults on checkpoint blockade who develop elevated AST, ALT or total bilirubin, or symptoms of liver injury.",
      method: ["Assign the highest grade satisfied by clinical features, aminotransferases or total bilirubin relative to the upper limit of normal (ULN)."],
      cautions: [
        "Avoid infliximab for steroid-refractory checkpoint hepatitis because of hepatotoxicity; mycophenolate mofetil is preferred.",
        SHARED_IRAE_CAUTION,
      ],
    },
    references: [ASCO_IRAE_REF],
  },
  {
    slug: "irae-pneumonitis",
    name: "ASCO irAE Grading: Pneumonitis",
    description: "Grades immune-mediated lung inflammation severity in adults on checkpoint inhibitor therapy.",
    category: "pulmonology",
    alsoIn: ["oncology", "pharmacology", "critical-care"],
    keywords: ["irae", "checkpoint inhibitor", "pneumonitis", "interstitial lung disease", "pulmonary toxicity"],
    kind: "scale",
    fields: [
      pick("grading", "Symptoms and chest imaging extent", [
        ["Asymptomatic; limited to one lobe or <25% of lung parenchyma, detected clinically or on imaging only", 1],
        ["Symptomatic with >1 lobe or 25 to 50% of lung parenchyma affected; limits instrumental daily activities and needs medical treatment", 2],
        ["Severe symptoms requiring admission; all lobes or >50% of lung parenchyma affected; limits self-care and needs oxygen", 3],
        ["Life-threatening respiratory failure needing urgent airway support such as intubation", 4],
      ]),
    ],
    compute: gradeLookup([
      {
        value: "Grade 1",
        tone: "caution",
        verdict: "Mild asymptomatic pneumonitis",
        detail: "Hold checkpoint therapy if imaging shows progression; repeat chest CT in 3 to 4 weeks and treat as Grade 2 if unimproved.",
      },
      {
        value: "Grade 2",
        tone: "elevated",
        verdict: "Moderate symptomatic pneumonitis",
        detail: "Hold checkpoint therapy, exclude infection and start prednisone 1 to 2 mg/kg/day with pulmonology review.",
      },
      {
        value: "Grade 3",
        tone: "alarm",
        verdict: "Severe pneumonitis requiring hospitalisation",
        detail: "Permanently discontinue checkpoint therapy, admit for oxygen and intravenous methylprednisolone 1 to 2 mg/kg/day, and cover empirically for infection.",
      },
      {
        value: "Grade 4",
        tone: "alarm",
        verdict: "Life-threatening respiratory compromise",
        detail: "Permanently discontinue checkpoint therapy, arrange intensive care support and administer high-dose intravenous corticosteroids.",
      },
    ]),
    guide: {
      use: "Use when adults receiving checkpoint inhibitors present with cough, dyspnoea, chest discomfort or new parenchymal infiltrates on CT.",
      method: ["Select the worst grade matching clinical severity, oxygen need and parenchymal involvement."],
      cautions: [
        "Always exclude opportunistic or bacterial pneumonia before attributing infiltrates solely to immunotherapy.",
        SHARED_IRAE_CAUTION,
      ],
    },
    references: [ASCO_IRAE_REF],
  },
  {
    slug: "irae-nephritis",
    name: "ASCO irAE Grading: Nephritis",
    description: "Grades immune-mediated acute kidney injury severity during checkpoint inhibitor therapy.",
    category: "nephrology",
    alsoIn: ["oncology", "pharmacology", "medicine"],
    keywords: ["irae", "checkpoint inhibitor", "nephritis", "acute kidney injury", "creatinine"],
    kind: "scale",
    fields: [
      pick("grading", "Serum creatinine rise and clinical severity", [
        ["Creatinine rise >0.3 mg/dL or 1.5 to 2.0× above baseline", 1],
        ["Creatinine >2.0 to 3.0× above baseline", 2],
        ["Creatinine >3.0× baseline or >4.0 mg/dL; hospitalisation indicated", 3],
        ["Life-threatening renal failure or dialysis indicated", 4],
      ]),
    ],
    compute: gradeLookup([
      {
        value: "Grade 1",
        tone: "caution",
        verdict: "Mild checkpoint-associated kidney injury",
        detail: "Consider holding checkpoint therapy while checking volume status, contrast exposure and nephrotoxic drugs; monitor creatinine weekly.",
      },
      {
        value: "Grade 2",
        tone: "elevated",
        verdict: "Moderate checkpoint-associated nephritis",
        detail: "Hold checkpoint therapy, consult nephrology and start prednisone 0.5 to 1 mg/kg/day once other causes are excluded.",
      },
      {
        value: "Grade 3",
        tone: "alarm",
        verdict: "Severe checkpoint-associated nephritis",
        detail: "Permanently discontinue checkpoint therapy, consult nephrology and start systemic corticosteroids at 1 to 2 mg/kg/day.",
      },
      {
        value: "Grade 4",
        tone: "alarm",
        verdict: "Life-threatening kidney injury",
        detail: "Permanently discontinue checkpoint therapy, admit for renal replacement evaluation and start high-dose intravenous corticosteroids.",
      },
    ]),
    guide: {
      use: "Use when adults treated with checkpoint inhibitors develop rising serum creatinine or clinical signs of acute interstitial nephritis.",
      method: ["Grade according to peak serum creatinine change from baseline or dialysis requirement."],
      cautions: [
        "Screen for reversible pre-renal factors, obstruction and culprit drugs such as proton pump inhibitors or NSAIDs.",
        "Defer kidney biopsy unless steroid treatment fails or an alternative glomerular disease is likely.",
        SHARED_IRAE_CAUTION,
      ],
    },
    references: [ASCO_IRAE_REF],
  },
  {
    slug: "icc-primary-myelofibrosis",
    name: "ICC Diagnostic Criteria for Primary Myelofibrosis (PMF)",
    description: "Classifies suspected primary myelofibrosis into prefibrotic or overt fibrotic stages using 2022 ICC criteria.",
    category: "hematology",
    alsoIn: ["pathology", "oncology", "medicine"],
    keywords: ["primary myelofibrosis", "pmf", "pre-pmf", "icc 2022", "anaemia", "anemia", "leukocytosis"],
    kind: "criteria",
    fields: [
      heading("Major criteria"),
      yes("m1_1", "Marrow shows atypical megakaryocytes with fibrosis grade <2", 1, {
        optional: true,
        hint: "Age-adjusted hypercellularity, granulocytic proliferation and often reduced erythropoiesis (prefibrotic PMF)",
      }),
      yes("m1_2", "Marrow shows atypical megakaryocytes with reticulin or collagen fibrosis grade 2 or 3", 1, {
        optional: true,
        hint: "Supports overt fibrotic PMF",
      }),
      yes("m2_1", "JAK2, CALR or MPL driver mutation, or another clonal marker", 1, {
        optional: true,
        hint: "Satisfies Major Criterion 2 for either stage",
      }),
      yes("m2_2_1", "No reactive bone marrow reticulin fibrosis", 1, {
        optional: true,
        hint: "Alternative Major Criterion 2 for prefibrotic PMF when clonal markers are absent",
      }),
      yes("m2_2_2", "No reactive myelofibrosis", 1, {
        optional: true,
        hint: "Alternative Major Criterion 2 for overt fibrotic PMF when clonal markers are absent",
      }),
      yes("m3", "Criteria for ET, PV, BCR::ABL1 CML, MDS or other myeloid neoplasms are excluded", 1, { optional: true }),
      heading("Minor criteria"),
      yes("mi1", "Anaemia not explained by another condition", 1, { optional: true }),
      yes("mi2", "Leukocytosis ≥11 × 10⁹/L", 1, { optional: true }),
      yes("mi3", "Palpable splenomegaly", 1, { optional: true }),
      yes("mi4", "Serum LDH above the reference range", 1, { optional: true }),
      yes("mi5", "Leukoerythroblastosis", 1, {
        optional: true,
        hint: "Counts as a minor criterion for overt fibrotic PMF only, not prefibrotic PMF",
      }),
    ],
    compute: ({ m1_1 = 0, m1_2 = 0, m2_1 = 0, m2_2_1 = 0, m2_2_2 = 0, m3 = 0, mi1 = 0, mi2 = 0, mi3 = 0, mi4 = 0, mi5 = 0 }) => {
      if (m1_1 === 1 && m1_2 === 1) {
        return {
          value: "Unclear",
          tone: "caution",
          verdict: "Biopsy fibrosis grades conflict",
          detail: "Select either fibrosis grade <2 (prefibrotic) or grade 2 to 3 (overt fibrotic), not both.",
        };
      }
      const minorPre = mi1 + mi2 + mi3 + mi4;
      const minorOvert = minorPre + mi5;
      const preMet = m1_1 === 1 && (m2_1 === 1 || m2_2_1 === 1) && m3 === 1 && minorPre >= 1;
      const overtMet = m1_2 === 1 && (m2_1 === 1 || m2_2_2 === 1) && m3 === 1 && minorOvert >= 1;

      if (overtMet) {
        return {
          value: "Overt PMF",
          tone: "alarm",
          verdict: "Diagnostic criteria met for overt fibrotic primary myelofibrosis",
          detail: "All 3 major criteria and at least 1 minor criterion are present; verify minor criteria on two consecutive assessments.",
          rows: [["Minor criteria met (overt PMF)", `${minorOvert} of 5`]],
        };
      }
      if (preMet) {
        return {
          value: "Pre-PMF",
          tone: "elevated",
          verdict: "Diagnostic criteria met for early/prefibrotic primary myelofibrosis",
          detail: "All 3 major criteria and at least 1 minor criterion are present; verify minor criteria on two consecutive assessments.",
          rows: [["Minor criteria met (pre-PMF)", `${minorPre} of 4`]],
        };
      }
      return {
        value: "Not met",
        tone: "info",
        verdict: "ICC diagnostic criteria for primary myelofibrosis are not met",
        detail: "Requires all 3 stage-specific major criteria plus at least 1 minor criterion confirmed on two consecutive assessments.",
        rows: [
          ["Pre-PMF minor criteria met", `${minorPre} of 4`],
          ["Overt PMF minor criteria met", `${minorOvert} of 5`],
        ],
      };
    },
    guide: {
      use: "Use during bone marrow and molecular workup of suspected myeloproliferative neoplasms to diagnose primary myelofibrosis and separate prefibrotic from overt fibrotic disease.",
      method: [
        "All 3 major criteria for the relevant stage plus at least 1 stage-eligible minor criterion are required.",
        "Leukoerythroblastosis counts towards overt fibrotic PMF but is not a minor criterion for prefibrotic PMF.",
      ],
      cautions: [
        "Prefibrotic PMF with thrombocytosis closely resembles essential thrombocythaemia; careful megakaryocyte morphology assessment is essential.",
        "ICC 2022 criteria differ slightly from the 5th-edition WHO classification.",
      ],
    },
    references: [
      {
        text: "Arber DA, Orazi A, Hasserjian RP, et al. Blood. 2022;140(11):1200-1228.",
        url: "https://pubmed.ncbi.nlm.nih.gov/35767897/",
      },
      {
        text: "Tefferi A. Am J Hematol. 2023;98(5):801-821.",
        url: "https://pubmed.ncbi.nlm.nih.gov/36680511/",
      },
    ],
  },
];

export default calcs;
