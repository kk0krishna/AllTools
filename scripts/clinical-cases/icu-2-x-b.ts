import type { Cases } from "./types";

const cases: Cases = {
  "save-score": {
    source: "save-survival-veno-arterial-ecmo-score",
    deviates: "Removed default on intubation duration as <=10 h is not an absent state",
    cases: [
      // 7 + 2 + 0 + 3 + 3 + 3 - 6 = 12
      { given: { age: 7, weight: 2, duration: 0, myo: 3, peak: 3, dbp: 3 }, value: 12, verdict: "Risk class I" },
      // 4 + 1 + 0 - 2 - 6 = -3
      { given: { age: 4, weight: 1, duration: 0, arrest: -2 }, value: -3, verdict: "Risk class III" },
      // 0 + 0 - 4 - 6 - 6 = -16
      { given: { age: 0, weight: 0, duration: -4, chronic: -6 }, value: -16, verdict: "Risk class V" },
    ],
  },
  "sofa-score": {
    source: "sequential-organ-failure-assessment-sofa-score",
    cases: [
      // 95 ÷ 0.21 = 452.4 -> resp 0; total 0
      { given: { po2: 95, fio2: 21, mv: 0 }, value: 0, verdict: "Minimal" },
      // 90 ÷ 0.50 = 180 (not ventilated) -> resp 2; 2 + 2 + 1 = 5
      { given: { po2: 90, fio2: 50, mv: 0, plt: 2, gcs: 1 }, value: 5, verdict: "Moderate" },
      // 70 ÷ 0.80 = 87.5 (ventilated) -> resp 4; 4 + 3 + 2 + 2 + 3 + 2 = 16
      { given: { po2: 70, fio2: 80, mv: 1, plt: 3, gcs: 2, bili: 2, map: 3, cr: 2 }, value: 16, verdict: "Extreme" },
    ],
  },
  "sex-shock-score": {
    source: "sex-shock-risk-score-development-cardiogenic-shock",
    deviates: "Removed default on LVEF (<35% is highest-risk state) and pci",
    cases: [
      // Full male: -7.966659951 + 0.069589203*3 + 0.604010175*6.4659745 - 2.015325176 = -5.867703 -> 100/(1+e^5.867703) = 0.282%
      { given: { sex: 0, pci: 1, q9: 2, q11_m: 1, q12: 7 }, value: 0.3, rows: [["Model applied", "SEX-SHOCK (full)"]] },
      // Light female: -7.10191049 + 0.094658425*4 + 0.623783594*7.4659745 + 0.225822406 + 1.127706685 + 0.842855227 + 0.422291381 = 0.552551 -> 63.47%
      { given: { q8: 1, sex: 1, pci: 0, q3: 1, q4: 1, q6: 1, q9: 0, q11_f: 2, q12: 15 }, value: 63.5, rows: [["Model applied", "SEX-SHOCK (light)"]] },
      // Full female: -7.08042535 + 0.091519247*2 + 0.609175556*6.4659745 + 0.032769134 - 1.095259107 + 0.240740964 + 0.639735341 + 0.719770781 = -2.420716 -> 8.16%
      { given: { sex: 1, pci: 1, q1: 1, q2: 1, q5: 1, q9: 1, q10: 1, q11_f: 1, q12: 3 }, value: 8.2, rows: [["Model applied", "SEX-SHOCK (full)"]] },
      // Light male: -8.000854527 + 0.077418932*2 + 0.622161976*6.4659745 + 0.744654373 - 1.299423615 + 1.139468733 + 0.534582773 + 0.720645408 = -1.983206 -> 12.10%
      { given: { sex: 0, pci: 0, q4: 1, q5: 1, q7: 1, q9: 1, q10: 1, q11_m: 1, q12: 3 }, value: 12.1, rows: [["Model applied", "SEX-SHOCK (light)"]] },
    ],
  },
  "shapiro-rule": {
    source: "shapiro-rule",
    deviates: "Added missing Neutrophils >80% minor criterion from Shapiro 2008",
    cases: [
      { given: {}, value: 0, verdict: "not indicated" },
      { given: { chills: 1 }, value: 1, verdict: "not indicated" },
      { given: { ivc: 2 }, value: 2, verdict: "Blood culture indicated" },
      { given: { neutrophils: 1, platelets: 1 }, value: 2, verdict: "Blood culture indicated" },
    ],
  },
  "sipa-score": {
    source: "shock-index-pediatric-age-adjusted-sipa",
    cases: [
      // 110 ÷ 90 = 1.2222 -> 1.22 (<= 1.22)
      { given: { age: 5, heartrate: 110, systolic: 90 }, value: 1.22, verdict: "Within normal" },
      // 120 ÷ 100 = 1.20 (> 1.00)
      { given: { age: 10, heartrate: 120, systolic: 100 }, value: 1.2, verdict: "Elevated" },
      // 108 ÷ 120 = 0.90 (<= 0.90)
      { given: { age: 15, heartrate: 108, systolic: 120 }, value: 0.9, verdict: "Within normal" },
    ],
  },
  "shock-index": {
    source: "shock-index",
    deviates: "Added published adult threshold bands because reference interpretation was blank",
    cases: [
      // 70 ÷ 120 = 0.5833 -> 0.58
      { given: { heart_rate: 70, systolic_blood_pressure: 120 }, value: 0.58, verdict: "Normal resting range" },
      // 100 ÷ 100 = 1
      { given: { heart_rate: 100, systolic_blood_pressure: 100 }, value: 1, verdict: "Elevated" },
      // 126 ÷ 90 = 1.4
      { given: { heart_rate: 126, systolic_blood_pressure: 90 }, value: 1.4, verdict: "Markedly elevated" },
    ],
  },
};

export default cases;
