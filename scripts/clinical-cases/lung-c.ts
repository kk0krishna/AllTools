import type { Cases } from "./types";

const cases: Cases = {
  "gupta-postoperative-respiratory-failure": {
    source: "gupta-postoperative-respiratory-failure-risk",
    deviates: "Coefficients kept at the four-decimal values of the reference formula table, not the rounded input list.",
    cases: [
      // x = -1.7397 - 3.5265 - 0.784 - 0.5739 + 0 = -6.6241; 100 / (1 + e^6.6241) = 0.13
      { given: { procedure: 0 }, value: 0.13 },
      // x = -1.7397 + 1.4046 + 0.2441 + 0.9035 + 0 + 1.0781 = 1.8906; 100 / (1 + e^-1.8906) = 86.88
      { given: { status: 1.4046, class1: 0.2441, sepsis: 0.9035, emergency: 0, procedure: 1.0781 }, value: 86.88 },
      // x = -1.7397 + 0.7678 - 0.6201 + 0 - 0.5739 - 2.6462 = -4.8121; risk 0.81%
      { given: { status: 0.7678, class1: -0.6201, sepsis: 0, procedure: -2.6462 }, value: 0.81 },
    ],
  },
  "mayo-clinic-spn-malignancy-risk": {
    source: "solitary-pulmonary-nodule-spn-malignancy-risk-score-mayo-clinic-model",
    cases: [
      // x = 2.346 + 2.548 + 0.7917 + 0.7838 + 1.0407 - 6.8272 = 0.683; 1 / (1 + e^-0.683) = 66.4%
      { given: { age: 60, diameter: 20, smoker: 1, lobe: 1, spiculation: 1 }, value: 66.4, verdict: "Estimated chance the nodule is malignant" },
      // x = 1.564 + 1.0192 - 6.8272 = -4.244; 1.4%
      { given: { age: 40, diameter: 8 }, value: 1.4 },
      // y = -4.739 + 3.691 * 0.6644 + 4.771 = 2.4848; 1 / (1 + e^-2.4848) = 92.3%
      { given: { age: 60, diameter: 20, smoker: 1, lobe: 1, spiculation: 1, pet1: 4 }, value: 92.3, rows: [["Without PET", "66.4%"]] },
      // y = -4.739 + 3.691 * 0.014147 = -4.6868; 0.9%
      { given: { age: 40, diameter: 8, pet1: 1 }, value: 0.9 },
    ],
  },
  "expected-peak-expiratory-flow": {
    source: "estimated-expected-peak-expiratory-flow-peak-flow",
    deviates: "Race and sex are asked only from age 8, since the child formula does not use them; the reference condition text is garbled.",
    cases: [
      // (120 - 100) * 5 + 100 = 200
      { given: { age: 6, height: 120 }, value: 200 },
      // (0.9267 + 0.06929 * 30 - 0.001031 * 900 + 0.00018623 * 165^2) * 60 = 7.1476 * 60 = 428.9; 300 / 429 = 70%
      { given: { age: 30, height: 165, race: 0, sex: 0, apfr: 300 }, value: 429, verdict: "Yellow zone", rows: [["Percent of expected", "70%"]] },
      // Caucasian female aged 19 already uses the adult set (it starts at 18): (0.9267 + 0.06929 * 19 - 0.001031 * 361 + 0.00018623 * 165^2) * 60 = 6.9411 * 60 = 416.5, not 413.6 from the young set
      { given: { age: 19, height: 165, race: 0, sex: 0 }, value: 416 },
      // (1.0523 + 0.08272 * 25 - 0.001301 * 625 + 0.00024962 * 180^2) * 60 = 10.3949 * 60 = 623.7
      { given: { age: 25, height: 180, race: 0, sex: 1 }, value: 624 },
      // Knudson male: (1.75 * 5.48 + 1.58 - 40 * 0.041) * 60 = 9.53 * 60 = 571.8; 250 / 572 = 44%
      { given: { age: 40, height: 175, race: 3, sex: 1, apfr: 250 }, value: 572, verdict: "Red zone" },
      { given: { age: 40, height: 175, race: 3, sex: 1, apfr: 500 }, value: 572, verdict: "Green zone" },
      // age 12, other ethnicity: (150 - 100) * 5 + 100 = 350
      { given: { age: 12, height: 150, race: 3, sex: 0 }, value: 350 },
    ],
  },
  "fleischner-pulmonary-nodule-guidelines": {
    source: "fleischner-society-guidelines-incidental-pulmonary-nodules",
    cases: [
      { given: { nodule: 0, type: 0, level: 0, size1: 0 }, value: "No follow-up" },
      { given: { nodule: 0, type: 0, level: 1, size1: 0 }, value: "Optional CT" },
      { given: { nodule: 0, type: 0, level: 1, size1: 1 }, value: "CT follow-up", verdict: "then CT at 18 to 24 months" },
      { given: { nodule: 0, type: 0, level: 0, size1: 2 }, value: "Work-up", verdict: "PET/CT" },
      { given: { nodule: 0, type: 1, level: 0, size1: 1 }, value: "CT follow-up", verdict: "CT at 3 to 6 months, then consider" },
      { given: { nodule: 1, type: 0, features: 0, size2: 1 }, value: "CT follow-up", verdict: "every 2 years" },
      { given: { nodule: 1, type: 0, features: 1, size2: 1 }, value: "CT follow-up", verdict: "yearly CT for 5 years" },
      { given: { nodule: 1, type: 0, features: 1, size2: 0 }, value: "No follow-up" },
      { given: { nodule: 1, type: 1, size2: 0 }, value: "CT follow-up", verdict: "2 and 4 years" },
      { given: { nodule: 1, type: 1, size2: 1 }, value: "CT follow-up", verdict: "most suspicious" },
    ],
  },
  "pediatric-asthma-severity-score": {
    source: "pediatric-asthma-severity-score-pass-asthma-exacerbation-severity",
    cases: [
      { given: {}, value: 0, verdict: "Below the cut-off" },
      { given: { wheezing: 1 }, value: 1, verdict: "Below the cut-off" },
      { given: { wheezing: 1, amu: 1 }, value: 2, verdict: "At or above the cut-off" },
      { given: { wheezing: 2, amu: 2, exp: 2 }, value: 6, verdict: "At or above the cut-off" },
    ],
  },
};

export default cases;
