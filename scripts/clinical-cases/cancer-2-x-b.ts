import type { Cases } from "./types";

const cases: Cases = {
  "mipi-score": {
    source: "mantle-cell-lymphoma-international-prognostic-index-mipi",
    cases: [
      // 0.03535*50 + 0 + 1.367*log10(1) + 0.9393*log10(10000) = 1.7675 + 3.7572 = 5.5247
      { given: { age: 50, ecog: 0, ldh: 160, ulnldh: 160, wbc: 10000 }, value: 5.52, verdict: "Low risk" },
      // 0.03535*60 + 0 + 0 + 0.9393*4 = 2.121 + 3.7572 = 5.8782
      { given: { age: 60, ecog: 0, ldh: 160, ulnldh: 160, wbc: 10000 }, value: 5.88, verdict: "Intermediate risk" },
      // 0.03535*60 + 0.6978 + 1.367*log10(10) + 0.9393*4 = 2.121 + 0.6978 + 1.367 + 3.7572 = 7.943
      { given: { age: 60, ecog: 1, ldh: 1600, ulnldh: 160, wbc: 10000 }, value: 7.94, verdict: "High risk" },
      // MIPI 5.5247 + 0.02142*30 = 5.5247 + 0.6426 = 6.1673
      {
        given: { age: 50, ecog: 0, ldh: 160, ulnldh: 160, wbc: 10000, index: 30 },
        value: 6.17,
        verdict: "Intermediate risk (MIPIb)",
        rows: [["Standard MIPI (without Ki-67)", "5.52"]],
      },
    ],
  },
  "maps-mastocytosis-score": {
    source: "mayo-alliance-prognostic-system-maps-score",
    cases: [
      { given: { q1: 2 }, value: 2, verdict: "Low" },
      { given: { q1: 2, q2: 1 }, value: 3, verdict: "Intermediate-1" },
      { given: { q1: 2, q2: 1, q3: 1 }, value: 4, verdict: "Intermediate-2" },
      { given: { q1: 2, q2: 1, q3: 1, q5: 1 }, value: 5, verdict: "High" },
    ],
  },
  "mskcc-motzer-rcc-score": {
    source: "memorial-sloan-kettering-cancer-center-mskcc-motzer-score-metastatic-renal-cell-carcinoma-rcc",
    cases: [
      { given: {}, value: 0, verdict: "Favourable" },
      { given: { neph: 1, hb: 1 }, value: 2, verdict: "Intermediate" },
      { given: { neph: 1, hb: 1, ca: 1 }, value: 3, verdict: "Poor" },
    ],
  },
  "menza-hiv-risk-score": {
    source: "menza-score",
    cases: [
      { given: { q1: 0, q2: 0, q3: 0, q4: 0 }, value: 0, verdict: "Low" },
      { given: { q1: 0, q2: 0, q3: 1, q4: 0 }, value: 1, verdict: "Moderate" },
      { given: { q1: 4, q2: 0, q3: 0, q4: 0 }, value: 4, verdict: "High" },
      { given: { q1: 0, q2: 11, q3: 1, q4: 0 }, value: 12, verdict: "Very high" },
    ],
  },
  "modified-glasgow-prognostic-score": {
    source: "modified-glasgow-prognostic-score-mgps-cancer-outcomes",
    deviates: "Reference uses 1/2 option IDs instead of points; changed to real point values 0/1 with conditional albumin when CRP > 10 mg/L",
    cases: [
      { given: { crp: 0 }, value: 0, verdict: "mGPS 0" },
      { given: { crp: 1, alb: 0 }, value: 1, verdict: "mGPS 1" },
      { given: { crp: 1, alb: 1 }, value: 2, verdict: "mGPS 2" },
    ],
  },
};

export default cases;
