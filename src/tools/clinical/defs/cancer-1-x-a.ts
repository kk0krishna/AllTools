import { banded, heading, num, pick, sum, yes } from "../kit";
import type { Band, Calc, Outcome, Tone } from "../types";

const CARG_BANDS: readonly Band[] = [
  { upTo: 5, tone: "ok", verdict: "Low toxicity risk", detail: "About 30% chance of grade 3 to 5 chemotherapy toxicity." },
  { upTo: 9, tone: "elevated", verdict: "Intermediate toxicity risk", detail: "About 52% chance of grade 3 to 5 chemotherapy toxicity." },
  { upTo: Infinity, tone: "alarm", verdict: "High toxicity risk", detail: "About 83% chance of grade 3 to 5 chemotherapy toxicity." },
];

const CARG_SCORE_IDS = [
  "age",
  "cancer",
  "dose",
  "drugs",
  "hg",
  "hg2",
  "creatinine",
  "hearing",
  "falls",
  "meds",
  "walking",
  "social",
] as const;

const CRASH_HAEM_BANDS: readonly Band[] = [
  { upTo: 1, tone: "ok", verdict: "Low" },
  { upTo: 3, tone: "caution", verdict: "Low-intermediate" },
  { upTo: 5, tone: "elevated", verdict: "Intermediate-high" },
  { upTo: Infinity, tone: "alarm", verdict: "High" },
];

const CRASH_NONHAEM_BANDS: readonly Band[] = [
  { upTo: 2, tone: "ok", verdict: "Low" },
  { upTo: 4, tone: "caution", verdict: "Low-intermediate" },
  { upTo: 6, tone: "elevated", verdict: "Intermediate-high" },
  { upTo: Infinity, tone: "alarm", verdict: "High" },
];

const CRASH_COMBINED_BANDS: readonly Band[] = [
  { upTo: 3, tone: "ok", verdict: "Low combined risk", detail: "50% severe toxicity rate in the derivation cohort." },
  { upTo: 6, tone: "caution", verdict: "Low-intermediate combined risk", detail: "58% severe toxicity rate in the derivation cohort." },
  { upTo: 9, tone: "elevated", verdict: "Intermediate-high combined risk", detail: "77% severe toxicity rate in the derivation cohort." },
  { upTo: Infinity, tone: "alarm", verdict: "High combined risk", detail: "79% severe toxicity rate in the derivation cohort." },
];

const CTCAE_FIELD_KEYS = [
  "b1",
  "b2",
  "b3",
  "b4",
  "b5",
  "b6",
  "b7",
  "b8",
  "b9",
  "b10",
  "b11",
  "b12",
] as const;

const CTCAE_GRADES: Record<number, { tone: Tone; verdict: string; detail: string }> = {
  1: { tone: "caution", verdict: "Mild adverse event", detail: "Asymptomatic or mild findings, observation only, no treatment needed." },
  2: { tone: "elevated", verdict: "Moderate adverse event", detail: "Minimal, local or non-invasive care indicated; limits instrumental daily activities." },
  3: { tone: "alarm", verdict: "Severe adverse event", detail: "Medically important or disabling; warrants admission or prolonged stay and limits self-care." },
  4: { tone: "alarm", verdict: "Life-threatening adverse event", detail: "Immediate urgent intervention required." },
  5: { tone: "alarm", verdict: "Fatal adverse event", detail: "Death related to the adverse event." },
};

const DIPSS_BANDS: readonly Band[] = [
  { upTo: 0, tone: "ok", verdict: "Low risk (DIPSS)", detail: "Median survival was not reached in the derivation cohort." },
  { upTo: 2, tone: "caution", verdict: "Intermediate-1 risk (DIPSS)", detail: "Median overall survival 14.2 years." },
  { upTo: 4, tone: "elevated", verdict: "Intermediate-2 risk (DIPSS)", detail: "Median overall survival 4 years." },
  { upTo: Infinity, tone: "alarm", verdict: "High risk (DIPSS)", detail: "Median overall survival 1.5 years." },
];

const DIPSS_PLUS_BANDS: readonly Band[] = [
  { upTo: 0, tone: "ok", verdict: "Low risk (DIPSS Plus)", detail: "Median overall survival 185 months." },
  { upTo: 1, tone: "caution", verdict: "Intermediate-1 risk (DIPSS Plus)", detail: "Median overall survival 78 months." },
  { upTo: 3, tone: "elevated", verdict: "Intermediate-2 risk (DIPSS Plus)", detail: "Median overall survival 35 months." },
  { upTo: Infinity, tone: "alarm", verdict: "High risk (DIPSS Plus)", detail: "Median overall survival 16 months." },
];

const calcs: Calc[] = [
  {
    slug: "additional-nodal-nomogram",
    name: "Breast Cancer Additional Nodal Metastasis Nomogram",
    description: "Collects pathology and sentinel node factors from the MSKCC nomogram for patients with positive sentinel nodes.",
    category: "oncology",
    alsoIn: ["surgery", "pathology", "obstetrics"],
    keywords: ["sentinel lymph node", "non-sentinel", "breast cancer", "axillary", "nomogram", "mskcc", "tumor size"],
    kind: "equation",
    fields: [
      pick("nuc", "Histologic type and nuclear grade", [
        ["Ductal grade I", 0],
        ["Ductal grade II", 1],
        ["Ductal grade III", 10],
        ["Lobular", 6],
      ]),
      yes("lvi", "Lymphovascular invasion"),
      yes("multi", "Multifocal tumour"),
      yes("er", "Oestrogen receptor positive"),
      num("numneg", "Negative sentinel lymph nodes", "none", 0, 14, { hint: "Count from 0 to 14" }),
      num("numpos", "Positive sentinel lymph nodes", "none", 0, 7, { hint: "Count from 0 to 7 (model applies when ≥1)" }),
      num("size", "Pathologic tumour diameter", "cm", 0, 9, { hint: "Measure from 0 to 9 cm" }),
      pick("meth", "Sentinel node detection method", [
        ["Immunohistochemistry (IHC)", 0],
        ["Serial H&E sections", 23],
        ["Routine H&E", 35],
        ["Frozen section", 81],
      ]),
    ],
    compute: ({ nuc, lvi, multi, er, numneg, numpos, size, meth }): Outcome => {
      const partialPoints = nuc + lvi * 22 + multi * 15 + er * 17 + meth;
      return {
        value: partialPoints,
        unit: "partial points",
        tone: "info",
        verdict: numpos === 0 ? "Applies only when at least one sentinel node is positive" : "Partial categorical score only; probability not computed",
        detail: "Published continuous-variable weights and the probability curve are unavailable here.",
        rows: [
          ["Positive sentinel nodes", `${numpos}`],
          ["Negative sentinel nodes", `${numneg}`],
          ["Tumour size", `${size} cm`],
          ["Predicted probability", "Not computed (coefficients unpublished)"],
        ],
      };
    },
    guide: {
      use: "Gather the eight clinicopathologic predictors for invasive breast cancer after a positive sentinel lymph node biopsy.",
      method: [
        "Sum the five confirmed categorical point weights: nuclear grade (0 to 10), LVI (22), multifocality (15), ER positivity (17) and detection method (0 to 81).",
        "Continuous weights for tumour size, positive sentinel nodes and negative sentinel nodes, plus the total-points-to-probability curve, are not published in open literature.",
      ],
      cautions: [
        "This tool does NOT compute the final predicted probability of additional nodal metastasis because the Van Zee (2003) intercept, continuous regression weights and probability curve could not be confirmed from open sources.",
        "Modern systemic therapy and updated pathology protocols have shifted baseline risks since the 2003 derivation cohort.",
        "External validations report moderate discrimination and variable calibration across institutions.",
      ],
    },
    references: [
      { text: "Van Zee KJ, Manasseh DM, Bevilacqua JL, et al. Ann Surg Oncol. 2003;10(10):1140-1151.", url: "https://pubmed.ncbi.nlm.nih.gov/14654469/" },
      { text: "Specht MC, Kattan MW, Gonen M, Fey J, Van Zee KJ. Ann Surg Oncol. 2005;12(8):654-659.", url: "https://pubmed.ncbi.nlm.nih.gov/16021535/" },
    ],
  },
  {
    slug: "carg-tt-score",
    name: "CARG-TT Chemotherapy Toxicity Score",
    description: "Predicts severe grade 3 to 5 chemotherapy toxicity risk in older adults with cancer before starting treatment.",
    category: "oncology",
    alsoIn: ["hematology", "pharmacology", "medicine"],
    keywords: ["carg", "carg-tt", "chemotherapy toxicity", "geriatric oncology", "older adults", "hemoglobin"],
    kind: "equation",
    fields: [
      pick("sex", "Biological sex", [
        ["Female", 0],
        ["Male", 1],
      ]),
      pick("age", "Patient age", [
        ["Under 72 years", 0],
        ["72 years or older", 2],
      ]),
      pick(
        "cancer",
        "Primary tumour site",
        [
          ["Other cancer site", 0],
          ["Gastrointestinal or genitourinary", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "dose",
        "Planned first-cycle chemotherapy dose",
        [
          ["Reduced upfront", 0],
          ["Standard dose", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "drugs",
        "Chemotherapy regimen complexity",
        [
          ["Single agent", 0],
          ["Multiple agents", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "hg",
        "Haemoglobin (female)",
        [
          ["10 g/dL or higher", 0],
          ["Below 10 g/dL", 3],
        ],
        { initial: 0, when: (v) => v.sex === 0 },
      ),
      pick(
        "hg2",
        "Haemoglobin (male)",
        [
          ["11 g/dL or higher", 0],
          ["Below 11 g/dL", 3],
        ],
        { initial: 0, when: (v) => v.sex === 1 },
      ),
      pick(
        "creatinine",
        "Creatinine clearance (Jelliffe)",
        [
          ["34 mL/min or higher", 0],
          ["Below 34 mL/min", 3],
        ],
        { initial: 0 },
      ),
      pick(
        "hearing",
        "Self-rated hearing",
        [
          ["Good or excellent", 0],
          ["Fair, poor or deaf", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "falls",
        "Falls during the last 6 months",
        [
          ["None", 0],
          ["One or more", 3],
        ],
        { initial: 0 },
      ),
      pick(
        "meds",
        "Assistance needed with medications",
        [
          ["Independent", 0],
          ["Needs help or unable", 1],
        ],
        { initial: 0 },
      ),
      pick(
        "walking",
        "Ability to walk one block",
        [
          ["Unrestricted", 0],
          ["Limited by health", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "social",
        "Social activities affected by health",
        [
          ["No reduction", 0],
          ["Reduced", 1],
        ],
        { initial: 0 },
      ),
    ],
    compute: (values) => banded(sum(values, CARG_SCORE_IDS), CARG_BANDS),
    guide: {
      use: "Apply before initiating chemotherapy in adults aged 65 years and older to estimate severe toxicity risk and plan supportive care.",
      method: [
        "Add points across the 11 clinical, laboratory and geriatric assessment items (biological sex only selects the haemoglobin cut-off).",
        "0 to 5 points: low risk (30%); 6 to 9 points: intermediate risk (52%); 10 or more points: high risk (83%).",
      ],
      cautions: [
        "Derived across mixed solid tumours and regimens; individual drug toxicity profiles still matter.",
        "Theoretical maximum is 23 points, though observed scores in the original study ranged from 0 to 19.",
        "Use CARG-BC rather than CARG-TT when evaluating early-stage breast cancer specifically.",
      ],
    },
    references: [
      { text: "Hurria A, Togawa K, Mohile SG, et al. J Clin Oncol. 2011;29(25):3457-3465." },
      { text: "Zhang J, Liao X, Feng J, Yin T, Liang Y. Oncol Lett. 2019;18(5):4947-4955.", url: "https://pubmed.ncbi.nlm.nih.gov/31612006/" },
    ],
  },
  {
    slug: "crash-score",
    name: "CRASH Chemotherapy Toxicity Score",
    description: "Stratifies older adults starting chemotherapy into haematologic, non-haematologic and combined severe toxicity risk tiers.",
    category: "oncology",
    alsoIn: ["hematology", "pharmacology", "medicine"],
    keywords: ["crash", "chemotherapy toxicity", "geriatric oncology", "chemotox", "max2", "hematologic"],
    kind: "equation",
    fields: [
      pick(
        "chemo",
        "Regimen myelotoxicity (Chemotox MAX2)",
        [
          ["Low (0 to 0.44)", 0],
          ["Medium (0.45 to 0.57)", 1],
          ["High (>0.57)", 2],
        ],
        {
          initial: 0,
          hint: "0: weekly docetaxel/paclitaxel, FOLFIRI, capecitabine 2 g/m²; 1: FOLFOX 85, CAPOX, carboplatin/paclitaxel q3w; 2: CHOP, FOLFIRINOX, AC, q3w docetaxel/cisplatin regimens",
        },
      ),
      heading("Haematologic risk factors"),
      pick(
        "dbp",
        "Diastolic blood pressure",
        [
          ["72 mmHg or lower", 0],
          ["Above 72 mmHg", 1],
        ],
        { initial: 0 },
      ),
      pick(
        "iadl",
        "Modified 9-item IADL score",
        [
          ["26 to 29", 0],
          ["10 to 25", 1],
        ],
        { initial: 0 },
      ),
      pick(
        "ldh",
        "Serum lactate dehydrogenase",
        [
          ["0 to 459 U/L", 0],
          ["Above 459 U/L", 2],
        ],
        { initial: 0 },
      ),
      heading("Non-haematologic risk factors"),
      pick(
        "ecog",
        "ECOG performance status",
        [
          ["0", 0],
          ["1 or 2", 1],
          ["3 or 4", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "mmhs",
        "Mini-Mental State Examination",
        [
          ["30", 0],
          ["Below 30", 2],
        ],
        { initial: 0 },
      ),
      pick(
        "mna",
        "Mini Nutritional Assessment",
        [
          ["28 to 30", 0],
          ["Below 28", 2],
        ],
        { initial: 0 },
      ),
    ],
    compute: ({ chemo, dbp, iadl, ldh, ecog, mmhs, mna }) => {
      const haem = chemo + dbp + iadl + ldh;
      const nonHaem = chemo + ecog + mmhs + mna;
      const combined = chemo + dbp + iadl + ldh + ecog + mmhs + mna;
      const haemOut = banded(haem, CRASH_HAEM_BANDS);
      const nonHaemOut = banded(nonHaem, CRASH_NONHAEM_BANDS);
      return banded(combined, CRASH_COMBINED_BANDS, {
        rows: [
          ["Haematologic score", `${haem} (${haemOut.verdict})`],
          ["Non-haematologic score", `${nonHaem} (${nonHaemOut.verdict})`],
        ],
      });
    },
    guide: {
      use: "Use in patients aged 70 years and older before starting chemotherapy to estimate grade 4 haematologic and grade 3 to 4 non-haematologic toxicity.",
      method: [
        "Haematologic score = Chemotox + diastolic BP + IADL + LDH (0 to 6; low 0 to 1, low-intermediate 2 to 3, intermediate-high 4 to 5, high 6).",
        "Non-haematologic score = Chemotox + ECOG + MMSE + MNA (0 to 8; low 0 to 2, low-intermediate 3 to 4, intermediate-high 5 to 6, high 7 to 8).",
        "Combined score sums all seven items with Chemotox counted once (low 0 to 3, low-intermediate 4 to 6, intermediate-high 7 to 9, high 10 to 12).",
      ],
      cautions: [
        "Uses the 9-item modified Lawton IADL scale (not the 8-item version) and the licensed MMSE.",
        "Individual haematologic and non-haematologic subscores often separate risk better than the combined total.",
        "A high score informs dose adjustments and monitoring rather than ruling out treatment automatically.",
      ],
    },
    references: [
      { text: "Extermann M, Boler I, Reich RR, et al. Cancer. 2012;118(13):3377-3386.", url: "https://pubmed.ncbi.nlm.nih.gov/22072065/" },
      { text: "Ortland I, Mendel Ott M, Kowar M, et al. J Geriatr Oncol. 2020;11(6):997-1005.", url: "https://pubmed.ncbi.nlm.nih.gov/31928942/" },
    ],
  },
  {
    slug: "ctcae-blood-lymphatic",
    name: "CTCAE v5.0: Blood and Lymphatic Disorders",
    description: "Assigns CTCAE v5.0 severity grades 1 to 5 for haematologic and lymphatic adverse events in cancer therapy.",
    category: "oncology",
    alsoIn: ["hematology", "pharmacology", "medicine"],
    keywords: ["ctcae", "adverse event", "anemia", "anaemia", "febrile neutropenia", "hemolysis", "haemolysis", "dic"],
    kind: "scale",
    fields: [
      pick("ae_blood", "CTCAE v5.0 adverse event term", [
        ["Anaemia", 1],
        ["Bone marrow hypocellularity", 2],
        ["Disseminated intravascular coagulation (DIC)", 3],
        ["Eosinophilia", 4],
        ["Febrile neutropenia", 5],
        ["Haemolysis", 6],
        ["Haemolytic uraemic syndrome", 7],
        ["Leukocytosis", 8],
        ["Lymph node pain", 9],
        ["Methaemoglobinaemia", 10],
        ["Thrombotic thrombocytopenic purpura (TTP)", 11],
        ["Other blood or lymphatic disorder", 12],
      ]),
      pick(
        "b1",
        "Anaemia findings",
        [
          ["Haemoglobin from 10.0 g/dL (100 g/L) to lower limit of normal", 1],
          ["Haemoglobin 8.0 to under 10.0 g/dL (80 to under 100 g/L)", 2],
          ["Haemoglobin under 8.0 g/dL (under 80 g/L); transfusion needed", 3],
          ["Life-threatening effects; urgent treatment needed", 4],
          ["Death", 5],
        ],
        { when: (v) => v.ae_blood === 1, hint: "Reduced blood haemoglobin; mmol/L thresholds are 6.2 and 4.9" },
      ),
      pick(
        "b2",
        "Bone marrow hypocellularity findings",
        [
          ["Mildly hypocellular or ≤25% drop from age norm", 1],
          ["Moderately hypocellular or >25% to <50% drop from age norm", 2],
          ["Severely hypocellular or >50% to ≤75% drop from age norm", 3],
          ["Aplastic marrow lasting over 2 weeks", 4],
          ["Death", 5],
        ],
        { when: (v) => v.ae_blood === 2, hint: "Impaired marrow production of haematopoietic cells" },
      ),
      pick(
        "b3",
        "DIC findings",
        [
          ["Laboratory evidence without bleeding", 2],
          ["Laboratory evidence with bleeding", 3],
          ["Life-threatening effects; urgent treatment needed", 4],
          ["Death", 5],
        ],
        { when: (v) => v.ae_blood === 3, hint: "Systemic clotting activation depleting platelets and clotting factors" },
      ),
      pick(
        "b4",
        "Eosinophilia findings",
        [
          ["Above upper limit of normal and above baseline", 1],
          ["Systemic steroids started", 3],
        ],
        { when: (v) => v.ae_blood === 4, hint: "Raised blood eosinophil count" },
      ),
      pick(
        "b5",
        "Febrile neutropenia findings",
        [
          ["Neutrophils under 1,000/mm³ with temperature >38.3 °C once or ≥38.0 °C for >1 hour", 3],
          ["Life-threatening effects; urgent treatment needed", 4],
          ["Death", 5],
        ],
        { when: (v) => v.ae_blood === 5 },
      ),
      pick(
        "b6",
        "Haemolysis findings",
        [
          ["Laboratory evidence only (DAT, schistocytes, low haptoglobin)", 1],
          ["Haemolysis evidence with ≥2 g/dL haemoglobin drop", 2],
          ["Transfusion or medical therapy (such as steroids) needed", 3],
          ["Life-threatening effects; urgent treatment needed", 4],
          ["Death", 5],
        ],
        { when: (v) => v.ae_blood === 6, hint: "Widespread red cell membrane destruction" },
      ),
      pick(
        "b7",
        "Haemolytic uraemic syndrome findings",
        [
          ["Laboratory findings with clinical effects (renal impairment, petechiae)", 3],
          ["Life-threatening effects (CNS bleed, thrombosis or renal failure)", 4],
          ["Death", 5],
        ],
        { when: (v) => v.ae_blood === 7, hint: "Thrombotic microangiopathy with renal failure, haemolytic anaemia and low platelets" },
      ),
      pick(
        "b8",
        "Leukocytosis findings",
        [
          ["White cell count >100,000/mm³", 3],
          ["Clinical leukostasis; urgent treatment needed", 4],
          ["Death", 5],
        ],
        { when: (v) => v.ae_blood === 8, hint: "Markedly elevated blood white cell count" },
      ),
      pick(
        "b9",
        "Lymph node pain findings",
        [
          ["Mild pain", 1],
          ["Moderate pain limiting instrumental daily activities", 2],
          ["Severe pain limiting self-care daily activities", 3],
        ],
        { when: (v) => v.ae_blood === 9, hint: "Discomfort localised to a lymph node" },
      ),
      pick(
        "b10",
        "Methaemoglobinaemia findings",
        [
          ["Above upper limit of normal", 2],
          ["Urgent intervention required", 3],
          ["Life-threatening effects", 4],
          ["Death", 5],
        ],
        { when: (v) => v.ae_blood === 10, hint: "Increased blood methaemoglobin level" },
      ),
      pick(
        "b11",
        "TTP findings",
        [
          ["Laboratory findings with clinical effects (renal impairment, petechiae)", 3],
          ["Life-threatening effects (CNS bleed, thrombosis or renal failure)", 4],
          ["Death", 5],
        ],
        { when: (v) => v.ae_blood === 11, hint: "Microangiopathic haemolytic anaemia, low platelets, fever, renal and neurological signs" },
      ),
      pick(
        "b12",
        "General blood or lymphatic disorder findings",
        [
          ["Asymptomatic or mild; observation only", 1],
          ["Moderate; local or non-invasive care, limits instrumental ADLs", 2],
          ["Severe; hospitalisation indicated, limits self-care ADLs", 3],
          ["Life-threatening effects; urgent treatment needed", 4],
          ["Death", 5],
        ],
        { when: (v) => v.ae_blood === 12, hint: "Used when no specific CTCAE term applies" },
      ),
    ],
    compute: (values) => {
      const key = CTCAE_FIELD_KEYS[values.ae_blood - 1];
      const grade = values[key];
      const meta = CTCAE_GRADES[grade];
      return { value: `Grade ${grade}`, ...meta };
    },
    guide: {
      use: "Use during oncology care and clinical trials to document blood and lymphatic adverse event severity on a common 1 to 5 scale.",
      method: [
        "Choose the CTCAE v5.0 term and select the matching clinical or laboratory severity description.",
        "Grades run from 1 (mild) through 5 (death); terms omit grades marked not applicable in CTCAE v5.0.",
      ],
      cautions: [
        "Grading records temporal association with therapy and does not establish causation or prescribe treatment.",
        "Always check whether a newer CTCAE release has updated term definitions.",
      ],
    },
    references: [
      {
        text: "National Cancer Institute. CTCAE v5.0 Quick Reference. US Department of Health and Human Services; 2017.",
        url: "https://ctep.cancer.gov/protocoldevelopment/electronic_applications/docs/CTCAE_v5_Quick_Reference_8.5x11.pdf",
      },
    ],
  },
  {
    slug: "dipss-myelofibrosis",
    name: "DIPSS and DIPSS Plus for Myelofibrosis",
    description: "Predicts overall survival at any time during primary myelofibrosis using clinical features and optional cytogenetics.",
    category: "hematology",
    alsoIn: ["oncology", "pathology", "medicine"],
    keywords: ["dipss", "dipss plus", "myelofibrosis", "pmf", "karyotype", "prognosis"],
    kind: "equation",
    fields: [
      yes("q1", "Age over 65 years"),
      yes("q2", "White cell count above 25,000/µL"),
      yes("q3", "Haemoglobin below 10 g/dL", 2),
      yes("q4", "Peripheral blood blasts 1% or more"),
      yes("q5", "Constitutional symptoms present"),
      yes("q6", "Karyotype information available", 1, {
        hint: "Enable to include cytogenetics, platelets and transfusion status for DIPSS Plus",
      }),
      yes("q7", "Unfavourable karyotype", 1, {
        when: (v) => v.q6 === 1,
        hint: "Complex karyotype, or 1 to 2 abnormalities involving inv(3), 5/5q-, 7/7q-, +8, 11q23, 12p- or i(17q)",
      }),
      yes("q8", "Platelets below 100,000/µL", 1, { when: (v) => v.q6 === 1 }),
      yes("q9", "Red cell transfusion dependent", 1, { when: (v) => v.q6 === 1 }),
    ],
    compute: ({ q1, q2, q3, q4, q5, q6, q7, q8, q9 }) => {
      const dipss = q1 + q2 + q3 + q4 + q5;
      const dipssOut = banded(dipss, DIPSS_BANDS, { unit: "points (DIPSS)" });
      if (q6 === 0) return dipssOut;

      const dipssTierPoints = dipss === 0 ? 0 : dipss <= 2 ? 1 : dipss <= 4 ? 2 : 3;
      const dipssPlus = dipssTierPoints + (q7 ?? 0) + (q8 ?? 0) + (q9 ?? 0);
      return banded(dipssPlus, DIPSS_PLUS_BANDS, {
        unit: "points (DIPSS Plus)",
        rows: [["DIPSS score", `${dipss} (${dipssOut.verdict.replace(" (DIPSS)", "")})`]],
      });
    },
    guide: {
      use: "Use at diagnosis or follow-up in primary myelofibrosis to reassess survival prognosis and consider transplant referral.",
      method: [
        "DIPSS adds 1 point each for age >65, WBC >25,000/µL, blasts ≥1% and constitutional symptoms, plus 2 points for haemoglobin <10 g/dL (0 low, 1 to 2 int-1, 3 to 4 int-2, 5 to 6 high).",
        "DIPSS Plus converts the DIPSS tier to 0 to 3 points and adds 1 point each for unfavourable karyotype, platelets <100,000/µL and red cell transfusion dependence (0 low, 1 int-1, 2 to 3 int-2, 4 to 6 high).",
      ],
      cautions: [
        "Neither model includes somatic driver or high-molecular-risk mutations; use MIPSS70 or GIPSS when genomic data are available.",
        "Survival figures are prognostic estimates from historical cohorts, not treatment prescriptions.",
      ],
    },
    references: [
      { text: "Passamonti F, Cervantes F, Vannucchi AM, et al. Blood. 2010;115(9):1703-1708." },
      { text: "Gangat N, Caramazza D, Vaidya R, et al. J Clin Oncol. 2011;29(4):392-397.", url: "https://pubmed.ncbi.nlm.nih.gov/21149668/" },
      { text: "Rumi E, Cazzola M. Blood. 2017;129(6):680-692." },
    ],
  },
];

export default calcs;
