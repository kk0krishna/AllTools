import type { Cases } from "./types";

const cases: Cases = {
  "apfel-score": {
    source: "apfel-score-postoperative-nausea-vomiting",
    deviates: "Smoking has no preset answer; the reference preselects smoker.",
    cases: [
      { given: { gender: 0, smoking: 0 }, value: 0, verdict: "Low risk" },
      { given: { gender: 1, smoking: 0 }, value: 1, verdict: "Lowish risk" },
      { given: { gender: 1, smoking: 1 }, value: 2, verdict: "Moderate risk" },
      { given: { gender: 1, smoking: 1, history: 1 }, value: 3, verdict: "High risk" },
      { given: { gender: 1, smoking: 1, history: 1, opiods: 1 }, value: 4, verdict: "Very high risk" },
    ],
  },
  "ariscat-score": {
    source: "ariscat-score-postoperative-pulmonary-complications",
    cases: [
      { given: { age: 0 }, value: 0, verdict: "Low risk" },
      // 17 + 8 = 25, the top of the low band
      { given: { age: 0, infection: 17, oxygen: 8 }, value: 25, verdict: "Low risk" },
      // 3 + 8 + 15 = 26
      { given: { age: 3, oxygen: 8, incision: 15 }, value: 26, verdict: "Intermediate risk" },
      // 17 + 11 + 16 = 44, the top of the intermediate band
      { given: { age: 0, infection: 17, anemia: 11, duration: 16 }, value: 44, verdict: "Intermediate risk" },
      // 3 + 23 + 11 + 8 = 45
      { given: { age: 3, duration: 23, anemia: 11, emergency: 8 }, value: 45, verdict: "High risk" },
    ],
  },
  "asa-physical-status": {
    source: "asa-physical-status-asa-classification",
    cases: [
      { given: { asa: 1 }, value: "ASA 1", verdict: "Healthy" },
      { given: { asa: 3, emergency: 1 }, value: "ASA 3E", verdict: "Severe disease with limits" },
      { given: { asa: 5 }, value: "ASA 5", verdict: "Moribund" },
      { given: { asa: 6 }, value: "ASA 6", verdict: "brain-dead" },
    ],
  },
  "bops-pediatric-pain-scale": {
    source: "behavioral-observational-pain-scale-bops-post-op-pediatric-pain",
    cases: [
      { given: {}, value: 0, verdict: "Little or no pain" },
      { given: { face: 2 }, value: 2, verdict: "Little or no pain" },
      { given: { face: 1, verbal: 1, body: 1 }, value: 3, verdict: "Pain likely" },
      { given: { face: 2, verbal: 2, body: 2 }, value: 6, verdict: "Pain likely" },
    ],
  },
};

export default cases;
