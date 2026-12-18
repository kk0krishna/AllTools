import { heading, num, pick, round, sum, yes } from "../kit";
import type { Calc } from "../types";

const BAT_SYMPTOM_IDS = [
  "q1",
  "q2",
  "q3",
  "q4",
  "q5",
  "q6",
  "q7",
  "q8",
  "q9",
  "q10",
  "q11",
  "q12",
  "q13",
  "q14",
] as const;

const calcs: Calc[] = [
  {
    slug: "ucsf-capra-score",
    name: "UCSF-CAPRA Prostate Cancer Risk Score",
    description: "Predicts metastasis, cancer-specific survival, and overall survival at prostate cancer diagnosis from five clinical variables.",
    category: "oncology",
    alsoIn: ["surgery", "pathology"],
    keywords: ["capra", "ucsf-capra", "prostate cancer", "psa", "gleason", "biochemical recurrence"],
    kind: "score",
    fields: [
      pick(
        "age",
        "Age at diagnosis",
        [
          ["Under 50 years", 0],
          ["50 years or older", 1],
        ],
        { initial: 0 },
      ),
      pick(
        "psa",
        "Serum PSA at diagnosis (ng/mL)",
        [
          ["6.0 or below", 0],
          ["6.1 to 10.0", 1],
          ["10.1 to 20.0", 2],
          ["20.1 to 30.0", 3],
          ["Above 30.0", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "gleason",
        "Biopsy Gleason pattern",
        [
          ["No pattern 4 or 5 present", 0],
          ["Pattern 4 or 5 secondary only", 1],
          ["Pattern 4 or 5 primary", 3],
        ],
        { initial: 0 },
      ),
      pick(
        "stage",
        "Clinical T stage",
        [
          ["T1 or T2", 0],
          ["T3a", 1],
        ],
        { initial: 0 },
      ),
      pick(
        "biopsy",
        "Proportion of positive biopsy cores",
        [
          ["Under 34%", 0],
          ["34% or more", 1],
        ],
        { initial: 0 },
      ),
    ],
    bands: [
      {
        upTo: 2,
        tone: "ok",
        verdict: "Low risk (0 to 2 points)",
        detail: "10-year outcomes: metastasis-free 97.5%, prostate cancer-specific survival 97.1% (95% CI 95.1% to 98.2%), overall survival 71.4%.",
      },
      {
        upTo: 5,
        tone: "caution",
        verdict: "Intermediate risk (3 to 5 points)",
        detail: "10-year outcomes: metastasis-free 93.3%, prostate cancer-specific survival 91.6% (95% CI 89.5% to 93.4%), overall survival 59.7%.",
      },
      {
        upTo: Infinity,
        tone: "alarm",
        verdict: "High risk (6 to 10 points)",
        detail: "10-year outcomes: metastasis-free 83.4%, prostate cancer-specific survival 79.1% (95% CI 74.3% to 83.1%), overall survival 42.0%.",
      },
    ],
    guide: {
      use: "Use at initial prostate cancer diagnosis to stratify risk before choosing active surveillance, surgery, radiotherapy, or multimodal care.",
      method: [
        "Sum points across age (0 or 1), PSA (0 to 4), biopsy Gleason pattern (0, 1, or 3), clinical T stage (0 or 1), and positive biopsy cores (0 or 1).",
        "Total scores range from 0 to 10: 0 to 2 low risk, 3 to 5 intermediate risk, and 6 to 10 high risk.",
      ],
      cautions: [
        "Does not cover clinical stage T3b or T4, nodal spread, or distant metastasis at presentation.",
        "Survival figures come from the CaPSURE cohort and reflect historical treatment practices across diverse primary therapies.",
      ],
    },
    references: [
      {
        text: "Cooperberg MR, Broering JM, Carroll PR. J Natl Cancer Inst. 2009;101(12):878-887.",
        url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC2697208/",
      },
      {
        text: "Zhao KH, Hernandez DJ, Han M, Humphreys EB, Mangold LA, Partin AW. Urology. 2008;72(2):396-400.",
        url: "https://pubmed.ncbi.nlm.nih.gov/18372031/",
      },
    ],
  },
  {
    slug: "who-polycythemia-vera-criteria",
    name: "WHO Diagnostic Criteria for Polycythemia Vera",
    description: "Applies WHO 5th edition major and minor criteria to determine whether diagnostic thresholds for polycythemia vera are met.",
    category: "hematology",
    alsoIn: ["pathology", "oncology", "medicine"],
    keywords: ["polycythemia vera", "polycythaemia vera", "who criteria", "jak2", "erythropoietin", "myeloproliferative"],
    kind: "criteria",
    fields: [
      heading("Major criteria"),
      yes("major1", "Elevated haemoglobin or haematocrit", 1, {
        hint: "Men: Hb > 16.5 g/dL or Hct > 49%; women: Hb > 16.0 g/dL or Hct > 48%",
      }),
      yes("major2", "Characteristic bone marrow biopsy", 1, {
        hint: "Age-adjusted hypercellularity with trilineage proliferation and pleomorphic mature megakaryocytes",
      }),
      yes("major3", "JAK2 V617F or exon 12 mutation"),
      heading("Minor criterion"),
      yes("minor", "Subnormal serum erythropoietin", 1, {
        hint: "Below laboratory reference lower limit (often under 2.6 mU/mL)",
      }),
    ],
    compute: ({ major1, major2, major3, minor }) => {
      const majorCount = major1 + major2 + major3;
      const allThreeMajor = majorCount === 3;
      const twoMajorPlusMinor = major1 === 1 && major2 === 1 && minor === 1;
      const rows: [string, string][] = [
        ["Major criteria met", `${majorCount} of 3`],
        ["Minor criterion met", minor === 1 ? "Yes" : "No"],
      ];

      if (allThreeMajor || twoMajorPlusMinor) {
        return {
          value: "Met",
          tone: "alarm",
          verdict: "WHO criteria for polycythemia vera are met",
          detail: allThreeMajor
            ? "All three major criteria are present. Confirm secondary erythrocytosis has been excluded."
            : "Major criteria 1 and 2 together with the minor criterion are satisfied.",
          rows,
        };
      }

      if (major1 === 1 && major3 === 1 && minor === 1) {
        return {
          value: "Possible exception",
          tone: "elevated",
          verdict: "Marrow biopsy absent; check marked erythrocytosis exception",
          detail:
            "Bone marrow biopsy may be omitted with sustained marked erythrocytosis (men: Hb > 18.5 g/dL or Hct > 55.5%; women: Hb > 16.5 g/dL or Hct > 49.5%), though baseline fibrosis is missed.",
          rows,
        };
      }

      return {
        value: "Not met",
        tone: "ok",
        verdict: "WHO criteria for polycythemia vera are not met",
        detail: "Requires either every major criterion, or both the first two major criteria with subnormal erythropoietin.",
        rows,
      };
    },
    guide: {
      use: "Use when evaluating persistent erythrocytosis after secondary causes (such as hypoxia, smoking, or erythropoietin-secreting lesions) have been excluded.",
      method: [
        "Diagnosis is established when all 3 major criteria are met, or when major criteria 1 and 2 coexist with the minor criterion.",
        "Marrow biopsy may be omitted for sustained marked erythrocytosis (men: Hb > 18.5 g/dL or Hct > 55.5%; women: Hb > 16.5 g/dL or Hct > 49.5%) alongside JAK2 mutation and low erythropoietin.",
      ],
      cautions: [
        "WHO 5th edition removed isotopic red cell mass measurement from the major criteria.",
        "Recent haemorrhage, iron deficiency, or splanchnic thrombosis (such as Budd-Chiari syndrome) can mask elevated haemoglobin or haematocrit.",
        "Skipping bone marrow biopsy misses early reticulin fibrosis, which affects roughly one-fifth of cases and signals faster evolution toward post-PV myelofibrosis.",
      ],
    },
    references: [
      {
        text: "Khoury JD, Solary E, Abla O, et al. Leukemia. 2022;36(7):1703-1719.",
        url: "https://pubmed.ncbi.nlm.nih.gov/35732831/",
      },
    ],
  },
  {
    slug: "who-systemic-mastocytosis-criteria",
    name: "WHO Diagnostic Criteria for Systemic Mastocytosis",
    description: "Evaluates major and minor diagnostic criteria to confirm or exclude systemic mastocytosis in bone marrow or extracutaneous tissue.",
    category: "hematology",
    alsoIn: ["pathology", "dermatology", "oncology", "medicine"],
    keywords: ["systemic mastocytosis", "mast cell", "tryptase", "kit d816v", "cd25", "cd30", "who criteria"],
    kind: "criteria",
    fields: [
      heading("Major criterion"),
      yes("major", "Multifocal dense mast cell aggregates", 1, {
        hint: "Clusters of 15 or more mast cells in bone marrow biopsy or extracutaneous tissue sections",
      }),
      heading("Minor criteria"),
      yes("minor1", "Atypical or spindle-shaped mast cells", 1, {
        hint: "At least 25% of mast cells atypical on marrow smear or spindle-shaped in tissue infiltrates",
      }),
      yes("minor2", "Activating KIT point mutation", 1, {
        hint: "Codon 816 or other validated transforming KIT variant in marrow, blood, or extracutaneous tissue",
      }),
      yes("minor3", "Aberrant CD2, CD25, or CD30 expression", 1, {
        hint: "Detected on extracutaneous mast cells by flow cytometry or immunohistochemistry",
      }),
      yes("minor4", "Baseline serum tryptase above 20 ng/mL", 1, {
        hint: "Exclude unrelated myeloid neoplasms and adjust for known hereditary alpha-tryptasaemia",
      }),
    ],
    compute: ({ major, minor1, minor2, minor3, minor4 }) => {
      const minorCount = minor1 + minor2 + minor3 + minor4;
      const met = (major === 1 && minorCount >= 1) || minorCount >= 3;
      const rows: [string, string][] = [
        ["Major criterion", major === 1 ? "Present" : "Absent"],
        ["Minor criteria", `${minorCount} of 4`],
      ];

      return met
        ? {
            value: "Met",
            tone: "alarm",
            verdict: "Diagnostic criteria for systemic mastocytosis are met",
            detail:
              major === 1
                ? "The major criterion plus at least one minor criterion are present. Proceed to disease subtyping."
                : "At least three minor criteria are present in the absence of the major criterion. Proceed to disease subtyping.",
            rows,
          }
        : {
            value: "Not met",
            tone: "ok",
            verdict: "Diagnostic criteria for systemic mastocytosis are not met",
            detail: "Requires either the major criterion plus at least one minor criterion, or at least three minor criteria.",
            rows,
          };
    },
    guide: {
      use: "Use when investigating suspected systemic mastocytosis in adults with unexplained anaphylaxis, cutaneous mastocytosis, osteoporosis, or elevated tryptase.",
      method: [
        "Diagnosis requires either 1 major criterion and at least 1 minor criterion, or at least 3 minor criteria.",
      ],
      cautions: [
        "In hereditary alpha-tryptasaemia, divide baseline tryptase by 1 plus the number of extra alpha-tryptase gene copies before checking the 20 ng/mL threshold.",
        "Elevated tryptase does not count as a minor criterion when an unrelated clonal myeloid neoplasm is present.",
        "Spindle-shaped mast cells lining vessels, adipocytes, nerves, or endosteum do not satisfy the morphology criterion.",
      ],
    },
    references: [
      {
        text: "Valent P, Akin C, Hartmann K, et al. HemaSphere. 2021;5(11):e646.",
        url: "https://pubmed.ncbi.nlm.nih.gov/34901755/",
      },
    ],
  },
  {
    slug: "isth-ssc-bat-score",
    name: "ISTH-SSC Bleeding Assessment Tool (BAT)",
    description: "Quantifies lifetime bleeding severity across 14 symptom domains against age- and sex-specific thresholds for inherited bleeding disorders.",
    category: "hematology",
    alsoIn: ["pediatrics", "medicine", "pathology"],
    keywords: ["isth-bat", "bleeding assessment tool", "bleeding score", "von willebrand", "inherited bleeding", "haemophilia", "hemophilia"],
    kind: "criteria",
    fields: [
      heading("Include only bleeding history and therapy prior to or at diagnosis"),
      pick("age", "Patient age group", [
        ["Under 18 years", 1],
        ["18 years or older", 0],
      ]),
      pick(
        "sex",
        "Sex",
        [
          ["Male", 0],
          ["Female", 1],
        ],
        { when: (v) => v.age === 0 },
      ),
      pick(
        "q1",
        "Epistaxis",
        [
          ["None or trivial", 0],
          ["More than 5 episodes a year, or lasting over 10 minutes", 1],
          ["Medical consultation only", 2],
          ["Packing, cautery, or antifibrinolytics", 3],
          ["Transfusion, replacement factor, or desmopressin", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "q2",
        "Cutaneous bruising",
        [
          ["None or trivial", 0],
          ["At least 5 bruises over 1 cm on exposed skin", 1],
          ["Medical consultation only", 2],
          ["Extensive bruising", 3],
          ["Spontaneous haematoma needing transfusion", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "q3",
        "Minor wound bleeding",
        [
          ["None or trivial", 0],
          ["More than 5 episodes a year, or lasting over 10 minutes", 1],
          ["Medical consultation only", 2],
          ["Surgical haemostasis", 3],
          ["Transfusion, replacement factor, or desmopressin", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "q4",
        "Oral cavity bleeding",
        [
          ["None or trivial", 0],
          ["Present", 1],
          ["Medical consultation only", 2],
          ["Surgical haemostasis or antifibrinolytics", 3],
          ["Transfusion, replacement factor, or desmopressin", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "q5",
        "Gastrointestinal bleeding",
        [
          ["None or trivial", 0],
          ["Present without ulcer, portal hypertension, piles, or angiodysplasia", 1],
          ["Medical consultation only", 2],
          ["Surgical haemostasis or antifibrinolytics", 3],
          ["Transfusion, replacement factor, or desmopressin", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "q6",
        "Haematuria",
        [
          ["None or trivial", 0],
          ["Macroscopic haematuria present", 1],
          ["Medical consultation only", 2],
          ["Surgical haemostasis or iron therapy", 3],
          ["Transfusion, replacement factor, or desmopressin", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "q7",
        "Tooth extraction bleeding",
        [
          ["None, trivial, or no extractions", 0],
          ["Occurred in 25% or fewer extractions, no treatment", 1],
          ["Occurred in over 25% of extractions, no treatment", 2],
          ["Resuturing or packing required", 3],
          ["Transfusion, replacement factor, or desmopressin", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "q8",
        "Surgical bleeding",
        [
          ["None, trivial, or no operations", 0],
          ["Occurred in 25% or fewer operations, no treatment", 1],
          ["Occurred in over 25% of operations, no treatment", 2],
          ["Surgical haemostasis or antifibrinolytics", 3],
          ["Transfusion, replacement factor, or desmopressin", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "q9",
        "Menorrhagia",
        [
          ["None or trivial", 0],
          ["Consultation only, changing pads under 2 hourly, clots, flooding, or PBAC over 100", 1],
          ["Over 2 absences a year, antifibrinolytics, hormonal therapy, or iron", 2],
          ["Combined antifibrinolytics and hormones, or present over 12 months since menarche", 3],
          ["Acute admission, emergency therapy, transfusion, desmopressin, D&C, ablation, or hysterectomy", 4],
        ],
        { initial: 0, when: (v) => v.age === 1 || v.sex === 1 },
      ),
      pick(
        "q10",
        "Postpartum haemorrhage",
        [
          ["None, trivial, or no deliveries", 0],
          ["Consultation only, oxytocin given, or lochia over 6 weeks", 1],
          ["Iron therapy or antifibrinolytics", 2],
          ["Transfusion, replacement factor, desmopressin, EUA, or uterine tamponade", 3],
          ["Critical care or surgical intervention", 4],
        ],
        { initial: 0, when: (v) => v.age === 1 || v.sex === 1 },
      ),
      pick(
        "q11",
        "Muscle haematomas",
        [
          ["Never", 0],
          ["Post-trauma, no therapy", 1],
          ["Spontaneous, no therapy", 2],
          ["Spontaneous or traumatic, desmopressin or replacement factor", 3],
          ["Spontaneous or traumatic, surgery or transfusion", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "q12",
        "Haemarthrosis",
        [
          ["Never", 0],
          ["Post-trauma, no therapy", 1],
          ["Spontaneous, no therapy", 2],
          ["Spontaneous or traumatic, desmopressin or replacement factor", 3],
          ["Spontaneous or traumatic, surgery or transfusion", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "q13",
        "Central nervous system bleeding",
        [
          ["Never", 0],
          ["Subdural bleed, any intervention", 3],
          ["Intracerebral bleed, any intervention", 4],
        ],
        { initial: 0 },
      ),
      pick(
        "q14",
        "Other bleeding manifestations",
        [
          ["None or trivial", 0],
          ["Present", 1],
          ["Medical consultation only", 2],
          ["Surgical haemostasis or antifibrinolytics", 3],
          ["Transfusion, replacement factor, or desmopressin", 4],
        ],
        {
          initial: 0,
          hint: "Includes umbilical stump bleeding, cephalohaematoma, feeding-related cheek haematoma, conjunctival bleed, or excess circumcision or venepuncture bleeding",
        },
      ),
    ],
    compute: (values) => {
      const total = sum(values, BAT_SYMPTOM_IDS);
      const threshold = values.age === 1 ? 3 : values.sex === 1 ? 6 : 4;
      const groupLabel = values.age === 1 ? "Children (under 18)" : values.sex === 1 ? "Adult females" : "Adult males";
      const abnormal = total >= threshold;

      return {
        value: total,
        unit: "points",
        tone: abnormal ? "alarm" : "ok",
        verdict: abnormal ? "Abnormal bleeding score" : "Within typical reference range",
        detail: abnormal
          ? `Score of ${total} meets or exceeds the ${groupLabel.toLowerCase()} cutoff of ${threshold}; investigate for an inherited bleeding disorder.`
          : `Score of ${total} falls within the typical range (0 to ${threshold - 1}) for ${groupLabel.toLowerCase()}.`,
        rows: [
          ["Patient group", groupLabel],
          ["Abnormal threshold", `${threshold} or higher`],
        ],
      };
    },
    guide: {
      use: "Use when evaluating suspected inherited bleeding disorders such as von Willebrand disease, platelet function defects, or mild coagulation factor deficiencies.",
      method: [
        "Score the worst lifetime episode before and at diagnosis in each of the 14 domains (0 to 4 points each).",
        "Sum domain points and compare against validated abnormal cutoffs: 3 or more in children, 4 or more in adult men, and 6 or more in adult women.",
      ],
      cautions: [
        "Lower sensitivity in young children who have had few haemostatic challenges, and in acquired bleeding disorders.",
        "An elevated score guides laboratory testing and specialist referral rather than establishing a diagnosis on its own.",
      ],
    },
    references: [
      {
        text: "Rodeghiero F, Tosetto A, Abshire T, et al. J Thromb Haemost. 2010;8(9):2063-2065.",
      },
      {
        text: "Elbatarny M, Mollah S, Grabell J, et al. Haemophilia. 2014;20(6):831-835.",
        url: "https://pubmed.ncbi.nlm.nih.gov/25196510/",
      },
      {
        text: "Srivastava A, Santagostino E, Dougall A, et al. Haemophilia. 2020;26(Suppl 6):1-158.",
        url: "https://pubmed.ncbi.nlm.nih.gov/32744769/",
      },
    ],
  },
  {
    slug: "scorma-index",
    name: "SCORMA Cutaneous Mastocytosis Index",
    description: "Scores disease severity in paediatric and adult cutaneous mastocytosis from skin extent, lesion intensity, and subjective symptoms.",
    category: "dermatology",
    alsoIn: ["pediatrics", "hematology", "medicine"],
    keywords: ["scorma", "cutaneous mastocytosis", "urticaria pigmentosa", "mastocytoma", "darier sign", "paediatric", "pediatric"],
    kind: "equation",
    fields: [
      heading("Part A: Extent"),
      num("a", "Body surface area involved", "percent", 0, 100, {
        hint: "Use Rule of Nines or Lund and Browder chart consistently; count 1% per solitary mastocytoma and 100% for diffuse cutaneous disease",
      }),
      heading("Part B: Lesion intensity"),
      pick(
        "b",
        "Pigmentation or erythema",
        [
          ["Absent", 0],
          ["Mild", 1],
          ["Moderate", 2],
          ["Severe", 3],
        ],
        { initial: 0 },
      ),
      pick(
        "c",
        "Vesiculation",
        [
          ["Absent", 0],
          ["Mild", 1],
          ["Moderate", 2],
          ["Severe", 3],
        ],
        { initial: 0 },
      ),
      pick(
        "d",
        "Elevation",
        [
          ["Absent", 0],
          ["Mild", 1],
          ["Moderate", 2],
          ["Severe", 3],
        ],
        { initial: 0 },
      ),
      pick(
        "e",
        "Darier sign",
        [
          ["Absent", 0],
          ["Mild", 1],
          ["Moderate", 2],
          ["Severe", 3],
        ],
        { initial: 0 },
      ),
      heading("Part C: Subjective symptoms", {
        hint: "Visual analogue scale from 0 to 10 over the past 3 weeks; involve parents or caregivers if under 5 years",
      }),
      num("f", "Triggering factor discomfort", "none", 0, 10, { hint: "0 to 10 scale" }),
      num("g", "Flushing", "none", 0, 10, { hint: "0 to 10 scale" }),
      num("h", "Diarrhoea", "none", 0, 10, { hint: "0 to 10 scale" }),
      num("i", "Pruritus", "none", 0, 10, { hint: "0 to 10 scale" }),
      num("j", "Localised bone pain", "none", 0, 10, { hint: "0 to 10 scale" }),
    ],
    compute: ({ a, b, c, d, e, f, g, h, i, j }) => {
      const partA = a / 5;
      const intensitySum = b + c + d + e;
      const partB = 5 * intensitySum;
      const symptomSum = f + g + h + i + j;
      const partC = (2 * symptomSum) / 5;
      const total = round(partA + partB + partC, 1);

      return {
        value: total,
        unit: "points",
        tone: "info",
        verdict: "SCORMA severity index (0 to 100)",
        detail: "No validated severity bands exist; track serial measurements at follow-up visits to monitor disease course and treatment response.",
        rows: [
          ["Extent (A ÷ 5)", `${round(partA, 1)} (max 20)`],
          ["Intensity (5 × B)", `${partB} (max 60)`],
          ["Symptoms (2C ÷ 5)", `${round(partC, 1)} (max 20)`],
        ],
      };
    },
    guide: {
      use: "Use at baseline and follow-up in children and adults with cutaneous mastocytosis to quantify skin burden and symptom activity.",
      method: [
        "SCORMA = A ÷ 5 + 5B + 2C ÷ 5, where A is percentage body surface area (0 to 100), B sums the four 0-to-3 intensity items (0 to 12), and C sums the five 0-to-10 symptom ratings (0 to 50).",
      ],
      cautions: [
        "Does not evaluate systemic mastocytosis and does not predict systemic progression or survival.",
        "Visual body surface area estimates and subjective symptom scores vary between observers; use the same surface area method at every visit.",
      ],
    },
    references: [
      {
        text: "Heide R, Middelkamp Hup MA, Mulder PG, Oranje AP. Acta Derm Venereol. 2001;81(4):273-276.",
        url: "https://pubmed.ncbi.nlm.nih.gov/11720175/",
      },
      {
        text: "Heide R, van Doorn K, Mulder PG, et al. Clin Exp Dermatol. 2009;34(4):462-468.",
        url: "https://pubmed.ncbi.nlm.nih.gov/19077102/",
      },
    ],
  },
];

export default calcs;
