import { heading, pick, round, sum, yes } from "../kit";
import type { Calc } from "../types";

const IOTA_INTERCEPT = -0.97;

const calcs: Calc[] = [
  {
    slug: "icc-systemic-mastocytosis",
    name: "ICC Diagnostic Criteria for Systemic Mastocytosis",
    description: "Checks whether bone marrow, organ and molecular findings meet ICC 2023 criteria for systemic mastocytosis.",
    category: "hematology",
    alsoIn: ["pathology", "dermatology", "medicine"],
    keywords: ["systemic mastocytosis", "icc", "mast cell", "kit d816v", "tryptase", "cd25", "cd30"],
    kind: "criteria",
    fields: [
      heading("Major criterion"),
      yes("major", "Multifocal dense mast cell infiltrates (at least 15 cells in aggregates)", 1, {
        hint: "Shown by tryptase or CD117 staining in bone marrow or another extracutaneous tissue",
      }),
      heading("Minor criteria"),
      yes("minor1", "Over 25% spindle-shaped or atypical immature mast cells", 1, {
        hint: "Seen in bone marrow biopsy or another extracutaneous tissue section",
      }),
      yes("minor2", "Aberrant CD25, CD2 or CD30 expression on mast cells", 1, {
        hint: "Detected alongside normal mast cell markers in marrow, blood or extracutaneous tissue",
      }),
      yes("minor3", "Activating KIT mutation (including KIT D816V)", 1, {
        hint: "Found in bone marrow, peripheral blood or an extracutaneous organ",
      }),
      yes("minor4", "Persistently raised serum tryptase above 20 ng/mL", 1, {
        hint: "Excluded as a minor criterion when an associated myeloid neoplasm (SM-AMN) is present",
      }),
    ],
    compute: ({ major, minor1, minor2, minor3, minor4 }) => {
      const minorCount = minor1 + minor2 + minor3 + minor4;
      const met = major === 1 || minorCount >= 3;
      const rows: [string, string][] = [
        ["Major criterion", major === 1 ? "Met" : "Not met"],
        ["Minor criteria met", `${minorCount} of 4`],
      ];
      if (met) {
        return {
          value: "Criteria met",
          tone: "alarm",
          verdict: "Supports a diagnosis of systemic mastocytosis",
          detail:
            major === 1
              ? "The major criterion is present, which is enough under ICC. Next, classify the disease subtype."
              : "At least three minor criteria are present without the major criterion. Next, classify the disease subtype.",
          rows,
        };
      }
      return {
        value: "Criteria not met",
        tone: minorCount >= 2 ? "caution" : "ok",
        verdict: "Does not meet ICC criteria for systemic mastocytosis",
        detail:
          "Requires the major criterion, or at least three minor criteria without it.",
        rows,
      };
    },
    guide: {
      use: "Apply when bone marrow, blood or tissue studies raise suspicion for systemic mastocytosis.",
      method: [
        "Confirm the major criterion (dense aggregates of 15 or more mast cells) and count how many of the four minor criteria are positive.",
        "Under ICC 2022 the major criterion alone is enough. Without it, at least 3 minor criteria are needed. WHO 2022 differs: it asks for the major criterion plus 1 minor.",
      ],
      cautions: [
        "In systemic mastocytosis with an associated myeloid neoplasm, elevated serum tryptase does not count towards the minor criteria.",
        "Use high-sensitivity PCR for KIT D816V to avoid false negatives; if negative with eosinophilia, exclude tyrosine kinase gene fusions.",
        "Well-differentiated round-cell mastocytosis can lack CD25 and CD2 while expressing CD30.",
      ],
    },
    references: [
      {
        text: "Leguit RJ, Wang SA, George TI, Tzankov A, Orazi A. The international consensus classification of mastocytosis and related entities. Virchows Arch. 2023;482(1):99-112.",
        url: "https://pubmed.ncbi.nlm.nih.gov/36214901/",
      },
    ],
  },
  {
    slug: "iota-simple-rules-risk",
    name: "IOTA Simple Rules Risk Assessment",
    description: "Estimates the percentage chance of malignancy in an adnexal mass before surgery from ten ultrasound signs.",
    category: "obstetrics",
    alsoIn: ["radiology", "oncology", "surgery"],
    keywords: ["iota", "simple rules", "adnexal mass", "ovarian cancer", "ultrasound", "malignancy risk"],
    kind: "equation",
    fields: [
      heading("Benign ultrasound features (B-features)"),
      yes("b1", "B1: Unilocular cyst", -3.41),
      yes("b2", "B2: Solid part present, largest diameter under 7 mm", -2.25),
      yes("b3", "B3: Acoustic shadowing behind the lesion", -1.66),
      yes("b4", "B4: Smooth multilocular lesion under 100 mm", -2.75),
      yes("b5", "B5: Absent Doppler flow (colour score 1)", -1.86),
      heading("Malignant ultrasound features (M-features)"),
      yes("m1", "M1: Irregular solid tumour", 2.19),
      yes("m2", "M2: Ascites present", 2.65),
      yes("m3", "M3: Four or more papillary projections", 1.53),
      yes("m4", "M4: Irregular multilocular-solid mass 100 mm or larger", 0.98),
      yes("m5", "M5: Very strong Doppler flow (colour score 4)", 1.55),
      heading("Setting"),
      yes("location", "Scan performed at an oncology centre", 0.92),
    ],
    compute: (values) => {
      const linear = IOTA_INTERCEPT + sum(values);
      const risk = round(100 / (1 + Math.exp(-linear)), 1);
      const rows: [string, string][] = [["Linear predictor", `${round(linear, 2)}`]];
      if (risk < 1) {
        return { value: risk, unit: "%", tone: "ok", verdict: "Very low malignancy risk", detail: "Under 1% predicted probability before surgery.", rows };
      }
      if (risk < 10) {
        return { value: risk, unit: "%", tone: "caution", verdict: "Low malignancy risk", detail: "1% to under 10% predicted probability; usually suitable for general gynaecological management.", rows };
      }
      if (risk < 30) {
        return { value: risk, unit: "%", tone: "elevated", verdict: "Intermediate malignancy risk", detail: "10% to under 30% predicted probability; consider specialist ultrasound review or oncology input.", rows };
      }
      return { value: risk, unit: "%", tone: "alarm", verdict: "High malignancy risk", detail: "30% or greater predicted probability; refer for gynaecological oncology assessment.", rows };
    },
    guide: {
      use: "Use during preoperative counselling for patients scheduled for surgery on an ovarian or adnexal mass.",
      method: [
        "Start from the intercept (-0.97) and add the log-odds weight for each B-feature, M-feature and oncology centre scan.",
        "Convert the linear predictor z to percentage risk via 100 / (1 + exp(-z)).",
      ],
      cautions: [
        "Validated in women undergoing adnexal surgery, not in masses managed conservatively with observation.",
        "Requires consistent application of standard IOTA ultrasound definitions for each B and M feature.",
      ],
    },
    references: [
      {
        text: "Timmerman D, Van Calster B, Testa A, et al. Predicting the risk of malignancy in adnexal masses based on the Simple Rules from the International Ovarian Tumor Analysis group. Am J Obstet Gynecol. 2016;214(4):424-437.",
        url: "https://pubmed.ncbi.nlm.nih.gov/26800772/",
      },
    ],
  },
  {
    slug: "cll-ipi",
    name: "CLL International Prognostic Index (CLL-IPI)",
    description: "Stratifies newly diagnosed chronic lymphocytic leukaemia into four risk groups with 5-year overall survival.",
    category: "hematology",
    alsoIn: ["oncology", "pathology", "medicine"],
    keywords: ["cll-ipi", "chronic lymphocytic leukemia", "cll", "tp53", "ighv", "prognosis"],
    kind: "score",
    fields: [
      pick("age", "Age at assessment", [["65 years or younger", 0], ["Older than 65 years", 1]], { initial: 0 }),
      pick("stage", "Clinical stage", [["Binet A or Rai 0", 0], ["Binet B-C or Rai I-IV", 1]], { initial: 0 }),
      pick("microglobulin", "Serum beta-2 microglobulin", [["3.5 mg/L or lower", 0], ["Above 3.5 mg/L", 2]], { initial: 0 }),
      pick("mutational", "IGHV mutation status", [["Mutated", 0], ["Unmutated", 2]], { initial: 0 }),
      pick("tp53", "TP53 status", [["Intact (no deletion or mutation)", 0], ["17p deletion on FISH and/or TP53 mutation", 4]], { initial: 0 }),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Low risk", detail: "5-year overall survival 93.2%." },
      { upTo: 3, tone: "caution", verdict: "Intermediate risk", detail: "5-year overall survival 79.3%." },
      { upTo: 6, tone: "elevated", verdict: "High risk", detail: "5-year overall survival 63.3%." },
      { upTo: Infinity, tone: "alarm", verdict: "Very high risk", detail: "5-year overall survival 23.3%." },
    ],
    guide: {
      use: "Use at diagnosis of chronic lymphocytic leukaemia to discuss outlook and expected time before treatment is needed.",
      method: [
        "Add 1 point each for age over 65 or Binet B-C / Rai I-IV stage.",
        "Add 2 points each for beta-2 microglobulin above 3.5 mg/L or unmutated IGHV, and 4 points for 17p deletion or TP53 mutation (maximum 10).",
      ],
      cautions: [
        "Derived from cohorts treated before targeted inhibitors (BTK and BCL2 inhibitors), which improve outcomes in TP53-altered disease.",
        "Supports risk communication and monitoring frequency rather than dictating treatment alone.",
      ],
    },
    references: [
      {
        text: "International CLL-IPI working group. An international prognostic index for patients with chronic lymphocytic leukaemia (CLL-IPI): a meta-analysis of individual patient data. Lancet Oncol. 2016;17(6):779-790.",
        url: "https://pubmed.ncbi.nlm.nih.gov/27185642/",
      },
      {
        text: "Gentile M, Shanafelt TD, Rossi D, et al. Validation of the CLL-IPI and comparison with the MDACC prognostic index in newly diagnosed patients. Blood. 2016;128(16):2093-2095.",
        url: "https://pubmed.ncbi.nlm.nih.gov/27549308/",
      },
    ],
  },
  {
    slug: "karnofsky-performance-status",
    name: "Karnofsky Performance Status (KPS) Scale",
    description: "Rates functional capacity from 0 to 100 in patients aged 16 years or older to track illness and fitness for therapy.",
    category: "oncology",
    alsoIn: ["hematology", "medicine", "critical-care"],
    keywords: ["karnofsky", "kps", "performance status", "functional status", "chemotherapy", "ecog"],
    kind: "scale",
    fields: [
      pick("karnofsky", "Functional status", [
        ["100: Full normal activity, no symptoms or evidence of disease", 100],
        ["90: Normal daily activity with minor disease signs or symptoms", 90],
        ["80: Normal daily activity with effort; some disease symptoms", 80],
        ["70: Manages self-care independently, unable to work or do normal tasks", 70],
        ["60: Needs occasional help but manages most personal needs", 60],
        ["50: Needs substantial help and frequent medical attention", 50],
        ["40: Disabled; requires dedicated care and daily assistance", 40],
        ["30: Severely disabled; hospital admission indicated, death not imminent", 30],
        ["20: Very ill; requires hospital care and active supportive treatment", 20],
        ["10: Moribund; rapidly fatal decline", 10],
        ["0: Dead", 0],
      ]),
    ],
    compute: ({ karnofsky }) => {
      const ecogMap: Record<number, string> = {
        100: "ECOG 0",
        90: "ECOG 0",
        80: "ECOG 1",
        70: "ECOG 1",
        60: "ECOG 2",
        50: "ECOG 2",
        40: "ECOG 3",
        30: "ECOG 3",
        20: "ECOG 4",
        10: "ECOG 4",
        0: "ECOG 5",
      };
      const rows: [string, string][] = [["Approximate ECOG equivalent", ecogMap[karnofsky]]];
      if (karnofsky >= 80) {
        return { value: karnofsky, unit: "%", tone: "ok", verdict: "Able to carry out normal activity", detail: "Generally fit for active systemic therapy.", rows };
      }
      if (karnofsky >= 70) {
        return { value: karnofsky, unit: "%", tone: "caution", verdict: "Independent in self-care, unable to work", detail: "Mildly reduced functional reserve; monitor treatment tolerance.", rows };
      }
      if (karnofsky >= 50) {
        return { value: karnofsky, unit: "%", tone: "elevated", verdict: "Needs assistance with personal care", detail: "Moderate functional impairment; weigh toxicity carefully.", rows };
      }
      return { value: karnofsky, unit: "%", tone: "alarm", verdict: karnofsky === 0 ? "Deceased" : "Severe disability or critical illness", detail: "Requires dedicated institutional, hospital or supportive care.", rows };
    },
    guide: {
      use: "Use in patients aged 16 years and older with cancer or chronic illness to record baseline function and follow change over time.",
      method: ["Select the single description from 100 (full function) down to 0 (dead) that best matches daily capability."],
      cautions: [
        "Intended for ages 16 and above; use the Lansky scale in younger children.",
        "Subjective observer judgement can vary slightly between clinicians.",
      ],
    },
    references: [
      {
        text: "Karnofsky DA, Burchenal JH. The clinical evaluation of chemotherapeutic agents in cancer. In: MacLeod CM, ed. Evaluation of Chemotherapeutic Agents. Columbia University Press; 1949:196.",
      },
      {
        text: "Crooks V, Waller S, Smith T, Hahn TJ. The use of the Karnofsky Performance Scale in determining outcomes and risk in geriatric outpatients. J Gerontol. 1991;46(4):M139-M144.",
        url: "https://pubmed.ncbi.nlm.nih.gov/2071835/",
      },
    ],
  },
  {
    slug: "lansky-play-performance-scale",
    name: "Lansky Play-Performance Scale",
    description: "Grades functional status from 0 to 100 in children under 16 years using parent-reported play activity.",
    category: "pediatrics",
    alsoIn: ["oncology", "hematology"],
    keywords: ["lansky", "play performance", "pediatric", "paediatric", "functional status", "childhood cancer"],
    kind: "scale",
    fields: [
      pick("lansky", "Child's daily play and activity", [
        ["100: Fully active and normal", 100],
        ["90: Minor limits on vigorous physical activity", 90],
        ["80: Active, but tires more easily than usual", 80],
        ["70: Markedly reduced play and less time spent playing", 70],
        ["60: Up and about, minimal active play; keeps busy with quiet play", 60],
        ["50: Lies down much of the day, dresses, no active play, joins all quiet play", 50],
        ["40: Mostly in bed; takes part in quiet activities", 40],
        ["30: Confined to bed; needs assistance even for quiet play", 30],
        ["20: Sleeps often; play limited to very passive activities", 20],
        ["10: Does not play and stays in bed", 10],
        ["0: Unresponsive", 0],
      ]),
    ],
    compute: ({ lansky }) => {
      if (lansky >= 80) {
        return { value: lansky, unit: "%", tone: "ok", verdict: "Normal or mildly limited activity", detail: "Maintains active play with minimal restriction." };
      }
      if (lansky >= 50) {
        return { value: lansky, unit: "%", tone: "caution", verdict: "Mild to moderate restriction", detail: "Active play is limited; engages mostly in quiet play." };
      }
      if (lansky >= 10) {
        return { value: lansky, unit: "%", tone: "alarm", verdict: "Moderate to severe restriction", detail: "Largely or completely confined to bed with minimal play." };
      }
      return { value: lansky, unit: "%", tone: "alarm", verdict: "Unresponsive", detail: "No observable play or responsiveness." };
    },
    guide: {
      use: "Use in children and adolescents under 16 years with cancer or severe chronic illness to follow functional status over time.",
      method: ["Choose the single 10-point level from 100 (fully active) to 0 (unresponsive) matching parent or caregiver reports."],
      cautions: [
        "Designed for patients under 16 years; switch to Karnofsky or ECOG at age 16 and older.",
        "Relies on parent or caregiver observation of play, which may vary by age and setting.",
      ],
    },
    references: [
      {
        text: "Lansky SB, List MA, Lansky LL, Ritter-Sterr C, Miller DR. The measurement of performance in childhood cancer patients. Cancer. 1987;60(7):1651-1656.",
        url: "https://pubmed.ncbi.nlm.nih.gov/3621134/",
      },
      {
        text: "Klaassen RJ, Barrowman N, Merelles-Pulcini M, et al. Evaluating the ability to detect change of health-related quality of life in children with Hodgkin disease. Cancer. 2010;116(6):1608-1614.",
        url: "https://pubmed.ncbi.nlm.nih.gov/20143448/",
      },
    ],
  },
  {
    slug: "malt-ipi",
    name: "MALT Lymphoma Prognostic Index (MALT-IPI)",
    description: "Stratifies patients with MALT lymphoma into three prognostic groups using age, LDH and Ann Arbor stage.",
    category: "hematology",
    alsoIn: ["oncology", "gastroenterology", "pathology"],
    keywords: ["malt-ipi", "malt lymphoma", "marginal zone lymphoma", "ielsg-19", "prognosis"],
    kind: "score",
    fields: [
      pick("q1", "Age", [["Under 70 years", 0], ["70 years or older", 1]], { initial: 0 }),
      pick("q2", "Serum LDH level", [["Within normal range", 0], ["Above upper limit of normal", 1]], { initial: 0 }),
      pick("q3", "Ann Arbor stage", [["Stage I or II", 0], ["Stage III or IV", 1]], { initial: 0 }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low risk", detail: "In the IELSG-19 derivation cohort, 5-year event-free survival was 70%." },
      { upTo: 1, tone: "caution", verdict: "Intermediate risk", detail: "In the IELSG-19 derivation cohort, 5-year event-free survival was 56%." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "In the IELSG-19 derivation cohort, 5-year event-free survival was 29%." },
    ],
    guide: {
      use: "Use at diagnosis of gastric or extranodal non-gastric MALT lymphoma to estimate risk of early progression or relapse.",
      method: ["Assign 1 point each for age 70 or older, elevated LDH, and Ann Arbor stage III or IV (total 0 to 3)."],
      cautions: [
        "Absolute 5-year survival rates vary across derivation and external validation cohorts; published figures for secondary endpoints differ by series.",
        "Use alongside anatomical site, Helicobacter pylori status and patient fitness when choosing therapy.",
      ],
    },
    references: [
      {
        text: "Thieblemont C, Cascione L, Conconi A, et al. A MALT lymphoma prognostic index. Blood. 2017;130(12):1409-1417.",
        url: "https://pubmed.ncbi.nlm.nih.gov/28720586/",
      },
      {
        text: "Hong J, Cho J, Ko YH, Kim SJ, Kim WS. Validation of the marginal zone lymphoma international prognostic index. Ann Hematol. 2019;98(2):457-464.",
        url: "https://pubmed.ncbi.nlm.nih.gov/30310985/",
      },
    ],
  },
  {
    slug: "manchester-sclc-score",
    name: "Manchester Score for Small Cell Lung Cancer",
    description: "Groups patients with small cell lung cancer into three prognostic tiers and estimates 2-year survival.",
    category: "oncology",
    alsoIn: ["pulmonology", "medicine"],
    keywords: ["manchester score", "small cell lung cancer", "sclc", "prognosis", "karnofsky", "survival"],
    kind: "score",
    fields: [
      yes("ldh", "Serum LDH above upper limit of normal"),
      yes("na", "Serum sodium below 132 mmol/L"),
      yes("alkPhos", "Serum alkaline phosphatase above 1.5 times upper limit of normal"),
      yes("bicarb", "Serum bicarbonate below 24 mmol/L"),
      yes("stage", "Extensive-stage disease"),
      pick(
        "karnofsky",
        "Karnofsky performance status",
        [
          ["100: Normal, no complaints or evidence of disease", 0],
          ["90: Normal activity with minor symptoms", 0],
          ["80: Normal activity with effort, some symptoms", 0],
          ["70: Self-care intact, unable to do active work", 0],
          ["60: Occasional assistance needed, manages most personal needs", 0],
          ["50: Considerable assistance and frequent medical care", 1],
          ["40: Disabled, special care and assistance needed", 1],
          ["30: Severely disabled, hospital care indicated", 1],
          ["20: Very ill, active supportive hospital care needed", 1],
          ["10: Moribund, rapidly progressing fatal disease", 1],
        ],
        { initial: 0, hint: "Scores below 60 add 1 point" },
      ),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Good prognostic group", detail: "Original 2-year survival: 16.2%." },
      { upTo: 3, tone: "elevated", verdict: "Medium prognostic group", detail: "Original 2-year survival: 2.5%." },
      { upTo: Infinity, tone: "alarm", verdict: "Poor prognostic group", detail: "Original 2-year survival: 0%." },
    ],
    guide: {
      use: "Use before treatment in small cell lung cancer to classify baseline prognosis or stratify patients in clinical studies.",
      method: ["Add 1 point for each of the six adverse laboratory, staging and performance factors (maximum 6)."],
      cautions: [
        "Survival figures come from a 1987 series treated with older regimens; modern chemoimmunotherapy outcomes differ.",
        "Overall prognosis in small cell lung cancer remains guarded even in the lowest-score group.",
      ],
    },
    references: [
      {
        text: "Cerny T, Blair V, Anderson H, Bramwell V, Thatcher N. Pretreatment prognostic factors and scoring system in 407 small-cell lung cancer patients. Int J Cancer. 1987;39(2):146-149.",
        url: "https://pubmed.ncbi.nlm.nih.gov/3026969/",
      },
      {
        text: "Kawahara M, Fukuoka M, Saijo N, et al. Prognostic factors and prognostic staging system for small cell lung cancer. Jpn J Clin Oncol. 1997;27(3):158-165.",
        url: "https://pubmed.ncbi.nlm.nih.gov/9255270/",
      },
    ],
  },
];

export default calcs;
