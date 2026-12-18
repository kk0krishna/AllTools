import type { Cases } from "./types";

const cases: Cases = {
  "has-bled-score": {
    source: "has-bled-score-major-bleeding-risk",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      { given: { age_65: 1, stroke: 1 }, value: 2, verdict: "Moderate" },
      { given: { age_65: 1, stroke: 1, labile_inr: 1 }, value: 3, verdict: "High" },
    ],
  },
  "a-a-gradient": {
    source: "a-a-o2-gradient",
    cases: [
      // 0.21 × (760 − 47) = 149.73; 40 ÷ 0.8 = 50; 149.73 − 50 − 90 = 9.73. Expected 40 ÷ 4 + 4 = 14
      { given: { pao2: 90, paco2: 40, fio2: 21, atmospheric_pressure: 760, age: 40 }, value: 9.7, verdict: "Normal", rows: [["Expected for age", "14 mmHg or less"]] },
      // 149.73 − 37.5 − 60 = 52.23
      { given: { pao2: 60, paco2: 30, fio2: 21, atmospheric_pressure: 760, age: 40 }, value: 52.2, verdict: "Raised" },
      { given: { pao2: 200, paco2: 40, fio2: 21, atmospheric_pressure: 760 }, verdict: "Not possible" },
    ],
  },
  "canadian-c-spine-rule": {
    source: "canadian-c-spine-rule",
    cases: [
      { given: { age_65: 1 }, value: "Image" },
      { given: { age_65: 0, low_risk_factor: 0 }, value: "Image" },
      { given: { age_65: 0, low_risk_factor: 1, rotate_neck_45: 1 }, value: "No imaging" },
      { given: { age_65: 0, low_risk_factor: 1, rotate_neck_45: 0 }, value: "Image" },
    ],
  },
  "killip-classification": {
    source: "killip-classification-heart-failure",
    cases: [
      { given: { killip: 1 }, value: "Class I" },
      { given: { killip: 3 }, value: "Class III" },
      { given: { killip: 4 }, value: "Class IV" },
    ],
  },
};

export default cases;
