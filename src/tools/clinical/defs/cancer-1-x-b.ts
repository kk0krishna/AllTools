import { logistic, num, pick, round, yes } from "../kit";
import type { Band, Calc, Outcome } from "../types";

const GIPSS_BANDS: Band[] = [
  { upTo: 0, tone: "ok", verdict: "Low risk", detail: "5-year overall survival 94%; median overall survival 26.4 years." },
  { upTo: 1, tone: "caution", verdict: "Intermediate-1 risk", detail: "5-year overall survival 73%; median overall survival 8.0 years." },
  { upTo: 2, tone: "elevated", verdict: "Intermediate-2 risk", detail: "5-year overall survival 40%; median overall survival 4.2 years." },
  { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "5-year overall survival 14%; median overall survival 2.0 years." },
];

const GI_GPA_BANDS: Band[] = [
  { upTo: 1, tone: "alarm", verdict: "Poor prognosis (0 to 1 point)", detail: "Median survival 3 months in the 2019 GI-GPA cohort." },
  { upTo: 2, tone: "elevated", verdict: "Intermediate-poor prognosis (1.5 to 2 points)", detail: "Median survival 7 months in the 2019 GI-GPA cohort." },
  { upTo: 3, tone: "caution", verdict: "Intermediate-good prognosis (2.5 to 3 points)", detail: "Median survival 11 months in the 2019 GI-GPA cohort." },
  { upTo: Infinity, tone: "ok", verdict: "Favourable prognosis (3.5 to 4 points)", detail: "Median survival 17 months in the 2019 GI-GPA cohort." },
];

const RACE_LABELS: Record<number, string> = {
  0: "White",
  1: "African-American",
  2: "Hispanic",
  3: "Asian-American",
  9: "American Indian or Alaska Native",
  10: "Unknown (defaults to White in BCRAT)",
};

const calcs: Calc[] = [
  {
    slug: "gail-breast-cancer-risk",
    name: "Gail Model (BCRAT) for Breast Cancer Risk",
    description: "Organises reproductive, biopsy and family inputs for 5-year and lifetime breast cancer risk estimation in women aged 35 to 85.",
    category: "oncology",
    alsoIn: ["obstetrics", "community-medicine", "medicine"],
    keywords: ["gail model", "bcrat", "breast cancer risk", "tamoxifen", "chemoprevention", "atypical hyperplasia"],
    kind: "equation",
    fields: [
      num("userCurrentAge", "Current age", "years", 35, 85, { hint: "Validated for ages 35 to 85 years" }),
      pick("userMenarcheAge", "Age at first menstruation", [
        ["Unknown", 0],
        ["7 to 11 years", 1],
        ["12 to 13 years", 2],
        ["Over 13 years", 3],
      ]),
      pick("userFirstLiveBirthAge", "Age at first live birth", [
        ["Unknown", 5],
        ["No live births", 0],
        ["Under 20 years", 1],
        ["20 to 24 years", 2],
        ["25 to 29 years", 3],
        ["30 years or older", 4],
      ]),
      pick("userFirstDegreeRel", "Affected first-degree relatives", [
        ["Unknown", 0],
        ["0", 1],
        ["1", 2],
        ["More than 1", 3],
      ], { hint: "Count mother, sisters and daughters diagnosed with breast cancer" }),
      pick("userHadBiopsy", "Prior breast biopsies", [
        ["Unknown", 0],
        ["0", 1],
        ["1", 2],
        ["More than 1", 3],
      ]),
      pick(
        "userHyperPlasia",
        "Atypical hyperplasia on any biopsy",
        [
          ["Unknown", 0],
          ["No", 1],
          ["Yes", 2],
        ],
        { when: (v) => v.userHadBiopsy === 2 || v.userHadBiopsy === 3 },
      ),
      pick("userRace", "Race or ethnicity", [
        ["White", 0],
        ["African-American", 1],
        ["Hispanic", 2],
        ["Asian-American", 3],
        ["American Indian or Alaska Native", 9],
        ["Unknown", 10],
      ]),
      pick(
        "asianSubRace",
        "Asian-American subgroup",
        [
          ["Chinese", 3],
          ["Japanese", 4],
          ["Filipino", 5],
          ["Hawaiian", 6],
          ["Pacific Islander", 7],
          ["Other Asian", 8],
        ],
        { when: (v) => v.userRace === 3 },
      ),
      pick(
        "hispanicSubRace",
        "Country of birth (Hispanic model)",
        [
          ["Born in the United States", 3],
          ["Born outside the United States", 4],
        ],
        { when: (v) => v.userRace === 2 },
      ),
    ],
    compute: ({ userCurrentAge, userRace, userHyperPlasia }): Outcome => {
      const rows: [string, string][] = [
        ["Age", `${userCurrentAge} years`],
        ["Model population", RACE_LABELS[userRace] ?? "Selected group"],
        ["Chemoprevention threshold", "5-year risk >1.7%"],
      ];
      if (userHyperPlasia === 2) rows.push(["Atypical hyperplasia", "Present (markedly raises risk)"]);
      return {
        value: "Not computed",
        tone: "info",
        verdict: "Exact 5-year and lifetime probabilities require NCI BCRAT hazard tables",
        detail: "In NSABP prevention trials, women with a calculated 5-year risk above 1.7% were eligible for chemoprevention.",
        rows,
      };
    },
    guide: {
      use: "Collect baseline demographic, reproductive and biopsy history for women without prior breast cancer to prepare for NCI BCRAT risk calculation.",
      method: [
        "BCRAT multiplies subgroup-specific relative risks by age- and race-specific SEER invasive breast cancer incidence and competing mortality hazards, integrated over 5 years and up to age 90.",
        "NSABP criteria define elevated 5-year risk as above 1.7%.",
      ],
      cautions: [
        "Absolute 5-year and lifetime risks are NOT computed here because the full age- and race-specific SEER baseline incidence and competing mortality tables from the NCI BCRA model could not be verified without the official dataset.",
        "Do not apply to women with prior invasive breast cancer, DCIS, LCIS, chest radiotherapy for Hodgkin lymphoma, or known BRCA1, BRCA2 or hereditary syndromes.",
        "Only valid between ages 35 and 85; strong extended family history is better assessed with IBIS (Tyrer-Cuzick), BOADICEA or BRCAPRO.",
      ],
    },
    references: [
      { text: "Gail MH, Brinton LA, Byar DP, et al. J Natl Cancer Inst. 1989;81(24):1879-1886.", url: "https://pubmed.ncbi.nlm.nih.gov/2593165/" },
      { text: "Costantino JP, Gail MH, Pee D, et al. J Natl Cancer Inst. 1999;91(18):1541-1548.", url: "https://pubmed.ncbi.nlm.nih.gov/10491430/" },
    ],
  },
  {
    slug: "galad-score",
    name: "GALAD Score for Hepatocellular Carcinoma",
    description: "Calculates the GALAD score and concurrent hepatocellular carcinoma probability in patients with chronic liver disease.",
    category: "gastroenterology",
    alsoIn: ["oncology", "biochemistry", "medicine"],
    keywords: ["galad", "hcc", "hepatocellular carcinoma", "afp", "afp-l3", "dcp", "chronic liver disease"],
    kind: "equation",
    fields: [
      pick("gender", "Sex", [
        ["Female", 0],
        ["Male", 1],
      ]),
      num("age", "Age", "years", 18, 100),
      num("afpl3", "AFP-L3 fraction", "percent", 0, 100),
      num("afp", "Alpha-fetoprotein (AFP)", "ngPerMl", 0.1, 1000000, { hint: "Must be above 0 for log₁₀ calculation" }),
      num("dcp", "Des-gamma-carboxyprothrombin (DCP)", "ngPerMl", 0.1, 1000000, { hint: "Also called PIVKA-II; must be above 0" }),
    ],
    compute: ({ gender, age, afpl3, afp, dcp }) => {
      if (afp <= 0 || dcp <= 0) {
        return {
          value: "Invalid",
          tone: "caution",
          verdict: "AFP and DCP must be greater than zero",
          detail: "Logarithmic terms in the GALAD equation require positive AFP and DCP values.",
        };
      }
      const linear = -10.08 + 0.09 * age + 1.67 * gender + 2.34 * Math.log10(afp) + 0.04 * afpl3 + 1.33 * Math.log10(dcp);
      const score = round(linear, 2);
      const probability = round(logistic(linear), 1);
      const rows: [string, string][] = [["Concurrent HCC probability", `${probability}%`]];

      if (score < -1.36) {
        return {
          value: score,
          tone: "ok",
          verdict: "Low HCC likelihood (below −1.36)",
          detail: `Estimated probability of concurrent HCC is ${probability}%.`,
          rows,
        };
      }
      if (score < -0.63) {
        return {
          value: score,
          tone: "caution",
          verdict: "Borderline score (−1.36 to < −0.63)",
          detail: `Estimated probability of concurrent HCC is ${probability}%.`,
          rows,
        };
      }
      return {
        value: score,
        tone: "alarm",
        verdict: "Elevated score (≥ −0.63 diagnostic cut-off)",
        detail: `Estimated probability of concurrent HCC is ${probability}%.`,
        rows,
      };
    },
    guide: {
      use: "Use alongside liver imaging when evaluating adults with chronic liver disease for concurrent hepatocellular carcinoma.",
      method: [
        "Z = −10.08 + 0.09 × age + 1.67 × sex (1 male, 0 female) + 2.34 × log₁₀(AFP) + 0.04 × AFP-L3% + 1.33 × log₁₀(DCP).",
        "Probability (%) = 100 ÷ (1 + e^(−Z)). Johnson et al. (2014) identified −0.63 as the optimal sensitivity-specificity cut-off and −1.36 for higher sensitivity.",
      ],
      cautions: [
        "AFP and DCP inputs are floored at 0.1 ng/mL because log₁₀(0) is undefined.",
        "Warfarin and vitamin K deficiency elevate DCP independent of HCC.",
        "Diagnostic cut-offs vary across surveillance cohorts and assay platforms; interpret with ultrasound, CT or MRI.",
      ],
    },
    references: [
      { text: "Johnson PJ, Pirrie SJ, Cox TF, et al. Cancer Epidemiol Biomarkers Prev. 2014;23(1):144-153.", url: "https://pubmed.ncbi.nlm.nih.gov/24220911/" },
      { text: "Best J, Bilgi H, Heider D, et al. Z Gastroenterol. 2016;54(12):1296-1305.", url: "https://pubmed.ncbi.nlm.nih.gov/27936479/" },
    ],
  },
  {
    slug: "gipss-myelofibrosis",
    name: "GIPSS for Primary Myelofibrosis",
    description: "Stratifies survival in newly diagnosed primary myelofibrosis using karyotype and somatic mutation status alone.",
    category: "hematology",
    alsoIn: ["oncology", "pathology", "medicine"],
    keywords: ["gipss", "primary myelofibrosis", "pmf", "calr", "asxl1", "srsf2", "u2af1"],
    kind: "score",
    fields: [
      pick(
        "q1",
        "Karyotype risk group",
        [
          ["Favourable", 0],
          ["Unfavourable", 1],
          ["Very high risk (VHR)", 2],
        ],
        {
          initial: 0,
          hint: "Favourable: sole 20q-, 13q- or +9, normal karyotype, sex chromosome loss (including -Y), or chr 1 duplication/translocation. VHR: trisomy 21 or non-+8/+9 autosomal trisomies, 12p-/12p11.2, 11q-/11q23, inv(3)/3q21, i(17q) or -7. Unfavourable: all other findings",
        },
      ),
      pick(
        "q2",
        "Type 1 or type 1-like CALR mutation",
        [
          ["Yes", 0],
          ["No", 1],
        ],
        { initial: 0 },
      ),
      yes("q3", "ASXL1 mutation"),
      yes("q4", "SRSF2 mutation"),
      yes("q5", "U2AF1 Q157 mutation"),
    ],
    bands: GIPSS_BANDS,
    guide: {
      use: "Use at primary myelofibrosis diagnosis to establish genetic risk stratification and inform transplant evaluation.",
      method: [
        "Add 1 point for unfavourable karyotype or 2 points for VHR karyotype.",
        "Add 1 point each for absent type 1/like CALR, ASXL1 mutation, SRSF2 mutation and U2AF1 Q157 mutation (0 low, 1 int-1, 2 int-2, 3 to 6 high).",
      ],
      cautions: [
        "Relies purely on cytogenetics and four gene mutations, omitting age, haemoglobin, blasts and constitutional symptoms.",
        "Consider combining with clinical-molecular models such as MIPSS70+ v2.0 when clinical variables are discordant.",
      ],
    },
    references: [
      { text: "Tefferi A, Guglielmelli P, Nicolosi M, et al. Leukemia. 2018;32(7):1631-1642.", url: "https://pubmed.ncbi.nlm.nih.gov/29654267/" },
      { text: "Kuykendall AT, Talati C, Padron E, et al. Am J Hematol. 2019;94(1):87-92.", url: "https://pubmed.ncbi.nlm.nih.gov/30390311/" },
      { text: "Tefferi A. Am J Hematol. 2023;98(5):801-821.", url: "https://pubmed.ncbi.nlm.nih.gov/36680511/" },
    ],
  },
  {
    slug: "gi-gpa",
    name: "GI-GPA for Brain Metastases",
    description: "Estimates median survival in patients with gastrointestinal cancer and brain metastases from four clinical variables.",
    category: "oncology",
    alsoIn: ["gastroenterology", "neurology", "radiology"],
    keywords: ["gi-gpa", "gpa", "brain metastases", "gastrointestinal cancer", "karnofsky", "kps", "prognosis"],
    kind: "score",
    fields: [
      pick("age", "Age", [
        ["60 years or older", 0],
        ["Under 60 years", 0.5],
      ]),
      pick(
        "kps",
        "Karnofsky Performance Status",
        [
          ["Below 80", 0],
          ["80", 1],
          ["90 to 100", 2],
        ],
        { initial: 2 },
      ),
      pick(
        "em",
        "Extracranial metastases",
        [
          ["Present", 0],
          ["Absent", 0.5],
        ],
        { initial: 1 },
      ),
      pick(
        "num",
        "Number of brain metastases",
        [
          ["More than 3", 0],
          ["2 or 3", 0.5],
          ["1", 1],
        ],
        { initial: 2 },
      ),
    ],
    bands: GI_GPA_BANDS,
    guide: {
      use: "Apply when gastrointestinal cancer spreads to the brain to estimate prognosis, guide radiotherapy or surgical planning and stratify trials.",
      method: [
        "Add points for age (<60: 0.5), KPS (80: 1; 90 to 100: 2), absent extracranial metastases (0.5) and brain lesion count (2 to 3: 0.5; 1: 1).",
        "Higher totals indicate better survival: 0 to 1 (3 months), 1.5 to 2 (7 months), 2.5 to 3 (11 months) and 3.5 to 4 (17 months).",
      ],
      cautions: [
        "Median survival estimates come from historical multi-institutional cohorts treated with varied regimens and should not be used to rank therapies.",
        "Molecular markers such as HER2 status are not formally scored and newer systemic therapies may improve outcomes.",
      ],
    },
    references: [
      { text: "Sperduto PW, Fang P, Li J, et al. Clin Transl Radiat Oncol. 2019;18:39-45.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6612649/" },
      { text: "Sperduto PW, Mesko S, Li J, et al. J Clin Oncol. 2020;38(32):3773-3784.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7655019/" },
    ],
  },
  {
    slug: "hfa-icos-anthracycline-risk",
    name: "HFA-ICOS Anthracycline Cardiotoxicity Risk",
    description: "Stratifies baseline cardiovascular toxicity risk before anthracycline chemotherapy into low, medium, high or very high tiers.",
    category: "cardiology",
    alsoIn: ["oncology", "hematology", "pharmacology"],
    keywords: ["hfa-icos", "cardiotoxicity", "anthracycline", "doxorubicin", "cardio-oncology", "lvef"],
    kind: "criteria",
    fields: [
      yes("a", "Heart failure or cardiomyopathy"),
      yes("b", "Severe valvular heart disease"),
      yes("c", "Prior myocardial infarction or coronary revascularisation", 1, { hint: "Includes prior PCI or CABG" }),
      yes("d", "Stable angina"),
      pick(
        "e",
        "Baseline LVEF",
        [
          ["Above 54%", 0],
          ["50% to 54%", 1],
          ["Below 50%", 2],
        ],
        { initial: 0 },
      ),
      yes("g", "Elevated baseline troponin", 1, { hint: "Above local upper limit of normal" }),
      yes("h", "Elevated baseline BNP or NT-proBNP", 1, { hint: "Above local upper limit of normal" }),
      pick(
        "i",
        "Age",
        [
          ["Under 65 years", 0],
          ["65 to 79 years", 1],
          ["80 years or older", 2],
        ],
        { initial: 0 },
      ),
      yes("k", "Hypertension", 1, { hint: "BP >140/90 mmHg or on antihypertensive therapy" }),
      yes("l", "Diabetes mellitus", 1, { hint: "HbA1c >7.0% (>53 mmol/mol) or on treatment" }),
      yes("m", "Chronic kidney disease", 1, { hint: "eGFR below 60 mL/min/1.73 m²" }),
      yes("n", "Prior anthracycline exposure"),
      yes("o", "Prior left chest or mediastinal radiotherapy"),
      yes("p", "Prior non-anthracycline chemotherapy"),
      yes("q", "Current smoker or substantial smoking history"),
      yes("r", "Obesity (BMI above 30 kg/m²)"),
    ],
    compute: ({ a, b, c, d, e, g, h, i, k, l, m, n, o, p, q, r }) => {
      const veryHigh = a;
      const high = b + c + d + (e === 2 ? 1 : 0) + (i === 2 ? 1 : 0) + n + o;
      const medium = (e === 1 ? 2 : 0) + g + h + (i === 1 ? 2 : 0) + k + l + m + p + q + r;
      const rows: [string, string][] = [
        ["Very high factors", `${veryHigh}`],
        ["High factors", `${high}`],
        ["Medium-risk points", `${medium}`],
      ];

      if (veryHigh > 0) {
        return {
          value: "Very high",
          tone: "alarm",
          verdict: "Very high baseline cardiotoxicity risk (≥20%)",
          detail: "Refer to cardio-oncology before starting anthracyclines to weigh alternatives and cardioprotection.",
          rows,
        };
      }
      if (high > 0 || medium >= 5) {
        return {
          value: "High",
          tone: "alarm",
          verdict: "High baseline cardiotoxicity risk (10% to 19%)",
          detail: "Arrange cardiology or cardio-oncology review, optimise risk factors and schedule close cardiac monitoring.",
          rows,
        };
      }
      if (medium >= 2) {
        return {
          value: "Medium",
          tone: "elevated",
          verdict: "Medium baseline cardiotoxicity risk (2% to 9%)",
          detail: "Increase cardiovascular surveillance, treat modifiable risk factors and consider cardiology input.",
          rows,
        };
      }
      return {
        value: "Low",
        tone: "ok",
        verdict: "Low baseline cardiotoxicity risk (<2%)",
        detail: "Proceed with planned anthracycline therapy and standard cardiac surveillance.",
        rows,
      };
    },
    guide: {
      use: "Complete promptly before starting anthracycline chemotherapy in adults to match baseline cardiac surveillance and referral to risk.",
      method: [
        "Very high risk: heart failure or cardiomyopathy (1 factor).",
        "High risk: severe valve disease, prior MI/revascularisation, angina, LVEF <50%, age ≥80, prior anthracycline or left chest/mediastinal radiotherapy, or ≥5 medium points.",
        "Medium risk: 2 to 4 medium points (LVEF 50% to 54% and age 65 to 79 carry 2 points each; biomarkers, hypertension, diabetes, CKD, prior non-anthracycline chemotherapy, smoking and obesity carry 1 point each). Low risk: 0 or 1 medium point.",
      ],
      cautions: [
        "Applies only to anthracycline regimens; separate HFA-ICOS proformas exist for HER2, VEGF, RAF/MEK, BCR-ABL and myeloma therapies.",
        "Derived from expert consensus and literature review; genetic susceptibility is not captured.",
      ],
    },
    references: [
      { text: "Lyon AR, Dent S, Stanway S, et al. Eur J Heart Fail. 2020;22(11):1945-1960.", url: "https://pubmed.ncbi.nlm.nih.gov/32463967/" },
    ],
  },
];

export default calcs;
