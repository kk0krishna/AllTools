import type { Cases } from "./types";

const cases: Cases = {
  "icc-systemic-mastocytosis": {
    source: "international-consensus-classification-icc-diagnostic-criteria-systemic-mastocytosis",
    cases: [
      // ICC 2022: the major criterion alone is enough
      { given: { major: 1 }, value: "Criteria met", verdict: "Supports" },
      { given: { major: 1, minor3: 1 }, value: "Criteria met", verdict: "Supports" },
      { given: { minor1: 1, minor2: 1, minor3: 1 }, value: "Criteria met", verdict: "Supports" },
      { given: { minor1: 1, minor2: 1 }, value: "Criteria not met", verdict: "Does not meet" },
    ],
  },
  "iota-simple-rules-risk": {
    source: "international-ovarian-tumor-analysis-iota-simple-rules-risk-assessment",
    cases: [
      // Timmerman 2016 example: -0.97 - 1.66 + 2.65 + 1.55 + 0.92 = 2.49; 100 / (1 + exp(-2.49)) = 92.34%
      { given: { b3: -1.66, m2: 2.65, m5: 1.55, location: 0.92 }, value: 92.3, verdict: "High" },
      // -0.97 - 3.41 - 1.86 = -6.24; 100 / (1 + exp(6.24)) = 0.195%
      { given: { b1: -3.41, b5: -1.86 }, value: 0.2, verdict: "Very low" },
      // -0.97 - 1.66 = -2.63; 100 / (1 + exp(2.63)) = 6.72%
      { given: { b3: -1.66 }, value: 6.7, verdict: "Low" },
      // -0.97 - 2.25 + 0.98 + 0.92 = -1.32; 100 / (1 + exp(1.32)) = 21.08%
      { given: { b2: -2.25, m4: 0.98, location: 0.92 }, value: 21.1, verdict: "Intermediate" },
    ],
  },
  "cll-ipi": {
    source: "international-prognostic-index-chronic-lymphocytic-leukemia-cll-ipi",
    cases: [
      { given: { age: 1 }, value: 1, verdict: "Low" },
      { given: { microglobulin: 2 }, value: 2, verdict: "Intermediate" },
      { given: { tp53: 4 }, value: 4, verdict: "High" },
      { given: { age: 1, microglobulin: 2, mutational: 2, tp53: 4 }, value: 9, verdict: "Very high" },
    ],
  },
  "karnofsky-performance-status": {
    source: "karnofsky-performance-status-scale",
    cases: [
      { given: { karnofsky: 90 }, value: 90, verdict: "normal activity" },
      { given: { karnofsky: 70 }, value: 70, verdict: "self-care" },
      { given: { karnofsky: 60 }, value: 60, verdict: "assistance" },
      { given: { karnofsky: 30 }, value: 30, verdict: "Severe" },
    ],
  },
  "lansky-play-performance-scale": {
    source: "lansky-play-performance-scale-pediatric-functional-status",
    cases: [
      { given: { lansky: 100 }, value: 100, verdict: "Normal" },
      { given: { lansky: 60 }, value: 60, verdict: "Mild to moderate" },
      { given: { lansky: 30 }, value: 30, verdict: "Moderate to severe" },
      { given: { lansky: 0 }, value: 0, verdict: "Unresponsive" },
    ],
  },
  "malt-ipi": {
    source: "malt-lymphoma-prognostic-idex-malt-ipi",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      { given: { q2: 1 }, value: 1, verdict: "Intermediate" },
      { given: { q1: 1, q3: 1 }, value: 2, verdict: "High" },
    ],
  },
  "manchester-sclc-score": {
    source: "manchester-score-prognosis-small-cell-lung-cancer",
    cases: [
      { given: { ldh: 1, karnofsky: 0 }, value: 1, verdict: "Good" },
      { given: { ldh: 1, na: 1, karnofsky: 0 }, value: 2, verdict: "Medium" },
      { given: { ldh: 1, na: 1, alkPhos: 1, karnofsky: 1 }, value: 4, verdict: "Poor" },
    ],
  },
};

export default cases;
