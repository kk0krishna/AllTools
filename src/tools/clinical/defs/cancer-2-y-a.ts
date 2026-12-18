import { clamp, heading, num, pick, round, yes } from "../kit";
import type { Calc } from "../types";

const calcs: Calc[] = [
  {
    slug: "imwg-multiple-myeloma-criteria",
    name: "IMWG Multiple Myeloma Diagnostic Criteria",
    description: "Checks whether a patient meets International Myeloma Working Group criteria for active multiple myeloma.",
    category: "hematology",
    alsoIn: ["oncology", "pathology", "medicine", "nephrology"],
    keywords: [
      "multiple myeloma",
      "imwg",
      "crab",
      "slim-crab",
      "plasmacytoma",
      "hypercalcaemia",
      "hypercalcemia",
      "anaemia",
    ],
    kind: "criteria",
    fields: [
      heading("Core plasma cell finding (at least one required)"),
      yes("a", "Clonal bone marrow plasma cells 10% or more"),
      yes("b", "Biopsy-proven bone or extramedullary plasmacytoma"),
      heading("End-organ damage from the plasma cell clone (CRAB)"),
      yes("c1", "Hypercalcaemia", 1, {
        hint: "Serum calcium >0.25 mmol/L (>1 mg/dL) above upper normal limit, or >2.75 mmol/L (>11 mg/dL)",
      }),
      yes("c2", "Renal insufficiency", 1, {
        hint: "Creatinine clearance <40 mL/min or serum creatinine >177 µmol/L (>2 mg/dL)",
      }),
      yes("c3", "Anaemia", 1, {
        hint: "Haemoglobin >20 g/L (>2 g/dL) below lower normal limit, or <100 g/L (<10 g/dL)",
      }),
      yes("c4", "Bone lesions", 1, {
        hint: "One or more osteolytic lesions on skeletal radiography, CT, or PET-CT",
      }),
      heading("Biomarkers of malignancy (SLiM)"),
      yes("d1", "Clonal bone marrow plasma cells 60% or more"),
      yes("d2", "Involved-to-uninvolved serum free light chain ratio 100 or more", 1, {
        hint: "Provided the involved free light chain concentration is at least 100 mg/L",
      }),
      yes("d3", "More than one focal lesion on MRI", 1, {
        hint: "Each focal lesion must measure at least 5 mm",
      }),
    ],
    compute: ({ a, b, c1, c2, c3, c4, d1, d2, d3 }) => {
      const hasCore = a === 1 || b === 1;
      const crabCount = c1 + c2 + c3 + c4;
      const slimCount = d1 + d2 + d3;
      const hasMde = crabCount + slimCount > 0;
      const rows: [string, string][] = [
        ["Core plasma cell criterion", hasCore ? "Met" : "Not met"],
        ["Myeloma-defining events", `${crabCount} CRAB, ${slimCount} biomarker${slimCount === 1 ? "" : "s"}`],
      ];

      if (hasCore && hasMde) {
        return {
          value: "Criteria met",
          tone: "alarm",
          verdict: "Meets IMWG criteria for active multiple myeloma",
          detail: "Proceed with ISS or R-ISS staging, cytogenetics, and specialist myeloma management.",
          rows,
        };
      }
      if (hasCore) {
        return {
          value: "Criteria not met",
          tone: "caution",
          verdict: "Plasma cell criterion met without a myeloma-defining event",
          detail: "Consider smouldering multiple myeloma or solitary plasmacytoma depending on marrow percentage and imaging.",
          rows,
        };
      }
      if (hasMde) {
        return {
          value: "Criteria not met",
          tone: "caution",
          verdict: "Myeloma-defining event noted without clonal plasma cell confirmation",
          detail: "Requires at least 10% clonal marrow plasma cells or biopsy-proven plasmacytoma to diagnose myeloma.",
          rows,
        };
      }
      return {
        value: "Criteria not met",
        tone: "ok",
        verdict: "IMWG diagnostic criteria for multiple myeloma are not met",
        detail: "Consider monoclonal gammopathy of undetermined significance or other causes.",
        rows,
      };
    },
    guide: {
      use: "Use during work-up of a suspected plasma cell dyscrasia to separate active multiple myeloma needing therapy from smouldering myeloma or MGUS.",
      method: [
        "Confirm at least 10% clonal marrow plasma cells or a biopsy-proven plasmacytoma.",
        "Confirm at least one myeloma-defining event: a CRAB organ lesion attributable to the clone, or a SLiM biomarker.",
      ],
      cautions: [
        "Attribute CRAB abnormalities only to the plasma cell clone after excluding coexisting CKD, nutritional anaemia, or metabolic bone disease.",
        "The sFLC ratio criterion requires the involved free light chain to be at least 100 mg/L.",
      ],
    },
    references: [
      {
        text: "Rajkumar SV, Dimopoulos MA, Palumbo A, et al. Lancet Oncol. 2014;15(12):e538-e548.",
        url: "https://pubmed.ncbi.nlm.nih.gov/25439696/",
      },
    ],
  },
  {
    slug: "multiple-myeloma-iss",
    name: "Multiple Myeloma International Staging System (ISS)",
    description: "Assigns ISS Stage I, II, or III and median overall survival for newly diagnosed multiple myeloma.",
    category: "hematology",
    alsoIn: ["oncology", "medicine", "biochemistry"],
    keywords: ["iss", "multiple myeloma", "staging", "beta-2 microglobulin", "albumin", "prognosis"],
    kind: "criteria",
    fields: [
      pick("micro", "Serum β₂-microglobulin", [
        ["Below 3.5 mg/L", 1],
        ["3.5 to 5.4 mg/L", 2],
        ["5.5 mg/L or higher", 3],
      ]),
      pick("alb", "Serum albumin", [
        ["Below 3.5 g/dL", 1],
        ["3.5 g/dL or higher", 2],
      ]),
    ],
    compute: ({ micro, alb }) => {
      if (micro === 3) {
        return {
          value: "Stage III",
          tone: "alarm",
          verdict: "ISS Stage III (median overall survival 29 months)",
          detail: "Defined by serum β₂-microglobulin of 5.5 mg/L or higher regardless of albumin.",
        };
      }
      if (micro === 1 && alb === 2) {
        return {
          value: "Stage I",
          tone: "ok",
          verdict: "ISS Stage I (median overall survival 62 months)",
          detail: "Defined by serum β₂-microglobulin below 3.5 mg/L and serum albumin 3.5 g/dL or higher.",
        };
      }
      return {
        value: "Stage II",
        tone: "elevated",
        verdict: "ISS Stage II (median overall survival 44 months)",
        detail: "Includes patients who meet neither Stage I nor Stage III criteria.",
      };
    },
    guide: {
      use: "Use at initial diagnosis of symptomatic multiple myeloma for baseline risk stratification.",
      method: [
        "Stage I: β₂-microglobulin <3.5 mg/L and albumin ≥3.5 g/dL.",
        "Stage III: β₂-microglobulin ≥5.5 mg/L.",
        "Stage II: all other combinations.",
      ],
      cautions: [
        "Validated for newly diagnosed symptomatic myeloma only, not MGUS, smouldering myeloma, or relapse.",
        "Survival figures come from the 2005 cohort before modern agents; R-ISS adds cytogenetics and LDH for sharper stratification.",
      ],
    },
    references: [
      {
        text: "Greipp PR, San Miguel J, Durie BGM, et al. J Clin Oncol. 2005;23(15):3412-3420.",
        url: "https://pubmed.ncbi.nlm.nih.gov/15809451/",
      },
    ],
  },
  {
    slug: "imwg-myeloma-response-criteria",
    name: "IMWG Multiple Myeloma Response Criteria",
    description: "Categorises treatment response in multiple myeloma from complete response through progressive disease.",
    category: "hematology",
    alsoIn: ["oncology", "medicine"],
    keywords: ["multiple myeloma", "imwg", "response criteria", "scr", "vgpr", "progressive disease", "paraprotein"],
    kind: "criteria",
    fields: [
      heading("Complete response assessments"),
      yes("one", "Complete response criteria met", 1, {
        hint: "Negative serum and urine immunofixation, disappearance of soft tissue plasmacytomas, and <5% bone marrow plasma cells",
      }),
      yes("two", "Normal FLC ratio (0.26 to 1.65) and no clonal marrow cells", 1, {
        hint: "Absence of clonal cells by immunohistochemistry or immunofluorescence",
        when: (v) => v.one === 1,
      }),
      heading("Partial response assessments"),
      yes("three", "Very good partial response criteria met", 1, {
        hint: "M-protein seen only on immunofixation (not electrophoresis), or >=90% serum M-protein drop with urine M-protein <100 mg/24 h",
        when: (v) => v.one === 0,
      }),
      yes("four", "Partial response criteria met", 1, {
        hint: ">=50% serum M-protein drop and >=90% (or <200 mg/24 h) urine M-protein drop, plus >=50% shrinkage of soft tissue plasmacytomas; or >=50% FLC difference / marrow plasma cell drop if M-protein unmeasurable",
        when: (v) => v.one === 0,
      }),
      heading("Progressive disease indicators (select any present)"),
      yes("five", "Serum M-protein rise >=25% and >=0.5 g/dL from nadir", 1, { when: (v) => v.one === 0 }),
      yes("six", "Urine M-protein rise >=25% and >=200 mg/24 h from nadir", 1, { when: (v) => v.one === 0 }),
      yes("seven", "FLC difference rise >=25% and >100 mg/L (unmeasurable M-protein)", 1, { when: (v) => v.one === 0 }),
      yes("eight", "Bone marrow plasma cell rise >=25% and absolute >=10%", 1, { when: (v) => v.one === 0 }),
      yes("nine", "New bone or soft tissue lesions, or definite lesion growth", 1, {
        hint: "Definite growth is >=50% increase in size (and >=1 cm) of existing lesions",
      }),
      yes("ten", "Hypercalcaemia solely attributable to myeloma", 1, {
        hint: "Corrected serum calcium >11.5 mg/dL (>2.875 mmol/L) in 2006 criteria; >11 mg/dL (>2.75 mmol/L) in 2016 update",
      }),
    ],
    compute: ({ one, two, three, four, five, six, seven, eight, nine, ten }) => {
      // New lesions or myeloma hypercalcaemia mean relapse even when the M-protein is gone.
      if (nine + ten > 0) {
        return {
          value: "PD",
          tone: "alarm",
          verdict: one === 1 ? "Relapse from complete response" : "Progressive disease",
          detail: "New or growing lesions, or hypercalcaemia from myeloma, outweigh any M-protein response. Confirm and restage.",
        };
      }
      if (one === 1) {
        return two === 1
          ? {
              value: "sCR",
              tone: "ok",
              verdict: "Stringent complete response",
              detail: "Meets complete response plus normal serum FLC ratio and absence of clonal marrow plasma cells.",
            }
          : {
              value: "CR",
              tone: "ok",
              verdict: "Complete response",
              detail: "Negative serum and urine immunofixation, no soft tissue plasmacytomas, and <5% marrow plasma cells.",
            };
      }
      if (five + six + seven + eight + nine + ten > 0) {
        return {
          value: "PD",
          tone: "alarm",
          verdict: "Progressive disease",
          detail: "One or more IMWG progression criteria are met. Confirm on two consecutive assessments before changing therapy.",
        };
      }
      if (three === 1) {
        return {
          value: "VGPR",
          tone: "ok",
          verdict: "Very good partial response",
          detail: "Near-complete paraprotein clearance without meeting full complete response criteria.",
        };
      }
      if (four === 1) {
        return {
          value: "PR",
          tone: "caution",
          verdict: "Partial response",
          detail: "At least 50% reduction in measurable disease burden.",
        };
      }
      return {
        value: "SD",
        tone: "elevated",
        verdict: "Stable disease",
        detail: "Does not satisfy criteria for complete, very good partial, partial response, or progressive disease.",
      };
    },
    guide: {
      use: "Use during myeloma therapy to grade depth of response or identify disease progression in patients with measurable disease.",
      method: [
        "Measurable disease requires serum M-protein ≥1 g/dL, urine M-protein ≥200 mg/24 h, or involved sFLC ≥10 mg/dL with abnormal ratio.",
        "Assign sCR/CR if complete response criteria hold; otherwise assign PD if any progression sign holds, else VGPR, PR, or SD.",
      ],
      cautions: [
        "Patients lacking measurable disease can only be graded for stringent complete response or progression.",
        "Requires confirmation on two consecutive assessments (except marrow studies) before switching treatment.",
        "The 2016 IMWG update adds minimal residual disease (MRD) categories and lowers the hypercalcaemia threshold to >11 mg/dL.",
      ],
    },
    references: [
      {
        text: "Kumar S, Paiva B, Anderson KC, et al. Lancet Oncol. 2016;17(8):e328-e346.",
      },
      {
        text: "Kyle RA, Rajkumar SV. Leukemia. 2009;23(1):3-9.",
      },
      {
        text: "Jimenez-Ubieto A, Paiva B, Puig N, et al. Blood. 2021;138(19):1901-1905.",
        url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9642785/",
      },
    ],
  },
  {
    slug: "nccn-ipi-dlbcl",
    name: "NCCN International Prognostic Index (NCCN-IPI)",
    description: "Stratifies 5-year survival for newly diagnosed diffuse large B-cell lymphoma treated with rituximab.",
    category: "hematology",
    alsoIn: ["oncology", "pathology", "medicine"],
    keywords: ["nccn-ipi", "dlbcl", "diffuse large b-cell lymphoma", "rituximab", "prognosis", "ipi"],
    kind: "score",
    fields: [
      pick(
        "age",
        "Age",
        [
          ["40 years or younger", 0],
          ["41 to 60 years", 1],
          ["61 to 75 years", 2],
          ["Older than 75 years", 3],
        ],
        { initial: 0 },
      ),
      pick(
        "ldh",
        "LDH ratio (patient LDH divided by laboratory ULN)",
        [
          ["1.0 or less", 0],
          ["Above 1.0 to 3.0", 1],
          ["Above 3.0", 2],
        ],
        { initial: 0 },
      ),
      yes("ecog", "ECOG performance status 2 or higher"),
      yes("ann", "Ann Arbor stage III or IV"),
      yes("site", "Involvement of bone marrow, CNS, liver/GI tract, or lung"),
    ],
    bands: [
      {
        upTo: 1,
        tone: "ok",
        verdict: "Low risk",
        detail: "NCCN derivation cohort (Zhou 2014): 91% 5-year progression-free survival and 96% 5-year overall survival.",
      },
      {
        upTo: 3,
        tone: "caution",
        verdict: "Low-intermediate risk",
        detail: "NCCN derivation cohort (Zhou 2014): 74% 5-year progression-free survival and 82% 5-year overall survival.",
      },
      {
        upTo: 5,
        tone: "elevated",
        verdict: "High-intermediate risk",
        detail: "NCCN derivation cohort (Zhou 2014): 51% 5-year progression-free survival and 64% 5-year overall survival.",
      },
      {
        upTo: Infinity,
        tone: "alarm",
        verdict: "High risk",
        detail: "NCCN derivation cohort (Zhou 2014): 30% 5-year progression-free survival and 33% 5-year overall survival.",
      },
    ],
    guide: {
      use: "Use at diagnosis in adults with de novo diffuse large B-cell lymphoma planned for curative rituximab-based immunochemotherapy.",
      method: [
        "Score age (0 to 3), normalised LDH ratio (0 to 2), ECOG ≥2 (+1), Ann Arbor stage III or IV (+1), and involvement of bone marrow, CNS, liver/GI tract, or lung (+1).",
        "Total ranges from 0 to 8 points.",
      ],
      cautions: [
        "Unlike the original IPI, the extranodal point depends on involvement of those four specific high-risk sites rather than a count of >1 extranodal site.",
        "Applies to patients receiving curative-intent therapy, not palliative regimens.",
      ],
    },
    references: [
      {
        text: "Zhou Z, Sehn LH, Rademaker AW, et al. Blood. 2014;123(6):837-842.",
        url: "https://pubmed.ncbi.nlm.nih.gov/24264230/",
      },
      {
        text: "International Non-Hodgkin's Lymphoma Prognostic Factors Project. N Engl J Med. 1993;329(14):987-994.",
        url: "https://pubmed.ncbi.nlm.nih.gov/8141877/",
      },
    ],
  },
  {
    slug: "prevail-prostate-cancer-survival",
    name: "PREVAIL Prostate Cancer Survival Score",
    description: "Computes the PREVAIL prognostic nomogram score for chemotherapy-naive metastatic castration-resistant prostate cancer.",
    category: "oncology",
    alsoIn: ["medicine", "surgery"],
    keywords: ["prevail", "prostate cancer", "mcrpc", "enzalutamide", "nomogram", "survival"],
    kind: "equation",
    fields: [
      pick("treat", "Enzalutamide treatment planned", [
        ["Yes", 0],
        ["No", 1],
      ]),
      num("psa", "Current PSA", "ngPerMl", 0.1, 10000, { hint: "Minimum 0.1 ng/mL for logarithm" }),
      num("time", "Time since diagnosis", "months", 0, 360),
      num("alb", "Serum albumin", "albumin", 1, 6),
      num("hemo", "Haemoglobin", "haemoglobin", 4, 20),
      pick("nlr", "Neutrophil-to-lymphocyte ratio below 2.5", [
        ["Yes", 0],
        ["No", 1],
      ]),
      pick("ldh", "LDH below upper limit of normal", [
        ["Yes", 0],
        ["No", 1],
      ]),
      pick("pain", "Worst pain score 0 or 1 in past 24 hours (0 to 10 scale)", [
        ["Yes", 0],
        ["No", 1],
      ]),
      pick("bone", "Fewer than 10 bone metastases on bone scan", [
        ["Yes", 0],
        ["No", 1],
      ]),
      pick("alp", "Alkaline phosphatase below upper limit of normal", [
        ["Yes", 0],
        ["No", 1],
      ]),
      pick(
        "spread",
        "Visceral liver metastases",
        [
          ["No liver metastases", 0],
          ["Any liver metastases", 1],
        ],
        { initial: 0 },
      ),
    ],
    compute: ({ treat, psa, time, alb, hemo, nlr, ldh, pain, bone, alp, spread }) => {
      const safePsa = clamp(psa, 0.1, 10000);
      const score =
        treat * 18.1376 +
        (Math.log(safePsa) + 2.3026) * 9.52244917 +
        (275.9 - time) * 0.1543483 +
        (4.9 - alb) * 16.0447656796 +
        (16.8 - hemo) * 7.7519235 +
        nlr * 17.613 +
        ldh * 19.00635 +
        pain * 12.2248 +
        bone * 17.7533 +
        alp * 10.9685 +
        spread * 32.991;

      return {
        value: round(score, 1),
        unit: "points",
        tone: "info",
        verdict: "PREVAIL nomogram score calculated",
        detail: "Higher scores reflect greater mortality risk. Read 1-, 2-, 3-, and 5-year survival off the published Armstrong nomograms.",
        rows: [
          ["Low-risk tertile (Armstrong 2018)", "Median OS not reached; 42% 5-year OS"],
          ["Intermediate-risk tertile", "Median OS 34.2 months; 24% 5-year OS"],
          ["High-risk tertile", "Median OS 21.1 months; 5% 5-year OS"],
        ],
      };
    },
    guide: {
      use: "Use before starting first-line therapy in asymptomatic or mildly symptomatic chemotherapy-naive men with metastatic castration-resistant prostate cancer.",
      method: [
        "Total = 18.1376×treatment + 9.52244917×(ln(PSA)+2.3026) + 0.1543483×(275.9−months) + 16.0447656796×(4.9−albumin) + 7.7519235×(16.8−Hb) + 17.613×NLR + 19.00635×LDH + 12.2248×pain + 17.7533×bone + 10.9685×ALP + 32.991×liver.",
      ],
      cautions: [
        "Individual 1-, 2-, 3-, and 5-year survival percentages and exact point cut-offs for the risk tertiles are not computed here because the published papers only display them graphically in visual nomograms.",
        "Derived from the PREVAIL enzalutamide trial without external validation outside trial cohorts; not for prior chemotherapy or non-metastatic disease.",
      ],
    },
    references: [
      {
        text: "Armstrong AJ, Lin P, Higano CS, et al. Ann Oncol. 2018;29(11):2200-2207.",
        url: "https://pubmed.ncbi.nlm.nih.gov/30202945/",
      },
      {
        text: "Armstrong AJ, Lin P, Tombal B, et al. Eur Urol. 2020;78(3):347-357.",
        url: "https://pubmed.ncbi.nlm.nih.gov/32527692/",
      },
    ],
  },
  {
    slug: "prognostic-index-cancer",
    name: "Prognostic Index for Cancer Outcomes",
    description: "Scores systemic inflammation using CRP and white cell count to estimate prognosis in advanced cancer.",
    category: "oncology",
    alsoIn: ["hematology", "medicine", "pathology"],
    keywords: ["prognostic index", "crp", "wbc", "inflammation", "cancer prognosis", "nsclc"],
    kind: "score",
    fields: [
      pick("crp", "C-reactive protein (CRP)", [
        ["10 mg/L or less", 0],
        ["Above 10 mg/L", 1],
      ]),
      pick("wbc", "White blood cell count", [
        ["11 × 10⁹/L or less", 0],
        ["Above 11 × 10⁹/L", 1],
      ]),
    ],
    bands: [
      {
        upTo: 0,
        tone: "ok",
        verdict: "Score 0: favourable inflammatory profile",
        detail: "In advanced NSCLC (Kasymjanova 2010), median overall survival was 20.0 months.",
      },
      {
        upTo: 1,
        tone: "caution",
        verdict: "Score 1: intermediate inflammatory risk",
        detail: "In advanced NSCLC (Kasymjanova 2010), median overall survival was 10.4 months.",
      },
      {
        upTo: Infinity,
        tone: "alarm",
        verdict: "Score 2: poor inflammatory prognosis",
        detail: "In advanced NSCLC (Kasymjanova 2010), median overall survival was 7.9 months, with higher early progression.",
      },
    ],
    guide: {
      use: "Use before systemic therapy in known cancer to assess inflammatory burden alongside stage and performance status.",
      method: [
        "Add 1 point if CRP >10 mg/L and 1 point if WBC >11 × 10⁹/L (total 0 to 2).",
      ],
      cautions: [
        "Survival figures vary widely across tumour types and disease stages; those shown come from a stage IV NSCLC cohort.",
        "Acute infection or corticosteroid therapy can raise CRP or white cell count independently of tumour inflammation.",
      ],
    },
    references: [
      {
        text: "Kasymjanova G, MacDonald N, Agulnik JS, et al. Curr Oncol. 2010;17(4):52-58.",
        url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC2913830/",
      },
      {
        text: "Proctor MJ, Morrison DS, Talwar D, et al. Eur J Cancer. 2011;47(17):2633-2641.",
        url: "https://pubmed.ncbi.nlm.nih.gov/21724383/",
      },
    ],
  },
];

export default calcs;
