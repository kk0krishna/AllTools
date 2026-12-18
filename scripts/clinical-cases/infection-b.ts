import type { Cases } from "./types";

const cases: Cases = {
  "curb-65": {
    source: "curb-65-score-pneumonia-severity",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      { given: { age_65: 1 }, value: 1, verdict: "Low" },
      { given: { confusion: 1, age_65: 1 }, value: 2, verdict: "Moderate" },
      { given: { confusion: 1, bun: 1, respiratory_rate: 1 }, value: 3, verdict: "Severe" },
      { given: { confusion: 1, bun: 1, respiratory_rate: 1, systolic_diastolic_bp: 1, age_65: 1 }, value: 5, verdict: "Severe" },
    ],
  },
  "crb-65": {
    source: "crb-65-score-for-pneumonia-severity-crb-65",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      { given: { age: 1 }, value: 1, verdict: "Intermediate" },
      { given: { confusion: 1, bloodpress: 1 }, value: 2, verdict: "Intermediate" },
      { given: { confusion: 1, resrate: 1, bloodpress: 1 }, value: 3, verdict: "High" },
    ],
  },
  "drip-score-pneumonia": {
    source: "drug-resistance-pneumonia-drip-score",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      // 2 + 1 = 3
      { given: { antibiotic: 2, wound: 1 }, value: 3, verdict: "Low" },
      // 2 + 2 = 4
      { given: { antibiotic: 2, pneumonia: 2 }, value: 4, verdict: "High" },
      // 2 + 1 + 1 = 4
      { given: { antibiotic: 2, hospitalization: 1, gastric: 1 }, value: 4, verdict: "High" },
    ],
  },
  "gupta-postoperative-pneumonia-risk": {
    source: "gupta-postoperative-pneumonia-risk",
    deviates: "answers carry the published 4-decimal coefficients (the reference rounds them to 2 decimals); age is a typed number",
    cases: [
      // x = -2.8977 + 0.0144*60 - 0.4553 (no COPD) - 1.6057 (ASA 2) - 0.7641 (no sepsis) - 0.4306 (non-smoker) + 0 (hernia) = -5.2894 -> 0.502%
      { given: { age: 60, class1: -1.6057, procedure: 0 }, value: 0.5 },
      // x = -2.8977 + 0.0144*75 + 0 (COPD) + 0.7653 - 0.4915 (ASA 3) + 0 (SIRS) + 0 (smoker) + 1.066 (foregut) = -0.4779 -> 38.27%
      { given: { age: 75, copd: 0, status: 0.7653, class1: -0.4915, sepsis: 0, smoking: 0, procedure: 1.066 }, value: 38.3 },
      // x = -2.8977 + 0.0144*30 - 0.4553 - 3.0225 (ASA 1) - 0.7641 - 0.4306 - 2.3318 (breast) = -9.47 -> 0.0077%
      { given: { age: 30, class1: -3.0225, procedure: -2.3318 }, value: 0.01 },
    ],
  },
  "novel-pneumonia-risk-score": {
    source: "novel-pneumonia-risk-score-prs",
    deviates: "age is typed in months or years and converted to years inside",
    cases: [
      // 5 y: 18.05624 + 0.098308*5 + 1.144985 - 0.21636*98 = -1.510515 -> 18.09%
      { given: { age: 60, fever: 1, oxygen: 98 }, value: 3, rows: [["Risk of pneumonia on x-ray", "18.1%"]] },
      // 10 y: 18.05624 + 0.98308 + 1.144985 + 0.407494 - 0.21636*92 - 0.907087 = -0.220408 -> 44.51%
      { given: { age: 120, fever: 1, oxygen: 92, crackles: 1, wheezing: 1 }, value: 4, rows: [["Risk of pneumonia on x-ray", "44.5%"]] },
      // 1 y: 18.05624 + 0.098308 - 0.21636*99 = -3.265092 -> 3.68%
      { given: { age: 12, oxygen: 99 }, value: 1, rows: [["Risk of pneumonia on x-ray", "3.7%"]] },
      // 6 y: 18.05624 + 0.589848 - 0.21636*98 = -2.557192 -> 7.19%
      { given: { age: 72, oxygen: 98 }, value: 2 },
      // 10 y: 18.05624 + 0.98308 + 1.144985 + 0.407494 - 0.21636*94 = 0.253959 -> 56.32%
      { given: { age: 120, fever: 1, crackles: 1, oxygen: 94 }, value: 5 },
      // 16 y: 18.05624 + 1.572928 + 1.144985 + 0.407494 - 0.21636*85 = 2.791047 -> 94.22%
      { given: { age: 192, fever: 1, crackles: 1, oxygen: 85 }, value: 6, rows: [["Risk of pneumonia on x-ray", "94.2%"]] },
    ],
  },
  "piro-score-cap": {
    source: "piro-score-community-acquired-pneumonia",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      { given: { one: 1, two: 1 }, value: 2, verdict: "Low" },
      { given: { one: 1, two: 1, three: 1 }, value: 3, verdict: "Mild" },
      { given: { one: 1, two: 1, five: 1, six: 1 }, value: 4, verdict: "High risk" },
      { given: { one: 1, two: 1, three: 1, four: 1, five: 1 }, value: 5, verdict: "Very high" },
    ],
  },
  "pittsburgh-knee-rules": {
    source: "pittsburgh-knee-rules",
    cases: [
      { given: { mechanism: 0 }, value: "No x-ray" },
      { given: { mechanism: 1, age_12: 1 }, value: "X-ray", verdict: "under 12" },
      { given: { mechanism: 1, age_12: 0, age_50: 1 }, value: "X-ray", verdict: "over 50" },
      { given: { mechanism: 1, age_12: 0, age_50: 0, bear_weight_unable: 1 }, value: "X-ray", verdict: "4 steps" },
      { given: { mechanism: 1, age_12: 0, age_50: 0, bear_weight_unable: 0 }, value: "No x-ray" },
    ],
  },
  "psi-port-score": {
    source: "psi-port-score-pneumonia-severity-index-cap",
    cases: [
      // age 30, none of the step 1 findings: class I
      { given: { age: 30, sex: 0 }, value: "Class I", rows: [["Risk class", "I"]] },
      // 70 + 0 = 70
      { given: { age: 70, sex: 0 }, value: 70, rows: [["Risk class", "II"]] },
      // woman of 80: 80 - 10 = 70
      { given: { age: 80, sex: -10 }, value: 70, rows: [["Risk class", "II"]] },
      { given: { age: 71, sex: 0 }, value: 71, rows: [["Risk class", "III"]] },
      { given: { age: 90, sex: 0 }, value: 90, rows: [["Risk class", "III"]] },
      { given: { age: 91, sex: 0 }, value: 91, rows: [["Risk class", "IV"]] },
      // 45 y with heart failure is not class I: 45 + 10 = 55
      { given: { age: 45, sex: 0, chf: 10 }, value: 55, rows: [["Risk class", "II"]] },
      // 60 + 10 (heart failure) + 30 (pH) = 100
      { given: { age: 60, sex: 0, chf: 10, ph_7: 30 }, value: 100, rows: [["Risk class", "IV"]] },
      // 100 + 30 (cancer) = 130
      { given: { age: 100, sex: 0, neoplastic: 30 }, value: 130, rows: [["Risk class", "IV"]] },
      { given: { age: 101, sex: 0, neoplastic: 30 }, value: 131, rows: [["Risk class", "V"]] },
    ],
  },
  "scap-score": {
    source: "severe-community-acquired-pneumonia-scap-score",
    cases: [
      { given: {}, value: 0, verdict: "Low" },
      { given: { three: 9 }, value: 9, verdict: "Low" },
      // 6 + 5 = 11
      { given: { six: 6, seven: 5 }, value: 11, verdict: "Severe pneumonia likely" },
      // 13 + 11 + 5 = 29
      { given: { one: 13, two: 11, five: 5 }, value: 29, verdict: "Severe" },
      // 13 + 11 + 9 = 33
      { given: { one: 13, two: 11, three: 9 }, value: 33, verdict: "Severe" },
    ],
  },
  "shorr-score-mrsa": {
    source: "shorr-score-mrsa-pneumonia",
    cases: [
      { given: { cereb: 1 }, value: 1, verdict: "Low" },
      // 1 + 1 = 2
      { given: { age: 1, nursing: 1 }, value: 2, verdict: "Intermediate" },
      // 2 + 2 + 1 = 5
      { given: { hospital: 2, icu: 2, dementia: 1 }, value: 5, verdict: "Intermediate" },
      // 1 + 1 + 2 + 2 = 6
      { given: { nursing: 1, prioriv: 1, hospital: 2, icu: 2 }, value: 6, verdict: "High" },
    ],
  },
  "smart-cop-score": {
    source: "smart-cop-score-pneumonia-severity",
    cases: [
      { given: { age: 0 }, value: 0, verdict: "Low" },
      // oxygen 2 = 2
      { given: { age: 0, oxygen70: 2 }, value: 2, verdict: "Low" },
      // 1 + 1 + 1 = 3
      { given: { age: 0, rr25: 1, hr: 1, confusion: 1 }, value: 3, verdict: "Moderate" },
      // 2 + 2 = 4
      { given: { age: 1, sbp: 2, ph: 2 }, value: 4, verdict: "Moderate" },
      // 2 + 2 + 1 = 5
      { given: { age: 1, sbp: 2, ph: 2, cxr: 1 }, value: 5, verdict: "High" },
      // 2 + 2 + 2 + 1 = 7
      { given: { age: 1, sbp: 2, oxygen60: 2, ph: 2, cxr: 1 }, value: 7, verdict: "Very high" },
    ],
  },
};

export default cases;
