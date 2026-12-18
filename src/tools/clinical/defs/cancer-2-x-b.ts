import { num, pick, round, yes } from "../kit";
import type { Calc } from "../types";

const calcs: Calc[] = [
  {
    slug: "mipi-score",
    name: "Mantle Cell Lymphoma International Prognostic Index (MIPI)",
    description: "Calculates continuous MIPI and biological MIPIb scores to stratify overall survival in advanced mantle cell lymphoma.",
    category: "hematology",
    alsoIn: ["oncology", "pathology"],
    keywords: ["mipi", "mipib", "mantle cell lymphoma", "ki-67", "prognosis", "lymphoma"],
    kind: "equation",
    fields: [
      num("age", "Age", "years", 18, 110),
      pick("ecog", "ECOG performance status", [["0 to 1", 0], ["2 to 4", 1]]),
      num("ldh", "Serum LDH", "enzyme", 20, 20000),
      num("ulnldh", "Laboratory upper limit of normal for LDH", "enzyme", 50, 2000, {
        initial: 160,
        hint: "Enter your laboratory's upper reference limit",
      }),
      num("wbc", "White blood cell count", "cellsPerUl", 100, 1000000, {
        hint: "Formula expects cells/µL (switch units if entering ×10⁹/L)",
      }),
      num("index", "Ki-67 proliferation index", "percent", 0, 100, {
        optional: true,
        hint: "Optional; adds the biological MIPIb extension",
      }),
    ],
    compute: ({ age, ecog, ldh, ulnldh, wbc, index }) => {
      const mipi = 0.03535 * age + 0.6978 * ecog + 1.367 * Math.log10(ldh / ulnldh) + 0.9393 * Math.log10(wbc);
      if (index !== undefined) {
        const mipib = round(mipi + 0.02142 * index, 2);
        const rows: [string, string][] = [["Standard MIPI (without Ki-67)", `${round(mipi, 2)}`]];
        if (mipib < 5.7) {
          return { value: mipib, tone: "ok", verdict: "Low risk (MIPIb)", detail: "Median overall survival was not reached in the derivation cohort.", rows };
        }
        if (mipib < 6.5) {
          return { value: mipib, tone: "caution", verdict: "Intermediate risk (MIPIb)", detail: "Median overall survival 58 months in the derivation cohort.", rows };
        }
        return { value: mipib, tone: "alarm", verdict: "High risk (MIPIb)", detail: "Median overall survival 37 months in the derivation cohort.", rows };
      }
      const value = round(mipi, 2);
      if (value < 5.7) {
        return { value, tone: "ok", verdict: "Low risk (MIPI)", detail: "Median overall survival not reached (5-year overall survival 60%)." };
      }
      if (value < 6.2) {
        return { value, tone: "caution", verdict: "Intermediate risk (MIPI)", detail: "Median overall survival 51 months in the derivation cohort." };
      }
      return { value, tone: "alarm", verdict: "High risk (MIPI)", detail: "Median overall survival 29 months in the derivation cohort." };
    },
    guide: {
      use: "Use at initial evaluation of advanced-stage mantle cell lymphoma to estimate prognosis and guide discussion of treatment intensity.",
      method: [
        "Multiply age in years by 0.03535 and add 0.6978 when ECOG performance status is 2 to 4.",
        "Add 1.367 times the base-10 log of (LDH divided by laboratory ULN), plus 0.9393 times the base-10 log of WBC (cells/µL).",
        "If Ki-67 (%) is entered, MIPIb adds 0.02142 × Ki-67.",
      ],
      cautions: [
        "White blood cell count in the original Hoster equation is in cells/µL (10^-6/L); entering ×10⁹/L without conversion shifts scores down by about 2.8 points.",
        "Derived from clinical trials predating modern Bruton tyrosine kinase inhibitor regimens.",
      ],
    },
    references: [
      {
        text: "Hoster E, Dreyling M, Klapper W, et al. A new prognostic index (MIPI) for patients with advanced-stage mantle cell lymphoma. Blood. 2008;111(2):558-565.",
        url: "https://pubmed.ncbi.nlm.nih.gov/17962512/",
      },
      {
        text: "Hoster E, Klapper W, Hermine O, et al. Confirmation of the mantle-cell lymphoma International Prognostic Index in randomized trials of the European Mantle-Cell Lymphoma Network. J Clin Oncol. 2014;32(13):1338-1346.",
        url: "https://pubmed.ncbi.nlm.nih.gov/24687837/",
      },
    ],
  },
  {
    slug: "maps-mastocytosis-score",
    name: "Mayo Alliance Prognostic System (MAPS) for Mastocytosis",
    description: "Combines WHO subtype, clinical labs and high-risk mutations to predict overall survival in systemic mastocytosis.",
    category: "hematology",
    alsoIn: ["pathology", "dermatology", "medicine"],
    keywords: ["maps", "systemic mastocytosis", "asxl1", "runx1", "nras", "prognosis"],
    kind: "score",
    fields: [
      pick("q1", "Systemic mastocytosis (SM) subtype", [["Indolent or smouldering SM", 0], ["Advanced SM", 2]], {
        initial: 0,
        hint: "Advanced SM covers aggressive SM, SM with associated haematological neoplasm and mast cell leukaemia",
      }),
      pick("q2", "Age", [["60 years or younger", 0], ["Older than 60 years", 1]], { initial: 0 }),
      pick("q3", "Platelet count", [["150 ×10⁹/L or higher", 0], ["Below 150 ×10⁹/L", 1]], { initial: 0 }),
      pick("q4", "Serum alkaline phosphatase", [["Within reference range", 0], ["Above upper limit of normal", 1]], { initial: 0 }),
      yes("q5", "Adverse somatic mutation present (ASXL1, RUNX1 or NRAS)"),
    ],
    bands: [
      { upTo: 2, tone: "ok", verdict: "Low risk", detail: "Median overall survival 198 months in the hybrid MAPS cohort." },
      { upTo: 3, tone: "caution", verdict: "Intermediate-1 risk", detail: "Median overall survival 85 months in the hybrid MAPS cohort." },
      { upTo: 4, tone: "elevated", verdict: "Intermediate-2 risk", detail: "Median overall survival 36 months in the hybrid MAPS cohort." },
      { upTo: Infinity, tone: "alarm", verdict: "High risk", detail: "Median overall survival 12 months in the hybrid MAPS cohort." },
    ],
    guide: {
      use: "Use after WHO or ICC subtyping of adult systemic mastocytosis when molecular mutation testing is available.",
      method: [
        "Add 2 points for advanced SM and 1 point each for age over 60, platelets below 150 ×10⁹/L, elevated ALP, and ASXL1/RUNX1/NRAS mutations (maximum 6).",
      ],
      cautions: [
        "This is the hybrid clinical-molecular MAPS model; a clinical-only variant exists when next-generation sequencing is unavailable.",
        "Interpret alongside organ-damage findings and symptom burden rather than in isolation.",
      ],
    },
    references: [
      {
        text: "Pardanani A, Shah S, Mannelli F, et al. Mayo alliance prognostic system for mastocytosis: clinical and hybrid clinical-molecular models. Blood Adv. 2018;2(21):2964-2972.",
        url: "https://pubmed.ncbi.nlm.nih.gov/30413432/",
      },
      {
        text: "Mannelli F, Gesullo F, Rotunno G, et al. Validation of the Mayo alliance prognostic system for mastocytosis. Blood Cancer J. 2019;9(2):18.",
        url: "https://pubmed.ncbi.nlm.nih.gov/30741929/",
      },
    ],
  },
  {
    slug: "mskcc-motzer-rcc-score",
    name: "MSKCC (Motzer) Score for Metastatic Renal Cell Carcinoma",
    description: "Stratifies survival in metastatic renal cell carcinoma using five baseline clinical and laboratory risk factors.",
    category: "oncology",
    alsoIn: ["nephrology", "surgery", "medicine"],
    keywords: ["mskcc", "motzer", "renal cell carcinoma", "rcc", "kidney cancer", "prognosis"],
    kind: "score",
    fields: [
      yes("neph", "Interval from initial diagnosis to systemic therapy under 1 year", 1, {
        hint: "Always measured from original diagnosis to the start of first-line systemic treatment",
      }),
      yes("hb", "Haemoglobin below laboratory lower limit of normal", 1, {
        hint: "Typical reference ranges: roughly 13.5 to 17.5 g/dL in men, 12.0 to 15.5 g/dL in women",
      }),
      yes("ca", "Corrected serum calcium above 10 mg/dL (2.5 mmol/L)", 1, {
        hint: "Adjust measured calcium for low serum albumin before scoring",
      }),
      yes("ldh", "Serum LDH above 1.5 times upper limit of normal", 1, {
        hint: "Compare against your own laboratory's upper reference limit",
      }),
      yes("karnofsky", "Karnofsky performance status below 80%"),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Favourable (good) risk", detail: "Median overall survival 20 months in the 1999 cohort (30 months in the 2002 interferon-alfa series)." },
      { upTo: 2, tone: "caution", verdict: "Intermediate risk", detail: "Median overall survival 10 months in the 1999 cohort (14 months in the 2002 interferon-alfa series)." },
      { upTo: Infinity, tone: "alarm", verdict: "Poor (high) risk", detail: "Median overall survival 4 months in the 1999 cohort (5 months in the 2002 interferon-alfa series)." },
    ],
    guide: {
      use: "Use at initiation of systemic therapy for metastatic renal cell carcinoma to estimate prognosis or stratify trial eligibility.",
      method: [
        "Count 1 point for each of the five risk factors present at treatment start (total 0 to 5).",
        "All factors reflect baseline status at current therapy except diagnosis-to-treatment interval, which always references first-line therapy.",
      ],
      cautions: [
        "Developed in the cytokine era; survival with modern targeted therapy and immune checkpoint combinations is substantially longer.",
        "For current treatment selection in metastatic RCC, the IMDC (Heng) model is usually preferred.",
      ],
    },
    references: [
      {
        text: "Motzer RJ, Mazumdar M, Bacik J, Berg W, Amsterdam A, Ferrara J. Survival and prognostic stratification of 670 patients with advanced renal cell carcinoma. J Clin Oncol. 1999;17(8):2530-2540.",
        url: "https://pubmed.ncbi.nlm.nih.gov/10561319/",
      },
      {
        text: "Motzer RJ, Bacik J, Murphy BA, Russo P, Mazumdar M. Interferon-alfa as a comparative treatment for clinical trials of new therapies against advanced renal cell carcinoma. J Clin Oncol. 2002;20(1):289-296.",
        url: "https://pubmed.ncbi.nlm.nih.gov/11773181/",
      },
    ],
  },
  {
    slug: "menza-hiv-risk-score",
    name: "Menza Score for 4-Year HIV Risk",
    description: "Estimates 4-year HIV acquisition risk among men who have sex with men from STI, substance and partner history.",
    category: "community-medicine",
    alsoIn: ["microbiology", "medicine"],
    keywords: ["menza", "hiv risk", "prep", "msm", "sti", "prevention"],
    kind: "score",
    fields: [
      yes("q1", "Current or prior gonorrhoea, chlamydia or syphilis", 4, { initial: undefined }),
      yes("q2", "Methamphetamine or inhaled nitrite (poppers) use in past 6 months", 11, { initial: undefined }),
      yes("q3", "Condomless anal sex with HIV-positive or unknown-status partner in past year", 1, { initial: undefined }),
      yes("q4", "Ten or more male sexual partners in past year", 3, { initial: undefined }),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "Low 4-year HIV risk", detail: "Estimated 4-year incidence below 5%." },
      { upTo: 3, tone: "caution", verdict: "Moderate 4-year HIV risk", detail: "Estimated 4-year incidence 5% to 9%. Discuss prevention and PrEP eligibility (cutoff 1 or higher in validation studies)." },
      { upTo: 11, tone: "elevated", verdict: "High 4-year HIV risk", detail: "Estimated 4-year incidence 10% to 14%. Offer frequent HIV/STI testing and PrEP counselling." },
      { upTo: Infinity, tone: "alarm", verdict: "Very high 4-year HIV risk", detail: "Estimated 4-year incidence above 14%. Prioritise PrEP, regular STI screening and risk-reduction support." },
    ],
    guide: {
      use: "Use during sexual health history taking with men who have sex with men to support HIV prevention and PrEP discussions.",
      method: ["Sum the weighted points for each affirmative exposure (maximum 19)."],
      cautions: [
        "Derived from 1999 to 2003 cohort data, before widespread PrEP uptake and modern viral suppression.",
        "Validation studies show lower sensitivity in Black MSM, so a score of 0 must not exclude PrEP when clinical context warrants it.",
      ],
    },
    references: [
      {
        text: "Menza TW, Hughes JP, Celum CL, Golden MR. Prediction of HIV acquisition among men who have sex with men. Sex Transm Dis. 2009;36(9):547-555.",
        url: "https://pubmed.ncbi.nlm.nih.gov/19707108/",
      },
      {
        text: "Luo Q, Luo Y, Cui T, Li T. Performance of HIV infection prediction models in men who have sex with men: a systematic review and meta-analysis. Arch Sex Behav. 2023;52(5):2011-2023.",
        url: "https://pubmed.ncbi.nlm.nih.gov/36884160/",
      },
    ],
  },
  {
    slug: "modified-glasgow-prognostic-score",
    name: "Modified Glasgow Prognostic Score (mGPS)",
    description: "Classifies cancer-related systemic inflammation and nutritional risk from serum CRP and albumin.",
    category: "oncology",
    alsoIn: ["biochemistry", "medicine", "gastroenterology"],
    keywords: ["mgps", "glasgow prognostic score", "crp", "albumin", "cancer prognosis", "inflammation"],
    kind: "score",
    fields: [
      pick("crp", "Serum C-reactive protein (CRP)", [["10 mg/L or lower", 0], ["Above 10 mg/L", 1]]),
      pick(
        "alb",
        "Serum albumin",
        [["Below 3.5 g/dL (35 g/L)", 1], ["3.5 g/dL (35 g/L) or higher", 0]],
        { when: (v) => v.crp === 1 },
      ),
    ],
    bands: [
      { upTo: 0, tone: "ok", verdict: "mGPS 0: Low inflammatory risk", detail: "CRP is 10 mg/L or lower; low albumin alone does not raise the modified score above 0." },
      { upTo: 1, tone: "caution", verdict: "mGPS 1: Moderate inflammatory risk", detail: "CRP above 10 mg/L with albumin 3.5 g/dL or higher." },
      { upTo: Infinity, tone: "alarm", verdict: "mGPS 2: High inflammatory and nutritional risk", detail: "CRP above 10 mg/L combined with albumin below 3.5 g/dL." },
    ],
    guide: {
      use: "Use in patients with solid tumours to gauge systemic inflammation and prognosis alongside tumour staging.",
      method: [
        "CRP 10 mg/L or lower gives mGPS 0 regardless of albumin.",
        "CRP above 10 mg/L gives mGPS 1 if albumin is 3.5 g/dL or higher, and mGPS 2 if albumin is below 3.5 g/dL.",
      ],
      cautions: [
        "Absolute survival varies substantially across primary tumour sites, disease stage and treatment.",
        "Acute infection or non-cancer inflammatory illness can transiently elevate CRP and confound scoring.",
      ],
    },
    references: [
      {
        text: "Proctor MJ, Morrison DS, Talwar D, et al. An inflammation-based prognostic score (mGPS) predicts cancer survival independent of tumour site: a Glasgow Inflammation Outcome Study. Br J Cancer. 2011;104(4):726-734.",
        url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3049591/",
      },
      {
        text: "Nozoe T, Iguchi T, Egashira A, Adachi E, Matsukuma A, Ezaki T. Significance of modified Glasgow prognostic score as a useful indicator for prognosis of patients with gastric carcinoma. Am J Surg. 2011;201(2):186-191.",
        url: "https://pubmed.ncbi.nlm.nih.gov/20832047/",
      },
    ],
  },
];

export default calcs;
