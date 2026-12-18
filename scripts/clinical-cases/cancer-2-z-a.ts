import type { Cases } from "./types";

const cases: Cases = {
  "sins-score": {
    source: "spinal-instability-neoplastic-scale-sins-score",
    cases: [
      { given: {}, value: 0, verdict: "Stable" },
      { given: { q1: 3, q2: 3 }, value: 6, verdict: "Stable" },
      { given: { q1: 3, q2: 3, q3: 1 }, value: 7, verdict: "Indeterminate" },
      { given: { q1: 3, q2: 3, q3: 2, q4: 2, q5: 2 }, value: 12, verdict: "Indeterminate" },
      { given: { q1: 3, q2: 3, q3: 2, q4: 2, q5: 3 }, value: 13, verdict: "Unstable" },
    ],
  },
  "ssign-score": {
    source: "ssign-score-renal-cell-carcinoma-rcc",
    cases: [
      { given: { t: 0, n: 0, m: 0, tumor: 0, nuc: 0, nec: 0 }, value: 0, verdict: "Low risk" },
      { given: { t: 2, n: 0, m: 0, tumor: 0, nuc: 0, nec: 0 }, value: 2, verdict: "Low risk" },
      { given: { t: 1, n: 0, m: 0, tumor: 2, nuc: 0, nec: 0 }, value: 3, verdict: "Low-intermediate" },
      { given: { t: 2, n: 2, m: 0, tumor: 2, nuc: 0, nec: 0 }, value: 6, verdict: "Intermediate" },
      { given: { t: 2, n: 2, m: 0, tumor: 2, nuc: 1, nec: 0 }, value: 7, verdict: "High risk" },
      { given: { t: 4, n: 2, m: 4, tumor: 0, nuc: 0, nec: 0 }, value: 10, verdict: "Very high risk" },
    ],
  },
  "swede-score": {
    source: "swede-score",
    cases: [
      { given: {}, value: 0, verdict: "Low probability" },
      { given: { q1: 1, q2: 1, q3: 1, q4: 1, q5: 0 }, value: 4, verdict: "Low probability" },
      { given: { q1: 1, q2: 1, q3: 1, q4: 1, q5: 1 }, value: 5, verdict: "Intermediate probability" },
      { given: { q1: 2, q2: 2, q3: 1, q4: 1, q5: 1 }, value: 7, verdict: "Intermediate probability" },
      { given: { q1: 2, q2: 2, q3: 2, q4: 1, q5: 1 }, value: 8, verdict: "High probability" },
      { given: { q1: 2, q2: 2, q3: 2, q4: 2, q5: 2 }, value: 10, verdict: "High probability" },
    ],
  },
  "tenecteplase-stroke-dosing": {
    source: "tenecteplase-dosing",
    cases: [
      // 0.25 * 60 = 15 mg; 15 / 5 = 3 mL; waste 10 - 3 = 7 mL (50 mg vial) and 5 - 3 = 2 mL (25 mg vial)
      {
        given: { weight: 60 },
        value: 3,
        verdict: "15 mg (3 mL)",
        rows: [
          ["Dose in milligrams", "15 mg"],
          ["Waste (50 mg / 10 mL vial)", "7 mL"],
        ],
      },
      // 0.25 * 85 = 21.25 mg; 21.25 / 5 = 4.25 mL; waste 10 - 4.25 = 5.75 mL
      {
        given: { weight: 85 },
        value: 4.25,
        verdict: "21.25 mg (4.25 mL)",
        rows: [
          ["Dose in milligrams", "21.25 mg"],
          ["Maximum 25 mg cap reached", "No"],
        ],
      },
      // 0.25 * 120 = 30 -> capped at 25 mg; 25 / 5 = 5 mL; waste 10 - 5 = 5 mL
      {
        given: { weight: 120 },
        value: 5,
        verdict: "25 mg (5 mL)",
        rows: [
          ["Dose in milligrams", "25 mg"],
          ["Maximum 25 mg cap reached", "Yes"],
        ],
      },
    ],
  },
  "uiss-renal-cell-carcinoma": {
    source: "ucla-integrated-staging-system-uiss-renal-cell-carcinoma-rcc",
    deviates: "Added N0 option for M1 disease, added T4 localised high-risk rule, kept N2M0/M1 Fuhrman 4 ECOG 0 unconfirmed, and used branching instead of summation",
    cases: [
      {
        given: { disease: 1, t: 1, fuhrman: 2, ecog: 0 },
        value: "Low risk",
        verdict: "Localised low-risk",
        rows: [["5-year disease-specific survival", "91.1%"]],
      },
      {
        given: { disease: 1, t: 2, fuhrman: 1, ecog: 0 },
        value: "Intermediate risk",
        verdict: "Localised intermediate-risk",
        rows: [["5-year disease-specific survival", "80.4%"]],
      },
      {
        given: { disease: 1, t: 4, fuhrman: 1, ecog: 0 },
        value: "High risk",
        verdict: "Localised high-risk",
        rows: [["5-year disease-specific survival", "54.7%"]],
      },
      {
        given: { disease: 2, n: 0, m: 1, fuhrman: 2, ecog: 0 },
        value: "Low risk",
        verdict: "Metastatic or node-positive low-risk",
        rows: [["5-year disease-specific survival", "32.0%"]],
      },
      {
        given: { disease: 2, n: 2, m: 0, fuhrman: 3, ecog: 0 },
        value: "Intermediate risk",
        verdict: "Metastatic or node-positive intermediate-risk",
        rows: [["5-year disease-specific survival", "19.5%"]],
      },
      {
        given: { disease: 2, n: 0, m: 1, fuhrman: 4, ecog: 0 },
        value: "Unconfirmed",
        verdict: "unconfirmed",
      },
      {
        given: { disease: 2, n: 2, m: 1, fuhrman: 4, ecog: 1 },
        value: "High risk",
        verdict: "Metastatic or node-positive high-risk",
        rows: [["5-year disease-specific survival", "0%"]],
      },
    ],
  },
};

export default cases;
