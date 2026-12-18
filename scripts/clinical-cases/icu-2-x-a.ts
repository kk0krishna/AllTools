import type { Cases } from "./types";

const cases: Cases = {
  "qsofa-score": {
    source: "qsofa-quick-sofa-score-sepsis",
    cases: [
      { given: {}, value: 0, verdict: "Not high risk" },
      { given: { ams: 1 }, value: 1, verdict: "Not high risk" },
      { given: { rr: 1, sbp: 1 }, value: 2, verdict: "High risk" },
      { given: { ams: 1, rr: 1, sbp: 1 }, value: 3, verdict: "High risk" },
    ],
  },
  "rems-score": {
    source: "rapid-emergency-medicine-score-rems",
    cases: [
      { given: { age: 0 }, value: 0, verdict: "Very low" },
      { given: { age: 5, map: 2, hr: 2, resp: 1, o2: 1, gcs: 0 }, value: 11, verdict: "Moderate" },
      { given: { age: 6, map: 4, hr: 4, resp: 4, o2: 4, gcs: 4 }, value: 26, verdict: "Extreme" },
    ],
  },
  "rapid-shallow-breathing-index": {
    source: "rapid-shallow-breathing-index-rsbi",
    cases: [
      // 18 ÷ 0.5 = 36
      { given: { f: 18, vt: 0.5 }, value: 36, verdict: "Favourable" },
      // 21 ÷ 0.2 = 105
      { given: { f: 21, vt: 0.2 }, value: 105, verdict: "Borderline" },
      // 32 ÷ 0.25 = 128
      { given: { f: 32, vt: 0.25 }, value: 128, verdict: "Higher risk" },
    ],
  },
  "resp-score": {
    source: "resp-respiratory-ecmo-survival-prediction-score",
    deviates: "Removed defaults on venti and diag since neither represents an absent/normal baseline",
    cases: [
      { given: { age: -3, venti: 0, diag: 0, cns: -7 }, value: -10, verdict: "Risk class V" },
      { given: { age: -2, venti: 0, diag: 0 }, value: -2, verdict: "Risk class IV" },
      { given: { age: 0, venti: 1, diag: 1 }, value: 2, verdict: "Risk class III" },
      { given: { age: 0, venti: 3, diag: 11 }, value: 14, verdict: "Risk class I" },
    ],
  },
  "rescue-ihca-score": {
    source: "resuscitation-using-ecpr-during-hospital-cardiac-arrest-rescue-ihca",
    deviates: "Added Medical non-cardiac (0) and Asystole (0) omitted in reference; returns point score only because Tonna 2022 Bayesian probability mapping could not be confirmed",
    cases: [
      // age 20 -> 2; duration 5 -> 0; 2 + 0 + 0 - 11 - 8 + 0 = -17
      { given: { age: 20, time: 0, illness: -11, rhythm: -8, duration: 5 }, value: -17, rows: [["Age points", "2"], ["Arrest duration points", "0"]] },
      // age 45 -> 6; duration 25 -> 4; 6 + 8 + 4 - 2 - 5 + 4 = 15
      { given: { age: 45, renal: 8, time: 4, illness: -2, rhythm: -5, duration: 25 }, value: 15, rows: [["Age points", "6"], ["Arrest duration points", "4"]] },
      // age 65 -> 10; duration 40 -> 8; 10 + 8 + 13 + 0 + 0 + 8 = 39
      { given: { age: 65, renal: 8, time: 13, illness: 0, rhythm: 0, duration: 40 }, value: 39, rows: [["Age points", "10"], ["Arrest duration points", "8"]] },
    ],
  },
  "roth-score": {
    source: "roth-score-hypoxia-screening",
    deviates: "Assigns count >= 10 and duration >= 7 s to screen-negative to close the reference gap at 10 and 7",
    cases: [
      { given: { max: 6, total: 4 }, value: "Screen positive (<90% SpO₂)", verdict: "below 90%" },
      { given: { max: 9, total: 8 }, value: "Screen positive (<95% SpO₂)", verdict: "below 95%" },
      { given: { max: 10, total: 7 }, value: "Screen negative", verdict: "Less suggestive" },
    ],
  },
  "rox-index": {
    source: "rox-index-intubation-hfnc",
    deviates: "Closes the 4.87 to 4.88 gap in reference management text using >=4.88 and 3.85 to <4.88",
    cases: [
      // (96 ÷ 0.40) ÷ 20 = 240 ÷ 20 = 12
      { given: { spo2: 96, fio2: 40, rr: 20 }, value: 12, verdict: "Low risk" },
      // (92 ÷ 0.80) ÷ 25 = 115 ÷ 25 = 4.6
      { given: { spo2: 92, fio2: 80, rr: 25 }, value: 4.6, verdict: "Indeterminate" },
      // (88 ÷ 0.80) ÷ 32 = 110 ÷ 32 = 3.4375 -> 3.44
      { given: { spo2: 88, fio2: 80, rr: 32 }, value: 3.44, verdict: "High risk" },
    ],
  },
};

export default cases;
