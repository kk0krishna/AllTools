import { num, pick, round } from "../kit";
import type { Calc, Outcome } from "../types";

const TNK_MG_PER_KG = 0.25;
const TNK_MAX_MG = 25;
const TNK_CONCENTRATION_MG_PER_ML = 5;
const TNK_VIAL_50_ML = 10;
const TNK_VIAL_25_ML = 5;

const UISS_LOCALISED_LOW: Omit<Outcome, "rows"> = {
  value: "Low risk",
  tone: "ok",
  verdict: "Localised low-risk renal cell carcinoma",
  detail: "Published 5-year disease-specific survival in the Zisman 2002 cohort was 91.1%.",
};

const UISS_LOCALISED_INTERMEDIATE: Omit<Outcome, "rows"> = {
  value: "Intermediate risk",
  tone: "caution",
  verdict: "Localised intermediate-risk renal cell carcinoma",
  detail: "Published 5-year disease-specific survival in the Zisman 2002 cohort was 80.4%.",
};

const UISS_LOCALISED_HIGH: Omit<Outcome, "rows"> = {
  value: "High risk",
  tone: "alarm",
  verdict: "Localised high-risk renal cell carcinoma",
  detail: "Published 5-year disease-specific survival in the Zisman 2002 cohort was 54.7%.",
};

const UISS_METASTATIC_LOW: Omit<Outcome, "rows"> = {
  value: "Low risk",
  tone: "elevated",
  verdict: "Metastatic or node-positive low-risk renal cell carcinoma",
  detail: "Published 5-year disease-specific survival in the Zisman 2002 cohort was 32.0%.",
};

const UISS_METASTATIC_INTERMEDIATE: Omit<Outcome, "rows"> = {
  value: "Intermediate risk",
  tone: "alarm",
  verdict: "Metastatic or node-positive intermediate-risk renal cell carcinoma",
  detail: "Published 5-year disease-specific survival in the Zisman 2002 cohort was 19.5%.",
};

const UISS_METASTATIC_HIGH: Omit<Outcome, "rows"> = {
  value: "High risk",
  tone: "alarm",
  verdict: "Metastatic or node-positive high-risk renal cell carcinoma",
  detail: "Published 5-year disease-specific survival in the Zisman 2002 cohort was 0%.",
};

const calcs: Calc[] = [
  {
    slug: "sins-score",
    name: "Spinal Instability Neoplastic Scale (SINS)",
    description: "Estimates structural stability of a neoplastic spine lesion from imaging and pain features to guide surgical referral.",
    category: "oncology",
    alsoIn: ["orthopedics", "radiology", "neurology", "surgery"],
    keywords: ["sins", "spinal instability", "spine metastasis", "neoplastic spine", "vertebral collapse", "spinal tumor", "spinal tumour"],
    kind: "score",
    fields: [
      pick(
        "q1",
        "Anatomical spine region",
        [
          ["Sacral rigid segment (S2 to S5)", 0],
          ["Thoracic semirigid segment (T3 to T10)", 1],
          ["Mobile cervical or lumbar segment (C3 to C6, L2 to L4)", 2],
          ["Junctional segment (occiput to C2, C7 to T2, T11 to L1, L5 to S1)", 3],
        ],
        { initial: 0 },
      ),
      pick(
        "q2",
        "Mechanical back or neck pain",
        [
          ["Painless lesion", 0],
          ["Occasional non-mechanical discomfort", 1],
          ["Pain brought on by loading or movement", 3],
        ],
        { initial: 0, hint: "Eased by lying flat and provoked by movement or weight-bearing" },
      ),
      pick(
        "q3",
        "Radiographic bone appearance",
        [
          ["Osteoblastic", 0],
          ["Mixed blastic and lytic", 1],
          ["Osteolytic", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "q4",
        "Spinal alignment on imaging",
        [
          ["Preserved alignment", 0],
          ["New kyphosis or scoliosis", 2],
          ["Subluxation or vertebral translation", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "q5",
        "Vertebral body height loss",
        [
          ["None, with half or less of body involved", 0],
          ["No height loss, over 50% of body involved", 1],
          ["Collapse under 50% of body height", 2],
          ["Collapse over 50% of body height", 3],
        ],
        { initial: 0 },
      ),
      pick(
        "q6",
        "Posterior element involvement",
        [
          ["Absent", 0],
          ["One side only", 1],
          ["Both sides", 3],
        ],
        { initial: 0, hint: "Tumour invasion or fracture of facet, pedicle, or costovertebral joint" },
      ),
    ],
    bands: [
      {
        upTo: 6,
        tone: "ok",
        verdict: "Stable spine",
        detail: "Structural integrity is maintained; mechanical stabilisation surgery is usually not needed.",
      },
      {
        upTo: 12,
        tone: "caution",
        verdict: "Indeterminate or potentially unstable",
        detail: "Arrange a spine surgical review to assess whether stabilisation is needed alongside radiotherapy or systemic treatment.",
      },
      {
        upTo: Infinity,
        tone: "alarm",
        verdict: "Unstable spine",
        detail: "Urgent spine surgical consultation is advised because mechanical collapse and cord compromise are likely.",
      },
    ],
    guide: {
      use: "Apply at diagnosis and follow-up in adults with primary or metastatic vertebral tumours to judge mechanical stability.",
      method: [
        "Score each of the six clinical and imaging domains and sum them (range 0 to 18).",
        "0 to 6 points indicates a stable lesion, 7 to 12 indeterminate stability, and 13 to 18 frank instability.",
      ],
      cautions: [
        "Evaluate each affected vertebral level separately rather than adding points across multiple lesions.",
        "SINS measures mechanical stability alone and must be weighed alongside neurological status, tumour radiosensitivity, and overall fitness.",
      ],
    },
    references: [
      {
        text: "Fisher CG, DiPaola CP, Ryken TC, et al. Spine (Phila Pa 1976). 2010;35(22):E1221-E1229.",
        url: "https://pubmed.ncbi.nlm.nih.gov/20562730/",
      },
      {
        text: "Fisher CG, Schouten R, Versteeg AL, et al. Radiat Oncol. 2014;9:69.",
        url: "https://pubmed.ncbi.nlm.nih.gov/24594004/",
      },
    ],
  },
  {
    slug: "ssign-score",
    name: "Mayo SSIGN Score for Renal Cell Carcinoma",
    description: "Predicts cancer-specific survival after radical nephrectomy for clear cell renal cell carcinoma using four pathology features.",
    category: "oncology",
    alsoIn: ["nephrology", "pathology", "surgery"],
    keywords: ["ssign", "renal cell carcinoma", "rcc", "clear cell", "nephrectomy", "kidney cancer", "prognosis"],
    kind: "score",
    fields: [
      pick(
        "t",
        "Primary tumour stage (pT)",
        [
          ["pT1", 0],
          ["pT2", 1],
          ["pT3a, pT3b, or pT3c", 2],
          ["pT4", 4],
        ],
        { initial: 0, hint: "Pathological TNM stage" },
      ),
      pick(
        "n",
        "Regional lymph node stage (pN)",
        [
          ["pNx or pN0", 0],
          ["pN1 or pN2", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "m",
        "Distant metastasis (M)",
        [
          ["M0", 0],
          ["M1", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "tumor",
        "Largest tumour diameter",
        [
          ["Under 5 cm", 0],
          ["5 cm or larger", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "nuc",
        "Nuclear grade",
        [
          ["Grade 1 or 2", 0],
          ["Grade 3", 1],
          ["Grade 4", 3],
        ],
        { initial: 0 },
      ),
      pick(
        "nec",
        "Histological tumour necrosis",
        [
          ["Absent", 0],
          ["Present", 2],
        ],
        { initial: 0 },
      ),
    ],
    bands: [
      {
        upTo: 2,
        tone: "ok",
        verdict: "Low risk (0 to 2 points)",
        detail: "Estimated cancer-specific survival: 99.7% at 1 year, 98.7% at 3 years, 97.3% at 5 years, 96.0% at 7 years, and 93.6% at 10 years.",
      },
      {
        upTo: 4,
        tone: "caution",
        verdict: "Low-intermediate risk (3 to 4 points)",
        detail: "Estimated cancer-specific survival: 98.1% at 1 year, 93.4% at 3 years, 89.8% at 5 years, 84.0% at 7 years, and 77.9% at 10 years.",
      },
      {
        upTo: 6,
        tone: "elevated",
        verdict: "Intermediate risk (5 to 6 points)",
        detail: "Estimated cancer-specific survival: 92.9% at 1 year, 83.8% at 3 years, 74.1% at 5 years, 65.0% at 7 years, and 57.3% at 10 years.",
      },
      {
        upTo: 9,
        tone: "alarm",
        verdict: "High risk (7 to 9 points)",
        detail: "Estimated cancer-specific survival: 76.5% at 1 year, 46.9% at 3 years, 38.6% at 5 years, 29.0% at 7 years, and 25.9% at 10 years.",
      },
      {
        upTo: Infinity,
        tone: "alarm",
        verdict: "Very high risk (10 or more points)",
        detail: "Estimated cancer-specific survival: 43.3% at 1 year, 21.9% at 3 years, and 19.2% at 5, 7, and 10 years.",
      },
    ],
    guide: {
      use: "Use after radical nephrectomy for clear cell renal cell carcinoma to counsel patients and tailor post-operative surveillance.",
      method: [
        "Add points for pathological T stage (0 to 4), N stage (0 or 2), M stage (0 or 4), tumour size (0 or 2), nuclear grade (0, 1, or 3), and necrosis (0 or 2).",
        "Total scores range from 0 to 15 and map onto five prognostic bands with published 1- to 10-year cancer-specific survival estimates.",
      ],
      cautions: [
        "Validated exclusively for clear cell renal cell carcinoma; do not apply to papillary, chromophobe, or other subtypes.",
        "Original survival estimates derive from a pre-immunotherapy surgical cohort (1997 TNM staging); modern systemic adjuvant therapies improve outcomes.",
      ],
    },
    references: [
      {
        text: "Frank I, Blute ML, Cheville JC, Lohse CM, Weaver AL, Zincke H. J Urol. 2002;168(6):2395-2400.",
        url: "https://pubmed.ncbi.nlm.nih.gov/12441925/",
      },
      {
        text: "Zigeuner R, Hutterer G, Chromecki T, et al. Eur Urol. 2010;57(1):102-109.",
        url: "https://pubmed.ncbi.nlm.nih.gov/19062157/",
      },
    ],
  },
  {
    slug: "swede-score",
    name: "Swede Colposcopy Score",
    description: "Standardises colposcopic cervical assessment across five visual features to estimate the likelihood of high-grade CIN2+ disease.",
    category: "obstetrics",
    alsoIn: ["oncology", "pathology", "community-medicine"],
    keywords: ["swede score", "colposcopy", "cervical dysplasia", "cin2", "cervical cancer", "acetic acid", "lugol iodine"],
    kind: "score",
    fields: [
      pick(
        "q1",
        "Acetowhite reaction",
        [
          ["Absent or transparent", 0],
          ["Shady or milky white", 1],
          ["Dense, distinct opaque white", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "q2",
        "Lesion border and surface",
        [
          ["Indistinct or diffuse", 0],
          ["Sharp with irregular or geographical edges", 1],
          ["Sharp and smooth with raised cuffing", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "q3",
        "Vascular pattern",
        [
          ["Fine and regular vessels", 0],
          ["No vessels seen", 1],
          ["Coarse, mosaic, punctate, or atypical vessels", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "q4",
        "Lesion extent",
        [
          ["Under 5 mm", 0],
          ["5 to 15 mm, or covering 2 quadrants", 1],
          ["Over 15 mm, 3 to 4 quadrants, or extending into endocervix", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "q5",
        "Lugol iodine uptake",
        [
          ["Mahogany brown uptake", 0],
          ["Pale or patchy yellow", 1],
          ["Bright, uniform mustard yellow", 2],
        ],
        { initial: 0 },
      ),
    ],
    bands: [
      {
        upTo: 4,
        tone: "ok",
        verdict: "Low probability of high-grade dysplasia",
        detail: "Favours normal epithelium or low-grade change (CIN1 or less); perform biopsy only if cytology or clinical context warrants it.",
      },
      {
        upTo: 7,
        tone: "caution",
        verdict: "Intermediate probability of high-grade dysplasia",
        detail: "Suggests possible CIN2 or higher; take targeted cervical biopsies before deciding on excisional treatment.",
      },
      {
        upTo: Infinity,
        tone: "alarm",
        verdict: "High probability of high-grade dysplasia (CIN2+)",
        detail: "Validation studies report specificity of 90% or above for CIN2+; same-visit excision may be considered alongside referral cytology.",
      },
    ],
    guide: {
      use: "Use during diagnostic colposcopy to structure grading of cervical lesions and guide biopsy or excisional decisions.",
      method: [
        "Score acetowhite density, lesion margins, vascular pattern, lesion size, and iodine staining from 0 to 2 points each (total 0 to 10).",
        "Scores of 5 or more favour biopsy for suspected high-grade disease, while 8 or more carry high specificity for CIN2+.",
      ],
      cautions: [
        "Not a primary cervical screening test and depends on examiner training and colposcopic view adequacy.",
        "Thresholds vary across guidelines; interpret alongside referral HPV status, cytology, and transformation zone visibility.",
      ],
    },
    references: [
      {
        text: "Strander B, Ellström-Andersson A, Franzén S, Milsom I, Rådberg T. Acta Obstet Gynecol Scand. 2005;84(10):1013-1017.",
        url: "https://pubmed.ncbi.nlm.nih.gov/16167921/",
      },
      {
        text: "Bowring J, Strander B, Young M, Evans H, Walker P. J Low Genit Tract Dis. 2010;14(4):301-305.",
        url: "https://pubmed.ncbi.nlm.nih.gov/20885156/",
      },
    ],
  },
  {
    slug: "tenecteplase-stroke-dosing",
    name: "Tenecteplase Dosing for Acute Ischaemic Stroke",
    description: "Calculates weight-based intravenous tenecteplase dose in milligrams and millilitres for adults with acute ischaemic stroke.",
    category: "neurology",
    alsoIn: ["pharmacology", "critical-care", "cardiology", "medicine"],
    keywords: ["tenecteplase", "tnk", "ischemic stroke", "ischaemic stroke", "thrombolysis", "tpa", "alteplase"],
    kind: "equation",
    fields: [num("weight", "Patient weight", "weight", 20, 300)],
    compute: ({ weight }) => {
      const rawMg = weight * TNK_MG_PER_KG;
      const doseMg = round(Math.min(rawMg, TNK_MAX_MG), 2);
      const doseMl = round(doseMg / TNK_CONCENTRATION_MG_PER_ML, 2);
      const capped = rawMg > TNK_MAX_MG;
      const waste50 = round(TNK_VIAL_50_ML - doseMl, 2);
      const waste25 = round(TNK_VIAL_25_ML - doseMl, 2);

      return {
        value: doseMl,
        unit: "mL",
        tone: "info",
        verdict: `Administer ${doseMg} mg (${doseMl} mL) as a single IV bolus`,
        detail: capped
          ? "Maximum stroke dose of 25 mg (5 mL) applies for body weight of 100 kg or above."
          : "Dosed at 0.25 mg/kg using a 5 mg/mL reconstituted solution.",
        rows: [
          ["Dose in milligrams", `${doseMg} mg`],
          ["Maximum 25 mg cap reached", capped ? "Yes" : "No"],
          ["Waste (50 mg / 10 mL vial)", `${waste50} mL`],
          ["Waste (25 mg / 5 mL vial)", `${waste25} mL`],
        ],
      };
    },
    guide: {
      use: "Use when preparing intravenous tenecteplase for eligible adults presenting with acute ischaemic stroke.",
      method: [
        "Dose (mg) = min(weight in kg × 0.25, 25).",
        "Volume (mL) = Dose (mg) ÷ 5, based on a 5 mg/mL concentration.",
        "Discard remaining vial volume before bolus injection (10 − dose mL for a 50 mg vial; 5 − dose mL for a 25 mg vial).",
      ],
      cautions: [
        "For acute ischaemic stroke only; do not use for STEMI (0.5 mg/kg up to 50 mg) or pulmonary embolism.",
        "Check local vial size (25 mg/5 mL versus 50 mg/10 mL) carefully so excess drug is wasted prior to administration.",
        "Maintain blood pressure below 180/105 mmHg and check neurological status and blood pressure every 15 min for 2 h, every 30 min for 6 h, and hourly until 24 h.",
      ],
    },
    references: [
      {
        text: "Powers WJ, Rabinstein AA, Ackerson T, et al. Stroke. 2019;50(12):e344-e418.",
        url: "https://pubmed.ncbi.nlm.nih.gov/31662037/",
      },
    ],
  },
  {
    slug: "uiss-renal-cell-carcinoma",
    name: "UCLA Integrated Staging System (UISS) for RCC",
    description: "Stratifies localised and metastatic renal cell carcinoma into low, intermediate, or high risk groups with 5-year disease-specific survival.",
    category: "oncology",
    alsoIn: ["nephrology", "pathology", "surgery"],
    keywords: ["uiss", "ucla", "renal cell carcinoma", "rcc", "kidney cancer", "fuhrman", "ecog"],
    kind: "criteria",
    fields: [
      pick("disease", "Extent of disease", [
        ["Metastatic or node-positive (N1, N2, or M1)", 2],
        ["Localised (any T, N0, M0)", 1],
      ]),
      pick(
        "t",
        "Primary tumour stage (T)",
        [
          ["T1", 1],
          ["T2", 2],
          ["T3", 3],
          ["T4", 4],
        ],
        { when: (v) => v.disease === 1 },
      ),
      pick(
        "n",
        "Regional lymph node stage (N)",
        [
          ["N0 (no regional node spread)", 0],
          ["N1 (single regional node)", 1],
          ["N2 (multiple regional nodes)", 2],
        ],
        { when: (v) => v.disease === 2 },
      ),
      pick(
        "m",
        "Distant metastasis (M)",
        [
          ["M0 (no distant spread)", 0],
          ["M1 (distant spread present)", 1],
        ],
        { when: (v) => v.disease === 2 },
      ),
      pick("fuhrman", "Fuhrman nuclear grade", [
        ["Grade I", 1],
        ["Grade II", 2],
        ["Grade III", 3],
        ["Grade IV", 4],
      ]),
      pick("ecog", "ECOG performance status", [
        ["0 (fully active)", 0],
        ["1 or higher (symptomatic or restricted)", 1],
      ]),
    ],
    compute: ({ disease, t, n, m, fuhrman, ecog }) => {
      if (disease === 1) {
        const outcome =
          t === 1 && fuhrman <= 2 && ecog === 0
            ? UISS_LOCALISED_LOW
            : (t === 3 && fuhrman > 1 && ecog >= 1) || t === 4
              ? UISS_LOCALISED_HIGH
              : UISS_LOCALISED_INTERMEDIATE;
        const survival = outcome === UISS_LOCALISED_LOW ? "91.1%" : outcome === UISS_LOCALISED_HIGH ? "54.7%" : "80.4%";
        return { ...outcome, rows: [["5-year disease-specific survival", survival]] };
      }

      if (n === 0 && m === 0) {
        return {
          value: "Invalid",
          tone: "caution",
          verdict: "N0 M0 represents localised disease",
          detail: "Switch disease extent to Localised when both regional nodes and distant metastases are absent.",
        };
      }

      if (n === 1 && m === 0) {
        return { ...UISS_METASTATIC_LOW, rows: [["5-year disease-specific survival", "32.0%"]] };
      }

      if (fuhrman <= 2) {
        return ecog === 0
          ? { ...UISS_METASTATIC_LOW, rows: [["5-year disease-specific survival", "32.0%"]] }
          : { ...UISS_METASTATIC_INTERMEDIATE, rows: [["5-year disease-specific survival", "19.5%"]] };
      }

      if (fuhrman === 3) {
        return { ...UISS_METASTATIC_INTERMEDIATE, rows: [["5-year disease-specific survival", "19.5%"]] };
      }

      if (ecog === 0) {
        return {
          value: "Unconfirmed",
          tone: "info",
          verdict: "Risk group unconfirmed for N2M0 or M1 with Fuhrman grade 4 and ECOG 0",
          detail: "The reference algorithm omits this cell and its exact assignment (intermediate versus high risk) could not be verified.",
        };
      }

      return { ...UISS_METASTATIC_HIGH, rows: [["5-year disease-specific survival", "0%"]] };
    },
    guide: {
      use: "Use after surgical resection of localised or metastatic renal cell carcinoma to assign a UISS risk category and estimate 5-year disease-specific survival.",
      method: [
        "Localised N0 M0: T1 with grade 1 to 2 and ECOG 0 is low risk; T3 with grade above 1 and ECOG 1 or higher, or any T4, is high risk; all other localised cases are intermediate risk.",
        "Metastatic or node-positive: N1 M0 is low risk; N2 M0 or M1 with grade 1 to 2 and ECOG 0 is low risk, grade 1 to 2 with ECOG 1 or higher or grade 3 is intermediate risk, and grade 4 with ECOG 1 or higher is high risk.",
      ],
      cautions: [
        "The risk group for N2M0 or M1 with Fuhrman grade 4 and ECOG 0 is omitted in the reference table and could not be verified, so it returns Unconfirmed.",
        "Derived from retrospective surgical cohorts prior to modern targeted VEGF and checkpoint-inhibitor therapies.",
        "UISS relies on traditional Fuhrman grading rather than the newer WHO/ISUP nucleolar grading system.",
      ],
    },
    references: [
      {
        text: "Zisman A, Pantuck AJ, Wieder J, et al. J Clin Oncol. 2002;20(23):4559-4566.",
        url: "https://pubmed.ncbi.nlm.nih.gov/12454113/",
      },
      {
        text: "Patard JJ, Kim HL, Lam JS, et al. J Clin Oncol. 2004;22(16):3316-3322.",
      },
    ],
  },
];

export default calcs;
