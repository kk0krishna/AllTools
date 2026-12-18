/** Oncology and haematology scores, part 1 of 3. */
import { heading, pick, yes } from "../kit";
import type { Calc, Outcome } from "../types";

const SMOLDERING_GROUPS: readonly Outcome[] = [
  {
    value: "High risk",
    tone: "alarm",
    verdict: "High risk of progression: marrow plasma cells 10% or more and M protein 3 g/dL or more",
    detail: "Progression to active myeloma or amyloidosis: 69% at 5 years, 77% at 10 years, 87% at 15 years. Median time to progression 27 months.",
  },
  {
    value: "Intermediate risk",
    tone: "elevated",
    verdict: "Intermediate risk of progression: marrow plasma cells 10% or more, M protein under 3 g/dL",
    detail: "Progression: 43% at 5 years, 64% at 10 years, 70% at 15 years. Median time to progression 93 months.",
  },
  {
    value: "Low risk",
    tone: "caution",
    verdict: "Lower risk of progression: marrow plasma cells under 10%, M protein 3 g/dL or more",
    detail: "Progression: 15% at 5 years, 33% at 10 years, 39% at 15 years. Median time to progression 228 months.",
  },
];

const FUHRMAN_GRADES: readonly Outcome[] = [
  { value: "Grade 1", tone: "ok", verdict: "Grade 1: small, round nuclei with no visible nucleoli" },
  { value: "Grade 2", tone: "caution", verdict: "Grade 2: larger nuclei, nucleoli visible at x400" },
  { value: "Grade 3", tone: "elevated", verdict: "Grade 3: large, irregular nuclei, nucleoli prominent at x100" },
  { value: "Grade 4", tone: "alarm", verdict: "Grade 4: bizarre, often multilobed nuclei and/or spindle cells" },
];

const ECOG_GRADES: readonly (Outcome & { karnofsky: string })[] = [
  { value: "ECOG 0", tone: "ok", verdict: "Fully active, no restriction on usual activity", karnofsky: "90 to 100" },
  { value: "ECOG 1", tone: "ok", verdict: "Limited in strenuous activity, can walk and do light or sedentary work", karnofsky: "70 to 80" },
  { value: "ECOG 2", tone: "caution", verdict: "Walks and looks after self but cannot work, up and about over half of waking hours", karnofsky: "50 to 60" },
  { value: "ECOG 3", tone: "elevated", verdict: "Limited self-care, in bed or chair for half or more of waking hours", karnofsky: "30 to 40" },
  { value: "ECOG 4", tone: "alarm", verdict: "Completely disabled, no self-care, confined to bed or chair", karnofsky: "10 to 20" },
  { value: "ECOG 5", tone: "alarm", verdict: "Dead", karnofsky: "0" },
];

const DAMICO_GROUPS: readonly Outcome[] = [
  { value: "Low risk", tone: "ok", verdict: "Low risk: PSA under 10, Gleason 6 or less, stage T1 to T2a" },
  { value: "Intermediate risk", tone: "caution", verdict: "Intermediate risk: at least one of PSA 10 to 20, Gleason 7, stage T2b, and no high-risk factor" },
  { value: "High risk", tone: "alarm", verdict: "High risk: PSA over 20, Gleason 8 or more, or stage T2c or higher" },
];

const calcs: Calc[] = [
  {
    slug: "smoldering-myeloma-risk",
    name: "Smoldering (Asymptomatic) Myeloma Progression Risk",
    description: "Sorts smouldering myeloma into low, intermediate or high risk of turning into active myeloma, using marrow plasma cells and M protein.",
    category: "oncology",
    alsoIn: ["hematology", "pathology", "medicine"],
    keywords: ["smoldering myeloma", "smouldering myeloma", "asymptomatic myeloma", "plasma cell", "m protein", "progression"],
    kind: "criteria",
    fields: [
      pick("bmp", "Plasma cells in bone marrow", [["10% or more", 0], ["Under 10%", 1]], { hint: "Average of aspirate and core biopsy" }),
      pick("smp", "Serum monoclonal protein", [["3 g/dL or more", 0], ["Under 3 g/dL", 1]], { hint: "From serum protein electrophoresis" }),
    ],
    compute: ({ bmp, smp }) => {
      if (bmp === 1 && smp === 1) {
        return { value: "Not smoldering", tone: "info", verdict: "Does not fit smoldering myeloma", detail: "The definition needs marrow plasma cells of 10% or more, or M protein of 3 g/dL or more, with no organ damage. Review the diagnosis." };
      }
      return SMOLDERING_GROUPS[bmp === 0 ? smp : 2];
    },
    guide: {
      use: "Use it for a patient with newly diagnosed smouldering myeloma and no sign of organ damage, to judge how soon active disease is likely.",
      method: ["Marrow plasma cells 10% or more and M protein 3 g/dL or more: high risk.", "Marrow plasma cells 10% or more and M protein under 3 g/dL: intermediate risk.", "Marrow plasma cells under 10% and M protein 3 g/dL or more: low risk."],
      cautions: [
        "Built from a single-centre cohort. Newer models add free light chains, cytogenetics and other markers.",
        "Patients with myeloma-defining events or biomarkers of malignancy are now treated as active myeloma, so some patients in the original cohort would be classed differently today.",
        "Percentages are from the original cohort and describe groups, not an individual.",
      ],
    },
    references: [
      { text: "Kyle RA, Remstein ED, Therneau TM, et al. N Engl J Med. 2007;356(25):2582-2590.", url: "https://pubmed.ncbi.nlm.nih.gov/17582068/" },
    ],
  },
  {
    slug: "binet-staging-cll",
    name: "Binet Staging for Chronic Lymphocytic Leukaemia (CLL)",
    description: "Stages CLL as A, B or C from the number of involved lymphoid areas, anaemia and low platelets.",
    category: "hematology",
    alsoIn: ["oncology", "pathology", "medicine"],
    keywords: ["binet", "cll", "chronic lymphocytic leukemia", "leukaemia", "staging", "rai"],
    kind: "criteria",
    fields: [
      pick("areas", "Lymphoid areas involved", [["Fewer than 3", 0], ["3 or more", 1]], { initial: 0, hint: "Five areas: neck, armpit and groin (each counts once, one side or both), spleen and liver" }),
      yes("anemia", "Anaemia", 1, { hint: "Haemoglobin under 10 g/dL" }),
      yes("thrombocytopenia", "Low platelets", 1, { hint: "Under 100,000 per mm³" }),
    ],
    compute: ({ areas, anemia, thrombocytopenia }) => {
      if (anemia === 1 || thrombocytopenia === 1) {
        return { value: "Stage C", tone: "alarm", verdict: "Binet stage C: high risk", detail: "Anaemia or low platelets, whatever the number of areas. Median survival about 2 to 4 years in the older series." };
      }
      return areas === 1
        ? { value: "Stage B", tone: "elevated", verdict: "Binet stage B: intermediate risk", detail: "Three or more areas, normal haemoglobin and platelets. Median survival about 7 years in the older series." }
        : { value: "Stage A", tone: "ok", verdict: "Binet stage A: low risk", detail: "Fewer than 3 areas, normal haemoglobin and platelets. Median survival about 12 years in the older series." };
    },
    guide: {
      use: "Use it at diagnosis of CLL to group patients by tumour burden and marrow failure.",
      method: ["Anaemia or low platelets: stage C.", "Otherwise 3 or more areas: stage B.", "Otherwise fewer than 3 areas: stage A."],
      cautions: [
        "It ignores genetic and molecular markers (such as IGHV status, TP53 and del(17p)), which strongly affect prognosis and treatment choice.",
        "Survival figures are older and treatment has improved outcomes since.",
        "Anaemia or low platelets from other causes, such as autoimmune cytopenia, need separate thought.",
      ],
    },
    references: [{ text: "Binet JL, Auquier A, Dighiero G, et al. Cancer. 1981;48(1):198-206." }, { text: "Binet JL, Leporrier M, Dighiero G, et al. Cancer. 1977;40(2):855-864.", url: "https://pubmed.ncbi.nlm.nih.gov/890666/" }],
  },
  {
    slug: "cns-ipi",
    name: "CNS-IPI for CNS Relapse in DLBCL",
    description: "Scores the risk of central nervous system relapse in diffuse large B-cell lymphoma treated with R-CHOP, from six baseline factors.",
    category: "oncology",
    alsoIn: ["hematology", "pathology", "neurology"],
    keywords: ["cns-ipi", "dlbcl", "lymphoma", "cns relapse", "cns prophylaxis", "r-chop"],
    kind: "score",
    fields: [
      yes("age", "Older than 60 years"),
      yes("ldh", "LDH above normal", 1, { hint: "Use your own laboratory's upper limit" }),
      yes("ecog", "ECOG performance status above 1"),
      yes("ann", "Ann Arbor stage III or IV"),
      yes("eds", "More than one extranodal site", 1, { hint: "Such as marrow, CNS, liver or gut, lung" }),
      yes("kidney", "Kidney and/or adrenal involvement"),
    ],
    bands: [
      { upTo: 1, tone: "ok", verdict: "Low risk of CNS relapse", detail: "About 0.6% at 2 years." },
      { upTo: 3, tone: "caution", verdict: "Intermediate risk of CNS relapse", detail: "About 3.4% at 2 years." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk of CNS relapse", detail: "About 10.2% at 2 years. CNS-directed prophylaxis is often considered at this level, per local protocol." },
    ],
    guide: {
      use: "Use it at staging of diffuse large B-cell lymphoma to help decide who may need CNS-directed prophylaxis or CNS imaging.",
      method: ["Add 1 point for each of the six factors present.", "0 to 1 low, 2 to 3 intermediate, 4 to 6 high."],
      cautions: [
        "It misses some high-risk sites, such as testis, breast, skin and uterus, and some double-hit lymphomas.",
        "Built in patients aged 18 to 80 treated with R-CHOP or similar.",
        "Prophylaxis choices follow local protocols and weigh toxicity.",
      ],
    },
    references: [{ text: "Schmitz N, Zeynalova S, Nickelsen M, et al. J Clin Oncol. 2016;34(26):3150-3156.", url: "https://pubmed.ncbi.nlm.nih.gov/27382100/" }],
  },
  {
    slug: "damico-risk-groups",
    name: "D'Amico Risk Groups for Prostate Cancer",
    description: "Places localised prostate cancer in a low, intermediate or high risk group from PSA, Gleason score and clinical stage.",
    category: "oncology",
    alsoIn: ["pathology", "surgery", "radiology"],
    keywords: ["d'amico", "damico", "prostate cancer", "psa", "gleason", "risk group", "localised"],
    kind: "criteria",
    fields: [
      pick("psa", "PSA", [["Under 10 ng/mL", 1], ["10 to 20 ng/mL", 2], ["Over 20 ng/mL", 3]]),
      pick("gleason", "Gleason score", [["6 or less", 1], ["7", 2], ["8 or more", 3]]),
      pick("stage", "Clinical T stage", [["T1 to T2a", 1], ["T2b", 2], ["T2c or higher", 3]]),
    ],
    compute: ({ psa, gleason, stage }) => DAMICO_GROUPS[Math.max(psa, gleason, stage) - 1],
    guide: {
      use: "Use it to sort men with clinically localised prostate cancer by risk of biochemical failure after local treatment.",
      method: ["Take the highest group among the three factors.", "High: PSA over 20, Gleason 8 or more or stage T2c or higher.", "Intermediate: PSA 10 to 20, Gleason 7 or stage T2b, with no high factor.", "Low: all three in the lowest group."],
      cautions: [
        "Published versions differ on whether a PSA of exactly 10 is low or intermediate. Here 10 counts as intermediate.",
        "Several risk factors together may be worse than the group suggests.",
        "Newer systems use grade groups, biopsy core counts and molecular tests.",
      ],
    },
    references: [{ text: "D'Amico AV, Whittington R, Malkowicz SB, et al. JAMA. 1998;280(11):969-974.", url: "https://doi.org/10.1001/jama.280.11.969" }],
  },
  {
    slug: "ecog-performance-status",
    name: "ECOG Performance Status",
    description: "Grades how well a patient with cancer can look after themselves and stay active, from 0 (fully active) to 5 (dead).",
    category: "oncology",
    alsoIn: ["medicine", "community-medicine"],
    keywords: ["ecog", "zubrod", "performance status", "karnofsky", "functional status", "who performance"],
    kind: "scale",
    fields: [
      pick("zubrod", "Which best describes the patient", [
        ["No symptoms, fully active", 0],
        ["Symptoms, but walking about freely", 1],
        ["Symptoms, in bed less than half the day", 2],
        ["Symptoms, in bed more than half the day but not bedbound", 3],
        ["Bedbound", 4],
        ["Dead", 5],
      ]),
    ],
    compute: ({ zubrod }) => {
      const { karnofsky, ...grade } = ECOG_GRADES[zubrod];
      return { ...grade, rows: [["Rough Karnofsky equivalent", karnofsky]] };
    },
    guide: {
      use: "Use it to record fitness for cancer treatment and for trial eligibility. It is simpler than the Karnofsky scale.",
      method: ["Choose the one description that fits best.", "Grades 0 and 1 usually tolerate full-dose treatment. Grade 3 or 4 rarely benefits from chemotherapy."],
      cautions: [
        "Raters often disagree by a grade, especially between 1 and 2.",
        "The Karnofsky equivalents are approximate.",
        "No validated treatment algorithm depends on this score alone.",
      ],
    },
    references: [{ text: "Oken MM, Creech RH, Tormey DC, et al. Am J Clin Oncol. 1982;5(6):649-655.", url: "https://pubmed.ncbi.nlm.nih.gov/7165009/" }],
  },
  {
    slug: "fong-clinical-risk-score",
    name: "Fong Clinical Risk Score for Colorectal Liver Metastases",
    description: "Scores recurrence and survival risk after liver resection for colorectal cancer metastases, from five preoperative factors.",
    category: "oncology",
    alsoIn: ["surgery", "gastroenterology"],
    keywords: ["fong", "colorectal cancer", "liver metastases", "hepatic resection", "recurrence", "clinical risk score"],
    kind: "score",
    fields: [
      yes("nodes", "Node-positive primary tumour"),
      yes("interval", "Under 12 months from primary to liver metastasis", 1, { hint: "Disease-free interval from diagnosis of the primary" }),
      yes("tumor", "More than one liver tumour"),
      yes("cea", "CEA above 200 ng/mL before surgery"),
      yes("size", "Largest tumour over 5 cm"),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Lowest risk group", detail: "Survival at 1, 2, 3, 4 and 5 years: 93%, 79%, 72%, 60%, 60%." },
      { upTo: 1, tone: "ok", verdict: "Low risk", detail: "Survival at 1, 2, 3, 4 and 5 years: 91%, 76%, 66%, 54%, 44%." },
      { upTo: 2, tone: "caution", verdict: "Moderate risk", detail: "Survival at 1, 2, 3, 4 and 5 years: 89%, 73%, 60%, 51%, 40%." },
      { upTo: 3, tone: "elevated", verdict: "Higher risk", detail: "Survival at 1, 2, 3, 4 and 5 years: 86%, 67%, 42%, 25%, 20%." },
      { upTo: 4, tone: "elevated", verdict: "High risk", detail: "Survival at 1, 2, 3, 4 and 5 years: 70%, 45%, 38%, 29%, 25%." },
      { upTo: Infinity, tone: "alarm", verdict: "Highest risk", detail: "Survival at 1, 2, 3, 4 and 5 years: 71%, 45%, 27%, 14%, 14%." },
    ],
    guide: {
      use: "Use it for patients with colorectal liver metastases and no known extrahepatic disease, to inform timing and use of added chemotherapy.",
      method: ["Add 1 point for each factor present, 0 to 5."],
      cautions: [
        "It guides timing and adjuvant planning. It does not decide whether surgery is possible, and even high scores gain from resection.",
        "It dates from 1999. Modern chemotherapy and surgery for several metastases have changed outcomes.",
        "Margin status is not included because it is known only after surgery.",
      ],
    },
    references: [{ text: "Fong Y, Fortner J, Sun RL, Brennan MF, Blumgart LH. Ann Surg. 1999;230(3):309-321.", url: "https://pubmed.ncbi.nlm.nih.gov/10493478/" }],
  },
  {
    slug: "fuhrman-nuclear-grade",
    name: "Fuhrman Nuclear Grade for Renal Cell Carcinoma",
    description: "Gives the Fuhrman nuclear grade, 1 to 4, of a renal cell carcinoma from nuclear size, shape and nucleoli.",
    category: "pathology",
    alsoIn: ["oncology", "nephrology", "anatomy"],
    keywords: ["fuhrman", "nuclear grade", "renal cell carcinoma", "clear cell", "kidney cancer", "grading"],
    kind: "scale",
    fields: [
      pick("dia", "Nuclear size", [["Small, about 10 µm", 1], ["Larger, about 15 µm", 2], ["Larger still, about 20 µm", 3]]),
      pick("shape", "Nuclear shape", [["Round and even", 1], ["Some outline irregularity", 2], ["Clearly irregular outline", 3]]),
      pick("nucleoli", "Nucleoli", [["None, or hard to see", 1], ["Visible at x400", 2], ["Prominent at x100", 3]]),
      yes("biz", "Bizarre, often multilobed nuclei and/or spindle cells", 1, { hint: "Present in at least part of the tumour" }),
    ],
    compute: ({ dia, shape, nucleoli, biz }) => FUHRMAN_GRADES[biz === 1 ? 3 : Math.max(dia, shape, nucleoli) - 1],
    guide: {
      use: "Use it when reporting a clear cell renal carcinoma to describe how abnormal the nuclei look.",
      method: ["Bizarre nuclei or spindle cells give grade 4.", "Otherwise the grade is the highest of the size, shape and nucleoli scores."],
      cautions: [
        "Raters often disagree. Nucleolar prominence is the most reproducible feature, and the ISUP grade based on it is now preferred.",
        "Data mostly predate targeted treatment, though a higher grade has consistently meant a worse outlook.",
        "Taking the highest feature is the usual convention, not a rule laid down in the original paper.",
      ],
    },
    references: [
      { text: "Fuhrman SA, Lasky LC, Limas C. Am J Surg Pathol. 1982;6(7):655-663.", url: "https://pubmed.ncbi.nlm.nih.gov/7180965/" },
      { text: "Ficarra V, Martignoni G, Maffei N, et al. Cancer. 2005;103(1):68-75.", url: "https://pubmed.ncbi.nlm.nih.gov/15573369/" },
    ],
  },
  {
    slug: "glasgow-prognostic-score",
    name: "Glasgow Prognostic Score (GPS) in Cancer",
    description: "Scores the inflammation-based outlook in cancer from C-reactive protein and albumin, 0 to 2 points.",
    category: "oncology",
    alsoIn: ["biochemistry", "gastroenterology", "medicine"],
    keywords: ["glasgow prognostic score", "gps", "crp", "albumin", "systemic inflammation", "cancer survival"],
    kind: "scale",
    fields: [
      pick("crp", "C-reactive protein", [["10 mg/L or less", 1], ["Above 10 mg/L", 2]]),
      pick("alb", "Albumin", [["Below 35 g/L (3.5 g/dL)", 1], ["35 g/L (3.5 g/dL) or above", 2]]),
    ],
    compute: ({ crp, alb }) => {
      const score = (crp === 2 ? 1 : 0) + (alb === 1 ? 1 : 0);
      if (score === 0) return { value: 0, unit: "points", tone: "ok", verdict: "GPS 0: neither marker abnormal", detail: "Best outlook of the three groups." };
      if (score === 1) return { value: 1, unit: "points", tone: "caution", verdict: "GPS 1: one marker abnormal", detail: "Intermediate outlook. Survival worsens step by step with each point." };
      return { value: 2, unit: "points", tone: "alarm", verdict: "GPS 2: both CRP raised and albumin low", detail: "Poorest outlook of the three groups." };
    },
    guide: {
      use: "Use it in a patient with known cancer as a quick marker of systemic inflammation that tracks survival across many tumour types.",
      method: ["CRP above 10 mg/L adds 1 point.", "Albumin below 35 g/L adds 1 point."],
      cautions: [
        "The modified score (CRP above 10 with albumin below 35 scoring 2, CRP above 10 alone 1, CRP 10 or below 0 whatever the albumin) is generally preferred.",
        "Infection, surgery or other inflammation can raise CRP for reasons unrelated to the cancer.",
        "Survival figures vary widely with tumour type and stage, so none are given here.",
      ],
    },
    references: [
      { text: "Forrest LM, McMillan DC, McArdle CS, Angerson WJ, Dunlop DJ. Br J Cancer. 2003;89(6):1028-1030.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC2376960/" },
      { text: "Roxburgh CS, McMillan DC. Future Oncol. 2010;6(1):149-163.", url: "https://pubmed.ncbi.nlm.nih.gov/20021215/" },
    ],
  },
  {
    slug: "imdc-risk-model",
    name: "IMDC (Heng) Risk Model for Metastatic Renal Cell Carcinoma",
    description: "Groups patients with metastatic renal cell carcinoma as favourable, intermediate or poor risk, with median survival for each group.",
    category: "oncology",
    alsoIn: ["nephrology", "hematology", "pathology"],
    keywords: ["imdc", "heng criteria", "renal cell carcinoma", "metastatic rcc", "risk group", "kidney cancer"],
    kind: "score",
    fields: [
      yes("dx", "Under 1 year from diagnosis to systemic treatment", 1, { hint: "Counted against first-line treatment" }),
      yes("perf", "Karnofsky performance status below 80%"),
      yes("hgb", "Haemoglobin below the lower limit of normal"),
      yes("ca", "Corrected calcium above the upper limit of normal", 1, { hint: "Correct for low albumin first" }),
      yes("neut", "Neutrophils above the upper limit of normal"),
      yes("plt", "Platelets above the upper limit of normal"),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Favourable risk", detail: "Median overall survival about 43 months (43.2) in the validation cohort." },
      { upTo: 2, tone: "elevated", verdict: "Intermediate risk", detail: "Median overall survival about 22.5 months." },
      { upTo: Infinity, tone: "alarm", verdict: "Poor risk", detail: "Median overall survival about 7.8 months." },
    ],
    guide: {
      use: "Use it at the start of a line of systemic therapy for metastatic renal cell carcinoma. Risk group helps choose treatment.",
      method: ["Add 1 point for each factor present, 0 to 6.", "0 favourable, 1 to 2 intermediate, 3 or more poor."],
      cautions: [
        "Use the limits of normal of the laboratory that ran the tests.",
        "Survival figures come from the targeted-therapy era and may differ with newer immunotherapy combinations.",
        "All factors are measured at the start of the current line, except time from diagnosis, which is always measured to first-line treatment.",
      ],
    },
    references: [
      { text: "Heng DY, Xie W, Regan MM, et al. J Clin Oncol. 2009;27(34):5794-5799.", url: "https://pubmed.ncbi.nlm.nih.gov/19826129/" },
      { text: "Heng DY, Xie W, Regan MM, et al. Lancet Oncol. 2013;14(2):141-148.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4144042/" },
    ],
  },
  {
    slug: "i-see-eoe-severity",
    name: "I-SEE Severity Index for Eosinophilic Esophagitis",
    description: "Scores eosinophilic oesophagitis severity as inactive, mild, moderate or severe from symptoms, complications, endoscopy and biopsy.",
    category: "gastroenterology",
    alsoIn: ["pathology", "pediatrics", "medicine"],
    keywords: ["i-see", "eosinophilic esophagitis", "eosinophilic oesophagitis", "eoe", "severity index", "dysphagia"],
    kind: "score",
    fields: [
      heading("Symptoms and complications"),
      pick("symptoms", "Symptoms", [["None", 0], ["Weekly", 1], ["Daily", 2], ["Several times a day, or disrupting social life", 4]], { initial: 0 }),
      pick("food", "Food impaction", [["None", 0], ["Needed ER visit or endoscopy, age 18 or over", 2], ["Needed ER visit or endoscopy, under 18", 4]], { initial: 0 }),
      yes("hosp", "Admitted to hospital for EoE", 4),
      yes("perf", "Oesophageal perforation", 15),
      pick("mal", "Malnutrition", [["None", 0], ["BMI under 5th percentile or falling growth", 15]], { initial: 0 }),
      pick("inf", "Ongoing inflammation", [["None", 0], ["Needs elemental diet, systemic steroid or immune-modifying drug", 15]], { initial: 0, hint: "Immune-modifying drugs include biologics and azathioprine or 6-MP" }),
      heading("Inflammatory features at endoscopy and biopsy"),
      pick("edema", "Oedema, furrows or exudates", [["None", 0], ["Localised", 1], ["Diffuse", 2]], { initial: 0 }),
      pick("eos", "Peak eosinophil count", [["Under 15 per hpf", 0], ["15 to 60 per hpf", 1], ["Over 60 per hpf", 2]], { initial: 0 }),
      heading("Fibrostenotic features"),
      pick("rings", "Rings or strictures", [
        ["None", 0],
        ["Present, scope passes easily", 1],
        ["Present, needs dilation or scope fits snugly", 2],
        ["Scope cannot pass, repeated dilations in an adult, or any dilation in a child", 15],
      ], { initial: 0, hint: "A snug fit is seen at about 10 to 14 mm lumen" }),
      yes("bzh", "Basal zone hyperplasia or lamina propria fibrosis", 2, { hint: "If no lamina propria in the biopsy, dilated intercellular spaces or surface epithelial alteration counts" }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Inactive disease" },
      { upTo: 6, tone: "caution", verdict: "Mild disease" },
      { upTo: 14, tone: "elevated", verdict: "Moderate disease" },
      { upTo: Infinity, tone: "alarm", verdict: "Severe disease", detail: "Any single serious complication, such as perforation, malnutrition or a tight stricture, is enough on its own to reach this level." },
    ],
    guide: {
      use: "Use it at first and later visits in children and adults with eosinophilic oesophagitis to grade severity and follow response.",
      method: ["Add the points of the chosen answer in each question.", "Under 1 inactive, 1 to 6 mild, 7 to 14 moderate, 15 or more severe."],
      cautions: [
        "It is a recent index and still being validated.",
        "Needs the history, the latest endoscopy and the biopsy report.",
        "Eosinophil counts are banded, so record the peak count separately.",
      ],
    },
    references: [
      { text: "Dellon ES, Khoury P, Muir AB, et al. Gastroenterology. 2022;163(1):59-76.", url: "https://pubmed.ncbi.nlm.nih.gov/35606197/" },
      { text: "Cotton CC, Moist SE, McGee SJ, et al. Clin Gastroenterol Hepatol. 2023;21(10):2534-2542.", url: "https://pubmed.ncbi.nlm.nih.gov/37061110/" },
    ],
  },
];

export default calcs;
